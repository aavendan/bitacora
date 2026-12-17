import { Link } from 'react-router-dom';

import AppHeader from './AppHeader';

interface MaintenanceHeaderProps {
  active: 'proximo' | 'nuevo' | 'tipo';
}

const MaintenanceHeader: React.FC<MaintenanceHeaderProps> = ({ active }) => (
  <AppHeader title="Mantenimiento">
    <nav aria-label="Secciones de mantenimiento" className="maintenance-tabs">
      <Link aria-current={active === 'proximo' ? 'page' : undefined} className="maintenance-tab" to="/tab1">
        Próximo
      </Link>
      <Link aria-current={active === 'nuevo' ? 'page' : undefined} className="maintenance-tab" to="/tab2">
        Nuevo
      </Link>
      <Link aria-current={active === 'tipo' ? 'page' : undefined} className="maintenance-tab" to="/tab3">
        Tipo
      </Link>
    </nav>
  </AppHeader>
);

export default MaintenanceHeader;
