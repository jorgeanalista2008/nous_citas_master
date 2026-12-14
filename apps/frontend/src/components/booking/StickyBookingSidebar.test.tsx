import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StickyBookingSidebar } from './StickyBookingSidebar';

describe('resumen de reserva', () => {
  it('muestra datos pendientes sin inventar precios, sedes o retenciones', () => {
    render(<StickyBookingSidebar step={1} specialty={null} service={null} professionalRecord={null} autoAssignProfessional />);
    expect(screen.getByText('Por confirmar')).toBeInTheDocument();
    expect(screen.getByText('Consultar con el centro')).toBeInTheDocument();
    expect(screen.queryByText(/San Isidro/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/reservado temporalmente/i)).not.toBeInTheDocument();
  });

  it('incluye los datos del paciente cuando están disponibles', () => {
    render(<StickyBookingSidebar step={3} specialty={null} service={null} professionalRecord={null} autoAssignProfessional patientName="Ana Pérez" clinicName="Centro Norte" />);
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getByText('Centro Norte')).toBeInTheDocument();
  });
});
