import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import Tab1 from './Tab1';

afterEach(() => vi.unstubAllGlobals());

it('renders data from Firebase in the dashboard', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        registro: { a: { fecha: '11/22/2026', km: '364096' } },
        tipo: { a: { nombre: 'Cambio de aceite', short: 'aceite' } },
        mantenimiento: { a: { hoy: '08/26/2026', km: '364336', tipo: 'aceite' } },
      }),
    }),
  );
  render(<Tab1 />, { wrapper: MemoryRouter });
  expect(await screen.findByText('Nov 22, 2026')).toBeInTheDocument();
  expect(screen.getByText('364096 km')).toBeInTheDocument();
  expect(screen.getByText('Cambio de aceite')).toBeInTheDocument();
  expect(screen.getByText('240 km')).toBeInTheDocument();
});

it('shows request errors and retries', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, json: async () => null });
  vi.stubGlobal('fetch', fetchMock);
  render(<Tab1 />, { wrapper: MemoryRouter });
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503');
  fireEvent.click(screen.getByText('Reintentar'));
  expect(await screen.findByText('Sin mantenimientos por kilometraje.')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
