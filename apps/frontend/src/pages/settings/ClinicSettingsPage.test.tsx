import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ClinicSettingsPage } from './ClinicSettingsPage';

const settings = { id: 'clinic', name: 'Clínica', currency: 'USD', localCurrency: 'VES', exchangeRate: 35.5, exchangeRateUpdatedAt: null, timezone: 'America/Caracas', phone: '', email: '', address: '', city: 'Caracas', latitude: null, longitude: null };
describe('Configuración de la clínica', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('guarda la tasa y coordenadas en la clínica activa', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/commissions')) return { ok: true, json: async () => [] };
      if (init?.method === 'PUT') return { ok: true, json: async () => ({ ...settings, latitude: 10.5, longitude: -66.9 }) };
      return { ok: true, json: async () => settings };
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<ClinicSettingsPage />);
    fireEvent.change(await screen.findByLabelText('Latitud GPS'), { target: { value: '10.5' } });
    fireEvent.change(screen.getByLabelText('Longitud GPS'), { target: { value: '-66.9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(screen.getByText('Configuración guardada.')).toBeInTheDocument());
    const request = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ currency: 'USD', localCurrency: 'VES', exchangeRate: 35.5, latitude: 10.5, longitude: -66.9 });
  });
  it('no guarda coordenadas incompletas', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => ({ ok: true, json: async () => url.endsWith('/commissions') ? [] : settings }));
    vi.stubGlobal('fetch', fetchMock);
    render(<ClinicSettingsPage />);
    fireEvent.change(await screen.findByLabelText('Latitud GPS'), { target: { value: '10.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/ambos campos/i);
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);
  });
  it('conserva los cambios al alternar entre pestañas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => url.endsWith('/commissions') || url.endsWith('/services') ? [] : settings })));
    render(<ClinicSettingsPage />);
    const name = await screen.findByLabelText('Nombre de la clínica');
    fireEvent.change(name, { target: { value: 'Centro actualizado' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Precios de servicios' }));
    expect(screen.getByRole('heading', { name: 'Precios de servicios' })).toBeVisible();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Precios de servicios' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Profesionales' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Datos de la clínica' }));
    expect(screen.getByLabelText('Nombre de la clínica')).toHaveValue('Centro actualizado');
  });
});
