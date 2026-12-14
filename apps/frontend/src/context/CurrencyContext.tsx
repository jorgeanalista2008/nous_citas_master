import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useClinicBranding } from './ClinicBrandingContext';
import { getAuthHeaders } from '../services/api/http';

export interface CurrencyConfig { currency: string; localCurrency: string; exchangeRate: number | null; exchangeRateUpdatedAt?: string | null }

export function currencyDisplay(amount: number, source: string, selected: string, config: CurrencyConfig | null): string {
  if (!Number.isFinite(amount) || !source) return 'Consultar precio';
  let value = amount;
  let converted = false;
  if (config && source !== selected && config.exchangeRate && config.exchangeRate > 0) {
    if (source === config.currency && selected === config.localCurrency) { value *= config.exchangeRate; converted = true; }
    else if (source === config.localCurrency && selected === config.currency) { value /= config.exchangeRate; converted = true; }
  }
  const money = (n: number, code: string) => `${code} ${n.toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return converted ? `≈ ${money(value, selected)} (${money(amount, source)})` : money(amount, source);
}

interface CurrencyContextValue { config: CurrencyConfig | null; selected: string; setSelected: (value: string) => void; format: (amount: number, source: string) => string; reload: () => void }
const CurrencyContext = createContext<CurrencyContextValue>({ config: null, selected: '', setSelected: () => {}, format: (amount, source) => currencyDisplay(amount, source, source, null), reload: () => {} });

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, activeRole } = useAuth();
  const { tenantSlug } = useClinicBranding();
  const [config, setConfig] = useState<CurrencyConfig | null>(null);
  const [selected, setSelectedState] = useState('');
  const [version, setVersion] = useState(0);
  const [view, setView] = useState(() => new URLSearchParams(window.location.search).get('view') || 'landing');
  useEffect(() => {
    const updateView = () => setView(new URLSearchParams(window.location.search).get('view') || 'landing');
    window.addEventListener('popstate', updateView);
    window.addEventListener('app:navigate', updateView);
    return () => { window.removeEventListener('popstate', updateView); window.removeEventListener('app:navigate', updateView); };
  }, []);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  const admin = isAuthenticated && activeRole === 'ADMIN_CLINIC' && !['landing', 'booking', 'manage-booking', 'login'].includes(view);
  const clinicKey = admin && user?.clinicId ? `id:${user.clinicId}` : `slug:${tenantSlug || 'clinica-demo'}`;

  useEffect(() => {
    const controller = new AbortController();
    setConfig(null);
    const endpoint = admin ? '/api/clinic-settings' : `/api/public/clinic-branding?slug=${encodeURIComponent(tenantSlug || 'clinica-demo')}`;
    fetch(endpoint, { signal: controller.signal, ...(admin ? { headers: getAuthHeaders() } : {}) })
      .then((r) => { if (!r.ok) throw new Error('currency unavailable'); return r.json(); })
      .then((data: CurrencyConfig) => {
        if (controller.signal.aborted || !data.currency || !data.localCurrency) return;
        setConfig(data);
        const saved = sessionStorage.getItem(`display_currency:${clinicKey}`);
        setSelectedState(saved === data.currency || saved === data.localCurrency ? saved : data.currency);
      }).catch(() => { if (!controller.signal.aborted) setConfig(null); });
    return () => controller.abort();
  }, [clinicKey, tenantSlug, admin, version]);

  const setSelected = useCallback((value: string) => {
    if (!config || (value !== config.currency && value !== config.localCurrency)) return;
    setSelectedState(value);
    sessionStorage.setItem(`display_currency:${clinicKey}`, value);
  }, [config, clinicKey]);
  const format = useCallback((amount: number, source: string) => currencyDisplay(amount, source, selected, config), [selected, config]);
  const value = useMemo(() => ({ config, selected, setSelected, format, reload }), [config, selected, setSelected, format, reload]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

export const useCurrency = () => useContext(CurrencyContext);
