import { useNavigate } from 'react-router-dom';
import {
  Smiley,
  CalendarCheck,
  ListChecks,
  Timer,
  FileText,
  Table,
  CheckSquare,
  Upload,
  UserCircle,
} from '@phosphor-icons/react';
import styles from './QuickAccess.module.css';

const ACCESO_RAPIDO_ITEMS = [
  {
    label: 'Conducta',
    path: '/conducta',
    icon: Smiley,
    color: 'var(--color-exito)',
  },
  {
    label: 'Planeación',
    path: '/planeacion',
    icon: CalendarCheck,
    color: 'var(--color-primario)',
  },
  {
    label: 'Pase de Lista Express',
    path: '/asistencia?tab=express',
    icon: ListChecks,
    color: 'var(--color-alerta-texto)',
  },
  {
    label: 'Clase en Vivo',
    path: '/clase-vivo',
    icon: Timer,
    color: 'var(--color-peligro)',
  },
];

const HERRAMIENTAS_ITEMS = [
  {
    label: 'Reportes',
    path: '/reportes-padres',
    icon: FileText,
    color: 'var(--color-primario)',
  },
  {
    label: 'Rúbricas',
    path: '/rubricas',
    icon: Table,
    color: 'var(--color-acento-interactivo)',
  },
  {
    label: 'Listas de Cotejo',
    path: '/listas-cotejo',
    icon: CheckSquare,
    color: 'var(--color-exito)',
  },
  {
    label: 'Importación',
    path: '/importacion',
    icon: Upload,
    color: 'var(--color-alerta-texto)',
  },
  {
    label: 'BAP',
    path: '/grupos',
    icon: UserCircle,
    color: 'var(--color-peligro)',
  },
];

/**
 * Sección de acceso rápido a nuevas funcionalidades y herramientas.
 * Incluye cards grandes para funcionalidades principales y cards más pequeñas para herramientas.
 */
export default function QuickAccess() {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      {/* Acceso rápido — cards grandes */}
      <section className={styles.section} aria-label="Acceso rápido">
        <h2 className={styles.title}>Acceso rápido</h2>
        <div className={styles.quickGrid}>
          {ACCESO_RAPIDO_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                className={styles.quickCard}
                onClick={() => navigate(item.path)}
                type="button"
                aria-label={`Ir a ${item.label}`}
              >
                <div
                  className={styles.quickIconWrapper}
                  style={{ backgroundColor: item.color }}
                >
                  <Icon size={28} weight="bold" color="#FFFFFF" />
                </div>
                <span className={styles.quickLabel}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Herramientas — cards más pequeñas */}
      <section className={styles.section} aria-label="Herramientas">
        <h2 className={styles.title}>Herramientas</h2>
        <div className={styles.toolsGrid}>
          {HERRAMIENTAS_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                className={styles.toolCard}
                onClick={() => navigate(item.path)}
                type="button"
                aria-label={`Ir a ${item.label}`}
              >
                <div
                  className={styles.toolIconWrapper}
                  style={{ backgroundColor: item.color }}
                >
                  <Icon size={20} weight="bold" color="#FFFFFF" />
                </div>
                <span className={styles.toolLabel}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
