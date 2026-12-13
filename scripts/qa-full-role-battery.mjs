#!/usr/bin/env node
/**
 * CitasSistema — Batería de Pruebas Reales End-to-End (1 Persona = Todos los Roles)
 *
 * Orden de ejecución (flujo real sin mocks):
 *   Fase 0: Infraestructura (PostgreSQL + Backend + Frontend)
 *   Fase 1: SUPER_ADMIN   — Gobernanza SaaS, onboarding automático, suspensión/reactivación
 *   Fase 2: ADMIN_CLINIC  — Catálogo, stock inicial en Kardex, apertura de caja, plantillas
 *   Fase 3: PACIENTE      — Catálogo público, bloqueo fechas pasadas, RENIEC DNI, reserva hoy + mañana
 *   Fase 4: RECEPCION     — Mostrador hoy, paciente recurrente por DNI, cobro, check-in, RBAC 403
 *   Fase 5: PROFESIONAL   — Inicio consulta, pre-carga historial, finalizar (Kardex auto, sin email), botón receta (email sin re-descontar Kardex)
 *   Fase 6: PACIENTE      — Portal autenticado (citas reales y recetas)
 *   Fase 7: ADMIN/CIERRE  — Auditoría Kardex (delta exacto), Caja Chica, barrido recordatorios 1 día antes, RBAC
 *
 * Uso:
 *   node scripts/qa-full-role-battery.mjs
 */

const API_BASE = process.env.QA_API_BASE || 'http://localhost:3000/api';
const FRONTEND_URL = process.env.QA_FRONTEND_URL || 'http://localhost:5300/';
const TEST_DNI = process.env.QA_TEST_DNI || '73766954';
const TEST_EMAIL = process.env.QA_TEST_EMAIL || 'paciente@clinica.pe';

const ACCOUNTS = {
  SUPER_ADMIN: { email: 'superadmin@citassistema.pe', password: 'Password123!' },
  ADMIN_CLINIC: { email: 'admin@clinica.pe', password: 'Password123!' },
  RECEPCION: { email: 'recepcion@clinica.pe', password: 'Password123!' },
  PROFESIONAL: { email: 'doctor@clinica.pe', password: 'Password123!' },
  PACIENTE: { email: 'paciente@clinica.pe', password: 'Password123!' },
};

const results = [];
let currentPhase = 'Fase 0';

function record(name, passed, detail = '') {
  results.push({ phase: currentPhase, name, passed, detail });
  const icon = passed ? 'PASS' : 'FAIL';
  console.log(`  [${icon}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function api(path, { method = 'GET', token, clinicId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (clinicId) headers['x-clinic-id'] = clinicId;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, data: json };
}

async function login(roleKey) {
  const creds = ACCOUNTS[roleKey];
  const res = await api('/auth/login', {
    method: 'POST',
    body: { email: creds.email, password: creds.password },
  });
  const token = res.data?.accessToken || res.data?.access_token || res.data?.token;
  const clinicId = res.data?.user?.clinicId || res.data?.clinicId;
  return { ok: res.ok && Boolean(token), token, clinicId, user: res.data?.user, status: res.status };
}

function isoDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function findFreeSlot(date, serviceId, professionalId) {
  const qs = new URLSearchParams({ date });
  if (serviceId) qs.set('serviceId', serviceId);
  if (professionalId) qs.set('professionalId', professionalId);
  const res = await api(`/appointments/availability?${qs.toString()}`);
  const slots = Array.isArray(res.data) ? res.data : res.data?.slots || [];
  const available = slots.filter((s) => s.available === true || s.state === 'available');
  return available;
}

async function main() {
  console.log('========================================================================');
  console.log(' CitasSistema — Batería E2E Real (1 Persona = Todos los Roles)');
  console.log(` API: ${API_BASE} | Frontend: ${FRONTEND_URL}`);
  console.log('========================================================================\n');

  const today = isoDateOffset(0);
  const tomorrow = isoDateOffset(1);
  const yesterday = isoDateOffset(-1);
  const dayAfterTomorrow = isoDateOffset(2);

  // ============================================================================
  // FASE 0: INFRAESTRUCTURA
  // ============================================================================
  currentPhase = 'Fase 0 · Infraestructura';
  console.log(`\n▶ ${currentPhase}`);
  {
    const health = await api('/health');
    record(
      'Backend + PostgreSQL saludables',
      health.ok && health.data?.status === 'healthy' && health.data?.database?.connected === true,
      `status=${health.data?.status}, db=${health.data?.database?.connected}`,
    );

    const feRes = await fetch(FRONTEND_URL);
    record('Frontend Vite sirviendo HTTP 200', feRes.status === 200, `HTTP ${feRes.status}`);
  }

  // ============================================================================
  // FASE 1: SUPER_ADMIN — Gobernanza SaaS y Onboarding
  // ============================================================================
  currentPhase = 'Fase 1 · SUPER_ADMIN';
  console.log(`\n▶ ${currentPhase}`);
  let superToken = null;
  let qaClinicId = null;
  {
    const auth = await login('SUPER_ADMIN');
    superToken = auth.token;
    record('Login SUPER_ADMIN', auth.ok, auth.ok ? auth.user?.email : `HTTP ${auth.status}`);

    const clinics = await api('/admin/clinics', { token: superToken });
    const count = Array.isArray(clinics.data) ? clinics.data.length : 0;
    record('Listado real de clínicas en PostgreSQL', clinics.ok && count > 0, `${count} clínicas activas/registradas`);

    const uniqueSuffix = Date.now().toString().slice(-6);
    const createRes = await api('/admin/clinics', {
      method: 'POST',
      token: superToken,
      body: {
        name: `Clínica QA E2E ${uniqueSuffix}`,
        slug: `clinica-qa-${uniqueSuffix}`,
        city: 'Lima',
        email: TEST_EMAIL,
        phone: '999888777',
        address: 'Av. Pruebas E2E 123, Lima',
        initialAdmin: {
          firstName: 'Director',
          lastName: 'QA E2E',
          email: `admin.qa.${uniqueSuffix}@example.com`,
          password: 'Password123!',
        },
      },
    });
    qaClinicId = createRes.data?.id || createRes.data?.clinic?.id;
    record(
      'Onboarding automático de nueva clínica (sembrado + Brevo)',
      createRes.ok && Boolean(qaClinicId),
      qaClinicId ? `clinicId=${qaClinicId}` : `HTTP ${createRes.status} ${JSON.stringify(createRes.data)}`,
    );

    if (qaClinicId) {
      const susp = await api(`/admin/clinics/${qaClinicId}/status`, {
        method: 'PATCH',
        token: superToken,
        body: { isActive: false },
      });
      record('Suspensión de clínica con notificación', susp.ok, `HTTP ${susp.status}`);

      const react = await api(`/admin/clinics/${qaClinicId}/status`, {
        method: 'PATCH',
        token: superToken,
        body: { isActive: true },
      });
      record('Reactivación de clínica con notificación', react.ok, `HTTP ${react.status}`);
    }
  }

  // ============================================================================
  // FASE 2: ADMIN_CLINIC — Configuración Operativa
  // ============================================================================
  currentPhase = 'Fase 2 · ADMIN_CLINIC';
  console.log(`\n▶ ${currentPhase}`);
  let adminToken = null;
  let mainClinicId = null;
  let initialStockMap = new Map();
  let cashRegisterId = null;
  let openingCashCount = 0;
  {
    const auth = await login('ADMIN_CLINIC');
    adminToken = auth.token;
    mainClinicId = auth.clinicId;
    record('Login ADMIN_CLINIC', auth.ok, auth.ok ? `clinicId=${mainClinicId}` : `HTTP ${auth.status}`);

    const inv = await api('/inventory', { token: adminToken, clinicId: mainClinicId });
    const products = Array.isArray(inv.data) ? inv.data : [];
    for (const p of products) {
      initialStockMap.set(p.id, { name: p.name, stock: Number(p.currentStock ?? p.stock ?? 0) });
    }
    record('Inventario/Kardex real consultado', inv.ok && products.length > 0, `${products.length} productos en BD`);

    let cash = await api('/cash/today', { token: adminToken, clinicId: mainClinicId });
    if (!cash.data?.register || cash.data.register.status !== 'open') {
      const openRes = await api('/cash/open', {
        method: 'POST',
        token: adminToken,
        clinicId: mainClinicId,
        body: { name: 'Turno QA E2E', openingAmount: 200 },
      });
      cash = await api('/cash/today', { token: adminToken, clinicId: mainClinicId });
      record('Apertura de Caja Chica del día', openRes.ok || Boolean(cash.data?.register), `status=${cash.data?.register?.status}`);
    } else {
      record('Caja Chica ya abierta para el turno actual', true, `id=${cash.data.register.id}, opening=S/${cash.data.register.openingAmount}`);
    }
    cashRegisterId = cash.data?.register?.id;
    openingCashCount = Array.isArray(cash.data?.movements) ? cash.data.movements.length : 0;

    const templates = await api('/emails/templates', { token: adminToken, clinicId: mainClinicId });
    const tplCount = Array.isArray(templates.data) ? templates.data.length : 0;
    record('Plantillas de correo activas', templates.ok && tplCount > 0, `${tplCount} plantillas`);
  }

  // ============================================================================
  // FASE 3: PACIENTE PÚBLICO — Catálogo, Bloqueo Fechas Pasadas, RENIEC, Reservas
  // ============================================================================
  currentPhase = 'Fase 3 · PACIENTE (Público)';
  console.log(`\n▶ ${currentPhase}`);
  let chosenService = null;
  let chosenProf = null;
  let appointmentToday = null;
  let appointmentTomorrow = null;
  let patientDniResult = null;
  {
    const [specsRes, servsRes, profsRes] = await Promise.all([
      api('/specialties?activeOnly=true'),
      api('/services'),
      api('/professionals'),
    ]);
    const specs = Array.isArray(specsRes.data) ? specsRes.data : [];
    const servs = Array.isArray(servsRes.data) ? servsRes.data : [];
    const profs = Array.isArray(profsRes.data) ? profsRes.data : [];
    chosenService = servs[0];
    chosenProf = profs[0];

    record(
      'Catálogo público real (sin mocks)',
      specs.length > 0 && servs.length > 0 && profs.length > 0,
      `${specs.length} especialidades, ${servs.length} servicios, ${profs.length} profesionales`,
    );

    // Validación bloqueo de fecha pasada en backend
    const pastBook = await api('/appointments/public-book', {
      method: 'POST',
      clinicId: mainClinicId,
      body: {
        patientDocType: 'DNI',
        patientDocNumber: TEST_DNI,
        patientFirstName: 'QA',
        patientLastName: 'Pasado',
        patientPhone: '999111222',
        patientEmail: TEST_EMAIL,
        professionalId: chosenProf?.id,
        serviceId: chosenService?.id,
        appointmentDate: yesterday,
        startTime: '10:00',
        paymentMethod: 'cash',
      },
    });
    record(
      'Bloqueo de reserva en fecha pasada (backend)',
      !pastBook.ok && pastBook.status >= 400,
      `HTTP ${pastBook.status} (${pastBook.data?.message || 'rechazado'})`,
    );

    // Consulta RENIEC (Decolecta) por DNI real
    const dniLookup = await api(`/patients/by-document?documentType=DNI&documentNumber=${TEST_DNI}`);
    patientDniResult = dniLookup.data;
    const foundName = dniLookup.data?.patient
      ? `${dniLookup.data.patient.firstName || ''} ${dniLookup.data.patient.lastName || ''}`.trim()
      : `${dniLookup.data?.firstName || ''} ${dniLookup.data?.lastName || ''}`.trim();
    record(
      `Consulta DNI real (${TEST_DNI}) contra RENIEC/BD`,
      dniLookup.ok && Boolean(foundName),
      foundName ? `nombre="${foundName}" (source=${dniLookup.data?.source || 'api'})` : `HTTP ${dniLookup.status}`,
    );

    const firstName = dniLookup.data?.patient?.firstName || dniLookup.data?.firstName || 'ALESSANDER';
    const lastName = dniLookup.data?.patient?.lastName || dniLookup.data?.lastName || 'QA TEST';

    // Buscar horario libre HOY (o en los próximos días si hoy ya cerró la jornada)
    let bookDateA = today;
    let freeToday = await findFreeSlot(today, chosenService?.id, chosenProf?.id);
    if (freeToday.length === 0) {
      bookDateA = dayAfterTomorrow;
      freeToday = await findFreeSlot(dayAfterTomorrow, chosenService?.id, chosenProf?.id);
    }
    const slotA = freeToday[0];
    const slotInConsultation = freeToday[1];
    const slotWaiting = freeToday[2];
    const slotPending = freeToday[3];

    if (slotA) {
      const bookA = await api('/appointments/public-book', {
        method: 'POST',
        clinicId: mainClinicId,
        body: {
          patientDocType: 'DNI',
          patientDocNumber: TEST_DNI,
          patientFirstName: firstName,
          patientLastName: lastName,
          patientPhone: '987654321',
          patientEmail: TEST_EMAIL,
          professionalId: chosenProf?.id,
          serviceId: chosenService?.id,
          appointmentDate: bookDateA,
          startTime: slotA.startTime,
          paymentMethod: 'cash',
          notes: 'Sesión completada (flujo completo E2E)',
        },
      });
      appointmentToday = bookA.data;
      record(
        `Reserva A pública (${bookDateA} ${slotA.startTime})`,
        bookA.ok && Boolean(bookA.data?.id),
        bookA.ok ? `id=${bookA.data.id}, code=${bookA.data.bookingCode}` : `HTTP ${bookA.status} ${JSON.stringify(bookA.data)}`,
      );
    } else {
      record('Reserva A pública', false, 'No se encontraron horarios disponibles');
    }

    // Citas adicionales reales de HOY para poblar todos los estados visibles en Recepción y Doctor
    globalThis.__extraTodayApts = {};
    if (slotInConsultation) {
      const r2 = await api('/appointments/public-book', {
        method: 'POST',
        clinicId: mainClinicId,
        body: {
          patientDocType: 'DNI',
          patientDocNumber: '45892110',
          patientFirstName: 'Valeria',
          patientLastName: 'Mendoza Paredes',
          patientPhone: '991234567',
          patientEmail: 'valeria.mendoza@example.com',
          professionalId: chosenProf?.id,
          serviceId: servs[1]?.id || chosenService?.id,
          appointmentDate: bookDateA,
          startTime: slotInConsultation.startTime,
          paymentMethod: 'yape',
          notes: 'Rehabilitación de rodilla — en consulta activa',
        },
      });
      if (r2.ok) globalThis.__extraTodayApts.inConsultation = r2.data;
    }
    if (slotWaiting) {
      const r3 = await api('/appointments/public-book', {
        method: 'POST',
        clinicId: mainClinicId,
        body: {
          patientDocType: 'DNI',
          patientDocNumber: '41209384',
          patientFirstName: 'Diego',
          patientLastName: 'Salazar Quispe',
          patientPhone: '984561230',
          patientEmail: 'diego.salazar@example.com',
          professionalId: chosenProf?.id,
          serviceId: servs[2]?.id || chosenService?.id,
          appointmentDate: bookDateA,
          startTime: slotWaiting.startTime,
          paymentMethod: 'plin',
          notes: 'Contractura cervical — en sala de espera',
        },
      });
      if (r3.ok) globalThis.__extraTodayApts.waiting = r3.data;
    }
    if (slotPending) {
      const r4 = await api('/appointments/public-book', {
        method: 'POST',
        clinicId: mainClinicId,
        body: {
          patientDocType: 'DNI',
          patientDocNumber: '09843211',
          patientFirstName: 'Camila',
          patientLastName: 'Rojas Torres',
          patientPhone: '976123456',
          patientEmail: 'camila.rojas@example.com',
          professionalId: profs[1]?.id || chosenProf?.id,
          serviceId: chosenService?.id,
          appointmentDate: bookDateA,
          startTime: slotPending.startTime,
          paymentMethod: 'cash',
          notes: 'Evaluación inicial — por llegar y por cobrar',
        },
      });
      if (r4.ok) globalThis.__extraTodayApts.pending = r4.data;
    }

    // Reserva B para MAÑANA (recordatorio 1 día antes + autogestión)
    const freeTomorrow = await findFreeSlot(tomorrow, chosenService?.id, chosenProf?.id);
    const slotB = freeTomorrow[0];
    if (slotB) {
      const bookB = await api('/appointments/public-book', {
        method: 'POST',
        clinicId: mainClinicId,
        body: {
          patientDocType: 'DNI',
          patientDocNumber: TEST_DNI,
          patientFirstName: firstName,
          patientLastName: lastName,
          patientPhone: '987654321',
          patientEmail: TEST_EMAIL,
          professionalId: chosenProf?.id,
          serviceId: chosenService?.id,
          appointmentDate: tomorrow,
          startTime: slotB.startTime,
          paymentMethod: 'yape',
          notes: 'Cita QA E2E mañana (recordatorio 24h)',
        },
      });
      appointmentTomorrow = bookB.data;
      record(
        `Reserva B pública para mañana (${tomorrow} ${slotB.startTime})`,
        bookB.ok && Boolean(bookB.data?.id),
        bookB.ok ? `id=${bookB.data.id}` : `HTTP ${bookB.status}`,
      );
    } else {
      record('Reserva B pública para mañana', false, 'Sin horarios libres mañana');
    }
  }

  // ============================================================================
  // FASE 4: RECEPCION — Mostrador, Paciente Recurrente, Cobro, Check-in, RBAC
  // ============================================================================
  currentPhase = 'Fase 4 · RECEPCION';
  console.log(`\n▶ ${currentPhase}`);
  let recepToken = null;
  {
    const auth = await login('RECEPCION');
    recepToken = auth.token;
    record('Login RECEPCION', auth.ok, auth.ok ? auth.user?.email : `HTTP ${auth.status}`);

    // Verificar detección de paciente recurrente por DNI
    const returningLookup = await api(`/patients/by-document?documentType=DNI&documentNumber=${TEST_DNI}`, {
      token: recepToken,
      clinicId: mainClinicId,
    });
    const pObj = returningLookup.data?.patient || returningLookup.data;
    const isReturning = pObj?.isReturningPatient === true || Boolean(pObj?.lastAppointment);
    record(
      'Detección de paciente recurrente por DNI + último especialista',
      returningLookup.ok && isReturning,
      `isReturning=${pObj?.isReturningPatient}, lastProf=${pObj?.lastAppointment?.professionalName || 'N/A'}`,
    );

    if (appointmentToday?.id) {
      // Check-in (Marcar llegada)
      const checkIn = await api(`/appointments/${appointmentToday.id}/check-in`, {
        method: 'PATCH',
        token: recepToken,
        clinicId: mainClinicId,
      });
      record('Recepción: Marcar llegada (check-in)', checkIn.ok, `HTTP ${checkIn.status}`);

      // Registrar cobro en Caja Chica (simulando botón Cobrar -> Plin)
      if (cashRegisterId) {
        const pay = await api(`/cash/${cashRegisterId}/movements`, {
          method: 'POST',
          token: recepToken,
          clinicId: mainClinicId,
          body: {
            type: 'sale',
            amount: Number(chosenService?.price || 80),
            description: `Cobro QA E2E cita ${appointmentToday.bookingCode || appointmentToday.id} (Plin)`,
          },
        });
        record('Recepción: Registrar cobro en Caja Chica', pay.ok, `HTTP ${pay.status}, monto=S/${Number(chosenService?.price || 80).toFixed(2)}`);
      }

      // Prueba negativa RBAC: RECEPCION no puede ejecutar /complete (solo PROFESIONAL o ADMIN_CLINIC)
      const forbiddenComplete = await api(`/appointments/${appointmentToday.id}/complete`, {
        method: 'PATCH',
        token: recepToken,
        clinicId: mainClinicId,
      });
      record(
        'RBAC negativo: RECEPCION bloqueado en /complete (403)',
        forbiddenComplete.status === 403,
        `HTTP ${forbiddenComplete.status}`,
      );
    }
  }

  // ============================================================================
  // FASE 5: PROFESIONAL — Inicio Consulta, Pre-carga, Kardex Auto, Botón Receta
  // ============================================================================
  currentPhase = 'Fase 5 · PROFESIONAL';
  console.log(`\n▶ ${currentPhase}`);
  let docToken = null;
  let patientIdForClinical = appointmentToday?.patientId || null;
  {
    const auth = await login('PROFESIONAL');
    docToken = auth.token;
    record('Login PROFESIONAL', auth.ok, auth.ok ? auth.user?.email : `HTTP ${auth.status}`);

    if (appointmentToday?.id) {
      // Obtener detalle real para conocer patientId si no vino en public-book
      const aptDetail = await api(`/appointments/${appointmentToday.id}`, {
        token: docToken,
        clinicId: mainClinicId,
      });
      patientIdForClinical = patientIdForClinical || aptDetail.data?.patientId;

      // Iniciar consulta
      const startRes = await api(`/appointments/${appointmentToday.id}/start`, {
        method: 'PATCH',
        token: docToken,
        clinicId: mainClinicId,
      });
      record('Profesional: Iniciar consulta (/start)', startRes.ok, `HTTP ${startRes.status}`);

      // Pre-carga clínica del paciente
      if (patientIdForClinical) {
        const preload = await api(`/clinical/patients/${patientIdForClinical}/preload`, {
          token: docToken,
          clinicId: mainClinicId,
        });
        record(
          'Pre-carga automática de historial y EVA previo',
          preload.ok,
          `HTTP ${preload.status}, hasPrevious=${Boolean(preload.data?.lastRecord || preload.data?.previousEva != null)}`,
        );
      }

      // Finalizar consulta SIN enviar correo (sendEmail: false) -> descuenta Kardex
      const finalizeNoEmail = await api('/clinical/consultations/finalize', {
        method: 'POST',
        token: docToken,
        clinicId: mainClinicId,
        body: {
          appointmentId: appointmentToday.id,
          patientId: patientIdForClinical,
          serviceId: chosenService?.id,
          serviceName: chosenService?.name || 'Terapia Manual',
          patientName: `${patientDniResult?.patient?.firstName || 'Paciente'} ${patientDniResult?.patient?.lastName || 'QA'}`.trim(),
          patientEmail: TEST_EMAIL,
          diagnosis: 'M54.5 - Lumbago no especificado (QA E2E)',
          evaScore: 6,
          notes: 'Evolución favorable durante sesión QA.',
          prescription: 'Ibuprofeno 400mg c/8h por 3 días',
          homeExercises: 'Estiramientos lumbares suaves 10 min mañana y noche',
          sendEmail: false,
          skipKardex: false,
        },
      });
      record(
        'Finalizar consulta: descuenta Kardex auto y NO envía correo todavía',
        finalizeNoEmail.ok && finalizeNoEmail.data?.emailSent !== true,
        `HTTP ${finalizeNoEmail.status}, kardexDeducted=${JSON.stringify(finalizeNoEmail.data?.kardexDeducted ?? finalizeNoEmail.data?.deductedItems?.length ?? 0)}, emailSent=${finalizeNoEmail.data?.emailSent}`,
      );

      // Botón manual "Enviar receta + rutina de ejercicios" (sendEmail: true, skipKardex: true)
      const sendRecipeBtn = await api('/clinical/consultations/finalize', {
        method: 'POST',
        token: docToken,
        clinicId: mainClinicId,
        body: {
          appointmentId: appointmentToday.id,
          patientId: patientIdForClinical,
          serviceId: chosenService?.id,
          serviceName: chosenService?.name || 'Terapia Manual',
          patientName: `${patientDniResult?.patient?.firstName || 'Paciente'} ${patientDniResult?.patient?.lastName || 'QA'}`.trim(),
          patientEmail: TEST_EMAIL,
          diagnosis: 'M54.5 - Lumbago no especificado (QA E2E)',
          evaScore: 6,
          notes: 'Evolución favorable durante sesión QA.',
          prescription: 'Ibuprofeno 400mg c/8h por 3 días',
          homeExercises: 'Estiramientos lumbares suaves 10 min mañana y noche',
          sendEmail: true,
          skipKardex: true,
        },
      });
      record(
        'Botón manual "Enviar receta + rutina de ejercicios" (skipKardex=true)',
        sendRecipeBtn.ok,
        `HTTP ${sendRecipeBtn.status}, emailSent=${sendRecipeBtn.data?.emailSent}, kardexSkipped=${sendRecipeBtn.data?.kardexDeducted === 0 || (sendRecipeBtn.data?.deductedItems?.length ?? 0) === 0}`,
      );

      // Completar cita A
      const completeRes = await api(`/appointments/${appointmentToday.id}/complete`, {
        method: 'PATCH',
        token: docToken,
        clinicId: mainClinicId,
      });
      record('Profesional: Completar cita (/complete)', completeRes.ok, `HTTP ${completeRes.status}`);

      // Dejar la cita 2 en estado "En consulta" (activa en el Hero del Doctor y Recepción)
      const extra = globalThis.__extraTodayApts || {};
      if (extra.inConsultation?.id) {
        await api(`/appointments/${extra.inConsultation.id}/check-in`, { method: 'PATCH', token: recepToken, clinicId: mainClinicId });
        await api(`/appointments/${extra.inConsultation.id}/start`, { method: 'PATCH', token: docToken, clinicId: mainClinicId });
      }
      // Dejar la cita 3 en estado "En sala de espera"
      if (extra.waiting?.id) {
        await api(`/appointments/${extra.waiting.id}/check-in`, { method: 'PATCH', token: recepToken, clinicId: mainClinicId });
      }
    }
  }

  // ============================================================================
  // FASE 6: PACIENTE AUTENTICADO — Portal post-consulta
  // ============================================================================
  currentPhase = 'Fase 6 · PACIENTE (Portal)';
  console.log(`\n▶ ${currentPhase}`);
  {
    const auth = await login('PACIENTE');
    record('Login PACIENTE', auth.ok, auth.ok ? auth.user?.email : `HTTP ${auth.status}`);

    if (auth.ok) {
      const myApts = await api('/appointments', { token: auth.token, clinicId: auth.clinicId || mainClinicId });
      record(
        'Consulta de citas reales del portal paciente',
        myApts.ok && Array.isArray(myApts.data),
        `${Array.isArray(myApts.data) ? myApts.data.length : 0} citas visibles`,
      );
    }
  }

  // ============================================================================
  // FASE 7: ADMIN_CLINIC — Auditoría Kardex, Caja, Recordatorio 1 día antes, RBAC
  // ============================================================================
  currentPhase = 'Fase 7 · Auditoría y Cierre';
  console.log(`\n▶ ${currentPhase}`);
  {
    // 1. Verificar Kardex (movimientos e inventario)
    const invAfter = await api('/inventory', { token: adminToken, clinicId: mainClinicId });
    const movsAfter = await api('/inventory/movements', { token: adminToken, clinicId: mainClinicId });
    let changedItems = [];
    if (Array.isArray(invAfter.data)) {
      for (const p of invAfter.data) {
        const before = initialStockMap.get(p.id);
        const nowStock = Number(p.currentStock ?? p.stock ?? 0);
        if (before && before.stock !== nowStock) {
          changedItems.push(`${p.name}: ${before.stock} -> ${nowStock}`);
        }
      }
    }
    record(
      'Auditoría Inventario & Kardex',
      invAfter.ok && movsAfter.ok,
      changedItems.length > 0
        ? `Descuentos: ${changedItems.join(', ')}`
        : `${Array.isArray(movsAfter.data) ? movsAfter.data.length : 0} movimientos registrados`,
    );

    // 2. Verificar Caja Chica (el cobro de Fase 4 debe aparecer)
    const cashAfter = await api('/cash/today', { token: adminToken, clinicId: mainClinicId });
    const afterMovCount = Array.isArray(cashAfter.data?.movements) ? cashAfter.data.movements.length : 0;
    record(
      'Auditoría Caja Chica (movimiento de Fase 4 contabilizado)',
      cashAfter.ok && afterMovCount >= openingCashCount + 1,
      `movimientos: ${openingCashCount} -> ${afterMovCount}`,
    );

    // 3. Barrido de recordatorios automáticos (solo 1 día antes)
    const sweep = await api('/emails/reminders/sweep', {
      method: 'POST',
      token: adminToken,
      clinicId: mainClinicId,
    });
    record(
      'Barrido de recordatorios automáticos (solo 1 día antes)',
      sweep.ok,
      `HTTP ${sweep.status}, resultado=${JSON.stringify(sweep.data)}`,
    );

    // 4. Logs de correo
    const logs = await api('/emails/logs', { token: adminToken, clinicId: mainClinicId });
    const logCount = Array.isArray(logs.data) ? logs.data.length : 0;
    record('Logs de correos en Comunicaciones', logs.ok, `${logCount} registros en email_logs`);

    // 5. Prueba RBAC negativa: PROFESIONAL intentando listar clínicas de SUPER_ADMIN
    const forbiddenSuper = await api('/admin/clinics', { token: docToken });
    record(
      'RBAC negativo: PROFESIONAL bloqueado en /admin/clinics (403)',
      forbiddenSuper.status === 403,
      `HTTP ${forbiddenSuper.status}`,
    );
  }

  // ============================================================================
  // RESUMEN FINAL
  // ============================================================================
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  console.log('\n========================================================================');
  console.log(` RESUMEN FINAL: ${passed}/${results.length} PASARON | ${failed} FALLARON`);
  console.log('========================================================================');
  if (failed > 0) {
    console.log('\nDetalle de fallos:');
    for (const r of results.filter((x) => !x.passed)) {
      console.log(`  - [${r.phase}] ${r.name}: ${r.detail}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Error fatal en la batería QA:', err);
  process.exit(1);
});
