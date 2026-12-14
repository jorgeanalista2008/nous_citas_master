import {
  AvailabilitySlot,
  Specialty,
  MedicalService,
  Professional,
} from '@citassistema/shared-types';

const API_BASE = '/api';

/**
 * Fetch all active medical specialties from the Database via Backend API
 */
export async function fetchSpecialties(clinicId?: string): Promise<Specialty[]> {
  try {
    const res = await fetch(`${API_BASE}/specialties?activeOnly=true`, clinicId ? { headers: { 'x-clinic-id': clinicId } } : undefined);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn('Could not fetch specialties from backend API:', error);
    return [];
  }
}

/**
 * Fetch medical services/treatments from Database via Backend API
 */
export async function fetchServices(specialtyId?: string, clinicId?: string): Promise<MedicalService[]> {
  try {
    const url = specialtyId
      ? `${API_BASE}/services?specialtyId=${encodeURIComponent(specialtyId)}`
      : `${API_BASE}/services`;
    const res = await fetch(url, clinicId ? { headers: { 'x-clinic-id': clinicId } } : undefined);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn('Could not fetch services from backend API:', error);
    return [];
  }
}

/**
 * Fetch medical professionals from Database via Backend API
 */
export async function fetchProfessionals(clinicId?: string): Promise<Professional[]> {
  try {
    const res = await fetch(`${API_BASE}/professionals`, clinicId ? { headers: { 'x-clinic-id': clinicId } } : undefined);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      return data as Professional[];
    }
    return [];
  } catch (error) {
    console.warn('Could not fetch professionals from backend API:', error);
    return [];
  }
}

export interface AvailabilityQuery {
  clinicId?: string;
  /** Monday of the week (or the exact day for the daily endpoint). */
  startDate: string;
  durationMinutes: number;
  professionalId?: string;
  serviceId?: string;
}

function normalizeAvailabilityPayload(data: unknown, fallbackDate?: string): AvailabilitySlot[] | null {
  const raw = Array.isArray(data)
    ? data
    : Array.isArray((data as { slots?: unknown })?.slots)
      ? (data as { slots: unknown[] }).slots
      : null;

  if (!raw) return null;

  return (raw as Record<string, unknown>[])
    .filter((slot) => (typeof slot?.date === 'string' || Boolean(fallbackDate)) && typeof slot?.startTime === 'string')
    .map((slot) => {
      const resolvedDate = typeof slot.date === 'string' ? slot.date : (fallbackDate as string);
      const resolvedState = (slot.state as AvailabilitySlot['state']) ?? (slot.available === false ? 'busy' : 'available');
      const isAvailable =
        typeof slot.available === 'boolean'
          ? slot.available
          : resolvedState === 'available';
      return {
        id: (slot.id as string) || `${resolvedDate}T${slot.startTime as string}`,
        date: resolvedDate,
        startTime: (slot.startTime as string).slice(0, 5),
        endTime: ((slot.endTime as string) || (slot.startTime as string)).slice(0, 5),
        available: isAvailable,
        state: resolvedState,
        professionalId: slot.professionalId as string | undefined,
        serviceId: slot.serviceId as string | undefined,
        recommended: slot.recommended === true ? true : undefined,
        recommendationLabel:
          typeof slot.recommendationLabel === 'string' ? slot.recommendationLabel : undefined,
      };
    });
}

/**
 * Weekly availability for the agenda (Monday → Saturday).
 */
export async function fetchWeekAvailability(params: AvailabilityQuery): Promise<AvailabilitySlot[]> {
  try {
    const start = new Date(`${params.startDate}T00:00:00`);
    const days = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d.toISOString().split('T')[0];
    });

    const perDay = await Promise.all(
      days.map(async (date) => {
        const qs = new URLSearchParams({ date });
        if (params.serviceId) qs.set('serviceId', params.serviceId);
        if (params.professionalId) qs.set('professionalId', params.professionalId);
        const res = await fetch(`${API_BASE}/appointments/availability?${qs.toString()}`, params.clinicId ? { headers: { 'x-clinic-id': params.clinicId } } : undefined);
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        const slots = normalizeAvailabilityPayload(await res.json(), date) || [];
        return slots;
      }),
    );

    return perDay.flat();
  } catch (error) {
    console.warn('Could not fetch weekly availability:', error);
    return [];
  }
}

/** Monthly availability: one weekly request per week overlapping the month. */
export async function fetchMonthAvailability(
  params: Omit<AvailabilityQuery, 'startDate'> & { weekStarts: string[] },
): Promise<AvailabilitySlot[]> {
  const { weekStarts, ...rest } = params;
  const weeks = await Promise.all(
    weekStarts.map((startDate) => fetchWeekAvailability({ ...rest, startDate })),
  );
  return weeks.flat();
}

/** Availability for a single day (GET /api/appointments/availability). */
export async function fetchDayAvailability(params: AvailabilityQuery): Promise<AvailabilitySlot[]> {
  try {
    const qs = new URLSearchParams({ date: params.startDate });
    if (params.serviceId) qs.set('serviceId', params.serviceId);
    if (params.professionalId) qs.set('professionalId', params.professionalId);
    const res = await fetch(`${API_BASE}/appointments/availability?${qs.toString()}`, params.clinicId ? { headers: { 'x-clinic-id': params.clinicId } } : undefined);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const slots = normalizeAvailabilityPayload(await res.json(), params.startDate);
    if (slots) return slots;
  } catch (error) {
    console.warn('Could not fetch daily availability:', error);
  }

  return [];
}

export interface CreateAppointmentPayload {
  clinicId?: string;
  patientId?: string;
  patientDocType?: string;
  patientDocNumber?: string;
  patientFirstName?: string;
  patientLastName?: string;
  patientPhone?: string;
  patientEmail?: string;
  professionalId: string;
  serviceId: string;
  appointmentDate: string;
  startTime: string;
  notes?: string;
  paymentMethod?: string;
}

/**
 * Create a new appointment directly in PostgreSQL
 */
export async function createAppointment(payload: CreateAppointmentPayload): Promise<{
  id: string;
  bookingCode: string;
  status: string;
  message?: string;
}> {
  const { clinicId, ...booking } = payload;
  try {
    const res = await fetch(`${API_BASE}/appointments/public-book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(clinicId ? { 'x-clinic-id': clinicId } : {}),
      },
      body: JSON.stringify(booking),
    });

    if (res.ok) {
      const data = await res.json();
      if (!data.id || !data.bookingCode || !data.status) throw new Error('La respuesta de reserva está incompleta.');
      return {
        id: data.id,
        bookingCode: data.bookingCode,
        status: data.status,
        message: 'Cita registrada y confirmada exitosamente.',
      };
    }

    const errorData = await res.json().catch(() => ({}));
    const errorMessage = errorData.message || (res.status === 409
      ? 'El horario seleccionado ya no está disponible con este profesional. Por favor seleccione otro horario.'
      : `Error al procesar la reserva (${res.status})`);
    throw new Error(errorMessage);
  } catch (error: unknown) {
    throw error instanceof Error ? error : new Error('No se pudo confirmar la cita. Inténtalo de nuevo.');
  }
}
