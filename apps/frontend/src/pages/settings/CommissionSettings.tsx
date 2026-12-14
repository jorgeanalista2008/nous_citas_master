import React, { useEffect, useState } from 'react';
import { getAuthHeaders } from '../../services/api/http';
import { SettingsToast } from './SettingsToast';

type Rate = { professionalId: string; name: string; percentage: number | null; effectiveAt: string | null };
export const CommissionSettings: React.FC = () => {
  const [rates, setRates] = useState<Rate[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const closeToast = React.useCallback(() => { setError(''); setNotice(''); }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/clinic-settings/commissions', { headers: getAuthHeaders(), signal: controller.signal })
      .then(async (res) => { if (!res.ok) throw new Error('No se pudieron cargar los porcentajes.'); return res.json() as Promise<Rate[]>; })
      .then((items) => { setRates(items); setDrafts(Object.fromEntries(items.map((item) => [item.professionalId, item.percentage == null ? '' : String(item.percentage)]))); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const save = async (rate: Rate) => {
    setError(''); setNotice('');
    const raw = (drafts[rate.professionalId] || '').trim();
    const percentage = Number(raw);
    if (!/^\d+(\.\d{1,4})?$/.test(raw) || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      setError('El porcentaje debe estar entre 0 y 100, con hasta cuatro decimales.'); return;
    }
    setSaving(rate.professionalId);
    try {
      const response = await fetch(`/api/clinic-settings/commissions/${encodeURIComponent(rate.professionalId)}`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ percentage }) });
      if (!response.ok) throw new Error('No se pudo guardar el porcentaje.');
      const updated = await response.json() as { percentage: number; effectiveAt: string };
      setRates((items) => items.map((item) => item.professionalId === rate.professionalId ? { ...item, ...updated } : item));
      setNotice(`Porcentaje de ${rate.name} guardado.`);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar el porcentaje.'); }
    finally { setSaving(''); }
  };
  return <section className="clinic-settings__section" aria-labelledby="commission-title">
    <h2 id="commission-title">Porcentaje por profesional</h2>
    <p className="clinic-settings__hint">Define el porcentaje de cada profesional. Los cambios quedan fechados para operaciones posteriores. La liquidación automática al cierre de caja aún está en desarrollo.</p>
    <SettingsToast message={error || notice} kind={error ? 'error' : 'success'} onClose={closeToast} />
    {loading ? <p role="status">Cargando profesionales...</p> : rates.length === 0 ? <p className="clinic-settings__hint">No hay profesionales activos.</p> : <div className="clinic-settings__rates">{rates.map((rate) => <div className="clinic-settings__rate" key={rate.professionalId}>
      <div><strong>{rate.name}</strong><small>{rate.percentage == null ? 'Sin porcentaje configurado' : `Vigente: ${rate.percentage}%${rate.effectiveAt ? ` desde ${new Date(rate.effectiveAt).toLocaleString('es')}` : ''}`}</small></div>
      <label><span className="clinic-settings__sr">Porcentaje de {rate.name}</span><input type="number" min="0" max="100" step="0.0001" value={drafts[rate.professionalId] || ''} onChange={(e) => setDrafts((current) => ({ ...current, [rate.professionalId]: e.target.value }))} /> <span>%</span></label>
      <button type="button" disabled={Boolean(saving)} onClick={() => save(rate)}>{saving === rate.professionalId ? 'Guardando...' : 'Guardar'}</button>
    </div>)}</div>}
  </section>;
};
