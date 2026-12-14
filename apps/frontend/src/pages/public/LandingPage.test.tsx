import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { LandingPage } from './LandingPage';

describe('Página de inicio', () => {
  it('muestra la reserva y no presenta cifras promocionales inventadas', () => {
    render(<LandingPage onStartBooking={vi.fn()} onNavigateLogin={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tu atención médica');
    expect(screen.getByRole('heading', { name: 'Agenda tu cita' })).toBeInTheDocument();
    expect(screen.queryByText(/10k\+/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/4\.9 \/ 5/i)).not.toBeInTheDocument();
  });

  it('permite iniciar reserva y acceder al sistema', () => {
    const book = vi.fn();
    const login = vi.fn();
    render(<LandingPage onStartBooking={book} onNavigateLogin={login} />);
    fireEvent.click(screen.getByRole('button', { name: /continuar con la reserva/i }));
    expect(book).toHaveBeenCalledWith(undefined, undefined);
    fireEvent.click(screen.getByRole('button', { name: /ingresar/i }));
    expect(login).toHaveBeenCalledOnce();
  });

  it('filtra servicios por especialidad y permite reservar el servicio elegido', async () => {
    const book = vi.fn();
    render(<LandingPage onStartBooking={book} onNavigateLogin={vi.fn()} />);
    const filter = screen.getByRole('group', { name: 'Filtrar por especialidad' });
    const trauma = await within(filter).findByRole('button', { name: 'Traumatología y Ortopedia' });
    fireEvent.click(trauma);
    expect(trauma).toHaveAttribute('aria-pressed', 'true');
    const reserve = await screen.findByRole('button', { name: /Reservar Consulta Médica Traumatológica/i });
    fireEvent.click(reserve);
    expect(book).toHaveBeenCalledWith(expect.any(String), expect.any(String));
  });

  it('al elegir solo un servicio envía también su especialidad al iniciar la reserva', async () => {
    const book = vi.fn();
    render(<LandingPage onStartBooking={book} onNavigateLogin={vi.fn()} />);
    const service = await within(screen.getByLabelText(/Servicio Opcional/i)).findByRole('option', { name: 'Consulta Médica Traumatológica' });
    fireEvent.change(screen.getByLabelText(/Servicio Opcional/i), { target: { value: (service as HTMLOptionElement).value } });
    fireEvent.click(screen.getByRole('button', { name: /continuar con la reserva/i }));
    expect(book).toHaveBeenCalledWith(expect.any(String), (service as HTMLOptionElement).value);
  });

  it('muestra un estado vacío cuando la búsqueda no tiene resultados', async () => {
    render(<LandingPage onStartBooking={vi.fn()} onNavigateLogin={vi.fn()} />);
    await screen.findByRole('button', { name: /Reservar Consulta Médica Traumatológica/i });
    fireEvent.change(screen.getByLabelText('Buscar servicio'), { target: { value: 'sin coincidencias 123' } });
    expect(screen.getByText(/No hay servicios que coincidan/i)).toBeInTheDocument();
  });

  it('muestra tarjetas de especialidad y profesionales con sus acciones de reserva', async () => {
    const book = vi.fn();
    render(<LandingPage onStartBooking={book} onNavigateLogin={vi.fn()} />);
    const specialty = await screen.findByRole('heading', { name: 'Fisioterapia y Rehabilitación' });
    const card = specialty.closest('article')!;
    fireEvent.click(within(card).getByRole('button', { name: /ver servicios y agendar/i }));
    expect(book).toHaveBeenCalledWith(expect.any(String));
    const professional = await screen.findByRole('heading', { name: /María González/i });
    expect(within(professional.closest('article')!).getByRole('button', { name: /reservar cita/i })).toBeEnabled();
  });
});
