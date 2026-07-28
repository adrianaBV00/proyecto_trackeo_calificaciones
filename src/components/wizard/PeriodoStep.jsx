import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { CalendarBlank } from '@phosphor-icons/react';
import styles from './WizardSteps.module.css';

const DIVISION_OPTIONS = [
  { id: 'bimestres', label: 'Bimestres (5)', count: 5, prefix: 'Bimestre' },
  { id: 'trimestres', label: 'Trimestres (3)', count: 3, prefix: 'Trimestre' },
  { id: 'semestres', label: 'Semestres (2)', count: 2, prefix: 'Semestre' },
  { id: 'custom', label: 'Personalizado', count: 0, prefix: 'Periodo' },
];

/**
 * Step 1: Configurar ciclo escolar.
 * 1. Fechas del ciclo (inicio - fin)
 * 2. División en periodos (bimestres, trimestres, semestres o personalizado)
 * 3. Fechas de cada periodo
 */
export default function PeriodoStep({ data, onUpdate }) {
  const [cicloInicio, setCicloInicio] = useState(data?.cicloInicio || '');
  const [cicloFin, setCicloFin] = useState(data?.cicloFin || '');
  const [division, setDivision] = useState(data?.division || 'trimestres');
  const [customCount, setCustomCount] = useState(data?.customCount || 4);
  const [periodos, setPeriodos] = useState(data?.periodos || []);

  // Generate periodos when division or cycle dates change
  useEffect(() => {
    const option = DIVISION_OPTIONS.find(o => o.id === division);
    const count = division === 'custom' ? customCount : option.count;
    const prefix = option.prefix;

    // Auto-calculate dates by dividing the cycle evenly
    const newPeriodos = Array.from({ length: count }, (_, i) => ({
      nombre: `${prefix} ${i + 1}`,
      fechaInicio: '',
      fechaFin: '',
    }));

    // If we have valid cycle dates, auto-fill period dates
    if (cicloInicio && cicloFin && cicloInicio < cicloFin) {
      const start = new Date(cicloInicio + 'T12:00:00');
      const end = new Date(cicloFin + 'T12:00:00');
      const totalDays = Math.round((end - start) / (1000 * 60 * 60 * 24));
      const daysPerPeriod = Math.floor(totalDays / count);

      for (let i = 0; i < count; i++) {
        const periodStart = new Date(start);
        periodStart.setDate(periodStart.getDate() + (i * daysPerPeriod));

        const periodEnd = new Date(start);
        if (i === count - 1) {
          // Last period ends on cycle end date
          periodEnd.setTime(end.getTime());
        } else {
          periodEnd.setDate(periodEnd.getDate() + ((i + 1) * daysPerPeriod) - 1);
        }

        newPeriodos[i].fechaInicio = periodStart.toISOString().split('T')[0];
        newPeriodos[i].fechaFin = periodEnd.toISOString().split('T')[0];
      }
    }

    setPeriodos(newPeriodos);
  }, [division, customCount, cicloInicio, cicloFin]); // eslint-disable-line react-hooks/exhaustive-deps

  // Emit changes to parent
  useEffect(() => {
    onUpdate({ cicloInicio, cicloFin, division, customCount, periodos });
  }, [cicloInicio, cicloFin, division, customCount, periodos]); // eslint-disable-line react-hooks/exhaustive-deps

  function handlePeriodoChange(index, field, value) {
    const updated = [...periodos];
    updated[index] = { ...updated[index], [field]: value };
    setPeriodos(updated);
  }

  return (
    <div className={styles.step}>
      {/* Header */}
      <div className={styles.stepHeader}>
        <CalendarBlank size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Ciclo Escolar</h2>
          <p className={styles.stepDescription}>
            Define las fechas de tu ciclo escolar y cómo se divide en periodos.
          </p>
        </div>
      </div>

      {/* Fechas del ciclo */}
      <div className={styles.sectionCard}>
        <h3 className={styles.sectionLabel}>Fechas del ciclo escolar</h3>
        <div className={styles.dateRow}>
          <div className={styles.dateField}>
            <label className={styles.dateLabel} htmlFor="ciclo-inicio">Inicio del ciclo</label>
            <input
              id="ciclo-inicio"
              type="date"
              className={styles.dateInput}
              value={cicloInicio}
              onChange={(e) => setCicloInicio(e.target.value)}
            />
          </div>
          <div className={styles.dateField}>
            <label className={styles.dateLabel} htmlFor="ciclo-fin">Fin del ciclo</label>
            <input
              id="ciclo-fin"
              type="date"
              className={styles.dateInput}
              value={cicloFin}
              onChange={(e) => setCicloFin(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* División en periodos */}
      <div className={styles.sectionCard}>
        <h3 className={styles.sectionLabel}>¿En cuántos periodos se divide?</h3>
        <div className={styles.divisionPills}>
          {DIVISION_OPTIONS.map(option => (
            <button
              key={option.id}
              type="button"
              className={`${styles.divisionPill} ${division === option.id ? styles.divisionPillActive : ''}`}
              onClick={() => setDivision(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {division === 'custom' && (
          <div className={styles.customCountRow}>
            <label className={styles.dateLabel} htmlFor="custom-count">Cantidad de periodos:</label>
            <input
              id="custom-count"
              type="number"
              min={2}
              max={10}
              className={styles.countInput}
              value={customCount}
              onChange={(e) => setCustomCount(Math.max(2, Math.min(10, parseInt(e.target.value) || 2)))}
            />
          </div>
        )}
      </div>

      {/* Fechas de cada periodo */}
      {periodos.length > 0 && (
        <div className={styles.sectionCard}>
          <h3 className={styles.sectionLabel}>Fechas de cada periodo</h3>
          <div className={styles.periodosGrid}>
            {periodos.map((periodo, index) => (
              <div key={index} className={styles.periodoCard}>
                <h4 className={styles.periodoLabel}>{periodo.nombre}</h4>
                <div className={styles.dateRow}>
                  <div className={styles.dateField}>
                    <label className={styles.dateLabel} htmlFor={`periodo-inicio-${index}`}>Inicio</label>
                    <input
                      id={`periodo-inicio-${index}`}
                      type="date"
                      className={styles.dateInput}
                      value={periodo.fechaInicio}
                      onChange={(e) => handlePeriodoChange(index, 'fechaInicio', e.target.value)}
                      min={cicloInicio || undefined}
                      max={cicloFin || undefined}
                    />
                  </div>
                  <div className={styles.dateField}>
                    <label className={styles.dateLabel} htmlFor={`periodo-fin-${index}`}>Fin</label>
                    <input
                      id={`periodo-fin-${index}`}
                      type="date"
                      className={styles.dateInput}
                      value={periodo.fechaFin}
                      onChange={(e) => handlePeriodoChange(index, 'fechaFin', e.target.value)}
                      min={periodo.fechaInicio || cicloInicio || undefined}
                      max={cicloFin || undefined}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

PeriodoStep.propTypes = {
  data: PropTypes.object,
  onUpdate: PropTypes.func.isRequired,
};
