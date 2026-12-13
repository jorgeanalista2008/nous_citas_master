import React, { useEffect, useState } from 'react';
import './AdminDashboard.css';
import { MaterialIcon } from '../../components/ui/MaterialIcon';
import { getAuthHeaders } from '../../services/api/http';

interface AdminDashboardProps {
  userRole?: string;
  userName?: string;
  onNavigate: (view: 'clinical-consultation' | 'cash-register' | 'inventory' | 'communications' | 'telegram-bot' | 'booking' | 'patient-portal' | 'landing') => void;
  onLogout: () => void;
}

interface AdminTodayAppointment {
  id: string;
  time: string;
  patient: string;
  doc: string;
  service: string;
  specialty: string;
  doctor: string;
  status: string;
  statusLabel: string;
  amount: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  userRole = 'Administrador',
  userName = 'Usuario',
  onNavigate,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'today' | 'kpis'>('today');
  const [todayAppointments, setTodayAppointments] = useState<AdminTodayAppointment[]>([]);

  useEffect(() => {
    let mounted = true;
    const todayIso = new Date().toISOString().split('T')[0];
    fetch(`/api/appointments?date=${todayIso}`, { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (!mounted || !Array.isArray(rows)) return;
        const mapped: AdminTodayAppointment[] = rows.map((a: Record<string, unknown>, idx: number) => {
          const st = String(a.status || 'confirmed').toLowerCase();
          const statusLabel =
            st === 'completed'
              ? 'Atendida'
              : st === 'in_progress'
                ? 'En Consulta'
                : st === 'cancelled'
                  ? 'Cancelada'
                  : st === 'pending'
                    ? 'Pendiente'
                    : 'Confirmada';
          const price = Number(a.price ?? a.servicePrice ?? 0);
          return {
            id: String(a.id || `apt-${idx}`),
            time: String(a.startTime || '—').slice(0, 5),
            patient:
              String(a.patientName || '').trim() ||
              `${String(a.patientFirstName || '')} ${String(a.patientLastName || '')}`.trim() ||
              'Paciente',
            doc: a.patientDni ? `DNI ${String(a.patientDni)}` : '—',
            service: String(a.serviceName || 'Consulta'),
            specialty: String(a.specialtyName || ''),
            doctor: String(a.professionalName || 'Por asignar'),
            status: st,
            statusLabel,
            amount: `S/ ${price.toFixed(2)}`,
          };
        });
        setTodayAppointments(mapped);
      })
      .catch(() => {
        if (mounted) setTodayAppointments([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const completedCount = todayAppointments.filter((a) => a.status === 'completed').length;
  const inProgressCount = todayAppointments.filter((a) => a.status === 'in_progress').length;
  const totalAmount = todayAppointments.reduce((sum, a) => {
    const num = Number(a.amount.replace(/[^\d.]/g, '')) || 0;
    return sum + num;
  }, 0);
  const progressPct = todayAppointments.length > 0 ? Math.round((completedCount / todayAppointments.length) * 100) : 0;
  const todayLabel = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="admin-dashboard-container">
      {/* Header Banner */}
      <header className="dashboard-header">
        <div className="dashboard-welcome">
          <div className="user-avatar-badge" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialIcon name="person" size={24} />
          </div>
          <div>
            <div className="badge-role">
              <span className="dot-online"></span>
              {userRole} · Clínica Sanitas Lima
            </div>
            <h1 className="welcome-title">Panel de Control General</h1>
            <p className="welcome-sub">Bienvenido, <strong>{userName}</strong>. Aquí tienes el resumen operativo en tiempo real.</p>
          </div>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            className="btn-dash-action cta"
            onClick={() => onNavigate('clinical-consultation')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <MaterialIcon name="medical_services" size={16} />
            <span>Nueva Consulta Clínica (EVA)</span>
          </button>
          <button
            type="button"
            className="btn-dash-action"
            onClick={() => onNavigate('booking')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <MaterialIcon name="calendar_today" size={16} />
            <span>Agendar Nueva Cita</span>
          </button>
          <button
            type="button"
            className="btn-dash-logout"
            onClick={onLogout}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <MaterialIcon name="logout" size={16} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </header>

      {/* KPI Cards Grid */}
      <section className="kpi-grid">
        <div className="kpi-card teal">
          <div className="kpi-header">
            <span className="kpi-title">Citas de Hoy</span>
            <span className="kpi-icon"><MaterialIcon name="calendar_today" size={20} /></span>
          </div>
          <div className="kpi-value">{todayAppointments.length}</div>
          <div className="kpi-footer">
            {completedCount} completadas, {inProgressCount} en curso
          </div>
        </div>

        <div className="kpi-card blue">
          <div className="kpi-header">
            <span className="kpi-title">Ingresos Estimados Hoy</span>
            <span className="kpi-icon"><MaterialIcon name="payments" size={20} /></span>
          </div>
          <div className="kpi-value">S/ {totalAmount.toFixed(2)}</div>
          <div className="kpi-footer">
            Basado en citas agendadas hoy
          </div>
        </div>

        <div className="kpi-card indigo">
          <div className="kpi-header">
            <span className="kpi-title">Pacientes Atendidos</span>
            <span className="kpi-icon"><MaterialIcon name="groups" size={20} /></span>
          </div>
          <div className="kpi-value">{completedCount} / {todayAppointments.length}</div>
          <div className="kpi-footer">
            <span className="kpi-tag info">{progressPct}%</span> Avance de la jornada
          </div>
        </div>

        <div className="kpi-card amber">
          <div className="kpi-header">
            <span className="kpi-title">En Consulta</span>
            <span className="kpi-icon"><MaterialIcon name="medical_services" size={20} /></span>
          </div>
          <div className="kpi-value">{inProgressCount}</div>
          <div className="kpi-footer">
            Atenciones activas en este momento
          </div>
        </div>
      </section>

      {/* Operational Modules Quick Navigation */}
      <section className="dashboard-section">
        <h2 className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <MaterialIcon name="bolt" size={22} color="#0284c7" />
          <span>Módulos y Operaciones Clínicas</span>
        </h2>
        <div className="modules-grid">
          <div className="module-card" onClick={() => onNavigate('clinical-consultation')}>
            <div className="module-icon" style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcon name="medical_services" size={24} />
            </div>
            <div className="module-info">
              <h3>Historia Clínica & Escala EVA</h3>
              <p>Registro de anamnesis, dolor 0-10, diagnósticos CIE-10 y prescripciones médicas.</p>
              <span className="module-link">Abrir Consulta →</span>
            </div>
          </div>

          <div className="module-card" onClick={() => onNavigate('cash-register')}>
            <div className="module-icon" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcon name="point_of_sale" size={24} />
            </div>
            <div className="module-info">
              <h3>Caja Chica & Arqueo Diario</h3>
              <p>Apertura, cobro de citas, registro de egresos, cálculo de sobrantes/faltantes y cierre.</p>
              <span className="module-link">Gestionar Caja →</span>
            </div>
          </div>

          <div className="module-card" onClick={() => onNavigate('inventory')}>
            <div className="module-icon" style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcon name="inventory_2" size={24} />
            </div>
            <div className="module-info">
              <h3>Kardex de Inventario</h3>
              <p>Control de insumos médicos, movimientos de entrada/salida y alertas de stock mínimo.</p>
              <span className="module-link">Ver Kardex →</span>
            </div>
          </div>

          <div className="module-card" onClick={() => onNavigate('communications')}>
            <div className="module-icon" style={{ background: 'rgba(13, 148, 136, 0.2)', color: '#2dd4bf', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcon name="mail" size={24} />
            </div>
            <div className="module-info">
              <h3>Emails & Recordatorios 24h</h3>
              <p>Editor de plantillas dinámicas, auditoría de envíos y disparador del barrido de recordatorios.</p>
              <span className="module-link">Configurar Envíos →</span>
            </div>
          </div>

          <div className="module-card" onClick={() => onNavigate('telegram-bot')}>
            <div className="module-icon" style={{ background: 'rgba(2, 132, 199, 0.2)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcon name="smart_toy" size={24} />
            </div>
            <div className="module-info">
              <h3>Bot de Telegram</h3>
              <p>Vinculación de cuentas médicas mediante código /start, comandos /hoy y alertas push.</p>
              <span className="module-link">Ver Bot Telegram →</span>
            </div>
          </div>

          <div className="module-card" onClick={() => onNavigate('patient-portal')}>
            <div className="module-icon" style={{ background: 'rgba(236, 72, 153, 0.2)', color: '#f472b6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcon name="person" size={24} />
            </div>
            <div className="module-info">
              <h3>Portal del Paciente</h3>
              <p>Vista del paciente con historial de citas, descarga de recetas y comprobantes de pago.</p>
              <span className="module-link">Simular Paciente →</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Agenda Table */}
      <section className="dashboard-section">
        <div className="section-header-flex">
          <div>
            <h2 className="section-heading" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MaterialIcon name="assignment" size={22} color="#0284c7" />
              <span>Agenda en Vivo de Hoy</span>
            </h2>
            <p className="section-subtext">Citas programadas para la fecha actual · {todayLabel}</p>
          </div>
          <div className="tab-filters">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'today' ? 'active' : ''}`}
              onClick={() => setActiveTab('today')}
            >
              Todas las Citas ({todayAppointments.length})
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Paciente</th>
                <th>Especialidad / Servicio</th>
                <th>Profesional</th>
                <th>Monto</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {todayAppointments.map((apt) => (
                <tr key={apt.id}>
                  <td className="font-mono"><strong>{apt.time}</strong></td>
                  <td>
                    <div className="cell-patient">
                      <span className="p-name">{apt.patient}</span>
                      <span className="p-doc">{apt.doc}</span>
                    </div>
                  </td>
                  <td>
                    <div className="cell-service">
                      <span className="s-name">{apt.service}</span>
                      <span className="s-spec">{apt.specialty}</span>
                    </div>
                  </td>
                  <td>{apt.doctor}</td>
                  <td className="font-bold">{apt.amount}</td>
                  <td>
                    <span className={`status-pill ${apt.status}`}>
                      {apt.statusLabel}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons-row">
                      <button
                        type="button"
                        className="btn-table-action primary"
                        title="Atender en Consulta"
                        onClick={() => onNavigate('clinical-consultation')}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <MaterialIcon name="medical_services" size={14} />
                        <span>Atender</span>
                      </button>
                      <button
                        type="button"
                        className="btn-table-action secondary"
                        title="Cobrar en Caja"
                        onClick={() => onNavigate('cash-register')}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <MaterialIcon name="credit_card" size={14} />
                        <span>Cobro</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
