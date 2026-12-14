import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ClinicBranding } from '../../context/ClinicBrandingContext';
import type { MedicalService } from '@citassistema/shared-types';
import { AiChatWidget } from './AiChatWidget';

const branding = { name: 'Centro Prueba', phone: '+58 412 123 4567', address: 'Calle Central' } as ClinicBranding;
const service = { id: 's1', name: 'Consulta general', currency: 'USD', price: 25, isActive: true } as MedicalService;

describe('asistente de la página pública', () => {
  it('usa el número configurado y no muestra WhatsApp sin contacto', () => {
    const { rerender } = render(<AiChatWidget branding={branding} />);
    expect(screen.getByRole('link', { name: 'Contactar por WhatsApp' })).toHaveAttribute('href', 'https://wa.me/584121234567');
    rerender(<AiChatWidget branding={null} />);
    expect(screen.queryByRole('link', { name: 'Contactar por WhatsApp' })).not.toBeInTheDocument();
  });

  it('muestra los servicios y precios reales que recibe del catálogo', () => {
    render(<AiChatWidget branding={branding} services={[service]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir asistente virtual' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver servicios' }));
    expect(screen.getByText(/Consulta general: USD 25.00/)).toBeInTheDocument();
    expect(screen.queryByText(/S\/ 80.00/)).not.toBeInTheDocument();
  });

  it('permite agendar sin inventar una especialidad', () => {
    const startBooking = vi.fn();
    render(<AiChatWidget branding={branding} onStartBooking={startBooking} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir asistente virtual' }));
    fireEvent.click(screen.getByRole('button', { name: 'Agendar cita' }));
    expect(startBooking).toHaveBeenCalledWith();
  });

  it('no proporciona diagnósticos ante una consulta de síntomas', () => {
    render(<AiChatWidget branding={branding} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir asistente virtual' }));
    fireEvent.change(screen.getByLabelText('Escribe tu consulta'), { target: { value: 'Tengo dolor de espalda' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }));
    expect(screen.getByText(/No puedo emitir diagnósticos/)).toBeInTheDocument();
  });
});
