import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import App from '../App';

import Bitacora from './Bitacora';
import { fetchTrips } from './maintenanceData';

const records = {
  a: { fecha: '11/01/2026', km: '100' },
  b: { fecha: '11/02/2026', km: '110' },
  c: { fecha: '11/03/2026', km: '120' },
  d: { fecha: '11/04/2026', km: '130' },
  e: { fecha: '11/05/2026', km: '140' },
  f: { fecha: '11/06/2026', km: '150' },
  g: { fecha: '11/07/2026', km: '160' },
  h: { fecha: '10/31/2026', km: '90' },
};

afterEach(() => vi.unstubAllGlobals());

it('loads and orders trips by date and Firebase key', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      a: { fecha: '01/02/2026', km: '100' },
      z: { fecha: '01/02/2026', km: '101' },
      b: { fecha: '01/01/2026', km: '90' },
    }),
  });
  vi.stubGlobal('fetch', fetchMock);
  const signal = new AbortController().signal;
  expect((await fetchTrips(signal)).map((trip) => trip.km)).toEqual([101, 100, 90]);
  expect(fetchMock).toHaveBeenCalledWith('https://bitacora-21-default-rtdb.firebaseio.com/registro.json', { signal });
});

it('shows paginated records and filters totals by month', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => records }));
  render(
    <MemoryRouter initialEntries={['/bitacora']}>
      <Bitacora />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Nov 7, 2026')).toBeInTheDocument();
  expect(screen.getByText('8 días')).toBeInTheDocument();
  expect(screen.getByText('70 kms')).toBeInTheDocument();
  expect(screen.getByText('1 – 6 of 8')).toBeInTheDocument();
  expect(screen.queryByText('Oct 31, 2026')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
  expect(screen.getByText('7 – 8 of 8')).toBeInTheDocument();
  expect(screen.getByText('Oct 31, 2026')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Mes'), { target: { value: '2026-10' } });
  expect(screen.getByText('1 – 1 of 1')).toBeInTheDocument();
  expect(screen.getByText('1 días')).toBeInTheDocument();
  expect(screen.getByText('0 kms')).toBeInTheDocument();
  expect(screen.queryByText('Nov 7, 2026')).not.toBeInTheDocument();
});

it('reports failed requests and allows retrying', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => null }),
  );
  render(
    <MemoryRouter initialEntries={['/bitacora']}>
      <Bitacora />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503');
  fireEvent.click(screen.getByText('Reintentar'));
  expect(await screen.findByText('Sin recorridos registrados.')).toBeInTheDocument();
});

it('navigates through all three screens using the main menu', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => null }));
  window.history.replaceState({}, '', '/tab1');
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Más opciones' }));
  let menu = screen.getByRole('menu', { name: 'Navegación principal' });
  expect(within(menu).getAllByRole('menuitem')).toHaveLength(3);
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Bitácora' }));
  expect(await screen.findByText('Sin recorridos registrados.')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/bitacora');

  fireEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
  menu = screen.getByRole('menu', { name: 'Navegación principal' });
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Recorrido' }));
  expect(await screen.findByRole('heading', { name: 'Nuevo' })).toBeInTheDocument();
  expect(screen.getByLabelText('Fecha')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  expect(window.location.pathname).toBe('/recorrido');

  fireEvent.click(screen.getByRole('button', { name: 'Más opciones' }));
  menu = screen.getByRole('menu', { name: 'Navegación principal' });
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Mantenimiento' }));
  expect(await screen.findByText('Último recorrido')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/tab1');
});

it('supports keyboard navigation and closing the menu', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => null }));
  render(
    <MemoryRouter initialEntries={['/bitacora']}>
      <Bitacora />
    </MemoryRouter>,
  );
  const button = screen.getByRole('button', { name: 'Más opciones' });
  fireEvent.click(button);
  const menu = screen.getByRole('menu', { name: 'Navegación principal' });
  expect(within(menu).getByRole('menuitem', { name: 'Mantenimiento' })).toHaveFocus();
  fireEvent.keyDown(document, { key: 'ArrowDown' });
  expect(within(menu).getByRole('menuitem', { name: 'Bitácora' })).toHaveFocus();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(button).toHaveAttribute('aria-expanded', 'false');
  await screen.findByText('Sin recorridos registrados.');
});
