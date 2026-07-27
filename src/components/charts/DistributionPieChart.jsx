import PropTypes from 'prop-types';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { COLORS } from '../../data/constants.js';
import styles from './DistributionPieChart.module.css';

/**
 * Colores para cada nivel de dominio en el gráfico de pastel.
 */
const LEVEL_COLORS = {
  destacado: COLORS.EXITO_ACCESIBLE,
  enDesarrollo: COLORS.ALERTA_ACCESIBLE,
  requiereApoyo: COLORS.PELIGRO,
};

/**
 * Etiquetas en español para cada nivel de dominio.
 */
const LEVEL_LABELS = {
  destacado: 'Destacado (9-10)',
  enDesarrollo: 'En desarrollo (6-8.9)',
  requiereApoyo: 'Requiere apoyo (<6)',
};

/**
 * Tooltip personalizado para el pie chart.
 */
function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;

  const data = payload[0].payload;
  return (
    <div className={styles.container} style={{ padding: '8px 12px', maxWidth: '200px' }}>
      <p style={{ margin: 0, fontWeight: 600 }}>{data.label}</p>
      <p style={{ margin: '4px 0 0', fontSize: '13px' }}>
        {data.value} estudiante{data.value !== 1 ? 's' : ''}
      </p>
    </div>
  );
}

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
};

/**
 * Gráfico de pastel (PieChart) que muestra la distribución de estudiantes
 * por nivel de dominio: Destacado, En desarrollo, Requiere apoyo.
 *
 * @param {Object} distribution - Objeto con conteos { destacado, enDesarrollo, requiereApoyo, total }
 */
export default function DistributionPieChart({ distribution }) {
  if (!distribution || distribution.total === 0) {
    return null;
  }

  const data = [
    { key: 'destacado', label: LEVEL_LABELS.destacado, value: distribution.destacado },
    { key: 'enDesarrollo', label: LEVEL_LABELS.enDesarrollo, value: distribution.enDesarrollo },
    { key: 'requiereApoyo', label: LEVEL_LABELS.requiereApoyo, value: distribution.requiereApoyo },
  ].filter(item => item.value > 0);

  return (
    <div className={styles.container} role="img" aria-label="Gráfico de distribución por nivel de dominio">
      <h3 className={styles.title}>Distribución por Nivel de Dominio</h3>

      <div className={styles.chartWrapper}>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={90}
              paddingAngle={3}
              dataKey="value"
              nameKey="label"
            >
              {data.map((entry) => (
                <Cell
                  key={entry.key}
                  fill={LEVEL_COLORS[entry.key]}
                  stroke="#fff"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Leyenda */}
      <div className={styles.legend} aria-label="Leyenda de distribución">
        {[
          { key: 'destacado', color: LEVEL_COLORS.destacado },
          { key: 'enDesarrollo', color: LEVEL_COLORS.enDesarrollo },
          { key: 'requiereApoyo', color: LEVEL_COLORS.requiereApoyo },
        ].map(({ key, color }) => (
          <div key={key} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ backgroundColor: color }} />
            <span className={styles.legendLabel}>{LEVEL_LABELS[key]}</span>
            <span className={styles.legendCount}>({distribution[key]})</span>
          </div>
        ))}
      </div>
    </div>
  );
}

DistributionPieChart.propTypes = {
  distribution: PropTypes.shape({
    destacado: PropTypes.number.isRequired,
    enDesarrollo: PropTypes.number.isRequired,
    requiereApoyo: PropTypes.number.isRequired,
    total: PropTypes.number.isRequired,
  }),
};
