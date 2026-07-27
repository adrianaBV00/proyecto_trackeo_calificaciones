import { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Books, MagnifyingGlass, X } from '@phosphor-icons/react';
import { LIMITS_NUEVOS } from '../../data/constants.js';
import styles from './AprendizajeSelector.module.css';

/**
 * Selector modal de aprendizajes esperados del catálogo SEP.
 * Filtra por grado y asignatura, permite buscar y seleccionar con checkboxes.
 */
export default function AprendizajeSelector({
  grado,
  asignatura,
  aprendizajes,
  selectedIds,
  onSeleccionar,
  onCerrar,
  maxSeleccion,
}) {
  const max = maxSeleccion || LIMITS_NUEVOS.MAX_APRENDIZAJES_POR_CELDA;
  const [busqueda, setBusqueda] = useState('');
  const [seleccionLocal, setSeleccionLocal] = useState(selectedIds || []);

  // Filtrar aprendizajes por grado, asignatura y búsqueda de texto
  const aprendizajesFiltrados = useMemo(() => {
    return (aprendizajes || []).filter((ap) => {
      const coincideGrado = ap.grado === grado;
      const coincideAsignatura = ap.asignatura === asignatura;
      const coincideBusqueda =
        !busqueda ||
        ap.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
        (ap.bloque && ap.bloque.toLowerCase().includes(busqueda.toLowerCase()));
      return coincideGrado && coincideAsignatura && coincideBusqueda;
    });
  }, [aprendizajes, grado, asignatura, busqueda]);

  const handleToggle = (id) => {
    setSeleccionLocal((prev) => {
      if (prev.includes(id)) {
        return prev.filter((s) => s !== id);
      }
      if (prev.length >= max) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleConfirmar = () => {
    onSeleccionar(seleccionLocal);
  };

  const limiteAlcanzado = seleccionLocal.length >= max;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Selector de aprendizajes esperados">
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <Books size={20} weight="regular" aria-hidden="true" />
            <h3 className={styles.title}>Aprendizajes Esperados</h3>
          </div>
          <button
            className={styles.closeButton}
            onClick={onCerrar}
            type="button"
            aria-label="Cerrar selector"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        {/* Subtítulo con filtros activos */}
        <p className={styles.subtitle}>
          {grado} — {asignatura}
        </p>

        {/* Barra de búsqueda */}
        <div className={styles.searchContainer}>
          <MagnifyingGlass size={18} className={styles.searchIcon} aria-hidden="true" />
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Buscar aprendizaje..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label="Buscar aprendizajes"
          />
        </div>

        {/* Contador de selección */}
        <div className={styles.selectionCounter}>
          <span className={limiteAlcanzado ? styles.counterLimit : styles.counterNormal}>
            {seleccionLocal.length} / {max} seleccionados
          </span>
        </div>

        {/* Lista de aprendizajes */}
        <div className={styles.listContainer} role="list" aria-label="Lista de aprendizajes">
          {aprendizajesFiltrados.length === 0 ? (
            <p className={styles.emptyMessage}>No se encontraron aprendizajes</p>
          ) : (
            aprendizajesFiltrados.map((ap) => {
              const isSelected = seleccionLocal.includes(ap.id);
              const isDisabled = !isSelected && limiteAlcanzado;

              return (
                <label
                  key={ap.id}
                  className={`${styles.aprendizajeItem} ${isSelected ? styles.itemSelected : ''} ${isDisabled ? styles.itemDisabled : ''}`}
                  role="listitem"
                >
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => handleToggle(ap.id)}
                    aria-label={ap.descripcion}
                  />
                  <div className={styles.aprendizajeContent}>
                    {ap.bloque && (
                      <span className={styles.bloque}>{ap.bloque}</span>
                    )}
                    <span className={styles.descripcion}>
                      {ap.descripcion.length > 120
                        ? `${ap.descripcion.substring(0, 120)}...`
                        : ap.descripcion}
                    </span>
                  </div>
                </label>
              );
            })
          )}
        </div>

        {/* Footer con acciones */}
        <div className={styles.footer}>
          <button
            className={styles.cancelButton}
            onClick={onCerrar}
            type="button"
          >
            Cancelar
          </button>
          <button
            className={styles.confirmButton}
            onClick={handleConfirmar}
            type="button"
            disabled={seleccionLocal.length === 0}
          >
            Vincular ({seleccionLocal.length})
          </button>
        </div>
      </div>
    </div>
  );
}

AprendizajeSelector.propTypes = {
  grado: PropTypes.string.isRequired,
  asignatura: PropTypes.string.isRequired,
  aprendizajes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      grado: PropTypes.string.isRequired,
      asignatura: PropTypes.string.isRequired,
      bloque: PropTypes.string,
      descripcion: PropTypes.string.isRequired,
    })
  ).isRequired,
  selectedIds: PropTypes.arrayOf(PropTypes.string),
  onSeleccionar: PropTypes.func.isRequired,
  onCerrar: PropTypes.func.isRequired,
  maxSeleccion: PropTypes.number,
};
