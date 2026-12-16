const DATABASE_URL = 'https://bitacora-21-default-rtdb.firebaseio.com/.json';
const DAY_MS = 24 * 60 * 60 * 1000;

interface DatedRecord {
  id: string;
  date: number;
}

interface Trip extends DatedRecord {
  km: number;
}

interface Maintenance extends DatedRecord {
  type: string;
  km?: number;
  dollars?: string;
}

interface MaintenanceType {
  short: string;
  name: string;
}

export interface MaintenanceDashboard {
  lastTrip: Trip | null;
  mileageItems: { type: string; name: string; km: number; difference: number | null }[];
  expenseItems: { type: string; name: string; date: number; dollars: string; days: number }[];
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('La respuesta de la bitácora tiene un formato inesperado.');
  }
  return value as Record<string, unknown>;
}

function collection(value: unknown): [string, unknown][] {
  return value == null ? [] : Object.entries(object(value));
}

function text(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('La bitácora contiene un campo obligatorio inválido.');
  }
  return value.trim();
}

function dateValue(value: unknown): number {
  const date = text(value);
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  if (!match) {
    throw new Error(`Fecha inválida en la bitácora: ${date}`);
  }
  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error(`Fecha inválida en la bitácora: ${date}`);
  }
  return timestamp;
}

function kilometers(value: unknown): number {
  const km = text(value);
  if (!/^\d+$/.test(km) || !Number.isSafeInteger(Number(km))) {
    throw new Error(`Kilometraje inválido en la bitácora: ${km}`);
  }
  return Number(km);
}

function amount(value: unknown): string {
  const dollars = text(value);
  if (!/^\d+(?:[,.]\d+)?$/.test(dollars)) {
    throw new Error(`Importe inválido en la bitácora: ${dollars}`);
  }
  return dollars;
}

function isLater(candidate: DatedRecord, current: DatedRecord | undefined): boolean {
  return !current || candidate.date > current.date || (candidate.date === current.date && candidate.id > current.id);
}

export function formatDate(date: number): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function buildMaintenanceDashboard(value: unknown, now = new Date()): MaintenanceDashboard {
  const root = value === null ? {} : object(value);
  const types: MaintenanceType[] = collection(root.tipo).map(([, item]) => {
    const record = object(item);
    return { short: text(record.short), name: text(record.nombre) };
  });
  const names = new Map(types.map(({ short, name }) => [short, name]));
  const trips: Trip[] = collection(root.registro).map(([id, item]) => {
    const record = object(item);
    return { id, date: dateValue(record.fecha), km: kilometers(record.km) };
  });
  const maintenance: Maintenance[] = collection(root.mantenimiento).map(([id, item]) => {
    const record = object(item);
    return {
      id,
      date: dateValue(record.hoy),
      type: text(record.tipo),
      km: record.km == null ? undefined : kilometers(record.km),
      dollars: record.dolares == null ? undefined : amount(record.dolares),
    };
  });

  const lastTrip = trips.reduce<Trip | undefined>((latest, trip) => (isLater(trip, latest) ? trip : latest), undefined);
  const mileage = new Map<string, Maintenance>();
  const expenses = new Map<string, Maintenance>();
  for (const item of maintenance) {
    if (!names.has(item.type)) {
      throw new Error(`No se encontró el nombre del tipo de mantenimiento: ${item.type}`);
    }
    if (item.km !== undefined && isLater(item, mileage.get(item.type))) {
      mileage.set(item.type, item);
    }
    if (item.dollars !== undefined && isLater(item, expenses.get(item.type))) {
      expenses.set(item.type, item);
    }
  }

  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    lastTrip: lastTrip ?? null,
    mileageItems: types.flatMap(({ short, name }) => {
      const item = mileage.get(short);
      if (!item || item.km === undefined) return [];
      return [{ type: short, name, km: item.km, difference: lastTrip ? item.km - lastTrip.km : null }];
    }),
    expenseItems: types.flatMap(({ short, name }) => {
      const item = expenses.get(short);
      if (!item || item.dollars === undefined) return [];
      return [{ type: short, name, date: item.date, dollars: item.dollars, days: (today - item.date) / DAY_MS }];
    }),
  };
}

export async function fetchMaintenanceDashboard(signal: AbortSignal): Promise<MaintenanceDashboard> {
  const response = await fetch(DATABASE_URL, { signal });
  if (!response.ok) {
    throw new Error(`No se pudo consultar la bitácora (HTTP ${response.status}).`);
  }
  const data: unknown = await response.json();
  return buildMaintenanceDashboard(data);
}
