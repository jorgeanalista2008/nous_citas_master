import { useCallback, useEffect, useState } from 'react';
import type { MedicalService } from '@citassistema/shared-types';
import { getAuthHeaders } from '../../services/api/http';
import { SettingsToast } from './SettingsToast';

interface Props { baseCurrency: string; localCurrency: string }

export function ServicePrices({ baseCurrency, localCurrency }: Props) {
  const [services, setServices] = useState<MedicalService[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [deposit, setDeposit] = useState('');
  const [currency, setCurrency] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const closeToast = useCallback(() => { setError(''); setMessage(''); }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/services', { headers: getAuthHeaders(), signal: controller.signal })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((data) => setServices(Array.isArray(data) ? data : []))
      .catch(() => { if (!controller.signal.aborted) setError('No se pudieron cargar los servicios.'); });
    return () => controller.abort();
  }, []);

  const edit = (service: MedicalService) => {
    setEditing(service.id); setPrice(String(service.price));
    setDeposit(String(service.depositAmount ?? 0)); setCurrency(service.currency);
    setError(''); setMessage('');
  };
  const save = async (service: MedicalService) => {
    const amount = Number(price);
    const advance = Number(deposit);
    if (!price.trim() || !Number.isFinite(amount) || amount < 0 || !/^\d+(\.\d{1,2})?$/.test(price) ||
        !deposit.trim() || !Number.isFinite(advance) || advance < 0 || advance > amount || !/^\d+(\.\d{1,2})?$/.test(deposit)) {
      setError('Ingresa importes válidos con hasta dos decimales; el adelanto no puede superar el precio.'); return;
    }
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/services/${encodeURIComponent(service.id)}`, {
        method: 'PATCH', headers: getAuthHeaders(),
        body: JSON.stringify({ price: amount, currency, depositAmount: advance }),
      });
      if (!response.ok) throw new Error();
      const updated: MedicalService = await response.json();
      setServices((current) => current.map((item) => item.id === updated.id ? updated : item));
      setEditing(null); setMessage('Precio actualizado.');
    } catch { setError('No se pudo actualizar el precio. Inténtalo nuevamente.'); }
    finally { setBusy(false); }
  };

  return <section className="clinic-settings__section">
    <h2>Precios de servicios</h2>
    <p className="clinic-settings__hint">Indica el precio y la moneda de cada servicio. Cambiar la moneda no convierte el importe automáticamente.</p>
    <p className="clinic-settings__hint">Algunas consultas de citas existentes utilizan el precio vigente del servicio. Revisa las citas pendientes antes de cambiarlo; los pagos registrados conservan su propio importe y moneda.</p>
    <SettingsToast message={error || message} kind={error ? 'error' : 'success'} onClose={closeToast} />
    <div className="clinic-settings__services">
      {services.map((service) => <article className="clinic-settings__service" key={service.id}>
        <div><strong>{service.name}</strong><small>{service.currency} {Number(service.price).toFixed(2)}{service.requiresDeposit ? ` · Adelanto ${Number(service.depositAmount).toFixed(2)}` : ''}</small></div>
        {editing !== service.id ? <button type="button" onClick={() => edit(service)}>Editar precio</button> : <div className="clinic-settings__service-edit">
          <label>Precio<input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <label>Moneda<select value={currency} onChange={(e) => setCurrency(e.target.value)}>{[...new Set([service.currency, baseCurrency, localCurrency])].filter(Boolean).map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
          <label>Adelanto<input type="number" min="0" step="0.01" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></label>
          <button type="button" disabled={busy} onClick={() => save(service)}>{busy ? 'Guardando...' : 'Guardar'}</button>
          <button type="button" disabled={busy} onClick={() => setEditing(null)}>Cancelar</button>
        </div>}
      </article>)}
    </div>
  </section>;
}
