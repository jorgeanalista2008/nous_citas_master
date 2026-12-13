-- 018_add_yape_plin_payment_methods.sql
-- Align PostgreSQL payment_method ENUM with CreatePaymentDto and @citassistema/shared-types

ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'yape';
ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'plin';
