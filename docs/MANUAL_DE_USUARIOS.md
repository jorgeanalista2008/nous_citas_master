# Manual de usuarios — CitasSistema

**Versión de referencia:** copia local revisada el 12 de diciembre de 2026. Dirigido a visitantes, pacientes, recepción, profesionales, administradores de clínica y administradores globales. Este manual describe las pantallas y acciones identificadas en el código; no todos los procedimientos ni proveedores externos se probaron de extremo a extremo. Los nombres pueden variar según la vista, dispositivo o configuración de la clínica.

Documentos complementarios: [manual del sistema](MANUAL_DEL_SISTEMA.md), [diccionario de datos](DICCIONARIO_DE_DATOS.md), [plan de mejora](ANALISIS_Y_PLAN_DE_MEJORA.md).

## 1. Acceso al sistema de demostración

1. En la misma computadora donde están los contenedores, abre `http://localhost:5173`.
2. Desde la página inicial selecciona la opción de acceso o ingreso.
3. Introduce el correo, la contraseña y, cuando se solicite, el identificador de clínica `clinica-demo`. Pulsa ingresar.
4. El menú y el panel dependen del rol asignado. Si no ves una opción, puede no estar habilitada para tu rol.
5. Para terminar, usa la opción de cerrar sesión.

Las cuentas de los datos semilla son:

| Perfil | Correo de demostración | Contraseña local |
|---|---|---|
| Superadministrador | `superadmin@citassistema.pe` | `Password123!` |
| Administrador de clínica | `admin@clinica.pe` | `Password123!` |
| Profesional | `doctor@clinica.pe` | `Password123!` |
| Recepción | `recepcion@clinica.pe` | `Password123!` |
| Paciente | `paciente@clinica.pe` | `Password123!` |

Estas cuentas son para probar en local; no introducir información real. Los botones de demostración pueden rellenar credenciales. La interfaz dispone de una ruta de sesión de demostración ante ciertas excepciones; una pantalla mostrada no confirma que las acciones estén autenticadas en la API. Consultar el plan de mejora antes de utilizar el sistema con terceros.

### Si no puedes entrar

- Verifica la dirección, correo, contraseña y clínica; comprueba mayúsculas y espacios.
- Si aparece un mensaje de suspensión, revisa el estado de la clínica con un administrador.
- Si no carga la página, verifica que los contenedores estén activos con `docker compose ps`.
- La recuperación de contraseña necesita correo saliente configurado; en el entorno local no se ha verificado el envío.

## 2. Navegación general

El escritorio presenta un menú lateral por rol; en móvil aparecen controles de navegación adaptados. El panel inicial cambia según el rol activo. Usa **Volver** o el menú para cambiar de sección y cierra la sesión al finalizar. El menú no ofrece necesariamente todas las operaciones presentes en la API.

## 3. Visitante: reservar una cita

1. En la página pública, selecciona la opción para reservar.
2. Elige la **especialidad y el servicio**; selecciona un profesional si se ofrece esa opción.
3. Selecciona una **fecha** y un **horario disponible**.
4. Completa los **datos del paciente** y de contacto solicitados; comprueba que estén correctos.
5. Revisa el resumen y las políticas/consentimientos que aparezcan.
6. Escoge la modalidad de pago disponible y confirma. Comprueba la pantalla final y conserva los datos de la reserva.

Si un horario ya no está disponible, elige otro. La comprobación de identidad externa, la protección antibot y el envío de correo requieren configuración y pruebas adicionales. El proveedor de tarjeta incluido es una simulación: una aprobación mostrada por él no representa un cobro real.

### Confirmar, cancelar o reprogramar desde un enlace

Cuando la clínica tenga correo configurado y envíe un enlace válido, ábrelo y revisa la cita. Utiliza la acción disponible de confirmar, cancelar o reprogramar, revisando los mensajes que aparecen. Para reprogramar, selecciona un horario y espera la confirmación. Si el enlace falla o caducó, comunícate con la clínica. No se ha probado el correo de este entorno local.

## 4. Paciente

El menú muestra **Mi Portal de Salud**, **Reservar Nueva Cita** y **Mis Recetas & Pagos**.

### Consultar información

1. Ingresa con tu cuenta de paciente.
2. En el panel revisa la próxima cita y las secciones de historial o resumen disponibles.
3. En **Mis Recetas & Pagos**, consulta las secciones de documentos, prescripciones y pagos que contengan información vinculada a tu cuenta.
4. Para una nueva cita, selecciona **Reservar Nueva Cita** y sigue los pasos de la sección 3.

La información visible depende de los datos asociados al paciente, de los permisos y de que los servicios estén funcionando. Las recetas se deben interpretar con el profesional tratante; los datos de ejemplo no son indicaciones médicas.

## 5. Recepción y admisión

El menú incluye **Mesa de Admisión (Triage)**, **Agendar Citas** y **Caja & Cobro Rápido**.

### Revisar la jornada y registrar llegada

1. Abre la mesa de admisión y revisa el listado o tablero de citas.
2. Localiza al paciente por los datos o filtros disponibles y abre la cita correspondiente.
3. Comprueba la identidad y fecha antes de usar la opción de llegada o check-in.
4. Confirma el cambio y verifica que el estado visible se haya actualizado.
5. Si corresponde, gestiona una cancelación o inasistencia desde las acciones disponibles y registra el motivo cuando se solicite.

Las acciones dependen del estado actual y del rol. Si el sistema rechaza el cambio, actualiza la información y verifica el estado vigente.

### Registrar una cita desde recepción

1. Abre **Agendar Citas**.
2. Busca al paciente o completa los datos requeridos.
3. Selecciona servicio, profesional, fecha y horario disponible.
4. Revisa el resumen, confirma la reserva y comprueba que aparezca en la agenda.
5. Si hay cobro, pasa a caja y registra la operación según el procedimiento de la clínica.

### Caja y cobros

1. Abre **Caja & Cobro Rápido** y verifica si hay una sesión de caja activa.
2. Si corresponde, abre la caja y registra el saldo inicial.
3. Registra ingresos o egresos con concepto, monto y modalidad disponibles; comprueba la confirmación.
4. Al terminar el turno, revisa el balance, realiza el conteo y completa el cierre con los importes solicitados.
5. Informa cualquier diferencia al responsable. La caja de demostración no está conectada automáticamente a un banco ni certifica un cobro real.

## 6. Profesional de salud

El menú muestra **Mi Cola de Consulta**, **Ficha EVA & Diagnósticos** y **Mi Agenda Semanal**.

### Consultar agenda y atender

1. Ingresa con tu cuenta y revisa **Mi Cola de Consulta** o la agenda semanal.
2. Identifica la cita y al paciente; abre la atención desde la acción disponible.
3. Consulta antecedentes y la información cargada que esté asociada al paciente. La disponibilidad de información depende de los datos existentes.
4. Registra la evaluación, diagnóstico, nota o evolución en los campos correspondientes. En flujos de rehabilitación pueden mostrarse escala de dolor y mapa corporal.
5. Registra tratamiento, sesión o prescripción cuando corresponda y revisa cuidadosamente su contenido.
6. Guarda los cambios, verifica el resultado y utiliza la acción de finalización disponible para completar la consulta.

El asistente de voz puede ayudar a preparar información si está configurado. El profesional debe revisar y corregir el texto antes de guardarlo. El mapa de dolor, el descuento de insumos y el envío de documentos dependen del flujo y la configuración; no se han verificado aquí de extremo a extremo.

## 7. Administrador de clínica

El menú ofrece **Dashboard Operativo**, **Agenda & Citas del Día**, **Caja Chica & Arqueo**, **Kardex de Inventario**, **Emails & Recordatorios**, **Bot de Telegram Staff** y **Conocimiento Médico IA**.

### Seguimiento de la operación

Abre el panel operativo y revisa sus indicadores, agenda y alertas. Usa la vista de citas para revisar o registrar atenciones, y la caja para movimientos y cierre. Comprueba el origen y período de cada cifra antes de tomar decisiones: el informe técnico no valida todos los indicadores.

### Inventario

1. Abre **Kardex de Inventario** y consulta los productos y alertas.
2. Crea o edita un producto con sus datos y umbral mínimo cuando la pantalla lo permita.
3. Registra entradas, salidas o ajustes con la cantidad y motivo solicitados.
4. Comprueba el saldo y el historial de movimientos. El descuento automático por atención requiere configuración y pruebas del flujo correspondiente.

### Correos y recordatorios

En **Emails & Recordatorios**, consulta las plantillas y el historial; edita o crea plantillas según las opciones disponibles y envía pruebas únicamente cuando el proveedor esté configurado. La existencia de una plantilla o una pantalla no confirma la entrega; revisa el registro y el buzón destinatario.

### Telegram y conocimiento clínico

En **Bot de Telegram Staff** sigue la vinculación ofrecida por la pantalla y verifica el estado de la cuenta y la configuración del bot. En **Conocimiento Médico IA** administra protocolos, elementos del vademécum, macros y ajustes de voz disponibles. Valida contenidos con personal competente antes de utilizarlos en una atención real.

## 8. Superadministrador

El menú incluye **Resumen & Sedes**, **Administradores**, **Finanzas de la Red** y **Auditoría & Salud**.

### Administración de sedes y usuarios

1. Abre **Resumen & Sedes** para consultar el directorio y los indicadores de la red.
2. Utiliza el formulario de creación de clínica, completa los campos solicitados y confirma.
3. En la clínica creada, revisa opciones de edición y activación/suspensión antes de aplicarlas.
4. En **Administradores**, consulta o crea usuarios administrativos y revisa su estado.
5. Si la vista ofrece supervisión de una sede, selecciónala, revisa el contexto mostrado y vuelve al panel global al terminar. La vista de supervisión no garantiza que todos los endpoints acepten el rol global; verificar cada operación.

### Finanzas y auditoría

Consulta las vistas correspondientes y filtra cuando existan controles. La información depende de las transacciones registradas y de la implementación de cada indicador. Investiga inconsistencias antes de utilizar las cifras para conciliación.

## 9. Problemas frecuentes

| Situación | Acción sugerida |
|---|---|
| No aparecen horarios | Comprueba servicio, fecha, profesional, horarios y bloqueos; prueba otro día. |
| Se perdió un horario al confirmar | Vuelve a consultar disponibilidad y elige otra franja. |
| Un botón devuelve error o no aparecen datos | Actualiza la vista, verifica el rol y avisa al administrador; no repitas pagos sin verificar su estado. |
| No llegan mensajes | Revisa proveedor, credenciales, destinatario y registro de envíos. |
| Una función de voz no responde | Verifica permisos del navegador, configuración del proveedor y conectividad; registra la atención manualmente. |
| El navegador muestra una sesión pero las operaciones fallan | Cierra sesión y verifica la API; existe una ruta de demostración en el cliente que puede mostrar una sesión ficticia ante ciertas excepciones. |
