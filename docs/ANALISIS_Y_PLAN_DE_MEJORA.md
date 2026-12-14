# Análisis y plan de mejora — plataforma configurable para consultorios y clínicas

**Fecha de referencia:** 12 de diciembre de 2026. Análisis basado en revisión de código, documentación existente y esquema local. La interfaz, la API y la conexión a base de datos respondieron durante la instalación; no se realizó una auditoría de seguridad completa, investigación con usuarios ni pruebas funcionales exhaustivas. Las propuestas siguientes requieren validación de producto y, para datos reales, revisión técnica y normativa aplicable al país.

**Avance del 13 de diciembre:** se eliminó la sesión ficticia ante errores, se deshabilitaron los pagos en línea simulados y sus webhooks, y la reserva pública ofrece pago en recepción. Las filas siguientes conservan los hallazgos de la revisión original; la integración segura de una pasarela real y las demás tareas siguen pendientes.

## 1. Objetivo de producto

Convertir la base actual, centrada en un centro peruano de fisioterapia, en una plataforma que pueda configurarse para consultorios individuales, clínicas con varias especialidades y redes con varias sedes. Mantener una experiencia sencilla para quien solo necesita agenda y recepción, con capacidades clínicas y administrativas activables cuando aporten valor.

### Perfiles de ejemplo

| Perfil | Necesidad | Configuración inicial sugerida |
|---|---|---|
| Consultorio individual | Agenda, pacientes, recordatorios y cobros básicos. | Un profesional; atención clínica y pagos en línea opcionales. |
| Clínica multidisciplinaria | Varios profesionales, servicios, recepción, horarios y caja. | Catálogos, permisos por rol, agenda compartida, caja e informes. |
| Centro de rehabilitación | Tratamientos por sesiones, dolor y seguimiento. | Activar mapa de dolor, EVA, sesiones y plantillas pertinentes. |
| Red de clínicas | Gestión separada por organización y sede, seguimiento global. | Supervisión explícita por sede, permisos y reportes agregados. |

Son hipótesis para diseño; confirmar con usuarios reales antes de implementarlas. Cada organización debe poder definir su propio flujo, sin asumir que todas las consultas tienen el mismo proceso clínico o financiero.

## 2. Hallazgos del código actual

| Hallazgo y evidencia | Efecto | Prioridad |
|---|---|---|
| El inicio de sesión tiene un `catch` que construye `demo-session-token` y permisos `['*']` en el cliente (`apps/frontend/src/pages/login/LoginPage.tsx`). Las solicitudes a la API todavía pueden ser rechazadas. | Puede mostrarse una sesión aparente ante ciertas excepciones; confunde y dificulta verificar acceso. | P0 |
| Webhook de pagos verifica firma solo si recibe secreto y firma; el secreto se recibe por cabecera (`payments.controller.ts`, `payments.service.ts`). | No hay base suficiente para considerar segura la integración de pagos. | P0 |
| `GatewayPaymentProvider` fabrica identificador, autorización y resultado `completed` con `mock-gateway` (`providers/gateway-payment.provider.ts`). | Puede aparentar que un pago se completó sin cobrarlo realmente; no habilitarlo para cobros reales. | P0 |
| Menús y vistas están definidos por rol en `App.tsx` y `Sidebar.tsx`, mientras controladores declaran sus propios roles; por ejemplo recepción tiene operaciones de inventario en API pero no su vista principal. | Inconsistencias y experiencias incompletas; ocultar un menú no define autorización. | P0 |
| Textos, marcas, tratamientos, moneda o referencias a Perú aparecen en interfaz, catálogos y configuración; `LandingPage.tsx` usa `MOCK_FAQS` y `appointmentFlow.ts` contiene textos en soles. | Cambiar de consultorio exige cambios de código y puede mostrar información incorrecta. | P1 |
| Hay opciones de demostración, integraciones externas y datos iniciales; `.env.example` contiene valores de ejemplo. | La interfaz puede sugerir capacidades que dependen de configuración o validación. | P1 |
| El flujo de reserva tiene seis hitos fijos y algunos métodos de pago específicos (`appointmentFlow.ts`, componentes de booking). | Para servicios simples puede ser largo; no todas las clínicas usan los mismos medios o datos. | P1 |
| El diagrama de estados de la documentación anterior difiere de `APPOINTMENT_TRANSITIONS`. | Usuarios y desarrolladores pueden aplicar reglas contradictorias. | P1 |
| El Compose local copia código a imágenes, usa secretos de desarrollo y no automatiza un primer seed idempotente. | Adecuado para demostración; requiere mejoras para desarrollo repetible y producción. | P1 |
| La instalación `npm ci` informó 42 vulnerabilidades (30 moderadas, 7 altas y 5 críticas), sin evaluación de explotabilidad. | Es necesario revisar dependencia afectada y exposición, sin asumir que cada hallazgo sea explotable. | P0 |

P0 = antes de datos reales o publicación; P1 = base del producto adaptable; P2 = ampliaciones tras validar necesidades.

## 3. Diagnóstico de experiencia de usuario

### 3.1 Público y paciente

**Situación:** el asistente separa selección, fecha, datos, revisión, pago y confirmación. Es claro como guía, pero exige recorrer pasos fijos y contiene decisiones que pueden no aplicar a todos los consultorios.

**Mejoras propuestas:**

1. Definir un paso a paso adaptable: si solo existe una especialidad o profesional, preseleccionar sin ocultar el contexto; omitir el pago cuando se cobre presencialmente.
2. Mostrar desde el inicio duración, precio o explicación de precio pendiente, sede, modalidad y disponibilidad, con lenguaje específico de la clínica.
3. Conservar los datos ingresados al retroceder; explicar errores junto al campo y ofrecer alternativas cuando se ocupe un horario.
4. Diferenciar claramente **solicitud enviada**, **cita confirmada** y **pago acreditado**. Evitar presentar un pago como procesado si solo se registró una intención.
5. Diseñar para móvil, teclado, lectores de pantalla, tamaño de letra y contraste. No depender solo del color para indicar estados.
6. Permitir administrar citas y contactar a la clínica desde la confirmación, con un canal alternativo cuando el correo no esté disponible.

**Validar con usuarios:** tasa de finalización, abandono por paso, tiempo de reserva, errores de campo y comprensión de precio/confirmación. Probar al menos reserva móvil con personas que no conozcan el sistema.

### 3.2 Recepción

- Priorizar una agenda diaria con búsqueda por nombre/documento/teléfono configurable, filtros por profesional y sede, y acciones contextuales para confirmar, llegada y cobro.
- Mostrar de forma consistente estado de cita, hora, profesional, duración y pago; evitar que una misma acción cambie de ubicación entre lista y tablero.
- Crear una reserva rápida sin obligar a repetir información ya registrada; señalar coincidencias para evitar pacientes duplicados.
- Mostrar confirmación, resultado y posibilidad de corregir errores antes de efectuar acciones irreversibles.
- Medir tiempo de check-in, tiempo de reserva telefónica y número de clics; observar en recepción real, respetando privacidad.

### 3.3 Profesional

- Presentar primero agenda, paciente actual y tareas pendientes; habilitar un resumen clínico configurable por especialidad.
- Separar campos comunes (motivo, antecedentes, evaluación y plan) de módulos opcionales como EVA, mapa de dolor o sesiones terapéuticas.
- Mantener guardado visible, distinguir borrador y registro finalizado, advertir cambios sin guardar y permitir navegación con teclado.
- Identificar cualquier texto generado por IA, pedir revisión profesional y mostrar claramente si se envió audio/texto a terceros.
- Medir tiempo para localizar al paciente y completar una atención, errores de guardado y satisfacción del profesional.

### 3.4 Administración

- Ofrecer un asistente inicial de configuración: perfil, sede, profesionales, servicios, disponibilidad, métodos de cobro y comunicaciones.
- Sustituir un menú completo para todos por módulos activados y permisos reales; explicar por qué una opción está deshabilitada.
- Reunir configuración de clínica en una sección coherente con vista previa y prueba de conexión de cada integración.
- Añadir indicadores con definición, rango de fechas, moneda y origen; no mezclar datos de demostración con datos reales.

## 4. Modelo propuesto de configuración

Se propone definir una jerarquía explícita, sujeta a diseño y migración:

| Nivel | Ejemplos de configuración | Responsable | Regla propuesta |
|---|---|---|---|
| Plataforma | Módulos disponibles, límites y políticas globales. | Superadministración. | Valor máximo permitido; no incluir secretos en el navegador. |
| Organización/clínica | Nombre comercial, marca, país, idioma, moneda, zona horaria, documentos, políticas, módulos. | Administración de organización. | Predeterminado para sus sedes; aislamiento por organización. |
| Sede | Dirección, contacto, horarios, servicios y cajas. | Administración autorizada. | Puede heredar o sobrescribir configuraciones permitidas. |
| Profesional | Servicios, duración, agenda, bloques y preferencias. | Administración/profesional autorizado. | Hereda sede; no puede ampliar permisos. |
| Servicio | Nombre, duración, precio, preparación, modalidad y campos requeridos. | Administración autorizada. | Validación compatible con clínica y sede. |
| Usuario | Idioma, accesibilidad y preferencias visuales. | Usuario. | No modifica políticas clínicas ni permisos. |

**No confundir clínica con sede:** el proyecto usa `clinics` como entidad de aislamiento; antes de introducir sedes hay que decidir si una clínica actual representa una organización o una sede, diseñar relaciones y migrar datos sin mezclar información de pacientes. Registrar versión de configuración, responsable y fecha de modificación. En caso de conflicto, documentar precedencia y mostrar al administrador qué valor se aplica y de dónde proviene.

### Catálogo de ajustes prioritarios

| Área | Ajustes | Validaciones y cuidado |
|---|---|---|
| Identidad visual | Nombre, logo, colores, textos, datos de contacto, página pública. | Contraste, vista previa, tamaños permitidos; evitar contenido estático de otra clínica. |
| Localización | País, moneda, zona horaria, idioma, formato de fecha y teléfono. | Guardar fecha/hora de forma consistente; conversión en horario de verano; moneda por transacción. |
| Identificación | Tipos de documento, longitud y formato por país. | DNI/RENIEC opcionales; evitar asumir que todas las personas tienen DNI peruano. |
| Agenda | Duración, intervalos, anticipación, horizonte, pausas, feriados, bloqueos, cancelación. | Validar en backend y frontend; zona de la sede; conflicto concurrente. |
| Servicios | Especialidad, duración, precio, profesional, sede, modalidad presencial/virtual. | Historial conserva precio y duración al momento de reserva. |
| Flujo de reserva | Pasos requeridos, consentimiento, pago, campos obligatorios, selección de profesional. | Configuración accesible y versionada; no ocultar requisitos obligatorios. |
| Roles | Roles base y permisos por acción, ámbito y sede. | Autorización efectiva del lado servidor; mínimos privilegios; auditoría. |
| Historia clínica | Plantillas y campos por especialidad, mapa de dolor y sesiones opcionales. | Versión de formulario, trazabilidad y control de acceso; no borrar datos al desactivar un módulo. |
| Finanzas | Moneda, impuestos, medios de pago, caja, comprobantes. | Evitar activar cobros reales sin proveedor validado y conciliación. |
| Comunicaciones | Canales, remitente, plantillas, horarios, recordatorios, consentimiento y variables. | Prueba de conexión, registro de entrega y reglas contra duplicados. |
| Módulos | Agenda, clínica, caja, inventario, voz, comunicaciones y portal. | El módulo desactivado oculta vistas y restringe API; preservar datos históricos. |
| Integraciones | Proveedor de correo, identidad, almacenamiento, IA, pagos y bot. | Credenciales por entorno y organización en almacén seguro; estado y pruebas de conexión. |

## 5. Diseño técnico propuesto

1. **Inventario y contrato:** localizar constantes, textos y catálogos fijos; clasificar en plataforma, clínica, sede, profesional y servicio. Definir esquema tipado, valores por defecto, validaciones y migraciones.
2. **Configuración por organización:** diseñar tablas y API protegida. Evitar una sola columna JSON sin esquema ni historial para toda la configuración; usar columnas tipadas para ajustes críticos y JSON versionado solo donde tenga sentido.
3. **Capacidades y permisos:** representar módulos disponibles, rol y permisos efectivos. El backend debe comprobar ambos; el frontend usa un endpoint de capacidades para construir el menú, sin sustituir controles del servidor.
4. **Plantillas clínicas:** formularios versionados con campos comunes y extensiones por especialidad, validación del servidor y registros vinculados a la versión vigente al guardar.
5. **Localización:** parametrizar país y moneda; sustituir textos y servicios fijos por catálogos y traducciones. Fechas y horarios con zona explícita por sede.
6. **Observabilidad y operaciones:** registros sin datos sensibles innecesarios, métricas de error/entrega y restauraciones verificadas. Separar demo y producción de forma inequívoca.
7. **Migración gradual:** crear una configuración inicial equivalente a la clínica actual; conservar IDs e historial; ensayar migraciones y vuelta atrás sobre copias de prueba.

## 6. Hoja de ruta y criterios de aceptación

| Fase | Entregables | Criterios de aceptación |
|---|---|---|
| 0. Base confiable | Eliminar sesión ficticia en producción; rehacer validación de webhook con secreto del servidor; revisar dependencias, permisos y fuga entre clínicas; desactivar integraciones no verificadas. | Login fallido o excepción no crea sesión; webhook sin firma válida se rechaza; pruebas entre dos clínicas y por rol pasan; hallazgos críticos tienen resolución o plan verificado. |
| 1. Configuración mínima | Perfil de clínica, marca, localización, especialidades, servicios, profesionales y horarios; asistente inicial. | Dos clínicas de prueba muestran marca/catálogos propios sin cambiar código; cambios no afectan a la otra; la reserva respeta la zona y horarios. |
| 2. Agenda y experiencia | Reserva adaptable, agenda de recepción, mensajes y estados coherentes, accesibilidad. | Una clínica de un profesional reserva sin pasos redundantes; otra con varios permite elegir; tests de concurrencia y teclado pasan. |
| 3. Módulos y roles | Activación por clínica, matriz de permisos, pantallas de gestión y pruebas de API. | Desactivar módulo oculta vista y bloquea API sin borrar histórico; usuarios sin permiso reciben rechazo; auditoría registra cambios. |
| 4. Atención adaptable | Plantillas versionadas, campos específicos, módulos de rehabilitación opcionales y revisión de IA. | Dos especialidades usan formularios distintos; registros antiguos conservan versión; IA no guarda sin confirmación. |
| 5. Integraciones y escala | Configuración verificable de proveedores, comunicaciones, pagos, copias de seguridad y supervisión de red. | Flujo de prueba de extremo a extremo por proveedor; rechazos de firma; recuperación de copia demostrada; métricas por sede verificables. |

No asignar plazos hasta acordar alcance, equipo y países objetivo. Cada fase debe incluir diseño, migraciones, pruebas automatizadas, revisión de seguridad y manual actualizado.

## 7. Pruebas recomendadas

- **Roles y aislamiento:** dos clínicas, usuarios de cada rol, identificadores ajenos en cada endpoint, suspensión y supervisión global; probar tanto interfaz como API.
- **Agenda:** reservas simultáneas del mismo horario, reprogramación con conflicto, cancelación, feriados, diferencias de zona y cambios de horario de verano.
- **Experiencia:** pruebas observadas con recepción, profesional y paciente; accesibilidad con teclado, lector de pantalla, contraste y móvil; mensajes y recuperación ante fallo.
- **Configuración:** herencia, sobrescritura, cambios concurrentes, auditoría y no afectación de datos históricos.
- **Finanzas:** idempotencia, firma de webhook, cobros fallidos, conciliación y reconciliación frente al proveedor antes de habilitar pagos reales.
- **Operación:** respaldo/restauración, migración repetida, actualizaciones y ausencia de secretos en registros. Ejecutar auditoría de dependencias con revisión de alcance.
- **Clínica:** validación de campos y revisión de IA por profesionales; evaluar regulación y requisitos de privacidad correspondientes a cada jurisdicción.

## 8. Decisiones que debe tomar el propietario

1. Países, idiomas, monedas y tipos de consultorio que se atenderán primero.
2. Si el primer producto será para un consultorio individual o para varias clínicas y sedes.
3. Qué módulos son imprescindibles en la primera versión: agenda, historia clínica, caja, inventario, comunicaciones o pagos.
4. Quién configura cada clínica, qué roles necesita y qué información puede consultar cada uno.
5. Qué integraciones serán reales desde el inicio y qué proveedor se utilizará para cada una.
6. Qué datos deben migrarse del sistema actual y cuáles son solo de demostración.
7. Confirmar condiciones de uso y adaptación de la licencia original con el titular.
