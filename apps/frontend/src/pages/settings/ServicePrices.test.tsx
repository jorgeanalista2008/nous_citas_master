import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ServicePrices } from './ServicePrices';

describe('precios de servicios', () => {
  afterEach(() => vi.restoreAllMocks());

  it('permite guardar explícitamente un precio y moneda sin convertir el importe', async () => {
    const service = { id: 'service-1', name: 'Consulta', price: 120, currency: 'PEN', depositAmount: 0, requiresDeposit: false };
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify([service]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...service, price: 30, currency: 'USD' }), { status: 200 }));
    render(<ServicePrices baseCurrency="USD" localCurrency="VES" />);
    const article = (await screen.findByText('Consulta')).closest('article')!;
    fireEvent.click(within(article).getByRole('button', { name: 'Editar precio' }));
    fireEvent.change(within(article).getByLabelText('Precio'), { target: { value: '30' } });
    fireEvent.change(within(article).getByLabelText('Moneda'), { target: { value: 'USD' } });
    fireEvent.click(within(article).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Precio actualizado.')).toBeInTheDocument();
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ price: 30, currency: 'USD', depositAmount: 0 });
    expect(within(article).getByText('USD 30.00')).toBeInTheDocument();
  });
});
