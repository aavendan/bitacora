import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import App from '../App';

import Recorrido from './Recorrido';
import { saveTrip } from './maintenanceData';

afterEach(() => vi.unstubAllGlobals());

it('posts the selected calendar date and kilometers in the Firebase record format', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ name: '-key' }) });
  vi.stubGlobal('fetch', fetchMock);
  await saveTrip({ fecha: '2024-02-29', km: ' 00123 ' });
  expect(fetchMock).toHaveBeenCalledWith('https://bitacora-21-default-rtdb.firebaseio.com/registro.json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fecha: '02/29/2024', km: '00123' }),
  });
});

it('rejects invalid dates and kilometers without writing and reports failed writes', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403 });
  vi.stubGlobal('fetch', fetchMock);
  await expect(saveTrip({ fecha: '2026-02-29', km: '1' })).rejects.toThrow('fecha');
  await expect(saveTrip({ fecha: '', km: '1' })).rejects.toThrow('fecha');
  await expect(saveTrip({ fecha: '2026-01-01', km: '-1' })).rejects.toThrow('kilometraje');
  await expect(saveTrip({ fecha: '2026-01-01', km: '1.5' })).rejects.toThrow('kilometraje');
  expect(fetchMock).not.toHaveBeenCalled();
  await expect(saveTrip({ fecha: '2026-01-01', km: '0' })).rejects.toThrow('HTTP 403');
});

it('requires a date and valid kilometers, and disables the form during saving', async () => {
  let resolveSave: ((response: { ok: boolean; json: () => Promise<{ name: string }> }) => void) | undefined;
  const fetchMock = vi.fn().mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveSave = resolve;
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  render(<Recorrido />, { wrapper: MemoryRouter });

  const date = screen.getByLabelText('Fecha');
  const km = screen.getByLabelText('km');
  const button = screen.getByRole('button', { name: 'GUARDAR' });
  expect(date).toHaveAttribute('type', 'date');
  expect(button).toBeDisabled();
  fireEvent.change(date, { target: { value: '2026-11-25' } });
  expect(button).toBeDisabled();
  fireEvent.change(km, { target: { value: '-1' } });
  expect(button).toBeDisabled();
  expect(km).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(km, { target: { value: '364199' } });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(screen.getByRole('button', { name: 'GUARDANDO…' })).toBeDisabled();
  expect(date).toBeDisabled();
  expect(km).toBeDisabled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  resolveSave?.({ ok: true, json: async () => ({ name: '-key' }) });
  expect(await screen.findByText('Recorrido guardado.')).toBeInTheDocument();
  expect(date).toHaveValue('');
  expect(km).toHaveValue('');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
});

it('preserves the entered values on error and allows retrying', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 403 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ name: '-key' }) });
  vi.stubGlobal('fetch', fetchMock);
  render(<Recorrido />, { wrapper: MemoryRouter });
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-11-25' } });
  fireEvent.change(screen.getByLabelText('km'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 403');
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-11-25');
  expect(screen.getByLabelText('km')).toHaveValue('0');
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(await screen.findByText('Recorrido guardado.')).toBeInTheDocument();
});

it('shows a saved trip in Bitácora and the latest trip in Mantenimiento', async () => {
  const records: Record<string, { fecha: string; km: string }> = {
    a: { fecha: '11/22/2026', km: '364096' },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/registro.json') && init?.method === 'POST') {
        records.b = JSON.parse(String(init.body));
        return { ok: true, json: async () => ({ name: 'b' }) };
      }
      if (url.endsWith('/registro.json')) return { ok: true, json: async () => records };
      return { ok: true, json: async () => ({ registro: records }) };
    }),
  );
  window.history.replaceState({}, '', '/bitacora');
  render(<App />);
  await screen.findByText('Nov 22, 2026');
  fireEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
  fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Recorrido' }));
  fireEvent.change(await screen.findByLabelText('Fecha'), { target: { value: '2026-11-25' } });
  fireEvent.change(screen.getByLabelText('km'), { target: { value: '364199' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  await screen.findByText('Recorrido guardado.');
  fireEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
  fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Bitácora' }));
  expect(await screen.findByText('Nov 25, 2026')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Más opciones' }));
  fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Mantenimiento' }));
  expect(await screen.findByText('364199 km')).toBeInTheDocument();
});
