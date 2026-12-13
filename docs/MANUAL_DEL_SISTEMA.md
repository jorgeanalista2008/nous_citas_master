# Manual del sistema — CitasSistema

**Alcance:** análisis del repositorio instalado localmente, revisión del código y esquema aplicado hasta la migración 018. Fecha de referencia: 12 de diciembre de 2026. Este manual describe capacidades encontradas en el código; no certifica que todos los flujos se hayan probado de extremo a extremo. La verificación realizada durante la instalación cubrió respuesta HTTP de la interfaz y `/api/health`, conexión a PostgreSQL y carga de datos semilla.

**Documentos relacionados:** [manual de usuarios](MANUAL_DE_USUARIOS.md), [diccionario de datos](DICCIONARIO_DE_DATOS.md) y [análisis de mejoras](ANALISIS_Y_PLAN_DE_MEJORA.md).

## 1. Propósito y alcance funcional

El sistema reúne una página pública de servicios y reserva, atención de citas, expedientes y operaciones clínicas, cobros, caja, inventario, comunicaciones y administración de varias clínicas. Está orientado originalmente a centros de salud, con referencias concretas a rehabilitación, Perú y soles. Una clínica se identifica con `clinic_id`; el código contiene mecanismos de contexto de clínica, roles y validación de titularidad. Estas defensas requieren pruebas integrales antes de gestionar información real.

### Actores

| Actor | Responsabilidad principal | Vista principal |
|---|---|---|
| Visitante | Consultar información y reservar. | Página pública y asistente de reserva. |
| Paciente (`PACIENTE`) | Consultar su información, citas, recetas y pagos; reservar. | Portal del paciente. |
| Recepción (`RECEPCION`) | Gestionar admisión, citas y caja. | Mesa de admisión, agenda, caja. |
| Profesional (`PROFESIONAL`) | Consultar agenda y realizar atenciones clínicas. | Cola de consulta, agenda y ficha clínica. |
| Administrador de clínica (`ADMIN_CLINIC`) | Gestionar operación, caja, inventario y comunicaciones de la sede. | Panel operativo y herramientas de sede. |
| Superadministrador (`SUPER_ADMIN`) | Administrar clínicas y usuarios globales y consultar vistas de red. | Panel de red, administradores, finanzas y auditoría. |

**Alcance de permisos:** los menús del navegador se definen en `App.tsx` y `Sidebar.tsx`; la API tiene sus propias reglas `@Roles`, guardias y verificaciones de propiedad. No son intercambiables. Por ejemplo, inventario tiene operaciones API para recepción, mientras que su pantalla principal solo se habilita para administración y supervisión. Algunos endpoints no declaran `@Roles`; hay que revisar sus guardias y servicios antes de determinar el acceso efectivo. Superadministrador no aparece expresamente en todas las listas de roles; no se debe asumir acceso irrestricto a cada operación sin probarlo.

## 2. Arquitectura y estructura

```mermaid
flowchart LR
  Navegador -->|HTTP :5173| Web[React + Vite]
  Web -->|proxy /api| API[NestJS :3000 red interna]
  API --> DB[(PostgreSQL 16)]
  API -. configuración opcional .-> Servicios[Correo, Telegram, DNI, IA, Turnstile]
```

- `apps/frontend`: interfaz React, navegación por vistas, componentes y cliente API.
- `apps/backend`: controladores NestJS, servicios, DTO, guardias, autenticación y tareas.
- `packages/shared-types`: contratos y tipos compartidos; se compilan antes del backend.
- `db/migrations` y `apps/backend/src/database/migrations`: SQL de la estructura.
- `db/seeds`: datos de demostración; **no son un mecanismo de actualización repetible**.
- `compose.yaml`, `Dockerfile`: entorno local con tres contenedores y un volumen persistente.
- `docs`: documentación existente y nuevos manuales.

## 3. Catálogo de funciones

| Módulo | Funciones encontradas | Actores principales / dependencia |
|---|---|---|
| Identidad y sesión | Login, renovación, perfil, salida, solicitud y restablecimiento de contraseña. | Usuarios autenticados; recuperación requiere correo configurado. |
| Sitio y marca | Página de inicio, contenidos de servicios, imagen y datos públicos de clínica. | Público; parte del contenido y preguntas frecuentes es estático. |
| Reserva | Selección de especialidad/servicio y profesional, disponibilidad, datos, políticas, modalidad de pago y confirmación. | Público/paciente; verificación antibot e integraciones sujetas a configuración. |
| Autogestión | Consulta mediante token y acciones de confirmar, cancelar y reprogramar. | Persona con enlace/token; correo debe poder entregarse para ese canal. |
| Citas y agenda | Crear, consultar, confirmar, registrar llegada, iniciar, completar, marcar inasistencia, cancelar, reprogramar y consultar historial. | Recepción, administración, profesionales o paciente según operación. |
| Pacientes | Registrar, listar, consultar, actualizar y eliminar lógicamente; búsqueda por documento e historial. | Permisos por endpoint y titularidad para pacientes. Consulta DNI externa requiere credencial. |
| Catálogos clínicos y horarios | Especialidades, servicios, profesionales, asignaciones, horarios y bloqueos. | Lectura pública en determinados endpoints; administración en escritura según controlador. |
| Atención clínica | Registros, tratamientos, sesiones, prescripciones, mapa de dolor y evolución; precarga y finalización. | Profesional y administración según acción; paciente consulta determinados recursos propios. |
| Voz e IA clínica | Procesar/transcribir, generar resumen y briefing, guardar y descontar insumos; protocolos, macros y vademécum. | Funciones disponibles en código; proveedores y credenciales condicionan el funcionamiento. Deben revisarse los resultados clínicos. |
| Caja | Apertura, movimientos, estado del día, cierre e historial. | Administración y recepción; historial restringido por API. |
| Pagos | Registro y consulta, transacciones y recepción de webhooks. | Administración/recepción/paciente según operación. No asumir cobros reales: revisar proveedor y firma antes de integrar. |
| Inventario | Productos, niveles mínimos, movimientos y alertas; vinculación de insumos con atención. | Administración; lectura o movimientos adicionales según endpoint. |
| Comunicaciones | Plantillas, registros de envío, correo de prueba y barrido de recordatorios. | Administración y recepción según operación; requiere proveedor. |
| Telegram | Webhook, código de vinculación, cuenta y activación de resumen diario. | Personal autorizado; requiere bot configurado y conectividad. |
| Administración global | Resumen, alta/edición y estado de clínicas, usuarios, finanzas y auditoría. | Superadministrador; disponibilidad de cada indicador depende de sus datos. |
| Salud técnica | `/api/health` y `/api/health/database`. | Monitoreo; no equivale a comprobar todos los módulos. |

## 4. Flujo de citas y reglas técnicas

1. Se consultan servicios y disponibilidad para un profesional, servicio y fecha.
2. La reserva pública registra datos del paciente y de la cita; el motor utiliza una transacción y bloqueos consultivos de PostgreSQL para reducir conflictos de reserva concurrente. Los mensajes y condiciones exactas dependen del flujo y sus validaciones.
3. Recepción confirma y registra llegada; el profesional inicia y finaliza. Se registran cambios en el historial.
4. La persona autorizada puede cancelar o reprogramar conforme a las validaciones implementadas.

Las transiciones de `packages/shared-types/src/appointments.ts` son:

| Estado | Siguientes estados permitidos por el contrato compartido |
|---|---|
| `pending` | `confirmed`, `cancelled`, `no_show` |
| `confirmed` | `checked_in`, `in_progress`, `cancelled`, `no_show` |
| `checked_in` | `in_progress`, `cancelled` |
| `in_progress` | `completed`, `cancelled` |
| `completed`, `cancelled`, `no_show` | Ninguno |

Cada endpoint puede imponer restricciones adicionales. La documentación antigua presenta un diagrama más restrictivo; utilizar el código y pruebas como referencia y resolver la divergencia antes de definir políticas de negocio.

## 5. Seguridad e integraciones: estado y precauciones

- Hay JWT, cookie HttpOnly de renovación, hash bcrypt, guardias y validación de pertenencia a paciente en determinadas rutas. El aislamiento por clínica debe auditarse por operación; la presencia de `clinic_id` o un guardia no prueba cobertura completa.
- En `LoginPage.tsx` existe un `catch` que construye una sesión de demostración en el cliente bajo ciertos errores. La API puede seguir rechazando el token ficticio, pero la interfaz puede aparentar acceso. Retirar o aislar explícitamente antes de producción.
- En `PaymentsService.processWebhook` la firma se comprueba solo si llegan secreto y firma; el controlador obtiene el secreto de una cabecera. Esto requiere rediseño y pruebas antes de aceptar webhooks de terceros; no es evidencia de pagos seguros en producción.
- `GatewayPaymentProvider` devuelve una transacción aprobada y un comprobante simulados (`mock-gateway`); no conecta con una pasarela bancaria real. Un estado de pago completado en este proveedor no acredita un cobro.
- Las credenciales locales de prueba, el secreto de desarrollo y la cuenta PostgreSQL del Compose no son aptos para datos reales. El despliegue actual solo publica el frontend en loopback.
- Correo, identificaciones, almacenamiento, IA, Telegram y Turnstile dependen de credenciales, red y configuración externa. La instalación actual no demuestra esas integraciones.
- Las variables de entorno de referencia están en `.env.example`; la configuración Docker actual declara valores de desarrollo en `compose.yaml`. No guardar secretos reales en Git.
- El proyecto original incluye licencia propietaria en `LICENSE`; revisar condiciones de uso y adaptación con el titular.

## 6. Operación local

**Requisitos:** Docker y Compose. Desde la raíz:

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 backend
docker compose logs --tail=100 frontend
docker compose down
```

La URL es `http://localhost:5173`; el frontend conecta a la API mediante `/api`. `docker compose down` no elimina el volumen `citas-db`. Las migraciones se ejecutan al iniciar el backend; se cargaron las semillas una vez en esta instalación. Para una base nueva, seguir el comando documentado en `README.md`. No repetir las semillas sobre datos existentes. Después de editar código, reconstruir con `docker compose up -d --build`: la imagen copia el código y no utiliza montaje en vivo.

**Recuperación:** mantener copias probadas del volumen/base de datos, gestionar retención y restaurar primero en un entorno aislado. No ejecutar `db:reset`, borrar volúmenes ni repetir semillas sin verificar el impacto y disponer de respaldo. Las tareas de correo, IA y otros servicios no forman parte de la prueba de salud.

## 7. Calidad y mantenimiento

Los scripts del proyecto incluyen `npm test`, `npm run test:e2e`, `npm run lint` y compilaciones separadas. Requieren dependencias y, para algunos casos, una base de pruebas aislada. No se ejecutó la batería completa al redactar estos manuales. La instalación Docker informó vulnerabilidades de dependencias; evaluar `npm audit` y actualizar con pruebas, evitando aplicar correcciones incompatibles automáticamente. Antes de producción hacen falta pruebas de roles, aislamiento entre clínicas, concurrencia de agenda, restauración, seguridad, integraciones y flujos completos por rol.

## 8. Referencia técnica de rutas

Todas las rutas siguientes utilizan prefijo `/api`. El inventario enumera decoradores HTTP encontrados en controladores; es un índice técnico, no una garantía de que la interfaz exponga cada acción ni de acceso autorizado. Consultar `@Public`, `@Roles`, guardias, DTO y lógica del controlador correspondiente.

### `admin`

Fuente: `apps/backend/src/modules/admin/admin.controller.ts`.

- `GET /api/admin/overview`
- `GET /api/admin/clinics`
- `POST /api/admin/clinics`
- `PUT /api/admin/clinics/:id`
- `PATCH /api/admin/clinics/:id/status`
- `GET /api/admin/finance`
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PATCH /api/admin/users/:id/status`
- `GET /api/admin/audit`

### `public`

Fuente: `apps/backend/src/modules/admin/public-clinic.controller.ts`.

- `GET /api/public/clinic-branding`

### `ai`

Fuente: `apps/backend/src/modules/ai/ai.controller.ts`.

- `POST /api/ai/chat`
- `GET /api/ai/knowledge`

### `appointments`

Fuente: `apps/backend/src/modules/appointments/appointments.controller.ts`.

- `GET /api/appointments/availability`
- `GET /api/appointments/self-service/:token`
- `POST /api/appointments/self-service/:token/confirm`
- `POST /api/appointments/self-service/:token/cancel`
- `POST /api/appointments/self-service/:token/reschedule`
- `GET /api/appointments`
- `GET /api/appointments/:id`
- `POST /api/appointments/public-book`
- `POST /api/appointments/book`
- `POST /api/appointments`
- `PATCH /api/appointments/:id/confirm`
- `PATCH /api/appointments/:id/check-in`
- `PATCH /api/appointments/:id/start`
- `PATCH /api/appointments/:id/complete`
- `PATCH /api/appointments/:id/no-show`
- `PATCH /api/appointments/:id/cancel`
- `POST /api/appointments/:id/reschedule`
- `GET /api/appointments/:id/history`
- `DELETE /api/appointments/:id`

### `auth`

Fuente: `apps/backend/src/modules/auth/auth.controller.ts`.

- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `POST /api/auth/logout`
- `GET /api/auth/me`

### `cash`

Fuente: `apps/backend/src/modules/cash/cash.controller.ts`.

- `POST /api/cash/open`
- `POST /api/cash/:id/close`
- `POST /api/cash/:id/movements`
- `GET /api/cash/today`
- `GET /api/cash/history`

### `clinical/knowledge`

Fuente: `apps/backend/src/modules/clinical/clinical-knowledge.controller.ts`.

- `GET /api/clinical/knowledge/overview`
- `POST /api/clinical/knowledge/protocols`
- `PUT /api/clinical/knowledge/protocols/:id`
- `DELETE /api/clinical/knowledge/protocols/:id`
- `POST /api/clinical/knowledge/vademecum`
- `PUT /api/clinical/knowledge/vademecum/:id`
- `DELETE /api/clinical/knowledge/vademecum/:id`
- `POST /api/clinical/knowledge/macros`
- `PUT /api/clinical/knowledge/macros/:id`
- `DELETE /api/clinical/knowledge/macros/:id`
- `PUT /api/clinical/knowledge/voice-settings`
- `GET /api/clinical/knowledge/alerts-audit`

### `clinical`

Fuente: `apps/backend/src/modules/clinical/clinical.controller.ts`.

- `POST /api/clinical/records`
- `GET /api/clinical/records/patient/:patientId`
- `GET /api/clinical/records/:id`
- `POST /api/clinical/treatments`
- `GET /api/clinical/treatments/patient/:patientId`
- `GET /api/clinical/treatments/:id`
- `POST /api/clinical/treatments/:treatmentId/sessions`
- `GET /api/clinical/treatments/:treatmentId/sessions`
- `POST /api/clinical/prescriptions`
- `GET /api/clinical/prescriptions/patient/:patientId`
- `GET /api/clinical/prescriptions/:id`
- `PUT /api/clinical/pain-map`
- `GET /api/clinical/patients/:patientId/pain-map`
- `GET /api/clinical/patients/:patientId/pain-map/evolution`
- `POST /api/clinical/voice-assistant/process`
- `POST /api/clinical/voice-assistant/save`
- `POST /api/clinical/voice-assistant/transcribe`
- `POST /api/clinical/voice-assistant/patient-summary`
- `GET /api/clinical/voice-assistant/briefing/:patientId`
- `POST /api/clinical/voice-assistant/deduct-supplies`
- `GET /api/clinical/patients/:patientId/preload`
- `POST /api/clinical/consultations/finalize`

### `emails`

Fuente: `apps/backend/src/modules/emails/emails.controller.ts`.

- `GET /api/emails/templates`
- `POST /api/emails/templates`
- `PUT /api/emails/templates/:id`
- `POST /api/emails/send-test`
- `GET /api/emails/logs`
- `POST /api/emails/reminders/sweep`

### `health`

Fuente: `apps/backend/src/modules/health/health.controller.ts`.

- `GET /api/health`
- `GET /api/health/database`

### `inventory`

Fuente: `apps/backend/src/modules/inventory/inventory.controller.ts`.

- `GET /api/inventory`
- `GET /api/inventory/alerts`
- `GET /api/inventory/movements`
- `POST /api/inventory`
- `POST /api/inventory/movements`
- `GET /api/inventory/:id`
- `PUT /api/inventory/:id`
- `DELETE /api/inventory/:id`

### `patients`

Fuente: `apps/backend/src/modules/patients/patients.controller.ts`.

- `POST /api/patients`
- `GET /api/patients`
- `GET /api/patients/by-document`
- `GET /api/patients/:id`
- `GET /api/patients/:id/history`
- `PATCH /api/patients/:id`
- `DELETE /api/patients/:id`

### `payments`

Fuente: `apps/backend/src/modules/payments/payments.controller.ts`.

- `POST /api/payments`
- `GET /api/payments/:id`
- `GET /api/payments`
- `POST /api/payments/webhook/:provider`

### `professionals`

Fuente: `apps/backend/src/modules/professionals/professionals.controller.ts`.

- `GET /api/professionals`
- `GET /api/professionals/:id`
- `POST /api/professionals`
- `PATCH /api/professionals/:id`
- `DELETE /api/professionals/:id`
- `POST /api/professionals/:id/services`

### `schedules`

Fuente: `apps/backend/src/modules/schedules/schedules.controller.ts`.

- `GET /api/schedules/professionals/:professionalId`
- `PUT /api/schedules/professionals/:professionalId`
- `GET /api/schedules/professionals/:professionalId/blocks`
- `POST /api/schedules/blocks`
- `DELETE /api/schedules/blocks/:blockId`

### `services`

Fuente: `apps/backend/src/modules/services/services.controller.ts`.

- `GET /api/services`
- `GET /api/services/:id`
- `POST /api/services`
- `PATCH /api/services/:id`
- `DELETE /api/services/:id`

### `specialties`

Fuente: `apps/backend/src/modules/specialties/specialties.controller.ts`.

- `GET /api/specialties`
- `GET /api/specialties/:id`
- `POST /api/specialties`
- `PATCH /api/specialties/:id`
- `DELETE /api/specialties/:id`

### `telegram`

Fuente: `apps/backend/src/modules/telegram/telegram.controller.ts`.

- `POST /api/telegram/webhook`
- `POST /api/telegram/link-code`
- `GET /api/telegram/account`
- `POST /api/telegram/daily-summary/trigger`
