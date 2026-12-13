import { useState, useCallback, useEffect } from 'react';
import { getAuthToken, getActiveClinicId } from '../../utils/storage';
import {
  PatientUpcomingAppointment,
  PatientPastAppointment,
  PatientPrescription,
  PatientReceipt,
  PatientTreatmentProgress,
  PatientProfileInfo,
  NewBookingInput,
} from './types';

const EMPTY_TREATMENT: PatientTreatmentProgress = {
  title: 'Sin plan de tratamiento activo',
  completedSessions: 0,
  totalSessions: 0,
  startedDate: '—',
  homeTip: 'Cuando tu especialista registre un plan terapéutico, tus indicaciones aparecerán aquí.',
  painStart: 0,
  painCurrent: 0,
  checkpoints: [],
};

function getInitials(name: string): string {
  const parts = name.replace(/^(Dra?\.|Lic\.)\s*/i, '').trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function usePatientDashboard(patientName: string) {
  const [upcomingAppointment, setUpcomingAppointment] = useState<PatientUpcomingAppointment | null>(null);
  const [pastAppointments, setPastAppointments] = useState<PatientPastAppointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<PatientPrescription[]>([]);
  const [receipts] = useState<PatientReceipt[]>([]);
  const [treatment] = useState<PatientTreatmentProgress>(EMPTY_TREATMENT);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const profile: PatientProfileInfo = {
    fullName: patientName,
    documentNumber: '—',
    clinicName: 'Clínica VitalSalud',
    email: '—',
    phone: '—',
    bloodType: '—',
    allergies: 'Ninguna registrada',
    emergencyContact: '—',
  };

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    const clinicId = getActiveClinicId();
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (clinicId) headers['x-clinic-id'] = clinicId;

    fetch('/api/appointments', { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: Array<Record<string, unknown>>) => {
        if (!Array.isArray(rows)) return;
        const today = new Date().toISOString().split('T')[0];
        const future = rows.filter(
          (a) => String(a.appointmentDate || '') >= today && a.status !== 'cancelled' && a.status !== 'completed',
        );
        const past = rows.filter(
          (a) => String(a.appointmentDate || '') < today || a.status === 'completed',
        );

        if (future.length > 0) {
          const next = future[0];
          const docName = String(next.professionalName || 'Especialista');
          setUpcomingAppointment({
            id: String(next.id),
            title: String(next.serviceName || 'Consulta Médica'),
            durationLabel: '45 min',
            doctorName: docName,
            doctorSpecialty: 'Atención Especializada',
            doctorInitials: getInitials(docName),
            dateLabel: String(next.appointmentDate || ''),
            timeLabel: String(next.startTime || ''),
            countdownLabel: 'Próxima cita',
            mode: 'presencial',
            locationLabel: 'Sede Principal',
            status: next.status === 'pending' ? 'pending' : 'confirmed',
          });
        } else {
          setUpcomingAppointment(null);
        }

        setPastAppointments(
          past.map((a) => {
            const dt = String(a.appointmentDate || '');
            const day = dt.slice(8, 10) || '—';
            const month = dt.slice(5, 7) || '—';
            return {
              id: String(a.id),
              day,
              month,
              fullDate: `${dt} · ${String(a.startTime || '')}`,
              title: String(a.serviceName || 'Consulta Médica'),
              doctorName: String(a.professionalName || 'Especialista'),
              summary: String(a.notes || 'Atención registrada en sistema.'),
            };
          }),
        );
      })
      .catch(() => null);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Intento silencioso de hidratar recetas reales si hay sesión autenticada con patientId
  useEffect(() => {
    const token = getAuthToken();
    const storedPatientId = localStorage.getItem('patient_id');
    if (!token || !storedPatientId) return;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };
    const clinicId = getActiveClinicId();
    if (clinicId) {
      headers['x-clinic-id'] = clinicId;
    }

    fetch(`/api/clinical/prescriptions/patient/${encodeURIComponent(storedPatientId)}`, {
      headers,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const mapped: PatientPrescription[] = rows.map(
          (
            rx: {
              id?: string;
              createdAt?: string;
              notes?: string;
              instructions?: string;
              validUntil?: string;
              professionalName?: string;
              medications?: Array<{ medicationName?: string; dose?: string; frequency?: string; duration?: string }>;
            },
            idx: number,
          ) => {
          const firstMed = Array.isArray(rx.medications) ? rx.medications[0] : null;
          return {
            id: rx.id || `rx-api-${idx}`,
            code: `RX-${String(rx.id || idx).slice(0, 8).toUpperCase()}`,
            medication: firstMed
              ? `${firstMed.medicationName} ${firstMed.dose || ''}`.trim()
              : 'Prescripción médica',
            schedule: firstMed
              ? `${firstMed.frequency || ''} ${firstMed.duration || ''}`.trim()
              : 'Según indicación médica',
            instructions: rx.instructions || 'Seguir indicaciones del médico tratante.',
            issuedDate: rx.createdAt ? new Date(rx.createdAt).toLocaleDateString('es-PE') : 'Reciente',
            validUntil: rx.validUntil || 'Vigente',
            doctorName: rx.professionalName || 'Médico tratante',
            isActive: idx === 0,
          };
        });
        setPrescriptions(mapped);
      })
      .catch(() => {
        // Mantiene datos locales sin interrumpir al paciente
      });
  }, []);

  const rescheduleAppointment = useCallback(
    (newDate: string, newTime: string) => {
      setUpcomingAppointment((prev) =>
        prev
          ? {
              ...prev,
              dateLabel: newDate,
              timeLabel: newTime,
              countdownLabel: 'Reprogramada',
            }
          : prev,
      );
      showToast(`Tu cita fue reprogramada para el ${newDate} a las ${newTime}.`);
    },
    [showToast],
  );

  const cancelAppointment = useCallback(
    (_reason: string) => {
      setUpcomingAppointment(null);
      showToast('Tu cita ha sido cancelada. Puedes agendar una nueva cuando desees.');
    },
    [showToast],
  );

  const bookNewAppointment = useCallback(
    (input: NewBookingInput) => {
      setUpcomingAppointment({
        id: `apt-${Date.now()}`,
        title: input.serviceTitle,
        durationLabel: input.durationLabel,
        doctorName: input.doctorName,
        doctorSpecialty: input.doctorSpecialty,
        doctorInitials: getInitials(input.doctorName),
        dateLabel: input.dateLabel,
        timeLabel: input.timeLabel,
        countdownLabel: 'Recién agendada',
        mode: input.mode,
        locationLabel:
          input.mode === 'presencial'
            ? 'Sede San Isidro · Box 102'
            : 'Teleconsulta por videollamada',
        status: 'confirmed',
      });
      showToast(`Cita confirmada para el ${input.dateLabel} a las ${input.timeLabel}.`);
    },
    [showToast],
  );

  const activePrescription = prescriptions.find((rx) => rx.isActive) || null;

  return {
    profile,
    upcomingAppointment,
    pastAppointments,
    prescriptions,
    activePrescription,
    receipts,
    treatment,
    toastMessage,
    clearToast: () => setToastMessage(null),
    showToast,
    rescheduleAppointment,
    cancelAppointment,
    bookNewAppointment,
  };
}
