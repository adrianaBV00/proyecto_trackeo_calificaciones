import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { UsersThree, Plus, Copy, Trash } from '@phosphor-icons/react';
import { getGruposExistentes } from '../../services/cicloEscolarService';
import styles from './WizardSteps.module.css';

/**
 * Step 2: Crear nuevos grupos o clonar del ciclo anterior.
 */
export default function GruposStep({ data, onUpdate }) {
  const [grupos, setGrupos] = useState(data || []);
  const [gruposExistentes, setGruposExistentes] = useState([]);
  const [modo, setModo] = useState('nuevo'); // 'nuevo' | 'clonar'

  useEffect(() => {
    getGruposExistentes().then(setGruposExistentes);
  }, []);

  function handleModoNuevo() {
    setModo('nuevo');
    // Si no hay grupos nuevos, agregar uno vacío para que el maestro vea los inputs
    const gruposNuevos = grupos.filter(g => !g.clonarDe);
    if (gruposNuevos.length === 0) {
      const nuevo = { id: crypto.randomUUID(), nombre: '', grado: '', clonarDe: null };
      const updated = [...grupos, nuevo];
      setGrupos(updated);
      onUpdate(updated);
    }
  }

  function agregarGrupoNuevo() {
    const nuevo = { id: crypto.randomUUID(), nombre: '', grado: '', clonarDe: null };
    const updated = [...grupos, nuevo];
    setGrupos(updated);
    onUpdate(updated);
  }

  function clonarGrupoExistente(grupoExistente) {
    const clonado = {
      id: crypto.randomUUID(),
      nombre: grupoExistente.nombre,
      grado: grupoExistente.grado,
      clonarDe: grupoExistente.id,
    };
    const updated = [...grupos, clonado];
    setGrupos(updated);
    onUpdate(updated);
  }

  function eliminarGrupo(index) {
    const updated = grupos.filter((_, i) => i !== index);
    setGrupos(updated);
    onUpdate(updated);
  }

  function handleChange(index, field, value) {
    const updated = [...grupos];
    updated[index] = { ...updated[index], [field]: value };
    setGrupos(updated);
    onUpdate(updated);
  }

  return (
    <div className={styles.step}>
      <div className={styles.stepHeader}>
        <UsersThree size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Grupos</h2>
          <p className={styles.stepDescription}>
            Crea nuevos grupos o copia los del ciclo anterior.
          </p>
        </div>
      </div>

      {/* Selector de modo */}
      <div className={styles.modoSelector}>
        <button
          type="button"
          className={`${styles.modoBtn} ${modo === 'nuevo' ? styles.modoBtnActive : ''}`}
          onClick={handleModoNuevo}
        >
          <Plus size={16} weight="bold" />
          Crear nuevos
        </button>
        {gruposExistentes.length > 0 && (
          <button
            type="button"
            className={`${styles.modoBtn} ${modo === 'clonar' ? styles.modoBtnActive : ''}`}
            onClick={() => setModo('clonar')}
          >
            <Copy size={16} weight="regular" />
            Copiar del anterior
          </button>
        )}
      </div>

      {/* Crear nuevos */}
      {modo === 'nuevo' && (
        <div className={styles.gruposList}>
          {grupos.filter(g => !g.clonarDe).map((grupo) => (
            <div key={grupo.id} className={styles.grupoItem}>
              <div className={styles.grupoInputs}>
                <select
                  className={styles.inputField}
                  value={grupo.grado}
                  onChange={(e) => handleChange(grupos.indexOf(grupo), 'grado', e.target.value)}
                >
                  <option value="">Grado</option>
                  {[1, 2, 3, 4, 5, 6].map(g => (
                    <option key={g} value={`${g}°`}>{g}°</option>
                  ))}
                </select>
                <input
                  type="text"
                  className={styles.inputField}
                  placeholder="Nombre (ej. A, B, Matutino)"
                  value={grupo.nombre}
                  onChange={(e) => handleChange(grupos.indexOf(grupo), 'nombre', e.target.value)}
                />
              </div>
              <button
                type="button"
                className={styles.deleteBtn}
                onClick={() => eliminarGrupo(grupos.indexOf(grupo))}
                aria-label="Eliminar grupo"
              >
                <Trash size={18} weight="regular" />
              </button>
            </div>
          ))}
          <button type="button" className={styles.addBtn} onClick={agregarGrupoNuevo}>
            <Plus size={18} weight="bold" />
            Agregar grupo
          </button>
        </div>
      )}

      {/* Clonar existentes */}
      {modo === 'clonar' && (
        <div className={styles.gruposList}>
          <p className={styles.helperText}>Selecciona los grupos que deseas copiar:</p>
          {gruposExistentes.map(grupo => {
            const yaClonado = grupos.some(g => g.clonarDe === grupo.id);
            return (
              <div key={grupo.id} className={styles.grupoSelectable}>
                <div className={styles.grupoInfo}>
                  <span className={styles.grupoName}>{grupo.nombre}</span>
                  <span className={styles.grupoGrado}>{grupo.grado}</span>
                </div>
                <button
                  type="button"
                  className={`${styles.cloneBtn} ${yaClonado ? styles.cloneBtnDisabled : ''}`}
                  onClick={() => !yaClonado && clonarGrupoExistente(grupo)}
                  disabled={yaClonado}
                >
                  {yaClonado ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Resumen */}
      {grupos.length > 0 && (
        <div className={styles.resumen}>
          <span className={styles.resumenText}>
            {grupos.length} grupo{grupos.length !== 1 ? 's' : ''} seleccionado{grupos.length !== 1 ? 's' : ''}
          </span>
        </div>
      )}
    </div>
  );
}

GruposStep.propTypes = {
  data: PropTypes.array,
  onUpdate: PropTypes.func.isRequired,
};
