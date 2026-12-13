import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { MockEmailProvider } from './providers/mock-email-provider';
import { ResendEmailProvider } from './providers/resend-email-provider';
import { IEmailProvider } from './providers/email-provider.interface';
import { CreateEmailTemplateDto } from './dto/create-email-template.dto';
import { UpdateEmailTemplateDto } from './dto/update-email-template.dto';
import { DEFAULT_EMAIL_TEMPLATES } from './templates/default-email-templates';
import {
  EmailLog,
  EmailTemplate,
  ReminderSweepResult,
  SendEmailPayload,
} from '@citassistema/shared-types';

interface EmailTemplateDbRow {
  id: string;
  clinic_id: string;
  name: string;
  subject: string;
  html_body: string;
  variables: string[] | string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface EmailLogDbRow {
  id: string;
  clinic_id: string;
  template_id?: string;
  template_name?: string;
  to_email: string;
  subject: string;
  status: 'queued' | 'sent' | 'failed';
  error_message?: string;
  sent_at?: string;
  opened_at?: string;
  created_at: string;
}

interface AppointmentReminderRow {
  appointment_id: string;
  clinic_id: string;
  clinic_name: string;
  clinic_phone?: string;
  appointment_date: string;
  start_time: string;
  patient_first_name: string;
  patient_last_name: string;
  patient_email?: string;
  professional_first_name: string;
  professional_last_name: string;
  service_name: string;
}

export interface AppointmentEmailDetails {
  bookingCode?: string;
  patientName: string;
  patientDocType?: string;
  patientDocNumber?: string;
  patientPhone?: string;
  patientEmail?: string;
  serviceName: string;
  specialtyName?: string;
  professionalName: string;
  appointmentDate: string;
  startTime: string;
  endTime?: string;
  clinicName?: string;
  clinicAddress?: string;
  clinicPhone?: string;
  amount?: string | number;
  paymentMethod?: string;
  notes?: string;
  manageUrl?: string;
}

const DEFAULT_TEMPLATES = DEFAULT_EMAIL_TEMPLATES;

@Injectable()
export class EmailsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailsService.name);
  private readonly emailProvider: IEmailProvider;
  private reminderTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly db: DatabaseService,
    private readonly mockEmailProvider: MockEmailProvider,
    @Optional() private readonly resendEmailProvider?: ResendEmailProvider,
  ) {
    if ((process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) && this.resendEmailProvider) {
      this.emailProvider = this.resendEmailProvider;
    } else {
      this.emailProvider = this.mockEmailProvider;
    }
  }

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    // Cron automático cada 15 minutos para recordatorios 1 día antes de cada cita
    const intervalMs = 15 * 60 * 1000;
    this.reminderTimer = setInterval(() => {
      this.triggerReminderSweep()
        .then((res) => {
          if (res.sentCount > 0 || res.failedCount > 0) {
            this.logger.log(`[ReminderCron] Barrido automático completado: ${res.sentCount} enviados, ${res.failedCount} fallidos`);
          }
        })
        .catch((err) => {
          this.logger.warn(`[ReminderCron] Error en barrido automático: ${(err as Error).message}`);
        });
    }, intervalMs);
    this.reminderTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.reminderTimer) {
      clearInterval(this.reminderTimer);
      this.reminderTimer = undefined;
    }
  }

  // ---------------------------------------------------------------------------
  // Template Compiler
  // ---------------------------------------------------------------------------
  compileTemplate(template: string, variables: Record<string, string | number> = {}): string {
    const normalized: Record<string, string | number> = { ...variables };
    for (const [key, value] of Object.entries(variables)) {
      if (value === undefined) continue;
      const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      const camelKey = key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
      if (normalized[snakeKey] === undefined) normalized[snakeKey] = value;
      if (normalized[camelKey] === undefined) normalized[camelKey] = value;
    }

    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
      return normalized[key] !== undefined ? String(normalized[key]) : '';
    });
  }

  // ---------------------------------------------------------------------------
  // Mappers
  // ---------------------------------------------------------------------------
  private mapTemplateRow(r: EmailTemplateDbRow): EmailTemplate {
    let vars: string[] = [];
    if (Array.isArray(r.variables)) {
      vars = r.variables;
    } else if (typeof r.variables === 'string') {
      try {
        vars = JSON.parse(r.variables);
      } catch {
        vars = [];
      }
    }

    return {
      id: r.id,
      clinicId: r.clinic_id,
      name: r.name,
      subject: r.subject,
      htmlBody: r.html_body,
      variables: vars,
      isActive: r.is_active,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapLogRow(r: EmailLogDbRow): EmailLog {
    return {
      id: r.id,
      clinicId: r.clinic_id,
      templateId: r.template_id,
      templateName: r.template_name,
      toEmail: r.to_email,
      subject: r.subject,
      status: r.status,
      errorMessage: r.error_message,
      sentAt: r.sent_at,
      openedAt: r.opened_at,
      createdAt: r.created_at,
    };
  }

  // ---------------------------------------------------------------------------
  // Templates Management & Seeding
  // ---------------------------------------------------------------------------
  async getTemplates(clinicId: string): Promise<EmailTemplate[]> {
    const { rows } = await this.db.query<EmailTemplateDbRow>(
      `SELECT * FROM email_templates WHERE clinic_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
      [clinicId],
    );

    if (rows.length === 0) {
      // Seed default templates for this clinic
      for (const tpl of DEFAULT_TEMPLATES) {
        await this.db.query(
          `INSERT INTO email_templates (clinic_id, name, subject, html_body, variables, is_active)
           VALUES ($1, $2, $3, $4, $5, true)
           ON CONFLICT DO NOTHING`,
          [clinicId, tpl.name, tpl.subject, tpl.htmlBody, JSON.stringify(tpl.variables)],
        );
      }

      const { rows: seededRows } = await this.db.query<EmailTemplateDbRow>(
        `SELECT * FROM email_templates WHERE clinic_id = $1 AND deleted_at IS NULL ORDER BY name ASC`,
        [clinicId],
      );
      return seededRows.map((r) => this.mapTemplateRow(r));
    }

    return rows.map((r) => this.mapTemplateRow(r));
  }

  async getTemplateByName(clinicId: string, name: string): Promise<EmailTemplate | null> {
    const { rows } = await this.db.query<EmailTemplateDbRow>(
      `SELECT * FROM email_templates WHERE clinic_id = $1 AND name = $2 AND deleted_at IS NULL`,
      [clinicId, name],
    );
    if (rows.length === 0) return null;
    return this.mapTemplateRow(rows[0]);
  }

  async createTemplate(clinicId: string, dto: CreateEmailTemplateDto): Promise<EmailTemplate> {
    const existing = await this.getTemplateByName(clinicId, dto.name);
    if (existing) {
      throw new BadRequestException(`Ya existe una plantilla con el nombre "${dto.name}"`);
    }

    const { rows } = await this.db.query<EmailTemplateDbRow>(
      `INSERT INTO email_templates (clinic_id, name, subject, html_body, variables, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        clinicId,
        dto.name,
        dto.subject,
        dto.htmlBody,
        JSON.stringify(dto.variables ?? []),
        dto.isActive ?? true,
      ],
    );

    return this.mapTemplateRow(rows[0]);
  }

  async updateTemplate(clinicId: string, id: string, dto: UpdateEmailTemplateDto): Promise<EmailTemplate> {
    const { rows: check } = await this.db.query(
      `SELECT id FROM email_templates WHERE id = $1 AND clinic_id = $2 AND deleted_at IS NULL`,
      [id, clinicId],
    );
    if (check.length === 0) {
      throw new NotFoundException('Plantilla no encontrada');
    }

    const updates: string[] = ['updated_at = NOW()'];
    const params: unknown[] = [id, clinicId];
    let idx = 3;

    if (dto.subject !== undefined) {
      updates.push(`subject = $${idx++}`);
      params.push(dto.subject);
    }
    if (dto.htmlBody !== undefined) {
      updates.push(`html_body = $${idx++}`);
      params.push(dto.htmlBody);
    }
    if (dto.variables !== undefined) {
      updates.push(`variables = $${idx++}`);
      params.push(JSON.stringify(dto.variables));
    }
    if (dto.isActive !== undefined) {
      updates.push(`is_active = $${idx++}`);
      params.push(dto.isActive);
    }

    const { rows } = await this.db.query<EmailTemplateDbRow>(
      `UPDATE email_templates SET ${updates.join(', ')} WHERE id = $1 AND clinic_id = $2 RETURNING *`,
      params,
    );

    return this.mapTemplateRow(rows[0]);
  }

  // ---------------------------------------------------------------------------
  // Sending & Logging
  // ---------------------------------------------------------------------------
  async sendEmail(clinicId: string, payload: SendEmailPayload): Promise<EmailLog> {
    let subject = payload.subject ?? 'Notificación médica';
    let html = payload.html ?? '';
    let templateId: string | undefined;

    if (payload.templateName) {
      let tpl = await this.getTemplateByName(clinicId, payload.templateName);
      if (!tpl) {
        const defaultTpl = DEFAULT_TEMPLATES.find((t) => t.name === payload.templateName);
        if (defaultTpl) {
          tpl = {
            id: 'default-template',
            clinicId,
            name: defaultTpl.name,
            subject: defaultTpl.subject,
            htmlBody: defaultTpl.htmlBody,
            variables: defaultTpl.variables,
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        }
      }

      if (tpl) {
        templateId = tpl.id === 'default-template' ? undefined : tpl.id;
        subject = this.compileTemplate(tpl.subject, payload.variables);
        html = this.compileTemplate(tpl.htmlBody, payload.variables);
      }
    } else {
      subject = this.compileTemplate(subject, payload.variables);
      html = this.compileTemplate(html, payload.variables);
    }

    const result = await this.emailProvider.sendMail({
      to: payload.to,
      subject,
      html,
    });

    const status = result.success ? 'sent' : 'failed';
    const errorMessage = result.error ?? null;
    const sentAt = result.success ? new Date().toISOString() : null;

    const { rows } = await this.db.query<EmailLogDbRow>(
      `INSERT INTO email_logs (clinic_id, template_id, to_email, subject, status, error_message, sent_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [clinicId, templateId ?? null, payload.to, subject, status, errorMessage, sentAt],
    );

    return this.mapLogRow(rows[0]);
  }

  async getLogs(clinicId: string, limit: number = 50): Promise<EmailLog[]> {
    const { rows } = await this.db.query<EmailLogDbRow>(
      `SELECT l.*, t.name AS template_name
       FROM email_logs l
       LEFT JOIN email_templates t ON t.id = l.template_id
       WHERE l.clinic_id = $1
       ORDER BY l.created_at DESC
       LIMIT $2`,
      [clinicId, limit],
    );

    return rows.map((r) => this.mapLogRow(r));
  }

  // ---------------------------------------------------------------------------
  // Specialized Domain Email Dispatchers (Resend Supported)
  // ---------------------------------------------------------------------------

  /**
   * Envía correo de confirmación de cita médica al paciente vía Resend.
   */
  async sendAppointmentConfirmationToPatient(
    clinicId: string,
    details: AppointmentEmailDetails,
  ): Promise<EmailLog | null> {
    if (!details.patientEmail) return null;

    return this.sendEmail(clinicId, {
      to: details.patientEmail,
      templateName: 'appointment_confirmation',
      variables: {
        booking_code: details.bookingCode || 'CIT-CONFIRMED',
        patient_name: details.patientName,
        service_name: details.serviceName,
        specialty_name: details.specialtyName || 'Medicina General',
        professional_name: (details.professionalName || '').replace(/^Dr(a)?\.?\s+/i, '').trim(),
        appointment_date: details.appointmentDate,
        start_time: details.startTime,
        clinic_name: details.clinicName || 'Clínica VitalSalud',
        clinic_address: details.clinicAddress || 'Sede San Isidro — Av. Javier Prado Este 1234, Lima',
        clinic_phone: details.clinicPhone || '+51 (01) 710-8000',
        amount: typeof details.amount === 'number' ? details.amount.toFixed(2) : (details.amount || '120.00'),
        payment_method: details.paymentMethod || 'En clínica',
        manage_url: details.manageUrl || `${process.env.FRONTEND_URL || 'http://localhost:5300'}/?view=booking`,
      },
    });
  }

  /**
   * Envía correo con los datos de la cita confirmada al centro de salud / clínica vía Resend.
   */
  async sendAppointmentNotificationToClinic(
    clinicId: string,
    details: AppointmentEmailDetails,
  ): Promise<EmailLog | null> {
    const clinicRecipient =
      process.env.CLINIC_NOTIFICATION_EMAIL ||
      process.env.CLINIC_CONTACT_EMAIL ||
      'contacto@clinica.pe';

    return this.sendEmail(clinicId, {
      to: clinicRecipient,
      templateName: 'appointment_clinic_notification',
      variables: {
        booking_code: details.bookingCode || 'CIT-CONFIRMED',
        patient_name: details.patientName,
        patient_doc: `${details.patientDocType || 'DNI'}: ${details.patientDocNumber || 'No especificado'}`,
        patient_phone: details.patientPhone || 'No registrado',
        patient_email: details.patientEmail || 'No registrado',
        service_name: details.serviceName,
        specialty_name: details.specialtyName || 'General',
        professional_name: (details.professionalName || '').replace(/^Dr(a)?\.?\s+/i, '').trim(),
        appointment_date: details.appointmentDate,
        start_time: details.startTime,
        clinic_name: details.clinicName || 'Clínica VitalSalud',
        amount: typeof details.amount === 'number' ? details.amount.toFixed(2) : (details.amount || '120.00'),
        payment_method: details.paymentMethod || 'En clínica',
        notes: details.notes || 'Sin observaciones adicionales.',
      },
    });
  }

  /**
   * Envía correo con enlace para reestablecer la contraseña vía Resend.
   */
  async sendPasswordResetEmail(
    clinicId: string,
    toEmail: string,
    resetUrl: string,
    userName: string,
  ): Promise<EmailLog> {
    return this.sendEmail(clinicId, {
      to: toEmail,
      templateName: 'password_reset',
      variables: {
        user_name: userName,
        reset_url: resetUrl,
        clinic_name: 'Clínica VitalSalud',
      },
    });
  }

  /**
   * Envía resumen post-consulta (receta, indicaciones y rutina de ejercicios en casa) al paciente.
   */
  async sendPostConsultationSummaryToPatient(
    clinicId: string,
    params: {
      patientEmail?: string;
      patientName: string;
      professionalName: string;
      serviceName?: string;
      diagnosis?: string;
      prescriptionSummary?: string;
      homeExercises?: string;
      clinicName?: string;
      clinicPhone?: string;
    },
  ): Promise<EmailLog | null> {
    if (!params.patientEmail) return null;
    const clinic = params.clinicName || 'Clínica VitalSalud';
    const cleanDoctor = (params.professionalName || 'Especialista').replace(/^Dr(a)?\.?\s+/i, '').trim();
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%); padding: 24px 28px; color: #ffffff;">
          <h2 style="margin: 0 0 6px; font-size: 20px;">Resumen de tu atención y rutina en casa</h2>
          <p style="margin: 0; font-size: 13px; opacity: 0.92;">Hola ${params.patientName}, aquí tienes tus indicaciones médicas de ${clinic}.</p>
        </div>
        <div style="padding: 24px 28px; color: #0f172a; font-size: 14px; line-height: 1.6;">
          <p><strong>Especialista:</strong> Dr(a). ${cleanDoctor}</p>
          ${params.serviceName ? `<p><strong>Atención:</strong> ${params.serviceName}</p>` : ''}
          ${params.diagnosis ? `<div style="background:#f8fafc;border-left:4px solid #0284c7;padding:12px 14px;border-radius:6px;margin:14px 0;"><strong>Diagnóstico / Evaluación:</strong><br/>${params.diagnosis}</div>` : ''}
          ${params.prescriptionSummary ? `<div style="background:#f0fdfa;border-left:4px solid #0d9488;padding:12px 14px;border-radius:6px;margin:14px 0;"><strong>Receta e Indicaciones:</strong><br/>${params.prescriptionSummary}</div>` : ''}
          ${params.homeExercises ? `<div style="background:#fefce8;border-left:4px solid #ca8a04;padding:12px 14px;border-radius:6px;margin:14px 0;"><strong>Rutina de ejercicios en casa:</strong><br/>${params.homeExercises}</div>` : ''}
          <p style="font-size:12px;color:#64748b;margin-top:20px;">Ante cualquier duda o molestia, contáctanos al ${params.clinicPhone || '+51 (01) 710-8000'}.</p>
        </div>
      </div>
    `;

    return this.sendEmail(clinicId, {
      to: params.patientEmail,
      subject: `📋 Resumen de consulta y rutina en casa — ${clinic}`,
      html,
    });
  }

  /**
   * Envía correo de bienvenida y credenciales al administrador de una nueva clínica (Onboarding SaaS).
   */
  async sendClinicOnboardingEmail(
    clinicId: string,
    params: {
      clinicName: string;
      clinicSlug: string;
      adminEmail: string;
      adminName: string;
      tempPassword?: string;
    },
  ): Promise<EmailLog | null> {
    if (!params.adminEmail) return null;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5300';
    const loginUrl = `${frontendUrl}/?view=login&clinic=${encodeURIComponent(params.clinicSlug)}`;
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #1d4ed8 0%, #0284c7 100%); padding: 24px 28px; color: #ffffff;">
          <h2 style="margin: 0 0 6px; font-size: 20px;">¡Bienvenida ${params.clinicName}!</h2>
          <p style="margin: 0; font-size: 13px; opacity: 0.92;">Tu sede ha sido aprovisionada con plantillas, protocolos clínicos y catálogo base.</p>
        </div>
        <div style="padding: 24px 28px; color: #0f172a; font-size: 14px; line-height: 1.6;">
          <p>Hola <strong>${params.adminName}</strong>,</p>
          <p>Ya puedes ingresar al panel administrativo de tu clínica con estos datos:</p>
          <ul>
            <li><strong>Código de sede (slug):</strong> ${params.clinicSlug}</li>
            <li><strong>Correo de acceso:</strong> ${params.adminEmail}</li>
            ${params.tempPassword ? `<li><strong>Contraseña inicial:</strong> ${params.tempPassword}</li>` : ''}
          </ul>
          <p style="margin-top:20px;">
            <a href="${loginUrl}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Ingresar al Panel Administrativo</a>
          </p>
        </div>
      </div>
    `;

    return this.sendEmail(clinicId, {
      to: params.adminEmail,
      subject: `🚀 Tu clínica ${params.clinicName} está lista — Credenciales de acceso`,
      html,
    });
  }

  /**
   * Notifica automáticamente al director de la clínica sobre suspensión o reactivación de la sede.
   */
  async sendClinicStatusEmail(
    clinicId: string,
    params: {
      clinicName: string;
      recipientEmail: string;
      isActive: boolean;
      reason?: string;
    },
  ): Promise<EmailLog | null> {
    if (!params.recipientEmail) return null;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5300';
    const title = params.isActive
      ? `✅ Servicio reactivado — ${params.clinicName}`
      : `⚠️ Aviso de suspensión de servicio — ${params.clinicName}`;
    const accent = params.isActive ? '#059669' : '#dc2626';
    const bodyText = params.isActive
      ? `Nos complace informarte que el acceso de <strong>${params.clinicName}</strong> ha sido reactivado completamente. Todo tu equipo puede volver a operar con normalidad.`
      : `Te informamos que el servicio de <strong>${params.clinicName}</strong> ha sido suspendido temporalmente.${params.reason ? ` Motivo: <strong>${params.reason}</strong>.` : ' Por favor regulariza tu estado de cuenta para reactivar el acceso inmediato.'}`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
        <div style="background: ${accent}; padding: 22px 28px; color: #ffffff;">
          <h2 style="margin: 0; font-size: 19px;">${title}</h2>
        </div>
        <div style="padding: 24px 28px; color: #0f172a; font-size: 14px; line-height: 1.6;">
          <p>${bodyText}</p>
          <p style="margin-top:18px;">
            <a href="${frontendUrl}/?view=login" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">
              ${params.isActive ? 'Ir al panel de la clínica' : 'Contactar soporte / Regularizar'}
            </a>
          </p>
        </div>
      </div>
    `;

    return this.sendEmail(clinicId, {
      to: params.recipientEmail,
      subject: title,
      html,
    });
  }

  // ---------------------------------------------------------------------------
  // Reminder Engine (Scheduled Cron 1 día antes + Manual Sweep)
  // ---------------------------------------------------------------------------
  async triggerReminderSweep(clinicId?: string): Promise<ReminderSweepResult> {
    const conditions = [
      "a.status = 'confirmed'",
      'a.reminder_sent = false',
      'a.deleted_at IS NULL',
      "a.appointment_date = CURRENT_DATE + INTERVAL '1 day'",
    ];
    const params: unknown[] = [];

    if (clinicId) {
      conditions.push('a.clinic_id = $1');
      params.push(clinicId);
    }

    const { rows } = await this.db.query<AppointmentReminderRow>(
      `SELECT 
         a.id AS appointment_id,
         a.clinic_id,
         c.name AS clinic_name,
         c.phone AS clinic_phone,
         a.appointment_date,
         a.start_time,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         p.email AS patient_email,
         pr.first_name AS professional_first_name,
         pr.last_name AS professional_last_name,
         s.name AS service_name
       FROM appointments a
       JOIN clinics c ON c.id = a.clinic_id
       JOIN patients p ON p.id = a.patient_id
       JOIN professionals pr ON pr.id = a.professional_id
       JOIN services s ON s.id = a.service_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.appointment_date ASC, a.start_time ASC`,
      params,
    );

    let sentCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (const appt of rows) {
      if (!appt.patient_email) {
        continue;
      }

      const rawDate = appt.appointment_date as unknown;
      const formattedDate =
        rawDate instanceof Date
          ? `${rawDate.getFullYear()}-${String(rawDate.getMonth() + 1).padStart(2, '0')}-${String(rawDate.getDate()).padStart(2, '0')}`
          : String(appt.appointment_date).split('T')[0];

      try {
        const log = await this.sendEmail(appt.clinic_id, {
          to: appt.patient_email,
          templateName: 'appointment_reminder_24h',
          variables: {
            patient_name: `${appt.patient_first_name} ${appt.patient_last_name}`.trim(),
            service_name: appt.service_name,
            professional_name: `${appt.professional_first_name} ${appt.professional_last_name}`.trim(),
            appointment_date: formattedDate,
            start_time: appt.start_time,
            clinic_name: appt.clinic_name,
            clinic_phone: appt.clinic_phone ?? 'la clínica',
          },
        });

        if (log.status === 'sent') {
          sentCount++;
          await this.db.query(
            `UPDATE appointments SET reminder_sent = true, updated_at = NOW() WHERE id = $1`,
            [appt.appointment_id],
          );
        } else {
          failedCount++;
          if (log.errorMessage) errors.push(log.errorMessage);
        }
      } catch (err: unknown) {
        failedCount++;
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    return {
      scannedAppointments: rows.length,
      sentCount,
      failedCount,
      errors,
    };
  }
}
