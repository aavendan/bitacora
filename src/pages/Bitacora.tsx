import { IonButton, IonContent, IonIcon, IonPage } from '@ionic/react';
import { chevronBack, chevronForward, playSkipBackOutline, playSkipForwardOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import AppHeader from '../components/AppHeader';
import '../components/MaintenanceForm.css';

import { fetchTrips, formatDate, type Trip } from './maintenanceData';
import './Bitacora.css';

const PAGE_SIZE = 6;

const Bitacora: React.FC = () => {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== '/bitacora' && location.pathname !== '/') return;
    const controller = new AbortController();
    fetchTrips(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setTrips(result);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'No se pudo cargar la bitácora.');
        }
      });
    return () => controller.abort();
  }, [attempt, location.key, location.pathname]);

  const months = Array.from(new Set((trips ?? []).map((trip) => new Date(trip.date).toISOString().slice(0, 7))));
  const selectedMonth = months.includes(month) ? month : '';
  const filtered = (trips ?? []).filter(
    (trip) => !selectedMonth || new Date(trip.date).toISOString().startsWith(selectedMonth),
  );
  const lastPage = Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const first = currentPage * PAGE_SIZE;
  const pageTrips = filtered.slice(first, first + PAGE_SIZE);
  const distance = filtered.length ? filtered[0].km - filtered[filtered.length - 1].km : 0;
  const monthFormatter = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <IonPage className="maintenance-page">
      <AppHeader title="Bitácora" />
      <IonContent className="logbook-content">
        <main className="logbook">
          <div className="new-maintenance-form logbook-filter">
            <select
              aria-label="Mes"
              disabled={!trips?.length}
              onChange={(event) => {
                setMonth(event.target.value);
                setPage(0);
              }}
              value={selectedMonth}
            >
              <option value="">Mes:</option>
              {months.map((value) => (
                <option key={value} value={value}>
                  {monthFormatter.format(new Date(`${value}-01T00:00:00Z`))}
                </option>
              ))}
            </select>
          </div>

          {error ? (
            <section className="logbook-message" role="alert">
              <p>Error al cargar la bitácora: {error}</p>
              <IonButton
                onClick={() => {
                  setError(null);
                  setTrips(null);
                  setAttempt((previous) => previous + 1);
                }}
              >
                Reintentar
              </IonButton>
            </section>
          ) : !trips ? (
            <p className="logbook-message" role="status">
              Cargando bitácora…
            </p>
          ) : (
            <>
              <div className="logbook-table-card">
                <table className="logbook-table">
                  <thead>
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">Km</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageTrips.map((trip) => (
                      <tr key={trip.id}>
                        <td>{formatDate(trip.date)}</td>
                        <td>{trip.km}</td>
                      </tr>
                    ))}
                    {!pageTrips.length && (
                      <tr>
                        <td colSpan={2}>Sin recorridos registrados.</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>{filtered.length} días</td>
                      <td>{distance} kms</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div aria-label="Paginación" className="logbook-pagination">
                <span aria-live="polite">
                  {filtered.length ? first + 1 : 0} – {Math.min(first + PAGE_SIZE, filtered.length)} of{' '}
                  {filtered.length}
                </span>
                <button
                  aria-label="Primera página"
                  disabled={currentPage === 0}
                  onClick={() => setPage(0)}
                  type="button"
                >
                  <IonIcon aria-hidden="true" icon={playSkipBackOutline} />
                </button>
                <button
                  aria-label="Página anterior"
                  disabled={currentPage === 0}
                  onClick={() => setPage(currentPage - 1)}
                  type="button"
                >
                  <IonIcon aria-hidden="true" icon={chevronBack} />
                </button>
                <button
                  aria-label="Página siguiente"
                  disabled={currentPage === lastPage}
                  onClick={() => setPage(currentPage + 1)}
                  type="button"
                >
                  <IonIcon aria-hidden="true" icon={chevronForward} />
                </button>
                <button
                  aria-label="Última página"
                  disabled={currentPage === lastPage}
                  onClick={() => setPage(lastPage)}
                  type="button"
                >
                  <IonIcon aria-hidden="true" icon={playSkipForwardOutline} />
                </button>
              </div>
              <p className="logbook-page-size">Registros por página {PAGE_SIZE}</p>
            </>
          )}
        </main>
      </IonContent>
    </IonPage>
  );
};

export default Bitacora;
