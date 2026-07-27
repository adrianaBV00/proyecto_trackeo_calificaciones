import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { COLORS, DOMAIN_THRESHOLDS } from '../../data/constants.js';
import styles from './DomainBarChart.module.css';

/**
 * Obtiene el color de la barra según el nivel de dominio.
 * @param {number|null} average - Promedio del estudiante
 * @returns {string} Color hex
 */
function getBarColor(average) {
  if (average === null || average === undefined) return '#D1D5DB';
  if (average >= DOMAIN_THRESHOLDS.DESTACADO) return COLORS.EXITO_ACCESIBLE;
  if (average >= DOMAIN_THRESHOLDS.EN_DESARROLLO) return COLORS.ALERTA_ACCESIBLE;
  return COLORS.PELIGRO;
}

/**
 * Tooltip personalizado para el gráfico de barras.
 */
function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;

  const data = payload[0].payload;
  const levelLabel = data.average === null
    ? 'Sin evaluaciones'
    : data.average >= DOMAIN_THRESHOLDS.DESTACADO
      ? 'Destacado'
      : data.average >= DOMAIN_THRESHOLDS.EN_DESARROLLO
        ? 'En desarrollo'
        : 'Requiere apoyo';

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipName}>{data.name}</p>
      {data.average !== null ? (
        <>
          <p className={styles.tooltipAverage}>Promedio: {data.average}</p>
          <p className={styles.tooltipLevel}>Nivel: {levelLabel}</p>
        </>
      ) : (
        <p className={styles.tooltipLevel}>{levelLabel}</p>
      )}
    </div>
  );
}

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
};

/**
 * Gráfico de barras de dominio por tema.
 * Muestra el nivel de dominio (promedio 0-10) de cada estudiante.
 * Codificación de colores: verde (≥9), ámbar (≥6), rojo (<6).
 * Las barras son clickeables para ver detalle del estudiante.
 *
 * @param {Array} data - Array de { id, name, average, level }
 * @param {Function} onStudentClick - Callback al hacer clic en un estudiante
 * @param {string|null} selectedStudentId - ID del estudiante seleccionado
 */
export default function DomainBarChart({ data, onStudentClick, selectedStudentId }) {
  const [activeIndex, setActiveIndex] = useState(null);

  function handleBarClick(entry, index) {
    if (onStudentClick) {
      onStudentClick(entry);
    }
    setActiveIndex(index);
  }

  if (!data || data.length === 0) {
    return null;
  }

  return (
    <div className={styles.container} role="img" aria-label="Gráfico de barras de dominio por estudiante">
      <ResponsiveContainer width="100%" height={Math.max(300, data.length * 40)}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 10, right: 30, left: 20, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tick={{ fontSize: 12, fill: COLORS.TEXTO }}
            label={{ value: 'Promedio', position: 'insideBottom', offset: -5, fontSize: 12 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            tick={{ fontSize: 12, fill: COLORS.TEXTO }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar
            dataKey="average"
            radius={[0, 6, 6, 0]}
            cursor="pointer"
            onClick={handleBarClick}
          >
            {data.map((entry, index) => (
              <Cell
                key={entry.id}
                fill={getBarColor(entry.average)}
                opacity={selectedStudentId && selectedStudentId !== entry.id ? 0.5 : 1}
                stroke={selectedStudentId === entry.id ? COLORS.PRIMARIO : 'none'}
                strokeWidth={selectedStudentId === entry.id ? 2 : 0}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Leyenda de colores */}
      <div className={styles.legend} aria-label="Leyenda de niveles de dominio">
        <div className={styles.legendItem}>
          <span className={styles.legendDot} style={{ backgroundColor: COLORS.EXITO_ACCESIBLE }} />
          <span className={styles.legendLabel}>Destacado (9-10)</span>
        </div>
        <div className={styles.legendItem}>
          <span className={styles.legendDot} style={{ backgroundColor: COLORS.ALERTA_ACCESIBLE }} />
          <span className={styles.legendLabel}>En desarrollo (6-8.9)</span>
        </div>
        <div className={styles.legendItem}>
          <span className={styles.legendDot} style={{ backgroundColor: COLORS.PELIGRO }} />
          <span className={styles.legendLabel}>Requiere apoyo (&lt;6)</span>
        </div>
      </div>
    </div>
  );
}

DomainBarChart.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      average: PropTypes.number,
      level: PropTypes.string,
    })
  ).isRequired,
  onStudentClick: PropTypes.func,
  selectedStudentId: PropTypes.string,
};
