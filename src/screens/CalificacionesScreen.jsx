import { useCalificacionesSpreadsheet } from '../hooks/useCalificacionesSpreadsheet.js';
import CalificacionesFilters from '../components/grades/CalificacionesFilters';
import CalificacionesSortControls from '../components/grades/CalificacionesSortControls';
import CalificacionesTable from '../components/grades/CalificacionesTable';
import { LoadingSpinner, EmptyState } from '../components/common';
import { ListChecks } from '@phosphor-icons/react';
import styles from './CalificacionesScreen.module.css';

/**
 * Pantalla principal de calificaciones tipo spreadsheet.
 * Orquesta filtros, controles de ordenamiento y tabla de calificaciones.
 * Muestra estado de carga y estado vacío cuando no hay grupo seleccionado.
 */
export default function CalificacionesScreen() {
  const {
    students,
    evaluations,
    gradesMap,
    loading,
    filters,
    setFilter,
    sortConfig,
    setSortConfig,
    umbrales,
    saveGrade,
    savingCellKey,
    gruposOptions,
    asignaturasOptions,
    areasOptions,
    temasOptions,
  } = useCalificacionesSpreadsheet();

  return (
    <div className={styles.screenContainer}>
      <h1 className={styles.title}>Calificaciones</h1>

      <CalificacionesFilters
        filters={filters}
        onFilterChange={setFilter}
        gruposOptions={gruposOptions}
        asignaturasOptions={asignaturasOptions}
        areasOptions={areasOptions}
        temasOptions={temasOptions}
      />

      <CalificacionesSortControls
        sortConfig={sortConfig}
        onSortChange={setSortConfig}
      />

      {loading && (
        <div className={styles.loadingContainer}>
          <LoadingSpinner label="Cargando calificaciones..." />
        </div>
      )}

      {!loading && !filters.grupoId && (
        <div className={styles.emptyStateContainer}>
          <EmptyState
            icon={ListChecks}
            title="Sin grupo seleccionado"
            message="Selecciona un grupo para ver las calificaciones"
          />
        </div>
      )}

      {!loading && filters.grupoId && (
        <CalificacionesTable
          students={students}
          evaluations={evaluations}
          gradesMap={gradesMap}
          umbrales={umbrales}
          onSaveGrade={saveGrade}
          savingCellKey={savingCellKey}
        />
      )}
    </div>
  );
}
