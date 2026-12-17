import { IonContent, IonPage } from '@ionic/react';
import { useRef, useState, type FormEvent } from 'react';

import AppHeader from '../components/AppHeader';
import '../components/MaintenanceForm.css';

import { saveTrip, validateTripInput, type TripInput } from './maintenanceData';

const emptyForm: TripInput = { fecha: '', km: '' };

const Recorrido: React.FC = () => {
  const [form, setForm] = useState<TripInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const savingRef = useRef(false);
  const validation = validateTripInput(form);
  const canSave = !!form.fecha.trim() && !!form.km.trim() && !Object.values(validation).some(Boolean);

  const updateForm = (field: keyof TripInput, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setError(null);
    setSaved(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await saveTrip(form);
      setForm(emptyForm);
      setSaved(true);
    } catch (reason: unknown) {
      const detail = reason instanceof Error ? reason.message : 'Error desconocido.';
      setError(`No se pudo confirmar el guardado. Verifique la bitácora antes de reintentar. ${detail}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <IonPage className="maintenance-page">
      <AppHeader title="Recorrido" />
      <IonContent className="new-maintenance-content">
        <main className="new-maintenance">
          <h1>Nuevo</h1>
          <form className="new-maintenance-form" onSubmit={handleSubmit}>
            <input
              aria-describedby={validation.fecha ? 'fecha-error' : undefined}
              aria-invalid={!!validation.fecha}
              aria-label="Fecha"
              disabled={saving}
              onChange={(event) => updateForm('fecha', event.target.value)}
              required
              type="date"
              value={form.fecha}
            />
            {validation.fecha && (
              <p className="new-maintenance-error" id="fecha-error">
                {validation.fecha}
              </p>
            )}
            <input
              aria-describedby={validation.km ? 'recorrido-km-error' : undefined}
              aria-invalid={!!validation.km}
              aria-label="km"
              disabled={saving}
              inputMode="numeric"
              onChange={(event) => updateForm('km', event.target.value)}
              placeholder="km"
              required
              type="text"
              value={form.km}
            />
            {validation.km && (
              <p className="new-maintenance-error" id="recorrido-km-error">
                {validation.km}
              </p>
            )}
            <button disabled={!canSave || saving} type="submit">
              {saving ? 'GUARDANDO…' : 'GUARDAR'}
            </button>
            {error && (
              <p className="new-maintenance-error" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p className="new-maintenance-message" role="status">
                Recorrido guardado.
              </p>
            )}
          </form>
        </main>
      </IonContent>
    </IonPage>
  );
};

export default Recorrido;
