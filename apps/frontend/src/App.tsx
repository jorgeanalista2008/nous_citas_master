import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { MaterialIcon } from './components/ui/MaterialIcon';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/login/LoginPage';
import { AppShell } from './components/layout/AppShell';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { SpeedDialFAB } from './components/layout/SpeedDialFAB';
import { SkeletonLoader } from './components/common/SkeletonLoader';
import { useAuth } from './context/AuthContext';
import type { ClinicalPatientData } from './pages/clinical/ClinicalConsultationView';

type AppRole = 'SUPER_ADMIN' | 'ADMIN_CLINIC' | 'PROFESIONAL' | 'RECEPCION' | 'PACIENTE';
type AppView =
  | 'landing'
  | 'booking'
  | 'manage-booking'
  | 'login'
  | 'dashboard'
  | 'superadmin-users'
  | 'superadmin-finance'
  | 'superadmin-audit'
  | 'doctor-schedule'
  | 'reception-booking'
  | 'clinical-consultation'
  | 'cash-register'
  | 'inventory'
  | 'communications'
  | 'telegram-bot'
  | 'clinical-knowledge'
  | 'clinic-settings'
  | 'patient-portal';

// Lazy-loaded heavy pages and dashboards for optimized bundle splitting
import { BookingWizard } from './components/booking/BookingWizard';
const ManageBookingPage = lazy(() => import('./pages/booking/ManageBookingPage').then((m) => ({ default: m.ManageBookingPage })));
const ClinicalConsultationView = lazy(() => import('./pages/clinical/ClinicalConsultationView').then((m) => ({ default: m.ClinicalConsultationView })));
const CashRegisterPage = lazy(() => import('./pages/admin/CashRegisterPage').then((m) => ({ default: m.CashRegisterPage })));
const InventoryPage = lazy(() => import('./pages/admin/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const CommunicationsPage = lazy(() => import('./pages/admin/CommunicationsPage').then((m) => ({ default: m.CommunicationsPage })));
const TelegramBotPage = lazy(() => import('./pages/admin/TelegramBotPage').then((m) => ({ default: m.TelegramBotPage })));
const ClinicalKnowledgeAdminPage = lazy(() => import('./pages/admin/ClinicalKnowledgeAdminPage').then((m) => ({ default: m.ClinicalKnowledgeAdminPage })));
const ClinicSettingsPage = lazy(() => import('./pages/settings/ClinicSettingsPage').then((m) => ({ default: m.ClinicSettingsPage })));
const ReceptionBookingPage = lazy(() => import('./pages/admin/ReceptionBookingPage').then((m) => ({ default: m.ReceptionBookingPage })));
const PatientPortal = lazy(() => import('./pages/patient/PatientPortal').then((m) => ({ default: m.PatientPortal })));
const SuperAdminDashboard = lazy(() => import('./pages/dashboards/SuperAdminDashboard').then((m) => ({ default: m.SuperAdminDashboard })));
const ClinicAdminDashboard = lazy(() => import('./pages/dashboards/ClinicAdminDashboard').then((m) => ({ default: m.ClinicAdminDashboard })));
const DoctorDashboard = lazy(() => import('./pages/dashboards/DoctorDashboard').then((m) => ({ default: m.DoctorDashboard })));
const ReceptionDashboard = lazy(() => import('./pages/dashboards/ReceptionDashboard').then((m) => ({ default: m.ReceptionDashboard })));
const PatientDashboard = lazy(() => import('./pages/dashboards/PatientDashboard').then((m) => ({ default: m.PatientDashboard })));

const ROLE_ALLOWED_VIEWS: Record<AppRole, AppView[]> = {
  SUPER_ADMIN: ['landing', 'booking', 'login', 'dashboard', 'superadmin-users', 'superadmin-finance', 'superadmin-audit'],
  ADMIN_CLINIC: ['landing', 'booking', 'login', 'dashboard', 'reception-booking', 'cash-register', 'inventory', 'communications', 'telegram-bot', 'clinical-knowledge', 'clinic-settings'],
  PROFESIONAL: ['landing', 'booking', 'login', 'dashboard', 'clinical-consultation', 'doctor-schedule'],
  RECEPCION: ['landing', 'booking', 'login', 'dashboard', 'reception-booking', 'cash-register'],
  PACIENTE: ['landing', 'booking', 'login', 'patient-portal', 'dashboard'],
};

export const App: React.FC = () => {
  const { user, activeRole: contextRole, switchRole, logout, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [localRole, setLocalRole] = useState<AppRole>((contextRole as AppRole) || 'ADMIN_CLINIC');
  const activeRole: AppRole = ((contextRole as AppRole) || localRole) as AppRole;

  const setActiveRole = (role: AppRole) => {
    setLocalRole(role);
    switchRole(role);
  };

  const [activeDoctorPatient, setActiveDoctorPatient] = useState<ClinicalPatientData | null>(null);

  const parseViewFromUrl = useCallback((): AppView => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlView = params.get('view');
      const hashView = window.location.hash.replace('#', '');
      const candidate = urlView || hashView;
      const validViews: AppView[] = [
        'landing',
        'booking',
        'manage-booking',
        'login',
        'dashboard',
        'superadmin-users',
        'superadmin-finance',
        'superadmin-audit',
        'doctor-schedule',
        'reception-booking',
        'clinical-consultation',
        'cash-register',
        'inventory',
        'communications',
        'telegram-bot',
        'clinical-knowledge',
        'clinic-settings',
        'patient-portal',
      ];
      if (candidate && validViews.includes(candidate as AppView)) {
        return candidate as AppView;
      }
    }
    return 'landing';
  }, []);

  const [currentView, setCurrentViewState] = useState<AppView>(parseViewFromUrl);

  const setCurrentView = useCallback((view: AppView, replace = false) => {
    setCurrentViewState(view);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (view === 'landing') {
        url.searchParams.delete('view');
      } else {
        url.searchParams.set('view', view);
      }
      if (replace) {
        window.history.replaceState({}, '', url.toString());
      } else {
        window.history.pushState({}, '', url.toString());
      }
      window.dispatchEvent(new Event('app:navigate'));
    }
  }, []);

  // Sincronizar navegación nativa (Botón Atrás / Adelante del navegador)
  useEffect(() => {
    const handlePopState = () => {
      const targetView = parseViewFromUrl();
      setCurrentViewState(targetView);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [parseViewFromUrl]);

  const [supervisedClinic, setSupervisedClinic] = useState<{ id: string; name: string } | null>(null);

  // ProtectedRoute Guard: valida que el usuario autenticado tenga permiso a la vista
  useEffect(() => {
    const publicViews: AppView[] = ['landing', 'booking', 'manage-booking', 'login'];
    if (publicViews.includes(currentView)) return;
    if (isAuthLoading) return;

    if (!isAuthenticated && !user) {
      // Si intenta acceder a vista privada sin estar autenticado, redirigir a login
      setCurrentView('login', true);
      return;
    }

    const baseAllowed = ROLE_ALLOWED_VIEWS[activeRole] || [];
    const allowed =
      activeRole === 'SUPER_ADMIN' && supervisedClinic
        ? Array.from(new Set([...baseAllowed, ...ROLE_ALLOWED_VIEWS.ADMIN_CLINIC]))
        : baseAllowed;

    if (!allowed.includes(currentView)) {
      const fallbackView: AppView = activeRole === 'PACIENTE' ? 'patient-portal' : 'dashboard';
      setCurrentView(fallbackView, true);
    }
  }, [currentView, activeRole, isAuthenticated, isAuthLoading, user, supervisedClinic, setCurrentView]);

  const [bookingPreselect, setBookingPreselect] = useState<{
    specialtyId?: string;
    serviceId?: string;
  }>({});

  const handleStartBooking = (specialtyId?: string, serviceId?: string) => {
    setBookingPreselect({ specialtyId, serviceId });
    setCurrentView('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToLogin = () => {
    setSupervisedClinic(null);
    logout();
    setCurrentView('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToLanding = () => {
    setCurrentView('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = (loginUser: { roles: string[] }) => {
    const primaryRole = (loginUser.roles?.[0] as AppRole) || 'ADMIN_CLINIC';
    setActiveRole(primaryRole);
    setSupervisedClinic(null);
    setCurrentView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resolvedClinicName = user?.clinicName || 'Clínica Sanitas Lima';
  const resolvedAdminName = user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Alessander (Director Médico)';
  const resolvedDoctorName = user ? `Dr(a). ${user.firstName} ${user.lastName || ''}`.trim() : 'Dra. María González';
  const resolvedPatientName = user ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Juan Pérez Quispe';

  const renderDashboardByRole = () => {
    switch (activeRole) {
      case 'SUPER_ADMIN':
        if (supervisedClinic) {
          return (
            <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '1rem 1rem 3rem 1rem' }}>
              {/* Banner de Supervisión de Sede */}
              <div style={{
                marginBottom: '1.5rem',
                padding: '0.85rem 1.25rem',
                background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
                border: '1.5px solid #c4b5fd',
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: '0 4px 12px -2px rgba(124, 58, 237, 0.12)',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#7c3aed', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
                    <MaterialIcon name="security" size={20} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#4c1d95' }}>
                      Modo Supervisión Master: {supervisedClinic.name}
                    </h4>
                    <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#6d28d9' }}>
                      Estás operando con permisos globales sobre la agenda, consultorios y caja de esta sede.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  id="btn-return-superadmin"
                  onClick={() => setSupervisedClinic(null)}
                  style={{
                    padding: '0.55rem 1.15rem',
                    background: '#7c3aed',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(124, 58, 237, 0.3)',
                    transition: 'transform 120ms ease',
                  }}
                >
                  ← Volver a Red Global Super Admin
                </button>
              </div>

              <ClinicAdminDashboard
                onNavigate={(v) => setCurrentView(v as AppView)}
                clinicName={supervisedClinic.name}
                adminName={resolvedAdminName}
              />
            </div>
          );
        }
        return (
          <SuperAdminDashboard
            activeSection={
              currentView === 'superadmin-users'
                ? 'users'
                : currentView === 'superadmin-finance'
                ? 'finance'
                : currentView === 'superadmin-audit'
                ? 'audit'
                : 'overview'
            }
            onSwitchClinic={() => {
              /* Contexto de sede seleccionado en el directorio SuperAdmin */
            }}
            onOpenClinicConsole={(clinic) => {
              setSupervisedClinic(clinic);
              setCurrentView('dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNavigate={(v) => setCurrentView(v as AppView)}
          />
        );
      case 'ADMIN_CLINIC':
        return (
          <ClinicAdminDashboard
            onNavigate={(v) => setCurrentView(v as AppView)}
            clinicName={resolvedClinicName}
            adminName={resolvedAdminName}
          />
        );
      case 'PROFESIONAL':
        return (
          <DoctorDashboard
            doctorName={resolvedDoctorName}
            specialty="Fisioterapia y Rehabilitación"
            onOpenConsultation={(patient) => {
              if (patient) {
                setActiveDoctorPatient(patient);
              }
              setCurrentView('clinical-consultation');
            }}
          />
        );
      case 'RECEPCION':
        return (
          <ReceptionDashboard
            onNavigateToBooking={() => setCurrentView('reception-booking')}
            onNavigateToCash={() => setCurrentView('cash-register')}
          />
        );
      case 'PACIENTE':
        return (
          <PatientDashboard
            patientName={resolvedPatientName}
            onBookAppointment={() => handleStartBooking()}
            onLogout={handleNavigateToLogin}
          />
        );
      default:
        return <ClinicAdminDashboard onNavigate={(v) => setCurrentView(v as AppView)} clinicName={resolvedClinicName} adminName={resolvedAdminName} />;
    }
  };

  const getMobileRole = (): 'public' | 'patient' | 'doctor' | 'receptionist' | 'admin' | 'superadmin' => {
    if (currentView === 'landing' || currentView === 'booking') return 'public';
    if (activeRole === 'PACIENTE') return 'patient';
    if (activeRole === 'PROFESIONAL') return 'doctor';
    if (activeRole === 'RECEPCION') return 'receptionist';
    if (activeRole === 'SUPER_ADMIN') return 'superadmin';
    return 'admin';
  };

  const handleMobileNavigation = (target: string) => {
    const viewMap: Record<string, AppView> = {
      home: 'landing',
      landing: 'landing',
      booking: 'booking',
      login: 'login',
      dashboard: 'dashboard',
      'patient-portal': 'patient-portal',
      prescriptions: 'patient-portal',
      'reception-booking': 'reception-booking',
      reception_booking: 'reception-booking',
      'cash-register': 'cash-register',
      cash_register: 'cash-register',
      inventory: 'inventory',
      communications: 'communications',
      'doctor-schedule': 'doctor-schedule',
      doctor_schedule: 'doctor-schedule',
      'clinical-consultation': 'clinical-consultation',
      clinical_consultation: 'clinical-consultation',
      'telegram-bot': 'telegram-bot',
      telegram_admin: 'telegram-bot',
      'clinic-settings': 'clinic-settings',
      'superadmin-users': 'superadmin-users',
      'superadmin-finance': 'superadmin-finance',
      'superadmin-audit': 'superadmin-audit',
    };

    if (target === 'login') {
      handleNavigateToLogin();
      return;
    }
    if (target === 'booking') {
      handleStartBooking();
      return;
    }
    const resolved = viewMap[target];
    if (resolved) {
      setCurrentView(resolved);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // No montar vistas privadas mientras se recupera o verifica la sesión.
  if (!['landing', 'booking', 'manage-booking', 'login'].includes(currentView) &&
      (isAuthLoading || !isAuthenticated || !user)) {
    return <div role="status" style={{ padding: '2rem' }}>Verificando sesión…</div>;
  }

  // If viewing public landing page or public booking flow, render full screen with mobile nav support
  if (currentView === 'landing') {
    return (
      <>
        <LandingPage
          onStartBooking={handleStartBooking}
          onNavigateLogin={handleNavigateToLogin}
        />
        <MobileBottomNav
          activeView={currentView}
          userRole="public"
          onNavigate={handleMobileNavigation}
          onQuickAction={() => handleStartBooking()}
        />
      </>
    );
  }

  if (currentView === 'booking') {
    return (
      <>
        <Suspense fallback={<div style={{ padding: '2rem' }}><SkeletonLoader count={4} /></div>}>
          <BookingWizard
            onBackToHome={handleBackToLanding}
            onGoToPortal={
              isAuthenticated && activeRole === 'PACIENTE'
                ? () => setCurrentView('dashboard')
                : undefined
            }
            preselectedSpecialtyId={bookingPreselect.specialtyId}
            preselectedServiceId={bookingPreselect.serviceId}
          />
        </Suspense>
        <MobileBottomNav
          activeView={currentView}
          userRole="public"
          onNavigate={handleMobileNavigation}
          onQuickAction={() => handleStartBooking()}
        />
      </>
    );
  }

  if (currentView === 'manage-booking') {
    return (
      <Suspense fallback={<div style={{ padding: '2rem' }}><SkeletonLoader count={4} /></div>}>
        <ManageBookingPage
          onBackToHome={handleBackToLanding}
          onBookNew={() => handleStartBooking()}
        />
      </Suspense>
    );
  }

  if (currentView === 'login') {
    return (
      <>
        <LoginPage onLoginSuccess={handleLoginSuccess} onBackToHome={handleBackToLanding} />
        <MobileBottomNav
          activeView={currentView}
          userRole="public"
          onNavigate={handleMobileNavigation}
          onQuickAction={() => handleStartBooking()}
        />
      </>
    );
  }

  const handleSpeedDialAction = (
    action: 'fast_booking' | 'scan_dni' | 'cash_register' | 'clinical_eva' | 'whatsapp' | 'doctor_schedule' | 'superadmin_audit',
  ) => {
    if (action === 'fast_booking') {
      setCurrentView('reception-booking');
    } else if (action === 'cash_register') {
      setCurrentView('cash-register');
    } else if (action === 'clinical_eva') {
      setCurrentView('clinical-consultation');
    } else if (action === 'doctor_schedule') {
      setCurrentView('doctor-schedule');
    } else if (action === 'superadmin_audit') {
      setCurrentView('superadmin-audit');
    } else if (action === 'whatsapp') {
      setCurrentView('communications');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canAccessInventory =
    activeRole === 'ADMIN_CLINIC' || (activeRole === 'SUPER_ADMIN' && Boolean(supervisedClinic));

  return (
    <>
      <AppShell
        currentView={currentView}
        activeRole={activeRole}
        onNavigate={(view) => {
          setCurrentView(view as AppView);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onRoleChange={(role) => {
          setActiveRole(role);
          setSupervisedClinic(null);
          setCurrentView('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={handleNavigateToLogin}
      >
        <Suspense fallback={<div style={{ padding: '1.5rem' }}><SkeletonLoader count={4} /></div>}>
          {(currentView === 'dashboard' ||
            currentView === 'superadmin-users' ||
            currentView === 'superadmin-finance' ||
            currentView === 'superadmin-audit') &&
            renderDashboardByRole()}

          {currentView === 'doctor-schedule' && (
            <DoctorDashboard
              doctorName={resolvedDoctorName}
              specialty="Fisioterapia y Rehabilitación"
              initialTab="weekly"
              onOpenConsultation={(patient) => {
                if (patient) {
                  setActiveDoctorPatient(patient);
                }
                setCurrentView('clinical-consultation');
              }}
            />
          )}

          {currentView === 'reception-booking' && (
            <ReceptionBookingPage
              onNavigateToCash={() => setCurrentView('cash-register')}
              onBack={() => setCurrentView('dashboard')}
            />
          )}

          {currentView === 'clinical-consultation' && (
            <ClinicalConsultationView
              patientData={activeDoctorPatient}
              onBack={() => setCurrentView('dashboard')}
              onNavigateToBooking={() => setCurrentView('doctor-schedule')}
            />
          )}

          {currentView === 'cash-register' && (
            <CashRegisterPage
              onBack={() => setCurrentView('dashboard')}
              onNavigateToInventory={canAccessInventory ? () => setCurrentView('inventory') : undefined}
              onNavigateToBooking={() => setCurrentView('reception-booking')}
            />
          )}
          {currentView === 'inventory' && (
            <InventoryPage
              onNavigateToCash={() => setCurrentView('cash-register')}
            />
          )}
          {currentView === 'communications' && (
            <CommunicationsPage onBack={() => setCurrentView('dashboard')} />
          )}
          {currentView === 'telegram-bot' && (
            <TelegramBotPage onBack={() => setCurrentView('dashboard')} />
          )}
          {currentView === 'clinical-knowledge' && (
            <ClinicalKnowledgeAdminPage onBack={() => setCurrentView('dashboard')} />
          )}
          {currentView === 'clinic-settings' && <ClinicSettingsPage />}
          {currentView === 'patient-portal' && (
            <PatientPortal
              onLogout={handleNavigateToLogin}
              onBookAppointment={() => handleStartBooking()}
            />
          )}
        </Suspense>
      </AppShell>

      {activeRole !== 'PACIENTE' && (
        <SpeedDialFAB activeRole={activeRole} onAction={handleSpeedDialAction} />
      )}

      <MobileBottomNav
        activeView={currentView}
        userRole={getMobileRole()}
        onNavigate={handleMobileNavigation}
        onQuickAction={() => {
          if (activeRole === 'RECEPCION' || activeRole === 'ADMIN_CLINIC') {
            setCurrentView('reception-booking');
          } else if (activeRole === 'PROFESIONAL') {
            setCurrentView('clinical-consultation');
          } else if (activeRole === 'SUPER_ADMIN') {
            setCurrentView('dashboard');
          } else {
            handleStartBooking();
          }
        }}
      />
    </>
  );
};

export default App;
