import React, { useEffect, useState } from 'react';
import '../dashboards/ClinicalDashboard.css';
import { MaterialIcon } from '../../components/ui/MaterialIcon';
import { fetchPatientByDocument } from '../../services/api/patients.api';
import { getAuthHeaders } from '../../services/api/http';
import {
  IconCalendar,
  IconSearch,
  IconStethoscope,
  IconCash,
} from '../../components/ui/Icons';

interface ReceptionBookingPageProps {
  onNavigateToCash?: () => void;
  onBack?: () => void;
}

interface SlotItem {
  id: string;
  time: string;
  doctor: string;
  room: string;
  patient?: string;
  dni?: string;
  service?: string;
  price?: string;
  paid?: boolean;
  status: 'occupied' | 'available' | 'blocked';
  statusLabel?: string;
}

const SERVICE_PRICES: Record<string, string> = {
  'Rehabilitación Deportiva': 'S/ 100.00',
  'Terapia Manual Ortopédica': 'S/ 80.00',
  'Consulta Traumatológica': 'S/ 150.00',
  'Descarga Muscular Completa': 'S/ 70.00',
  'Punción Seca y Electroterapia': 'S/ 90.00',
};

function buildWeekDays() {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const keys = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
  const shortNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const longNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const todayIso = now.toISOString().split('T')[0];

  return keys.map((key, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const iso = d.toISOString().split('T')[0];
    const isToday = iso === todayIso;
    return {
      key,
      iso,
      dayName: shortNames[idx],
      dayNum: String(d.getDate()),
      label: isToday
        ? `Hoy (${longNames[idx]} ${d.getDate()} ${months[d.getMonth()]})`
        : `${longNames[idx]} ${d.getDate()} ${months[d.getMonth()]}`,
      isToday,
    };
  });
}

const WEEK_DAYS = buildWeekDays();

export const ReceptionBookingPage: React.FC<ReceptionBookingPageProps> = ({
  onNavigateToCash,
  onBack,
}) => {
  const defaultDayKey = WEEK_DAYS.find((d) => d.isToday)?.key || 'lun';
  const [selectedDay, setSelectedDay] = useState(defaultDayKey);
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [roomFilter, setRoomFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Fast Booking Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [prefilledSlot, setPrefilledSlot] = useState<SlotItem | null>(null);
  const [newDayKey, setNewDayKey] = useState('mie');
  const [newDni, setNewDni] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newService, setNewService] = useState('Rehabilitación Deportiva');
  const [newDoctor, setNewDoctor] = useState('Lic. María González');
  const [newRoom, setNewRoom] = useState('Box 101');
  const [newTime, setNewTime] = useState('09:00 AM');
  const [newPrice, setNewPrice] = useState('S/ 100.00');
  const [newPayMode, setNewPayMode] = useState<'immediate' | 'post_consultation'>('immediate');
  const [isUrgent, setIsUrgent] = useState(false);
  const [dniLookupStatus, setDniLookupStatus] = useState<'idle' | 'loading' | 'found' | 'not-found'>('idle');

  useEffect(() => {
    const cleanDni = newDni.trim();
    if (!isBookingModalOpen || !/^\d{8}$/.test(cleanDni)) {
      setDniLookupStatus('idle');
      return;
    }

    let cancelled = false;
    setDniLookupStatus('loading');

    fetchPatientByDocument({ documentType: 'DNI', documentNumber: cleanDni }).then((res) => {
      if (cancelled) return;
      if (res.status === 'found') {
        const fullName = `${res.patient.firstName} ${res.patient.lastName}`.trim();
        if (fullName) setNewName(fullName);
        if (res.patient.phone) setNewPhone((prev) => prev || res.patient.phone || '');
        setDniLookupStatus('found');
      } else if (res.status === 'not-found') {
        setDniLookupStatus('not-found');
      } else {
        setDniLookupStatus('idle');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [newDni, isBookingModalOpen]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleOpenBooking = (slot?: SlotItem) => {
    setNewDayKey(selectedDay);
    if (slot) {
      setPrefilledSlot(slot);
      setNewTime(slot.time);
      setNewDoctor(slot.doctor);
      setNewRoom(slot.room);
    } else {
      setPrefilledSlot(null);
    }
    setIsBookingModalOpen(true);
  };

  const [slotsData, setSlotsData] = useState<Record<string, SlotItem[]>>({
    lun: [],
    mar: [],
    mie: [],
    jue: [],
    vie: [],
    sab: [],
  });

  useEffect(() => {
    let mounted = true;
    const dayObj = WEEK_DAYS.find((d) => d.key === selectedDay);
    if (!dayObj) return;
    fetch(`/api/appointments?date=${dayObj.iso}`, { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (!mounted || !Array.isArray(rows)) return;
        const mapped: SlotItem[] = rows.map((a: Record<string, unknown>, idx: number) => ({
          id: String(a.id || `slot-${idx}`),
          time: String(a.startTime || '—').slice(0, 5),
          doctor: String(a.professionalName || 'Por asignar'),
          room: a.roomNumber ? `Box ${String(a.roomNumber)}` : 'Consultorio',
          patient:
            String(a.patientName || '').trim() ||
            `${String(a.patientFirstName || '')} ${String(a.patientLastName || '')}`.trim() ||
            'Paciente',
          dni: String(a.patientDni || '—'),
          service: String(a.serviceName || 'Consulta'),
          price: `S/ ${(Number(a.price ?? a.servicePrice ?? 0)).toFixed(2)}`,
          paid: String(a.paymentStatus || '').toLowerCase() === 'paid',
          status: 'occupied',
          statusLabel: String(a.status || 'Confirmada'),
        }));
        setSlotsData((prev) => ({ ...prev, [selectedDay]: mapped }));
      })
      .catch(() => {
        if (mounted) setSlotsData((prev) => ({ ...prev, [selectedDay]: [] }));
      });
    return () => {
      mounted = false;
    };
  }, [selectedDay]);

  const currentSlots = slotsData[selectedDay] || [];
  const occupiedCount = currentSlots.filter((s) => s.status === 'occupied').length;
  const capacityPct = Math.round((occupiedCount / Math.max(1, currentSlots.length)) * 100);

  const filteredSlots = currentSlots.filter((slot) => {
    const matchesDoctor = doctorFilter === 'all' || slot.doctor === doctorFilter;
    const matchesRoom = roomFilter === 'all' || slot.room === roomFilter;
    const matchesSearch =
      !searchTerm.trim() ||
      (slot.patient && slot.patient.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (slot.dni && slot.dni.includes(searchTerm)) ||
      (slot.service && slot.service.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesDoctor && matchesRoom && matchesSearch;
  });

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newDni.trim()) {
      showToast('Por favor completa DNI y Nombre del paciente.');
      return;
    }

    const newSlot: SlotItem = {
      id: `slot-${Date.now()}`,
      time: newTime,
      doctor: newDoctor,
      room: newRoom,
      patient: newName.trim(),
      dni: newDni.trim(),
      service: newService,
      price: newPrice,
      paid: newPayMode === 'immediate',
      status: 'occupied',
      statusLabel: isUrgent ? 'Urgencia / Pendiente' : 'Confirmada / Pendiente',
    };

    setSlotsData((prev) => {
      const targetDay = newDayKey || selectedDay;
      const dayList = prev[targetDay] || prev.mie;
      // Replace available slot if prefilled on the same day
      const updated =
        prefilledSlot && targetDay === selectedDay
          ? dayList.map((s) => (s.id === prefilledSlot.id ? newSlot : s))
          : [newSlot, ...dayList];
      return { ...prev, [targetDay]: updated };
    });

    if (newDayKey !== selectedDay) {
      setSelectedDay(newDayKey);
    }

    showToast(`¡Cita agendada con éxito para ${newName} (${newPrice}) a las ${newTime}! Notificación enviada a WhatsApp.`);
    setIsBookingModalOpen(false);
    setNewDni('');
    setNewName('');
    setNewPhone('');
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Toast Feedback */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 9999,
          background: '#0f172a',
          color: '#ffffff',
          padding: '0.85rem 1.35rem',
          borderRadius: '14px',
          boxShadow: '0 12px 30px rgba(0,0,0,0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          fontSize: '0.84rem',
          fontWeight: 700,
          border: '1px solid rgba(255,255,255,0.15)',
        }}>
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Cerrar"
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', marginLeft: '0.5rem' }}
          >
            <MaterialIcon name="close" size={16} />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="dashboard-header">
        <div>
          <div className="clinic-badge">
            <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: '#0284c7', display: 'inline-block' }}></span>
            Mesa de Admisión & Agenda de Sede · Sanitas Lima
          </div>
          <h1 className="dashboard-title">
            Agenda & Agendamiento de Citas
          </h1>
          <p className="dashboard-subtitle">
            Visualización global de consultorios, asignación de turnos médicos y agendamiento express en ventanilla.
          </p>
        </div>

        <div className="header-actions">
          {onBack && (
            <button
              type="button"
              className="btn-secondary"
              onClick={onBack}
              title="Regresar al panel de triage y mesa de admisión"
            >
              ← Mesa de Admisión
            </button>
          )}
          {onNavigateToCash && (
            <button
              type="button"
              className="btn-secondary"
              onClick={onNavigateToCash}
              title="Abrir la ventana de caja chica y cobros"
            >
              <IconCash className="w-4 h-4" />
              <span>Caja Chica</span>
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            onClick={() => handleOpenBooking()}
          >
            <IconCalendar className="w-4 h-4" />
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <MaterialIcon name="bolt" size={16} />
              <span>+ Nueva Cita Express</span>
            </span>
          </button>
        </div>
      </div>

      {/* Nivel 1: KPIs de Agenda */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Citas Programadas Hoy</span>
            <div className="kpi-icon-wrap kpi-icon-sky">
              <IconCalendar className="w-4 h-4" />
            </div>
          </div>
          <div className="kpi-value">{occupiedCount} Pacientes</div>
          <div className="kpi-footer">
            <span style={{ color: '#0284c7', fontWeight: 700 }}>
              ● {capacityPct}% de capacidad en sede
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderColor: '#86efac', background: 'linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%)' }}>
          <div className="kpi-header">
            <span className="kpi-label" style={{ color: '#166534' }}>Horarios Disponibles</span>
            <div className="kpi-icon-wrap kpi-icon-emerald">
              <MaterialIcon name="check_circle" size={18} style={{ color: '#16a34a' }} />
            </div>
          </div>
          <div className="kpi-value" style={{ color: '#15803d' }}>
            {currentSlots.filter((s) => s.status === 'available').length} Libres
          </div>
          <div className="kpi-footer">
            <span style={{ color: '#166534', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <MaterialIcon name="check" size={14} />
              <span>Habilitados para ventanilla</span>
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Médicos en Atención</span>
            <div className="kpi-icon-wrap kpi-icon-purple">
              <IconStethoscope className="w-4 h-4" />
            </div>
          </div>
          <div className="kpi-value">3 Doctores</div>
          <div className="kpi-footer">
            <span style={{ color: '#7c3aed', fontWeight: 600 }}>
              ● Boxes 101, 102 y 103 activos
            </span>
          </div>
        </div>
      </div>

      {/* Nivel 2: Selector de Días de la Semana */}
      <div className="weekly-days-grid" style={{ marginBottom: '1.25rem' }}>
        {WEEK_DAYS.map((d) => {
          const dayCount = (slotsData[d.key] || []).filter((s) => s.status === 'occupied').length;
          return (
            <div
              key={d.key}
              className={`weekly-day-card ${selectedDay === d.key ? 'active' : ''} ${d.isToday ? 'today' : ''}`}
              onClick={() => setSelectedDay(d.key)}
            >
              <span className="day-name">{d.dayName}</span>
              <span className="day-number">{d.dayNum}</span>
              {d.isToday ? (
                <span className="day-citas-badge today-badge">● HOY ({dayCount})</span>
              ) : (
                <span className="day-citas-badge normal">{dayCount} citas</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Nivel 3: Tabla y Tarjeta de Slots de la Agenda */}
      <div className="table-card">
        {/* Header & Filtros */}
        <div className="table-card-header">
          <div>
            <h2 className="section-title">Horarios y Turnos Médicos (Ventanilla)</h2>
            <p className="section-desc">
              Haz clic en cualquier horario libre para agendar inmediatamente al paciente.
            </p>
          </div>
        </div>

        {/* Toolbar de Filtros */}
        <div className="toolbar-row" style={{ marginBottom: '1.25rem', gap: '0.75rem' }}>
          {/* Filtro por Médico */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.76rem', fontWeight: 800, color: '#64748b' }}>Doctor:</label>
            <select
              className="modern-form-input"
              style={{ width: 'auto', padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
            >
              <option value="all">Todos los Doctores</option>
              <option value="Lic. María González">Lic. María González (Fisioterapia)</option>
              <option value="Dr. Carlos Mendoza">Dr. Carlos Mendoza (Traumatología)</option>
              <option value="Lic. Andrea Ruiz">Lic. Andrea Ruiz (Kinesiología)</option>
            </select>
          </div>

          {/* Filtro por Consultorio */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.76rem', fontWeight: 800, color: '#64748b' }}>Box / Sala:</label>
            <select
              className="modern-form-input"
              style={{ width: 'auto', padding: '0.45rem 0.85rem', fontSize: '0.8rem' }}
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
            >
              <option value="all">Todos los Boxes</option>
              <option value="Box 101">Box 101</option>
              <option value="Box 102">Box 102</option>
              <option value="Box 103">Box 103</option>
              <option value="Gimnasio Terapéutico">Gimnasio Terapéutico</option>
            </select>
          </div>

          {/* Buscador */}
          <div style={{ position: 'relative', width: '260px', marginLeft: 'auto' }}>
            <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', display: 'flex' }}>
              <IconSearch className="w-4 h-4" />
            </span>
            <input
              type="text"
              placeholder="Buscar paciente o DNI..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                height: '36px',
                paddingLeft: '34px',
                paddingRight: '12px',
                borderRadius: '10px',
                border: '1.5px solid #cbd5e1',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#0f172a',
                background: '#f8fafc',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>

        {/* Listado de Slots */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filteredSlots.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '14px', border: '1.5px dashed #cbd5e1', fontSize: '0.82rem' }}>
              No se encontraron horarios con los filtros seleccionados.
            </div>
          ) : (
            filteredSlots.map((slot) => {
              const isOccupied = slot.status === 'occupied';
              const isAvailable = slot.status === 'available';
              const isBlocked = slot.status === 'blocked';
              const initials = slot.patient ? slot.patient.split(' ').map((n) => n[0]).slice(0, 2).join('') : '';

              return (
                <div
                  key={slot.id}
                  className={`schedule-slot-card ${slot.status}`}
                  style={{ padding: '0.95rem 1.25rem' }}
                >
                  {/* Horario */}
                  <div className="slot-time-col">
                    <span className="time-main">{slot.time}</span>
                    <span className="time-dur">{isAvailable ? 'LIBRE' : '45 MIN'}</span>
                  </div>

                  {/* Detalles */}
                  <div className="slot-details-col">
                    {isOccupied && (
                      <>
                        <div className="slot-patient-row">
                          <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem' }}>
                            {initials}
                          </div>
                          <h4 className="slot-patient-title">{slot.patient}</h4>
                          <span style={{ fontSize: '0.72rem', color: '#64748b', fontFamily: 'monospace' }}>DNI {slot.dni}</span>
                          {slot.paid ? (
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#16a34a', background: '#f0fdf4', padding: '0.15rem 0.5rem', borderRadius: '6px', border: '1px solid #86efac', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                              <MaterialIcon name="check" size={12} />
                              <span>Pagado ({slot.price})</span>
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#b45309', background: '#fef3c7', padding: '0.15rem 0.5rem', borderRadius: '6px', border: '1px solid #fde68a', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                              <MaterialIcon name="credit_card" size={12} />
                              <span>Pendiente ({slot.price})</span>
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', marginTop: '3px' }}>
                          <span className="slot-service-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MaterialIcon name="medical_services" size={14} />
                            <span>{slot.service}</span>
                          </span>
                          <span style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MaterialIcon name="person" size={14} />
                            <span>{slot.doctor}</span>
                          </span>
                          <span className="slot-box-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MaterialIcon name="location_on" size={12} />
                            <span>{slot.room}</span>
                          </span>
                        </div>
                      </>
                    )}

                    {isAvailable && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div>
                          <div className="slot-patient-title" style={{ color: '#059669', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <MaterialIcon name="check_circle" size={16} />
                            <span>Horario Libre Disponible para Ventanilla</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '2px' }}>
                            <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <MaterialIcon name="person" size={14} />
                              <span>{slot.doctor}</span>
                            </span>
                            <span className="slot-box-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <MaterialIcon name="location_on" size={12} />
                              <span>{slot.room}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {isBlocked && (
                      <div>
                        <div className="slot-patient-title" style={{ color: '#dc2626', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <MaterialIcon name="lock" size={16} />
                          <span>Franja Horaria Bloqueada</span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#b91c1c' }}>
                          {slot.service || 'Capacitación o pausa médica programada'} · {slot.doctor} ({slot.room})
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Acciones */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                    {isOccupied && (
                      <button
                        type="button"
                        className="btn-action-ghost"
                        style={{ padding: '0.45rem 0.85rem', fontSize: '0.76rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                        onClick={() => showToast(`Notificación enviada a ${slot.doctor} para preparar el consultorio.`)}
                      >
                        <MaterialIcon name="chat" size={14} />
                        <span>Avisar Doctor</span>
                      </button>
                    )}

                    {isAvailable && (
                      <button
                        type="button"
                        className="btn-call-consultation primary"
                        style={{ padding: '0.45rem 1.15rem', fontSize: '0.78rem', background: '#16a34a', borderColor: '#16a34a' }}
                        onClick={() => handleOpenBooking(slot)}
                      >
                        + Agendar en este Horario
                      </button>
                    )}

                    {isBlocked && (
                      <span style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: 700 }}>
                        Bloqueado
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal de Agendamiento Express */}
      {isBookingModalOpen && (
        <div className="modal-overlay-custom" onClick={() => setIsBookingModalOpen(false)}>
          <div className="modal-content-custom" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px', width: '96%', padding: 0, overflow: 'hidden' }}>
            <div className="modal-header-custom" style={{ padding: '1.25rem 1.5rem', background: '#ffffff', borderBottom: '1.5px solid #f1f5f9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#f0f9ff', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #bae6fd' }}>
                  <MaterialIcon name="bolt" size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                    Agendamiento Express (Ventanilla & Teléfono)
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                    Asignación instantánea de citas para recepción sin pasar por el formulario web.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBookingModalOpen(false)}
                aria-label="Cerrar"
                style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking}>
              <div style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: '#f8fafc', maxHeight: '72vh', overflowY: 'auto' }}>
                
                {/* Sección 1: Datos del Paciente */}
                <div className="form-section-card">
                  <div className="form-section-header">
                    <h4 className="form-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <MaterialIcon name="person" size={18} />
                      <span>Datos del Paciente</span>
                    </h4>
                    <span className="form-section-badge">IDENTIFICACIÓN</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1.2fr', gap: '0.65rem' }}>
                    <div className="input-field-wrap">
                      <label className="input-field-label">DNI / Documento *</label>
                      <input
                        type="text"
                        className="modern-form-input"
                        placeholder="Ej. 73766954"
                        required
                        value={newDni}
                        onChange={(e) => setNewDni(e.target.value)}
                      />
                      {dniLookupStatus === 'loading' && (
                        <small style={{ color: '#0284c7', fontSize: '0.72rem', marginTop: '3px', display: 'block' }}>
                          Consultando DNI...
                        </small>
                      )}
                      {dniLookupStatus === 'found' && (
                        <small style={{ color: '#059669', fontSize: '0.72rem', marginTop: '3px', display: 'block', fontWeight: 600 }}>
                          ✓ Datos encontrados
                        </small>
                      )}
                      {dniLookupStatus === 'not-found' && (
                        <small style={{ color: '#64748b', fontSize: '0.72rem', marginTop: '3px', display: 'block' }}>
                          No encontrado. Ingresa manualmente.
                        </small>
                      )}
                    </div>
                    <div className="input-field-wrap">
                      <label className="input-field-label">Nombre Completo *</label>
                      <input
                        type="text"
                        className="modern-form-input"
                        placeholder="Nombres y Apellidos"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                      />
                    </div>
                    <div className="input-field-wrap">
                      <label className="input-field-label">WhatsApp Recordatorio</label>
                      <input
                        type="text"
                        className="modern-form-input"
                        placeholder="991 223 344"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Sección 2: Especialidad, Servicio y Médico */}
                <div className="form-section-card">
                  <div className="form-section-header">
                    <h4 className="form-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <MaterialIcon name="medical_services" size={18} />
                      <span>Servicio Clínico & Profesional Asignado</span>
                    </h4>
                    <span className="form-section-badge">ASIGNACIÓN</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.65rem' }}>
                    <div className="input-field-wrap">
                      <label className="input-field-label">Servicio Médico</label>
                      <select
                        className="modern-form-input"
                        value={newService}
                        onChange={(e) => {
                          const s = e.target.value;
                          setNewService(s);
                          setNewPrice(SERVICE_PRICES[s] || 'S/ 100.00');
                        }}
                      >
                        <option value="Rehabilitación Deportiva">Rehabilitación Deportiva (S/ 100.00)</option>
                        <option value="Terapia Manual Ortopédica">Terapia Manual Ortopédica (S/ 80.00)</option>
                        <option value="Consulta Traumatológica">Consulta Traumatológica (S/ 150.00)</option>
                        <option value="Descarga Muscular Completa">Descarga Muscular Completa (S/ 70.00)</option>
                        <option value="Punción Seca y Electroterapia">Punción Seca y Electroterapia (S/ 90.00)</option>
                      </select>
                    </div>

                    <div className="input-field-wrap">
                      <label className="input-field-label">Médico Tratante</label>
                      <select
                        className="modern-form-input"
                        value={newDoctor}
                        onChange={(e) => {
                          const d = e.target.value;
                          setNewDoctor(d);
                          if (d.includes('Mendoza')) setNewRoom('Box 102');
                          else if (d.includes('Ruiz')) setNewRoom('Box 103');
                          else setNewRoom('Box 101');
                        }}
                      >
                        <option value="Lic. María González">Lic. María González (Fisioterapia · Box 101)</option>
                        <option value="Dr. Carlos Mendoza">Dr. Carlos Mendoza (Traumatología · Box 102)</option>
                        <option value="Lic. Andrea Ruiz">Lic. Andrea Ruiz (Kinesiología · Box 103)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Sección 3: Fecha, Horario y Cobro */}
                <div className="form-section-card">
                  <div className="form-section-header">
                    <h4 className="form-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <MaterialIcon name="calendar_today" size={18} />
                      <span>Fecha, Franja Horaria y Cobro</span>
                    </h4>
                    <span className="form-section-badge">HORARIO & CAJA</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
                    <div className="input-field-wrap">
                      <label className="input-field-label">Día de Atención</label>
                      <select
                        className="modern-form-input"
                        value={newDayKey}
                        onChange={(e) => setNewDayKey(e.target.value)}
                      >
                        {WEEK_DAYS.map((d) => (
                          <option key={d.key} value={d.key}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="input-field-wrap">
                      <label className="input-field-label">Horario</label>
                      <select
                        className="modern-form-input"
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                      >
                        <option value="08:30 AM">08:30 AM</option>
                        <option value="09:15 AM">09:15 AM</option>
                        <option value="10:00 AM">10:00 AM</option>
                        <option value="11:00 AM">11:00 AM</option>
                        <option value="11:45 AM">11:45 AM</option>
                        <option value="12:30 PM">12:30 PM</option>
                        <option value="03:00 PM">03:00 PM</option>
                        <option value="04:00 PM">04:00 PM</option>
                        <option value="05:00 PM">05:00 PM</option>
                        <option value="06:00 PM">06:00 PM</option>
                      </select>
                    </div>

                    <div className="input-field-wrap">
                      <label className="input-field-label">Modalidad de Cobro</label>
                      <select
                        className="modern-form-input"
                        value={newPayMode}
                        onChange={(e) => setNewPayMode(e.target.value as 'immediate' | 'post_consultation')}
                      >
                        <option value="immediate">Cobrado en Ventanilla ({newPrice})</option>
                        <option value="post_consultation">Pagar al Salir de Consulta</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ marginTop: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fffbeb', padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid #fde68a' }}>
                    <input
                      type="checkbox"
                      id="chk-urgent-booking"
                      checked={isUrgent}
                      onChange={(e) => setIsUrgent(e.target.checked)}
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    <label htmlFor="chk-urgent-booking" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#92400e', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <MaterialIcon name="warning" size={16} style={{ color: '#d97706' }} />
                      <span>Sobrecupo de Urgencia / Dolor Agudo (Prioridad de atención en consultorio)</span>
                    </label>
                  </div>
                </div>

              </div>

              <div className="modal-footer-custom" style={{ padding: '1rem 1.5rem', background: '#ffffff', borderTop: '1.5px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                <button
                  type="button"
                  className="btn-action-ghost"
                  onClick={() => setIsBookingModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-call-consultation primary"
                  style={{
                    padding: '0.65rem 1.5rem',
                    fontSize: '0.86rem',
                    fontWeight: 800,
                    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <MaterialIcon name="bolt" size={16} />
                  <span>Confirmar Cita & Notificar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReceptionBookingPage;
