import { afterEach, describe, expect, it, vi } from 'vitest';

import { saveMaintenanceType } from './maintenanceData';

describe('saveMaintenanceType', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('creates a Firebase type with the trimmed name and a lowercase code without spaces', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => null })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ name: '-key' }) });
    vi.stubGlobal('fetch', fetchMock);
    await saveMaintenanceType('  Alineación  y balanceo  ');
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://bitacora-21-default-rtdb.firebaseio.com/tipo.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Alineación  y balanceo', short: 'alineaciónybalanceo' }),
    });
  });

  it('rejects empty names and an existing short code without writing', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ a: { nombre: 'Gasolina', short: 'gasolina' } }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(saveMaintenanceType('   ')).rejects.toThrow('Ingrese un nombre');
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(saveMaintenanceType(' GASO LINA ')).rejects.toThrow('Ya existe');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports read failures, write failures, and missing Firebase keys', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => null })
      .mockResolvedValueOnce({ ok: false, status: 403 })
      .mockResolvedValueOnce({ ok: true, json: async () => null })
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(saveMaintenanceType('Aceite')).rejects.toThrow('HTTP 503');
    await expect(saveMaintenanceType('Aceite')).rejects.toThrow('HTTP 403');
    await expect(saveMaintenanceType('Aceite')).rejects.toThrow('clave del registro');
  });
});
