import { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '../context/AppContext.jsx';
import {
  obtenerPeriodosGrupo,
  guardarPeriodosGrupo,
  validarPeriodos,
} from '../services/periodoService.js';
import { Toast } from '../components/common';
import styles from './PeriodoConfigScreen.module.css';

const TRIMESTRES = [
  { periodoId: 'trimestre_1', label: 'Trimestre 1' },
  { periodoId: 'trimestre_2', label: 'Trimestre 2' },
  { periodoId: 'trimestre_3', label: 'Trimestre 3' },
];

/**
 * Pantalla de configuración de periodos del ciclo escolar.
 * Permite definir fechas de inicio y fin de cada trimestre para el grupo activo.
 */
export default function PeriodoConfigScreen() {
  const { activeGroupId } = useAppContext();

  const [periodos, setPeriodos] = useState(
    TRIMESTRES.map((t) => ({
      periodoId: t.periodoId,
      fechaInicio: '',
      fechaFin: '',
    }))
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Pre-cargar datos existentes al montar o cuando cambia el grupo (Req 1.6)
  useEffect(() => {
    let mounted = true;

    async function cargarDatos() {
      if (!activeGroupId) return;

      try {
        const datos = await obtenerPeriodosGrupo(activeGroupId);

        if (!mounted) return;

        // Mapear datos existentes a los trimestres
        const periodosActualizados = TRIMESTRES.map((t) => {
          const existente = datos.find((d) => d.periodoId === t.periodoId);
          return {
            periodoId: t.periodoId,
            fechaInicio: existente?.fechaInicio || '',
            fechaFin: existente?.fechaFin || '',
          };
        });

        setPeriodos(periodosActualizados);
        setErrors({});
      } catch (err) {
        console.warn('Error al cargar periodos:', err);
      }
    }

    cargarDatos();
    return () => { mounted = false; };
  }, [activeGroupId]);

  const handleFechaChange = useCallback((periodoId, campo, valor) => {
    setPeriodos((prev) =>
      prev.map((p) =>
        p.periodoId === periodoId ? { ...p, [campo]: valor } : p
      )
    );
    // Limpiar error del campo al editar
    setErrors((prev) => {
      if (!prev[periodoId]) return prev;
      const updated = { ...prev };
      delete updated[periodoId];
      return updated;
    });
  }, []);

  const handleGuardar = useCallback(async () => {
    if (!activeGroupId) return;

    // Validar con validarPeriodos (Req 1.3, 1.4)
    const validacion = validarPeriodos(periodos);

    if (!validacion.valido) {
      // Mapear errores a formato de estado { [periodoId]: { mensaje } }
      const nuevoErrores = {};
      for (const error of validacion.errores) {
        nuevoErrores[error.periodoId] = { mensaje: error.mensaje };
      }
      setErrors(nuevoErrores);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      await guardarPeriodosGrupo(activeGroupId, periodos);
      setToast({ message: 'Configuración de periodos guardada correctamente', variant: 'success' });
    } catch (err) {
      setToast({
        message: err.message || 'Error al guardar la configuración de periodos. Intenta de nuevo.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }, [activeGroupId, periodos]);

  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <header className={styles.header}>
          <h1 className={styles.title}>Configuración de Periodos</h1>
        </header>
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>
            Selecciona un grupo activo para configurar los periodos del ciclo escolar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Configuración de Periodos</h1>
        <p className={styles.subtitle}>
          Define las fechas de inicio y fin de cada trimestre para tu grupo activo.
        </p>
      </header>

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          handleGuardar();
        }}
        noValidate
      >
        {TRIMESTRES.map((trimestre) => {
          const periodo = periodos.find((p) => p.periodoId === trimestre.periodoId);
          const error = errors[trimestre.periodoId];

          return (
            <section
              key={trimestre.periodoId}
              className={`${styles.trimestreSection} ${error ? styles.trimestreSectionError : ''}`}
              aria-label={trimestre.label}
            >
              <h2 className={styles.trimestreTitle}>{trimestre.label}</h2>

              <div className={styles.fieldsRow}>
                <div className={styles.fieldGroup}>
                  <label
                    className={styles.label}
                    htmlFor={`${trimestre.periodoId}-inicio`}
                  >
                    Fecha de inicio
                  </label>
                  <input
                    id={`${trimestre.periodoId}-inicio`}
                    type="date"
                    className={`${styles.dateInput} ${error ? styles.dateInputError : ''}`}
                    value={periodo?.fechaInicio || ''}
                    onChange={(e) =>
                      handleFechaChange(trimestre.periodoId, 'fechaInicio', e.target.value)
                    }
                    aria-invalid={!!error}
                    aria-describedby={error ? `${trimestre.periodoId}-error` : undefined}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label
                    className={styles.label}
                    htmlFor={`${trimestre.periodoId}-fin`}
                  >
                    Fecha de fin
                  </label>
                  <input
                    id={`${trimestre.periodoId}-fin`}
                    type="date"
                    className={`${styles.dateInput} ${error ? styles.dateInputError : ''}`}
                    value={periodo?.fechaFin || ''}
                    onChange={(e) =>
                      handleFechaChange(trimestre.periodoId, 'fechaFin', e.target.value)
                    }
                    aria-invalid={!!error}
                    aria-describedby={error ? `${trimestre.periodoId}-error` : undefined}
                  />
                </div>
              </div>

              {error && (
                <p
                  id={`${trimestre.periodoId}-error`}
                  className={styles.errorMessage}
                  role="alert"
                >
                  {error.mensaje}
                </p>
              )}
            </section>
          );
        })}

        <div className={styles.actions}>
          <button
            type="submit"
            className={styles.saveButton}
            disabled={saving}
            aria-busy={saving}
          >
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
        </div>
      </form>

      {toast && (
        <div className={styles.toastWrapper}>
          <Toast
            message={toast.message}
            variant={toast.variant}
            onDismiss={() => setToast(null)}
          />
        </div>
      )}
    </div>
  );
}
