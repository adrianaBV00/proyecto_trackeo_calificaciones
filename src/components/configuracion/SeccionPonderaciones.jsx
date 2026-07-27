import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { FloppyDisk } from '@phosphor-icons/react';
import { db } from '../../data/db';
import {
  getPonderaciones,
  savePonderaciones
} from '../../services/ponderacionService';
import styles from './SeccionPonderaciones.module.css';

/**
 * Sección de Ponderaciones del Centro de Configuración.
 * Permite configurar pesos de evaluación por asignatura y periodo.
 * Valida que la suma de pesos sea exactamente 100% antes de guardar.
 */
export default function SeccionPonderaciones() {
  const [selectedAsignatura, setSelectedAsignatura] = useState('');
  const [selectedPeriodo, setSelectedPeriodo] = useState('');
  const [localPesos, setLocalPesos] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Reactive queries: auto-update when data changes in other sections
  const asignaturas = useLiveQuery(() => db.asignaturas.toArray(), []) ?? [];
  const areas = useLiveQuery(() => db.areasEvaluacion.toArray(), []) ?? [];
  const periodos = useLiveQuery(() => db.periodosGlobales.toArray(), []) ?? [];

  // Load existing ponderaciones when asignatura + periodo change
  useEffect(() => {
    if (!selectedAsignatura || !selectedPeriodo) {
      return;
    }

    let cancelled = false;

    async function loadPesos() {
      setLoading(true);
      setError('');
      setSuccessMsg('');
      try {
        // Use materiaId = asignaturaId, bimestre = periodoId (global period)
        const existingPesos = await getPonderaciones(
          String(selectedAsignatura),
          Number(selectedPeriodo)
        );

        if (cancelled) return;

        // Initialize all areas to 0, then fill with existing values
        const pesoMap = {};
        for (const area of areas) {
          pesoMap[String(area.id)] = 0;
        }
        for (const p of existingPesos) {
          pesoMap[String(p.areaId)] = p.peso;
        }
        setLocalPesos(pesoMap);
      } catch {
        if (!cancelled) setError('Error al cargar ponderaciones');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPesos();
    return () => { cancelled = true; };
  }, [selectedAsignatura, selectedPeriodo, areas]);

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
      setError('La suma de ponderaciones debe ser exactamente 100%');
      return;
    }

    if (!selectedAsignatura || !selectedPeriodo) {
      setError('Debe seleccionar asignatura y periodo');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      const pesosArray = areas.map(area => ({
        areaId: String(area.id),
        peso: localPesos[String(area.id)] || 0
      }));

      // Save using materiaId = asignaturaId, bimestre = periodoId
      await savePonderaciones(
        String(selectedAsignatura),
        Number(selectedPeriodo),
        pesosArray
      );

      setSuccessMsg('Ponderaciones guardadas correctamente');
    } catch (saveErr) {
      setError(saveErr.message || 'Error al guardar ponderaciones');
    } finally {
      setLoading(false);
    }
  }

  const showEditor = selectedAsignatura && selectedPeriodo;

  return (
    <div className={styles.container}>
      <div className={styles.selectors}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="pond-asignatura">
            Asignatura
          </label>
          <select
            id="pond-asignatura"
            className={styles.select}
            value={selectedAsignatura}
            onChange={(e) => {
              setSelectedAsignatura(e.target.value);
              if (!e.target.value) setLocalPesos({});
            }}
            disabled={loading}
          >
            <option value="">Seleccionar asignatura</option>
            {asignaturas.map((asig) => (
              <option key={asig.id} value={asig.id}>
                {asig.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="pond-periodo">
            Periodo
          </label>
          <select
            id="pond-periodo"
            className={styles.select}
            value={selectedPeriodo}
            onChange={(e) => {
              setSelectedPeriodo(e.target.value);
              if (!e.target.value) setLocalPesos({});
            }}
            disabled={loading}
          >
            <option value="">Seleccionar periodo</option>
            {periodos.map((periodo) => (
              <option key={periodo.id} value={periodo.id}>
                {periodo.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!showEditor && (
        <p className={styles.hint}>
          Selecciona una asignatura y un periodo para configurar las ponderaciones
        </p>
      )}

      {showEditor && areas.length === 0 && (
        <p className={styles.hint}>
          No hay áreas de evaluación. Agrega al menos una área primero.
        </p>
      )}

      {showEditor && areas.length > 0 && (
        <>
          <div className={styles.pesosGrid}>
            {areas.map((area) => (
              <div key={area.id} className={styles.pesoItem}>
                <label className={styles.pesoLabel} htmlFor={`peso-pond-${area.id}`}>
                  {area.nombre}
                </label>
                <div className={styles.pesoInputWrapper}>
                  <input
                    id={`peso-pond-${area.id}`}
                    type="number"
                    className={styles.pesoInput}
                    value={localPesos[String(area.id)] || 0}
                    onChange={(e) => handlePesoChange(area.id, e.target.value)}
                    min={0}
                    max={100}
                    step={1}
                    disabled={loading}
                    aria-label={`Peso para ${area.nombre}`}
                  />
                  <span className={styles.pesoUnit}>%</span>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.sumaRow}>
            <span className={styles.sumaLabel}>Suma total:</span>
            <span
              className={`${styles.sumaValue} ${sumaValida ? styles.sumaValid : styles.sumaInvalid}`}
            >
              {suma}%
            </span>
            {!sumaValida && (
              <span className={styles.sumaHint}>
                La suma de ponderaciones debe ser exactamente 100%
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
        </>
      )}

      {loading && <p className={styles.loadingText}>Cargando...</p>}
    </div>
  );
}
