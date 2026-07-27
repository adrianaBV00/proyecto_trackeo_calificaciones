import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { GRADOS, LIMITS_NUEVOS } from '../../data/constants.js';
import styles from './RubricaForm.module.css';

const ASIGNATURAS = ['Español', 'Matemáticas', 'Ciencias Naturales', 'Historia', 'Geografía', 'Formación Cívica y Ética', 'Educación Artística', 'Educación Física'];

/**
 * Criterio vacío por defecto.
 */
function crearCriterioVacio() {
  return {
    nombre: '',
    descriptorNivel4: '',
    descriptorNivel3: '',
    descriptorNivel2: '',
    descriptorNivel1: '',
  };
}

/**
 * Formulario para crear o editar una rúbrica personalizada.
 * Valida nombre (max 100), grado, asignatura, criterios (2-6),
 * nombre de criterio (max 80) y descriptores (max 200).
 * Mensajes de validación en español.
 */
export default function RubricaForm({ onGuardar, onCancelar, rubricaInicial }) {
  const [nombre, setNombre] = useState(rubricaInicial?.nombre || '');
  const [grado, setGrado] = useState(rubricaInicial?.grado || '');
  const [asignatura, setAsignatura] = useState(rubricaInicial?.asignatura || '');
  const [criterios, setCriterios] = useState(
    rubricaInicial?.criterios?.length
      ? rubricaInicial.criterios.map((c) => ({ ...c }))
      : [crearCriterioVacio(), crearCriterioVacio()]
  );
  const [errores, setErrores] = useState({});

  const validar = useCallback(() => {
    const nuevosErrores = {};

    // Validar nombre
    if (!nombre.trim()) {
      nuevosErrores.nombre = 'El nombre de la rúbrica es requerido';
    } else if (nombre.length > LIMITS_NUEVOS.MAX_NOMBRE_RUBRICA) {
      nuevosErrores.nombre = `El nombre no debe exceder ${LIMITS_NUEVOS.MAX_NOMBRE_RUBRICA} caracteres`;
    }

    // Validar grado
    if (!grado) {
      nuevosErrores.grado = 'El grado es requerido';
    }

    // Validar asignatura
    if (!asignatura) {
      nuevosErrores.asignatura = 'La asignatura es requerida';
    }

    // Validar criterios (cantidad)
    if (criterios.length < LIMITS_NUEVOS.MIN_CRITERIOS_RUBRICA) {
      nuevosErrores.criterios = `La rúbrica debe tener al menos ${LIMITS_NUEVOS.MIN_CRITERIOS_RUBRICA} criterios`;
    } else if (criterios.length > LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA) {
      nuevosErrores.criterios = `La rúbrica no debe tener más de ${LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA} criterios`;
    }

    // Validar cada criterio
    criterios.forEach((criterio, i) => {
      if (!criterio.nombre.trim()) {
        nuevosErrores[`criterio_${i}_nombre`] = `El nombre del criterio ${i + 1} es requerido`;
      } else if (criterio.nombre.length > LIMITS_NUEVOS.MAX_NOMBRE_CRITERIO) {
        nuevosErrores[`criterio_${i}_nombre`] = `El nombre del criterio ${i + 1} no debe exceder ${LIMITS_NUEVOS.MAX_NOMBRE_CRITERIO} caracteres`;
      }

      // Validar descriptores
      const descriptores = ['descriptorNivel4', 'descriptorNivel3', 'descriptorNivel2', 'descriptorNivel1'];
      descriptores.forEach((key) => {
        if (criterio[key] && criterio[key].length > LIMITS_NUEVOS.MAX_DESCRIPTOR) {
          nuevosErrores[`criterio_${i}_${key}`] = `El descriptor no debe exceder ${LIMITS_NUEVOS.MAX_DESCRIPTOR} caracteres`;
        }
      });
    });

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  }, [nombre, grado, asignatura, criterios]);

  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    if (!validar()) return;

    onGuardar({
      nombre: nombre.trim(),
      grado,
      asignatura,
      criterios: criterios.map((c) => ({
        nombre: c.nombre.trim(),
        descriptorNivel4: c.descriptorNivel4.trim(),
        descriptorNivel3: c.descriptorNivel3.trim(),
        descriptorNivel2: c.descriptorNivel2.trim(),
        descriptorNivel1: c.descriptorNivel1.trim(),
      })),
    });
  }, [validar, onGuardar, nombre, grado, asignatura, criterios]);

  const handleCriterioChange = useCallback((index, field, value) => {
    setCriterios((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  }, []);

  const agregarCriterio = useCallback(() => {
    if (criterios.length >= LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA) return;
    setCriterios((prev) => [...prev, crearCriterioVacio()]);
  }, [criterios.length]);

  const eliminarCriterio = useCallback((index) => {
    if (criterios.length <= LIMITS_NUEVOS.MIN_CRITERIOS_RUBRICA) return;
    setCriterios((prev) => prev.filter((_, i) => i !== index));
  }, [criterios.length]);

  return (
    <form className={styles.container} onSubmit={handleSubmit} noValidate>
      <div className={styles.header}>
        <PencilSimple size={22} weight="regular" aria-hidden="true" />
        <h3 className={styles.titulo}>
          {rubricaInicial ? 'Editar rúbrica' : 'Crear rúbrica'}
        </h3>
      </div>

      {/* Campos generales */}
      <div className={styles.fieldGroup}>
        <label className={styles.label} htmlFor="rubrica-nombre">
          Nombre de la rúbrica
        </label>
        <input
          id="rubrica-nombre"
          type="text"
          className={`${styles.input} ${errores.nombre ? styles.inputError : ''}`}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={LIMITS_NUEVOS.MAX_NOMBRE_RUBRICA}
          placeholder="Ej: Evaluación de lectura comprensiva"
          aria-invalid={!!errores.nombre}
          aria-describedby={errores.nombre ? 'error-nombre' : undefined}
        />
        {errores.nombre && (
          <span id="error-nombre" className={styles.errorMsg} role="alert">
            {errores.nombre}
          </span>
        )}
      </div>

      <div className={styles.row}>
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="rubrica-grado">
            Grado
          </label>
          <select
            id="rubrica-grado"
            className={`${styles.select} ${errores.grado ? styles.inputError : ''}`}
            value={grado}
            onChange={(e) => setGrado(e.target.value)}
            aria-invalid={!!errores.grado}
            aria-describedby={errores.grado ? 'error-grado' : undefined}
          >
            <option value="">Seleccionar grado</option>
            {GRADOS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          {errores.grado && (
            <span id="error-grado" className={styles.errorMsg} role="alert">
              {errores.grado}
            </span>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="rubrica-asignatura">
            Asignatura
          </label>
          <select
            id="rubrica-asignatura"
            className={`${styles.select} ${errores.asignatura ? styles.inputError : ''}`}
            value={asignatura}
            onChange={(e) => setAsignatura(e.target.value)}
            aria-invalid={!!errores.asignatura}
            aria-describedby={errores.asignatura ? 'error-asignatura' : undefined}
          >
            <option value="">Seleccionar asignatura</option>
            {ASIGNATURAS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          {errores.asignatura && (
            <span id="error-asignatura" className={styles.errorMsg} role="alert">
              {errores.asignatura}
            </span>
          )}
        </div>
      </div>

      {/* Criterios */}
      <div className={styles.criteriosSection}>
        <div className={styles.criteriosHeader}>
          <span className={styles.criteriosTitle}>
            Criterios ({criterios.length}/{LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA})
          </span>
          <button
            type="button"
            className={styles.addBtn}
            onClick={agregarCriterio}
            disabled={criterios.length >= LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA}
            aria-label="Agregar criterio"
          >
            <Plus size={18} weight="bold" aria-hidden="true" />
            Agregar
          </button>
        </div>

        {errores.criterios && (
          <span className={styles.errorMsg} role="alert">
            {errores.criterios}
          </span>
        )}

        {criterios.map((criterio, index) => (
          <div key={index} className={styles.criterioCard}>
            <div className={styles.criterioHeader}>
              <span className={styles.criterioNum}>Criterio {index + 1}</span>
              <button
                type="button"
                className={styles.deleteBtn}
                onClick={() => eliminarCriterio(index)}
                disabled={criterios.length <= LIMITS_NUEVOS.MIN_CRITERIOS_RUBRICA}
                aria-label={`Eliminar criterio ${index + 1}`}
              >
                <Trash size={18} weight="regular" aria-hidden="true" />
              </button>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.labelSm} htmlFor={`criterio-nombre-${index}`}>
                Nombre del criterio
              </label>
              <input
                id={`criterio-nombre-${index}`}
                type="text"
                className={`${styles.input} ${errores[`criterio_${index}_nombre`] ? styles.inputError : ''}`}
                value={criterio.nombre}
                onChange={(e) => handleCriterioChange(index, 'nombre', e.target.value)}
                maxLength={LIMITS_NUEVOS.MAX_NOMBRE_CRITERIO}
                placeholder="Ej: Comprensión lectora"
                aria-invalid={!!errores[`criterio_${index}_nombre`]}
              />
              {errores[`criterio_${index}_nombre`] && (
                <span className={styles.errorMsg} role="alert">
                  {errores[`criterio_${index}_nombre`]}
                </span>
              )}
            </div>

            <div className={styles.descriptoresGrid}>
              {[
                { key: 'descriptorNivel4', label: 'IV Destacado', color: styles.labelNivel4 },
                { key: 'descriptorNivel3', label: 'III Satisfactorio', color: styles.labelNivel3 },
                { key: 'descriptorNivel2', label: 'II En desarrollo', color: styles.labelNivel2 },
                { key: 'descriptorNivel1', label: 'I Requiere apoyo', color: styles.labelNivel1 },
              ].map((nivel) => (
                <div key={nivel.key} className={styles.fieldGroup}>
                  <label
                    className={`${styles.labelSm} ${nivel.color}`}
                    htmlFor={`criterio-${index}-${nivel.key}`}
                  >
                    {nivel.label}
                  </label>
                  <textarea
                    id={`criterio-${index}-${nivel.key}`}
                    className={`${styles.textarea} ${errores[`criterio_${index}_${nivel.key}`] ? styles.inputError : ''}`}
                    value={criterio[nivel.key]}
                    onChange={(e) => handleCriterioChange(index, nivel.key, e.target.value)}
                    maxLength={LIMITS_NUEVOS.MAX_DESCRIPTOR}
                    rows={2}
                    placeholder={`Descriptor para ${nivel.label}`}
                  />
                  {errores[`criterio_${index}_${nivel.key}`] && (
                    <span className={styles.errorMsg} role="alert">
                      {errores[`criterio_${index}_${nivel.key}`]}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Botones de acción */}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={onCancelar}
        >
          Cancelar
        </button>
        <button type="submit" className={styles.submitBtn}>
          {rubricaInicial ? 'Guardar cambios' : 'Crear rúbrica'}
        </button>
      </div>
    </form>
  );
}

RubricaForm.propTypes = {
  onGuardar: PropTypes.func.isRequired,
  onCancelar: PropTypes.func.isRequired,
  rubricaInicial: PropTypes.shape({
    nombre: PropTypes.string,
    grado: PropTypes.string,
    asignatura: PropTypes.string,
    criterios: PropTypes.arrayOf(
      PropTypes.shape({
        nombre: PropTypes.string,
        descriptorNivel4: PropTypes.string,
        descriptorNivel3: PropTypes.string,
        descriptorNivel2: PropTypes.string,
        descriptorNivel1: PropTypes.string,
      })
    ),
  }),
};
