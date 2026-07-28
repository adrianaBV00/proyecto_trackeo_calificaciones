import { useState } from 'react';
import { lazy, Suspense } from 'react';
import { SquaresFour, Student, Notebook } from '@phosphor-icons/react';
import { LoadingSpinner } from '../components/common';
import styles from './AnalisisUnifiedScreen.module.css';

const AnalisisGrupoTab = lazy(() => import('./AnalisisScreen.jsx'));
const ReporteAlumnoTab = lazy(() => import('./ReporteAlumnoScreen.jsx'));
const BoletaTab = lazy(() => import('./BoletaScreen.jsx'));

const TABS = [
  { id: 'grupo', label: 'Análisis Grupo', Icon: SquaresFour },
  { id: 'alumno', label: 'Reporte Alumno', Icon: Student },
  { id: 'boleta', label: 'Boleta', Icon: Notebook },
];

/**
 * Pantalla unificada de Análisis.
 * Agrupa tres vistas bajo un tab bar:
 * - Análisis del Grupo (promedios, radar, heatmap, asistencia, observaciones)
 * - Reporte Individual del Alumno (per-student radar, recomendaciones, PDF)
 * - Boleta (resumen compacto de calificaciones por alumno)
 */
export default function AnalisisUnifiedScreen() {
  const [activeTab, setActiveTab] = useState('grupo');

  return (
    <div className={styles.screen}>
      {/* Tab bar */}
      <div className={styles.tabBar} role="tablist" aria-label="Sección de análisis">
        {TABS.map(tab => {
          const Icon = tab.Icon;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`${styles.tabButton} ${activeTab === tab.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              <Icon size={20} weight={activeTab === tab.id ? 'fill' : 'regular'} />
              <span className={styles.tabLabel}>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <Suspense fallback={<LoadingSpinner label="Cargando..." />}>
        {activeTab === 'grupo' && <AnalisisGrupoTab />}
        {activeTab === 'alumno' && <ReporteAlumnoTab />}
        {activeTab === 'boleta' && <BoletaTab />}
      </Suspense>
    </div>
  );
}
