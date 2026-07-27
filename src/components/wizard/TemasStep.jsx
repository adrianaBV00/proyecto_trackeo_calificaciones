import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { BookOpen, Plus, Copy, Trash } from '@phosphor-icons/react';
import { getGruposExistentes, getTemasPorGrupo } from '../../services/cicloEscolarService';
import styles from './WizardSteps.module.css';

/**
 * Step 4: Crear o clonar temas por grupo.
 */
export default function TemasStep({ data, onUpdate, grupos }) {
  const [temasPorGrupo, setTemasPorGrupo] = useState(data || {});
  const [gruposExistentes, setGruposExistentes] = useState([]);
  const [grupoActivo, setGrupoActivo] = useState(grupos[0]?.id || grupos[0]?.nombre || '');
  const [nuevoTema, setNuevoTema] = useState('');

  useEffect(() => {
    getGruposExistentes().then(setGruposExistentes);
  }, []);

  const grupoKey = grupoActivo;
  const datosGrupo = temasPorGrupo[grupoKey] || { lista: [], clonarDe: null };

  function agregarTema() {
    if (!nuevoTema.trim()) return;
    const updated = {
      ...temasPorGrupo,
      [grupoKey]: {
        lista: [...(datosGrupo.lista || []), nuevoTema.trim()],
        clonarDe: null,
      },
    };
    setTemasPorGrupo(updated);
    onUpdate(updated);
    setNuevoTema('');
  }

  function eliminarTema(index) {
    const nuevaLista = datosGrupo.lista.filter((_, i) => i !== index);
    const updated = {
      ...temasPorGrupo,
      [grupoKey]: { lista: nuevaLista, clonarDe: null },
    };
    setTemasPorGrupo(updated);
    onUpdate(updated);
  }

  function handleClonarTemas(grupoOrigenId) {
    const updated = {
      ...temasPorGrupo,
      [grupoKey]: { lista: [], clonarDe: grupoOrigenId },
    };
    setTemasPorGrupo(updated);
    onUpdate(updated);
  }

  function handleLimpiar() {
    const updated = { ...temasPorGrupo };
    delete updated[grupoKey];
    setTemasPorGrupo(updated);
    onUpdate(updated);
  }

  return (
    <div className={styles.step}>
      <div className={styles.stepHeader}>
        <BookOpen size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Temas / Materias</h2>
          <p className={styles.stepDescription}>
            Crea temas nuevos para cada grupo o copia del ciclo anterior.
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
          <p>Primero debes crear al menos un grupo.</p>
        </div>
      )}

      {grupos.length > 0 && (
        <div className={styles.temasContent}>
          {/* Estado de clonación */}
          {datosGrupo.clonarDe && (
            <div className={styles.statusBadge}>
              <span>📋 Copiará temas de un grupo anterior</span>
              <button type="button" className={styles.linkBtn} onClick={handleLimpiar}>
                Cambiar
              </button>
            </div>
          )}

          {!datosGrupo.clonarDe && (
            <>
              {/* Clonar desde existente */}
              {gruposExistentes.length > 0 && (
                <div className={styles.cloneSection}>
                  <label className={styles.cloneLabel}>
                    <Copy size={16} weight="regular" />
                    Copiar temas de:
                  </label>
                  <select
                    className={styles.selectField}
                    defaultValue=""
                    onChange={(e) => e.target.value && handleClonarTemas(e.target.value)}
                  >
                    <option value="" disabled>Seleccionar grupo...</option>
                    {gruposExistentes.map(g => (
                      <option key={g.id} value={g.id}>{g.nombre} ({g.grado})</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Lista de temas creados */}
              {datosGrupo.lista && datosGrupo.lista.length > 0 && (
                <ul className={styles.temasList}>
                  {datosGrupo.lista.map((tema, index) => (
                    <li key={index} className={styles.temasItem}>
                      <span>{tema}</span>
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        onClick={() => eliminarTema(index)}
                        aria-label={`Eliminar ${tema}`}
                      >
                        <Trash size={16} weight="regular" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Agregar tema nuevo */}
              <div className={styles.addRow}>
                <input
                  type="text"
                  className={styles.inputField}
                  placeholder="Nombre del tema (ej. Matemáticas)"
                  value={nuevoTema}
                  onChange={(e) => setNuevoTema(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && agregarTema()}
                />
                <button type="button" className={styles.addBtn} onClick={agregarTema}>
                  <Plus size={18} weight="bold" />
                  Agregar
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

TemasStep.propTypes = {
  data: PropTypes.object,
  onUpdate: PropTypes.func.isRequired,
  grupos: PropTypes.array.isRequired,
};
