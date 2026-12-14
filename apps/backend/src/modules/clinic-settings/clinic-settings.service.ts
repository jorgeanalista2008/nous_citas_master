import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { UpdateClinicSettingsDto } from './dto/update-clinic-settings.dto';

interface ClinicRow {
  id: string; name: string; currency: string | null; timezone: string | null;
  phone: string | null; email: string | null; address: string | null;
  settings: Record<string, unknown> | null;
}

@Injectable()
export class ClinicSettingsService {
  constructor(private readonly db: DatabaseService) {}

  private map(row: ClinicRow) {
    const settings = row.settings || {};
    return {
      id: row.id, name: row.name, currency: row.currency || 'PEN', timezone: row.timezone || 'America/Lima',
      phone: row.phone || '', email: row.email || '', address: row.address || '',
      city: typeof settings.city === 'string' ? settings.city : '',
      localCurrency: typeof settings.localCurrency === 'string' ? settings.localCurrency : (row.currency || 'PEN'),
      exchangeRate: typeof settings.exchangeRate === 'number' ? settings.exchangeRate : null,
      exchangeRateUpdatedAt: typeof settings.exchangeRateUpdatedAt === 'string' ? settings.exchangeRateUpdatedAt : null,
      latitude: typeof settings.latitude === 'number' ? settings.latitude : null,
      longitude: typeof settings.longitude === 'number' ? settings.longitude : null,
    };
  }

  async get(clinicId: string) {
    const { rows } = await this.db.query<ClinicRow>(
      'SELECT id, name, currency, timezone, phone, email, address, settings FROM clinics WHERE id = $1 AND deleted_at IS NULL', [clinicId],
    );
    if (!rows.length) throw new NotFoundException('Clínica no encontrada.');
    return this.map(rows[0]);
  }

  async listCommissionRates(clinicId: string) {
    const { rows } = await this.db.query<{
      professional_id: string; first_name: string; last_name: string; percentage: string | null; effective_at: string | null;
    }>(
      `SELECT p.id AS professional_id, p.first_name, p.last_name, r.percentage, r.effective_at
       FROM professionals p
       LEFT JOIN LATERAL (
         SELECT percentage, effective_at FROM professional_commission_rates
         WHERE clinic_id = p.clinic_id AND professional_id = p.id
         ORDER BY effective_at DESC, id DESC LIMIT 1
       ) r ON true
       WHERE p.clinic_id = $1 AND p.deleted_at IS NULL AND p.is_active = true
       ORDER BY p.last_name, p.first_name`, [clinicId],
    );
    return rows.map((row) => ({ professionalId: row.professional_id, name: `${row.first_name} ${row.last_name}`.trim(), percentage: row.percentage == null ? null : Number(row.percentage), effectiveAt: row.effective_at }));
  }

  async setCommissionRate(clinicId: string, professionalId: string, percentage: number, userId: string) {
    return this.db.transaction(async (client) => {
      const { rows: professionals } = await client.query<{ id: string }>(
        `SELECT id FROM professionals WHERE id = $1 AND clinic_id = $2 AND deleted_at IS NULL AND is_active = true FOR UPDATE`,
        [professionalId, clinicId],
      );
      if (!professionals.length) throw new NotFoundException('Profesional no encontrado en esta clínica.');
      const { rows } = await client.query<{ percentage: string; effective_at: string }>(
        `INSERT INTO professional_commission_rates (clinic_id, professional_id, percentage, effective_at, created_by)
         VALUES ($1, $2, $3, clock_timestamp(), $4) RETURNING percentage, effective_at`,
        [clinicId, professionalId, percentage, userId],
      );
      await client.query(
        `INSERT INTO audit_logs (clinic_id, user_id, action, resource_type, resource_id, new_values)
         VALUES ($1, $2, 'PROFESSIONAL_COMMISSION_RATE_UPDATED', 'professional', $3, $4::jsonb)`,
        [clinicId, userId, professionalId, JSON.stringify({ percentage, effectiveAt: rows[0].effective_at })],
      );
      return { professionalId, percentage: Number(rows[0].percentage), effectiveAt: rows[0].effective_at };
    });
  }

  async update(clinicId: string, dto: UpdateClinicSettingsDto, userId: string) {
    if (!dto.name.trim()) throw new BadRequestException('El nombre de la clínica es obligatorio.');
    if ((dto.latitude == null) !== (dto.longitude == null)) throw new BadRequestException('Indica ambas coordenadas GPS o deja ambas vacías.');
    try { new Intl.DateTimeFormat('es', { timeZone: dto.timezone }); }
    catch { throw new BadRequestException('La zona horaria no es válida.'); }
    return this.db.transaction(async (client) => {
      const { rows } = await client.query<ClinicRow>(
        `UPDATE clinics SET name = $2, currency = $3::varchar, timezone = $4, phone = NULLIF($5, ''),
         email = NULLIF($6, ''), address = NULLIF($7, ''),
         settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object('city', $8::text, 'latitude', $9::numeric, 'longitude', $10::numeric,
           'localCurrency', $11::text, 'exchangeRate', $12::numeric,
           'exchangeRateUpdatedAt', CASE WHEN (settings->>'exchangeRate')::numeric IS DISTINCT FROM $12::numeric OR settings->>'localCurrency' IS DISTINCT FROM $11::text OR currency IS DISTINCT FROM $3::varchar
             THEN to_jsonb(NOW()) ELSE settings->'exchangeRateUpdatedAt' END),
         updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, name, currency, timezone, phone, email, address, settings`,
        [clinicId, dto.name.trim(), dto.currency, dto.timezone, dto.phone.trim(), dto.email.trim(), dto.address.trim(), dto.city.trim(), dto.latitude ?? null, dto.longitude ?? null, dto.localCurrency, dto.exchangeRate ?? null],
      );
      if (!rows.length) throw new NotFoundException('Clínica no encontrada.');
      await client.query(
        `INSERT INTO audit_logs (clinic_id, user_id, action, resource_type, resource_id, new_values)
         VALUES ($1, $2, 'CLINIC_SETTINGS_UPDATED', 'clinic', $1, $3::jsonb)`,
        [clinicId, userId, JSON.stringify(this.map(rows[0]))],
      );
      return this.map(rows[0]);
    });
  }
}
