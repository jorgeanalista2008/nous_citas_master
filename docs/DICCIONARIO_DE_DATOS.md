# Diccionario de datos — CitasSistema

Esquema PostgreSQL `public` de la instalación local, consultado el 12 de diciembre de 2026 tras aplicar las migraciones 001–018. Inventario de estructura, no de datos de pacientes. Los nombres y restricciones reflejan la base instalada; cambios posteriores requieren actualizar este documento.

**Lectura:** PK = clave primaria; FK = clave foránea; UQ = restricción única. «Nulo: Sí» permite NULL. Un valor predeterminado no garantiza que la aplicación lo utilice. Los tipos `USER-DEFINED` aparecen con el nombre del enum. Los campos `jsonb` contienen estructuras flexibles cuya forma debe consultarse en los DTO y servicios. Las marcas horarias deben interpretarse según su tipo SQL y la zona configurada.

El esquema contiene **44 tablas** y **501 columnas**.

## `_migrations`

Control de migraciones aplicadas.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `integer` | No | `nextval('_migrations_id_seq'::regclass)` | PK |
| `name` | `character varying(255)` | No | — | UQ* |
| `applied_at` | `timestamp with time zone` | Sí | `now()` | — |

## `appointment_status_history`

Historial de cambios de estado de una cita.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `appointment_id` | `uuid` | No | — | FK → appointments.id |
| `from_status` | `appointment_status` | Sí | — | — |
| `to_status` | `appointment_status` | No | — | — |
| `changed_by` | `uuid` | Sí | — | FK → users.id |
| `reason` | `text` | Sí | — | — |
| `changed_at` | `timestamp with time zone` | Sí | `now()` | — |

## `appointments`

Reservas y estado de atención.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `service_id` | `uuid` | No | — | FK → services.id |
| `appointment_date` | `date` | No | — | — |
| `start_time` | `time without time zone` | No | — | — |
| `end_time` | `time without time zone` | No | — | — |
| `status` | `appointment_status` | No | `'pending'::appointment_status` | — |
| `notes` | `text` | Sí | — | — |
| `internal_notes` | `text` | Sí | — | — |
| `cancellation_reason` | `text` | Sí | — | — |
| `cancelled_at` | `timestamp with time zone` | Sí | — | — |
| `checked_in_at` | `timestamp with time zone` | Sí | — | — |
| `completed_at` | `timestamp with time zone` | Sí | — | — |
| `reminder_sent` | `boolean` | Sí | `false` | — |
| `reminder_sent_at` | `timestamp with time zone` | Sí | — | — |
| `created_by` | `uuid` | Sí | — | FK → users.id |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `audit_logs`

Eventos de auditoría.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `user_id` | `uuid` | Sí | — | FK → users.id |
| `action` | `character varying(100)` | No | — | — |
| `resource_type` | `character varying(100)` | No | — | — |
| `resource_id` | `uuid` | Sí | — | — |
| `old_values` | `jsonb` | Sí | — | — |
| `new_values` | `jsonb` | Sí | — | — |
| `ip_address` | `character varying(45)` | Sí | — | — |
| `user_agent` | `text` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `cash_movements`

Movimientos de caja.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `cash_register_id` | `uuid` | No | — | FK → cash_registers.id |
| `payment_id` | `uuid` | Sí | — | FK → payments.id |
| `type` | `movement_type` | No | — | — |
| `amount` | `numeric(10,2)` | No | — | — |
| `description` | `text` | No | — | — |
| `reference` | `character varying(100)` | Sí | — | — |
| `created_by` | `uuid` | No | — | FK → users.id |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `cash_session_id` | `uuid` | Sí | — | FK → cash_registers.id |

## `cash_registers`

Turnos y arqueos de caja.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `name` | `character varying(100)` | No | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `current_balance` | `numeric(10,2)` | Sí | `0` | — |
| `opened_at` | `timestamp with time zone` | Sí | — | — |
| `closed_at` | `timestamp with time zone` | Sí | — | — |
| `opened_by` | `uuid` | Sí | — | FK → users.id |
| `closed_by` | `uuid` | Sí | — | FK → users.id |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `opening_amount` | `numeric(10,2)` | No | `0` | — |
| `closing_amount` | `numeric(10,2)` | Sí | — | — |
| `difference` | `numeric(10,2)` | Sí | — | — |
| `session_date` | `date` | Sí | — | — |
| `notes` | `text` | Sí | — | — |
| `status` | `character varying(20)` | No | `'closed'::character varying` | — |

## `cie10_catalog`

Catálogo de diagnósticos CIE-10.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `code` | `character varying(20)` | No | — | UQ* |
| `display_name` | `character varying(200)` | No | — | — |
| `synonyms` | `ARRAY` | No | `'{}'::text[]` | — |
| `specialty` | `character varying(120)` | No | `'Fisioterapia y Rehabilitación'::character varying` | — |
| `is_active` | `boolean` | No | `true` | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — |

## `clinic_voice_settings`

Ajustes del asistente de voz por clínica.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `clinic_id` | `uuid` | No | — | PK; FK → clinics.id |
| `wake_word` | `character varying(60)` | No | `'Chanfainita'::character varying` | — |
| `wake_aliases` | `ARRAY` | No | `ARRAY['chanfainita'::text, 'chanfanita'::text, 'chanfaina'::text, 'chanfa'::text]` | — |
| `default_mode` | `character varying(20)` | No | `'ambient'::character varying` | — |
| `privacy_mode_default` | `boolean` | No | `false` | — |
| `updated_at` | `timestamp with time zone` | No | `now()` | — |

## `clinical_alert_audit`

Auditoría de alertas clínicas.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | Sí | — | FK → clinics.id |
| `patient_id` | `uuid` | Sí | — | — |
| `professional_id` | `uuid` | Sí | — | — |
| `alert_type` | `character varying(30)` | No | — | — |
| `severity` | `character varying(20)` | No | `'high'::character varying` | — |
| `title` | `character varying(200)` | No | — | — |
| `detail` | `text` | No | — | — |
| `transcript_excerpt` | `text` | Sí | — | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — |

## `clinical_protocols`

Protocolos clínicos por clínica.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | Sí | — | FK → clinics.id |
| `pathology` | `character varying(200)` | No | — | — |
| `phase` | `character varying(120)` | No | — | — |
| `specialty` | `character varying(120)` | No | `'Fisioterapia y Rehabilitación'::character varying` | — |
| `recommended_techniques` | `ARRAY` | No | `'{}'::text[]` | — |
| `home_exercises` | `text` | No | — | — |
| `duration_sessions` | `integer` | Sí | `10` | — |
| `notes` | `text` | Sí | — | — |
| `is_active` | `boolean` | No | `true` | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — |
| `updated_at` | `timestamp with time zone` | No | `now()` | — |

## `clinical_red_flags`

Señales de alerta clínica.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `region` | `character varying(100)` | No | — | — |
| `trigger_keywords` | `ARRAY` | No | `'{}'::text[]` | — |
| `alert_title` | `character varying(200)` | No | — | — |
| `spoken_alert_human` | `text` | No | — | — |
| `severity` | `character varying(20)` | No | `'high'::character varying` | — |
| `is_active` | `boolean` | No | `true` | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — |

## `clinical_voice_macros`

Macros clínicas para voz.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | Sí | — | FK → clinics.id |
| `trigger_phrase` | `character varying(180)` | No | — | — |
| `title` | `character varying(180)` | No | — | — |
| `template_data` | `jsonb` | No | `'{}'::jsonb` | — |
| `is_active` | `boolean` | No | `true` | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — |

## `clinics`

Organizaciones o clínicas.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `name` | `character varying(255)` | No | — | — |
| `slug` | `character varying(255)` | No | — | UQ* |
| `phone` | `character varying(30)` | Sí | — | — |
| `email` | `character varying(255)` | Sí | — | — |
| `address` | `text` | Sí | — | — |
| `logo_url` | `text` | Sí | — | — |
| `timezone` | `character varying(50)` | Sí | `'America/Lima'::character varying` | — |
| `currency` | `character varying(3)` | Sí | `'PEN'::character varying` | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `settings` | `jsonb` | Sí | `'{}'::jsonb` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `consents`

Consentimientos de pacientes.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `consent_type` | `character varying(100)` | No | — | — |
| `status` | `consent_status` | No | `'pending'::consent_status` | — |
| `granted_at` | `timestamp with time zone` | Sí | — | — |
| `revoked_at` | `timestamp with time zone` | Sí | — | — |
| `document_url` | `text` | Sí | — | — |
| `ip_address` | `character varying(45)` | Sí | — | — |
| `user_agent` | `text` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |

## `documents`

Metadatos de documentos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | Sí | — | FK → patients.id |
| `uploaded_by` | `uuid` | No | — | FK → users.id |
| `document_type` | `document_type` | No | — | — |
| `name` | `character varying(255)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `file_url` | `text` | No | — | — |
| `file_size` | `integer` | Sí | — | — |
| `mime_type` | `character varying(100)` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `email_logs`

Registro de correos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `template_id` | `uuid` | Sí | — | FK → email_templates.id |
| `to_email` | `character varying(255)` | No | — | — |
| `subject` | `character varying(255)` | No | — | — |
| `status` | `character varying(50)` | No | `'queued'::character varying` | — |
| `error_message` | `text` | Sí | — | — |
| `sent_at` | `timestamp with time zone` | Sí | — | — |
| `opened_at` | `timestamp with time zone` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `email_templates`

Plantillas de correo por clínica.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `name` | `character varying(150)` | No | — | — |
| `subject` | `character varying(255)` | No | — | — |
| `html_body` | `text` | No | — | — |
| `variables` | `jsonb` | Sí | `'[]'::jsonb` | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `inventory_movements`

Movimientos de inventario.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `product_id` | `uuid` | No | — | FK → inventory_products.id |
| `type` | `movement_type` | No | — | — |
| `quantity` | `integer` | No | — | — |
| `unit_cost` | `numeric(10,2)` | Sí | — | — |
| `reference` | `character varying(100)` | Sí | — | — |
| `notes` | `text` | Sí | — | — |
| `created_by` | `uuid` | No | — | FK → users.id |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `treatment_session_id` | `uuid` | Sí | — | FK → treatment_sessions.id |

## `inventory_products`

Productos e insumos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `name` | `character varying(200)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `sku` | `character varying(100)` | Sí | — | — |
| `category` | `character varying(100)` | Sí | — | — |
| `unit` | `character varying(50)` | Sí | `'unit'::character varying` | — |
| `current_stock` | `integer` | Sí | `0` | — |
| `min_stock` | `integer` | Sí | `0` | — |
| `cost_price` | `numeric(10,2)` | Sí | `0` | — |
| `sell_price` | `numeric(10,2)` | Sí | `0` | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

**Restricciones CHECK:** `((current_stock >= 0))`.

## `medical_records`

Registros clínicos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `appointment_id` | `uuid` | Sí | — | FK → appointments.id |
| `chief_complaint` | `text` | Sí | — | — |
| `diagnosis` | `text` | Sí | — | — |
| `treatment_plan` | `text` | Sí | — | — |
| `notes` | `text` | Sí | — | — |
| `vitals` | `jsonb` | Sí | `'{}'::jsonb` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |
| `pain_scale` | `integer` | Sí | — | — |
| `anamnesis` | `text` | Sí | — | — |
| `physical_examination` | `text` | Sí | — | — |

**Restricciones CHECK:** `(((pain_scale >= 0) AND (pain_scale <= 10)))`.

## `notification_logs`

Registro de notificaciones.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | Sí | — | FK → patients.id |
| `channel` | `notification_channel` | No | — | — |
| `title` | `character varying(255)` | Sí | — | — |
| `message` | `text` | No | — | — |
| `status` | `character varying(50)` | No | `'pending'::character varying` | — |
| `error_message` | `text` | Sí | — | — |
| `sent_at` | `timestamp with time zone` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `pain_map_points`

Puntos del mapa de dolor.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `medical_record_id` | `uuid` | Sí | — | FK → medical_records.id |
| `treatment_session_id` | `uuid` | Sí | — | FK → treatment_sessions.id |
| `structure_code` | `character varying(120)` | No | — | — |
| `region_code` | `character varying(60)` | No | — | — |
| `laterality` | `character varying(10)` | No | — | — |
| `view` | `character varying(10)` | No | — | — |
| `coord_x` | `numeric(5,2)` | No | — | — |
| `coord_y` | `numeric(5,2)` | No | — | — |
| `eva` | `integer` | No | — | — |
| `pain_types` | `ARRAY` | Sí | `'{}'::text[]` | — |
| `trigger_point` | `character varying(10)` | Sí | — | — |
| `depth` | `character varying(12)` | Sí | — | — |
| `aggravating_factors` | `ARRAY` | Sí | `'{}'::text[]` | — |
| `referred_area` | `jsonb` | Sí | — | — |
| `notes` | `text` | Sí | — | — |
| `recorded_at` | `timestamp with time zone` | No | `now()` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

**Restricciones CHECK:** `(((coord_x >= (0)::numeric) AND (coord_x <= (100)::numeric)))`; `(((coord_y >= (0)::numeric) AND (coord_y <= (100)::numeric)))`; `(((depth)::text = ANY ((ARRAY['superficial'::character varying, 'profundo'::character varying])::text[])))`; `(((eva >= 0) AND (eva <= 10)))`; `(((laterality)::text = ANY ((ARRAY['D'::character varying, 'I'::character varying, 'bilateral'::character varying, 'central'::character varying])::text[])))`; `(((trigger_point)::text = ANY ((ARRAY['activo'::character varying, 'latente'::character varying])::text[])))`; `(((view)::text = ANY ((ARRAY['anterior'::character varying, 'posterior'::character varying, 'lateral'::character varying])::text[])))`.

## `password_reset_tokens`

Tokens de recuperación.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `user_id` | `uuid` | No | — | FK → users.id |
| `token_hash` | `character varying(255)` | No | — | — |
| `expires_at` | `timestamp with time zone` | No | — | — |
| `used_at` | `timestamp with time zone` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `patients`

Personas atendidas.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `first_name` | `character varying(100)` | No | — | — |
| `last_name` | `character varying(100)` | No | — | — |
| `email` | `character varying(255)` | Sí | — | — |
| `phone` | `character varying(30)` | Sí | — | — |
| `date_of_birth` | `date` | Sí | — | — |
| `gender` | `character varying(20)` | Sí | — | — |
| `address` | `text` | Sí | — | — |
| `city` | `character varying(100)` | Sí | — | — |
| `province` | `character varying(100)` | Sí | — | — |
| `postal_code` | `character varying(10)` | Sí | — | — |
| `national_id` | `character varying(50)` | Sí | — | — |
| `insurance_provider` | `character varying(200)` | Sí | — | — |
| `insurance_number` | `character varying(100)` | Sí | — | — |
| `emergency_contact_name` | `character varying(200)` | Sí | — | — |
| `emergency_contact_phone` | `character varying(30)` | Sí | — | — |
| `allergies` | `text` | Sí | — | — |
| `medical_notes` | `text` | Sí | — | — |
| `avatar_url` | `text` | Sí | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `registered_at` | `timestamp with time zone` | Sí | `now()` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `payment_transactions`

Transacciones asociadas a pagos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `payment_id` | `uuid` | No | — | FK → payments.id |
| `external_id` | `character varying(255)` | Sí | — | — |
| `gateway` | `character varying(50)` | No | — | — |
| `amount` | `numeric(10,2)` | No | — | — |
| `status` | `character varying(50)` | No | — | — |
| `raw_response` | `jsonb` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `payments`

Pagos y su estado.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `appointment_id` | `uuid` | Sí | — | FK → appointments.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `amount` | `numeric(10,2)` | No | — | — |
| `currency` | `character varying(3)` | Sí | `'PEN'::character varying` | — |
| `status` | `payment_status` | No | `'pending'::payment_status` | — |
| `method` | `payment_method` | Sí | — | — |
| `description` | `text` | Sí | — | — |
| `reference_number` | `character varying(100)` | Sí | — | — |
| `processed_at` | `timestamp with time zone` | Sí | — | — |
| `created_by` | `uuid` | Sí | — | FK → users.id |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |
| `idempotency_key` | `character varying(255)` | Sí | — | — |
| `gateway_provider` | `character varying(50)` | Sí | — | — |
| `receipt_url` | `text` | Sí | — | — |
| `metadata` | `jsonb` | Sí | `'{}'::jsonb` | — |

## `permissions`

Catálogo de permisos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `name` | `character varying(150)` | No | — | UQ* |
| `resource` | `character varying(100)` | No | — | — |
| `action` | `character varying(50)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `prescriptions`

Prescripciones clínicas.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `appointment_id` | `uuid` | Sí | — | FK → appointments.id |
| `medications` | `jsonb` | No | `'[]'::jsonb` | — |
| `instructions` | `text` | Sí | — | — |
| `valid_until` | `date` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `professional_schedules`

Horarios de atención.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `day_of_week` | `integer` | No | — | — |
| `start_time` | `time without time zone` | No | — | — |
| `end_time` | `time without time zone` | No | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

**Restricciones CHECK:** `(((day_of_week >= 0) AND (day_of_week <= 6)))`.

## `professional_services`

Asignación de servicios a profesionales.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `service_id` | `uuid` | No | — | FK → services.id |
| `custom_price` | `numeric(10,2)` | Sí | — | — |
| `custom_duration_minutes` | `integer` | Sí | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `professionals`

Profesionales de la clínica.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `user_id` | `uuid` | Sí | — | FK → users.id |
| `first_name` | `character varying(100)` | No | — | — |
| `last_name` | `character varying(100)` | No | — | — |
| `license_number` | `character varying(100)` | Sí | — | — |
| `email` | `character varying(255)` | Sí | — | — |
| `phone` | `character varying(30)` | Sí | — | — |
| `avatar_url` | `text` | Sí | — | — |
| `bio` | `text` | Sí | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `consultation_fee` | `numeric(10,2)` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `refresh_tokens`

Sesiones de renovación.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `user_id` | `uuid` | No | — | FK → users.id |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `token_hash` | `character varying(255)` | No | — | — |
| `is_revoked` | `boolean` | Sí | `false` | — |
| `expires_at` | `timestamp with time zone` | No | — | — |
| `replaced_by_token` | `uuid` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## `role_permissions`

Relación entre roles y permisos.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `role_id` | `uuid` | No | — | FK → roles.id |
| `permission_id` | `uuid` | No | — | FK → permissions.id |
| `assigned_at` | `timestamp with time zone` | Sí | `now()` | — |

## `roles`

Roles del sistema.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `name` | `character varying(100)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `is_system` | `boolean` | Sí | `false` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `schedule_blocks`

Bloqueos de agenda.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `block_date` | `date` | No | — | — |
| `start_time` | `time without time zone` | No | — | — |
| `end_time` | `time without time zone` | No | — | — |
| `reason` | `character varying(200)` | Sí | — | — |
| `is_recurring` | `boolean` | Sí | `false` | — |
| `recurrence_rule` | `character varying(255)` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `services`

Catálogo de servicios.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `specialty_id` | `uuid` | Sí | — | FK → specialties.id |
| `name` | `character varying(200)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `duration_minutes` | `integer` | No | `30` | — |
| `price` | `numeric(10,2)` | No | `0` | — |
| `currency` | `character varying(3)` | Sí | `'PEN'::character varying` | — |
| `requires_deposit` | `boolean` | Sí | `false` | — |
| `deposit_amount` | `numeric(10,2)` | Sí | `0` | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `specialties`

Catálogo de especialidades.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `name` | `character varying(200)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `icon` | `character varying(50)` | Sí | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `sort_order` | `integer` | Sí | `0` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `telegram_accounts`

Vínculos de cuentas de Telegram.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | Sí | — | FK → patients.id |
| `telegram_user_id` | `bigint` | No | — | — |
| `username` | `character varying(100)` | Sí | — | — |
| `first_name` | `character varying(100)` | Sí | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `user_id` | `uuid` | Sí | — | FK → users.id |
| `professional_id` | `uuid` | Sí | — | FK → professionals.id |
| `linking_code` | `character varying(20)` | Sí | — | — |
| `linking_code_expires_at` | `timestamp with time zone` | Sí | — | — |
| `role` | `character varying(50)` | Sí | — | — |

## `treatment_sessions`

Sesiones de tratamiento.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `treatment_id` | `uuid` | No | — | FK → treatments.id |
| `appointment_id` | `uuid` | Sí | — | FK → appointments.id |
| `session_number` | `integer` | No | — | — |
| `session_date` | `date` | No | — | — |
| `notes` | `text` | Sí | — | — |
| `evolution` | `text` | Sí | — | — |
| `next_session_notes` | `text` | Sí | — | — |
| `duration_minutes` | `integer` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |
| `pain_scale_before` | `integer` | Sí | — | — |
| `pain_scale_after` | `integer` | Sí | — | — |
| `techniques_applied` | `jsonb` | Sí | `'[]'::jsonb` | — |

**Restricciones CHECK:** `(((pain_scale_after >= 0) AND (pain_scale_after <= 10)))`; `(((pain_scale_before >= 0) AND (pain_scale_before <= 10)))`.

## `treatments`

Tratamientos de pacientes.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `patient_id` | `uuid` | No | — | FK → patients.id |
| `professional_id` | `uuid` | No | — | FK → professionals.id |
| `name` | `character varying(200)` | No | — | — |
| `description` | `text` | Sí | — | — |
| `diagnosis` | `text` | Sí | — | — |
| `goals` | `text` | Sí | — | — |
| `total_sessions` | `integer` | Sí | `0` | — |
| `status` | `character varying(50)` | Sí | `'active'::character varying` | — |
| `start_date` | `date` | Sí | — | — |
| `end_date` | `date` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |
| `completed_sessions` | `integer` | Sí | `0` | — |

## `user_roles`

Roles asignados a usuarios.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `user_id` | `uuid` | No | — | FK → users.id |
| `role_id` | `uuid` | No | — | FK → roles.id |
| `assigned_at` | `timestamp with time zone` | Sí | `now()` | — |
| `assigned_by` | `uuid` | Sí | — | FK → users.id |

## `users`

Cuentas de usuario.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | No | — | FK → clinics.id |
| `email` | `character varying(255)` | No | — | — |
| `password_hash` | `character varying(255)` | No | — | — |
| `first_name` | `character varying(100)` | No | — | — |
| `last_name` | `character varying(100)` | No | — | — |
| `phone` | `character varying(30)` | Sí | — | — |
| `avatar_url` | `text` | Sí | — | — |
| `is_active` | `boolean` | Sí | `true` | — |
| `last_login_at` | `timestamp with time zone` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |
| `updated_at` | `timestamp with time zone` | Sí | `now()` | — |
| `deleted_at` | `timestamp with time zone` | Sí | — | — |

## `vademecum_items`

Entradas del vademécum.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | Sí | — | FK → clinics.id |
| `medication_name` | `character varying(180)` | No | — | — |
| `active_ingredient` | `character varying(150)` | No | — | — |
| `drug_class` | `character varying(100)` | No | — | — |
| `default_dose` | `character varying(100)` | No | — | — |
| `default_route` | `character varying(60)` | No | `'Oral'::character varying` | — |
| `default_frequency` | `character varying(120)` | No | — | — |
| `default_duration` | `character varying(80)` | No | — | — |
| `contraindications` | `text` | Sí | — | — |
| `allergy_keywords` | `ARRAY` | No | `'{}'::text[]` | — |
| `is_active` | `boolean` | No | `true` | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — |

## `webhook_events`

Eventos recibidos por webhook.

| Campo | Tipo | Nulo | Predeterminado | Claves y referencias |
|---|---|---|---|---|
| `id` | `uuid` | No | `uuid_generate_v4()` | PK |
| `clinic_id` | `uuid` | Sí | — | FK → clinics.id |
| `provider` | `character varying(50)` | No | — | — |
| `event_id` | `character varying(255)` | No | — | — |
| `event_type` | `character varying(100)` | No | — | — |
| `payload` | `jsonb` | No | — | — |
| `signature` | `character varying(512)` | Sí | — | — |
| `is_processed` | `boolean` | Sí | `false` | — |
| `processed_at` | `timestamp with time zone` | Sí | — | — |
| `error_message` | `text` | Sí | — | — |
| `created_at` | `timestamp with time zone` | Sí | `now()` | — |

## Tipos enumerados

| Tipo | Valores admitidos |
|---|---|
| `appointment_status` | `pending`, `confirmed`, `checked_in`, `in_progress`, `completed`, `cancelled`, `no_show` |
| `consent_status` | `pending`, `granted`, `revoked` |
| `document_type` | `medical_record`, `prescription`, `lab_result`, `imaging`, `consent`, `invoice`, `other` |
| `movement_type` | `sale`, `purchase`, `adjustment`, `return`, `waste` |
| `notification_channel` | `email`, `sms`, `telegram`, `push` |
| `payment_method` | `cash`, `credit_card`, `debit_card`, `transfer`, `insurance`, `other`, `yape`, `plin` |
| `payment_status` | `pending`, `completed`, `failed`, `refunded`, `partial` |

\* UQ puede ser parte de una restricción única compuesta; no implica que la columna sea única por sí sola. Las claves compuestas y otras reglas se definen en las migraciones SQL. La lógica de negocio y las validaciones DTO pueden imponer reglas adicionales no expresadas como restricciones SQL.

## Fuentes y mantenimiento

- `db/migrations/001_*.sql` a `017_*.sql` y `apps/backend/src/database/migrations/018_*.sql`.
- `apps/backend/src/modules/*/dto/` y servicios: validaciones, semántica y uso de los campos.
- Contenido clínico, credenciales, tokens y datos personales deben tratarse como información sensible; no se incluyen registros en este inventario.


## Interpretación funcional de campos frecuentes

Los campos conservan sus nombres técnicos para facilitar la consulta del código. El significado siguiente es una guía de lectura; el tipo, las restricciones y la obligatoriedad exactos figuran en las tablas anteriores y las reglas adicionales en los DTO/servicios.

| Campo o patrón | Significado |
|---|---|
| `id` | Identificador del registro. |
| `clinic_id` | Identificador de la clínica asociada; se usa como contexto de organización cuando aparece. No todas las tablas tienen esta columna. |
| `patient_id`, `professional_id`, `service_id`, `appointment_id` | Identificadores de paciente, profesional, servicio y cita relacionados, respectivamente; consultar si hay una FK real en la tabla. |
| `created_at`, `updated_at`, `deleted_at` | Momento de creación, actualización y eliminación lógica, respectivamente. No todas las tablas utilizan los tres. |
| `created_by`, `opened_by`, `closed_by` | Usuario relacionado con la acción correspondiente, cuando el campo esté presente. |
| `name`, `description`, `notes` | Nombre, descripción y observaciones. Su alcance concreto depende de la tabla. |
| `is_active`, `status` | Indicador de activación o estado del registro; no son equivalentes y sus valores dependen de la entidad. |
| `metadata`, `settings`, `vitals` | Datos estructurados flexibles; consultar el código que los escribe y lee antes de depender de una clave concreta. |
| `amount`, `price`, `currency` | Importe, precio y moneda; usar el contexto de la entidad y no asumir que toda transacción usa la moneda actual de la clínica. |
| `*_at`, `*_date`, `*_time` | Fecha/hora, fecha y hora, respectivamente; comprobar el tipo SQL para distinguir valores con y sin zona horaria. |
| `password_hash`, `token_hash`, `refresh_tokens`, `password_reset_tokens` | Datos relacionados con autenticación o recuperación; su gestión requiere acceso restringido. No equivalen a contraseñas legibles. |

### Clínica y acceso

- `clinics.slug` identifica la clínica en URLs o solicitudes; `timezone` y `currency` almacenan preferencias generales; `settings` contiene ajustes estructurados.
- `users.email` y `password_hash` identifican y autentican al usuario; `last_login_at` registra el último acceso cuando la aplicación lo actualiza. `roles`, `permissions`, `user_roles` y `role_permissions` representan la relación entre cuentas, roles y permisos.
- `refresh_tokens` y `password_reset_tokens` sostienen los flujos de renovación y recuperación. No deben incluirse sus contenidos en manuales o registros de diagnóstico públicos.

### Pacientes y citas

- `patients` reúne identidad y contacto (`first_name`, `last_name`, `national_id`, `email`, `phone`), datos demográficos, seguro, contacto de emergencia, alergias y notas. Son datos personales, algunos de carácter clínico.
- `appointments.appointment_date`, `start_time` y `end_time` describen el horario; `status` el estado; `notes` e `internal_notes` las observaciones; `cancellation_reason`, `cancelled_at`, `checked_in_at` y `completed_at` acompañan eventos de la cita. `reminder_sent` y `reminder_sent_at` registran el recordatorio.
- `appointment_status_history.from_status` y `to_status` registran el cambio, con su actor, motivo y fecha cuando corresponde.
- `services.duration_minutes`, `price`, `currency`, `requires_deposit` y `deposit_amount` describen duración, precio y posible depósito configurado.

### Atención clínica

- `medical_records.chief_complaint`, `anamnesis`, `physical_examination`, `diagnosis`, `treatment_plan` y `notes` agrupan contenido clínico; `vitals` contiene signos vitales estructurados y `pain_scale` registra una escala de dolor.
- `treatments` agrupa un tratamiento; `treatment_sessions` registra sesiones con número, fecha, evolución, técnicas y escalas `pain_scale_before` y `pain_scale_after` cuando se usan.
- `pain_map_points` vincula zonas del cuerpo y coordenadas (`structure_code`, `region_code`, `laterality`, `view`, `coord_x`, `coord_y`); `eva`, `pain_types`, `trigger_point` y `notes` describen la observación del dolor.
- `prescriptions` y `documents` contienen información asociada a recetas y documentos; la existencia de una URL o referencia no garantiza que el archivo esté disponible en almacenamiento externo.

### Finanzas, caja e inventario

- `payments` registra importe, moneda, método y estado, referencias, fecha de procesamiento, clave de idempotencia y proveedor cuando corresponda. `payment_transactions` y `webhook_events` registran operaciones y eventos relacionados; consultar la configuración y controles del proveedor antes de interpretar el registro como cobro bancario confirmado.
- `cash_registers.opening_amount`, `closing_amount`, `difference`, `current_balance`, `opened_at` y `closed_at` describen apertura, balance y cierre; `cash_movements` registra movimientos de caja.
- `inventory_products.sku`, `unit`, `current_stock`, `min_stock`, `cost_price` y `sell_price` representan código, unidad, existencias, umbral y precios. `inventory_movements` mantiene movimientos de stock.

### Relaciones de negocio principales

```mermaid
erDiagram
  clinics ||--o{ users : agrupa
  clinics ||--o{ patients : atiende
  clinics ||--o{ services : ofrece
  patients ||--o{ appointments : reserva
  professionals ||--o{ appointments : atiende
  services ||--o{ appointments : corresponde
  patients ||--o{ medical_records : tiene
  patients ||--o{ treatments : recibe
  treatments ||--o{ treatment_sessions : contiene
  patients ||--o{ payments : realiza
```

El diagrama es conceptual; las cardinalidades y restricciones físicas deben confirmarse en las claves de cada tabla y migraciones. Algunas relaciones admiten valores nulos o son indirectas.
