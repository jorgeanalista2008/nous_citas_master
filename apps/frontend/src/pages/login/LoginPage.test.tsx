import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LoginPage } from './LoginPage';

describe('LoginPage Component', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('does not create a session when an unexpected login response fails to parse', async () => {
    const onLoginSuccess = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.reject(new Error('invalid JSON')) }));
    render(<LoginPage onLoginSuccess={onLoginSuccess} />);
    fireEvent.click(screen.getByRole('button', { name: /Admin Clínica/i }));
    fireEvent.submit(screen.getByRole('button', { name: /Ingresar al Sistema/i }).closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Error de conexión/i);
    expect(onLoginSuccess).not.toHaveBeenCalled();
  });

  it('rejects a successful response without a token or user', async () => {
    const onLoginSuccess = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    render(<LoginPage onLoginSuccess={onLoginSuccess} />);
    fireEvent.click(screen.getByRole('button', { name: /Admin Clínica/i }));
    fireEvent.submit(screen.getByRole('button', { name: /Ingresar al Sistema/i }).closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Respuesta de autenticación inválida/i);
    expect(onLoginSuccess).not.toHaveBeenCalled();
  });
  it('renders login title and brand elements', () => {
    render(<LoginPage />);
    expect(screen.getByRole('heading', { name: /Vital Salud/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Acceso al Personal VitalSalud/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo Electrónico/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Contraseña$/i)).toBeInTheDocument();
  });

  it('fills email and password when clicking a quick-fill demo role chip', () => {
    render(<LoginPage />);
    const adminChip = screen.getByRole('button', { name: /Admin Clínica/i });
    fireEvent.click(adminChip);

    const emailInput = screen.getByLabelText(/Correo Electrónico/i) as HTMLInputElement;
    expect(emailInput.value).toBe('admin@clinica.pe');
  });

  it('toggles password visibility when clicking eye button', () => {
    render(<LoginPage />);
    const passwordInput = screen.getByLabelText(/^Contraseña$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    const toggleBtn = screen.getByLabelText(/Ver contraseña/i);
    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe('text');

    const hideBtn = screen.getByLabelText(/Ocultar contraseña/i);
    fireEvent.click(hideBtn);
    expect(passwordInput.type).toBe('password');
  });

  it('shows error message if form is submitted with empty fields', () => {
    render(<LoginPage />);
    const form = screen.getByRole('button', { name: /Ingresar al Sistema/i }).closest('form')!;
    fireEvent.submit(form);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Por favor ingresa tu correo electrónico y contraseña/i)).toBeInTheDocument();
  });

  it('switches to Cloudflare Turnstile protected password recovery view when clicking forgot password link', () => {
    render(<LoginPage />);
    const forgotLink = screen.getByText(/¿Olvidaste tu contraseña\?/i);
    fireEvent.click(forgotLink);

    expect(screen.getByRole('heading', { name: /Recuperar Contraseña/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Cloudflare Turnstile/i).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Correo Electrónico Registrado/i)).toBeInTheDocument();

    // Can return to login view
    const backBtn = screen.getByRole('button', { name: /Volver al inicio de sesión/i });
    fireEvent.click(backBtn);
    expect(screen.getByRole('heading', { name: /Acceso al Personal VitalSalud/i })).toBeInTheDocument();
  });
});
