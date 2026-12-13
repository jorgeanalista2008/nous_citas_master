import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DatabaseService } from '../../../database/database.service';
import { EmailsService } from '../../emails/emails.service';
import { AppointmentConfirmedEvent, AppointmentCancelledEvent } from '../events/appointment.events';
import { buildAppointmentManageUrl } from '../appointment-action-token.util';

@Injectable()
export class AppointmentNotificationsListener {
  private readonly logger = new Logger(AppointmentNotificationsListener.name);

  constructor(
    private readonly db: DatabaseService,
    @Optional() private readonly emailsService?: EmailsService,
  ) {}

  @OnEvent('appointment.confirmed', { async: true })
  async handleAppointmentConfirmed(event: AppointmentConfirmedEvent): Promise<void> {
    const { clinicId, appointmentId } = event;
    if (!this.emailsService) return;

    try {
      const { rows } = await this.db.query<{
        id: string;
        patient_email?: string;
        patient_phone?: string;
        patient_national_id?: string;
        patient_name: string;
        doctor_name: string;
        specialty_name?: string;
        service_name: string;
        appointment_date: string;
        start_time: string;
        end_time?: string;
        notes?: string;
        price: string;
        clinic_name?: string;
        clinic_address?: string;
        clinic_phone?: string;
      }>(
        `SELECT
           a.id,
           p.email AS patient_email, p.phone AS patient_phone,
           p.national_id AS patient_national_id,
           p.first_name || ' ' || p.last_name AS patient_name,
           pr.first_name || ' ' || pr.last_name AS doctor_name,
           s.name AS specialty_name,
           srv.name AS service_name,
           a.appointment_date::text AS appointment_date,
           a.start_time::text AS start_time,
           a.end_time::text AS end_time,
           a.notes,
           COALESCE(srv.price, 0)::text AS price,
           c.name AS clinic_name,
           c.address AS clinic_address,
           c.phone AS clinic_phone
         FROM appointments a
         INNER JOIN patients p ON p.id = a.patient_id
         INNER JOIN professionals pr ON pr.id = a.professional_id
         INNER JOIN services srv ON srv.id = a.service_id
         LEFT JOIN specialties s ON s.id = srv.specialty_id
         LEFT JOIN clinics c ON c.id = a.clinic_id
         WHERE a.id = $1 AND a.clinic_id = $2
         LIMIT 1`,
        [appointmentId, clinicId],
      );

      if (rows.length === 0) {
        this.logger.warn(`No se encontró la cita ${appointmentId} para despachar correos de confirmación`);
        return;
      }
      const row = rows[0];

      const formattedDate = typeof row.appointment_date === 'string'
        ? row.appointment_date.split('T')[0]
        : String(row.appointment_date).split('T')[0];

      const bookingCode = `CIT-${new Date().getFullYear()}-${row.id.substring(0, 4).toUpperCase()}`;

      const details = {
        bookingCode,
        patientName: row.patient_name.trim(),
        patientDocType: 'DNI',
        patientDocNumber: row.patient_national_id || undefined,
        patientEmail: row.patient_email || undefined,
        patientPhone: row.patient_phone || undefined,
        professionalName: row.doctor_name.trim(),
        specialtyName: row.specialty_name || undefined,
        serviceName: row.service_name,
        appointmentDate: formattedDate,
        startTime: row.start_time ? row.start_time.slice(0, 5) : '09:00',
        endTime: row.end_time ? row.end_time.slice(0, 5) : undefined,
        clinicName: row.clinic_name || 'Clínica VitalSalud',
        clinicAddress: row.clinic_address || 'Sede San Isidro — Av. Javier Prado Este 1234, Lima',
        clinicPhone: row.clinic_phone || '+51 (01) 710-8000',
        amount: row.price ? Number(row.price).toFixed(2) : '120.00',
        paymentMethod: 'En clínica / En línea',
        notes: row.notes || undefined,
        manageUrl: buildAppointmentManageUrl(clinicId, appointmentId),
      };

      const results = await Promise.allSettled([
        this.emailsService.sendAppointmentConfirmationToPatient(clinicId, details),
        this.emailsService.sendAppointmentNotificationToClinic(clinicId, details),
      ]);

      const rejected = results.filter((r) => r.status === 'rejected');
      if (rejected.length > 0) {
        this.logger.warn(`Errores parciales al enviar correos para cita ${appointmentId}: ${JSON.stringify(rejected)}`);
      } else {
        this.logger.log(`Notificaciones de confirmación despachadas para cita ${appointmentId} (${bookingCode})`);
      }
    } catch (error) {
      this.logger.warn(`No se pudieron enviar los correos de confirmación para cita ${appointmentId}: ${(error as Error).message}`);
    }
  }

  @OnEvent('appointment.cancelled', { async: true })
  async handleAppointmentCancelled(event: AppointmentCancelledEvent): Promise<void> {
    this.logger.log(`Cita ${event.appointmentId} cancelada. Motivo: ${event.reason || 'Sin motivo especificado'}`);
  }
}
