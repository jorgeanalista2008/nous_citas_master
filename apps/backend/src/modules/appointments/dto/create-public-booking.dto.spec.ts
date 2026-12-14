import { validate } from 'class-validator';
import { CreatePublicBookingDto } from './create-public-booking.dto';

describe('CreatePublicBookingDto payment methods', () => {
  const booking = (paymentMethod: string) => Object.assign(new CreatePublicBookingDto(), {
    professionalId: 'e0000000-0000-4000-a000-000000000001',
    serviceId: 'd0000000-0000-4000-a000-000000000001',
    appointmentDate: '2027-01-01',
    startTime: '10:00',
    patientFirstName: 'Paciente',
    patientLastName: 'Prueba',
    paymentMethod,
  });

  it('permite pagar en clínica', async () => {
    expect(await validate(booking('CLINICA'))).toHaveLength(0);
  });

  it('rechaza pagos en línea solicitados directamente a la API', async () => {
    const errors = await validate(booking('TARJETA'));
    expect(errors.some((error) => error.property === 'paymentMethod')).toBe(true);
  });
});
