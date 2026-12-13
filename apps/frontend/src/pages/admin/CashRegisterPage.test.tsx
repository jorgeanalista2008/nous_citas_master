import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CashRegisterPage } from './CashRegisterPage';

describe('CashRegisterPage (Pruebas de comportamiento accesibles)', () => {
  it('muestra el encabezado de Caja Chica y el estado de caja abierta', async () => {
    render(<CashRegisterPage />);
    expect(screen.getByRole('heading', { name: /Caja Chica/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/CAJA ABIERTA/i)).toBeInTheDocument();
    });
  });

  it('muestra la tabla de movimientos del turno con al menos 3 registros', async () => {
    render(<CashRegisterPage />);
    const rows = await screen.findAllByRole('row');
    // 1 fila de cabecera + al menos 3 filas de movimientos
    expect(rows.length).toBeGreaterThanOrEqual(4);
  });

  it('permite abrir el formulario de registro de movimiento desde el botón visible', async () => {
    render(<CashRegisterPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Registrar Movimiento/i }));
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton')).toBeInTheDocument();
  });

  it('permite abrir el formulario de arqueo y cierre de caja desde el botón visible', async () => {
    render(<CashRegisterPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Cerrar Caja/i }));
    expect(screen.getByRole('spinbutton')).toBeInTheDocument();
  });
});
