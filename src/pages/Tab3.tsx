import { IonContent, IonPage } from '@ionic/react';
import { useRef, useState, type FormEvent } from 'react';

import MaintenanceHeader from '../components/MaintenanceHeader';
import '../components/MaintenanceForm.css';

import { saveMaintenanceType } from './maintenanceData';

const Tab3: React.FC = () => {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const savingRef = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await saveMaintenanceType(name);
      setName('');
      setSaved(true);
    } catch (reason: unknown) {
      const detail = reason instanceof Error ? reason.message : 'Error desconocido.';
      setError(
        `No se pudo guardar el tipo. Si se interrumpió la conexión, verifique la lista antes de reintentar. ${detail}`,
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <IonPage className="maintenance-page">
      <MaintenanceHeader active="tipo" />
      <IonContent className="new-maintenance-content">
        <main className="new-maintenance">
          <h1>Tipo</h1>
          <form className="new-maintenance-form" onSubmit={handleSubmit}>
            <input
              aria-label="Nombre"
              disabled={saving}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
                setSaved(false);
              }}
              placeholder="Nombre"
              required
              type="text"
              value={name}
            />
            <button disabled={!name.trim() || saving} type="submit">
              {saving ? 'GUARDANDO…' : 'GUARDAR'}
            </button>
            {error && (
              <p className="new-maintenance-error" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p className="new-maintenance-message" role="status">
                Tipo guardado.
              </p>
            )}
          </form>
        </main>
      </IonContent>
    </IonPage>
  );
};

export default Tab3;
