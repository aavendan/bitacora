import { IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/react';
import { ellipsisVertical } from 'ionicons/icons';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import './MaintenanceHeader.css';

interface AppHeaderProps {
  title: string;
  children?: ReactNode;
}

const AppHeader: React.FC<AppHeaderProps> = ({ title, children }) => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLAnchorElement>('[role="menuitem"]')?.focus();
    const closeOutsideMenu = (event: PointerEvent | FocusEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target) &&
        !buttonRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        const items = Array.from(menuRef.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]') ?? []);
        if (!items.length) return;
        const index = items.findIndex((item) => item === document.activeElement);
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : event.key === 'ArrowDown'
                ? (index + 1) % items.length
                : index < 0
                  ? items.length - 1
                  : (index - 1 + items.length) % items.length;
        event.preventDefault();
        items[next].focus();
      }
    };
    document.addEventListener('pointerdown', closeOutsideMenu);
    document.addEventListener('focusin', closeOutsideMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutsideMenu);
      document.removeEventListener('focusin', closeOutsideMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <IonHeader className="maintenance-header">
      <IonToolbar>
        <button
          aria-controls={menuId}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="Más opciones"
          className="maintenance-menu"
          onClick={() => setOpen((previous) => !previous)}
          ref={buttonRef}
          slot="start"
          type="button"
        >
          <IonIcon aria-hidden="true" icon={ellipsisVertical} />
        </button>
        <IonTitle>{title}</IonTitle>
      </IonToolbar>
      {open && (
        <div aria-label="Navegación principal" className="main-menu" id={menuId} ref={menuRef} role="menu">
          <Link onClick={() => setOpen(false)} role="menuitem" to="/tab1">
            Mantenimiento
          </Link>
          <Link onClick={() => setOpen(false)} role="menuitem" to="/bitacora">
            Bitácora
          </Link>
          <Link onClick={() => setOpen(false)} role="menuitem" to="/recorrido">
            Recorrido
          </Link>
        </div>
      )}
      {children && <div onClick={() => setOpen(false)}>{children}</div>}
    </IonHeader>
  );
};

export default AppHeader;
