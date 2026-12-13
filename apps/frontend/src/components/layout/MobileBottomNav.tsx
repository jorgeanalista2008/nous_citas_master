import React, { useState } from 'react';
import { soundEffects } from '../../utils/soundEffects';
import { MaterialIcon } from '../ui/MaterialIcon';
import { MobileCameraScannerModal } from '../common/MobileCameraScannerModal';
import './MobileBottomNav.css';

export interface MobileBottomNavProps {
  activeView: string;
  onNavigate: (view: string) => void;
  userRole?: 'public' | 'patient' | 'doctor' | 'receptionist' | 'admin' | 'superadmin';
  onQuickAction?: () => void;
  onScanResult?: (data: { dni: string; name: string; service?: string }) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeView,
  onNavigate,
  userRole = 'patient',
  onQuickAction,
  onScanResult,
}) => {
  const [scannerOpen, setScannerOpen] = useState(false);

  const handleTabClick = (view: string) => {
    soundEffects.playPop();
    onNavigate(view);
  };

  const handleCenterAction = () => {
    soundEffects.playPop();
    if (userRole === 'receptionist') {
      setScannerOpen(true);
    } else if (onQuickAction) {
      onQuickAction();
    } else {
      onNavigate('booking');
    }
  };

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Navegación Móvil Principal">
        {/* Público (sin sesión) Navigation */}
        {userRole === 'public' && (
          <div className="mobile-nav-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'landing' ? 'active' : ''}`}
              onClick={() => handleTabClick('landing')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="home" size={20} /></span>
              <span className="mobile-nav-label">Inicio</span>
            </button>

            <div className="mobile-nav-center-wrap">
              <button
                type="button"
                className="mobile-nav-center-btn"
                onClick={handleCenterAction}
                aria-label="Agendar nueva cita médica"
                title="Agendar nueva cita médica"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="add" size={24} />
              </button>
              <span className="mobile-nav-center-label">Agendar</span>
            </div>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'login' ? 'active' : ''}`}
              onClick={() => handleTabClick('login')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="login" size={20} /></span>
              <span className="mobile-nav-label">Acceder</span>
            </button>
          </div>
        )}

        {/* Paciente (autenticado) Navigation */}
        {userRole === 'patient' && (
          <div className="mobile-nav-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleTabClick('dashboard')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="favorite" size={20} /></span>
              <span className="mobile-nav-label">Mi Portal</span>
            </button>

            <div className="mobile-nav-center-wrap">
              <button
                type="button"
                className="mobile-nav-center-btn"
                onClick={handleCenterAction}
                aria-label="Agendar nueva cita médica"
                title="Agendar nueva cita médica"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="add" size={24} />
              </button>
              <span className="mobile-nav-center-label">Agendar</span>
            </div>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'patient-portal' ? 'active' : ''}`}
              onClick={() => handleTabClick('patient-portal')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="medication" size={20} /></span>
              <span className="mobile-nav-label">Recetas</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'landing' ? 'active' : ''}`}
              onClick={() => handleTabClick('landing')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="home" size={20} /></span>
              <span className="mobile-nav-label">Web</span>
            </button>
          </div>
        )}

        {/* Recepcionista Navigation (estricto RBAC: sin Inventario) */}
        {userRole === 'receptionist' && (
          <div className="mobile-nav-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleTabClick('dashboard')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="hourglass_empty" size={20} /></span>
              <span className="mobile-nav-label">Admisión</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'reception-booking' ? 'active' : ''}`}
              onClick={() => handleTabClick('reception-booking')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="bolt" size={20} /></span>
              <span className="mobile-nav-label">Citas</span>
            </button>

            <div className="mobile-nav-center-wrap">
              <button
                type="button"
                className="mobile-nav-center-btn scanner-highlight"
                onClick={() => setScannerOpen(true)}
                aria-label="Escanear DNI o QR de paciente"
                title="Escanear DNI o QR de paciente"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="photo_camera" size={24} />
              </button>
              <span className="mobile-nav-center-label">Escanear</span>
            </div>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'cash-register' ? 'active' : ''}`}
              onClick={() => handleTabClick('cash-register')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="payments" size={20} /></span>
              <span className="mobile-nav-label">Caja</span>
            </button>
          </div>
        )}

        {/* Médico / Doctor Navigation */}
        {userRole === 'doctor' && (
          <div className="mobile-nav-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleTabClick('dashboard')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="assignment" size={20} /></span>
              <span className="mobile-nav-label">Mi Cola</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'clinical-consultation' ? 'active' : ''}`}
              onClick={() => handleTabClick('clinical-consultation')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="medical_services" size={20} /></span>
              <span className="mobile-nav-label">Ficha EVA</span>
            </button>

            <div className="mobile-nav-center-wrap">
              <button
                type="button"
                className="mobile-nav-center-btn voice-highlight"
                onClick={() => handleTabClick('clinical-consultation')}
                aria-label="Dictado Clínico IA con la voz"
                title="Dictado Clínico IA con la voz"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="mic" size={24} />
              </button>
              <span className="mobile-nav-center-label">Dictar</span>
            </div>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'doctor-schedule' ? 'active' : ''}`}
              onClick={() => handleTabClick('doctor-schedule')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="calendar_today" size={20} /></span>
              <span className="mobile-nav-label">Mi Agenda</span>
            </button>
          </div>
        )}

        {/* Administrador de Clínica Navigation */}
        {userRole === 'admin' && (
          <div className="mobile-nav-grid">
            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleTabClick('dashboard')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="domain" size={20} /></span>
              <span className="mobile-nav-label">Clínica</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'cash-register' ? 'active' : ''}`}
              onClick={() => handleTabClick('cash-register')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="payments" size={20} /></span>
              <span className="mobile-nav-label">Caja</span>
            </button>

            <div className="mobile-nav-center-wrap">
              <button
                type="button"
                className="mobile-nav-center-btn"
                onClick={handleCenterAction}
                aria-label="Agenda y Citas del Día"
                title="Agenda y Citas del Día"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="add" size={24} />
              </button>
              <span className="mobile-nav-center-label">Agenda</span>
            </div>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'inventory' ? 'active' : ''}`}
              onClick={() => handleTabClick('inventory')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="inventory_2" size={20} /></span>
              <span className="mobile-nav-label">Insumos</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'communications' ? 'active' : ''}`}
              onClick={() => handleTabClick('communications')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="mail" size={20} /></span>
              <span className="mobile-nav-label">Emails</span>
            </button>
          </div>
        )}

        {/* Super Admin Navigation (estricto RBAC) */}
        {userRole === 'superadmin' && (
          <div className="mobile-nav-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleTabClick('dashboard')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="public" size={20} /></span>
              <span className="mobile-nav-label">Sedes</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'superadmin-users' ? 'active' : ''}`}
              onClick={() => handleTabClick('superadmin-users')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="manage_accounts" size={20} /></span>
              <span className="mobile-nav-label">Admins</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'superadmin-finance' ? 'active' : ''}`}
              onClick={() => handleTabClick('superadmin-finance')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="payments" size={20} /></span>
              <span className="mobile-nav-label">Finanzas</span>
            </button>

            <button
              type="button"
              className={`mobile-nav-item ${activeView === 'superadmin-audit' ? 'active' : ''}`}
              onClick={() => handleTabClick('superadmin-audit')}
            >
              <span className="mobile-nav-icon"><MaterialIcon name="verified_user" size={20} /></span>
              <span className="mobile-nav-label">Auditoría</span>
            </button>
          </div>
        )}
      </nav>

      {/* Camera Scanner Modal Triggered from Bottom Nav */}
      <MobileCameraScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={(data) => {
          onScanResult?.(data);
        }}
      />
    </>
  );
};
