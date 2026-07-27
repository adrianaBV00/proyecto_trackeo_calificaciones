import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { FloppyDisk } from '@phosphor-icons/react';
import styles from './UmbralSemaforoForm.module.css';

/**
 * Formulario de configuración de umbrales del semáforo de conceptos.
 * Inputs para verde y amarillo con preview de colores.
 * Validación: amarillo < verde, ambos entre 0 y 10.
 */
export default function UmbralSemaforoForm({ umbrales, onSaveUmbrales, error, loading }) {
  const [verde, setVerde] = useState(8);
  const [amarillo, setAmarillo] = useState(6);
  const [fieldError, setFieldError] = useState('');

  // Sincronizar con props externas
  useEffect(() => {
    if (umbrales) {
      setVerde(umbrales.verde ?? 8);
      setAmarillo(umbrales.amarillo ?? 6);
    }
  }, [umbrales]);

  function validate() {
    const v = Number(verde);
    const a = Number(amarillo);

    if (isNaN(v) || isNaN(a)) {
      return 'Los valores deben ser numéricos';
    }
    if (v < 0 || v > 10 || a < 0 || a > 10) {
      return 'Los umbrales deben estar entre 0 y 10';
    }
    if (a >= v) {
      return 'El umbral amarillo debe ser menor al verde';
    }
    return '';
  }

  function handleGuardar() {
    const validationError = validate();
    if (validationError) {
      setFieldError(validationError);
      return;
    }
    setFieldError('');
    onSaveUmbrales({ verde: Number(verde), amarillo: Number(amarillo) });
  }

  const v = Number(verde);
  const a = Number(amarillo);
  const isValid = !isNaN(v) && !isNaN(a) && v >= 0 && v <= 10 && a >= 0 && a <= 10 && a < v;

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>Umbrales del Semáforo</h3>

      <div className={styles.inputsRow}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="umbral-verde">
            Umbral Verde (≥)
          </label>
          <input
            id="umbral-verde"
            type="number"
            className={`${styles.input} ${fieldError && (v < 0 || v > 10) ? styles.fieldError : ''}`}
            value={verde}
            onChange={(e) => {
              setVerde(e.target.value);
              if (fieldError) setFieldError('');
            }}
            min={0}
            max={10}
            step={0.1}
            disabled={loading}
            aria-label="Umbral verde"
          />
          <span className={styles.fieldHint}>Calificación ≥ este valor = Verde</span>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="umbral-amarillo">
            Umbral Amarillo (≥)
          </label>
          <input
            id="umbral-amarillo"
            type="number"
            className={`${styles.input} ${fieldError && a >= v ? styles.fieldError : ''}`}
            value={amarillo}
            onChange={(e) => {
              setAmarillo(e.target.value);
              if (fieldError) setFieldError('');
            }}
            min={0}
            max={10}
            step={0.1}
            disabled={loading}
            aria-label="Umbral amarillo"
          />
          <span className={styles.fieldHint}>Calificación ≥ este valor y &lt; verde = Amarillo</span>
        </div>
      </div>

      {/* Preview de colores */}
      <div className={styles.preview}>
        <span className={styles.previewTitle}>Vista previa del semáforo:</span>
        <div className={styles.previewBands}>
          <div className={styles.bandVerde}>
            <span className={styles.bandLabel}>Verde</span>
            <span className={styles.bandRange}>
              {isValid ? `${v} - 10` : '—'}
            </span>
          </div>
          <div className={styles.bandAmarillo}>
            <span className={styles.bandLabel}>Amarillo</span>
            <span className={styles.bandRange}>
              {isValid ? `${a} - ${v}` : '—'}
            </span>
          </div>
          <div className={styles.bandRojo}>
            <span className={styles.bandLabel}>Rojo</span>
            <span className={styles.bandRange}>
              {isValid ? `0 - ${a}` : '—'}
            </span>
          </div>
        </div>
      </div>

      {fieldError && <p className={styles.errorMessage}>{fieldError}</p>}
      {error && <p className={styles.errorMessage}>{error}</p>}

      <button
        type="button"
        className={styles.btnGuardar}
        onClick={handleGuardar}
        disabled={loading || !isValid}
      >
        <FloppyDisk size={20} weight="regular" />
        Guardar
      </button>

      {loading && <p className={styles.loadingText}>Cargando...</p>}
    </div>
  );
}

UmbralSemaforoForm.propTypes = {
  umbrales: PropTypes.shape({
    verde: PropTypes.number,
    amarillo: PropTypes.number,
  }),
  onSaveUmbrales: PropTypes.func.isRequired,
  error: PropTypes.string,
  loading: PropTypes.bool,
};

UmbralSemaforoForm.defaultProps = {
  umbrales: { verde: 8, amarillo: 6 },
  error: null,
  loading: false,
};
