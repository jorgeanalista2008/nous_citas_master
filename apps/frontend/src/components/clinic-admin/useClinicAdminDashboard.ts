import { useState, useMemo, useCallback, useEffect } from 'react';
import { getAuthHeaders } from '../../services/api/http';
import {
  ClinicAppointmentItem,
  ClinicScheduleFilter,
  DirectorViewMode,
  OperationalAlert,
  ProfessionalStatusItem,
} from './types';

const INITIAL_FALLBACK_TEAM: ProfessionalStatusItem[] = [];

const INITIAL_FALLBACK_APPOINTMENTS: ClinicAppointmentItem[] = [];

export function formatPen(amount: number): string {
  return `S/ ${amount.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function useClinicAdminDashboard() {
  const [viewMode, setViewMode] = useState<DirectorViewMode>('overview');
  const [team, setTeam] = useState<ProfessionalStatusItem[]>(INITIAL_FALLBACK_TEAM);
  const [appointments, setAppointments] = useState<ClinicAppointmentItem[]>(INITIAL_FALLBACK_APPOINTMENTS);
  const [criticalStockCount, setCriticalStockCount] = useState<number | null>(null);
  const [appointmentsAvailable, setAppointmentsAvailable] = useState(false);
  const [todayRevenue, setTodayRevenue] = useState<number>(0);
  const [cashState, setCashState] = useState<'loading' | 'unavailable' | 'none' | 'open' | 'closed'>('loading');
  const [cashMovementCount, setCashMovementCount] = useState<number | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClinicScheduleFilter>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    const today = new Date().toISOString().split('T')[0];
    try {
      const [profRes, aptRes, alertRes, cashRes] = await Promise.all([
        fetch('/api/professionals', { headers: getAuthHeaders() }),
        fetch(`/api/appointments?date=${today}`, { headers: getAuthHeaders() }),
        fetch('/api/inventory/alerts', { headers: getAuthHeaders() }),
        fetch('/api/cash/today', { headers: getAuthHeaders() }),
      ]);

      if (profRes.ok) {
        const profData = await profRes.json();
        if (Array.isArray(profData) && profData.length > 0) {
          const mappedTeam: ProfessionalStatusItem[] = profData.map((p) => {
            const initials = `${p.firstName?.[0] || 'D'}${p.lastName?.[0] || 'R'}`.toUpperCase();
            return {
              id: p.id,
              name: `Dr(a). ${p.firstName} ${p.lastName}`,
              initials,
              specialty: p.specialtyName || 'Medicina General',
              room: p.roomNumber ? `Cons. ${p.roomNumber}` : 'Cons. 101',
              liveStatus: p.isAvailable ? 'available' : 'in_consultation',
              bookedSlots: 0,
              totalSlots: 0,
              revenueToday: 0,
            };
          });
          setTeam(mappedTeam);
        } else {
          setTeam(INITIAL_FALLBACK_TEAM);
        }
      } else {
        setTeam(INITIAL_FALLBACK_TEAM);
      }

      if (aptRes.ok) {
        const aptData = await aptRes.json();
        setAppointmentsAvailable(Array.isArray(aptData));
        if (Array.isArray(aptData) && aptData.length > 0) {
          const mappedApts: ClinicAppointmentItem[] = aptData.map((a) => {
            const price = a.quotedServicePrice == null ? null : Number(a.quotedServicePrice);
            return {
              id: a.id,
              time: a.startTime ? a.startTime.slice(0, 5) : '09:00',
              patient: a.patientName || `${a.patientFirstName || ''} ${a.patientLastName || ''}`.trim() || 'Paciente',
              dni: a.patientDni || a.patientNationalId || '',
              doctor: a.professionalName || 'Dr. Médico',
              specialty: a.specialtyName || 'Fisioterapia y Rehabilitación',
              service: a.serviceName || 'Consulta Médica',
              room: a.roomNumber ? `Cons. ${a.roomNumber}` : 'Cons. 101',
              status: (a.status === 'in_progress'
                ? 'in_consultation'
                : a.status === 'completed'
                  ? 'attended'
                  : a.status === 'pending'
                    ? 'waiting'
                    : 'confirmed') as ClinicAppointmentItem['status'],
              priceAmount: price ?? 0,
              priceLabel: price == null || !a.quotedServiceCurrency ? 'Importe no disponible' : `${a.quotedServiceCurrency} ${price.toFixed(2)}`,
              paid: Boolean(a.paymentStatus === 'paid' || a.isPaid),
            };
          });
          setAppointments(mappedApts);
        } else {
          setAppointments(INITIAL_FALLBACK_APPOINTMENTS);
        }
      } else {
        setAppointmentsAvailable(false);
        setAppointments(INITIAL_FALLBACK_APPOINTMENTS);
      }

      if (alertRes.ok) {
        const alertData = await alertRes.json();
        if (Array.isArray(alertData)) {
          setCriticalStockCount(alertData.length);
        }
      } else setCriticalStockCount(null);

      if (cashRes.ok) {
        const cashText = await cashRes.text();
        let cashData: { register?: { status?: string }; movements?: unknown[]; totalIncome?: number } | null | undefined;
        try { cashData = cashText.trim() ? JSON.parse(cashText) : null; } catch { cashData = undefined; }
        if ((cashData?.register?.status === 'open' || cashData?.register?.status === 'closed') && Array.isArray(cashData.movements)) {
          setCashState(cashData.register.status === 'open' ? 'open' : 'closed');
          setCashMovementCount(cashData.movements.length);
          if (cashData.totalIncome != null) setTodayRevenue(Number(cashData.totalIncome));
        } else if (cashData === null) {
          setCashState('none'); setCashMovementCount(null);
        } else {
          setCashState('unavailable'); setCashMovementCount(null);
        }
      } else { setCashState('unavailable'); setCashMovementCount(null); }
    } catch {
      setAppointmentsAvailable(false);
      setCashState('unavailable'); setCashMovementCount(null);
      setCriticalStockCount(null);
      setTeam(INITIAL_FALLBACK_TEAM);
      setAppointments(INITIAL_FALLBACK_APPOINTMENTS);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const metrics = useMemo(() => {
    const totalBooked = appointments.length;
    const totalCapacity = team.reduce((acc, p) => acc + p.totalSlots, 0);
    const occupancyRate = totalCapacity > 0 ? Math.round((totalBooked / totalCapacity) * 1000) / 10 : 0;
    const unpaidCount = appointments.filter((a) => !a.paid).length;
    const activeRooms = team.length;

    return {
      totalRevenueToday: todayRevenue,
      cashState,
      cashMovementCount,
      occupancyRate,
      totalBooked,
      appointmentsAvailable,
      totalCapacity,
      activeRooms,
      unpaidCount,
      criticalStockAlerts: criticalStockCount,
    };
  }, [team, appointments, todayRevenue, criticalStockCount, appointmentsAvailable, cashState, cashMovementCount]);

  const alerts: OperationalAlert[] = useMemo(() => {
    const list: OperationalAlert[] = [];

    if (criticalStockCount != null && criticalStockCount > 0) {
      list.push({
        id: 'alert-stock',
        severity: 'high',
        title: `${criticalStockCount} insumo(s) con stock crítico`,
        detail: 'Insumos por debajo del mínimo en el Kardex. Revisar reposición.',
        actionLabel: 'Ver Kardex',
        targetView: 'inventory',
      });
    }

    return list;
  }, [criticalStockCount]);

  const filteredAppointments = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return appointments.filter((apt) => {
      const matchesSearch =
        !q ||
        apt.patient.toLowerCase().includes(q) ||
        apt.doctor.toLowerCase().includes(q) ||
        apt.service.toLowerCase().includes(q) ||
        apt.dni.includes(q);
      const matchesStatus = statusFilter === 'all' || apt.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [appointments, searchFilter, statusFilter]);

  const reassignRoom = useCallback(
    (appointmentId: string, newRoom: string) => {
      const target = appointments.find((a) => a.id === appointmentId);
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? { ...a, room: newRoom } : a)),
      );
      if (target) {
        showToast(`${target.patient} reasignado(a) a ${newRoom}.`);
      }
    },
    [appointments, showToast],
  );

  return {
    viewMode,
    setViewMode,
    team,
    appointments,
    filteredAppointments,
    metrics,
    alerts,
    searchFilter,
    setSearchFilter,
    statusFilter,
    setStatusFilter,
    toastMessage,
    clearToast: () => setToastMessage(null),
    reassignRoom,
    isLoading,
    refreshDashboard: loadDashboardData,
  };
}
