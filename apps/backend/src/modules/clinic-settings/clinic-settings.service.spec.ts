import { BadRequestException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { ClinicSettingsService } from './clinic-settings.service';
import { UpdateClinicSettingsDto } from './dto/update-clinic-settings.dto';

describe('ClinicSettingsService', () => {
  const input: UpdateClinicSettingsDto = { name: 'Clínica', currency: 'USD', localCurrency: 'VES', exchangeRate: 36.123456, timezone: 'America/Caracas', phone: '', email: '', address: '', city: 'Caracas', latitude: 10.48, longitude: -66.9 };
  const row = { id: 'clinic-a', name: 'Clínica', currency: 'USD', timezone: 'America/Caracas', phone: null, email: null, address: null, settings: { city: 'Caracas', latitude: 10.48, longitude: -66.9, localCurrency: 'VES', exchangeRate: 36.123456 } };
  let query: jest.Mock;
  let clientQuery: jest.Mock;
  let service: ClinicSettingsService;
  beforeEach(() => {
    query = jest.fn(); clientQuery = jest.fn();
    service = new ClinicSettingsService({ query, transaction: (fn: (client: unknown) => Promise<unknown>) => fn({ query: clientQuery }) } as never);
  });
  it('reads only the requested clinic and returns configured coordinates and rate', async () => {
    query.mockResolvedValue({ rows: [row] });
    await expect(service.get('clinic-a')).resolves.toMatchObject({ id: 'clinic-a', localCurrency: 'VES', exchangeRate: 36.123456, latitude: 10.48 });
    expect(query.mock.calls[0][1]).toEqual(['clinic-a']);
  });
  it('rejects incomplete coordinates and invalid timezones before writing', async () => {
    await expect(service.update('clinic-a', { ...input, longitude: null }, 'user-a')).rejects.toThrow(BadRequestException);
    await expect(service.update('clinic-a', { ...input, timezone: 'No/Existe' }, 'user-a')).rejects.toThrow(BadRequestException);
    expect(clientQuery).not.toHaveBeenCalled();
  });
  it('updates only the active clinic and records an audit event in the same transaction', async () => {
    clientQuery.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.update('clinic-a', input, 'user-a')).resolves.toMatchObject({ currency: 'USD', localCurrency: 'VES' });
    expect(clientQuery.mock.calls[0][1][0]).toBe('clinic-a');
    expect(clientQuery.mock.calls[1][1].slice(0, 2)).toEqual(['clinic-a', 'user-a']);
  });
  it('does not audit an update for a missing clinic', async () => {
    clientQuery.mockResolvedValue({ rows: [] });
    await expect(service.update('other-clinic', input, 'user-a')).rejects.toThrow(NotFoundException);
    expect(clientQuery).toHaveBeenCalledTimes(1);
  });
  it('validates coordinates, currency and exchange-rate precision', async () => {
    const dto = Object.assign(new UpdateClinicSettingsDto(), input, { latitude: 91, exchangeRate: 0, localCurrency: 'INVALID' });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(expect.arrayContaining(['latitude', 'exchangeRate', 'localCurrency']));
  });
  it('does not configure a professional from another clinic', async () => {
    clientQuery.mockResolvedValueOnce({ rows: [] });
    await expect(service.setCommissionRate('clinic-a', 'other-professional', 40, 'user-a')).rejects.toThrow(NotFoundException);
    expect(clientQuery).toHaveBeenCalledTimes(1);
    expect(clientQuery.mock.calls[0][1]).toEqual(['other-professional', 'clinic-a']);
  });
  it('adds a new dated rate and audits it without rewriting past rates', async () => {
    clientQuery.mockResolvedValueOnce({ rows: [{ id: 'professional-a' }] })
      .mockResolvedValueOnce({ rows: [{ percentage: '40.0000', effective_at: '2026-12-14T10:00:00Z' }] })
      .mockResolvedValueOnce({ rows: [] });
    await expect(service.setCommissionRate('clinic-a', 'professional-a', 40, 'user-a')).resolves.toMatchObject({ percentage: 40 });
    expect(clientQuery.mock.calls[1][0]).toContain('INSERT INTO professional_commission_rates');
    expect(clientQuery.mock.calls[2][1].slice(0, 3)).toEqual(['clinic-a', 'user-a', 'professional-a']);
  });
});
