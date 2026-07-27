import { useState } from 'react';
import { Scales, ListChecks, TrafficSignal } from '@phosphor-icons/react';
import { usePonderaciones } from '../hooks/usePonderaciones.js';
import { useGroupContext } from '../context/GroupContext.jsx';
import { AreaEvaluacionList, PonderacionEditor, UmbralSemaforoForm } from '../components/configuracion';
import styles from './ConfigPonderacionesScreen.module.css';

const TABS = [
  { id: 'areas', label: 'Áreas de Evaluación', icon: ListChecks },
  { id: 'ponderaciones', label: 'Ponderaciones', icon: Scales },
  { id: 'umbrales', label: 'Umbrales', icon: TrafficSignal },
];

/**
 * Pantalla de configuración de ponderaciones y umbrales.
 * Integra AreaEvaluacionList, PonderacionEditor y UmbralSemaforoForm
 * en un layout de tabs.
 */
export default function ConfigPonderacionesScreen() {
  const [activeTab, setActiveTab] = useState('areas');
  const { topics } = useGroupContext();

  const {
    areas,
    pesos,
    umbrales,
    loading,
    error,
    createArea,
    deleteArea,
    loadPesos,
    savePesos,
    saveUmbrales,
  } = usePonderaciones();

  // Mapear topics a formato esperado por PonderacionEditor
  const materias = topics.map((t) => ({ id: t.id, nombre: t.nombre }));

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Configuración de Ponderaciones</h1>
        <p className={styles.subtitle}>
          Administra áreas de evaluación, pesos por materia y umbrales del semáforo
        </p>
      </header>

      <nav className={styles.tabs} aria-label="Secciones de configuración">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`${styles.tab} ${activeTab === id ? styles.tabActive : ''}`}
            onClick={() => setActiveTab(id)}
            aria-selected={activeTab === id}
            role="tab"
          >
            <Icon size={20} weight="regular" />
            <span className={styles.tabLabel}>{label}</span>
          </button>
        ))}
      </nav>

      <section className={styles.content} role="tabpanel">
        {activeTab === 'areas' && (
          <AreaEvaluacionList
            areas={areas}
            onCreateArea={createArea}
            onDeleteArea={deleteArea}
            error={error}
            loading={loading}
          />
        )}

        {activeTab === 'ponderaciones' && (
          <PonderacionEditor
            areas={areas}
            materias={materias}
            pesos={pesos}
            onLoadPesos={loadPesos}
            onSavePesos={savePesos}
            error={error}
            loading={loading}
          />
        )}

        {activeTab === 'umbrales' && (
          <UmbralSemaforoForm
            umbrales={umbrales}
            onSaveUmbrales={saveUmbrales}
            error={error}
            loading={loading}
          />
        )}
      </section>
    </div>
  );
}
