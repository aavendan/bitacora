const DATABASE_URL = 'https://bitacora-21-default-rtdb.firebaseio.com';
const DAY_MS = 24 * 60 * 60 * 1000;

interface DatedRecord {
  id: string;
  date: number;
}

export interface Trip extends DatedRecord {
  km: number;
}

interface Maintenance extends DatedRecord {
  type: string;
  km?: number;
  dollars?: string;
}

export interface MaintenanceType {
  short: string;
  name: string;
}

export interface MaintenanceInput {
  tipo: string;
  dias: string;
  km: string;
  dolares: string;
}

export interface TripInput {
  fecha: string;
  km: string;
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

function parseMaintenanceTypes(value: unknown): MaintenanceType[] {
  return collection(value).map(([, item]) => {
    const record = object(item);
    return { short: text(record.short), name: text(record.nombre) };
  });
}

function parseTrips(value: unknown): Trip[] {
  return collection(value).map(([id, item]) => {
    const record = object(item);
    return { id, date: dateValue(record.fecha), km: kilometers(record.km) };
  });
}

function dateTimestamp(year: number, month: number, day: number): number | null {
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return null;
  }
  return timestamp;
}

function dateValue(value: unknown): number {
  const date = text(value);
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  const timestamp = match ? dateTimestamp(Number(match[3]), Number(match[1]), Number(match[2])) : null;
  if (timestamp === null) {
    throw new Error(`Fecha inválida en la bitácora: ${date}`);
  }
  return timestamp;
}

function tripDate(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match || dateTimestamp(Number(match[1]), Number(match[2]), Number(match[3])) === null) return null;
  return `${match[2]}/${match[3]}/${match[1]}`;
}

function isNonNegativeInteger(value: string): boolean {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
}

function isAmount(value: string): boolean {
  return /^\d+(?:[,.]\d+)?$/.test(value);
}

function kilometers(value: unknown): number {
  const km = text(value);
  if (!isNonNegativeInteger(km)) {
    throw new Error(`Kilometraje inválido en la bitácora: ${km}`);
  }
  return Number(km);
}

function amount(value: unknown): string {
  const dollars = text(value);
  if (!isAmount(dollars)) {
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
  const types = parseMaintenanceTypes(root.tipo);
  const names = new Map(types.map(({ short, name }) => [short, name]));
  const trips = parseTrips(root.registro);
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

async function fetchDatabase(path: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${DATABASE_URL}/${path}.json`, { signal });
  if (!response.ok) {
    throw new Error(`No se pudo consultar la bitácora (HTTP ${response.status}).`);
  }
  return response.json();
}

export async function fetchMaintenanceDashboard(signal: AbortSignal): Promise<MaintenanceDashboard> {
  return buildMaintenanceDashboard(await fetchDatabase('', signal));
}

export async function fetchMaintenanceTypes(signal?: AbortSignal): Promise<MaintenanceType[]> {
  return parseMaintenanceTypes(await fetchDatabase('tipo', signal));
}

export async function fetchTrips(signal: AbortSignal): Promise<Trip[]> {
  const trips = parseTrips(await fetchDatabase('registro', signal));
  return trips.sort((a, b) => b.date - a.date || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

async function createDatabaseRecord(path: string, record: object): Promise<void> {
  const response = await fetch(`${DATABASE_URL}/${path}.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  });
  if (!response.ok) {
    throw new Error(`Firebase respondió HTTP ${response.status}.`);
  }
  const result: unknown = await response.json();
  const key = object(result).name;
  if (typeof key !== 'string' || !key.trim()) {
    throw new Error('Firebase no devolvió la clave del registro.');
  }
}

export async function saveMaintenanceType(name: string): Promise<void> {
  const nombre = name.trim().normalize('NFC');
  if (!nombre) {
    throw new Error('Ingrese un nombre para el tipo.');
  }
  const short = nombre.toLowerCase().replace(/\s+/g, '');
  const types = await fetchMaintenanceTypes();
  if (types.some((type) => type.short.normalize('NFC').toLowerCase() === short)) {
    throw new Error('Ya existe un tipo con ese nombre o código.');
  }
  await createDatabaseRecord('tipo', { nombre, short });
}

export function validateTripInput(input: TripInput): { fecha: string | null; km: string | null } {
  const fecha = input.fecha.trim();
  const km = input.km.trim();
  return {
    fecha: fecha && !tripDate(fecha) ? 'Seleccione una fecha válida.' : null,
    km: km && !isNonNegativeInteger(km) ? 'Ingrese un kilometraje entero no negativo.' : null,
  };
}

export async function saveTrip(input: TripInput): Promise<void> {
  const fecha = tripDate(input.fecha.trim());
  const km = input.km.trim();
  if (!fecha || !km || Object.values(validateTripInput(input)).some(Boolean)) {
    throw new Error('Seleccione una fecha e ingrese un kilometraje válido.');
  }
  await createDatabaseRecord('registro', { fecha, km });
}

export function validateMaintenanceInput(input: MaintenanceInput): {
  dias: string | null;
  km: string | null;
  dolares: string | null;
} {
  const dias = input.dias.trim();
  const km = input.km.trim();
  const dolares = input.dolares.trim();
  return {
    dias: dias && !isNonNegativeInteger(dias) ? 'Ingrese un número entero no negativo.' : null,
    km: km && !isNonNegativeInteger(km) ? 'Ingrese un kilometraje entero no negativo.' : null,
    dolares: dolares && !isAmount(dolares) ? 'Ingrese un importe no negativo válido.' : null,
  };
}

export async function saveMaintenance(input: MaintenanceInput): Promise<void> {
  const { tipo, dias, km, dolares } = {
    tipo: input.tipo.trim(),
    dias: input.dias.trim(),
    km: input.km.trim(),
    dolares: input.dolares.trim(),
  };
  if (!tipo || !(dias || km || dolares) || Object.values(validateMaintenanceInput(input)).some(Boolean)) {
    throw new Error('Seleccione un tipo e ingrese al menos un valor válido.');
  }
  const now = new Date();
  const hoy = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}/${now.getFullYear()}`;
  const record = {
    tipo,
    hoy,
    ...(dias && { dias }),
    ...(km && { km }),
    ...(dolares && { dolares }),
  };
  await createDatabaseRecord('mantenimiento', record);
}
