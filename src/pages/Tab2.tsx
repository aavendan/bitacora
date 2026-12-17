import { IonContent, IonPage } from '@ionic/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';

import MaintenanceHeader from '../components/MaintenanceHeader';
import '../components/MaintenanceForm.css';

import {
  fetchMaintenanceTypes,
  saveMaintenance,
  validateMaintenanceInput,
  type MaintenanceInput,
  type MaintenanceType,
} from './maintenanceData';
import './Tab2.css';

const emptyForm: MaintenanceInput = { tipo: '', dias: '', km: '', dolares: '' };

const Tab2: React.FC = () => {
  const [types, setTypes] = useState<MaintenanceType[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<MaintenanceInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const savingRef = useRef(false);
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== '/tab2' && location.pathname !== '/') return;
    const controller = new AbortController();
    fetchMaintenanceTypes(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setTypes(result);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setTypes(null);
          setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los tipos.');
        }
      });
    return () => controller.abort();
  }, [attempt, location.key, location.pathname]);

  const retry = () => {
    setError(null);
    setTypes(null);
    setAttempt((previous) => previous + 1);
  };

  const validation = validateMaintenanceInput(form);
  const canSave =
    !!types?.some(({ short }) => short === form.tipo) &&
    [form.dias, form.km, form.dolares].some((value) => value.trim() !== '') &&
    !Object.values(validation).some(Boolean);

  const updateForm = (field: keyof MaintenanceInput, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setSaveError(null);
    setSaved(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      await saveMaintenance(form);
      setForm(emptyForm);
      setSaved(true);
    } catch (reason: unknown) {
      const detail = reason instanceof Error ? reason.message : 'Error desconocido.';
      setSaveError(`No se pudo confirmar el guardado. Verifique la bitácora antes de reintentar. ${detail}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <IonPage className="maintenance-page">
      <MaintenanceHeader active="nuevo" />
      <IonContent className="new-maintenance-content">
        <main className="new-maintenance">
          <h1>Nuevo</h1>
          <form className="new-maintenance-form" onSubmit={handleSubmit}>
            <select
              aria-label="Escoja un tipo"
              disabled={!types?.length || saving}
              name="tipo"
              onChange={(event) => updateForm('tipo', event.target.value)}
              required
              value={form.tipo}
            >
              <option disabled value="">
                Escoja un tipo *
              </option>
              {types?.map(({ short, name }) => (
                <option key={short} value={short}>
                  {name}
                </option>
              ))}
            </select>
            {error ? (
              <div className="new-maintenance-message" role="alert">
                <p>Error al cargar los tipos: {error}</p>
                <button className="retry-types" onClick={retry} type="button">
                  Reintentar
                </button>
              </div>
            ) : !types ? (
              <p className="new-maintenance-message" role="status">
                Cargando tipos…
              </p>
            ) : types.length === 0 ? (
              <p className="new-maintenance-message" role="status">
                No hay tipos disponibles.
              </p>
            ) : null}
            <input
              aria-describedby={validation.dias ? 'dias-error' : undefined}
              aria-invalid={!!validation.dias}
              aria-label="días"
              disabled={saving}
              inputMode="numeric"
              onChange={(event) => updateForm('dias', event.target.value)}
              placeholder="días"
              type="text"
              value={form.dias}
            />
            {validation.dias && (
              <p className="new-maintenance-error" id="dias-error">
                {validation.dias}
              </p>
            )}
            <input
              aria-describedby={validation.km ? 'km-error' : undefined}
              aria-invalid={!!validation.km}
              aria-label="km"
              disabled={saving}
              inputMode="numeric"
              onChange={(event) => updateForm('km', event.target.value)}
              placeholder="km"
              type="text"
              value={form.km}
            />
            {validation.km && (
              <p className="new-maintenance-error" id="km-error">
                {validation.km}
              </p>
            )}
            <input
              aria-describedby={validation.dolares ? 'dolares-error' : undefined}
              aria-invalid={!!validation.dolares}
              aria-label="dólares"
              disabled={saving}
              inputMode="decimal"
              onChange={(event) => updateForm('dolares', event.target.value)}
              placeholder="dólares"
              type="text"
              value={form.dolares}
            />
            {validation.dolares && (
              <p className="new-maintenance-error" id="dolares-error">
                {validation.dolares}
              </p>
            )}
            <button disabled={!canSave || saving} type="submit">
              {saving ? 'GUARDANDO…' : 'GUARDAR'}
            </button>
            {saveError && (
              <p className="new-maintenance-error" role="alert">
                {saveError}
              </p>
            )}
            {saved && (
              <p className="new-maintenance-message" role="status">
                Mantenimiento guardado.
              </p>
            )}
          </form>
        </main>
      </IonContent>
    </IonPage>
  );
};

export default Tab2;
