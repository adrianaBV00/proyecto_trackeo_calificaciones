import { useState } from 'react';
import PropTypes from 'prop-types';
import { CalendarBlank } from '@phosphor-icons/react';
import styles from './WizardSteps.module.css';

/**
 * Step 1: Definir fechas de los 3 trimestres del ciclo escolar.
 */
export default function PeriodoStep({ data, onUpdate }) {
  const [periodos, setPeriodos] = useState(data || [
    { nombre: 'Trimestre 1', fechaInicio: '', fechaFin: '' },
    { nombre: 'Trimestre 2', fechaInicio: '', fechaFin: '' },
    { nombre: 'Trimestre 3', fechaInicio: '', fechaFin: '' },
  ]);

  function handleChange(index, field, value) {
    const updated = [...periodos];
    updated[index] = { ...updated[index], [field]: value };
    setPeriodos(updated);
    onUpdate(updated);
  }

  return (
    <div className={styles.step}>
      <div className={styles.stepHeader}>
        <CalendarBlank size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Fechas de trimestres</h2>
          <p className={styles.stepDescription}>
            Define las fechas de inicio y fin de cada trimestre del ciclo escolar.
          </p>
        </div>
      </div>

      <div className={styles.periodosGrid}>
        {periodos.map((periodo, index) => (
          <div key={periodo.nombre} className={styles.periodoCard}>
            <h3 className={styles.periodoLabel}>{periodo.nombre}</h3>
            <div className={styles.dateRow}>
              <div className={styles.dateField}>
                <label className={styles.dateLabel} htmlFor={`inicio-${index}`}>
                  Inicio
                </label>
                <input
                  id={`inicio-${index}`}
                  type="date"
                  className={styles.dateInput}
                  value={periodo.fechaInicio}
                  onChange={(e) => handleChange(index, 'fechaInicio', e.target.value)}
                />
              </div>
              <div className={styles.dateField}>
                <label className={styles.dateLabel} htmlFor={`fin-${index}`}>
                  Fin
                </label>
                <input
                  id={`fin-${index}`}
                  type="date"
                  className={styles.dateInput}
                  value={periodo.fechaFin}
                  onChange={(e) => handleChange(index, 'fechaFin', e.target.value)}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

PeriodoStep.propTypes = {
  data: PropTypes.arrayOf(PropTypes.shape({
    nombre: PropTypes.string.isRequired,
    fechaInicio: PropTypes.string.isRequired,
    fechaFin: PropTypes.string.isRequired,
  })),
  onUpdate: PropTypes.func.isRequired,
};
