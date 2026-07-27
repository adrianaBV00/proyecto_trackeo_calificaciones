import { useState } from 'react';
import PropTypes from 'prop-types';
import { ClockCounterClockwise, PlusCircle, NoteBlank } from '@phosphor-icons/react';
import { LIMITS_NUEVOS } from '../../data/constants';
import styles from './BAPSeguimiento.module.css';

/**
 * Traducciones legibles de tipos de barrera.
 */
const TIPO_BARRERA_LABELS = {
  discapacidad: 'Discapacidad',
  aptitudes_sobresalientes: 'Aptitudes sobresalientes',
  dificultades_aprendizaje: 'Dificultades de aprendizaje',
  conducta: 'Conducta',
  contexto_social: 'Contexto social',
};

/**
 * Componente de seguimiento BAP: muestra tipo de barrera, adecuación,
 * historial de observaciones (más reciente primero) y permite agregar nuevas.
 */
export default function BAPSeguimiento({
  registro,
  onAgregarObservacion,
}) {
  const [nuevaObservacion, setNuevaObservacion] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const observaciones = registro.observaciones || [];
  const tipoLabel = TIPO_BARRERA_LABELS[registro.tipoBarrera] || registro.tipoBarrera;
  const esActivo = registro.activo === 1 || registro.activo === true;

  function validate() {
    const texto = nuevaObservacion.trim();
    if (!texto) {
      setError('La observación es requerida');
      return false;
    }
    if (texto.length < LIMITS_NUEVOS.MIN_OBSERVACION_BAP) {
      setError(`La observación debe tener al menos ${LIMITS_NUEVOS.MIN_OBSERVACION_BAP} caracteres`);
      return false;
    }
    if (texto.length > LIMITS_NUEVOS.MAX_OBSERVACION_BAP) {
      setError(`La observación no puede exceder ${LIMITS_NUEVOS.MAX_OBSERVACION_BAP} caracteres`);
      return false;
    }
    if (observaciones.length >= LIMITS_NUEVOS.MAX_OBSERVACIONES_BAP) {
      setError(`Se alcanzó el máximo de ${LIMITS_NUEVOS.MAX_OBSERVACIONES_BAP} observaciones`);
      return false;
    }
    setError('');
    return true;
  }

  async function handleAgregar(e) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await onAgregarObservacion(registro.id, nuevaObservacion.trim());
      setNuevaObservacion('');
      setError('');
    } catch (err) {
      setError(err.message || 'No se pudo agregar la observación');
    } finally {
      setSubmitting(false);
    }
  }

  function formatearFecha(fechaStr) {
    try {
      return new Date(fechaStr).toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return fechaStr;
    }
  }

  const submitDisabled =
    submitting ||
    !nuevaObservacion.trim() ||
    nuevaObservacion.trim().length < LIMITS_NUEVOS.MIN_OBSERVACION_BAP ||
    observaciones.length >= LIMITS_NUEVOS.MAX_OBSERVACIONES_BAP;

  return (
    <div className={styles.container}>
      {/* Encabezado con info del registro */}
      <div className={styles.header}>
        <ClockCounterClockwise size={24} weight="regular" />
        <h3 className={styles.headerTitle}>Seguimiento BAP</h3>
        <span className={`${styles.badge} ${esActivo ? styles.badgeActivo : styles.badgeCerrado}`}>
          {esActivo ? 'Activo' : 'Cerrado'}
        </span>
      </div>

      {/* Detalles del registro */}
      <div className={styles.detalles}>
        <div className={styles.detalle}>
          <span className={styles.detalleLabel}>Tipo de barrera:</span>
          <span className={styles.detalleValue}>{tipoLabel}</span>
        </div>
        <div className={styles.detalle}>
          <span className={styles.detalleLabel}>Adecuación:</span>
          <span className={styles.detalleValue}>{registro.descripcionAdecuacion}</span>
        </div>
        <div className={styles.detalle}>
          <span className={styles.detalleLabel}>Inicio:</span>
          <span className={styles.detalleValue}>{formatearFecha(registro.fechaInicio)}</span>
        </div>
        {registro.fechaCierre && (
          <div className={styles.detalle}>
            <span className={styles.detalleLabel}>Cierre:</span>
            <span className={styles.detalleValue}>{formatearFecha(registro.fechaCierre)}</span>
          </div>
        )}
      </div>

      {/* Formulario para nueva observación (solo si activo) */}
      {esActivo && (
        <form className={styles.formObservacion} onSubmit={handleAgregar}>
          <label className={styles.label} htmlFor={`obs-${registro.id}`}>
            <PlusCircle size={16} weight="regular" />
            Nueva observación
          </label>
          <textarea
            id={`obs-${registro.id}`}
            className={`${styles.textarea} ${error ? styles.textareaError : ''}`}
            value={nuevaObservacion}
            onChange={(e) => setNuevaObservacion(e.target.value)}
            placeholder="Escribe una observación de seguimiento..."
            maxLength={LIMITS_NUEVOS.MAX_OBSERVACION_BAP}
            rows={3}
            disabled={submitting}
          />
          <div className={styles.formFooter}>
            {error && <span className={styles.error}>{error}</span>}
            <span className={styles.charCount}>
              {nuevaObservacion.length}/{LIMITS_NUEVOS.MAX_OBSERVACION_BAP}
            </span>
          </div>
          <button
            type="submit"
            className={styles.btnAgregar}
            disabled={submitDisabled}
          >
            {submitting ? 'Guardando...' : 'Agregar observación'}
          </button>
        </form>
      )}

      {/* Historial de observaciones */}
      <div className={styles.historial}>
        <h4 className={styles.historialTitle}>
          Observaciones ({observaciones.length})
        </h4>

        {observaciones.length === 0 ? (
          <div className={styles.empty}>
            <NoteBlank size={32} weight="light" />
            <p>No hay observaciones registradas</p>
          </div>
        ) : (
          <ul className={styles.timeline} role="list">
            {observaciones.map((obs) => (
              <li key={obs.id} className={styles.timelineItem}>
                <div className={styles.timelineDot} />
                <div className={styles.timelineContent}>
                  <span className={styles.timelineFecha}>
                    {formatearFecha(obs.fecha)}
                  </span>
                  <p className={styles.timelineTexto}>{obs.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

BAPSeguimiento.propTypes = {
  /** Registro BAP con observaciones incluidas */
  registro: PropTypes.shape({
    id: PropTypes.string.isRequired,
    tipoBarrera: PropTypes.string.isRequired,
    descripcionAdecuacion: PropTypes.string.isRequired,
    fechaInicio: PropTypes.string.isRequired,
    fechaCierre: PropTypes.string,
    activo: PropTypes.oneOfType([PropTypes.bool, PropTypes.number]).isRequired,
    observaciones: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        texto: PropTypes.string.isRequired,
        fecha: PropTypes.string.isRequired,
      })
    ),
  }).isRequired,
  /** Callback para agregar observación. Recibe (bapId, textoObservacion) */
  onAgregarObservacion: PropTypes.func.isRequired,
};
