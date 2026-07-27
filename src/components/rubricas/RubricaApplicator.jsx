import { useState, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Star } from '@phosphor-icons/react';
import { NIVEL_DESEMPENO } from '../../data/constants.js';
import { aplicarRubrica, calcularCalificacionRubrica } from '../../services/rubricaService.js';
import { Toast } from '../common';
import styles from './RubricaApplicator.module.css';

/**
 * Componente para aplicar una rúbrica a una lista de estudiantes.
 * Muestra los criterios y permite seleccionar el nivel de desempeño por criterio
 * con botones de área táctil mínima 44×44px.
 * Inhabilita el cálculo hasta que todos los criterios estén seleccionados.
 *
 * Soporta dos modos:
 * - Auto-guardado: cuando se provee `evaluacionId`, guarda internamente con `aplicarRubrica`
 * - Delegado: cuando no se provee `evaluacionId`, llama `onAplicar` para que el padre maneje el guardado
 */
export default function RubricaApplicator({
  rubrica,
  estudiantes,
  onAplicar,
  evaluacionId,
  onCalificacionGuardada,
  onError,
}) {
  // Estado: { [estudianteId]: { [criterioId]: nivel } }
  const [selecciones, setSelecciones] = useState({});
  const [toast, setToast] = useState(null);
  const [saving, setSaving] = useState(false);

  const niveles = useMemo(() => [
    { valor: NIVEL_DESEMPENO.IV, label: 'IV', className: styles.btnNivel4 },
    { valor: NIVEL_DESEMPENO.III, label: 'III', className: styles.btnNivel3 },
    { valor: NIVEL_DESEMPENO.II, label: 'II', className: styles.btnNivel2 },
    { valor: NIVEL_DESEMPENO.I, label: 'I', className: styles.btnNivel1 },
  ], []);

  const handleSeleccion = useCallback((estudianteId, criterioId, nivel) => {
    setSelecciones((prev) => ({
      ...prev,
      [estudianteId]: {
        ...(prev[estudianteId] || {}),
        [criterioId]: nivel,
      },
    }));
  }, []);

  const getCriteriosPendientes = useCallback((estudianteId) => {
    const seleccionesEstudiante = selecciones[estudianteId] || {};
    const completados = Object.keys(seleccionesEstudiante).length;
    return rubrica.criterios.length - completados;
  }, [selecciones, rubrica.criterios.length]);

  const isCompleto = useCallback((estudianteId) => {
    return getCriteriosPendientes(estudianteId) === 0;
  }, [getCriteriosPendientes]);

  const handleAplicar = useCallback(async (estudianteId) => {
    const seleccionesEstudiante = selecciones[estudianteId] || {};
    const seleccionesArray = Object.entries(seleccionesEstudiante).map(
      ([criterioId, nivel]) => ({ criterioId, nivel })
    );

    // Modo auto-guardado: si evaluacionId está presente, guardar internamente
    if (evaluacionId) {
      setSaving(true);
      try {
        await aplicarRubrica(rubrica.id, evaluacionId, estudianteId, seleccionesArray);
        const calificacion = calcularCalificacionRubrica(seleccionesArray);
        setToast({
          message: `Calificación guardada: ${calificacion}`,
          variant: 'success',
        });
        onCalificacionGuardada?.(calificacion);
      } catch (error) {
        setToast({
          message: 'Error al guardar la calificación. Intenta de nuevo.',
          variant: 'error',
        });
        onError?.(error);
        // No limpiar selecciones en error para permitir reintento
      } finally {
        setSaving(false);
      }
    } else {
      // Modo delegado: llamar onAplicar para que el padre maneje el guardado
      onAplicar?.(estudianteId, seleccionesArray);
    }
  }, [selecciones, evaluacionId, rubrica?.id, onAplicar, onCalificacionGuardada, onError]);

  if (!rubrica || !rubrica.criterios || rubrica.criterios.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyText}>No se ha seleccionado una rúbrica válida.</p>
      </div>
    );
  }

  if (!estudiantes || estudiantes.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyText}>No hay estudiantes para evaluar.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Star size={22} weight="regular" aria-hidden="true" />
        <h3 className={styles.titulo}>Aplicar: {rubrica.nombre}</h3>
      </div>

      <div className={styles.estudiantesList}>
        {estudiantes.map((estudiante) => {
          const pendientes = getCriteriosPendientes(estudiante.id);
          const completo = isCompleto(estudiante.id);

          return (
            <div key={estudiante.id} className={styles.estudianteCard}>
              <div className={styles.estudianteHeader}>
                <span className={styles.estudianteNombre}>
                  {estudiante.nombreCompleto}
                </span>
                {pendientes > 0 && (
                  <span className={styles.pendienteBadge} aria-label={`${pendientes} criterios pendientes`}>
                    {pendientes} pendiente{pendientes > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              <div className={styles.criteriosGrid}>
                {rubrica.criterios.map((criterio) => {
                  const nivelSeleccionado = selecciones[estudiante.id]?.[criterio.id];

                  return (
                    <div key={criterio.id} className={styles.criterioItem}>
                      <span className={styles.criterioLabel}>{criterio.nombre}</span>
                      <div
                        className={styles.nivelesGroup}
                        role="group"
                        aria-label={`Nivel de ${criterio.nombre} para ${estudiante.nombreCompleto}`}
                      >
                        {niveles.map((nivel) => (
                          <button
                            key={nivel.valor}
                            type="button"
                            className={`${styles.nivelBtn} ${nivel.className} ${
                              nivelSeleccionado === nivel.valor ? styles.activo : ''
                            }`}
                            onClick={() => handleSeleccion(estudiante.id, criterio.id, nivel.valor)}
                            aria-pressed={nivelSeleccionado === nivel.valor}
                            aria-label={`Nivel ${nivel.label} para ${criterio.nombre}`}
                          >
                            {nivel.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className={styles.aplicarBtn}
                onClick={() => handleAplicar(estudiante.id)}
                disabled={!completo || saving}
                aria-label={`Calcular calificación de ${estudiante.nombreCompleto}`}
              >
                {saving ? 'Guardando...' : completo ? 'Calcular calificación' : 'Completa todos los criterios'}
              </button>
            </div>
          );
        })}
      </div>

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

RubricaApplicator.propTypes = {
  rubrica: PropTypes.shape({
    id: PropTypes.string,
    nombre: PropTypes.string.isRequired,
    criterios: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        nombre: PropTypes.string.isRequired,
      })
    ).isRequired,
  }).isRequired,
  estudiantes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombreCompleto: PropTypes.string.isRequired,
    })
  ).isRequired,
  onAplicar: PropTypes.func,
  evaluacionId: PropTypes.string,
  onCalificacionGuardada: PropTypes.func,
  onError: PropTypes.func,
};
