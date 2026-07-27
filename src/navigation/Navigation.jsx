import { useState, useEffect, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  House,
  PencilSimple,
  SquaresFour,
  ChatCircleText,
  UsersThree,
  BookOpen,
  CalendarCheck,
  Calendar,
  Gear,
  Bell,
  List,
  X,
  Smiley,
  CalendarBlank,
  FileText,
  Table,
  CheckSquare,
  Upload,
  Broadcast,
  CaretDown,
  CaretRight,
  SignOut,
  ChartBar,
  ChartLine,
} from '@phosphor-icons/react';
import { useAppContext } from '../context/AppContext.jsx';
import { useAvisos } from '../hooks/useAvisos.js';
import { useStudentAlerts } from '../hooks/useStudentAlerts.js';
import { useAuth } from '../hooks/useAuth.js';
import { AvisoBadge } from '../components/avisos';
import { db } from '../data/db.js';
import Logo from '../components/common/Logo.jsx';
import styles from './Navigation.module.css';

// ─── 2.1: NAV_SECTIONS — agrupación lógica de navegación ───
const NAV_SECTIONS = [
  {
    id: 'diario',
    label: 'Día a día',
    items: [
      { path: '/', label: 'Inicio', Icon: House },
      { path: '/asistencia', label: 'Asistencia', Icon: CalendarCheck },
      { path: '/conducta', label: 'Conducta', Icon: Smiley },
      { path: '/clase-vivo', label: 'Clase en Vivo', Icon: Broadcast },
    ],
  },
  {
    id: 'planificacion',
    label: 'Planificación',
    items: [
      { path: '/planeacion', label: 'Planeación', Icon: CalendarBlank },
      { path: '/calendario', label: 'Calendario', Icon: Calendar },
      { path: '/rubricas', label: 'Rúbricas', Icon: Table },
      { path: '/listas-cotejo', label: 'Listas de Cotejo', Icon: CheckSquare },
    ],
  },
  {
    id: 'reportes',
    label: 'Reportes',
    items: [
      { path: '/calificaciones', label: 'Calificaciones', Icon: PencilSimple },
      { path: '/analisis', label: 'Análisis', Icon: ChartLine, hasAlertBadge: true },
      { path: '/mapa-calor', label: 'Mapa de Calor', Icon: SquaresFour },
      { path: '/reportes', label: 'Reportes Visuales', Icon: ChartBar },
      { path: '/reportes-padres', label: 'Reportes Padres', Icon: FileText },
      { path: '/retroalimentacion', label: 'Retroalimentación', Icon: ChatCircleText },
    ],
  },
  {
    id: 'gestion',
    label: 'Gestión',
    items: [
      { path: '/configuracion', label: 'Grupos', Icon: UsersThree },
      { path: '/temas', label: 'Temas', Icon: BookOpen },
      { path: '/calendario?tab=avisos', label: 'Avisos', Icon: Bell, hasBadge: true },
      { path: '/importacion', label: 'Importar Listado', Icon: Upload },
      { path: '/configuracion', label: 'Configuración', Icon: Gear },
    ],
  },
];

// Items fijos del bottom tab (mobile)
const BOTTOM_TAB_ITEMS = [
  { path: '/', label: 'Inicio', Icon: House },
  { path: '/calificaciones', label: 'Calificaciones', Icon: PencilSimple },
  { path: '/asistencia', label: 'Asistencia', Icon: CalendarCheck },
  { path: '/calendario', label: 'Calendario', Icon: Calendar },
];

// ─── 2.3: localStorage key para persistencia del estado colapsado ───
const STORAGE_KEY = 'nav_collapsed_sections';

function getInitialCollapsed() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {
    // Si no se puede leer, iniciar sin secciones colapsadas
  }
  return [];
}

// ─── 2.2: Componente NavSection con chevron colapsable ───
function NavSection({ section, collapsed, onToggle, noLeidos, alertCount, onNavClick }) {
  const isCollapsed = collapsed.includes(section.id);

  return (
    <li className={styles.navSection}>
      <button
        className={styles.navSectionHeader}
        onClick={() => onToggle(section.id)}
        aria-expanded={!isCollapsed}
        aria-controls={`nav-section-${section.id}`}
      >
        <span className={styles.navSectionChevron} aria-hidden="true">
          {isCollapsed ? (
            <CaretRight size={14} weight="bold" />
          ) : (
            <CaretDown size={14} weight="bold" />
          )}
        </span>
        <span className={styles.navSectionLabel}>{section.label}</span>
      </button>
      <ul
        id={`nav-section-${section.id}`}
        className={`${styles.navSectionItems} ${isCollapsed ? styles.navSectionCollapsed : ''}`}
      >
        {section.items.map(({ path, label, Icon, hasBadge, hasAlertBadge }) => (
          <li key={path}>
            <NavLink
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `${styles.sidebarLink} ${isActive ? styles.active : ''}`
              }
              onClick={onNavClick}
            >
              <span className={styles.navIconWrapper}>
                <Icon size={22} weight="regular" />
                {hasBadge && noLeidos > 0 && <AvisoBadge count={noLeidos} />}
                {hasAlertBadge && alertCount > 0 && <AvisoBadge count={alertCount} />}
              </span>
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * Componente de navegación responsive.
 * - Desktop (≥ 768px): Sidebar lateral fija con secciones colapsables
 * - Mobile (< 768px): Bottom tab con menú colapsable agrupado por secciones
 */
export default function Navigation() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const { activeGroupId } = useAppContext();
  const { noLeidos } = useAvisos(activeGroupId);
  const { alertCount } = useStudentAlerts(activeGroupId);
  const { logout } = useAuth();

  // User data reactiva
  const userData = useLiveQuery(async () => {
    try {
      const session = await db.sesionUsuario.toCollection().first();
      return session || null;
    } catch {
      return null;
    }
  }, []);

  const userName = userData?.nombre || 'Profesor';
  const userInitials = userName.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');

  // ─── 2.3: Persistir estado en localStorage ───
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsed));
    } catch {
      // Silently ignore storage errors
    }
  }, [collapsed]);

  const toggleSection = useCallback((sectionId) => {
    setCollapsed((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId]
    );
  }, []);

  const toggleMenu = () => setMenuOpen((prev) => !prev);
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      {/* Sidebar para desktop */}
      <nav className={styles.sidebar} aria-label="Navegación principal">
        <div className={styles.sidebarHeader}>
          <Logo size="medium" showText={true} />
          <span className={styles.sidebarSubtitle}>Gestión escolar</span>
        </div>
        <div className={styles.sidebarUser}>
          <div className={styles.sidebarAvatar}>{userInitials}</div>
          <div className={styles.sidebarUserInfo}>
            <span className={styles.sidebarUserName}>{userName}</span>
            <span className={styles.sidebarUserRole}>Docente</span>
          </div>
        </div>
        <ul className={styles.sidebarList}>
          {NAV_SECTIONS.map((section) => (
            <NavSection
              key={section.id}
              section={section}
              collapsed={collapsed}
              onToggle={toggleSection}
              noLeidos={noLeidos}
              alertCount={alertCount}
            />
          ))}
        </ul>
        <div className={styles.sidebarFooter}>
          <button
            className={styles.logoutButton}
            onClick={logout}
            aria-label="Cerrar sesión"
          >
            <SignOut size={20} weight="regular" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </nav>

      {/* Bottom tab + menú colapsable para mobile */}
      <nav className={styles.bottomNav} aria-label="Navegación móvil">
        <div className={styles.bottomBar}>
          {BOTTOM_TAB_ITEMS.map(({ path, label, Icon, hasBadge }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `${styles.bottomLink} ${isActive ? styles.active : ''}`
              }
              aria-label={label}
            >
              <span className={styles.navIconWrapper}>
                <Icon size={24} weight="regular" />
                {hasBadge && noLeidos > 0 && <AvisoBadge count={noLeidos} />}
              </span>
              <span className={styles.bottomLabel}>{label}</span>
            </NavLink>
          ))}
          <button
            className={styles.menuButton}
            onClick={toggleMenu}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {menuOpen ? <X size={24} weight="regular" /> : <List size={24} weight="regular" />}
            <span className={styles.bottomLabel}>Más</span>
          </button>
        </div>

        {/* Menú expandido mobile — 2.5: mismas secciones que desktop */}
        {menuOpen && (
          <div className={styles.overlay} onClick={closeMenu} aria-hidden="true" />
        )}
        <div
          id="mobile-menu"
          className={`${styles.mobileMenu} ${menuOpen ? styles.mobileMenuOpen : ''}`}
          role="menu"
        >
          <div className={styles.mobileMenuHeader}>
            <span className={styles.mobileMenuTitle}>Menú</span>
            <button
              className={styles.closeButton}
              onClick={closeMenu}
              aria-label="Cerrar menú"
            >
              <X size={22} weight="regular" />
            </button>
          </div>
          <ul className={styles.mobileMenuList}>
            {NAV_SECTIONS.map((section) => (
              <NavSection
                key={section.id}
                section={section}
                collapsed={collapsed}
                onToggle={toggleSection}
                noLeidos={noLeidos}
                alertCount={alertCount}
                onNavClick={closeMenu}
              />
            ))}
          </ul>
          <div className={styles.mobileMenuFooter}>
            <button
              className={styles.logoutButton}
              onClick={() => { closeMenu(); logout(); }}
              aria-label="Cerrar sesión"
            >
              <SignOut size={20} weight="regular" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
