import React from 'react';
import { Specialty, MedicalService, Professional } from '@citassistema/shared-types';
import { formatLongDate } from './dateUtils';
import './AppointmentStep.css';

export interface StickyBookingSidebarProps {
  step: number;
  totalSteps?: number;
  specialty: Specialty | null;
  service: MedicalService | null;
  professionalRecord: Professional | null;
  autoAssignProfessional: boolean;
  selectedDate?: string;
  selectedTime?: string;
  patientName?: string;
  clinicName?: string;
}

export const StickyBookingSidebar: React.FC<StickyBookingSidebarProps> = ({
  specialty, service, professionalRecord, autoAssignProfessional,
  selectedDate, selectedTime, patientName, clinicName,
}) => {
  const professionalName = autoAssignProfessional
    ? 'Primer profesional disponible'
    : professionalRecord?.user
      ? `${professionalRecord.user.firstName} ${professionalRecord.user.lastName}`
      : professionalRecord
        ? `${professionalRecord.firstName} ${professionalRecord.lastName}`
        : 'Por seleccionar';
  const rows = [
    ['Especialidad', specialty?.name || 'Por seleccionar'],
    ['Servicio', service?.name || 'Por seleccionar'],
    ['Profesional', professionalName],
    ['Fecha', selectedDate ? formatLongDate(selectedDate) : 'Por seleccionar'],
    ['Hora', selectedTime || 'Por seleccionar'],
    ['Paciente', patientName?.trim() || 'Por completar'],
    ['Centro', clinicName || 'Consultar con el centro'],
  ];
  const amount = service?.price != null ? Number(service.price) : null;

  return (
    <aside className="apx-sticky-sidebar" aria-label="Resumen de la reserva en tiempo real">
      <div className="clinical-booking-summary">
        <div className="clinical-booking-summary__header">
          <div>
            <span className="clinical-booking-summary__eyebrow">TU CITA</span>
            <h3>Resumen de la reserva</h3>
          </div>
          <span className="clinical-booking-summary__indicator" aria-hidden="true" />
        </div>
        <dl>
          {rows.map(([label, value]) => (
            <div className="clinical-booking-summary__row" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {service?.durationMinutes != null && (
            <div className="clinical-booking-summary__row">
              <dt>Duración</dt><dd>{service.durationMinutes} min</dd>
            </div>
          )}
        </dl>
        <div className="clinical-booking-summary__total">
          <span>Importe</span>
          <strong>{amount != null && Number.isFinite(amount) ? `${service?.currency || ''} ${amount.toFixed(2)}`.trim() : 'Por confirmar'}</strong>
        </div>
        <p>El horario se confirma al finalizar la reserva.</p>
      </div>
    </aside>
  );
};
