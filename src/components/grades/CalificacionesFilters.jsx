import PropTypes from 'prop-types';
import styles from './CalificacionesFilters.module.css';

/**
 * Barra de filtros para el spreadsheet de calificaciones.
 * Renderiza 5 selectores: Grupo, Periodo, Asignatura, Área de evaluación, Tema.
 * El filtro Periodo muestra periodos del ciclo escolar activo.
 * El filtro Tema se deshabilita cuando no hay asignatura seleccionada.
 *
 * @param {object} props
 * @param {object} props.filters - Estado actual de los filtros { grupoId, periodoId, asignaturaId, areaId, temaId }
 * @param {function} props.onFilterChange - Callback (filterName, value) => void
 * @param {Array} props.gruposOptions - Opciones de grupo [{ id, nombre }]
 * @param {Array} props.periodosOptions - Opciones de periodo [{ id, nombre }]
 * @param {Array} props.asignaturasOptions - Opciones de asignatura [{ id, nombre }]
 * @param {Array} props.areasOptions - Opciones de área [{ id, nombre }]
 * @param {Array} props.temasOptions - Opciones de tema [{ id, nombre }]
 */
function CalificacionesFilters({
  filters,
  onFilterChange,
  gruposOptions,
  periodosOptions,
  asignaturasOptions,
  areasOptions,
  temasOptions
}) {
  const handleChange = (filterName) => (e) => {
    onFilterChange(filterName, e.target.value);
  };

  const isTemaDisabled = !filters.asignaturaId;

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

      {/* Filtro Área de evaluación */}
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

      {/* Filtro Tema */}
      <div className={styles.filterItem}>
        <label className={styles.filterLabel} htmlFor="filter-tema">
          Tema
        </label>
        <select
          id="filter-tema"
          className={styles.select}
          value={filters.temaId || ''}
          onChange={handleChange('temaId')}
          disabled={isTemaDisabled}
        >
          <option value="">Todos/as</option>
          {temasOptions.map((tema) => (
            <option key={tema.id} value={tema.id}>
              {tema.nombre}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

CalificacionesFilters.propTypes = {
  filters: PropTypes.shape({
    grupoId: PropTypes.string,
    periodoId: PropTypes.string,
    asignaturaId: PropTypes.string,
    areaId: PropTypes.string,
    temaId: PropTypes.string
  }).isRequired,
  onFilterChange: PropTypes.func.isRequired,
  gruposOptions: PropTypes.array.isRequired,
  periodosOptions: PropTypes.array.isRequired,
  asignaturasOptions: PropTypes.array.isRequired,
  areasOptions: PropTypes.array.isRequired,
  temasOptions: PropTypes.array.isRequired
};

export default CalificacionesFilters;
