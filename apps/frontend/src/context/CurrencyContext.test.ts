import { describe, expect, it } from 'vitest';
import { currencyDisplay } from './CurrencyContext';

const config = { currency: 'USD', localCurrency: 'VES', exchangeRate: 40 };

describe('visualización de moneda', () => {
  it('convierte entre las monedas configuradas y conserva el importe original', () => {
    expect(currencyDisplay(10, 'USD', 'VES', config)).toContain('VES 400,00');
    expect(currencyDisplay(10, 'USD', 'VES', config)).toContain('USD 10,00');
    expect(currencyDisplay(400, 'VES', 'USD', config)).toContain('USD 10,00');
  });
  it('no inventa una conversión para otra moneda o sin tasa', () => {
    expect(currencyDisplay(10, 'PEN', 'USD', config)).toBe('PEN 10,00');
    expect(currencyDisplay(10, 'USD', 'VES', { ...config, exchangeRate: null })).toBe('USD 10,00');
    expect(currencyDisplay(10, '', 'USD', config)).toBe('Consultar precio');
  });
});
