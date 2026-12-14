import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

const auth = vi.hoisted(() => ({
  value: {
    user: null as null | { firstName: string; lastName: string; clinicName: string },
    activeRole: 'ADMIN_CLINIC',
    isAuthenticated: false,
    isLoading: true,
    switchRole: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock('./context/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('./pages/dashboards/ClinicAdminDashboard', () => ({
  ClinicAdminDashboard: () => <div>Panel restaurado</div>,
}));
vi.mock('./pages/login/LoginPage', () => ({ LoginPage: () => <div>Inicio de sesión</div> }));

describe('recuperación de sesión en vistas privadas', () => {
  afterEach(() => {
    auth.value.user = null;
    auth.value.isAuthenticated = false;
    auth.value.isLoading = true;
    window.history.replaceState({}, '', '/');
  });

  it('conserva la vista solicitada mientras recupera una sesión válida', async () => {
    window.history.replaceState({}, '', '/?view=dashboard');
    const { rerender } = render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('Verificando sesión');
    expect(window.location.search).toBe('?view=dashboard');

    auth.value.user = { firstName: 'Ana', lastName: 'Pérez', clinicName: 'Clínica' };
    auth.value.isAuthenticated = true;
    auth.value.isLoading = false;
    rerender(<App />);

    expect(await screen.findByText('Panel restaurado')).toBeInTheDocument();
    expect(window.location.search).toBe('?view=dashboard');
  });

  it('redirige al inicio de sesión cuando termina la verificación sin sesión', async () => {
    window.history.replaceState({}, '', '/?view=clinic-settings');
    const { rerender } = render(<App />);
    expect(window.location.search).toBe('?view=clinic-settings');

    auth.value.isLoading = false;
    rerender(<App />);
    await waitFor(() => expect(window.location.search).toBe('?view=login'));
    expect(screen.getByText('Inicio de sesión')).toBeInTheDocument();
  });
});
