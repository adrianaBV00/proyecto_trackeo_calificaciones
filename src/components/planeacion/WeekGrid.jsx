import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { CalendarBlank, CheckCircle } from '@phosphor-icons/react';
import { DIAS_SEMANA } from '../../data/constants.js';
import styles from './WeekGrid.module.css';

const DIAS_LABELS = {
  lunes: 'Lun',
  martes: 'Mar',
  miercoles: 'Mié',
  jueves: 'Jue',
  viernes: 'Vie',
};

/**
 * Cuadrícula semanal de planeación: 5 días (lun-vie) × asignaturas.
 * Cada celda muestra la cantidad de aprendizajes vinculados y su estado de trabajo.
 */
export default function WeekGrid({
  celdas,
  asignaturas,
  onCeldaClick,
  onMarcarTrabajado,
}) {
  // Indexar celdas por "dia-asignatura" para acceso rápido
  const celdasMap = useMemo(() => {
    const map = {};
    (celdas || []).forEach((celda) => {
      const key = `${celda.dia}-${celda.asignatura}`;
      map[key] = celda;
    });
    return map;
  }, [celdas]);

  return (
    <div className={styles.container} role="grid" aria-label="Cuadrícula de planeación semanal">
      {/* Encabezado de días */}
      <div className={styles.headerRow} role="row">
        <div className={styles.cornerCell} role="columnheader" aria-label="Asignatura" />
        {DIAS_SEMANA.map((dia) => (
          <div key={dia} className={styles.dayHeader} role="columnheader">
            <CalendarBlank size={16} weight="regular" aria-hidden="true" />
            <span>{DIAS_LABELS[dia]}</span>
          </div>
        ))}
      </div>

      {/* Filas por asignatura */}
      {(asignaturas || []).map((asignatura) => (
        <div key={asignatura} className={styles.row} role="row">
          <div className={styles.subjectCell} role="rowheader">
            <span className={styles.subjectName}>{asignatura}</span>
          </div>
          {DIAS_SEMANA.map((dia) => {
            const celda = celdasMap[`${dia}-${asignatura}`];
            const vinculos = celda?.vinculos || [];
            const totalVinculos = vinculos.length;
            const trabajados = vinculos.filter((v) => v.trabajado).length;
            const todosCompletados = totalVinculos > 0 && trabajados === totalVinculos;

            return (
              <div
                key={dia}
                className={`${styles.cell} ${todosCompletados ? styles.cellCompleted : ''}`}
                role="gridcell"
                aria-label={`${asignatura} - ${DIAS_LABELS[dia]}: ${totalVinculos} aprendizajes vinculados`}
              >
                <button
                  className={styles.cellButton}
                  onClick={() => onCeldaClick(dia, asignatura)}
                  type="button"
                  aria-label={`Editar ${asignatura} el ${DIAS_LABELS[dia]}`}
                >
                  {totalVinculos > 0 ? (
                    <span className={styles.vinculoCount}>{totalVinculos}</span>
                  ) : (
                    <span className={styles.emptyIndicator}>+</span>
                  )}
                </button>

                {totalVinculos > 0 && (
                  <div className={styles.statusRow}>
                    {vinculos.map((vinculo) => (
                      <button
                        key={vinculo.id}
                        className={`${styles.statusDot} ${vinculo.trabajado ? styles.statusWorked : styles.statusPending}`}
                        onClick={() => !vinculo.trabajado && onMarcarTrabajado(vinculo.id)}
                        type="button"
                        disabled={vinculo.trabajado}
                        aria-label={
                          vinculo.trabajado
                            ? 'Aprendizaje completado'
                            : 'Marcar aprendizaje como trabajado'
                        }
                        title={
                          vinculo.trabajado
                            ? 'Completado'
                            : 'Marcar como trabajado'
                        }
                      >
                        {vinculo.trabajado && (
                          <CheckCircle size={12} weight="fill" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

WeekGrid.propTypes = {
  celdas: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      dia: PropTypes.string.isRequired,
      asignatura: PropTypes.string.isRequired,
      vinculos: PropTypes.arrayOf(
        PropTypes.shape({
          id: PropTypes.string.isRequired,
          trabajado: PropTypes.bool,
        })
      ),
    })
  ).isRequired,
  asignaturas: PropTypes.arrayOf(PropTypes.string).isRequired,
  onCeldaClick: PropTypes.func.isRequired,
  onMarcarTrabajado: PropTypes.func.isRequired,
};
