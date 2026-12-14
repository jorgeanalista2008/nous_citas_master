import React, { useState, useEffect, useMemo } from 'react';
import { MaterialIcon } from '../ui/MaterialIcon';
import { Specialty, MedicalService, Professional } from '@citassistema/shared-types';
import { fetchSpecialties, fetchServices, fetchProfessionals, createAppointment } from '../../services/api';
import {
  ANY_AVAILABLE_PROFESSIONAL_ID,
  AppointmentCheckoutStep,
  AppointmentHeader,
  AppointmentNavigation,
  AppointmentPatientStep,
  AppointmentReceiptModal,
  AppointmentReviewStep,
  AppointmentScheduleStep,
  AppointmentSelectionStep,
  AppointmentStepper,
  CardPaymentFormValues,
  OnlinePaymentMethodId,
  PlinPaymentFormValues,
  TransferPaymentFormValues,
  YapePaymentFormValues,
  buildBookingValidation,
  buildSelectedSpecialtySummary,
  buildServiceCards,
  describePatientValidation,
  findProfessionalCard,
  formatLongDate,
  PatientFieldId,
  PatientFormValues,
  ReviewPatientInput,
  validatePatientForm,
} from './index';
import { StickyBookingSidebar } from './StickyBookingSidebar';
import { useClinicBranding } from '../../context/ClinicBrandingContext';
import { useAuth } from '../../context/AuthContext';
import type { PatientLookupMatch } from '../../services/api';
import {
  APPOINTMENT_TOTAL_STEPS,
  APPOINTMENT_WIZARD_STEPS,
  resolveBackLabel,
  resolveNextLabel,
  resolveProgressPercent,
  resolveStepperIndex,
} from './appointmentFlow';
import './BookingWizard.css';

interface BookingWizardProps {
  onBackToHome: () => void;
  onGoToPortal?: () => void;
  preselectedSpecialtyId?: string;
  preselectedServiceId?: string;
}

export const BookingWizard: React.FC<BookingWizardProps> = ({
  onBackToHome,
  onGoToPortal,
  preselectedSpecialtyId,
  preselectedServiceId,
}) => {
  const { branding, tenantSlug, isLoading: brandingLoading } = useClinicBranding();
  const { user, isAuthenticated, activeRole, isLoading: authLoading } = useAuth();
  const bookingClinicId = tenantSlug ? branding?.id : isAuthenticated && activeRole === 'PACIENTE' ? user?.clinicId : undefined;
  const [step, setStep] = useState<number>(1);

  // Live Database State
  const [specialtiesList, setSpecialtiesList] = useState<Specialty[]>([]);
  const [servicesList, setServicesList] = useState<MedicalService[]>([]);
  const [professionalsList, setProfessionalsList] = useState<Professional[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Booking State (Step 1)
  const [selectedSpecialty, setSelectedSpecialty] = useState<Specialty | null>(null);

  const [selectedService, setSelectedService] = useState<MedicalService | null>(null);

  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string | null>(
    ANY_AVAILABLE_PROFESSIONAL_ID,
  );

  // Date & Time (Step 2)
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');

  // Patient Info (Step 3)
  const [patientDocType, setPatientDocType] = useState<string>('DNI');
  const [patientDocNumber, setPatientDocNumber] = useState<string>('');
  const [patientFirstName, setPatientFirstName] = useState<string>('');
  const [patientLastName, setPatientLastName] = useState<string>('');
  const [patientPhone, setPatientPhone] = useState<string>('');
  const [patientEmail, setPatientEmail] = useState<string>('');
  const [patientNotes, setPatientNotes] = useState<string>('');

  // Policies & Consent (Step 4)
  const [acceptCancellationPolicy, setAcceptCancellationPolicy] = useState<boolean>(false);
  const [acceptDataProtection, setAcceptDataProtection] = useState<boolean>(false);
  const [consentSubmitAttempted, setConsentSubmitAttempted] = useState<boolean>(false);

  // Payment Selection (Step 5)
  const [paymentMethod, setPaymentMethod] = useState<'CLINICA' | 'TARJETA'>('CLINICA');
  const [onlineSubMethod, setOnlineSubMethod] = useState<OnlinePaymentMethodId>('CARD');
  const [cardValues, setCardValues] = useState<CardPaymentFormValues>({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardHolder: '',
    saveCard: false,
  });
  const [yapeValues, setYapeValues] = useState<YapePaymentFormValues>({
    phoneNumber: '',
    approvalCode: '',
  });
  const [plinValues, setPlinValues] = useState<PlinPaymentFormValues>({
    phoneNumber: '',
    otpCode: '',
  });
  const [transferValues, setTransferValues] = useState<TransferPaymentFormValues>({
    bankName: 'BCP',
    operationNumber: '',
  });

  // Confirmation Details (Step 6)
  const [bookingCode, setBookingCode] = useState<string>('');
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [returnToReview, setReturnToReview] = useState<boolean>(false);

  // Fetch from backend
  useEffect(() => {
    if (authLoading || (tenantSlug && (brandingLoading || !branding?.id))) return;
    let isMounted = true;
    async function loadData() {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const [specs, servs, profs] = await Promise.all([
          fetchSpecialties(bookingClinicId),
          fetchServices(undefined, bookingClinicId),
          fetchProfessionals(bookingClinicId),
        ]);
        if (!isMounted) return;
        if (specs?.length) {
          setSpecialtiesList(specs);
          setSelectedSpecialty((prev) => {
            if (prev) {
              return (
                specs.find((s) => s.id === prev.id) ||
                specs.find((s) => s.name.toLowerCase() === prev.name.toLowerCase()) ||
                prev
              );
            }
            if (!preselectedSpecialtyId) return null;
            return (
              specs.find((s) => s.id === preselectedSpecialtyId) ||
              (preselectedSpecialtyId.includes('fisioterapia')
                ? specs.find((s) => s.name.toLowerCase().includes('fisioterapia')) ?? null
                : preselectedSpecialtyId.includes('rehabilitacion') ||
                    preselectedSpecialtyId.includes('traumatologia')
                  ? specs.find((s) => s.name.toLowerCase().includes('traumatolog')) ?? null
                  : null)
            );
          });
        }
        if (servs?.length) {
          setServicesList(servs);
          setSelectedService((prev) => {
            if (prev) {
              return (
                servs.find((s) => s.id === prev.id) ||
                servs.find((s) => s.name.toLowerCase() === prev.name.toLowerCase()) ||
                prev
              );
            }
            if (!preselectedServiceId) return null;
            return servs.find((s) => s.id === preselectedServiceId) ?? null;
          });
        }
        if (profs?.length) setProfessionalsList(profs);
      } catch (err) {
        console.warn('No se pudo cargar el catálogo desde la API:', err);
        if (isMounted) setCatalogError('No se pudo cargar el catálogo. Actualiza la página para volver a intentarlo.');
      } finally {
        if (isMounted) setCatalogLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [preselectedSpecialtyId, preselectedServiceId, tenantSlug, brandingLoading, branding?.id, bookingClinicId, authLoading]);

  // Selection is stored as an id (ANY_AVAILABLE_PROFESSIONAL_ID = auto-assign).
  const manualProfessionalId =
    selectedProfessionalId && selectedProfessionalId !== ANY_AVAILABLE_PROFESSIONAL_ID
      ? selectedProfessionalId
      : null;

  const selectedProfessionalRecord = manualProfessionalId
    ? professionalsList.find((prof) => prof.id === manualProfessionalId) ?? null
    : null;

  const scheduleSpecialty = useMemo(
    () => (selectedSpecialty ? buildSelectedSpecialtySummary(selectedSpecialty) : null),
    [selectedSpecialty],
  );
  const scheduleService = useMemo(
    () => (selectedService ? (buildServiceCards([selectedService])[0] ?? null) : null),
    [selectedService],
  );
  const scheduleProfessional = useMemo(
    () => findProfessionalCard(professionalsList, selectedProfessionalId, selectedSpecialty?.name),
    [professionalsList, selectedProfessionalId, selectedSpecialty],
  );

  const autoAssignProfessional = selectedProfessionalId === ANY_AVAILABLE_PROFESSIONAL_ID;
  const reviewPatient = useMemo<ReviewPatientInput>(
    () => ({
      docType: patientDocType,
      docNumber: patientDocNumber,
      firstName: patientFirstName,
      lastName: patientLastName,
      phone: patientPhone,
      email: patientEmail,
      notes: patientNotes,
    }),
    [
      patientDocType,
      patientDocNumber,
      patientFirstName,
      patientLastName,
      patientPhone,
      patientEmail,
      patientNotes,
    ],
  );

  const patientValues = useMemo<PatientFormValues>(
    () => ({
      documentType: patientDocType as PatientFormValues['documentType'],
      documentNumber: patientDocNumber,
      firstName: patientFirstName,
      lastName: patientLastName,
      phone: patientPhone,
      email: patientEmail,
      consultationReason: patientNotes,
    }),
    [
      patientDocType,
      patientDocNumber,
      patientFirstName,
      patientLastName,
      patientPhone,
      patientEmail,
      patientNotes,
    ],
  );

  const patientValidation = useMemo(
    () => validatePatientForm(patientValues),
    [patientValues],
  );

  const reviewValidation = useMemo(
    () =>
      buildBookingValidation({
        specialty: scheduleSpecialty,
        service: scheduleService,
        professional: scheduleProfessional,
        autoAssignProfessional,
        date: selectedDate,
        time: selectedTime,
        patient: reviewPatient,
      }),
    [
      scheduleSpecialty,
      scheduleService,
      scheduleProfessional,
      autoAssignProfessional,
      selectedDate,
      selectedTime,
      reviewPatient,
    ],
  );

  const handleNext = async () => {
    setFormError(null);

    // Paso 1: Especialidad y Servicio
    if (step === 1) {
      if (!selectedSpecialty) {
        setFormError('Por favor selecciona una especialidad para continuar.');
        return;
      }
      if (!selectedService) {
        setFormError('Por favor selecciona un servicio o terapia para continuar.');
        return;
      }
    }

    // Paso 2: Fecha y Horario
    if (step === 2) {
      if (!selectedDate || !selectedTime) {
        setFormError('Por favor selecciona la fecha y el turno horario deseado.');
        return;
      }
    }

    // Paso 3: Datos del paciente
    if (step === 3) {
      if (!patientValidation.isValid) {
        const missing = describePatientValidation(patientValidation);
        setFormError(
          missing.length > 0
            ? `Revisa los campos obligatorios: ${missing.join(', ')}.`
            : 'Revisa los datos obligatorios antes de continuar.',
        );
        return;
      }
    }

    // Paso 4: Revisión y Consentimientos
    if (step === 4) {
      if (!reviewValidation.isReady) {
        const missing = reviewValidation.items
          .filter((item) => !item.isComplete)
          .map((item) => item.label)
          .join(', ');
        setFormError(`Falta completar: ${missing}.`);
        return;
      }
      if (!acceptCancellationPolicy || !acceptDataProtection) {
        setConsentSubmitAttempted(true);
        return;
      }
      setConsentSubmitAttempted(false);
    }

    // Paso 5: Pago y Confirmación de reserva
    if (step === 5) {
      if (paymentMethod !== 'CLINICA') {
        setFormError('El pago en línea no está disponible. Paga en recepción.');
        return;
      }
      setIsSubmitting(true);
      try {
        const matchedProfessionalForService =
          professionalsList.find(
            (p) =>
              p.services &&
              selectedService &&
              p.services.some((s) => s.id === selectedService.id),
          ) || professionalsList[0];

        const appointmentRes = await createAppointment({
          clinicId: bookingClinicId,
          professionalId:
            manualProfessionalId ||
            matchedProfessionalForService?.id ||
            'e0000000-0000-4000-a000-000000000001',
          serviceId:
            selectedService?.id ||
            servicesList[0]?.id ||
            'd0000000-0000-4000-a000-000000000001',
          appointmentDate: selectedDate || '2026-09-24',
          startTime: selectedTime || '05:30 PM',
          patientDocType,
          patientDocNumber,
          patientFirstName,
          patientLastName,
          patientPhone,
          patientEmail,
          notes: patientNotes,
          paymentMethod,
        });
        if (appointmentRes?.bookingCode) {
          setBookingCode(appointmentRes.bookingCode);
        }
      } catch (err: unknown) {
        console.warn('Booking creation error:', err);
        setFormError(
          (err instanceof Error ? err.message : '') ||
            'El horario seleccionado ya no está disponible con este profesional. Por favor seleccione otro horario.',
        );
        setIsSubmitting(false);
        return;
      } finally {
        setIsSubmitting(false);
      }
    }

    if (returnToReview) {
      backToReview();
      return;
    }

    setStep((prev) => Math.min(prev + 1, APPOINTMENT_TOTAL_STEPS));
  };

  const handleBack = () => {
    setFormError(null);
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const backToReview = () => {
    setFormError(null);
    setReturnToReview(false);
    setStep(4);
  };

  const handleAddToGoogleCalendar = () => {
    const title = encodeURIComponent(
      `Cita: ${selectedService?.name || 'Consulta'}`,
    );
    const details = encodeURIComponent(
      `Código de Reserva: ${bookingCode}\n` +
      `Especialidad: ${selectedSpecialty?.name || 'Medicina General'}\n` +
      `Servicio: ${selectedService?.name || 'Consulta Médica'}\n` +
      `Profesional: ${scheduleProfessional?.name || 'Médico Asignado'}\n` +
      `Paciente: ${patientFirstName || 'Paciente'} ${patientLastName || ''} (${patientDocType || 'DNI'}: ${patientDocNumber || ''})\n` +
      `Centro: ${branding?.name || 'Consultar con el centro'}`,
    );
    const location = encodeURIComponent(branding?.address || branding?.name || '');

    let datesParam = '';
    const timeMatch = selectedTime.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
    if (selectedDate && timeMatch) {
      let hour = Number(timeMatch[1]);
      const period = timeMatch[3]?.toUpperCase();
      if (period) hour = (hour % 12) + (period === 'PM' ? 12 : 0);
      const start = new Date(`${selectedDate}T${String(hour).padStart(2, '0')}:${timeMatch[2]}:00`);
      const end = new Date(start.getTime() + (selectedService?.durationMinutes || 30) * 60_000);
      if (!Number.isNaN(start.getTime())) {
        const local = (date: Date) => `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}00`;
        datesParam = `&dates=${local(start)}/${local(end)}`;
      }
    }

    const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&location=${location}${datesParam}`;
    window.open(gcalUrl, '_blank', 'noopener,noreferrer');
  };

  const handlePatientFieldChange = (field: PatientFieldId, value: string) => {
    switch (field) {
      case 'documentType':
        setPatientDocType(value);
        break;
      case 'documentNumber':
        setPatientDocNumber(value);
        break;
      case 'firstName':
        setPatientFirstName(value);
        break;
      case 'lastName':
        setPatientLastName(value);
        break;
      case 'phone':
        setPatientPhone(value);
        break;
      case 'email':
        setPatientEmail(value);
        break;
      case 'consultationReason':
        setPatientNotes(value);
        break;
      default:
        break;
    }
  };

  const handleApplyPatient = (patient: PatientLookupMatch) => {
    if (patient.firstName) setPatientFirstName(patient.firstName);
    if (patient.lastName) setPatientLastName(patient.lastName);
    if (patient.phone) setPatientPhone(patient.phone);
    if (patient.email) setPatientEmail(patient.email);
  };

  const handleEditStep = (targetStep: number) => {
    setFormError(null);
    setReturnToReview(true);
    setStep(targetStep);
  };

  const progressPercentage = resolveProgressPercent(step, APPOINTMENT_TOTAL_STEPS);
  const serviceHint = selectedService
    ? `Servicio: ${selectedService.name}`
    : 'Selecciona un servicio para continuar';
  const scheduleHint =
    selectedDate && selectedTime
      ? `${selectedDate} · ${selectedTime} hrs`
      : 'Selecciona un horario para continuar';

  return (
    <div className="wizard-page-container">
      <div className="wizard-shell wizard-shell--wide">
        {/* Booking header + visual milestone stepper */}
        <AppointmentHeader
          currentStep={step}
          totalSteps={APPOINTMENT_TOTAL_STEPS}
          progressPercent={progressPercentage}
        />
        <AppointmentStepper
          steps={APPOINTMENT_WIZARD_STEPS}
          activeIndex={resolveStepperIndex(step)}
        />

        {/* Error Alert */}
        {formError && (
          <div className="apx-alert" role="alert">
            <span>{formError}</span>
          </div>
        )}

        {/* Content Body based on step */}
        <div className={`wizard-content${step <= 2 ? ' wizard-content--flush' : ''}${step === 4 || step === 5 ? ' wizard-content--with-summary' : ''}`}>
          {step <= 3 && <div className="apx-split-layout">
            <div className="apx-split-main">
              {/* PASO 1: Especialidad, Servicio y Profesional */}
              {step === 1 && (
                <AppointmentSelectionStep
                  specialties={specialtiesList}
                  services={servicesList}
                  professionals={professionalsList}
                  isLoading={catalogLoading}
                  error={catalogError}
                  selectedSpecialtyId={selectedSpecialty?.id ?? null}
                  selectedServiceId={selectedService?.id ?? null}
                  selectedProfessionalId={selectedProfessionalId}
                  onSelectSpecialty={(specialty) => {
                    setSelectedSpecialty(specialty);
                    setSelectedService(null);
                    setSelectedTime('');
                  }}
                  onSelectService={(service) => {
                    setSelectedService(service);
                    setSelectedTime('');
                  }}
                  onSelectProfessional={(professionalId) => {
                    setSelectedProfessionalId(professionalId);
                    setSelectedTime('');
                  }}
                />
              )}

              {/* PASO 2: Fecha y Horario integrados */}
              {step === 2 && scheduleSpecialty && scheduleService && (
                <AppointmentScheduleStep
                  specialty={scheduleSpecialty}
                  service={scheduleService}
                  professional={scheduleProfessional}
                  professionalId={manualProfessionalId ?? undefined}
                  clinicId={bookingClinicId}
                  location={branding?.name || 'Consultar con el centro'}
                  selectedDate={selectedDate}
                  selectedTime={selectedTime}
                  onSelectDate={(date) => {
                    if (date !== selectedDate) setSelectedTime('');
                    setSelectedDate(date);
                  }}
                  onSelectTime={setSelectedTime}
                  onEdit={() => setStep(1)}
                />
              )}

              {/* PASO 3: Datos del paciente */}
              {step === 3 && (
                <AppointmentPatientStep
                  values={patientValues}
                  onChange={handlePatientFieldChange}
                  onApplyPatient={handleApplyPatient}
                  specialty={scheduleSpecialty}
                  service={scheduleService}
                  professional={scheduleProfessional}
                  date={selectedDate}
                  time={selectedTime}
                  showSummary={false}
                />
              )}
            </div>

            {step <= 3 && (
              <StickyBookingSidebar
                step={step}
                totalSteps={APPOINTMENT_TOTAL_STEPS}
                specialty={selectedSpecialty}
                service={selectedService}
                professionalRecord={selectedProfessionalRecord}
                autoAssignProfessional={autoAssignProfessional}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
                patientName={`${patientFirstName} ${patientLastName}`}
                clinicName={branding?.name}
              />
            )}
          </div>}

          {/* PASO 4: Revisión de la cita + Políticas integradas */}
          {step === 4 && (
            <AppointmentReviewStep
              specialty={scheduleSpecialty}
              service={scheduleService}
              professional={scheduleProfessional}
              autoAssignProfessional={autoAssignProfessional}
              date={selectedDate}
              time={selectedTime}
              patient={reviewPatient}
              location={branding?.name || 'Consultar con el centro'}
              locationAddress={branding?.address || ''}
              cancellationAccepted={acceptCancellationPolicy}
              privacyAccepted={acceptDataProtection}
              onCancellationToggle={() => {
                setAcceptCancellationPolicy((v) => !v);
                if (!acceptCancellationPolicy) setConsentSubmitAttempted(false);
              }}
              onPrivacyToggle={() => {
                setAcceptDataProtection((v) => !v);
                if (!acceptDataProtection) setConsentSubmitAttempted(false);
              }}
              hasConsentError={consentSubmitAttempted}
              onEditStep={handleEditStep}
              onContinue={handleNext}
              isBusy={isSubmitting}
            />
          )}

          {/* PASO 5: Pago y Confirmación de reserva */}
          {step === 5 && (
            <AppointmentCheckoutStep
              paymentMethod={paymentMethod}
              onSelectPaymentMethod={setPaymentMethod}
              selectedSubMethod={onlineSubMethod}
              onSelectSubMethod={setOnlineSubMethod}
              cardValues={cardValues}
              onCardChange={setCardValues}
              yapeValues={yapeValues}
              onYapeChange={setYapeValues}
              plinValues={plinValues}
              onPlinChange={setPlinValues}
              transferValues={transferValues}
              onTransferChange={setTransferValues}
              price={selectedService?.price ?? 150}
              currency={selectedService?.currency || 'PEN'}
              specialtyName={scheduleSpecialty?.name ?? 'Traumatología y Ortopedia'}
              serviceName={scheduleService?.name ?? 'Consulta Médica Traumatológica'}
              durationLabel={
                scheduleService?.durationMinutes
                  ? `${scheduleService.durationMinutes} minutos`
                  : '30 minutos'
              }
              professionalName={
                selectedProfessionalRecord
                  ? `${selectedProfessionalRecord.firstName} ${selectedProfessionalRecord.lastName}`
                  : 'Primer profesional disponible'
              }
              professionalLicense={selectedProfessionalRecord?.licenseNumber || ''}
              professionalPhotoUrl={selectedProfessionalRecord?.avatarUrl ?? null}
              dateLabel={selectedDate ? formatLongDate(selectedDate) : 'Jueves, 24 de septiembre de 2026'}
              timeRangeLabel={selectedTime ? `${selectedTime} hrs` : '05:30 PM – 06:00 PM'}
              location={branding?.name || 'Consultar con el centro'}
              locationAddress={branding?.address || ''}
              patientName={
                patientFirstName || patientLastName
                  ? `${patientFirstName} ${patientLastName}`.trim()
                  : undefined
              }
              isProcessing={isSubmitting}
              onEditBooking={() => handleEditStep(4)}
            />
          )}

          {(step === 4 || step === 5) && (
            <StickyBookingSidebar
              step={step}
              specialty={selectedSpecialty}
              service={selectedService}
              professionalRecord={selectedProfessionalRecord}
              autoAssignProfessional={autoAssignProfessional}
              selectedDate={selectedDate}
              selectedTime={selectedTime}
              patientName={`${patientFirstName} ${patientLastName}`}
              clinicName={branding?.name}
            />
          )}

          {/* PASO 6: Confirmación de reserva y comprobante */}
          {step === 6 && (
            <div className="confirmation-success-box">
              <div className="success-icon-badge" aria-hidden="true">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <h2>¡Tu Cita ha sido Reservada con Éxito!</h2>
              <p style={{ color: 'var(--slate-300)', marginTop: '0.5rem' }}>
                Conserva el código de tu reserva. Si necesitas asistencia, contacta con el centro de atención.
              </p>

              <div className="booking-code-card">
                <div className="booking-code-label">Código de Reserva</div>
                <div className="booking-code-val">{bookingCode}</div>
              </div>

              <div style={{ maxWidth: '480px', margin: '0 auto', fontSize: '0.9rem', color: 'var(--slate-400)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MaterialIcon name="calendar_today" size={16} /> {selectedDate || '2026-09-24'} a las {selectedTime || '05:30 PM'} hrs
                </span>
                •
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MaterialIcon name="medical_services" size={16} /> {selectedService?.name || 'Consulta Médica'}
                </span>
              </div>

              <div className="post-booking-actions" style={{ marginTop: '1.5rem' }}>
                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={handleAddToGoogleCalendar}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <MaterialIcon name="event" size={18} />
                  <span>Añadir a Google Calendar</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={() => setIsReceiptModalOpen(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <MaterialIcon name="description" size={18} />
                  <span>Descargar Comprobante PDF</span>
                </button>
              </div>

              <div style={{ marginTop: '2.5rem', display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                {onGoToPortal && (
                  <button type="button" className="btn-wizard-next" onClick={onGoToPortal}>
                    Ir a Mi Portal de Salud
                  </button>
                )}
                <button
                  type="button"
                  className={onGoToPortal ? 'btn-secondary-action' : 'btn-wizard-next'}
                  onClick={onBackToHome}
                >
                  Volver a la Página Principal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        {step <= 5 && (
          <AppointmentNavigation
            onBack={step === 1 ? onBackToHome : handleBack}
            onNext={handleNext}
            backLabel={resolveBackLabel(step)}
            nextLabel={
              returnToReview
                ? 'Volver a la revisión'
                : resolveNextLabel(step, paymentMethod, selectedService?.price ?? 150)
            }
            nextDisabled={
              (step === 1 && (!selectedSpecialty || !selectedService)) ||
              (step === 2 && (!selectedDate || !selectedTime)) ||
              (step === 3 && !patientValidation.isValid) ||
              (step === 4 && (!reviewValidation.isReady || !acceptCancellationPolicy || !acceptDataProtection)) ||
              isSubmitting
            }
            showNext={step !== 4}
            note={
              step === 4
                ? 'Tus datos están protegidos y serán utilizados únicamente para gestionar tu atención.'
                : undefined
            }
            isBusy={isSubmitting}
            hint={
              step === 1
                ? serviceHint
                : step === 2
                  ? scheduleHint
                  : step === 3
                    ? patientValidation.isValid
                      ? 'Datos completos'
                      : 'Completa los campos obligatorios'
                    : undefined
            }
          />
        )}
      </div>

      {isReceiptModalOpen && (
        <AppointmentReceiptModal
          isOpen={isReceiptModalOpen}
          onClose={() => setIsReceiptModalOpen(false)}
          bookingCode={bookingCode}
          specialtyName={selectedSpecialty?.name || 'Traumatología y Ortopedia'}
          serviceName={selectedService?.name || 'Consulta Médica Traumatológica'}
          servicePrice={selectedService?.price ?? 150}
          serviceCurrency={selectedService?.currency || 'PEN'}
          serviceDuration={selectedService?.durationMinutes ?? 30}
          doctorName={scheduleProfessional?.name || 'Primer profesional disponible'}
          doctorLicense={scheduleProfessional?.licenseNumber || ''}
          appointmentDate={selectedDate}
          appointmentTime={selectedTime}
          patientName={`${patientFirstName} ${patientLastName}`.trim()}
          patientDocType={patientDocType || 'DNI'}
          patientDocNumber={patientDocNumber}
          patientPhone={patientPhone}
          patientEmail={patientEmail}
          paymentMethod={paymentMethod}
          paymentSubMethod={paymentMethod === 'TARJETA' ? onlineSubMethod : undefined}
          location={branding?.name || 'Consultar con el centro'}
          locationAddress={branding?.address || ''}
        />
      )}
    </div>
  );
};
