import { useState, useMemo, useCallback, useEffect } from 'react';
import { getAuthHeaders } from '../../services/api/http';
import { ParsedClinicalVoiceData } from '../clinical/VoiceConsultationAssistant';
import { soundEffects } from '../../utils/soundEffects';
import {
  DoctorMainView,
  DoctorQueueFilter,
  DoctorQueuePatient,
  WeeklyDaySchedule,
} from './types';

const INITIAL_QUEUE: DoctorQueuePatient[] = [];

function buildCurrentWeekSchedule(): WeeklyDaySchedule[] {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);

  const keys = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
  const shortNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const longNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const months = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  const todayIso = now.toISOString().split('T')[0];

  return keys.map((key, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const iso = d.toISOString().split('T')[0];
    const isToday = iso === todayIso;
    return {
      key,
      date: `${longNames[idx]} ${d.getDate()} de ${months[d.getMonth()]}${isToday ? ' (Hoy)' : ''}`,
      dayName: shortNames[idx],
      dayNum: String(d.getDate()),
      isToday,
      slots: [],
    };
  });
}

const INITIAL_WEEKLY_SCHEDULE: WeeklyDaySchedule[] = buildCurrentWeekSchedule();

let persistedQueue: DoctorQueuePatient[] = INITIAL_QUEUE;
let persistedWeeklySchedule: WeeklyDaySchedule[] = INITIAL_WEEKLY_SCHEDULE;

export function syncClinicalSaveToDoctorQueue(
  patientId: string,
  updates: { evaLast?: number; notes?: string; appliedTechniques?: string[] },
) {
  persistedQueue = persistedQueue.map((p) =>
    p.id === patientId
      ? {
          ...p,
          evaLast: updates.evaLast !== undefined ? updates.evaLast : p.evaLast,
          notes: updates.notes || p.notes,
          appliedTechniques:
            updates.appliedTechniques && updates.appliedTechniques.length > 0
              ? updates.appliedTechniques
              : p.appliedTechniques,
        }
      : p,
  );
}

export function resetDoctorDashboardStore() {
  persistedQueue = INITIAL_QUEUE;
  persistedWeeklySchedule = INITIAL_WEEKLY_SCHEDULE;
}

export function getEvaTone(score: number): { label: string; className: 'low' | 'mid' | 'high' } {
  if (score <= 3) return { label: 'Leve', className: 'low' };
  if (score <= 6) return { label: 'Moderado', className: 'mid' };
  return { label: 'Severo', className: 'high' };
}

export function useDoctorDashboard(initialTab: DoctorMainView = 'queue') {
  const [mainView, setMainView] = useState<DoctorMainView>(initialTab);
  const [patientsQueue, setPatientsQueueState] = useState<DoctorQueuePatient[]>(() => persistedQueue);
  const [weeklySchedule, setWeeklyScheduleState] = useState<WeeklyDaySchedule[]>(() => persistedWeeklySchedule);

  const setPatientsQueue = useCallback(
    (updater: DoctorQueuePatient[] | ((prev: DoctorQueuePatient[]) => DoctorQueuePatient[])) => {
      setPatientsQueueState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persistedQueue = next;
        return next;
      });
    },
    [],
  );

  const setWeeklySchedule = useCallback(
    (updater: WeeklyDaySchedule[] | ((prev: WeeklyDaySchedule[]) => WeeklyDaySchedule[])) => {
      setWeeklyScheduleState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        persistedWeeklySchedule = next;
        return next;
      });
    },
    [],
  );
  const [selectedDayKey, setSelectedDayKey] = useState<string>('mie');
  const [filter, setFilter] = useState<DoctorQueueFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<DoctorQueuePatient | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setMainView(initialTab);
  }, [initialTab]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    let mounted = true;
    const loadDoctorAppointments = async () => {
      const today = new Date().toISOString().split('T')[0];
      try {
        const res = await fetch(`/api/appointments?date=${today}`, {
          headers: getAuthHeaders(),
        });
        if (res.ok && mounted) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            const mappedQueue: DoctorQueuePatient[] = data.map((a, idx) => {
              const pName = a.patientName || `${a.patientFirstName || ''} ${a.patientLastName || ''}`.trim() || 'Paciente';
              const initials = pName
                .split(' ')
                .map((n: string) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase() || 'PX';
              const status: DoctorQueuePatient['status'] =
                a.status === 'in_progress' ? 'in_progress' : a.status === 'completed' ? 'completed' : 'waiting';

              return {
                id: a.patientId || a.id || `p-api-${idx}`,
                time: a.startTime ? a.startTime.slice(0, 5) : '—',
                patientName: pName,
                initials,
                age: a.patientAge ? `${a.patientAge} años` : '—',
                dni: a.patientDni || a.patientNationalId || '—',
                room: a.roomNumber ? `Box ${a.roomNumber}` : 'Por asignar',
                service: a.serviceName || 'Consulta Médica',
                reason: a.reason || a.notes || '',
                status,
                evaLast: typeof a.evaLast === 'number' ? a.evaLast : 0,
                evaTrend: 'equal',
                sessionCurrent: 1,
                sessionTotal: 1,
                appliedTechniques: [],
                sessionLabel: 'Consulta agendada',
                treatmentPhase: '',
                homeRecommendations: '',
                notes: a.notes || '',
              };
            });
            setPatientsQueue(mappedQueue);
          }
        }
      } catch {
        // En caso de error o sin conexión, se mantiene persistedQueue
      }
    };

    loadDoctorAppointments();
    return () => {
      mounted = false;
    };
  }, [setPatientsQueue]);

  const activePatient = useMemo(
    () => patientsQueue.find((p) => p.status === 'in_progress') || null,
    [patientsQueue],
  );

  const nextWaitingPatient = useMemo(
    () => patientsQueue.find((p) => p.status === 'waiting') || null,
    [patientsQueue],
  );

  const counts = useMemo(
    () => ({
      total: patientsQueue.length,
      waiting: patientsQueue.filter((p) => p.status === 'waiting').length,
      inProgress: patientsQueue.filter((p) => p.status === 'in_progress').length,
      completed: patientsQueue.filter((p) => p.status === 'completed').length,
    }),
    [patientsQueue],
  );

  const filteredQueue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return patientsQueue.filter((p) => {
      const matchesFilter = filter === 'all' || p.status === filter;
      const matchesSearch =
        !q ||
        p.patientName.toLowerCase().includes(q) ||
        p.dni.includes(q) ||
        p.service.toLowerCase().includes(q) ||
        p.reason.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [patientsQueue, filter, searchTerm]);

  const callPatientToConsultation = useCallback(
    (patientId: string) => {
      const target = patientsQueue.find((p) => p.id === patientId);
      setPatientsQueue((prev) =>
        prev.map((p) => {
          if (p.id === patientId) return { ...p, status: 'in_progress' };
          // Solo un paciente en consulta activa a la vez
          if (p.status === 'in_progress') return { ...p, status: 'completed' };
          return p;
        }),
      );
      if (target) {
        soundEffects.playChime();
        showToast(`${target.patientName} llamado(a) a consulta.`);
      }
    },
    [patientsQueue, showToast],
  );

  const completeConsultation = useCallback(
    (patientId: string) => {
      const target = patientsQueue.find((p) => p.id === patientId);
      setPatientsQueue((prev) =>
        prev.map((p) => (p.id === patientId ? { ...p, status: 'completed' } : p)),
      );
      if (target) {
        showToast(`Consulta finalizada para ${target.patientName}.`);
      }
    },
    [patientsQueue, showToast],
  );

  const saveQuickNote = useCallback(
    (updated: DoctorQueuePatient) => {
      setPatientsQueue((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setSelectedPatient(null);
      showToast(`Evolución rápida guardada para ${updated.patientName}.`);
    },
    [showToast],
  );

  const applyVoiceData = useCallback(
    (data: ParsedClinicalVoiceData) => {
      const target = selectedPatient || activePatient;
      if (!target) {
        showToast('Dictado recibido. Abre una ficha o llama a un paciente para registrar notas.');
        return;
      }

      const mergePatient = (p: DoctorQueuePatient): DoctorQueuePatient => ({
        ...p,
        notes: data.notes || data.chiefComplaint || p.notes,
        homeRecommendations: data.homeRecommendations || p.homeRecommendations,
        evaLast: data.painScale !== undefined ? data.painScale : p.evaLast,
        appliedTechniques:
          data.techniques && data.techniques.length > 0
            ? Array.from(new Set([...p.appliedTechniques, ...data.techniques]))
            : p.appliedTechniques,
      });

      if (selectedPatient) {
        setSelectedPatient((prev) => (prev ? mergePatient(prev) : prev));
      }
      setPatientsQueue((prev) =>
        prev.map((p) => (p.id === target.id ? mergePatient(p) : p)),
      );
      showToast(`Dictado por voz aplicado a ${target.patientName}.`);
    },
    [selectedPatient, activePatient, showToast],
  );

  const blockWeeklySlot = useCallback(
    (dayKey: string, timeLabel: string, reason: string) => {
      const period: 'AM' | 'PM' = timeLabel.includes('AM') ? 'AM' : 'PM';
      setWeeklySchedule((prev) =>
        prev.map((day) => {
          if (day.key !== dayKey) return day;
          const existingIdx = day.slots.findIndex((s) => s.time === timeLabel);
          if (existingIdx >= 0) {
            const updatedSlots = [...day.slots];
            updatedSlots[existingIdx] = {
              ...updatedSlots[existingIdx],
              status: 'blocked',
              patient: undefined,
              service: undefined,
              note: reason,
            };
            return { ...day, slots: updatedSlots };
          }
          return {
            ...day,
            slots: [
              ...day.slots,
              {
                id: `blk-${Date.now()}`,
                time: timeLabel,
                period,
                room: 'Box 101',
                status: 'blocked',
                note: reason,
              },
            ],
          };
        }),
      );
      showToast(`Franja ${timeLabel} bloqueada (${reason}).`);
    },
    [showToast],
  );

  const unblockWeeklySlot = useCallback(
    (dayKey: string, slotId: string) => {
      setWeeklySchedule((prev) =>
        prev.map((day) => {
          if (day.key !== dayKey) return day;
          return {
            ...day,
            slots: day.slots.map((s) =>
              s.id === slotId ? { ...s, status: 'available', note: 'Horario libre' } : s,
            ),
          };
        }),
      );
      showToast('Franja horaria desbloqueada y disponible.');
    },
    [showToast],
  );

  const weeklyStats = useMemo(() => {
    const allSlots = weeklySchedule.flatMap((d) => d.slots);
    const occupied = allSlots.filter((s) => s.status === 'occupied').length;
    const available = allSlots.filter((s) => s.status === 'available').length;
    const blocked = allSlots.filter((s) => s.status === 'blocked').length;
    const bookable = occupied + available;
    const occupancyPct = bookable > 0 ? Math.round((occupied / bookable) * 100) : 0;
    return { occupied, available, blocked, occupancyPct };
  }, [weeklySchedule]);

  const currentDaySchedule = useMemo(
    () => weeklySchedule.find((d) => d.key === selectedDayKey) || weeklySchedule[2],
    [weeklySchedule, selectedDayKey],
  );

  return {
    mainView,
    setMainView,
    patientsQueue,
    filteredQueue,
    activePatient,
    nextWaitingPatient,
    counts,
    filter,
    setFilter,
    searchTerm,
    setSearchTerm,
    selectedPatient,
    setSelectedPatient,
    weeklySchedule,
    selectedDayKey,
    setSelectedDayKey,
    currentDaySchedule,
    weeklyStats,
    toastMessage,
    clearToast: () => setToastMessage(null),
    showToast,
    callPatientToConsultation,
    completeConsultation,
    saveQuickNote,
    applyVoiceData,
    blockWeeklySlot,
    unblockWeeklySlot,
  };
}
