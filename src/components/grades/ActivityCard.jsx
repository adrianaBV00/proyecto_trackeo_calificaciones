import PropTypes from 'prop-types';
import { PencilSimple, ClipboardText, Chats, Backpack, Exam } from '@phosphor-icons/react';
import styles from './ActivityCard.module.css';

/**
 * Longitud máxima del título antes de truncar.
 */
const MAX_TITLE_LENGTH = 60;

/**
 * Mapeo de tipo de actividad a icono Phosphor.
 */
const TYPE_ICONS = {
  Proyecto: ClipboardText,
  Participación: Chats,
  Tarea: Backpack,
  Examen: Exam,
};

/**
 * Trunca un texto a la longitud especificada, agregando "..." si se excede.
 * @param {string} text - Texto a truncar
 * @param {number} maxLength - Longitud máxima
 * @returns {string} Texto truncado
 */
function truncateTitle(text, maxLength) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

/**
 * Formatea una fecha ISO a formato legible en español.
 * @param {string} dateStr - Fecha en formato ISO o YYYY-MM-DD
 * @returns {string} Fecha formateada
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Tarjeta de actividad con información de progreso y semáforo.
 * Muestra título (truncado a 60 chars), fecha de entrega, grupo, materia,
 * bimestre, tipo, progreso N/M con barra proporcional y semáforo de colores.
 */
export default function ActivityCard({ activity, onEdit, onClick }) {
  const {
    id,
    titulo,
    fechaEntrega,
    grupo,
    materia,
    bimestre,
    tipo,
    alumnosCalificados = 0,
    totalAlumnos = 0,
    semaforoVerde = 0,
    semaforoAmarillo = 0,
    semaforoRojo = 0,
  } = activity;

  const displayTitle = truncateTitle(titulo, MAX_TITLE_LENGTH);
  const isTruncated = titulo && titulo.length > MAX_TITLE_LENGTH;
  const progressPercent = totalAlumnos > 0
    ? Math.round((alumnosCalificados / totalAlumnos) * 100)
    : 0;

  const TypeIcon = TYPE_ICONS[tipo] || ClipboardText;
  const totalSemaforo = semaforoVerde + semaforoAmarillo + semaforoRojo;

  function handleEditClick(e) {
    e.stopPropagation();
    if (onEdit) {
      onEdit(activity);
    }
  }

  function handleCardClick() {
    if (onClick) {
      onClick(activity);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardClick();
    }
  }

  return (
    <div
      className={styles.card}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Actividad: ${titulo}`}
    >
      <div className={styles.header}>
        <div className={styles.titleWrapper}>
          <h3
            className={styles.title}
            title={isTruncated ? titulo : undefined}
          >
            {displayTitle}
          </h3>
          <span className={styles.fecha}>{formatDate(fechaEntrega)}</span>
        </div>

        {onEdit && (
          <button
            type="button"
            className={styles.editButton}
            onClick={handleEditClick}
            aria-label={`Editar actividad ${titulo}`}
            title="Editar actividad"
          >
            <PencilSimple size={20} />
          </button>
        )}
      </div>

      <div className={styles.meta}>
        {grupo && <span className={styles.badge}>{grupo}</span>}
        {materia && <span className={styles.badge}>{materia}</span>}
        {bimestre && <span className={styles.badge}>Bim. {bimestre}</span>}
        {tipo && (
          <span className={styles.typeBadge}>
            <TypeIcon size={14} weight="bold" />
            {tipo}
          </span>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.progressSection}>
          <div className={styles.progressHeader}>
            <span className={styles.progressLabel}>
              {alumnosCalificados}/{totalAlumnos} calificados
            </span>
          </div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${progressPercent}%` }}
              role="progressbar"
              aria-valuenow={alumnosCalificados}
              aria-valuemin={0}
              aria-valuemax={totalAlumnos}
              aria-label={`Progreso: ${alumnosCalificados} de ${totalAlumnos} alumnos calificados`}
            />
          </div>
        </div>

        {totalSemaforo > 0 && (
          <div className={styles.semaforo} aria-label="Semáforo de calificaciones">
            <span className={`${styles.semaforoDot} ${styles.verde}`} title="Destacado">
              {semaforoVerde}
            </span>
            <span className={`${styles.semaforoDot} ${styles.amarillo}`} title="En desarrollo">
              {semaforoAmarillo}
            </span>
            <span className={`${styles.semaforoDot} ${styles.rojo}`} title="Requiere apoyo">
              {semaforoRojo}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

ActivityCard.propTypes = {
  /** Objeto de actividad con datos a mostrar */
  activity: PropTypes.shape({
    id: PropTypes.string.isRequired,
    titulo: PropTypes.string.isRequired,
    fechaEntrega: PropTypes.string,
    grupo: PropTypes.string,
    materia: PropTypes.string,
    bimestre: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    tipo: PropTypes.oneOf(['Proyecto', 'Participación', 'Tarea', 'Examen']),
    alumnosCalificados: PropTypes.number,
    totalAlumnos: PropTypes.number,
    semaforoVerde: PropTypes.number,
    semaforoAmarillo: PropTypes.number,
    semaforoRojo: PropTypes.number,
  }).isRequired,
  /** Callback al editar la actividad */
  onEdit: PropTypes.func,
  /** Callback al hacer clic en la tarjeta */
  onClick: PropTypes.func,
};
