import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppointment, fetchDayAvailability } from './booking.api';

const request = { clinicId: 'clinic-test', professionalId: 'professional', serviceId: 'service', appointmentDate: '2027-01-01', startTime: '09:00' };
afterEach(() => vi.restoreAllMocks());

describe('reserva por sede', () => {
  it('envía la sede en la reserva y conserva la confirmación del servidor', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ id: 'appointment', bookingCode: 'CIT-123', status: 'confirmed' }), { status: 200 }));
    await expect(createAppointment(request)).resolves.toMatchObject({ id: 'appointment', bookingCode: 'CIT-123' });
    const options = fetchMock.mock.calls[0][1]!;
    expect(options.headers).toMatchObject({ 'x-clinic-id': 'clinic-test' });
    expect(JSON.parse(String(options.body))).not.toHaveProperty('clinicId');
  });
  it('no inventa una reserva confirmada si el servidor falla', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Sin conexión'));
    await expect(createAppointment(request)).rejects.toThrow('Sin conexión');
  });
  it('consulta los horarios en la sede indicada', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('[]', { status: 200 }));
    await fetchDayAvailability({ clinicId: 'clinic-test', startDate: '2027-01-01', durationMinutes: 30 });
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ 'x-clinic-id': 'clinic-test' });
  });
});
