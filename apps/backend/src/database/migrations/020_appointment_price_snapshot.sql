-- Las citas anteriores no tienen un precio histórico fiable: se dejan en NULL.
ALTER TABLE appointments
  ADD COLUMN quoted_service_price NUMERIC(10, 2),
  ADD COLUMN quoted_service_currency VARCHAR(3),
  ADD CONSTRAINT appointments_quote_complete CHECK (
    (quoted_service_price IS NULL AND quoted_service_currency IS NULL) OR
    (quoted_service_price IS NOT NULL AND quoted_service_currency IS NOT NULL AND quoted_service_price >= 0)
  );

-- La tarifa de la cita se fija al crearla; cambiar después el catálogo no la modifica.
CREATE FUNCTION snapshot_appointment_service_price() RETURNS trigger AS $$
BEGIN
  SELECT s.price, s.currency INTO NEW.quoted_service_price, NEW.quoted_service_currency
    FROM services s
    WHERE s.id = NEW.service_id AND s.clinic_id = NEW.clinic_id AND s.deleted_at IS NULL;
  IF NOT FOUND OR NEW.quoted_service_currency IS NULL THEN
    RAISE EXCEPTION 'Servicio o moneda no disponible para la cita' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER appointments_snapshot_service_price
BEFORE INSERT ON appointments
FOR EACH ROW EXECUTE FUNCTION snapshot_appointment_service_price();
