import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SpeedDialFAB } from './SpeedDialFAB';
import { MobileBottomNav } from './MobileBottomNav';
import { Topbar } from './Topbar';
import { Sidebar } from './Sidebar';
import { ThemeProvider } from '../../context/ThemeContext';
import { ManageBookingPage } from '../../pages/booking/ManageBookingPage';

describe('Navigation RBAC, Consistency & Accessibility Suite', () => {
  describe('SpeedDialFAB — estrictamente filtrado por rol', () => {
    it('muestra solo acciones clínicas para PROFESIONAL (sin Caja ni Cita Express)', () => {
      const onAction = vi.fn();
      render(<SpeedDialFAB activeRole="PROFESIONAL" onAction={onAction} />);

      expect(screen.getByRole('button', { name: 'Ficha Dolor EVA' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Mi Agenda Semanal' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Abrir Caja Chica' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cita Express' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Mi Agenda Semanal' }));
      expect(onAction).toHaveBeenCalledWith('doctor_schedule');
    });

    it('muestra solo acciones de mostrador para RECEPCION (sin Ficha Dolor EVA)', () => {
      const onAction = vi.fn();
      render(<SpeedDialFAB activeRole="RECEPCION" onAction={onAction} />);

      expect(screen.getByRole('button', { name: 'Cita Express' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Abrir Caja Chica' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Ficha Dolor EVA' })).not.toBeInTheDocument();
    });

    it('muestra solo Auditoría & Salud para SUPER_ADMIN (sin Caja Chica ni Ficha EVA)', () => {
      const onAction = vi.fn();
      render(<SpeedDialFAB activeRole="SUPER_ADMIN" onAction={onAction} />);

      expect(screen.getByRole('button', { name: 'Auditoría & Salud' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Abrir Caja Chica' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Ficha Dolor EVA' })).not.toBeInTheDocument();
    });
  });

  describe('MobileBottomNav — RBAC y estados activos kebab-case', () => {
    it('no muestra Stock/Inventario a RECEPCION y resalta activeView en kebab-case', () => {
      const onNavigate = vi.fn();
      render(<MobileBottomNav activeView="cash-register" userRole="receptionist" onNavigate={onNavigate} />);

      expect(screen.queryByText('Stock')).not.toBeInTheDocument();
      const cajaBtn = screen.getByRole('button', { name: /Caja/i });
      expect(cajaBtn.className).toContain('active');

      fireEvent.click(screen.getByRole('button', { name: /Citas/i }));
      expect(onNavigate).toHaveBeenCalledWith('reception-booking');
    });

    it('muestra las 4 vistas reales de gobernanza para SUPER_ADMIN', () => {
      const onNavigate = vi.fn();
      render(<MobileBottomNav activeView="superadmin-finance" userRole="superadmin" onNavigate={onNavigate} />);

      expect(screen.getByRole('button', { name: /Sedes/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Admins/i })).toBeInTheDocument();
      const finBtn = screen.getByRole('button', { name: /Finanzas/i });
      expect(finBtn.className).toContain('active');
      fireEvent.click(screen.getByRole('button', { name: /Auditoría/i }));
      expect(onNavigate).toHaveBeenCalledWith('superadmin-audit');
    });

    it('muestra Inicio, Agendar y Acceder para visitante público (sin Mis Citas ni Perfil)', () => {
      const onNavigate = vi.fn();
      render(<MobileBottomNav activeView="landing" userRole="public" onNavigate={onNavigate} />);

      expect(screen.getByRole('button', { name: /Inicio/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Acceder/i })).toBeInTheDocument();
      expect(screen.queryByText('Mis Citas')).not.toBeInTheDocument();
    });
  });

  describe('Topbar — breadcrumbs completos y búsqueda rápida por rol', () => {
    it('muestra breadcrumbs reales para vistas de SUPER_ADMIN y clinical-knowledge', () => {
      const { rerender } = render(
        <ThemeProvider>
          <Topbar currentView="superadmin-finance" activeRole="SUPER_ADMIN" onNavigate={vi.fn()} />
        </ThemeProvider>,
      );
      expect(screen.getByText('Finanzas de la Red Multi-Tenant')).toBeInTheDocument();

      rerender(
        <ThemeProvider>
          <Topbar currentView="clinical-knowledge" activeRole="ADMIN_CLINIC" onNavigate={vi.fn()} />
        </ThemeProvider>,
      );
      expect(screen.getByText('Conocimiento Médico IA & Protocolos')).toBeInTheDocument();
    });

    it('dirige búsqueda rápida de SUPER_ADMIN a superadmin-finance (no cash-register)', () => {
      const onNavigate = vi.fn();
      render(
        <ThemeProvider>
          <Topbar currentView="dashboard" activeRole="SUPER_ADMIN" onNavigate={onNavigate} />
        </ThemeProvider>,
      );

      const search = screen.getByLabelText(/Búsqueda rápida/i);
      fireEvent.focus(search);
      fireEvent.change(search, { target: { value: 'Finanzas' } });
      fireEvent.click(screen.getByRole('option', { name: /Finanzas de la Red/i }));
      expect(onNavigate).toHaveBeenCalledWith('superadmin-finance');
    });
  });

  describe('Sidebar — accesibilidad de controles de navegación', () => {
    it('usa botón accesible para brand-link y aria-label en cerrar menú móvil', () => {
      const onNavigate = vi.fn();
      const onCloseMobile = vi.fn();
      render(
        <Sidebar
          currentView="dashboard"
          activeRole="ADMIN_CLINIC"
          onNavigate={onNavigate}
          isMobileOpen
          onCloseMobile={onCloseMobile}
        />,
      );

      const closeBtn = screen.getByRole('button', { name: 'Cerrar menú' });
      fireEvent.click(closeBtn);
      expect(onCloseMobile).toHaveBeenCalledTimes(1);

      const brandBtn = screen.getByTitle('CitasSistema — Inicio');
      expect(brandBtn.tagName).toBe('BUTTON');
      fireEvent.click(brandBtn);
      expect(onNavigate).toHaveBeenCalledWith('dashboard');
    });
  });

  describe('ManageBookingPage — salida hacia nueva reserva', () => {
    it('muestra botón Reservar nueva cita cuando no hay token válido', () => {
      const onBookNew = vi.fn();
      render(<ManageBookingPage onBackToHome={vi.fn()} onBookNew={onBookNew} />);

      const bookBtn = screen.getByRole('button', { name: /Reservar nueva cita/i });
      fireEvent.click(bookBtn);
      expect(onBookNew).toHaveBeenCalledTimes(1);
    });
  });
});
