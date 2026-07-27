import { useState, useEffect } from 'react';
import { Plus, PencilSimple, Trash, CalendarBlank } from '@phosphor-icons/react';
import { ConfirmDialog, Toast } from '../common';
import PresetSEPButton from './PresetSEPButton';
import {
  getCiclosEscolares,
  crearCicloEscolarGlobal,
  eliminarCicloEscolar,
  validarFechasCiclo,
  generarPeriodos,
  validarPeriodosNoSolapados,
  limpiarEventosPeriodo,
  registrarPeriodosEnCalendario,
} from '../../services/cicloEscolarService';
import styles from './SeccionCicloEscolar.module.css';

/**
 * Mapa de tipos de división a cantidad de periodos y label.
 */
const DIVISIONES = {
  bimestre: { cantidad: 5, label: 'Bimestre' },
  trimestre: { cantidad: 3, label: 'Trimestre' },
  semestre: { cantidad: 2, label: 'Semestre' },
  cuatrimestre: { cantidad: 3, label: 'Cuatrimestre' },
};

/**
 * Formatea una fecha ISO a formato legible dd/mm/yyyy.
 */
function formatFecha(fechaISO) {
  if (!fechaISO) return '';
  const [year, month, day] = fechaISO.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Abreviaciones de meses en español.
 */
const MESES_ABREV = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/**
 * Formatea las fechas de un ciclo escolar de forma inteligente:
 * - Si (yearFin - yearInicio) >= 1 → "2024 - 2025"
 * - Else → "Ago - Dic 2024"
 */
export function formatCicloLabel(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return '';
  const [yearInicio, monthInicio] = fechaInicio.split('-').map(Number);
  const [yearFin, monthFin] = fechaFin.split('-').map(Number);

  if (yearFin - yearInicio >= 1) {
    return `${yearInicio} - ${yearFin}`;
  }
  return `${MESES_ABREV[monthInicio - 1]} - ${MESES_ABREV[monthFin - 1]} ${yearFin}`;
}

/**
 * Sección Ciclo Escolar del Centro de Configuración.
 * Muestra ciclo activo destacado, lista de ciclos, y permite crear/editar/eliminar.
 */
export default function SeccionCicloEscolar() {
  const [ciclos, setCiclos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingCiclo, setEditingCiclo] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Form state
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [tipoDivision, setTipoDivision] = useState('bimestre');
  const [formError, setFormError] = useState('');
  const [periodosEditables, setPeriodosEditables] = useState([]);

  // Flag to skip auto-seed effect when preset is applied
  const [presetApplied, setPresetApplied] = useState(false);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const cargarCiclos = async () => {
    try {
      setLoading(true);
      const data = await getCiclosEscolares();
      setCiclos(data);
    } catch {
      setError('Error al cargar ciclos escolares');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const data = await getCiclosEscolares();
        if (!cancelled) setCiclos(data);
      } catch {
        if (!cancelled) setError('Error al cargar ciclos escolares');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Identify active cycle (fechaFin > today)
  const hoy = new Date().toISOString().split('T')[0];
  const cicloActivo = ciclos.find((c) => c.fechaFin > hoy);

  // Regenerate periods: called by "Regenerar fechas" button
  function handleRegenerarPeriodos() {
    if (fechaInicio && fechaFin && validarFechasCiclo(fechaInicio, fechaFin)) {
      try {
        const generated = generarPeriodos(fechaInicio, fechaFin, tipoDivision);
        setPeriodosEditables(generated.map(p => ({ ...p })));
      } catch {
        // ignore
      }
    }
  }

  /**
   * Maneja la aplicación del preset SEP: pre-llena tipo de división,
   * fechas del ciclo y periodos editables con los trimestres oficiales.
   * El usuario puede editar las fechas antes de guardar.
   */
  function handleApplyPreset(preset) {
    setPresetApplied(true);
    setTipoDivision(preset.tipoDivision);
    // Set ciclo dates from first and last periodo
    const primerPeriodo = preset.periodos[0];
    const ultimoPeriodo = preset.periodos[preset.periodos.length - 1];
    setFechaInicio(primerPeriodo.fechaInicio);
    setFechaFin(ultimoPeriodo.fechaFin);
    // Pre-fill editable periods directly from preset
    setPeriodosEditables(preset.periodos.map(p => ({ ...p })));
  }

  // Auto-seed editable periods when fechaInicio/fechaFin/tipoDivision changes
  useEffect(() => {
    // Skip auto-seed if preset was just applied (preset sets its own periods)
    if (presetApplied) {
      setPresetApplied(false);
      return;
    }
    if (fechaInicio && fechaFin && validarFechasCiclo(fechaInicio, fechaFin)) {
      try {
        const generated = generarPeriodos(fechaInicio, fechaFin, tipoDivision);
        setPeriodosEditables(generated.map(p => ({ ...p })));
      } catch {
        // ignore invalid combos
      }
    } else {
      setPeriodosEditables([]);
    }
  }, [fechaInicio, fechaFin, tipoDivision]);

  function handlePeriodoFechaChange(index, field, value) {
    setPeriodosEditables(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  }

  function resetForm() {
    setFechaInicio('');
    setFechaFin('');
    setTipoDivision('bimestre');
    setFormError('');
    setPeriodosEditables([]);
    setPresetApplied(false);
    setShowForm(false);
    setEditingCiclo(null);
  }

  function handleNuevo() {
    resetForm();
    setShowForm(true);
  }

  function handleEditar(ciclo) {
    setEditingCiclo(ciclo);
    setFechaInicio(ciclo.fechaInicio);
    setFechaFin(ciclo.fechaFin);
    setTipoDivision(ciclo.tipoDivision);
    setShowForm(true);
    setFormError('');
  }

  function handleCancelar() {
    resetForm();
  }

  async function handleGuardar(e) {
    e.preventDefault();
    setFormError('');

    // Validate dates
    if (!fechaInicio || !fechaFin) {
      setFormError('Debe ingresar fecha de inicio y fecha de fin');
      return;
    }

    if (!validarFechasCiclo(fechaInicio, fechaFin)) {
      setFormError('La fecha de fin debe ser posterior a la fecha de inicio');
      return;
    }

    // Use the user-edited periods for validation
    const periodosParaGuardar = periodosEditables.length > 0
      ? periodosEditables
      : generarPeriodos(fechaInicio, fechaFin, tipoDivision);

    const validacion = validarPeriodosNoSolapados(periodosParaGuardar, fechaInicio, fechaFin);
    if (!validacion.valido) {
      setFormError(validacion.error);
      return;
    }

    setSaving(true);
    try {
      if (editingCiclo) {
        // Update: delete old and recreate
        await eliminarCicloEscolar(editingCiclo.id);
        const result = await crearCicloEscolarGlobal({
          fechaInicio,
          fechaFin,
          tipoDivision,
          periodosCustom: periodosParaGuardar,
        });

        // Register periods as calendar events
        await registrarPeriodosEnCalendario(result.periodos, fechaInicio, fechaFin);
        setToast({ message: 'Ciclo actualizado. Los periodos se han registrado en el calendario.', variant: 'success' });
      } else {
        // Create new
        const result = await crearCicloEscolarGlobal({
          fechaInicio,
          fechaFin,
          tipoDivision,
          periodosCustom: periodosParaGuardar,
        });

        // Register periods as calendar events
        await registrarPeriodosEnCalendario(result.periodos, fechaInicio, fechaFin);
        setToast({ message: 'Ciclo creado. Los periodos se han registrado en el calendario.', variant: 'success' });
      }

      resetForm();
      await cargarCiclos();
    } catch (err) {
      setFormError(err.message || 'Error al guardar el ciclo escolar');
    } finally {
      setSaving(false);
    }
  }

  function handleEliminar(ciclo) {
    setDeleteTarget(ciclo);
    setDeleteError('');
  }

  async function confirmarEliminar() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await eliminarCicloEscolar(deleteTarget.id);
      // Limpiar eventos de calendario asociados al ciclo eliminado
      await limpiarEventosPeriodo();
      setDeleteTarget(null);
      await cargarCiclos();
    } catch (err) {
      setDeleteError(err.message || 'Error al eliminar');
    } finally {
      setDeleting(false);
    }
  }

  function handleToggleAll() {
    setShowAll((prev) => !prev);
  }

  if (loading) {
    return (
      <div className={styles.container}>
        <p className={styles.loadingText}>Cargando ciclos escolares...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Active cycle highlight */}
      {cicloActivo ? (
        <div
          className={styles.activoCiclo}
          onClick={handleToggleAll}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleToggleAll()}
          aria-expanded={showAll}
          aria-label="Ciclo escolar activo. Toque para ver todos los ciclos."
        >
          <span className={styles.activoLabel}>Ciclo activo</span>
          <span className={styles.activoFechas}>
            {formatCicloLabel(cicloActivo.fechaInicio, cicloActivo.fechaFin)}
          </span>
          <span className={styles.activoMeta}>
            <span>{DIVISIONES[cicloActivo.tipoDivision]?.label || cicloActivo.tipoDivision}</span>
            <span>•</span>
            <span>{cicloActivo.periodos?.length || 0} periodos</span>
          </span>
        </div>
      ) : (
        <div className={styles.noActivo}>
          <CalendarBlank size={24} weight="regular" />
          <p>No hay ciclo escolar activo</p>
        </div>
      )}

      {/* All cycles list (shown when active cycle is tapped) */}
      {showAll && ciclos.length > 0 && (
        <ul className={styles.ciclosList} aria-label="Lista de ciclos escolares">
          {ciclos.map((ciclo) => (
            <li key={ciclo.id} className={styles.cicloItem}>
              <div className={styles.cicloInfo}>
                <span className={styles.cicloFechas}>
                  {formatCicloLabel(ciclo.fechaInicio, ciclo.fechaFin)}
                </span>
                <span className={styles.cicloMeta}>
                  {DIVISIONES[ciclo.tipoDivision]?.label || ciclo.tipoDivision} · {ciclo.periodos?.length || 0} periodos
                </span>
              </div>
              <div className={styles.cicloActions}>
                <button
                  type="button"
                  className={styles.btnIcon}
                  onClick={() => handleEditar(ciclo)}
                  aria-label={`Editar ciclo ${formatFecha(ciclo.fechaInicio)} - ${formatFecha(ciclo.fechaFin)}`}
                  disabled={saving}
                >
                  <PencilSimple size={18} weight="regular" />
                </button>
                <button
                  type="button"
                  className={`${styles.btnIcon} ${styles.btnIconDanger}`}
                  onClick={() => handleEliminar(ciclo)}
                  aria-label={`Eliminar ciclo ${formatFecha(ciclo.fechaInicio)} - ${formatFecha(ciclo.fechaFin)}`}
                  disabled={saving}
                >
                  <Trash size={18} weight="regular" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Error banner */}
      {error && <p className={styles.errorBanner}>{error}</p>}

      {/* Add button */}
      {!showForm && (
        <button
          type="button"
          className={styles.btnAgregar}
          onClick={handleNuevo}
          disabled={saving}
        >
          <Plus size={20} weight="regular" />
          Agregar nuevo ciclo escolar
        </button>
      )}

      {/* Creation / Edition form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleGuardar}>
          <h4 className={styles.formTitle}>
            {editingCiclo ? 'Editar ciclo escolar' : 'Nuevo ciclo escolar'}
          </h4>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label className={styles.formLabel} htmlFor="ciclo-fecha-inicio">
                Fecha de inicio
              </label>
              <input
                id="ciclo-fecha-inicio"
                type="date"
                className={`${styles.formInput} ${formError && !fechaInicio ? styles.inputError : ''}`}
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                disabled={saving}
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.formLabel} htmlFor="ciclo-fecha-fin">
                Fecha de fin
              </label>
              <input
                id="ciclo-fecha-fin"
                type="date"
                className={`${styles.formInput} ${formError && !fechaFin ? styles.inputError : ''}`}
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.formLabel} htmlFor="ciclo-tipo-division">
              Tipo de división de periodos
            </label>
            <select
              id="ciclo-tipo-division"
              className={styles.formSelect}
              value={tipoDivision}
              onChange={(e) => setTipoDivision(e.target.value)}
              disabled={saving}
            >
              <option value="bimestre">Bimestre (5 periodos)</option>
              <option value="trimestre">Trimestre (3 periodos)</option>
              <option value="semestre">Semestre (2 periodos)</option>
              <option value="cuatrimestre">Cuatrimestre (3 periodos)</option>
            </select>
          </div>

          {/* Botón para pre-llenar con distribución SEP oficial */}
          <PresetSEPButton onApplyPreset={handleApplyPreset} />

          {/* Editable periods */}
          {periodosEditables.length > 0 && (
            <div className={styles.periodosPreview}>
              <div className={styles.periodosHeader}>
                <p className={styles.periodosTitle}>Periodos:</p>
                <button
                  type="button"
                  className={styles.btnRegenerar}
                  onClick={handleRegenerarPeriodos}
                  disabled={saving}
                  aria-label="Regenerar periodos automáticamente"
                >
                  Regenerar fechas
                </button>
              </div>
              {periodosEditables.map((p, idx) => (
                <div key={idx} className={styles.periodoRow}>
                  <span className={styles.periodoNombre}>{p.nombre}</span>
                  <input
                    type="date"
                    className={styles.periodoInput}
                    value={p.fechaInicio}
                    onChange={(e) => handlePeriodoFechaChange(idx, 'fechaInicio', e.target.value)}
                    disabled={saving}
                    aria-label={`Fecha inicio ${p.nombre}`}
                  />
                  <span className={styles.periodoSeparator}>—</span>
                  <input
                    type="date"
                    className={styles.periodoInput}
                    value={p.fechaFin}
                    onChange={(e) => handlePeriodoFechaChange(idx, 'fechaFin', e.target.value)}
                    disabled={saving}
                    aria-label={`Fecha fin ${p.nombre}`}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Form error */}
          {formError && <p className={styles.errorBanner}>{formError}</p>}

          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.btnCancelar}
              onClick={handleCancelar}
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.btnGuardar}
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmarEliminar}
        title="Eliminar ciclo escolar"
        message={
          deleteError
            ? deleteError
            : '¿Está seguro de eliminar este ciclo escolar? Esta acción no se puede deshacer.'
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
      />

      {/* Toast de éxito */}
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
