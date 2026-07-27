import PropTypes from 'prop-types';
import styles from './CalificacionesFilters.module.css';

/**
 * Barra de filtros para el spreadsheet de calificaciones.
 * Renderiza 4 selectores: Grupo, Periodo, Asignatura, Área de evaluación.
 * El filtro "Tema" fue eliminado — los temas son un detalle de implementación
 * interno (se crean automáticamente al agregar actividades) y no deben
 * exponerse como filtro al maestro.
 *
 * @param {object} props
 * @param {object} props.filters - Estado actual { grupoId, periodoId, asignaturaId, areaId }
 * @param {function} props.onFilterChange - Callback (filterName, value) => void
 * @param {Array} props.gruposOptions - [{ id, nombre }]
 * @param {Array} props.periodosOptions - [{ id, nombre }]
 * @param {Array} props.asignaturasOptions - [{ id, nombre }]
 * @param {Array} props.areasOptions - [{ id, nombre }]
 */
function CalificacionesFilters({
  filters,
  onFilterChange,
  gruposOptions,
  periodosOptions,
  asignaturasOptions,
  areasOptions,
}) {
  const handleChange = (filterName) => (e) => {
    onFilterChange(filterName, e.target.value);
  };

  return (
    <div className={styles.filtersContainer}>
      {/* Filtro Grupo */}
      <div className={styles.filterItem}>
        <label className={styles.filterLabel} htmlFor="filter-grupo">
          Grupo
        </label>
        <select
          id="filter-grupo"
          className={styles.select}
          value={filters.grupoId || ''}
          onChange={handleChange('grupoId')}
        >
          <option value="">Todos/as</option>
          {gruposOptions.map((grupo) => (
            <option key={grupo.id} value={grupo.id}>
              {grupo.nombre}
            </option>
          ))}
        </select>
      </div>

      {/* Filtro Periodo */}
      <div className={styles.filterItem}>
        <label className={styles.filterLabel} htmlFor="filter-periodo">
          Periodo
        </label>
        <select
          id="filter-periodo"
          className={styles.select}
          value={filters.periodoId || ''}
          onChange={handleChange('periodoId')}
        >
          <option value="">Todos</option>
          {periodosOptions.map((periodo) => (
            <option key={periodo.id} value={String(periodo.id)}>
              {periodo.nombre}
            </option>
          ))}
        </select>
      </div>

      {/* Filtro Asignatura */}
      <div className={styles.filterItem}>
        <label className={styles.filterLabel} htmlFor="filter-asignatura">
          Asignatura
        </label>
        <select
          id="filter-asignatura"
          className={styles.select}
          value={filters.asignaturaId || ''}
          onChange={handleChange('asignaturaId')}
        >
          <option value="">Todos/as</option>
          {asignaturasOptions.map((asignatura) => (
            <option key={asignatura.id} value={asignatura.id}>
              {asignatura.nombre}
            </option>
          ))}
        </select>
      </div>

      {/* Filtro Área de evaluación — coincide con el campo del formulario "Nueva actividad" */}
      {areasOptions.length > 0 && (
        <div className={styles.filterItem}>
          <label className={styles.filterLabel} htmlFor="filter-area">
            Área de evaluación
          </label>
          <select
            id="filter-area"
            className={styles.select}
            value={filters.areaId || ''}
            onChange={handleChange('areaId')}
          >
            <option value="">Todos/as</option>
            {areasOptions.map((area) => (
              <option key={area.id} value={area.id}>
                {area.nombre}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

CalificacionesFilters.propTypes = {
  filters: PropTypes.shape({
    grupoId: PropTypes.string,
    periodoId: PropTypes.string,
    asignaturaId: PropTypes.string,
    areaId: PropTypes.string,
  }).isRequired,
  onFilterChange: PropTypes.func.isRequired,
  gruposOptions: PropTypes.array.isRequired,
  periodosOptions: PropTypes.array.isRequired,
  asignaturasOptions: PropTypes.array.isRequired,
  areasOptions: PropTypes.array.isRequired,
};

export default CalificacionesFilters;
