-- Historial de porcentajes por profesional; los cambios no reescriben reglas previas.
CREATE TABLE IF NOT EXISTS professional_commission_rates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id UUID NOT NULL REFERENCES clinics(id),
  professional_id UUID NOT NULL REFERENCES professionals(id),
  percentage NUMERIC(7, 4) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  effective_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_professional_commission_rates_history
  ON professional_commission_rates (clinic_id, professional_id, effective_at DESC, id DESC);
