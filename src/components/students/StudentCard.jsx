import { useState } from 'react';
import PropTypes from 'prop-types';
import { PencilSimple, Trash, User, Notebook } from '@phosphor-icons/react';
import { Button, Modal } from '../common';
// import { BAPIndicator } from '../bap';
import BoletaRapida from './BoletaRapida';
import styles from './StudentCard.module.css';

/**
 * Tarjeta individual de estudiante que muestra nombre, número de lista y estado.
 * Incluye acciones de editar, eliminar y ver boleta rápida.
 */
export default function StudentCard({
  student,
  groupId,
  onEdit,
  onDelete,
  // bapActivas = 0,
  // onBAPClick,
}) {
  const [showBoleta, setShowBoleta] = useState(false);

  return (
    <div className={styles.card}>
      <div className={styles.info}>
        <div className={styles.avatar}>
          <User size={24} weight="regular" aria-hidden="true" />
        </div>
        <div className={styles.details}>
          <span className={styles.name}>
            {student.nombreCompleto}
            {/* <BAPIndicator
              tieneBAP={bapActivas > 0}
              totalActivas={bapActivas}
              onClick={onBAPClick}
            /> */}
          </span>
          <span className={styles.listNumber}>
            #{student.numeroDeLista}
          </span>
        </div>
      </div>
      <div className={styles.status}>
        <span className={`${styles.badge} ${student.activo ? styles.active : styles.inactive}`}>
          {student.activo ? 'Activo' : 'Inactivo'}
        </span>
      </div>
      <div className={styles.actions}>
        {groupId && (
          <Button
            variant="secondary"
            size="small"
            icon={Notebook}
            onClick={() => setShowBoleta(true)}
            aria-label={`Ver boleta de ${student.nombreCompleto}`}
          >
            Boleta
          </Button>
        )}
        <Button
          variant="secondary"
          size="small"
          icon={PencilSimple}
          onClick={() => onEdit(student)}
          aria-label={`Editar ${student.nombreCompleto}`}
        >
          Editar
        </Button>
        <Button
          variant="danger"
          size="small"
          icon={Trash}
          onClick={() => onDelete(student)}
          aria-label={`Eliminar ${student.nombreCompleto}`}
        >
          Eliminar
        </Button>
      </div>

      {/* Modal Boleta Rápida */}
      {showBoleta && groupId && (
        <Modal
          isOpen={showBoleta}
          onClose={() => setShowBoleta(false)}
          title="Boleta Rápida"
        >
          <BoletaRapida
            studentId={student.id}
            groupId={groupId}
            onClose={() => setShowBoleta(false)}
          />
        </Modal>
      )}
    </div>
  );
}

StudentCard.propTypes = {
  student: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombreCompleto: PropTypes.string.isRequired,
    numeroDeLista: PropTypes.number.isRequired,
    activo: PropTypes.bool.isRequired,
  }).isRequired,
  /** ID del grupo para cargar la boleta rápida */
  groupId: PropTypes.string,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  /** Cantidad de etiquetas BAP activas del estudiante */
  // bapActivas: PropTypes.number,
  /** Callback al hacer clic en el indicador BAP */
  // onBAPClick: PropTypes.func,
};
