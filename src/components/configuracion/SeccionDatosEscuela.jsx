import { useState, useEffect, useRef } from 'react';
import { FloppyDisk } from '@phosphor-icons/react';
import { getDatosEscuela, saveDatosEscuela, validarCCT } from '../../services/escuelaConfigService';
import styles from './SeccionDatosEscuela.module.css';

/**
 * Sección "Datos de la Escuela" para el Centro de Configuración.
 * Permite configurar nombre de escuela (max 100), CCT (10 alfanuméricos)
 * y nombre del maestro (max 100).
 *
 * Validates: Requirements 9.3
 */
export default function SeccionDatosEscuela() {
  const [nombreEscuela, setNombreEscuela] = useState('');
  const [cct, setCct] = useState('');
  const [nombreMaestro, setNombreMaestro] = useState('');
  const [cctError, setCctError] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const didMount = useRef(false);

  // Cargar datos existentes al montar
  useEffect(() => {
    if (didMount.current) return;
    didMount.current = true;

    async function loadDatos() {
      try {
        const datos = await getDatosEscuela();
        if (datos.nombreEscuela) setNombreEscuela(datos.nombreEscuela);
        if (datos.cct) setCct(datos.cct);
        if (datos.nombreMaestro) setNombreMaestro(datos.nombreMaestro);
      } catch {
        // Si no hay datos guardados, se mantienen los defaults vacíos
      }
    }

    loadDatos();
  }, []);

  /**
   * Valida el CCT inline mientras el usuario escribe.
   */
  function handleCctChange(value) {
    setCct(value);
    if (error) setError('');
    if (successMsg) setSuccessMsg('');

    if (value.length === 0) {
      setCctError('');
    } else if (!validarCCT(value)) {
      setCctError('El CCT debe tener exactamente 10 caracteres alfanuméricos (letras y números)');
    } else {
      setCctError('');
    }
  }

  /**
   * Guarda los datos de escuela.
   */
  async function handleGuardar() {
    setError('');
    setSuccessMsg('');

    // Validar CCT antes de guardar (solo si tiene valor)
    if (cct.trim().length > 0 && !validarCCT(cct)) {
      setCctError('El CCT debe tener exactamente 10 caracteres alfanuméricos (letras y números)');
      return;
    }

    // Validar nombre de escuela (único campo obligatorio)
    if (!nombreEscuela.trim()) {
      setError('El nombre de la escuela es obligatorio');
      return;
    }

    setLoading(true);
    try {
      await saveDatosEscuela({
        nombreEscuela: nombreEscuela.trim(),
        cct: cct.trim(),
        nombreMaestro: nombreMaestro.trim(),
      });
      setSuccessMsg('Datos de la escuela guardados correctamente');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Error al guardar los datos');
    } finally {
      setLoading(false);
    }
  }

  const isFormValid =
    nombreEscuela.trim().length > 0 &&
    validarCCT(cct) &&
    !cctError;

  return (
    <div className={styles.container}>
      {/* Explicación de para qué sirve */}
      <p className={styles.explainer}>
        Estos datos aparecen en el encabezado de los <strong>PDFs de boletas y reportes</strong> que generas para los padres de familia. Si no los llenas, los PDFs se generan sin encabezado institucional.
      </p>

      {/* Nombre de la escuela */}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="datos-escuela-nombre">
          Nombre de la escuela
        </label>
        <input
          id="datos-escuela-nombre"
          type="text"
          className={styles.input}
          value={nombreEscuela}
          onChange={(e) => {
            setNombreEscuela(e.target.value);
            if (error) setError('');
            if (successMsg) setSuccessMsg('');
          }}
          maxLength={100}
          placeholder="Ej. Escuela Primaria Benito Juárez"
          disabled={loading}
          aria-label="Nombre de la escuela"
        />
      </div>

      {/* CCT */}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="datos-escuela-cct">
          CCT <span className={styles.optional}>(opcional)</span>
        </label>
        <input
          id="datos-escuela-cct"
          type="text"
          className={`${styles.input} ${cctError ? styles.inputError : ''}`}
          value={cct}
          onChange={(e) => handleCctChange(e.target.value)}
          maxLength={10}
          placeholder="Ej. 09DPR1234A"
          disabled={loading}
          aria-label="CCT de la escuela"
          aria-describedby={cctError ? 'datos-escuela-cct-error' : undefined}
        />
        {cctError ? (
          <span id="datos-escuela-cct-error" className={styles.fieldError} role="alert">
            {cctError}
          </span>
        ) : (
          <span className={styles.fieldHint}>
            Clave del Centro de Trabajo (10 caracteres). Déjalo vacío si no lo tienes a la mano.
          </span>
        )}
      </div>

      {/* Nombre del maestro */}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="datos-escuela-maestro">
          Nombre del maestro(a)
        </label>
        <input
          id="datos-escuela-maestro"
          type="text"
          className={styles.input}
          value={nombreMaestro}
          onChange={(e) => {
            setNombreMaestro(e.target.value);
            if (error) setError('');
            if (successMsg) setSuccessMsg('');
          }}
          maxLength={100}
          placeholder="Ej. Profra. María García López"
          disabled={loading}
          aria-label="Nombre del maestro"
        />
      </div>

      {/* Mensajes de error y éxito */}
      {error && <p className={styles.errorMessage} role="alert">{error}</p>}
      {successMsg && <p className={styles.successMessage} role="status">{successMsg}</p>}

      {/* Botón guardar */}
      <button
        type="button"
        className={styles.btnGuardar}
        onClick={handleGuardar}
        disabled={loading || !isFormValid}
      >
        <FloppyDisk size={20} weight="regular" />
        Guardar
      </button>

      {loading && <p className={styles.loadingText}>Guardando...</p>}
    </div>
  );
}
