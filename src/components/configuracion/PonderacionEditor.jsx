import { useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk } from '@phosphor-icons/react';
import styles from './PonderacionEditor.module.css';

/**
 * Editor de ponderaciones por materia y bimestre.
 * Permite asignar pesos porcentuales a cada área de evaluación.
 * Muestra la suma actual y deshabilita guardar si ≠ 100.
 */
export default function PonderacionEditor({
  areas,
  materias,
  pesos,
  onLoadPesos,
  onSavePesos,
  error,
  loading,
}) {
  const [selectedMateria, setSelectedMateria] = useState('');
  const [selectedBimestre, setSelectedBimestre] = useState(1);
  const [localPesos, setLocalPesos] = useState({});

  // Sincronizar pesos externos al estado local
  useEffect(() => {
    const pesoMap = {};
    for (const p of pesos) {
      pesoMap[p.areaId] = p.peso;
    }
    // Asegurar que todas las áreas tengan un valor
    for (const area of areas) {
      if (!(area.id in pesoMap)) {
        pesoMap[area.id] = 0;
      }
    }
    setLocalPesos(pesoMap);
  }, [pesos, areas]);

  // Cargar pesos cuando se selecciona materia + bimestre
  useEffect(() => {
    if (selectedMateria && selectedBimestre) {
      onLoadPesos(selectedMateria, selectedBimestre);
    }
  }, [selectedMateria, selectedBimestre, onLoadPesos]);

  const suma = useMemo(() => {
    return Object.values(localPesos).reduce((acc, val) => acc + (Number(val) || 0), 0);
  }, [localPesos]);

  const sumaValida = suma === 100;

  function handlePesoChange(areaId, value) {
    const numValue = value === '' ? 0 : Math.max(0, Math.min(100, parseInt(value, 10) || 0));
    setLocalPesos((prev) => ({ ...prev, [areaId]: numValue }));
  }

  function handleGuardar() {
    if (!sumaValida || !selectedMateria) return;
    const pesosArray = areas.map((area) => ({
      areaId: area.id,
      peso: localPesos[area.id] || 0,
    }));
    onSavePesos(selectedMateria, selectedBimestre, pesosArray);
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Ponderaciones por Materia y Bimestre</h3>

      <div className={styles.selectors}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="ponderacion-materia">
            Materia
          </label>
          <select
            id="ponderacion-materia"
            className={styles.select}
            value={selectedMateria}
            onChange={(e) => setSelectedMateria(e.target.value)}
            disabled={loading}
          >
            <option value="">Seleccionar materia</option>
            {materias.map((materia) => (
              <option key={materia.id} value={materia.id}>
                {materia.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ponderacion-bimestre">
            Bimestre
          </label>
          <select
            id="ponderacion-bimestre"
            className={styles.select}
            value={selectedBimestre}
            onChange={(e) => setSelectedBimestre(Number(e.target.value))}
            disabled={loading}
          >
            {[1, 2, 3, 4, 5].map((b) => (
              <option key={b} value={b}>
                Bimestre {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!selectedMateria && (
        <p className={styles.hint}>Selecciona una materia para configurar las ponderaciones</p>
      )}

      {selectedMateria && areas.length === 0 && (
        <p className={styles.hint}>No hay áreas de evaluación. Agrega al menos una área primero.</p>
      )}

      {selectedMateria && areas.length > 0 && (
        <>
          <div className={styles.pesosGrid}>
            {areas.map((area) => (
              <div key={area.id} className={styles.pesoItem}>
                <label className={styles.pesoLabel} htmlFor={`peso-${area.id}`}>
                  {area.nombre}
                </label>
                <div className={styles.pesoInputWrapper}>
                  <input
                    id={`peso-${area.id}`}
                    type="number"
                    className={styles.pesoInput}
                    value={localPesos[area.id] || 0}
                    onChange={(e) => handlePesoChange(area.id, e.target.value)}
                    min={0}
                    max={100}
                    step={1}
                    disabled={loading}
                    aria-label={`Peso para ${area.nombre}`}
                  />
                  <span className={styles.pesoUnit}>%</span>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.sumaRow}>
            <span className={styles.sumaLabel}>Suma total:</span>
            <span className={`${styles.sumaValue} ${sumaValida ? styles.sumaValid : styles.sumaInvalid}`}>
              {suma}%
            </span>
            {!sumaValida && (
              <span className={styles.sumaHint}>La suma debe ser exactamente 100%</span>
            )}
          </div>

          {error && <p className={styles.errorMessage}>{error}</p>}

          <button
            type="button"
            className={styles.btnGuardar}
            onClick={handleGuardar}
            disabled={loading || !sumaValida}
          >
            <FloppyDisk size={20} weight="regular" />
            Guardar
          </button>
        </>
      )}

      {loading && <p className={styles.loadingText}>Cargando...</p>}
    </div>
  );
}

PonderacionEditor.propTypes = {
  areas: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  materias: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  pesos: PropTypes.arrayOf(
    PropTypes.shape({
      areaId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      peso: PropTypes.number.isRequired,
    })
  ).isRequired,
  onLoadPesos: PropTypes.func.isRequired,
  onSavePesos: PropTypes.func.isRequired,
  error: PropTypes.string,
  loading: PropTypes.bool,
};

PonderacionEditor.defaultProps = {
  error: null,
  loading: false,
};
