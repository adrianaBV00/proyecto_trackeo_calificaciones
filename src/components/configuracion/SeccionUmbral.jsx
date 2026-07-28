import { useState, useEffect, useRef } from 'react';
import { FloppyDisk } from '@phosphor-icons/react';
import { db } from '../../data/db';
import UmbralCellPreview from './UmbralCellPreview';
import styles from './SeccionUmbral.module.css';

const DEFAULT_VERDE = 8;
const DEFAULT_AMARILLO = 6;

/**
 * Sección Umbral para el Mapa de Calor del Centro de Configuración.
 * Muestra y permite editar los umbrales verde y amarillo.
 * Persiste en la tabla `configuracion` con claves `umbral_verde` y `umbral_amarillo`.
 *
 * Validates: Requirements 16.1, 16.2, 16.3, 16.4, 16.5
 */
export default function SeccionUmbral() {
  const [verde, setVerde] = useState(DEFAULT_VERDE);
  const [amarillo, setAmarillo] = useState(DEFAULT_AMARILLO);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const didMount = useRef(false);

  // Cargar valores existentes al montar
  useEffect(() => {
    if (didMount.current) return;
    didMount.current = true;

    async function loadUmbrales() {
      try {
        const verdeEntry = await db.configuracion.get('umbral_verde');
        const amarilloEntry = await db.configuracion.get('umbral_amarillo');

        if (verdeEntry && verdeEntry.valor !== undefined) {
          setVerde(Number(verdeEntry.valor));
        }
        if (amarilloEntry && amarilloEntry.valor !== undefined) {
          setAmarillo(Number(amarilloEntry.valor));
        }
      } catch {
        // Si no existen, se mantienen los defaults
      }
    }

    loadUmbrales();
  }, []);

  /**
   * Valida los umbrales.
   * @returns {string} Mensaje de error o cadena vacía si es válido.
   */
  function validate(v, a) {
    const numVerde = Number(v);
    const numAmarillo = Number(a);

    if (isNaN(numVerde) || isNaN(numAmarillo)) {
      return 'Los valores deben ser numéricos';
    }
    if (numVerde < 0 || numVerde > 10 || numAmarillo < 0 || numAmarillo > 10) {
      return 'Los umbrales deben estar en el rango de 0 a 10';
    }
    if (numVerde <= numAmarillo) {
      return 'El umbral verde debe ser mayor que el umbral amarillo';
    }
    return '';
  }

  async function handleGuardar() {
    setError('');
    setSuccessMsg('');

    const validationError = validate(verde, amarillo);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      await db.configuracion.bulkPut([
        { clave: 'umbral_verde', valor: Number(verde) },
        { clave: 'umbral_amarillo', valor: Number(amarillo) },
      ]);
      setSuccessMsg('Umbrales guardados correctamente');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Error al guardar los umbrales');
    } finally {
      setLoading(false);
    }
  }

  const numVerde = Number(verde);
  const numAmarillo = Number(amarillo);
  const isValid =
    !isNaN(numVerde) &&
    !isNaN(numAmarillo) &&
    numVerde >= 0 &&
    numVerde <= 10 &&
    numAmarillo >= 0 &&
    numAmarillo <= 10 &&
    numVerde > numAmarillo;

  return (
    <div className={styles.container}>
      <div className={styles.inputsRow}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="seccion-umbral-verde">
            Umbral Verde (≥)
          </label>
          <input
            id="seccion-umbral-verde"
            type="number"
            className={`${styles.input} ${error && (numVerde < 0 || numVerde > 10) ? styles.inputError : ''}`}
            value={verde}
            onChange={(e) => {
              setVerde(e.target.value);
              if (error) setError('');
              if (successMsg) setSuccessMsg('');
            }}
            min={0}
            max={10}
            step={0.1}
            disabled={loading}
            aria-label="Umbral verde"
          />
          <span className={styles.fieldHint}>
            Calificación ≥ este valor = Verde (dominio)
          </span>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="seccion-umbral-amarillo">
            Umbral Amarillo (≥)
          </label>
          <input
            id="seccion-umbral-amarillo"
            type="number"
            className={`${styles.input} ${error && numVerde <= numAmarillo ? styles.inputError : ''}`}
            value={amarillo}
            onChange={(e) => {
              setAmarillo(e.target.value);
              if (error) setError('');
              if (successMsg) setSuccessMsg('');
            }}
            min={0}
            max={10}
            step={0.1}
            disabled={loading}
            aria-label="Umbral amarillo"
          />
          <span className={styles.fieldHint}>
            Calificación ≥ este valor y &lt; verde = Amarillo (en desarrollo)
          </span>
        </div>
      </div>

      {/* Vista previa del semáforo */}
      <div className={styles.preview}>
        <span className={styles.previewTitle}>Vista previa del semáforo:</span>
        <div className={styles.previewBands}>
          <div className={styles.bandVerde}>
            <span className={styles.bandLabel}>Verde</span>
            <span className={styles.bandRange}>
              {isValid ? `${numVerde} - 10` : '—'}
            </span>
          </div>
          <div className={styles.bandAmarillo}>
            <span className={styles.bandLabel}>Amarillo</span>
            <span className={styles.bandRange}>
              {isValid ? `${numAmarillo} - ${numVerde}` : '—'}
            </span>
          </div>
          <div className={styles.bandRojo}>
            <span className={styles.bandLabel}>Rojo</span>
            <span className={styles.bandRange}>
              {isValid ? `0 - ${numAmarillo}` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Vista previa de celdas */}
      <div className={styles.preview}>
        <span className={styles.previewTitle}>Vista previa de celdas:</span>
        <UmbralCellPreview umbralVerde={numVerde} umbralAmarillo={numAmarillo} />
      </div>

      {error && <p className={styles.errorMessage}>{error}</p>}
      {successMsg && <p className={styles.successMessage}>{successMsg}</p>}

      <button
        type="button"
        className={styles.btnGuardar}
        onClick={handleGuardar}
        disabled={loading || !isValid}
      >
        <FloppyDisk size={20} weight="regular" />
        Guardar umbrales
      </button>

      {loading && <p className={styles.loadingText}>Guardando...</p>}
    </div>
  );
}
