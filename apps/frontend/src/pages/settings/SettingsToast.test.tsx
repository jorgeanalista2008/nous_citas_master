import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SettingsToast } from './SettingsToast';

afterEach(() => vi.useRealTimers());

it('cierra automáticamente la notificación de confirmación', () => {
  vi.useFakeTimers();
  const close = vi.fn();
  render(<SettingsToast message="Guardado" kind="success" onClose={close} />);
  expect(screen.getByRole('status')).toHaveTextContent('Guardado');
  act(() => vi.advanceTimersByTime(4000));
  expect(close).toHaveBeenCalledOnce();
});
