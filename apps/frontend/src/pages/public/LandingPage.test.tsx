import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LandingPage } from './LandingPage';

describe('LandingPage Component', () => {
  it('renders hero title and trust stats', () => {
    const onStartBooking = vi.fn();
    const onNavigateLogin = vi.fn();

    render(
      <LandingPage
        onStartBooking={onStartBooking}
        onNavigateLogin={onNavigateLogin}
      />
    );

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/10k\+/i)).toBeInTheDocument();
    expect(screen.getByText(/4\.9 \/ 5/i)).toBeInTheDocument();
  });

  it('triggers onStartBooking when clicking hero CTA', () => {
    const onStartBooking = vi.fn();
    const onNavigateLogin = vi.fn();

    render(
      <LandingPage
        onStartBooking={onStartBooking}
        onNavigateLogin={onNavigateLogin}
      />
    );

    const ctaButtons = screen.getAllByRole('button', { name: /Reservar Cita/i });
    fireEvent.click(ctaButtons[0]);

    expect(onStartBooking).toHaveBeenCalled();
  });

  it('filters services when selecting specialty filter chips', async () => {
    const onStartBooking = vi.fn();
    const onNavigateLogin = vi.fn();

    render(
      <LandingPage
        onStartBooking={onStartBooking}
        onNavigateLogin={onNavigateLogin}
      />
    );

    // Filter by Traumatología
    const traumaFilterChip = await screen.findByRole('button', { name: 'Traumatología y Ortopedia' });
    fireEvent.click(traumaFilterChip);

    expect(screen.getByText('Consulta Médica Traumatológica')).toBeInTheDocument();
  });

  it('toggles FAQ accordion answer when clicked', () => {
    const onStartBooking = vi.fn();
    const onNavigateLogin = vi.fn();

    render(
      <LandingPage
        onStartBooking={onStartBooking}
        onNavigateLogin={onNavigateLogin}
      />
    );

    const secondFaq = screen.getByText(/¿Con cuánta anticipación puedo cancelar o reprogramar\?/i);
    fireEvent.click(secondFaq);

    expect(screen.getByText(/hasta con 24 horas de anticipación/i)).toBeInTheDocument();
  });
});
