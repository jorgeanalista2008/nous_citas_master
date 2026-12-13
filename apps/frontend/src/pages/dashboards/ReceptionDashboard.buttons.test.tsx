import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ReceptionDashboard } from './ReceptionDashboard';

describe('ReceptionDashboard — Botones de acción rápida del listado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('verifica todos los botones del listado: Cobrar, WhatsApp, Marcar llegada, Pasar a consulta, Finalizar, Filtros y Lista/Tablero', async () => {
    render(
      <ReceptionDashboard
        onNavigateToBooking={vi.fn()}
        onNavigateToCash={vi.fn()}
      />,
    );

    // Esperar a que carguen las filas iniciales
    expect(await screen.findByText('María Santos López')).toBeInTheDocument();
    expect(screen.getByText('Carlos Benítez Vega')).toBeInTheDocument();
    expect(screen.getByText('Rosa Morales Silva')).toBeInTheDocument();

    // 1. Botón "Cobrar S/ 150.00" -> abre modal de cobro -> confirma cobro
    fireEvent.click(screen.getByRole('button', { name: /Cobrar S\/ 150\.00/i }));
    expect(screen.getByRole('dialog', { name: /Registrar cobro/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Plin' }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar cobro/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Registrar cobro/i })).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Pagado \(S\/ 150\.00\)/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Cobro de S\/ 150\.00 \(Plin\) registrado/i);

    // 2. Botón ícono WhatsApp -> abre WhatsAppReminderModal
    fireEvent.click(screen.getByRole('button', { name: /Enviar WhatsApp a María Santos López/i }));
    expect(screen.getByText(/¡Hola María Santos López!/i)).toBeInTheDocument();
    // Cerrar modal de WhatsApp
    const closeBtns = screen.getAllByRole('button', { name: /Cerrar/i });
    fireEvent.click(closeBtns[closeBtns.length - 1]);

    // 3. Botón "Pasar a consulta" (María Santos López) -> pasa a En consulta
    fireEvent.click(screen.getByRole('button', { name: /Pasar a consulta/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/María Santos López pasó a consulta/i);

    // 4. Botón "Finalizar" (Carlos Benítez Vega / María Santos López) -> pasa a Atendido
    const finalizarBtns = screen.getAllByRole('button', { name: /^Finalizar$/i });
    expect(finalizarBtns.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(finalizarBtns[0]);
    expect(screen.getByRole('status')).toHaveTextContent(/Atención finalizada/i);
    expect(screen.getByText('Atendido')).toBeInTheDocument();

    // 5. Botón "Marcar llegada" (Rosa Morales Silva) -> pasa a En sala de espera
    const llegadaBtns = screen.getAllByRole('button', { name: /Marcar llegada/i });
    expect(llegadaBtns.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(llegadaBtns[0]);
    expect(screen.getByRole('status')).toHaveTextContent(/Llegada registrada/i);

    // 6. Filtros de estado y switch Lista <-> Tablero
    fireEvent.click(screen.getByRole('tab', { name: /Finalizados/i }));
    expect(screen.getByText('Atendido')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Todos/i }));
    fireEvent.click(screen.getByRole('button', { name: /Tablero/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lista/i }));
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});
