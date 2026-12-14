# Configuración financiera y liquidaciones — alcance inicial

## Configuración disponible

El rol administrador puede entrar en **Configuración de la clínica** y registrar nombre, zona horaria, moneda base, moneda local, tasa manual, contacto, ciudad y coordenadas. La tasa expresa cuántas unidades de moneda local equivalen a una unidad de moneda base. Por ejemplo, con base USD y moneda local VES, una tasa de 36,125 significa 1 USD = 36,125 VES; es un ejemplo, no una cotización vigente. El sistema guarda la fecha del cambio y registra auditoría; no consulta tasas externas.

Las monedas, la tasa y los porcentajes se guardan por clínica. Es posible asignar un porcentaje fijo a cada profesional activo. Cada cambio crea una nueva entrada con fecha y conserva las reglas anteriores. La pantalla muestra la última regla y su vigencia; 0 % es distinto de no configurar un porcentaje.

**Alcance actual:** la moneda base y la tasa son configuraciones de referencia. No convierten saldos, precios ni pagos existentes. Algunas vistas y operaciones anteriores contienen valores PEN/S/. No deben utilizarse los resultados con moneda distinta de PEN como si estuvieran adaptados. La liquidación de profesionales al cierre todavía no está implementada. No se modifican pagos existentes ni se generan comisiones retroactivas con estas opciones.

En Configuración de la clínica, «Precios de servicios» permite introducir el precio, la moneda y el adelanto de cada servicio. El cambio es manual: modificar la moneda no convierte el importe. Los pagos guardados tienen su propia moneda, pero algunas consultas de citas existentes todavía usan el precio vigente del servicio; se deben revisar las citas pendientes antes de modificarlo. El catálogo público ofrece una selección de moneda y calcula equivalentes orientativos solo entre las dos monedas configuradas y con una tasa válida; si no existe tasa para el precio original, conserva y muestra dicha moneda. No se han añadido tasas PEN/USD ni se han modificado precios existentes automáticamente.

## Reglas solicitadas para la siguiente fase

- Moneda base USD y equivalente en bolívares para la operación inicial en Venezuela; tasa personalizada, manual y actualizable.
- Porcentaje fijo por profesional; cambios solo para operaciones posteriores.
- Comisión calculada al cierre de caja, únicamente cuando la cita esté totalmente pagada, sobre importe neto después de impuestos y descuentos.
- El monto cobrado ya refleja los descuentos; se debe registrar el impuesto por separado.
- Si la cita se paga en partes, la comisión se genera al cerrar la caja donde se completa el pago.
- El porcentaje aplicable es el vigente cuando se completa el pago.

## Condiciones técnicas pendientes

1. Crear un documento de cargo por cita con moneda, importe, descuentos e impuestos explícitos y un saldo trazable. La migración 020 conserva el precio y la moneda de citas nuevas; las citas anteriores no tienen precio histórico identificado. Esta instantánea no es un documento de cargo ni contiene impuestos o descuentos.
2. Vincular cada pago confirmado a su cargo y a los movimientos de caja de manera obligatoria y transaccional; hoy `cash_movements.payment_id` es opcional y algunos flujos de recepción solo actualizan estado local.
3. Guardar una instantánea de la tasa utilizada en cada pago y los importes en moneda base y local, con fecha y origen. No recalcular pagos anteriores cuando se actualice la tasa.
4. Determinar y fijar la versión de porcentaje aplicable a cada operación, con una regla explícita para pagos en varias partes y cambios intermedios de porcentaje.
5. Calcular en SQL con `numeric`, definiendo redondeo, pagos parciales, devoluciones y anulaciones; no usar números binarios para saldos contables.
6. Hacer el cierre de caja y la generación de liquidaciones atómicos, idempotentes, trazables y aislados por clínica; impedir duplicados al repetir o ejecutar cierres concurrentes.
7. Crear informes que separen ingresos, impuestos, descuentos, comisiones y pagos al profesional, con períodos, estado y detalle verificable por operación y moneda.
8. Validar reglas tributarias, comprobantes y obligaciones aplicables con el responsable contable de la clínica antes de operar con dinero real.

Estas reglas requieren asociar cada pago a un cargo y a su caja de forma persistente antes de automatizar las liquidaciones.
