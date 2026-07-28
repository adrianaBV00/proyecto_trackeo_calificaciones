import PropTypes from 'prop-types';
import { CheckCircle, UsersThree, Student, CalendarBlank } from '@phosphor-icons/react';
import styles from './WizardSteps.module.css';

/**
 * Step final: Resumen del ciclo escolar antes de crearlo.
 * Muestra: periodos, grupos y alumnos (sin temas — se crean al agregar actividades).
 */
export default function ConfirmStep({ periodos, grupos, alumnos }) {
  // periodos puede ser un objeto { cicloInicio, cicloFin, periodos: [...] } o un array legacy
  const periodosArray = Array.isArray(periodos) ? periodos : (periodos?.periodos || []);
  const cicloInicio = periodos?.cicloInicio || '';
  const cicloFin = periodos?.cicloFin || '';
  const periodosCompletos = periodosArray.filter(p => p.fechaInicio && p.fechaFin).length;

  return (
    <div className={styles.step}>
      <div className={styles.stepHeader}>
        <CheckCircle size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Confirmar ciclo escolar</h2>
          <p className={styles.stepDescription}>
            Revisa el resumen antes de crear el nuevo ciclo.
          </p>
        </div>
      </div>

      <div className={styles.confirmGrid}>
        {/* Ciclo Escolar */}
        <div className={styles.confirmCard}>
          <div className={styles.confirmIcon}>
            <CalendarBlank size={20} weight="regular" />
          </div>
          <div className={styles.confirmInfo}>
            <h4 className={styles.confirmLabel}>Ciclo Escolar</h4>
            <span className={styles.confirmValue}>
              {periodosCompletos} de {periodosArray.length} periodos configurados
            </span>
            {cicloInicio && cicloFin && (
              <span className={styles.confirmDetail}>{cicloInicio} → {cicloFin}</span>
            )}
            {periodosArray.filter(p => p.fechaInicio && p.fechaFin).map(p => (
              <span key={p.nombre} className={styles.confirmDetail}>
                {p.nombre}: {p.fechaInicio} → {p.fechaFin}
              </span>
            ))}
          </div>
        </div>

        {/* Grupos */}
        <div className={styles.confirmCard}>
          <div className={styles.confirmIcon}>
            <UsersThree size={20} weight="regular" />
          </div>
          <div className={styles.confirmInfo}>
            <h4 className={styles.confirmLabel}>Grupos</h4>
            <span className={styles.confirmValue}>
              {(grupos || []).length} grupo{(grupos || []).length !== 1 ? 's' : ''}
            </span>
            {(grupos || []).map(g => (
              <span key={g.id || g.nombre} className={styles.confirmDetail}>
                {g.grado ? `${g.grado} ` : ''}{g.nombre || 'Sin nombre'}
                {g.clonarDe ? ' — copiado' : ''}
              </span>
            ))}
          </div>
        </div>

        {/* Alumnos */}
        <div className={styles.confirmCard}>
          <div className={styles.confirmIcon}>
            <Student size={20} weight="regular" />
          </div>
          <div className={styles.confirmInfo}>
            <h4 className={styles.confirmLabel}>Alumnos</h4>
            <span className={styles.confirmValue}>
              {Object.keys(alumnos || {}).length} grupo{Object.keys(alumnos || {}).length !== 1 ? 's' : ''} con datos
            </span>
            {Object.entries(alumnos || {}).map(([key, val]) => (
              <span key={key} className={styles.confirmDetail}>
                {val.clonarDe ? 'Copiados de grupo anterior' : `${val.lista?.length || 0} alumnos`}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.confirmNote}>
        <p>Al finalizar podrás configurar tus Campos Formativos y Evaluaciones desde Configuración.</p>
      </div>
    </div>
  );
}

ConfirmStep.propTypes = {
  periodos: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
  grupos: PropTypes.array,
  alumnos: PropTypes.object,
};
