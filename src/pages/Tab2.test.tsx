import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import App from '../App';

import Tab1 from './Tab1';
import Tab2 from './Tab2';

afterEach(() => vi.unstubAllGlobals());

it('navigates between the maintenance dashboard and the new form', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => null }));
  render(
    <MemoryRouter initialEntries={['/tab1']}>
      <Routes>
        <Route element={<Tab1 />} path="/tab1" />
        <Route element={<Tab2 />} path="/tab2" />
      </Routes>
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole('link', { name: 'Nuevo' }));
  expect(screen.getByRole('heading', { name: 'Nuevo' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Nuevo' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByLabelText('Escoja un tipo')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  expect(screen.getByLabelText('días')).toBeInTheDocument();
  expect(screen.getByLabelText('km')).toBeInTheDocument();
  expect(screen.getByLabelText('dólares')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('link', { name: 'Próximo' }));
  expect(await screen.findByText('Último recorrido')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Próximo' })).toHaveAttribute('aria-current', 'page');
});

it('opens the form through the application router', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => null }));
  window.history.replaceState({}, '', '/tab1');
  render(<App />);

  fireEvent.click(await screen.findByRole('link', { name: 'Nuevo' }));
  expect(await screen.findByRole('heading', { name: 'Nuevo' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/tab2');
  fireEvent.click(screen.getByRole('link', { name: 'Próximo' }));
  expect(await screen.findByText('Último recorrido')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/tab1');
});

it('opens Tipo from Nuevo and returns without changing the Nuevo route', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => null }));
  window.history.replaceState({}, '', '/tab2');
  render(<App />);

  fireEvent.click(await screen.findByRole('link', { name: 'Tipo' }));
  expect(await screen.findByRole('heading', { name: 'Tipo' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/tab3');
  expect(screen.getByRole('link', { name: 'Tipo' })).toHaveAttribute('aria-current', 'page');
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Revisión' } });
  expect(screen.getByLabelText('Nombre')).toHaveValue('Revisión');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeEnabled();
  fireEvent.click(screen.getByRole('link', { name: 'Nuevo' }));
  expect(await screen.findByRole('heading', { name: 'Nuevo' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/tab2');
});

it('lists the Firebase types by name with their short code as the value', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        a: { nombre: 'Cambio de aceite', short: 'cambiodeaceite' },
        b: { nombre: 'Gasolina', short: 'gasolina' },
      }),
    }),
  );
  render(<Tab2 />, { wrapper: MemoryRouter });

  const select = screen.getByLabelText('Escoja un tipo');
  expect(select).toBeDisabled();
  expect(await screen.findByRole('option', { name: 'Gasolina' })).toHaveValue('gasolina');
  expect(screen.getByRole('option', { name: 'Cambio de aceite' })).toHaveValue('cambiodeaceite');
  expect(select).toBeEnabled();
  fireEvent.change(select, { target: { value: 'gasolina' } });
  expect(select).toHaveValue('gasolina');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
});

it('reports loading errors and retries the type request', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ a: { nombre: 'Gasolina', short: 'gasolina' } }) }),
  );
  render(<Tab2 />, { wrapper: MemoryRouter });
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503');
  expect(screen.getByLabelText('Escoja un tipo')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByRole('option', { name: 'Gasolina' })).toHaveValue('gasolina');
  expect(screen.getByLabelText('Escoja un tipo')).toBeEnabled();
});

it('indicates when there are no types', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => null }));
  render(<Tab2 />, { wrapper: MemoryRouter });
  expect(await screen.findByText('No hay tipos disponibles.')).toBeInTheDocument();
  expect(screen.getByLabelText('Escoja un tipo')).toBeDisabled();
});

it.each(['días', 'km', 'dólares'])('requires a selected type and enables saving with only %s', async (field) => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ a: { nombre: 'Gasolina', short: 'gasolina' } }) }),
  );
  render(<Tab2 />, { wrapper: MemoryRouter });
  await screen.findByRole('option', { name: 'Gasolina' });
  const button = screen.getByRole('button', { name: 'GUARDAR' });
  fireEvent.change(screen.getByLabelText(field), { target: { value: '0' } });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Escoja un tipo'), { target: { value: 'gasolina' } });
  expect(button).toBeEnabled();
  fireEvent.change(screen.getByLabelText(field), { target: { value: '-1' } });
  expect(button).toBeDisabled();
  expect(screen.getByLabelText(field)).toHaveAttribute('aria-invalid', 'true');
});

it('saves once, disables the form while waiting, and clears it after success', async () => {
  let resolveSave: ((response: { ok: boolean; json: () => Promise<{ name: string }> }) => void) | undefined;
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ a: { nombre: 'Gasolina', short: 'gasolina' } }) })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );
  vi.stubGlobal('fetch', fetchMock);
  render(<Tab2 />, { wrapper: MemoryRouter });
  await screen.findByRole('option', { name: 'Gasolina' });
  fireEvent.change(screen.getByLabelText('Escoja un tipo'), { target: { value: 'gasolina' } });
  fireEvent.change(screen.getByLabelText('dólares'), { target: { value: '12,50' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(screen.getByRole('button', { name: 'GUARDANDO…' })).toBeDisabled();
  expect(screen.getByLabelText('dólares')).toBeDisabled();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  resolveSave?.({ ok: true, json: async () => ({ name: '-key' }) });
  expect(await screen.findByText('Mantenimiento guardado.')).toBeInTheDocument();
  expect(screen.getByLabelText('Escoja un tipo')).toHaveValue('');
  expect(screen.getByLabelText('dólares')).toHaveValue('');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
});

it('preserves entered values when saving fails and permits a retry', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ a: { nombre: 'Gasolina', short: 'gasolina' } }) })
    .mockResolvedValueOnce({ ok: false, status: 403 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ name: '-key' }) });
  vi.stubGlobal('fetch', fetchMock);
  render(<Tab2 />, { wrapper: MemoryRouter });
  await screen.findByRole('option', { name: 'Gasolina' });
  fireEvent.change(screen.getByLabelText('Escoja un tipo'), { target: { value: 'gasolina' } });
  fireEvent.change(screen.getByLabelText('km'), { target: { value: '123' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 403');
  expect(screen.getByLabelText('km')).toHaveValue('123');
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  await screen.findByText('Mantenimiento guardado.');
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('refreshes the dashboard after saving and returning to Próximo', async () => {
  const types = { a: { nombre: 'Gasolina', short: 'gasolina' } };
  let saved = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/tipo.json')) return { ok: true, json: async () => types };
      if (init?.method === 'POST') {
        saved = true;
        return { ok: true, json: async () => ({ name: '-key' }) };
      }
      return {
        ok: true,
        json: async () => ({
          tipo: types,
          registro: { a: { fecha: '11/22/2026', km: '100' } },
          mantenimiento: saved ? { a: { tipo: 'gasolina', hoy: '11/22/2026', km: '150' } } : null,
        }),
      };
    }),
  );
  window.history.replaceState({}, '', '/tab1');
  render(<App />);
  await screen.findByText('Sin mantenimientos por kilometraje.');
  fireEvent.click(screen.getByRole('link', { name: 'Nuevo' }));
  await screen.findByRole('option', { name: 'Gasolina' });
  fireEvent.change(screen.getByLabelText('Escoja un tipo'), { target: { value: 'gasolina' } });
  fireEvent.change(screen.getByLabelText('km'), { target: { value: '150' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  await screen.findByText('Mantenimiento guardado.');
  fireEvent.click(screen.getByRole('link', { name: 'Próximo' }));
  await waitFor(() => expect(screen.getByText('50 km')).toBeInTheDocument());
});
