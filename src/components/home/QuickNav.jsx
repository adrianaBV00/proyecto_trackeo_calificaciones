import { useNavigate } from 'react-router-dom';
import {
  PencilSimple,
  ChartPieSlice,
  ChatText,
  UserList,
  CalendarBlank,
  UsersThree,
  BookOpen,
} from '@phosphor-icons/react';
import styles from './QuickNav.module.css';

const NAV_ITEMS = [
  {
    label: 'Registro de Calificaciones',
    path: '/calificaciones',
    icon: PencilSimple,
    color: 'var(--color-primario)',
  },
  {
    label: 'Análisis del Grupo',
    path: '/analisis',
    icon: ChartPieSlice,
    color: 'var(--color-primario)',
  },
  {
    label: 'Retroalimentación',
    path: '/retroalimentacion',
    icon: ChatText,
    color: 'var(--color-exito)',
  },
  {
    label: 'Asistencia',
    path: '/asistencia',
    icon: UserList,
    color: 'var(--color-alerta-texto)',
  },
  {
    label: 'Calendario',
    path: '/calendario',
    icon: CalendarBlank,
    color: 'var(--color-peligro)',
  },
  {
    label: 'Gestión de Grupos',
    path: '/grupos',
    icon: UsersThree,
    color: 'var(--color-primario)',
  },
  {
    label: 'Gestión de Temas',
    path: '/temas',
    icon: BookOpen,
    color: 'var(--color-acento-interactivo)',
  },
];

/**
 * Grid de navegación rápida a las funcionalidades principales.
 * Cada tarjeta muestra un ícono con color y el nombre de la sección.
 */
export default function QuickNav() {
  const navigate = useNavigate();

  return (
    <section className={styles.section} aria-label="Navegación rápida">
      <h2 className={styles.title}>Funcionalidades</h2>
      <div className={styles.grid}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              className={styles.card}
              onClick={() => navigate(item.path)}
              type="button"
              aria-label={`Ir a ${item.label}`}
            >
              <div
                className={styles.iconWrapper}
                style={{ backgroundColor: item.color }}
              >
                <Icon size={24} weight="bold" color="#FFFFFF" />
              </div>
              <span className={styles.label}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
