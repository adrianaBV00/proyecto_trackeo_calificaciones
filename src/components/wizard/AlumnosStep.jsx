import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Student, UploadSimple, Copy } from '@phosphor-icons/react';
import { getGruposExistentes, getEstudiantesPorGrupo } from '../../services/cicloEscolarService';
import { parseCSV } from '../../services/csvImportService';
import styles from './WizardSteps.module.css';

/**
 * Step 3: Importar alumnos por CSV o clonar del ciclo anterior.
 */
export default function AlumnosStep({ data, onUpdate, grupos }) {
  const [alumnosPorGrupo, setAlumnosPorGrupo] = useState(data || {});
  const [gruposExistentes, setGruposExistentes] = useState([]);
  const [grupoActivo, setGrupoActivo] = useState(grupos[0]?.id || grupos[0]?.nombre || '');

  useEffect(() => {
    getGruposExistentes().then(setGruposExistentes);
  }, []);

  function handleCSVImport(grupoKey, event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const rows = parseCSV(e.target.result);
      const estudiantes = rows.map((r, i) => ({
        nombreCompleto: r.nombreCompleto,
        numeroDeLista: r.numeroDeLista ? parseInt(r.numeroDeLista, 10) : (i + 1),
      }));
      const updated = {
        ...alumnosPorGrupo,
        [grupoKey]: { lista: estudiantes, clonarDe: null },
      };
      setAlumnosPorGrupo(updated);
      onUpdate(updated);
    };
    reader.readAsText(file);
  }

  function handleClonarAlumnos(grupoKey, grupoOrigenId) {
    const updated = {
      ...alumnosPorGrupo,
      [grupoKey]: { lista: [], clonarDe: grupoOrigenId },
    };
    setAlumnosPorGrupo(updated);
    onUpdate(updated);
  }

  function handleLimpiar(grupoKey) {
    const updated = { ...alumnosPorGrupo };
    delete updated[grupoKey];
    setAlumnosPorGrupo(updated);
    onUpdate(updated);
  }

  const grupoKey = grupoActivo;
  const datosGrupo = alumnosPorGrupo[grupoKey];

  return (
    <div className={styles.step}>
      <div className={styles.stepHeader}>
        <Student size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Alumnos</h2>
          <p className={styles.stepDescription}>
            Importa alumnos desde un archivo CSV o copia del ciclo anterior.
          </p>
        </div>
      </div>

      {/* Selector de grupo */}
      {grupos.length > 1 && (
        <div className={styles.tabsRow}>
          {grupos.map(g => {
            const key = g.id || g.nombre;
            return (
              <button
                key={key}
                type="button"
                className={`${styles.tabBtn} ${grupoActivo === key ? styles.tabBtnActive : ''}`}
                onClick={() => setGrupoActivo(key)}
              >
                {g.nombre || 'Sin nombre'}
              </button>
            );
          })}
        </div>
      )}

      {grupos.length === 0 && (
        <div className={styles.emptyState}>
          <p>Primero debes crear al menos un grupo en el paso anterior.</p>
        </div>
      )}

      {grupos.length > 0 && (
        <div className={styles.alumnosContent}>
          {/* Estado actual */}
          {datosGrupo && (
            <div className={styles.statusBadge}>
              {datosGrupo.clonarDe ? (
                <span>📋 Copiará alumnos de un grupo anterior</span>
              ) : (
                <span>📄 {datosGrupo.lista.length} alumno{datosGrupo.lista.length !== 1 ? 's' : ''} importado{datosGrupo.lista.length !== 1 ? 's' : ''}</span>
              )}
              <button type="button" className={styles.linkBtn} onClick={() => handleLimpiar(grupoKey)}>
                Cambiar
              </button>
            </div>
          )}

          {!datosGrupo && (
            <div className={styles.optionsGrid}>
              {/* Importar CSV */}
              <div className={styles.optionCard}>
                <UploadSimple size={32} weight="regular" className={styles.optionIcon} />
                <h4 className={styles.optionTitle}>Importar CSV</h4>
                <p className={styles.optionDesc}>Sube un archivo con nombres de alumnos</p>
                <label className={styles.fileLabel}>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className={styles.fileInput}
                    onChange={(e) => handleCSVImport(grupoKey, e)}
                  />
                  Seleccionar archivo
                </label>
              </div>

              {/* Clonar */}
              {gruposExistentes.length > 0 && (
                <div className={styles.optionCard}>
                  <Copy size={32} weight="regular" className={styles.optionIcon} />
                  <h4 className={styles.optionTitle}>Copiar del anterior</h4>
                  <p className={styles.optionDesc}>Usa la lista de alumnos de un grupo existente</p>
                  <select
                    className={styles.selectField}
                    defaultValue=""
                    onChange={(e) => e.target.value && handleClonarAlumnos(grupoKey, e.target.value)}
                  >
                    <option value="" disabled>Seleccionar grupo...</option>
                    {gruposExistentes.map(g => (
                      <option key={g.id} value={g.id}>{g.nombre} ({g.grado})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Preview de CSV importado */}
          {datosGrupo && datosGrupo.lista && datosGrupo.lista.length > 0 && (
            <div className={styles.previewList}>
              <h4 className={styles.previewTitle}>Vista previa:</h4>
              <ul className={styles.alumnosList}>
                {datosGrupo.lista.slice(0, 10).map((est, i) => (
                  <li key={i} className={styles.alumnoItem}>
                    <span className={styles.alumnoNum}>{est.numeroDeLista}</span>
                    <span className={styles.alumnoNombre}>{est.nombreCompleto}</span>
                  </li>
                ))}
                {datosGrupo.lista.length > 10 && (
                  <li className={styles.alumnoMore}>
                    ...y {datosGrupo.lista.length - 10} más
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

AlumnosStep.propTypes = {
  data: PropTypes.object,
  onUpdate: PropTypes.func.isRequired,
  grupos: PropTypes.array.isRequired,
};
