import '@testing-library/jest-dom';
import { vi } from 'vitest';
import { MOCK_PROFESSIONALS, MOCK_SERVICES, MOCK_SPECIALTIES } from '../data/mockData';
import { buildMockWeekAvailability } from '../data/mockAvailability';

Object.defineProperty(window, 'scrollTo', {
  value: vi.fn(),
  writable: true,
});

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// Test-only API mock fixtures for Vitest/jsdom (never bundled into production)
const TEST_APPOINTMENTS = [
  {
    id: 'apt-1',
    patientId: 'p-1',
    patientName: 'Carlos Benítez Vega',
    patientDni: '72109845',
    patientPhone: '991223344',
    serviceName: 'Rehabilitación Deportiva',
    professionalName: 'Lic. María González',
    roomNumber: '101',
    appointmentDate: new Date().toISOString().split('T')[0],
    startTime: '09:00:00',
    status: 'in_progress',
    paymentStatus: 'paid',
    price: 100,
    reason: 'Desgarro muscular en isquiotibiales derecho',
    notes: 'Sesión 3 de 5',
  },
  {
    id: 'apt-2',
    patientId: 'p-2',
    patientName: 'Rosa Morales Silva',
    patientDni: '09843211',
    patientPhone: '987112233',
    serviceName: 'Consulta Traumatológica',
    professionalName: 'Dr. Carlos Mendoza',
    roomNumber: '102',
    appointmentDate: new Date().toISOString().split('T')[0],
    startTime: '11:00:00',
    status: 'scheduled',
    paymentStatus: 'pending',
    price: 150,
    reason: 'Lumbalgia aguda con irradiación ciática',
    notes: 'Primera sesión',
  },
  {
    id: 'apt-3',
    patientId: 'p-3',
    patientName: 'María Santos López',
    patientDni: '45892110',
    patientPhone: '976543210',
    serviceName: 'Terapia Manual Ortopédica',
    professionalName: 'Lic. María González',
    roomNumber: '102',
    appointmentDate: new Date().toISOString().split('T')[0],
    startTime: '09:30:00',
    status: 'checked_in',
    paymentStatus: 'paid',
    price: 80,
    reason: 'Contractura cervical',
    notes: 'En sala de espera',
  },
  {
    id: 'apt-4',
    patientId: 'p-4',
    patientName: 'Jorge Ramírez Castro',
    patientDni: '41209384',
    patientPhone: '998765432',
    serviceName: 'Descarga Muscular Completa',
    professionalName: 'Lic. María González',
    roomNumber: '101',
    appointmentDate: new Date().toISOString().split('T')[0],
    startTime: '11:45:00',
    status: 'scheduled',
    paymentStatus: 'paid',
    price: 70,
    reason: 'Sobrecarga en gemelos',
    notes: 'Post-maratón',
  },
];

const TEST_CASH_TODAY = {
  register: {
    id: 'reg-test-1',
    name: 'Turno Mañana',
    status: 'open',
    openingAmount: 200,
    sessionDate: new Date().toISOString().split('T')[0],
    openedByName: 'Recepción Test',
  },
  movements: [
    { id: 'm-1', type: 'sale', amount: 120, description: 'Pago consulta', createdAt: new Date().toISOString() },
    { id: 'm-2', type: 'purchase', amount: 45, description: 'Compra insumos / gasas', createdAt: new Date().toISOString() },
    { id: 'm-3', type: 'sale', amount: 85, description: 'Pago sesión fisioterapia', createdAt: new Date().toISOString() },
  ],
};

const TEST_INVENTORY_PRODUCTS = [
  {
    id: 'prod-1',
    name: 'Gel Conductor Ultrasonido 5L',
    sku: 'INS-GEL-01',
    category: 'Insumos',
    unit: 'Galón',
    currentStock: 2,
    minStock: 5,
    costPrice: 35,
    sellPrice: 55,
    isActive: true,
  },
  {
    id: 'prod-2',
    name: 'Vendas Neuromusculares Kinesiotape',
    sku: 'INS-KIN-02',
    category: 'Terapia',
    unit: 'Rollo',
    currentStock: 24,
    minStock: 10,
    costPrice: 12,
    sellPrice: 28,
    isActive: true,
  },
  {
    id: 'prod-3',
    name: 'Agujas Punción Seca 0.30x40mm',
    sku: 'INS-AGU-03',
    category: 'Descartables',
    unit: 'Caja x100',
    currentStock: 1,
    minStock: 4,
    costPrice: 40,
    sellPrice: 65,
    isActive: true,
  },
];

const TEST_CLINICS = [
  {
    id: 'clinic-1',
    name: 'Clínica Sanitas Lima',
    slug: 'sanitas-lima',
    plan: 'ENTERPRISE',
    status: 'active',
    isActive: true,
    phone: '01-445-8899',
    address: 'Av. Javier Prado 2450, San Borja',
    email: 'admin@sanitaslima.pe',
    activePatients: 1240,
    monthlyRevenue: 45800,
  },
  {
    id: 'clinic-2',
    name: 'Centro Médico Arequipa Salud',
    slug: 'arequipa-salud',
    plan: 'PRO',
    status: 'active',
    isActive: true,
    phone: '054-224-1100',
    address: 'Av. Ejército 880, Yanahuara',
    email: 'contacto@arequipasalud.pe',
    activePatients: 680,
    monthlyRevenue: 24500,
  },
];

// Intercepta peticiones relativas /api/* no mockeadas en jsdom devolviendo respuestas limpias (cero ruido 503)
const originalFetch = globalThis.fetch;
if (typeof originalFetch === 'function') {
  globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith('/api/')) {
      const jsonOk = (body: unknown) =>
        Promise.resolve(
          new Response(JSON.stringify(body), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );

      if (url.startsWith('/api/specialties')) {
        return jsonOk(MOCK_SPECIALTIES);
      }
      if (url.startsWith('/api/services')) {
        const parsed = new URL(url, 'http://localhost');
        const specialtyId = parsed.searchParams.get('specialtyId');
        return jsonOk(
          specialtyId ? MOCK_SERVICES.filter((s) => s.specialtyId === specialtyId) : MOCK_SERVICES,
        );
      }
      if (url.startsWith('/api/professionals')) {
        return jsonOk(MOCK_PROFESSIONALS);
      }
      if (url.startsWith('/api/appointments/availability')) {
        const parsed = new URL(url, 'http://localhost');
        const date = parsed.searchParams.get('date') || new Date().toISOString().split('T')[0];
        const slots = buildMockWeekAvailability({ startDate: date, durationMinutes: 45 });
        return jsonOk(slots.filter((s) => s.date === date));
      }
      if (url.startsWith('/api/appointments')) {
        if (init?.method && init.method !== 'GET') {
          return jsonOk({ id: `apt-${Date.now()}`, bookingCode: 'CIT-2026-9999', status: 'confirmed' });
        }
        return jsonOk(TEST_APPOINTMENTS);
      }
      if (url.startsWith('/api/cash/today')) {
        return jsonOk(TEST_CASH_TODAY);
      }
      if (url.startsWith('/api/inventory/movements')) {
        return jsonOk([]);
      }
      if (url === '/api/inventory' || url.startsWith('/api/inventory?') || url.startsWith('/api/inventory/products')) {
        return jsonOk(TEST_INVENTORY_PRODUCTS);
      }
      if (url.startsWith('/api/admin/clinics') || url.startsWith('/api/clinics')) {
        return jsonOk(TEST_CLINICS);
      }
      return Promise.resolve(
        new Response(JSON.stringify({ message: 'Offline in jsdom unit test' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }
    return originalFetch(input, init);
  }) as typeof fetch;
}
