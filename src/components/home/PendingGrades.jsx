import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { ClipboardText, ArrowRight } from '@phosphor-icons/react';
import styles from './PendingGrades.module.css';

/**
 * Panel de pendientes por calificar.
 * Muestra evaluaciones que aún no tienen todas las calificaciones registradas.
 * Cada ítem navega a calificaciones con tema y evaluación pre-seleccionados.
 */
export default function PendingGrades({ evaluations, hasGroup }) {
  const navigate = useNavigate();

  function handleItemClick(ev) {
    const params = new URLSearchParams();
    if (ev.temaId) params.set('temaId', ev.temaId);
    params.set('evaluacionId', ev.id);
    navigate(`/calificaciones?${params.toString()}`);
  }

  function handleViewAll() {
    navigate('/calificaciones');
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <ClipboardText size={20} weight="bold" color="var(--color-primario)" />
        <h3 className={styles.title}>Pendientes por calificar</h3>
        {hasGroup && evaluations.length > 0 && (
          <button
            className={styles.viewAll}
            onClick={handleViewAll}
            type="button"
            aria-label="Ver todas las calificaciones pendientes"
          >
            Ver todas <ArrowRight size={14} weight="bold" />
          </button>
        )}
      </div>
      <div className={styles.content}>
        {!hasGroup ? (
          <p className={styles.emptyText}>Selecciona un grupo para ver pendientes</p>
        ) : evaluations.length === 0 ? (
          <p className={styles.emptyText}>¡Todo al día! No hay pendientes</p>
        ) : (
          <ul className={styles.list}>
            {evaluations.map((ev) => (
              <li
                key={ev.id}
                className={styles.item}
                onClick={() => handleItemClick(ev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') handleItemClick(ev); }}
                aria-label={`Calificar ${ev.nombre} - ${ev.pendientes} alumnos sin calificación`}
              >
                <div className={styles.info}>
                  <span className={styles.name}>{ev.nombre}</span>
                  <span className={styles.topic}>{ev.tema}</span>
                </div>
                <span className={styles.count} title={`${ev.pendientes} de ${ev.total} alumnos sin calificar`}>
                  {ev.pendientes} / {ev.total}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

PendingGrades.propTypes = {
  evaluations: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      tema: PropTypes.string.isRequired,
      temaId: PropTypes.string,
      pendientes: PropTypes.number.isRequired,
      total: PropTypes.number.isRequired,
    })
  ).isRequired,
  hasGroup: PropTypes.bool.isRequired,
};
