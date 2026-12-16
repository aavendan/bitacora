import { IonButton, IonContent, IonPage } from '@ionic/react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import MaintenanceHeader from '../components/MaintenanceHeader';

import { fetchMaintenanceDashboard, formatDate, type MaintenanceDashboard } from './maintenanceData';
import './Tab1.css';

const Tab1: React.FC = () => {
  const [dashboard, setDashboard] = useState<MaintenanceDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== '/tab1' && location.pathname !== '/') return;
    const controller = new AbortController();
    fetchMaintenanceDashboard(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setDashboard(result);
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

  const retry = () => {
    setError(null);
    setAttempt((previous) => previous + 1);
  };

  return (
    <IonPage className="maintenance-page">
      <MaintenanceHeader active="proximo" />

      <IonContent className="maintenance-content">
        <main className="maintenance-dashboard">
          {error ? (
            <section className="dashboard-message" role="alert">
              <p>Error al cargar la bitácora: {error}</p>
              <IonButton onClick={retry}>Reintentar</IonButton>
            </section>
          ) : !dashboard ? (
            <p className="dashboard-message" role="status">
              Cargando bitácora…
            </p>
          ) : (
            <>
              <section aria-labelledby="last-visit-title" className="last-visit card">
                <p className="card-eyebrow">Bitácora</p>
                <h1 id="last-visit-title">Último recorrido</h1>
                <dl className="visit-details">
                  <div>
                    <dt>Día:</dt>
                    <dd>{dashboard.lastTrip ? formatDate(dashboard.lastTrip.date) : 'Sin datos'}</dd>
                  </div>
                  <div>
                    <dt>Kilometraje:</dt>
                    <dd>{dashboard.lastTrip ? `${dashboard.lastTrip.km} km` : 'Sin datos'}</dd>
                  </div>
                </dl>
              </section>

              <section aria-label="Próximo mantenimiento" className="table-card">
                <table className="maintenance-table">
                  <colgroup>
                    <col className="maintenance-name-column" />
                    <col className="maintenance-km-column" />
                    <col className="maintenance-difference-column" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th aria-label="Mantenimiento" scope="col"></th>
                      <th scope="col">Km</th>
                      <th scope="col">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.mileageItems.map(({ type, name, km, difference }) => (
                      <tr key={type}>
                        <td>{name}</td>
                        <td>{km}</td>
                        <td>{difference === null ? 'Sin datos' : `${difference} km`}</td>
                      </tr>
                    ))}
                    {dashboard.mileageItems.length === 0 && (
                      <tr>
                        <td colSpan={3}>Sin mantenimientos por kilometraje.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>

              <section aria-label="Gastos recientes" className="table-card">
                <table className="maintenance-table expense-table">
                  <colgroup>
                    <col className="expense-name-column" />
                    <col className="expense-date-column" />
                    <col className="expense-dollars-column" />
                    <col className="expense-days-column" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th aria-label="Gasto" scope="col"></th>
                      <th scope="col">Última fecha</th>
                      <th scope="col">Dólares</th>
                      <th scope="col">Día(s)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.expenseItems.map(({ type, name, date, dollars, days }) => (
                      <tr key={type}>
                        <td>{name}</td>
                        <td>{formatDate(date)}</td>
                        <td>${dollars}</td>
                        <td>{days}</td>
                      </tr>
                    ))}
                    {dashboard.expenseItems.length === 0 && (
                      <tr>
                        <td colSpan={4}>Sin gastos registrados.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>
            </>
          )}
        </main>
      </IonContent>
    </IonPage>
  );
};

export default Tab1;
