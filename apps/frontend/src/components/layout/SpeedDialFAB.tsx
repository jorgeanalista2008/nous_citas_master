import React, { useState } from 'react';
import { soundEffects } from '../../utils/soundEffects';
import { MaterialIcon } from '../ui/MaterialIcon';
import { MobileCameraScannerModal } from '../common/MobileCameraScannerModal';
import './SpeedDialFAB.css';

interface SpeedDialFABProps {
  activeRole?: 'SUPER_ADMIN' | 'ADMIN_CLINIC' | 'PROFESIONAL' | 'RECEPCION' | 'PACIENTE' | string;
  onAction: (actionType: 'fast_booking' | 'scan_dni' | 'cash_register' | 'clinical_eva' | 'whatsapp' | 'doctor_schedule' | 'superadmin_audit') => void;
}

export const SpeedDialFAB: React.FC<SpeedDialFABProps> = ({ activeRole = 'ADMIN_CLINIC', onAction }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const toggleOpen = () => {
    soundEffects.playPop();
    setIsOpen((prev) => !prev);
  };

  const handleActionClick = (actionType: 'fast_booking' | 'scan_dni' | 'cash_register' | 'clinical_eva' | 'whatsapp' | 'doctor_schedule' | 'superadmin_audit') => {
    soundEffects.playPop();
    setIsOpen(false);
    if (actionType === 'scan_dni') {
      setScannerOpen(true);
    } else {
      onAction(actionType);
    }
  };

  const canFastBooking = activeRole === 'RECEPCION' || activeRole === 'ADMIN_CLINIC';
  const canScanDni = activeRole === 'RECEPCION' || activeRole === 'ADMIN_CLINIC';
  const canCash = activeRole === 'RECEPCION' || activeRole === 'ADMIN_CLINIC';
  const canClinicalEva = activeRole === 'PROFESIONAL';
  const canDoctorSchedule = activeRole === 'PROFESIONAL';
  const canSuperAudit = activeRole === 'SUPER_ADMIN';

  return (
    <>
      {/* Backdrop overlay when open */}
      {isOpen && (
        <div
          className="speed-dial-backdrop"
          onClick={() => {
            soundEffects.playPop();
            setIsOpen(false);
          }}
        />
      )}

      <div className="speed-dial-container">
        {/* Expanded Action Items (strictly filtered by activeRole) */}
        <div className={`speed-dial-menu ${isOpen ? 'speed-dial-menu-open' : ''}`}>
          {canFastBooking && (
            <div className="speed-dial-item-wrap" style={{ transitionDelay: isOpen ? '0.12s' : '0s' }}>
              <span className="speed-dial-label">Cita Express</span>
              <button
                type="button"
                className="speed-dial-btn speed-dial-btn-sky"
                onClick={() => handleActionClick('fast_booking')}
                aria-label="Cita Express"
                title="Agendar Cita Rápida en Mostrador"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="bolt" size={20} />
              </button>
            </div>
          )}

          {canScanDni && (
            <div className="speed-dial-item-wrap" style={{ transitionDelay: isOpen ? '0.08s' : '0s' }}>
              <span className="speed-dial-label">Escáner DNI / QR</span>
              <button
                type="button"
                className="speed-dial-btn speed-dial-btn-emerald"
                onClick={() => handleActionClick('scan_dni')}
                aria-label="Escáner DNI / QR"
                title="Escanear DNI o QR de Paciente"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="photo_camera" size={20} />
              </button>
            </div>
          )}

          {canCash && (
            <div className="speed-dial-item-wrap" style={{ transitionDelay: isOpen ? '0.04s' : '0s' }}>
              <span className="speed-dial-label">Abrir Caja Chica</span>
              <button
                type="button"
                className="speed-dial-btn speed-dial-btn-amber"
                onClick={() => handleActionClick('cash_register')}
                aria-label="Abrir Caja Chica"
                title="Aperturar o Consultar Caja Chica"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="payments" size={20} />
              </button>
            </div>
          )}

          {canClinicalEva && (
            <div className="speed-dial-item-wrap" style={{ transitionDelay: isOpen ? '0.04s' : '0s' }}>
              <span className="speed-dial-label">Ficha Dolor EVA</span>
              <button
                type="button"
                className="speed-dial-btn speed-dial-btn-purple"
                onClick={() => handleActionClick('clinical_eva')}
                aria-label="Ficha Dolor EVA"
                title="Abrir Mapeo de Dolor EVA"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="medical_services" size={20} />
              </button>
            </div>
          )}

          {canDoctorSchedule && (
            <div className="speed-dial-item-wrap" style={{ transitionDelay: '0s' }}>
              <span className="speed-dial-label">Mi Agenda Semanal</span>
              <button
                type="button"
                className="speed-dial-btn speed-dial-btn-sky"
                onClick={() => handleActionClick('doctor_schedule')}
                aria-label="Mi Agenda Semanal"
                title="Ver mi agenda semanal"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="calendar_month" size={20} />
              </button>
            </div>
          )}

          {canSuperAudit && (
            <div className="speed-dial-item-wrap" style={{ transitionDelay: '0s' }}>
              <span className="speed-dial-label">Auditoría & Salud</span>
              <button
                type="button"
                className="speed-dial-btn speed-dial-btn-purple"
                onClick={() => handleActionClick('superadmin_audit')}
                aria-label="Auditoría & Salud"
                title="Ir a Auditoría y Salud del Clúster"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialIcon name="verified_user" size={20} />
              </button>
            </div>
          )}
        </div>

        {/* Master FAB Trigger Button */}
        <button
          type="button"
          className={`speed-dial-master-btn ${isOpen ? 'speed-dial-master-open' : ''}`}
          onClick={toggleOpen}
          aria-label="Abrir menú de accesos rápidos"
          title="Accesos Rápidos Clínicos"
        >
          <span className="speed-dial-icon-normal" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialIcon name="bolt" size={24} />
          </span>
          <span className="speed-dial-icon-close" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialIcon name="close" size={24} />
          </span>
        </button>
      </div>

      {/* Optical Scanner Modal */}
      <MobileCameraScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanSuccess={() => {
          onAction('fast_booking');
        }}
      />
    </>
  );
};
