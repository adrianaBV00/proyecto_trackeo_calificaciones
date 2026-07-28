import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { getCoberturaAreas } from '../../services/dominioConceptoService.js';
import styles from './CoberturaAreas.module.css';

/**
 * Componente que muestra la cobertura de áreas de evaluación para una asignatura.
 * Indica visualmente qué áreas tienen evaluaciones registradas y cuáles faltan
 * para poder calcular el promedio ponderado correctamente.
 *
 * @param {string} grupoId - ID del grupo
 * @param {number|string} asignaturaId - ID de la asignatura
 * @param {string} [periodoId] - ID del periodo
 */
export default function CoberturaAreas({ grupoId, asignaturaId, periodoId }) {
  const [cobertura, setCobertura] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!grupoId || !asignaturaId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const data = await getCoberturaAreas(grupoId, asignaturaId, periodoId || undefined);
        if (!cancelled) setCobertura(data);
      } catch {
        if (!cancelled) setCobertura([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [grupoId, asignaturaId, periodoId]);

  if (loading || cobertura.length === 0) return null;

  const todasCompletas = cobertura.every(c => c.completa);
  const tienePonderaciones = cobertura.some(c => c.pesoConfigurado !== null);

  // No mostrar si todas están cubiertas
  if (todasCompletas && !tienePonderaciones) return null;

  return (
    <div className={styles.container} aria-label="Cobertura de áreas de evaluación">
      {!todasCompletas && (
        <p className={styles.warning}>
          <WarningCircle size={14} weight="bold" />
          Faltan evaluaciones en algunas áreas para calcular el promedio ponderado
        </p>
      )}

      <div className={styles.areasList}>
        {cobertura.map((area) => (
          <div
            key={area.areaId}
            className={`${styles.areaItem} ${area.completa ? styles.areaComplete : styles.areaIncomplete}`}
          >
            {area.completa ? (
              <CheckCircle size={14} weight="fill" className={styles.iconComplete} />
            ) : (
              <WarningCircle size={14} weight="regular" className={styles.iconIncomplete} />
            )}
            <span className={styles.areaName}>{area.areaNombre}</span>
            <span className={styles.areaMeta}>
              {area.cantidad} eval{area.cantidad !== 1 ? 's' : ''}
              {area.pesoConfigurado !== null && (
                <span className={styles.areaPeso}> · {area.pesoConfigurado}%</span>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

CoberturaAreas.propTypes = {
  grupoId: PropTypes.string.isRequired,
  asignaturaId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  periodoId: PropTypes.string,
};
