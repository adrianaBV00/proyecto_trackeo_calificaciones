import PropTypes from 'prop-types';
import { Star, ThumbsUp, Warning, HandWaving } from '@phosphor-icons/react';
import StickerButton from './StickerButton.jsx';
import { BAPIndicator } from '../bap';
import styles from './StudentStickerRow.module.css';

/**
 * Iconos predeterminados para los tipos de sticker.
 */
const ICON_MAP = {
  star: Star,
  thumbsUp: ThumbsUp,
  warning: Warning,
  handWaving: HandWaving,
};

/**
 * Fila de un estudiante con botones de sticker y contadores del día.
 * Props: estudiante, contadores ({positivos, negativos}), onStickerClick, tiposSticker[]
 */
export default function StudentStickerRow({ estudiante, contadores, onStickerClick, tiposSticker, bapActivas = 0, onBAPClick }) {
  return (
    <div className={styles.row}>
      <div className={styles.nombre}>
        <span className={styles.nombreTexto}>
          {estudiante.nombreCompleto}
          <BAPIndicator
            tieneBAP={bapActivas > 0}
            totalActivas={bapActivas}
            onClick={onBAPClick}
          />
        </span>
      </div>

      <div className={styles.stickers}>
        {tiposSticker.map((tipo) => {
          const Icon = ICON_MAP[tipo.icono] || Star;
          return (
            <StickerButton
              key={tipo.id}
              icon={Icon}
              label={tipo.nombre}
              esPositivo={tipo.esPositivo}
              onClick={() => onStickerClick(estudiante.id, tipo)}
            />
          );
        })}
      </div>

      <div className={styles.contadores}>
        <span className={styles.contadorPositivo} aria-label="Stickers positivos">
          +{contadores.positivos}
        </span>
        <span className={styles.contadorNegativo} aria-label="Stickers negativos">
          -{contadores.negativos}
        </span>
      </div>
    </div>
  );
}

StudentStickerRow.propTypes = {
  estudiante: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombreCompleto: PropTypes.string.isRequired,
  }).isRequired,
  contadores: PropTypes.shape({
    positivos: PropTypes.number.isRequired,
    negativos: PropTypes.number.isRequired,
  }).isRequired,
  onStickerClick: PropTypes.func.isRequired,
  tiposSticker: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      icono: PropTypes.string.isRequired,
      esPositivo: PropTypes.bool.isRequired,
    })
  ).isRequired,
  /** Cantidad de etiquetas BAP activas del estudiante */
  bapActivas: PropTypes.number,
  /** Callback al hacer clic en el indicador BAP */
  onBAPClick: PropTypes.func,
};
