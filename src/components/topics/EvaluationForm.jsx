import { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk, X, CaretDown, CaretRight } from '@phosphor-icons/react';
import { Button, Input } from '../common';
import { LIMITS } from '../../data';
import { obtenerRubricasCatalogo } from '../../services/rubricaService.js';
import { db } from '../../data/db.js';
import styles from './EvaluationForm.module.css';

/**
 * Formulario simplificado para crear/editar una evaluación.
 * 
 * Campos esenciales (siempre visibles):
 * - Nombre de la evaluación
 * - Asignatura (a qué materia pertenece)
 * - Fecha (default: hoy)
 * - Tipo de actividad (Examen, Tarea, etc.)
 * - Concepto (tag: Sumas, Restas, Verbos...)
 * 
 * Campos avanzados (colapsables):
 * - Periodo (auto-detectado por fecha si no se selecciona)
 * - Tipo de evaluación (numérica/rúbrica)
 * 
 * Las ponderaciones se manejan globalmente en Configuración, no por evaluación.
 */
export default function EvaluationForm({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
  groupGrado = '',
}) {
  // ─── Campos esenciales ──────────────────────────────────────────────────────
  const [nombre, setNombre] = useState(initialData?.nombre || '');
  const [fecha, setFecha] = useState(initialData?.fecha || new Date().toISOString().split('T')[0]);
  const [asignaturaId, setAsignaturaId] = useState(initialData?.asignaturaId ? String(initialData.asignaturaId) : '');
  const [areaEvaluacionId, setAreaEvaluacionId] = useState(initialData?.areaEvaluacionId ? String(initialData.areaEvaluacionId) : '');
  const [concepto, setConcepto] = useState(initialData?.concepto || '');

  // ─── Campos avanzados ───────────────────────────────────────────────────────
  const [showAdvanced, setShowAdvanced] = useState(() => {
    if (!initialData) return false;
    return !!(initialData.periodoId || initialData.tipoEvaluacion === 'rubrica');
  });
  const [periodoId, setPeriodoId] = useState(initialData?.periodoId ? String(initialData.periodoId) : '');
  const [tipoEvaluacion, setTipoEvaluacion] = useState(initialData?.tipoEvaluacion || 'numerica');
  const [rubricaId, setRubricaId] = useState(initialData?.rubricaId || '');
  const [asignaturaFiltro, setAsignaturaFiltro] = useState('');
  const [rubricasDisponibles, setRubricasDisponibles] = useState([]);
  const [loadingRubricas, setLoadingRubricas] = useState(false);

  // ─── Datos de configuración ─────────────────────────────────────────────────
  const [areasEvaluacion, setAreasEvaluacion] = useState([]);
  const [asignaturasList, setAsignaturasList] = useState([]);
  const [periodosGlobales, setPeriodosGlobales] = useState([]);
  const [conceptosSugeridos, setConceptosSugeridos] = useState([]);
  const [errors, setErrors] = useState({});

  const isEditing = !!initialData;

  // Cargar opciones desde BD
  useEffect(() => {
    async function loadOptions() {
      try {
        const [areas, periodos, evaluaciones, asignaturas] = await Promise.all([
          db.areasEvaluacion.toArray(),
          db.periodosGlobales.toArray(),
          db.evaluaciones.toArray(),
          db.asignaturas.toArray(),
        ]);
        setAreasEvaluacion(areas);
        setAsignaturasList(asignaturas);
        setPeriodosGlobales(periodos.sort((a, b) => (a.fechaInicio || '').localeCompare(b.fechaInicio || '')));
        const conceptosUnicos = [...new Set(
          evaluaciones.map(e => e.concepto).filter(c => c && c.trim())
        )].sort();
        setConceptosSugeridos(conceptosUnicos);
      } catch {
        setAreasEvaluacion([]);
        setAsignaturasList([]);
        setPeriodosGlobales([]);
        setConceptosSugeridos([]);
      }
    }
    loadOptions();
  }, []);

  // Sincronizar campos cuando cambia initialData (al abrir edición de otra evaluación)
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    if (initialData) {
      setNombre(initialData.nombre || '');
      setFecha(initialData.fecha || new Date().toISOString().split('T')[0]);
      setAsignaturaId(initialData.asignaturaId ? String(initialData.asignaturaId) : '');
      setAreaEvaluacionId(initialData.areaEvaluacionId ? String(initialData.areaEvaluacionId) : '');
      setConcepto(initialData.concepto || '');
      setPeriodoId(initialData.periodoId ? String(initialData.periodoId) : '');
      setTipoEvaluacion(initialData.tipoEvaluacion || 'numerica');
      setRubricaId(initialData.rubricaId || '');
      setShowAdvanced(!!(initialData.periodoId || initialData.tipoEvaluacion === 'rubrica'));
    } else {
      setNombre('');
      setFecha(new Date().toISOString().split('T')[0]);
      setAsignaturaId('');
      setAreaEvaluacionId('');
      setConcepto('');
      setPeriodoId('');
      setTipoEvaluacion('numerica');
      setRubricaId('');
      setAsignaturaFiltro('');
      setRubricasDisponibles([]);
      setShowAdvanced(false);
    }
    setErrors({});
  }

  // Cargar rúbricas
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

  // ─── Validación ─────────────────────────────────────────────────────────────
  function validate() {
    const newErrors = {};
    if (!nombre.trim()) {
      newErrors.nombre = 'El nombre es requerido';
    } else if (nombre.trim().length > LIMITS.MAX_EVALUATION_NAME_LENGTH) {
      newErrors.nombre = `Máximo ${LIMITS.MAX_EVALUATION_NAME_LENGTH} caracteres`;
    }
    if (!fecha) {
      newErrors.fecha = 'La fecha es requerida';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    // Auto-asignar periodo basado en fecha si no se seleccionó manualmente
    let finalPeriodoId = periodoId || null;
    if (!finalPeriodoId && fecha && periodosGlobales.length > 0) {
      const periodoDetectado = periodosGlobales.find(
        p => fecha >= p.fechaInicio && fecha <= p.fechaFin
      );
      if (periodoDetectado) {
        finalPeriodoId = String(periodoDetectado.id);
      }
    }

    onSubmit({
      nombre: nombre.trim(),
      fecha,
      asignaturaId: asignaturaId || null,
      concepto: concepto.trim() || null,
      ponderacion: null,
      periodoId: finalPeriodoId,
      areaEvaluacionId: areaEvaluacionId || null,
      tipoEvaluacion,
      rubricaId: tipoEvaluacion === 'rubrica' ? (rubricaId || null) : null,
    });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {/* ─── Campos esenciales ─────────────────────────────────────────── */}
      <Input
        label="¿Cómo se llama esta evaluación?"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Dictado semana 3, Examen de fracciones"
        maxLength={LIMITS.MAX_EVALUATION_NAME_LENGTH}
        error={errors.nombre}
        required
      />

      <div className={styles.rowFields}>
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="eval-asignatura-main">
            Asignatura
          </label>
          <select
            id="eval-asignatura-main"
            className={styles.dateInput}
            value={asignaturaId}
            onChange={(e) => setAsignaturaId(e.target.value)}
          >
            <option value="">Seleccionar asignatura...</option>
            {asignaturasList.map(asig => (
              <option key={asig.id} value={String(asig.id)}>{asig.nombre}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="eval-fecha">
            Fecha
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
            <span className={styles.errorMessage} role="alert">{errors.fecha}</span>
          )}
        </div>

        {areasEvaluacion.length > 0 && (
          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="eval-area">
              Tipo de actividad
            </label>
            <select
              id="eval-area"
              className={styles.dateInput}
              value={areaEvaluacionId}
              onChange={(e) => setAreaEvaluacionId(e.target.value)}
            >
              <option value="">Seleccionar...</option>
              {areasEvaluacion.map(area => (
                <option key={area.id} value={String(area.id)}>{area.nombre}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ─── Concepto (tag para diagnóstico) ───────────────────────────── */}
      <div className={styles.fieldGroup}>
        <label className={styles.label} htmlFor="eval-concepto">
          Concepto <span className={styles.optional}>(opcional — para diagnóstico)</span>
        </label>
        <input
          id="eval-concepto"
          type="text"
          className={styles.conceptoInput}
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          placeholder="Ej: Sumas, Restas, Verbos, Ortografía..."
          maxLength={60}
          list="conceptos-sugeridos"
        />
        <datalist id="conceptos-sugeridos">
          {conceptosSugeridos.map(c => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <span className={styles.helperText}>
          Si un alumno va mal, esta etiqueta te ayuda a ver en qué concepto específico tiene dificultad
        </span>
      </div>

      {/* ─── Sección avanzada colapsable ───────────────────────────────── */}
      <button
        type="button"
        className={styles.advancedToggle}
        onClick={() => setShowAdvanced(!showAdvanced)}
        aria-expanded={showAdvanced}
      >
        {showAdvanced ? <CaretDown size={16} weight="bold" /> : <CaretRight size={16} weight="bold" />}
        <span>Opciones avanzadas</span>
        {(periodoId || tipoEvaluacion === 'rubrica') && (
          <span className={styles.advancedBadge}>•</span>
        )}
      </button>

      {showAdvanced && (
        <div className={styles.advancedSection}>
          <div className={styles.fieldGroup}>
            <label className={styles.label} htmlFor="eval-periodo">
              Periodo
            </label>
            <select
              id="eval-periodo"
              className={styles.dateInput}
              value={periodoId}
              onChange={(e) => setPeriodoId(e.target.value)}
            >
              <option value="">Automático (según fecha)</option>
              {periodosGlobales.map(p => (
                <option key={p.id} value={String(p.id)}>{p.nombre}</option>
              ))}
            </select>
            <span className={styles.helperText}>
              Si no seleccionas periodo, se asigna automáticamente según la fecha
            </span>
          </div>

          {/* Tipo de evaluación */}
          <div className={styles.fieldGroup}>
            <span className={styles.label}>Método de calificación</span>
            <div className={styles.tipoEvaluacionGroup} role="group" aria-label="Tipo de evaluación">
              <button
                type="button"
                className={`${styles.tipoEvaluacionBtn} ${tipoEvaluacion === 'numerica' ? styles.tipoEvaluacionBtnActive : ''}`}
                onClick={() => { setTipoEvaluacion('numerica'); setRubricaId(''); }}
                aria-pressed={tipoEvaluacion === 'numerica'}
              >
                Numérica (0-10)
              </button>
              <button
                type="button"
                className={`${styles.tipoEvaluacionBtn} ${tipoEvaluacion === 'rubrica' ? styles.tipoEvaluacionBtnActive : ''}`}
                onClick={() => setTipoEvaluacion('rubrica')}
                aria-pressed={tipoEvaluacion === 'rubrica'}
              >
                Con rúbrica
              </button>
            </div>
          </div>

          {tipoEvaluacion === 'rubrica' && (
            <div className={styles.rowFields}>
              <div className={styles.fieldGroup}>
                <label className={styles.label} htmlFor="eval-asignatura">Asignatura</label>
                <select
                  id="eval-asignatura"
                  className={styles.dateInput}
                  value={asignaturaFiltro}
                  onChange={handleAsignaturaChange}
                >
                  <option value="">Seleccionar</option>
                  {['Español', 'Matemáticas', 'Ciencias Naturales', 'Historia', 'Geografía', 'Formación Cívica y Ética', 'Educación Artística', 'Educación Física'].map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.label} htmlFor="eval-rubrica">Rúbrica</label>
                <select
                  id="eval-rubrica"
                  className={styles.dateInput}
                  value={rubricaId}
                  onChange={(e) => setRubricaId(e.target.value)}
                  disabled={!asignaturaFiltro || loadingRubricas}
                >
                  <option value="">
                    {loadingRubricas ? 'Cargando...' : 'Seleccionar rúbrica'}
                  </option>
                  {rubricasDisponibles.map(r => (
                    <option key={r.id} value={r.id}>{r.nombre}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Acciones ──────────────────────────────────────────────────── */}
      <div className={styles.actions}>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={loading} icon={X}>
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="primary" loading={loading} icon={FloppyDisk}>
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
    concepto: PropTypes.string,
    periodoId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    areaEvaluacionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    tipoEvaluacion: PropTypes.string,
    rubricaId: PropTypes.string,
  }),
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  loading: PropTypes.bool,
  groupGrado: PropTypes.string,
};
