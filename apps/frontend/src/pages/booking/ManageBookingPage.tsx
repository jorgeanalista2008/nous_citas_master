import React, { useEffect, useState } from 'react';

interface SelfServiceAppointment {
  id: string;
  clinicId: string;
  serviceId: string;
  professionalId: string;
  patientName: string;
  professionalName: string;
  serviceName: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: string;
}

interface ManageBookingPageProps {
  onBackToHome: () => void;
  onBookNew?: () => void;
}

export const ManageBookingPage: React.FC<ManageBookingPageProps> = ({ onBackToHome, onBookNew }) => {
  const [token] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token') || '';
  });

  const [loading, setLoading] = useState(true);
  const [bookingCode, setBookingCode] = useState('');
  const [appointment, setAppointment] = useState<SelfServiceAppointment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('10:00');

  useEffect(() => {
    if (!token) {
      setError('No se encontró un enlace válido de gestión de cita.');
      setLoading(false);
      return;
    }

    fetch(`/api/appointments/self-service/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Enlace inválido o expirado.');
        setBookingCode(data.bookingCode || '');
        setAppointment(data.appointment);
        setNewDate(data.appointment?.appointmentDate || '');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/appointments/self-service/${encodeURIComponent(token)}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'No se pudo confirmar la cita.');
      setAppointment(data.appointment);
      setFeedback(data.message || 'Asistencia confirmada.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al confirmar.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/appointments/self-service/${encodeURIComponent(token)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelada por el paciente desde correo' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'No se pudo cancelar la cita.');
      setAppointment(data.appointment);
      setFeedback(data.message || 'Cita cancelada.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cancelar.');
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDate || !newTime) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/appointments/self-service/${encodeURIComponent(token)}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointmentDate: newDate, startTime: newTime }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'No se pudo reprogramar la cita.');
      setAppointment(data.appointment);
      setShowReschedule(false);
      setFeedback(data.message || 'Cita reprogramada con éxito.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al reprogramar.');
    } finally {
      setBusy(false);
    }
  };

  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', padding: '2rem 1rem', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div style={{ maxWidth: '540px', width: '100%', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(15,23,42,0.08)', overflow: 'hidden' }}>
        <div style={{ background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)', padding: '1.5rem', color: '#ffffff' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Gestión de tu Cita</h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', opacity: 0.9 }}>
            Confirma tu asistencia, reprograma o cancela sin llamadas.
          </p>
        </div>

        <div style={{ padding: '1.5rem' }}>
          {loading && <p style={{ color: '#475569' }}>Cargando detalles de tu cita...</p>}
          {error && <div style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: '10px', padding: '0.75rem 1rem', marginBottom: '1rem', fontSize: '0.88rem' }}>{error}</div>}
          {feedback && <div style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '0.75rem 1rem', marginBottom: '1rem', fontSize: '0.88rem' }}>{feedback}</div>}

          {appointment && (
            <>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem', marginBottom: '1.25rem', fontSize: '0.9rem', lineHeight: 1.7 }}>
                <div><strong>Código:</strong> {bookingCode}</div>
                <div><strong>Paciente:</strong> {appointment.patientName}</div>
                <div><strong>Servicio:</strong> {appointment.serviceName}</div>
                <div><strong>Especialista:</strong> {appointment.professionalName}</div>
                <div><strong>Fecha y hora:</strong> {appointment.appointmentDate} a las {appointment.startTime} hrs</div>
                <div><strong>Estado actual:</strong> <span style={{ textTransform: 'uppercase', fontWeight: 700, color: '#0f766e' }}>{appointment.status}</span></div>
              </div>

              {appointment.status !== 'cancelled' && appointment.status !== 'completed' && (
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirm}
                    style={{ flex: 1, background: '#0d9488', color: '#fff', border: 'none', borderRadius: '10px', padding: '0.65rem 1rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Confirmar asistencia
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowReschedule((v) => !v)}
                    style={{ flex: 1, background: '#0284c7', color: '#fff', border: 'none', borderRadius: '10px', padding: '0.65rem 1rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Reprogramar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCancel}
                    style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: '10px', padding: '0.65rem 1rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Cancelar cita
                  </button>
                </div>
              )}

              {showReschedule && (
                <form onSubmit={handleReschedule} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <label style={{ fontSize: '0.82rem', color: '#334155' }}>
                      Nueva fecha
                      <input
                        type="date"
                        min={todayIso}
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        required
                        style={{ display: 'block', width: '100%', marginTop: '4px', padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      />
                    </label>
                    <label style={{ fontSize: '0.82rem', color: '#334155' }}>
                      Nueva hora (HH:MM)
                      <input
                        type="time"
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                        required
                        style={{ display: 'block', width: '100%', marginTop: '4px', padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    style={{ width: '100%', background: '#0f766e', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.6rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Guardar nueva fecha y hora
                  </button>
                </form>
              )}
            </>
          )}

          {onBookNew && (!appointment || appointment.status === 'cancelled' || appointment.status === 'completed') && (
            <button
              type="button"
              onClick={onBookNew}
              style={{ width: '100%', background: '#0d9488', color: '#ffffff', border: 'none', borderRadius: '10px', padding: '0.65rem', fontWeight: 700, cursor: 'pointer', marginTop: '0.5rem' }}
            >
              Reservar nueva cita
            </button>
          )}

          <button
            type="button"
            onClick={onBackToHome}
            style={{ width: '100%', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '0.6rem', fontWeight: 600, cursor: 'pointer', marginTop: '0.5rem' }}
          >
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  );
};
