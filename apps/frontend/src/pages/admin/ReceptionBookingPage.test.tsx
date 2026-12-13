import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ReceptionBookingPage } from './ReceptionBookingPage';

describe('ReceptionBookingPage Component', () => {
  it('renders header, KPI metrics and slots list for reception staff', async () => {
    render(<ReceptionBookingPage />);

    expect(screen.getByText(/Agenda & Agendamiento de Citas/i)).toBeInTheDocument();
    expect(screen.getByText(/Mesa de Admisión & Agenda de Sede/i)).toBeInTheDocument();
    expect(screen.getByText(/Citas Programadas Hoy/i)).toBeInTheDocument();
    expect(await screen.findByText(/María Santos López/i)).toBeInTheDocument();
  });

  it('allows filtering by doctor and searching patients', async () => {
    render(<ReceptionBookingPage />);
    await screen.findByText(/Carlos Benítez Vega/i);

    const searchInput = screen.getByPlaceholderText(/Buscar paciente o DNI/i);
    fireEvent.change(searchInput, { target: { value: 'Carlos Benítez' } });

    expect(screen.getByText(/Carlos Benítez Vega/i)).toBeInTheDocument();
  });

  it('opens express booking modal and submits new appointment', async () => {
    render(<ReceptionBookingPage />);

    const newBtn = screen.getByRole('button', { name: /Nueva Cita Express/i });
    fireEvent.click(newBtn);

    expect(screen.getByText(/Agendamiento Express \(Ventanilla & Teléfono\)/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Ej\. 73766954/i), { target: { value: '74819203' } });
    fireEvent.change(screen.getByPlaceholderText(/Nombres y Apellidos/i), { target: { value: 'Luciana Paredes Soto' } });

    const submitBtn = screen.getByRole('button', { name: /Confirmar Cita & Notificar/i });
    fireEvent.click(submitBtn);

    expect((await screen.findAllByText(/Luciana Paredes Soto/i)).length).toBeGreaterThan(0);
  });
});
