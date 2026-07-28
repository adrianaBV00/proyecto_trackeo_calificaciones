import PropTypes from 'prop-types';
import { Bell, BellRinging, CalendarCheck, Megaphone, Trash } from '@phosphor-icons/react';
import styles from './AvisosList.module.css';

const TIPO_ICONS = {
  evaluacion: CalendarCheck,
  reunion_padres: Megaphone,
  cte: Megaphone,
  cierre_periodo: Bell,
  personalizado: BellRinging,
};

const TIPO_LABELS = {
  evaluacion: 'Evaluación',
  reunion_padres: 'Reunión de padres',
  cte: 'CTE',
  cierre_periodo: 'Cierre de periodo',
  personalizado: 'Personalizado',
};

/**
 * Lista de avisos/notificaciones ordenada por fecha (más reciente primero).
 * Muestra estado leído/no leído con indicador visual.
 */
export default function AvisosList({ avisos, onMarcarLeido, onEliminar }) {
  const avisosOrdenados = [...avisos].sort(
    (a, b) => new Date(b.fechaHora) - new Date(a.fechaHora)
  );

  if (avisosOrdenados.length === 0) {
    return (
      <div className={styles.empty}>
        <Bell size={48} weight="light" />
        <p>No hay avisos por el momento</p>
      </div>
    );
  }

  return (
    <ul className={styles.list} role="list">
      {avisosOrdenados.map((aviso) => {
        const Icon = TIPO_ICONS[aviso.tipo] || Bell;
        const tipoLabel = TIPO_LABELS[aviso.tipo] || aviso.tipo;

        return (
          <li
            key={aviso.id}
            className={`${styles.item} ${!aviso.leido ? styles.noLeido : ''}`}
          >
            <div className={styles.iconWrapper}>
              <Icon size={24} weight="regular" />
            </div>

            <div className={styles.content}>
              <h4 className={styles.titulo}>{aviso.titulo}</h4>
              <div className={styles.meta}>
                <span className={styles.tipo}>{tipoLabel}</span>
                <span className={styles.fecha}>
                  {new Date(aviso.fechaHora).toLocaleDateString('es-MX', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              {aviso.descripcion && (
                <p className={styles.descripcion}>{aviso.descripcion}</p>
              )}
            </div>

            <div className={styles.actions}>
              {!aviso.leido && (
                <button
                  className={styles.btnLeido}
                  onClick={() => onMarcarLeido(aviso.id)}
                  title="Marcar como leído"
                  aria-label="Marcar como leído"
                >
                  <Bell size={18} weight="fill" />
                </button>
              )}
              <button
                className={styles.btnEliminar}
                onClick={() => onEliminar(aviso.id)}
                title="Eliminar aviso"
                aria-label="Eliminar aviso"
              >
                <Trash size={18} weight="regular" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

AvisosList.propTypes = {
  avisos: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      titulo: PropTypes.string.isRequired,
      tipo: PropTypes.string.isRequired,
      fechaHora: PropTypes.string.isRequired,
      leido: PropTypes.bool.isRequired,
      descripcion: PropTypes.string,
    })
  ).isRequired,
  onMarcarLeido: PropTypes.func.isRequired,
  onEliminar: PropTypes.func.isRequired,
};
