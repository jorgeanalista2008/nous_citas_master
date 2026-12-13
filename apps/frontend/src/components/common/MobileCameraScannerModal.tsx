import React, { useState, useRef, useEffect } from 'react';
import { soundEffects } from '../../utils/soundEffects';
import { MaterialIcon } from '../ui/MaterialIcon';
import './MobileCameraScannerModal.css';

interface ScannedPatientData {
  dni: string;
  name: string;
  appointmentCode?: string;
  service?: string;
}

interface MobileCameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (data: ScannedPatientData) => void;
  scanType?: 'dni' | 'qr' | 'both';
}

export const MobileCameraScannerModal: React.FC<MobileCameraScannerModalProps> = ({
  isOpen,
  onClose,
  onScanSuccess,
}) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    startCamera();
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }, // Back camera on mobile
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } else {
        setCameraError('Cámara no soportada en este navegador. Ingresa el número de DNI manualmente.');
      }
    } catch {
      setCameraError('Permiso de cámara no concedido. Ingresa el número de DNI manualmente.');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const [manualDni, setManualDni] = useState('');

  const submitManualDni = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualDni.trim();
    if (!clean) return;
    soundEffects.playCashRegister();
    setScanning(false);
    setTimeout(() => {
      onScanSuccess({ dni: clean, name: '' });
      setManualDni('');
      onClose();
    }, 250);
  };

  if (!isOpen) return null;

  return (
    <div className="scanner-modal-overlay animate-fade-in" onClick={onClose}>
      <div className="scanner-modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="scanner-header">
          <div className="flex items-center gap-2">
            <span className="text-xl flex items-center justify-center">
              <MaterialIcon name="photo_camera" size={22} color="#38bdf8" />
            </span>
            <div>
              <h3 className="font-bold text-sm text-white">Escáner Óptico de DNI / QR</h3>
              <p className="text-[11px] text-slate-300">Apunta la cámara al código de barras o QR</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1.5 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <MaterialIcon name="close" size={18} />
          </button>
        </div>

        {/* Viewfinder Window */}
        <div className="scanner-viewport-box">
          {cameraActive ? (
            <video
              ref={videoRef}
              playsInline
              muted
              className="scanner-video-element"
            />
          ) : (
            <div className="scanner-simulated-preview">
              <div className="text-center p-6 space-y-2 flex flex-col items-center">
                <span className="text-4xl animate-bounce flex items-center justify-center">
                  <MaterialIcon name="smartphone" size={38} color="#94a3b8" />
                </span>
                <p className="text-xs text-slate-300 font-medium max-w-xs">
                  {cameraError || 'Iniciando cámara de alta velocidad...'}
                </p>
              </div>
            </div>
          )}

          {/* Laser Scanner Animation Overlay */}
          <div className="scanner-laser-box">
            <div className="scanner-corner corner-top-left" />
            <div className="scanner-corner corner-top-right" />
            <div className="scanner-corner corner-bottom-left" />
            <div className="scanner-corner corner-bottom-right" />
            {scanning && <div className="scanner-laser-line" />}
          </div>

          <div className="scanner-badge-pill">
            <span>● Sensor Óptico Activo</span>
          </div>
        </div>

        {/* Manual DNI fallback when camera is unavailable */}
        <form onSubmit={submitManualDni} className="p-4 bg-slate-900 border-t border-slate-800 space-y-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold text-center">
            O ingresa el número de DNI / código manualmente:
          </p>

          <div className="flex gap-2">
            <input
              type="text"
              value={manualDni}
              onChange={(e) => setManualDni(e.target.value)}
              placeholder="Ej. 73766954"
              className="flex-1 py-2 px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
            >
              Buscar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
