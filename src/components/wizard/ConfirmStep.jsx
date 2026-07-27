import PropTypes from 'prop-types';
import { CheckCircle, UsersThree, Student, BookOpen, CalendarBlank } from '@phosphor-icons/react';
import styles from './WizardSteps.module.css';

/**
 * Step 5: Resumen de todo lo configurado con botón "Crear ciclo".
 */
export default function ConfirmStep({ periodos, grupos, alumnos, temas }) {
  const totalAlumnos = Object.values(alumnos || {}).reduce((sum, a) => {
    if (a.clonarDe) return sum + 1; // indica clonación
    return sum + (a.lista?.length || 0);
  }, 0);

  const totalTemas = Object.values(temas || {}).reduce((sum, t) => {
    if (t.clonarDe) return sum + 1;
    return sum + (t.lista?.length || 0);
  }, 0);

  const periodosCompletos = (periodos || []).filter(p => p.fechaInicio && p.fechaFin).length;

  return (
    <div className={styles.step}>
      <div className={styles.stepHeader}>
        <CheckCircle size={24} weight="regular" />
        <div>
          <h2 className={styles.stepTitle}>Confirmar ciclo escolar</h2>
          <p className={styles.stepDescription}>
            Revisa el resumen antes de crear el nuevo ciclo. Los datos anteriores no se eliminarán.
          </p>
        </div>
      </div>

      <div className={styles.confirmGrid}>
        {/* Periodos */}
        <div className={styles.confirmCard}>
          <div className={styles.confirmIcon}>
            <CalendarBlank size={20} weight="regular" />
          </div>
          <div className={styles.confirmInfo}>
            <h4 className={styles.confirmLabel}>Trimestres</h4>
            <span className={styles.confirmValue}>
              {periodosCompletos} de 3 configurados
            </span>
            {periodos && periodos.filter(p => p.fechaInicio && p.fechaFin).map(p => (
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
                {g.nombre || 'Sin nombre'} {g.grado ? `(${g.grado})` : ''}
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
                {val.clonarDe ? 'Copiados de grupo anterior' : `${val.lista?.length || 0} alumnos importados`}
              </span>
            ))}
          </div>
        </div>

        {/* Temas */}
        <div className={styles.confirmCard}>
          <div className={styles.confirmIcon}>
            <BookOpen size={20} weight="regular" />
          </div>
          <div className={styles.confirmInfo}>
            <h4 className={styles.confirmLabel}>Temas</h4>
            <span className={styles.confirmValue}>
              {Object.keys(temas || {}).length} grupo{Object.keys(temas || {}).length !== 1 ? 's' : ''} con temas
            </span>
            {Object.entries(temas || {}).map(([key, val]) => (
              <span key={key} className={styles.confirmDetail}>
                {val.clonarDe ? 'Copiados de grupo anterior' : `${val.lista?.length || 0} temas nuevos`}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.confirmNote}>
        <p>⚠️ Los datos del ciclo anterior se preservarán intactos. Esta acción creará nuevos registros.</p>
      </div>
    </div>
  );
}

ConfirmStep.propTypes = {
  periodos: PropTypes.array,
  grupos: PropTypes.array,
  alumnos: PropTypes.object,
  temas: PropTypes.object,
};
