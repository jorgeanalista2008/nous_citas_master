import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DirectorKpiGrid } from './DirectorKpiGrid';

const metrics = { totalRevenueToday: 0, cashState: 'open' as const, cashMovementCount: 0, occupancyRate: 0, totalBooked: 0, appointmentsAvailable: true, totalCapacity: 0, activeRooms: 0, criticalStockAlerts: 0 };
const callbacks = { onNavigate: vi.fn(), onOpenSchedule: vi.fn() };

describe('indicador de caja', () => {
  it('distingue una caja sin movimientos de una consulta no disponible', () => {
    const { rerender } = render(<DirectorKpiGrid metrics={metrics} {...callbacks} />);
    expect(screen.getByText('Sin movimientos')).toBeInTheDocument();
    expect(screen.getByText('Caja abierta')).toBeInTheDocument();
    rerender(<DirectorKpiGrid metrics={{ ...metrics, cashState: 'unavailable', cashMovementCount: null }} {...callbacks} />);
    expect(screen.queryByText('Sin movimientos')).not.toBeInTheDocument();
  });

  it('muestra la cantidad de movimientos sin atribuirles una moneda desconocida', () => {
    render(<DirectorKpiGrid metrics={{ ...metrics, cashMovementCount: 2 }} {...callbacks} />);
    expect(screen.getByText('2 movimientos')).toBeInTheDocument();
    expect(screen.getByText(/importes sin moneda/)).toBeInTheDocument();
  });
});
