import { useCurrency } from '../../context/CurrencyContext';

export function CurrencySelector({ label = 'Moneda de visualización' }: { label?: string }) {
  const { config, selected, setSelected } = useCurrency();
  if (!config) return null;
  const currencies = [...new Set([config.currency, config.localCurrency])];
  return <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: '#475569' }}>
    <span>Moneda</span>
    <select aria-label={label} value={selected} onChange={(e) => setSelected(e.target.value)} style={{ padding: '6px', border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#1e293b' }}>
      {currencies.map((code) => <option key={code} value={code}>{code}</option>)}
    </select>
  </label>;
}
