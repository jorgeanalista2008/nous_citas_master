import React from 'react';
import { IconCalendar, IconCash, IconChart, IconAlert } from '../ui/Icons';

interface DirectorKpiGridProps {
  metrics: {
    totalRevenueToday: number;
    cashState: 'loading' | 'unavailable' | 'none' | 'open' | 'closed';
    cashMovementCount: number | null;
    occupancyRate: number;
    totalBooked: number;
    appointmentsAvailable: boolean;
    totalCapacity: number;
    activeRooms: number;
    criticalStockAlerts: number | null;
  };
  onNavigate: (view: string) => void;
  onOpenSchedule: () => void;
}

export const DirectorKpiGrid: React.FC<DirectorKpiGridProps> = ({
  metrics,
  onNavigate,
  onOpenSchedule,
}) => {
  return (
    <section className="cad-kpi-grid" aria-label="Indicadores ejecutivos del día">
      {/* KPI 1: Caja Chica Hoy */}
      <article className="cad-kpi-card">
        <div className="cad-kpi-top">
          <span>Caja Chica Hoy</span>
          <span className="cad-kpi-icon emerald">
            <IconCash className="w-4 h-4" />
          </span>
        </div>
        <strong className="cad-kpi-value">{metrics.cashState === 'loading' ? 'Cargando…' : metrics.cashState === 'none' ? 'Sin caja hoy' : metrics.cashState === 'unavailable' ? 'No disponible' : metrics.cashMovementCount === 0 ? 'Sin movimientos' : `${metrics.cashMovementCount} movimientos`}</strong>
        <div className="cad-kpi-foot">
          <span>{metrics.cashState === 'open' || metrics.cashState === 'closed' ? `Caja ${metrics.cashState === 'open' ? 'abierta' : 'cerrada'}${metrics.cashMovementCount ? ' · importes sin moneda' : ''}` : metrics.cashState === 'none' ? 'No hay turno registrado' : 'Consulta el estado de caja'}</span>
          <button type="button" className="cad-link" onClick={() => onNavigate('cash-register')}>
            Arqueo →
          </button>
        </div>
      </article>

      {/* KPI 2: Tasa de Ocupación */}
      <article className="cad-kpi-card">
        <div className="cad-kpi-top">
          <span>Tasa de Ocupación</span>
          <span className="cad-kpi-icon teal">
            <IconChart className="w-4 h-4" />
          </span>
        </div>
        <strong className="cad-kpi-value">No disponible</strong>
        <div className="cad-kpi-foot">
          <span>Capacidad no disponible</span>
        </div>
      </article>

      {/* KPI 3: Citas de Hoy */}
      <article className="cad-kpi-card">
        <div className="cad-kpi-top">
          <span>Citas de Hoy</span>
          <span className="cad-kpi-icon sky">
            <IconCalendar className="w-4 h-4" />
          </span>
        </div>
        <strong className="cad-kpi-value">
          {metrics.appointmentsAvailable ? metrics.totalBooked : 'No disponible'}
        </strong>
        <div className="cad-kpi-foot">
          <span>Citas consultadas</span>
          <button type="button" className="cad-link" onClick={onOpenSchedule}>
            Supervisar →
          </button>
        </div>
      </article>

      {/* KPI 4: Insumos Críticos */}
      <article className="cad-kpi-card tone-amber">
        <div className="cad-kpi-top">
          <span>Insumos Críticos</span>
          <span className="cad-kpi-icon amber">
            <IconAlert className="w-4 h-4" />
          </span>
        </div>
        <strong className="cad-kpi-value tone-amber-text">
          {metrics.criticalStockAlerts == null ? 'No disponible' : `${metrics.criticalStockAlerts} alertas`}
        </strong>
        <div className="cad-kpi-foot">
          <span>Consultar inventario</span>
          <button type="button" className="cad-link" onClick={() => onNavigate('inventory')}>
            Kardex →
          </button>
        </div>
      </article>
    </section>
  );
};
