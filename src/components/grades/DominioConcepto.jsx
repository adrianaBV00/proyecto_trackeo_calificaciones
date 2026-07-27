import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { TrendUp, TrendDown, Minus, CheckCircle, Warning, XCircle } from '@phosphor-icons/react';
import { getDominioConceptosPorAsignatura } from '../../services/dominioConceptoService.js';
import styles from './DominioConcepto.module.css';

const NIVEL_CONFIG = {
  domina: { icon: CheckCircle, color: 'var(--color-exito)', label: 'Domina', bg: 'rgba(22, 163, 74, 0.08)' },
  en_desarrollo: { icon: Warning, color: 'var(--color-alerta)', label: 'En desarrollo', bg: 'rgba(233, 154, 30, 0.08)' },
  no_domina: { icon: XCircle, color: 'var(--color-peligro)', label: 'No domina', bg: 'rgba(220, 38, 38, 0.08)' },
};

const TENDENCIA_CONFIG = {
  subiendo: { icon: TrendUp, color: 'var(--color-exito)', label: '↗ Mejorando' },
  bajando: { icon: TrendDown, color: 'var(--color-peligro)', label: '↘ Bajando' },
  estable: { icon: Minus, color: 'var(--color-texto-secundario)', label: '→ Estable' },
};

/**
 * Componente que muestra el dominio de conceptos/temas de un alumno dentro de una asignatura.
 * Visualiza como barras de progreso con indicadores de nivel y tendencia.
 *
 * @param {string} estudianteId - ID del alumno
 * @param {string} grupoId - ID del grupo
 * @param {number|string} asignaturaId - ID de la asignatura
 * @param {string} asignaturaNombre - Nombre de la asignatura (para el título)
 * @param {string} [periodoId] - ID del periodo para filtrar
 */
export default function DominioConcepto({ estudianteId, grupoId, asignaturaId, asignaturaNombre, periodoId }) {
  const [dominio, setDominio] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!estudianteId || !grupoId || !asignaturaId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const data = await getDominioConceptosPorAsignatura(
          estudianteId, grupoId, asignaturaId, periodoId || undefined
        );
        if (!cancelled) setDominio(data);
      } catch {
        if (!cancelled) setDominio([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [estudianteId, grupoId, asignaturaId, periodoId]);

  if (loading) {
    return <div className={styles.loading}>Cargando dominio...</div>;
  }

  if (dominio.length === 0) {
    return (
      <div className={styles.empty}>
        No hay temas/conceptos con datos para {asignaturaNombre}
      </div>
    );
  }

  // Ordenar: no domina primero, luego en desarrollo, luego domina
  const ordenPrioridad = { no_domina: 0, en_desarrollo: 1, domina: 2 };
  const sorted = [...dominio].sort((a, b) => {
    const prioA = a.nivel !== null ? ordenPrioridad[a.nivel] ?? 3 : 3;
    const prioB = b.nivel !== null ? ordenPrioridad[b.nivel] ?? 3 : 3;
    return prioA - prioB;
  });

  return (
    <div className={styles.container} aria-label={`Dominio de conceptos en ${asignaturaNombre}`}>
      <h4 className={styles.title}>{asignaturaNombre} — Dominio por concepto</h4>

      <div className={styles.conceptList}>
        {sorted.map((item) => {
          const config = item.nivel ? NIVEL_CONFIG[item.nivel] : null;
          const tendConfig = item.tendencia ? TENDENCIA_CONFIG[item.tendencia] : null;
          const NivelIcon = config?.icon || CheckCircle;
          const barWidth = item.promedio !== null ? `${(item.promedio / 10) * 100}%` : '0%';

          return (
            <div
              key={item.temaId}
              className={styles.conceptRow}
              style={{ backgroundColor: config?.bg || 'transparent' }}
            >
              <div className={styles.conceptHeader}>
                <span className={styles.conceptName}>{item.temaNombre}</span>
                <div className={styles.conceptMeta}>
                  {tendConfig && (
                    <span className={styles.tendencia} style={{ color: tendConfig.color }}>
                      {tendConfig.label}
                    </span>
                  )}
                  <span className={styles.conceptPromedio} style={{ color: config?.color || 'inherit' }}>
                    {item.promedio !== null ? item.promedio : '—'}
                  </span>
                  {config && (
                    <NivelIcon size={16} weight="bold" color={config.color} aria-label={config.label} />
                  )}
                </div>
              </div>

              {/* Barra de progreso */}
              <div className={styles.barContainer}>
                <div
                  className={styles.bar}
                  style={{ width: barWidth, backgroundColor: config?.color || 'var(--color-borde)' }}
                  role="progressbar"
                  aria-valuenow={item.promedio || 0}
                  aria-valuemin={0}
                  aria-valuemax={10}
                  aria-label={`${item.temaNombre}: ${item.promedio ?? 0} de 10`}
                />
              </div>

              {item.evaluaciones > 0 && (
                <span className={styles.evalCount}>
                  {item.evaluaciones} {item.evaluaciones === 1 ? 'evaluación' : 'evaluaciones'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

DominioConcepto.propTypes = {
  estudianteId: PropTypes.string.isRequired,
  grupoId: PropTypes.string.isRequired,
  asignaturaId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  asignaturaNombre: PropTypes.string.isRequired,
  periodoId: PropTypes.string,
};
