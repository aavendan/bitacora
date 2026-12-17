import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  buildMaintenanceDashboard,
  fetchMaintenanceDashboard,
  fetchMaintenanceTypes,
  formatDate,
  saveMaintenance,
  validateMaintenanceInput,
} from './maintenanceData';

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

  describe('saveMaintenance', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });

    it('posts the local date, type, and supplied values as strings', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 0, 5, 23, 30));
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ name: '-new-key' }) });
      vi.stubGlobal('fetch', fetchMock);
      await saveMaintenance({ tipo: 'aceite', dias: ' 30 ', km: '1000', dolares: ' 0,50 ' });
      expect(fetchMock).toHaveBeenCalledWith('https://bitacora-21-default-rtdb.firebaseio.com/mantenimiento.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo: 'aceite', hoy: '01/05/2026', dias: '30', km: '1000', dolares: '0,50' }),
      });
    });

    it.each([
      [{ tipo: 'aceite', dias: '30', km: '', dolares: '' }, 'dias', '30'],
      [{ tipo: 'aceite', dias: '', km: '1000', dolares: '' }, 'km', '1000'],
      [{ tipo: 'aceite', dias: '', km: '', dolares: '1.50' }, 'dolares', '1.50'],
    ])('posts a record containing only the %s input', async (input, field, value) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 0, 5, 12));
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ name: '-key' }) });
      vi.stubGlobal('fetch', fetchMock);
      await saveMaintenance(input);
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
        tipo: 'aceite',
        hoy: '01/05/2026',
        [field]: value,
      });
    });

    it('omits empty fields and reports failed writes', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403 });
      vi.stubGlobal('fetch', fetchMock);
      await expect(saveMaintenance({ tipo: 'aceite', dias: '', km: '', dolares: '0' })).rejects.toThrow('HTTP 403');
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(
        expect.objectContaining({ tipo: 'aceite', dolares: '0' }),
      );
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('km');
      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('dias');
    });

    it('rejects invalid input and unconfirmed responses', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
      vi.stubGlobal('fetch', fetchMock);
      await expect(saveMaintenance({ tipo: '', dias: '1', km: '', dolares: '' })).rejects.toThrow('Seleccione un tipo');
      await expect(saveMaintenance({ tipo: 'aceite', dias: '', km: '', dolares: '' })).rejects.toThrow('al menos');
      await expect(saveMaintenance({ tipo: 'aceite', dias: '-1', km: '1', dolares: '' })).rejects.toThrow(
        'valor válido',
      );
      expect(fetchMock).not.toHaveBeenCalled();
      await expect(saveMaintenance({ tipo: 'aceite', dias: '1', km: '', dolares: '' })).rejects.toThrow(
        'clave del registro',
      );
      expect(validateMaintenanceInput({ tipo: 'aceite', dias: '1.5', km: '-2', dolares: '1,2,3' })).toEqual({
        dias: expect.any(String),
        km: expect.any(String),
        dolares: expect.any(String),
      });
    });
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

  describe('fetchMaintenanceTypes', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('loads and maps type names and short codes from Firebase', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data.tipo });
      vi.stubGlobal('fetch', fetchMock);
      const signal = new AbortController().signal;
      await expect(fetchMaintenanceTypes(signal)).resolves.toEqual([
        { short: 'aceite', name: 'Cambio de aceite' },
        { short: 'gasolina', name: 'Gasolina' },
      ]);
      expect(fetchMock).toHaveBeenCalledWith('https://bitacora-21-default-rtdb.firebaseio.com/tipo.json', { signal });
    });

    it('handles an empty collection and rejects invalid records', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({ ok: true, json: async () => null })
        .mockResolvedValueOnce({ ok: true, json: async () => ({ a: { nombre: 'Gasolina' } }) });
      vi.stubGlobal('fetch', fetchMock);
      const signal = new AbortController().signal;
      await expect(fetchMaintenanceTypes(signal)).resolves.toEqual([]);
      await expect(fetchMaintenanceTypes(signal)).rejects.toThrow('campo obligatorio inválido');
    });
  });

  it('reports HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    await expect(fetchMaintenanceDashboard(new AbortController().signal)).rejects.toThrow('HTTP 403');
  });
});
