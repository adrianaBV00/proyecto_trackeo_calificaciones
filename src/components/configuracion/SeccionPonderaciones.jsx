import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FloppyDisk, CheckCircle } from '@phosphor-icons/react';
import { db } from '../../data/db';
import styles from './SeccionPonderaciones.module.css';

/**
 * Sección de Ponderaciones simplificada.
 * Configura UNA sola vez los porcentajes de cada tipo de actividad.
 * Aplica igual para todos los campos formativos (como en la boleta SEP).
 * Ejemplo: Examen 20%, Tareas 20%, Participación 20%, Proyectos 40%
 */
export default function SeccionPonderaciones() {
  const [localPesos, setLocalPesos] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Reactive query: áreas de evaluación
  const areas = useLiveQuery(() => db.areasEvaluacion.toArray(), []) ?? [];

  // Cargar ponderaciones globales al montar
  useEffect(() => {
    let cancelled = false;
    async function loadPesos() {
      try {
        // Cargar desde configuracion con clave 'ponderaciones_globales'
        const config = await db.configuracion.get('ponderaciones_globales');
        if (!cancelled && config && config.valor) {
          const parsed = JSON.parse(config.valor);
          setLocalPesos(parsed);
        } else if (!cancelled) {
          // Inicializar con 0 para todas las áreas
          const pesoMap = {};
          for (const area of areas) {
            pesoMap[String(area.id)] = 0;
          }
          setLocalPesos(pesoMap);
        }
      } catch {
        if (!cancelled) {
          const pesoMap = {};
          for (const area of areas) {
            pesoMap[String(area.id)] = 0;
          }
          setLocalPesos(pesoMap);
        }
      }
    }
    if (areas.length > 0) loadPesos();
    return () => { cancelled = true; };
  }, [areas]);

  const suma = useMemo(() => {
    return Object.values(localPesos).reduce((acc, val) => acc + (Number(val) || 0), 0);
  }, [localPesos]);

  const sumaValida = suma === 100;

  function handlePesoChange(areaId, value) {
    const numValue = value === '' ? 0 : Math.max(0, Math.min(100, parseInt(value, 10) || 0));
    setLocalPesos(prev => ({ ...prev, [String(areaId)]: numValue }));
    setError('');
    setSuccessMsg('');
  }

  async function handleGuardar() {
    if (!sumaValida) {
      setError('La suma debe ser exactamente 100%');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      // Guardar como JSON en configuracion
      await db.configuracion.put({
        clave: 'ponderaciones_globales',
        valor: JSON.stringify(localPesos)
      });
      setSuccessMsg('¡Ponderaciones guardadas!');
    } catch (saveErr) {
      setError(saveErr.message || 'Error al guardar');
    } finally {
      setLoading(false);
    }
  }

  if (areas.length === 0) {
    return (
      <div className={styles.container}>
        <p className={styles.hint}>
          Primero agrega los tipos de actividad (Examen, Tareas, Participación, Proyectos) en la sección &quot;¿Cómo evalúas?&quot;
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Explicación amigable */}
      <div className={styles.explainer}>
        <p className={styles.explainerText}>
          <strong>¿Cuánto vale cada tipo de actividad?</strong> Define aquí el porcentaje que aporta cada tipo de actividad a la calificación final. Esta configuración aplica para todos los campos formativos.
        </p>
      </div>

      <div className={styles.pesosGrid}>
        {areas.map((area) => (
          <div key={area.id} className={styles.pesoItem}>
            <label className={styles.pesoLabel} htmlFor={`peso-global-${area.id}`}>
              {area.nombre}
            </label>
            <div className={styles.pesoInputWrapper}>
              <input
                id={`peso-global-${area.id}`}
                type="number"
                className={styles.pesoInput}
                value={localPesos[String(area.id)] || 0}
                onChange={(e) => handlePesoChange(area.id, e.target.value)}
                min={0}
                max={100}
                step={5}
                disabled={loading}
                aria-label={`Porcentaje para ${area.nombre}`}
              />
              <span className={styles.pesoUnit}>%</span>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.sumaRow}>
        <span className={styles.sumaLabel}>Total:</span>
        <span
          className={`${styles.sumaValue} ${sumaValida ? styles.sumaValid : styles.sumaInvalid}`}
        >
          {suma}%
        </span>
        {!sumaValida && suma > 0 && (
          <span className={styles.sumaHint}>
            {suma < 100
              ? `Faltan ${100 - suma}%`
              : `Sobran ${suma - 100}%`}
          </span>
        )}
        {sumaValida && (
          <span className={styles.sumaHint} style={{ color: 'var(--color-exito)' }}>
            <CheckCircle size={14} weight="fill" style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Listo
          </span>
        )}
      </div>

      {error && <p className={styles.errorMessage}>{error}</p>}
      {successMsg && <p className={styles.successMessage}>{successMsg}</p>}

      <button
        type="button"
        className={styles.btnGuardar}
        onClick={handleGuardar}
        disabled={loading || !sumaValida}
      >
        <FloppyDisk size={20} weight="regular" />
        Guardar ponderaciones
      </button>
    </div>
  );
}
