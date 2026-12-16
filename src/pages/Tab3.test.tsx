import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

import App from '../App';

import Tab3 from './Tab3';

afterEach(() => vi.unstubAllGlobals());

it('enables saving only for a name and prevents duplicate submissions while saving', async () => {
  let resolveSave: ((response: { ok: boolean; json: () => Promise<{ name: string }> }) => void) | undefined;
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => null })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );
  vi.stubGlobal('fetch', fetchMock);
  render(<Tab3 />, { wrapper: MemoryRouter });

  const name = screen.getByLabelText('Nombre');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  fireEvent.change(name, { target: { value: '  ' } });
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
  fireEvent.change(name, { target: { value: 'Revisión general' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(screen.getByRole('button', { name: 'GUARDANDO…' })).toBeDisabled();
  expect(name).toBeDisabled();
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  resolveSave?.({ ok: true, json: async () => ({ name: '-key' }) });
  expect(await screen.findByText('Tipo guardado.')).toBeInTheDocument();
  expect(name).toHaveValue('');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeDisabled();
});

it('shows a duplicate error, preserves the name, and permits retrying a failed write', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ a: { nombre: 'Gasolina', short: 'gasolina' } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => null })
    .mockResolvedValueOnce({ ok: false, status: 403 });
  vi.stubGlobal('fetch', fetchMock);
  render(<Tab3 />, { wrapper: MemoryRouter });
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Gasolina' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe');
  expect(fetchMock).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Aceite' } });
  fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 403');
  expect(screen.getByLabelText('Nombre')).toHaveValue('Aceite');
  expect(screen.getByRole('button', { name: 'GUARDAR' })).toBeEnabled();
});

it('refreshes Nuevo with the saved type when returning from Tipo', async () => {
  let created = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        created = true;
        return { ok: true, json: async () => ({ name: '-key' }) };
      }
      return {
        ok: true,
        json: async () => ({
          a: { nombre: 'Gasolina', short: 'gasolina' },
          ...(created && { b: { nombre: 'Revisión general', short: 'revisióngeneral' } }),
        }),
      };
    }),
  );
  window.history.replaceState({}, '', '/tab2');
  render(<App />);
  await screen.findByRole('option', { name: 'Gasolina' });
  fireEvent.click(screen.getByRole('link', { name: 'Tipo' }));
  fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: 'Revisión general' } });
  fireEvent.click(await screen.findByRole('button', { name: 'GUARDAR' }));
  await screen.findByText('Tipo guardado.');
  fireEvent.click(screen.getByRole('link', { name: 'Nuevo' }));
  expect(await screen.findByRole('option', { name: 'Revisión general' })).toHaveValue('revisióngeneral');
});
