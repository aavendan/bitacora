import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildMaintenanceDashboard, fetchMaintenanceDashboard, formatDate } from './maintenanceData';

const data = {
  registro: {
    z: { fecha: '11/19/2026', km: '363000' },
    a: { fecha: '11/22/2026', km: '364096' },
  },
  tipo: {
    a: { nombre: 'Cambio de aceite', short: 'aceite' },
    b: { nombre: 'Gasolina', short: 'gasolina' },
  },
  mantenimiento: {
    z: { hoy: '01/01/2022', km: '100', tipo: 'aceite' },
    a: { hoy: '08/26/2026', km: '364336', tipo: 'aceite' },
    b: { hoy: '08/26/2026', km: '364500', tipo: 'aceite' },
    c: { hoy: '11/14/2026', dolares: '20,50', tipo: 'gasolina' },
    d: { hoy: '10/01/2026', dolares: '10', tipo: 'gasolina' },
    e: { hoy: '11/15/2026', tipo: 'gasolina' },
  },
};

describe('buildMaintenanceDashboard', () => {
  it('uses the latest dates and matching types, independently for mileage and expenses', () => {
    const result = buildMaintenanceDashboard(data, new Date(2026, 11, 15, 23));
    expect(result.lastTrip?.km).toBe(364096);
    expect(formatDate(result.lastTrip!.date)).toBe('Nov 22, 2026');
    expect(result.mileageItems).toEqual([{ type: 'aceite', name: 'Cambio de aceite', km: 364500, difference: 404 }]);
    expect(result.expenseItems).toEqual([
      { type: 'gasolina', name: 'Gasolina', date: Date.UTC(2026, 10, 14), dollars: '20,50', days: 31 },
    ]);
  });

  it('handles empty collections and mileage with no trip', () => {
    expect(buildMaintenanceDashboard(null)).toEqual({ lastTrip: null, mileageItems: [], expenseItems: [] });
    const result = buildMaintenanceDashboard({ ...data, registro: null });
    expect(result.mileageItems[0].difference).toBeNull();
  });

  it('reports malformed records and unknown types', () => {
    expect(() => buildMaintenanceDashboard({ registro: { a: { fecha: '02/30/2026', km: '1' } } })).toThrow(
      'Fecha inválida',
    );
    expect(() => buildMaintenanceDashboard({ mantenimiento: { a: { hoy: '01/01/2026', tipo: 'otro' } } })).toThrow(
      'No se encontró el nombre',
    );
  });
});

describe('fetchMaintenanceDashboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the Firebase endpoint and transforms its response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data });
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    const result = await fetchMaintenanceDashboard(controller.signal);
    expect(fetchMock).toHaveBeenCalledWith('https://bitacora-21-default-rtdb.firebaseio.com/.json', {
      signal: controller.signal,
    });
    expect(result.lastTrip?.km).toBe(364096);
  });

  it('reports HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    await expect(fetchMaintenanceDashboard(new AbortController().signal)).rejects.toThrow('HTTP 403');
  });
});
