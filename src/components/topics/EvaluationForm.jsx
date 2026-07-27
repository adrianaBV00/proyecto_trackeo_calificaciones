import { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, X } from '@phosphor-icons/react';
import { Button, Input } from '../common';
import { LIMITS, PERIODOS_LIST } from '../../data';
import { obtenerRubricasCatalogo } from '../../services/rubricaService.js';
import styles from './EvaluationForm.module.css';

const ASIGNATURAS = [
  'Español',
  'Matemáticas',
  'Ciencias Naturales',
  'Historia',
  'Geografía',
  'Formación Cívica y Ética',
  'Educación Artística',
  'Educación Física',
];

/**
 * Formulario para crear/editar una evaluación.
 * Campos: nombre (max 100 chars), fecha, ponderación opcional (1-100%), periodo/trimestre,
 * tipo de evaluación (numérica/rúbrica), y selector de rúbrica cuando aplica.
 */
export default function EvaluationForm({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
  groupGrado = '',
}) {
  const [nombre, setNombre] = useState('');
  const [fecha, setFecha] = useState('');
  const [ponderacion, setPonderacion] = useState('');
  const [periodoId, setPeriodoId] = useState('');
  const [tipoEvaluacion, setTipoEvaluacion] = useState('numerica');
  const [rubricaId, setRubricaId] = useState('');
  const [asignaturaFiltro, setAsignaturaFiltro] = useState('');
  const [rubricasDisponibles, setRubricasDisponibles] = useState([]);
  const [loadingRubricas, setLoadingRubricas] = useState(false);
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre || '');
      setFecha(initialData.fecha || '');
      setPonderacion(
        initialData.ponderacion != null ? String(initialData.ponderacion) : ''
      );
      setPeriodoId(initialData.periodoId || '');
      setTipoEvaluacion(initialData.tipoEvaluacion || 'numerica');
      setRubricaId(initialData.rubricaId || '');
    } else {
      setNombre('');
      setFecha('');
      setPonderacion('');
      setPeriodoId('');
      setTipoEvaluacion('numerica');
      setRubricaId('');
      setAsignaturaFiltro('');
      setRubricasDisponibles([]);
    }
    setErrors({});
  }, [initialData]);

  // Cargar rúbricas cuando se selecciona asignatura y tipo es 'rubrica'
  const cargarRubricas = useCallback(async (asignatura) => {
    if (!groupGrado || !asignatura) {
      setRubricasDisponibles([]);
      return;
    }
    try {
      setLoadingRubricas(true);
      const resultado = await obtenerRubricasCatalogo(groupGrado, asignatura);
      setRubricasDisponibles(resultado);
    } catch {
      setRubricasDisponibles([]);
    } finally {
      setLoadingRubricas(false);
    }
  }, [groupGrado]);

  function handleAsignaturaChange(e) {
    const value = e.target.value;
    setAsignaturaFiltro(value);
    setRubricaId('');
    cargarRubricas(value);
  }

  function handleTipoEvaluacionChange(tipo) {
    setTipoEvaluacion(tipo);
    if (tipo === 'numerica') {
      setRubricaId('');
      setAsignaturaFiltro('');
      setRubricasDisponibles([]);
    }
  }

  function validate() {
    const newErrors = {};

    if (!nombre.trim()) {
      newErrors.nombre = 'El nombre de la evaluación es requerido';
    } else if (nombre.trim().length > LIMITS.MAX_EVALUATION_NAME_LENGTH) {
      newErrors.nombre = `Máximo ${LIMITS.MAX_EVALUATION_NAME_LENGTH} caracteres`;
    }

    if (!fecha) {
      newErrors.fecha = 'La fecha es requerida';
    }

    if (ponderacion !== '') {
      const peso = Number(ponderacion);
      if (!Number.isInteger(peso) || peso < LIMITS.MIN_WEIGHT || peso > LIMITS.MAX_WEIGHT) {
        newErrors.ponderacion = `La ponderación debe ser un número entero entre ${LIMITS.MIN_WEIGHT} y ${LIMITS.MAX_WEIGHT}`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    const data = {
      nombre: nombre.trim(),
      fecha,
      ponderacion: ponderacion !== '' ? Number(ponderacion) : null,
      periodoId: periodoId || null,
      tipoEvaluacion,
      rubricaId: tipoEvaluacion === 'rubrica' ? (rubricaId || null) : null,
    };

    onSubmit(data);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Input
        label="Nombre de la evaluación"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Examen parcial 1, Tarea semana 3"
        maxLength={LIMITS.MAX_EVALUATION_NAME_LENGTH}
        error={errors.nombre}
        required
        helperText={`${nombre.length}/${LIMITS.MAX_EVALUATION_NAME_LENGTH} caracteres`}
      />

      <div className={styles.fieldGroup}>
        <label className={styles.label} htmlFor="eval-fecha">
          Fecha <span aria-hidden="true">*</span>
        </label>
        <input
          id="eval-fecha"
          type="date"
          className={`${styles.dateInput} ${errors.fecha ? styles.inputError : ''}`}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          required
          aria-invalid={!!errors.fecha}
        />
        {errors.fecha && (
          <span className={styles.errorMessage} role="alert">
            {errors.fecha}
          </span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label className={styles.label} htmlFor="eval-ponderacion">
          Ponderación (%) <span className={styles.optional}>(opcional)</span>
        </label>
        <input
          id="eval-ponderacion"
          type="number"
          className={`${styles.numberInput} ${errors.ponderacion ? styles.inputError : ''}`}
          value={ponderacion}
          onChange={(e) => setPonderacion(e.target.value)}
          placeholder="Ej: 25"
          min={LIMITS.MIN_WEIGHT}
          max={LIMITS.MAX_WEIGHT}
          step="1"
          aria-invalid={!!errors.ponderacion}
          aria-describedby="ponderacion-help"
        />
        <span id="ponderacion-help" className={styles.helperText}>
          Valor entre {LIMITS.MIN_WEIGHT}% y {LIMITS.MAX_WEIGHT}%. Dejar vacío para promedio simple.
        </span>
        {errors.ponderacion && (
          <span className={styles.errorMessage} role="alert">
            {errors.ponderacion}
          </span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label className={styles.label} htmlFor="eval-periodo">
          Periodo / Trimestre <span className={styles.optional}>(opcional)</span>
        </label>
        <select
          id="eval-periodo"
          className={styles.dateInput}
          value={periodoId}
          onChange={(e) => setPeriodoId(e.target.value)}
          aria-describedby="periodo-help"
        >
          <option value="">Sin periodo asignado</option>
          {PERIODOS_LIST.map(p => (
            <option key={p.id} value={p.id}>{p.nombre}</option>
          ))}
        </select>
        <span id="periodo-help" className={styles.helperText}>
          Asigna esta evaluación a un trimestre para filtrar por periodo.
        </span>
      </div>

      <div className={styles.fieldGroup}>
        <span className={styles.label}>Tipo de evaluación</span>
        <div className={styles.tipoEvaluacionGroup} role="group" aria-label="Tipo de evaluación">
          <button
            type="button"
            className={`${styles.tipoEvaluacionBtn} ${tipoEvaluacion === 'numerica' ? styles.tipoEvaluacionBtnActive : ''}`}
            onClick={() => handleTipoEvaluacionChange('numerica')}
            aria-pressed={tipoEvaluacion === 'numerica'}
          >
            Numérica directa
          </button>
          <button
            type="button"
            className={`${styles.tipoEvaluacionBtn} ${tipoEvaluacion === 'rubrica' ? styles.tipoEvaluacionBtnActive : ''}`}
            onClick={() => handleTipoEvaluacionChange('rubrica')}
            aria-pressed={tipoEvaluacion === 'rubrica'}
          >
            Con rúbrica
          </button>
        </div>
      </div>

      {tipoEvaluacion === 'rubrica' && (
        <>
          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="eval-asignatura">
              Asignatura
            </label>
            <select
              id="eval-asignatura"
              className={styles.dateInput}
              value={asignaturaFiltro}
              onChange={handleAsignaturaChange}
              aria-describedby="asignatura-help"
            >
              <option value="">Seleccionar asignatura</option>
              {ASIGNATURAS.map(a => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <span id="asignatura-help" className={styles.helperText}>
              Selecciona la asignatura para filtrar las rúbricas disponibles.
            </span>
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="eval-rubrica">
              Rúbrica
            </label>
            <select
              id="eval-rubrica"
              className={styles.dateInput}
              value={rubricaId}
              onChange={(e) => setRubricaId(e.target.value)}
              disabled={!asignaturaFiltro || loadingRubricas}
              aria-describedby="rubrica-help"
            >
              <option value="">
                {loadingRubricas
                  ? 'Cargando rúbricas...'
                  : rubricasDisponibles.length === 0 && asignaturaFiltro
                    ? 'No hay rúbricas disponibles'
                    : 'Seleccionar rúbrica'}
              </option>
              {rubricasDisponibles.map(r => (
                <option key={r.id} value={r.id}>{r.nombre}</option>
              ))}
            </select>
            <span id="rubrica-help" className={styles.helperText}>
              Vincula una rúbrica para evaluar con criterios y niveles de desempeño.
            </span>
          </div>
        </>
      )}

      <div className={styles.actions}>
        {onCancel && (
          <Button
            variant="secondary"
            onClick={onCancel}
            disabled={loading}
            icon={X}
          >
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          loading={loading}
          icon={FloppyDisk}
        >
          {isEditing ? 'Guardar cambios' : 'Agregar evaluación'}
        </Button>
      </div>
    </form>
  );
}

EvaluationForm.propTypes = {
  initialData: PropTypes.shape({
    nombre: PropTypes.string,
    fecha: PropTypes.string,
    ponderacion: PropTypes.number,
    periodoId: PropTypes.string,
    tipoEvaluacion: PropTypes.string,
    rubricaId: PropTypes.string,
  }),
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  loading: PropTypes.bool,
  groupGrado: PropTypes.string,
};
