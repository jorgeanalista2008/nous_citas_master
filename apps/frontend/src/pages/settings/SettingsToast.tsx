import { useEffect } from 'react';

interface Props { message: string; kind: 'error' | 'success'; onClose: () => void }

export function SettingsToast({ message, kind, onClose }: Props) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, kind === 'error' ? 7000 : 4000);
    return () => window.clearTimeout(timer);
  }, [message, kind, onClose]);
  if (!message) return null;
  return <div className={`settings-toast settings-toast--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
    <span className="settings-toast__icon" aria-hidden="true">{kind === 'error' ? '!' : '✓'}</span>
    <span>{message}</span>
    <button type="button" onClick={onClose} aria-label="Cerrar notificación">×</button>
  </div>;
}
