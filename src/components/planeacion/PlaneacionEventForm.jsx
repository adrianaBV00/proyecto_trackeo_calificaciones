import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowSquareOut, Info } from '@phosphor-icons/react';
import { Input, Button } from '../common';
import { db } from '../../data/db.js';
import styles from './PlaneacionEventForm.module.css';

/**
 * Formulario para crear/editar un evento de planeación semanal.
 *
 * Pre-fill en edición:
 *   - nombre, concepto, descripción → se cargan en el useEffect de initialData
 *   - areaEvaluacionId → se resuelve en un useEffect separado que espera a que
 *     areasEvaluacion cargue desde useLiveQuery (evita la race condition)
 *
 * Bridge a Calificaciones:
 *   - Checkbox "Crear también como actividad" — solo visible en creación.
 *   - Banner informativo explica que sin el checkbox el evento NO aparece
 *     en la tabla de Calificaciones.
 */
export default function PlaneacionEventForm({
  initialData,
  prefilledAsignatura,
  prefilledFecha,
  prefilledAsignaturaId,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [nombre, setNombre]                     = useState('');
  const [areaEvaluacionId, setAreaEvaluacionId] = useState('');
  const [concepto, setConcepto]                 = useState('');
  const [descripcion, setDescripcion]           = useState('');
  const [crearActividad, setCrearActividad]     = useState(false);
  const [errors, setErrors]                     = useState({});

  // ─── Datos desde BD ─────────────────────────────────────────────────────────
  const areasEvaluacion = useLiveQuery(
    () => db.areasEvaluacion?.toArray().catch(() => []) ?? Promise.resolve([]),
    [],
    []
  );

  const conceptosSugeridos = useLiveQuery(async () => {
    try {
      const evals = await db.evaluaciones.toArray();
      return [...new Set(
        evals.map(e => e.concepto).filter(c => c && c.trim())
      )].sort();
    } catch { return []; }
  }, [], []);

  // ─── Pre-fill al abrir en modo edición ──────────────────────────────────────
  // Campos de texto: se sincronizan siempre que initialData cambia.
  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre || '');
      setConcepto(initialData.concepto || '');
      setDescripcion(initialData.descripcion || '');
    } else {
      setNombre('');
      setConcepto('');
      setDescripcion('');
      setAreaEvaluacionId('');
    }
    setCrearActividad(false);
    setErrors({});
  }, [initialData]);

  // areaEvaluacionId: se resuelve en un efecto separado que depende TANTO de
  // initialData COMO de areasEvaluacion, ya que las áreas cargan de forma asíncrona
  // y pueden llegar después de que initialData ya fue establecido.
  useEffect(() => {
    if (!initialData?.areaEvaluacion || !areasEvaluacion?.length) return;
    const match = areasEvaluacion.find(
      a => a.nombre === initialData.areaEvaluacion
    );
    setAreaEvaluacionId(match ? String(match.id) : '');
  }, [initialData, areasEvaluacion]);

  // ─── Validación ─────────────────────────────────────────────────────────────
  function validate() {
    const newErrors = {};
    if (!nombre.trim()) {
      newErrors.nombre = 'El título es requerido';
    } else if (nombre.trim().length > 100) {
      newErrors.nombre = 'El título no puede exceder 100 caracteres';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    const areaSeleccionada = areasEvaluacion?.find(
      a => String(a.id) === areaEvaluacionId
    );

    onSubmit({
      nombre: nombre.trim(),
      concepto: concepto.trim() || null,
      areaEvaluacion: areaSeleccionada?.nombre || null,
      areaEvaluacionId: areaEvaluacionId || null,
      descripcion: descripcion.trim() || null,
      asignatura: prefilledAsignatura,
      asignaturaId: prefilledAsignaturaId || null,
      fecha: prefilledFecha,
      tipo: 'evaluacion',
      crearActividad: crearActividad && !initialData,
    });
  }

  const fechaDisplay = prefilledFecha
    ? new Date(prefilledFecha + 'T12:00:00').toLocaleDateString('es-MX', {
        weekday: 'long', day: 'numeric', month: 'long',
      })
    : '';

  const isEditing = !!initialData;

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>

      {/* ─── Banner: asignatura + fecha ───────────────────────────────────── */}
      <div className={styles.prefilledInfo}>
        <div className={styles.prefilledItem}>
          <span className={styles.prefilledLabel}>Asignatura</span>
          <span className={styles.prefilledValue}>{prefilledAsignatura}</span>
        </div>
        <div className={styles.prefilledItem}>
          <span className={styles.prefilledLabel}>Fecha</span>
          <span className={styles.prefilledValue}>{fechaDisplay}</span>
        </div>
      </div>

      {/* ─── Título ──────────────────────────────────────────────────────── */}
      <Input
        label="Título"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Examen de fracciones, Dictado semana 3"
        error={errors.nombre}
        required
        maxLength={100}
        autoFocus={!isEditing}
      />

      {/* ─── Área de evaluación — chips opcionales ───────────────────────── */}
      <div className={styles.fieldGroup}>
        <span className={styles.fieldLabel}>
          Área de evaluación{' '}
          <span className={styles.optional}>(opcional)</span>
        </span>

        {areasEvaluacion && areasEvaluacion.length > 0 ? (
          <div className={styles.areaChips} role="group" aria-label="Área de evaluación">
            {areasEvaluacion.map(area => {
              const isActive = areaEvaluacionId === String(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  className={`${styles.areaChip} ${isActive ? styles.areaChipActive : ''}`}
                  onClick={() =>
                    setAreaEvaluacionId(prev =>
                      prev === String(area.id) ? '' : String(area.id)
                    )
                  }
                  aria-pressed={isActive}
                >
                  {area.nombre}
                </button>
              );
            })}
          </div>
        ) : (
          <p className={styles.helperText}>
            No hay áreas configuradas.{' '}
            <a href="/configuracion" className={styles.configLink}>
              Agrégalas en Configuración
            </a>{' '}
            (Ej: Examen, Tarea, Proyecto…)
          </p>
        )}
      </div>

      {/* ─── Concepto ────────────────────────────────────────────────────── */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel} htmlFor="plan-concepto">
          Concepto{' '}
          <span className={styles.optional}>(opcional)</span>
        </label>
        <input
          id="plan-concepto"
          type="text"
          className={styles.conceptoInput}
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          placeholder="Ej: Fracciones equivalentes, Verbos irregulares…"
          maxLength={60}
          list="plan-conceptos-sugeridos"
        />
        <datalist id="plan-conceptos-sugeridos">
          {(conceptosSugeridos || []).map(c => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {conceptosSugeridos && conceptosSugeridos.length > 0 && (
          <div className={styles.conceptoChips} aria-label="Conceptos usados anteriormente">
            {conceptosSugeridos.slice(0, 8).map(c => (
              <button
                key={c}
                type="button"
                className={`${styles.conceptoChip} ${concepto === c ? styles.conceptoChipActive : ''}`}
                onClick={() => setConcepto(prev => (prev === c ? '' : c))}
                title={`Seleccionar "${c}"`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <span className={styles.helperText}>
          El concepto aparece en el mapa de dominio por alumno
        </span>
      </div>

      {/* ─── Descripción ─────────────────────────────────────────────────── */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel} htmlFor="plan-descripcion">
          Descripción{' '}
          <span className={styles.optional}>(opcional)</span>
        </label>
        <textarea
          id="plan-descripcion"
          className={styles.textarea}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Notas o detalles adicionales…"
          rows={2}
          maxLength={300}
        />
      </div>

      {/* ─── Bridge: calificaciones ──────────────────────────────────────── */}
      {!isEditing && (
        <>
          {/* Banner informativo siempre visible */}
          <div className={styles.bridgeBanner}>
            <Info size={16} weight="regular" className={styles.bridgeBannerIcon} aria-hidden="true" />
            <p className={styles.bridgeBannerText}>
              Los eventos de planeación <strong>no aparecen</strong> en la tabla de
              Calificaciones. Activa la opción de abajo para crearlos en ambos lugares.
            </p>
          </div>

          {/* Checkbox bridge */}
          <label className={`${styles.checkboxRow} ${crearActividad ? styles.checkboxRowActive : ''}`}>
            <input
              type="checkbox"
              className={styles.checkbox}
              checked={crearActividad}
              onChange={(e) => setCrearActividad(e.target.checked)}
            />
            <span className={styles.checkboxLabel}>
              Crear también como actividad en{' '}
              <span className={styles.checkboxLabelBold}>Mis Actividades</span>
              {' '}
              <ArrowSquareOut size={13} weight="regular" aria-hidden="true" />
            </span>
          </label>

          {crearActividad && (
            <p className={styles.bridgeHint}>
              Se creará la actividad con el mismo título, asignatura y fecha.
              Aparecerá en <strong>Calificaciones</strong> para que puedas registrar notas.
            </p>
          )}
        </>
      )}

      {/* ─── Acciones ────────────────────────────────────────────────────── */}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel} type="button" disabled={loading}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" loading={loading}>
          {isEditing ? 'Guardar cambios' : 'Crear evento'}
        </Button>
      </div>
    </form>
  );
}

PlaneacionEventForm.propTypes = {
  initialData: PropTypes.object,
  prefilledAsignatura: PropTypes.string.isRequired,
  prefilledFecha: PropTypes.string.isRequired,
  prefilledAsignaturaId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  loading: PropTypes.bool,
};
