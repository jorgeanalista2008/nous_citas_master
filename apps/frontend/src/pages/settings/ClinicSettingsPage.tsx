import React, { useEffect, useState } from 'react';
import { getAuthHeaders } from '../../services/api/http';
import './ClinicSettingsPage.css';
import { CommissionSettings } from './CommissionSettings';
import { useCurrency } from '../../context/CurrencyContext';
import { ServicePrices } from './ServicePrices';
import { SettingsToast } from './SettingsToast';
import { MaterialIcon } from '../../components/ui/MaterialIcon';

type SettingsTab = 'clinic' | 'services' | 'commissions';
const tabs: { id: SettingsTab; label: string; icon: string }[] = [
  { id: 'clinic', label: 'Datos de la clínica', icon: 'apartment' },
  { id: 'services', label: 'Precios de servicios', icon: 'medical_services' },
  { id: 'commissions', label: 'Profesionales', icon: 'group' },
];

interface Settings {
  id: string; name: string; currency: string; timezone: string; phone: string; email: string;
  address: string; city: string; latitude: number | null; longitude: number | null;
  localCurrency: string; exchangeRate: number | null; exchangeRateUpdatedAt: string | null;
}
const currencies = [
  ['PEN', 'Sol peruano'], ['USD', 'Dólar estadounidense'], ['VES', 'Bolívar venezolano'], ['EUR', 'Euro'], ['MXN', 'Peso mexicano'],
  ['COP', 'Peso colombiano'], ['CLP', 'Peso chileno'], ['ARS', 'Peso argentino'], ['DOP', 'Peso dominicano'],
  ['GTQ', 'Quetzal guatemalteco'], ['CRC', 'Colón costarricense'], ['UYU', 'Peso uruguayo'], ['PYG', 'Guaraní paraguayo'],
  ['BOB', 'Boliviano'], ['PAB', 'Balboa panameño'],
];

export const ClinicSettingsPage: React.FC = () => {
  const { reload: reloadCurrency } = useCurrency();
  const [data, setData] = useState<Settings | null>(null);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [exchangeRate, setExchangeRate] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('clinic');
  const closeToast = React.useCallback(() => { setError(''); setNotice(''); }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/clinic-settings', { headers: getAuthHeaders(), signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('No se pudo cargar la configuración de la clínica.');
        return response.json() as Promise<Settings>;
      })
      .then((settings) => { setData(settings); setLatitude(settings.latitude == null ? '' : String(settings.latitude)); setLongitude(settings.longitude == null ? '' : String(settings.longitude)); setExchangeRate(settings.exchangeRate == null ? '' : String(settings.exchangeRate)); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!data) return;
    setError(''); setNotice('');
    const lat = latitude.trim() === '' ? null : Number(latitude);
    const lon = longitude.trim() === '' ? null : Number(longitude);
    const rate = exchangeRate.trim() === '' ? null : Number(exchangeRate);
    if ((lat == null) !== (lon == null) || (lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lon != null && (!Number.isFinite(lon) || lon < -180 || lon > 180))) {
      setError('Ingresa latitud y longitud válidas, o deja ambos campos vacíos.'); return;
    }
    if (rate != null && (!Number.isFinite(rate) || rate <= 0 || rate > 1000000000 || !/^\d+(\.\d{1,6})?$/.test(exchangeRate.trim()))) {
      setError('La tasa debe ser positiva y tener como máximo seis decimales.'); return;
    }
    setSaving(true);
    try {
      const { id: _id, exchangeRateUpdatedAt: _updatedAt, ...fields } = data;
      const response = await fetch('/api/clinic-settings', { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify({ ...fields, latitude: lat, longitude: lon, exchangeRate: rate }) });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(Array.isArray(body.message) ? body.message.join(' ') : body.message || 'No se pudo guardar la configuración.');
      }
      setData(await response.json());
      reloadCurrency();
      setNotice('Configuración guardada.');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.'); }
    finally { setSaving(false); }
  };
  const update = (field: keyof Settings, value: string) => setData((current) => current ? { ...current, [field]: value } : current);

  return <main className="clinic-settings">
    <header><p className="clinic-settings__eyebrow">ADMINISTRACIÓN</p><h1>Configuración de la clínica</h1><p>Actualiza la información de contacto y los datos generales del centro.</p></header>
    {data && <SettingsToast message={error || notice} kind={error ? 'error' : 'success'} onClose={closeToast} />}
    {!data ? error ? <p className="clinic-settings__alert" role="alert">{error}</p> : <p role="status">Cargando configuración...</p> : <>
    <div className="clinic-settings__tabs" role="tablist" aria-label="Secciones de configuración" onKeyDown={(event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const index = tabs.findIndex((tab) => tab.id === activeTab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      setActiveTab(tabs[next].id);
      document.getElementById(`settings-tab-${tabs[next].id}`)?.focus();
    }}>
      {tabs.map((tab) => <button key={tab.id} type="button" role="tab" id={`settings-tab-${tab.id}`} aria-controls={`settings-panel-${tab.id}`} aria-selected={activeTab === tab.id} tabIndex={activeTab === tab.id ? 0 : -1} onClick={() => setActiveTab(tab.id)}><MaterialIcon name={tab.icon} size={18} /><span>{tab.label}</span></button>)}
    </div>
    <div role="tabpanel" id="settings-panel-clinic" aria-labelledby="settings-tab-clinic" hidden={activeTab !== 'clinic'}><form onSubmit={save}>
      <section className="clinic-settings__section"><h2>Información general</h2><div className="clinic-settings__grid">
        <label>Nombre de la clínica<input required maxLength={255} value={data.name} onChange={(e) => update('name', e.target.value)} /></label>
        <label>Moneda base<select value={data.currency} onChange={(e) => update('currency', e.target.value)}>{currencies.map(([code, label]) => <option key={code} value={code}>{code} — {label}</option>)}</select></label>
        <label>Moneda local<select value={data.localCurrency} onChange={(e) => update('localCurrency', e.target.value)}>{currencies.map(([code, label]) => <option key={code} value={code}>{code} — {label}</option>)}</select></label>
        <label>Tasa de cambio manual<input type="number" step="0.000001" min="0.000001" max="1000000000" value={exchangeRate} onChange={(e) => setExchangeRate(e.target.value)} placeholder="Ej. 36.500000" /><small>Un {data.currency} equivale a esta cantidad en {data.localCurrency}.</small></label>
        <label>Zona horaria<input required maxLength={50} value={data.timezone} onChange={(e) => update('timezone', e.target.value)} placeholder="America/Lima" /><small>Usa el identificador de zona horaria, por ejemplo America/Lima.</small></label>
      </div><p className="clinic-settings__hint">La tasa es manual y sirve como referencia de configuración. Los precios y pagos no se convierten automáticamente; algunas pantallas aún utilizan soles y deben adaptarse antes de operar con otra moneda.</p>{data.exchangeRateUpdatedAt && <p className="clinic-settings__hint">Última actualización de moneda o tasa: {new Date(data.exchangeRateUpdatedAt).toLocaleString('es')}.</p>}</section>
      <section className="clinic-settings__section"><h2>Contacto y ubicación</h2><div className="clinic-settings__grid">
        <label>Teléfono<input type="tel" maxLength={30} value={data.phone} onChange={(e) => update('phone', e.target.value)} /></label>
        <label>Correo electrónico<input type="email" maxLength={255} value={data.email} onChange={(e) => update('email', e.target.value)} /></label>
        <label>Dirección<input maxLength={500} value={data.address} onChange={(e) => update('address', e.target.value)} /></label>
        <label>Ciudad<input maxLength={100} value={data.city} onChange={(e) => update('city', e.target.value)} /></label>
        <label>Latitud GPS<input type="number" step="any" min="-90" max="90" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="Ej. -12.0464" /></label>
        <label>Longitud GPS<input type="number" step="any" min="-180" max="180" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="Ej. -77.0428" /></label>
      </div><p className="clinic-settings__hint">Las coordenadas son opcionales; si las agregas, completa ambos campos. El enlace del mapa usará estas coordenadas cuando la página de la clínica esté configurada.</p></section>
      <div className="clinic-settings__actions"><button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button></div>
    </form></div>
    <div role="tabpanel" id="settings-panel-services" aria-labelledby="settings-tab-services" hidden={activeTab !== 'services'}><ServicePrices baseCurrency={data.currency} localCurrency={data.localCurrency} /></div>
    <div role="tabpanel" id="settings-panel-commissions" aria-labelledby="settings-tab-commissions" hidden={activeTab !== 'commissions'}><CommissionSettings /></div>
    </>}
  </main>;
};
