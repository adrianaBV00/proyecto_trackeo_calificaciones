import PropTypes from 'prop-types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { COLORS } from '../../data/constants.js';
import styles from './ProgressLineChart.module.css';

/**
 * Colores para diferenciar temas en el gráfico (hasta 10 temas).
 */
const TOPIC_COLORS = [
  '#1E3A5F', // Primario
  '#15803d', // Verde oscuro (accesible)
  '#92400e', // Ámbar oscuro (accesible)
  '#8B5CF6', // Violeta
  '#06B6D4', // Cian
  '#EC4899', // Rosa
  '#F97316', // Naranja
  '#14B8A6', // Teal
  '#6366F1', // Índigo
  '#84CC16', // Lima
];

/**
 * Tooltip personalizado para el gráfico de línea de progreso.
 */
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipTitle}>{label}</p>
      {payload.map((entry, index) => (
        <div key={index} className={styles.tooltipItem}>
          <span
            className={styles.tooltipDot}
            style={{ backgroundColor: entry.color }}
          />
          <span>{entry.name}: {entry.value}</span>
        </div>
      ))}
    </div>
  );
}

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
  label: PropTypes.string,
};

/**
 * Punto personalizado que resalta segmentos descendentes en color Peligro.
 * @param {Object} props - Props del punto de Recharts
 * @param {Array} descendingIndices - Índices que pertenecen a segmentos descendentes
 */
function CustomDot({ cx, cy, index, stroke, descendingIndices }) {
  const isDescending = descendingIndices && descendingIndices.includes(index);
  return (
    <circle
      cx={cx}
      cy={cy}
      r={isDescending ? 6 : 4}
      fill={isDescending ? COLORS.PELIGRO : stroke}
      stroke={isDescending ? COLORS.PELIGRO : stroke}
      strokeWidth={isDescending ? 2 : 1}
    />
  );
}

CustomDot.propTypes = {
  cx: PropTypes.number,
  cy: PropTypes.number,
  index: PropTypes.number,
  stroke: PropTypes.string,
  descendingIndices: PropTypes.array,
};

/**
 * Gráfico de línea de progreso del estudiante.
 * Eje X: evaluaciones en orden cronológico.
 * Eje Y: calificación 0-10.
 * Múltiples líneas coloreadas por tema cuando se muestran todos los temas.
 * Segmentos descendentes (3 evaluaciones consecutivas) resaltados en rojo.
 *
 * @param {Object} props
 * @param {Array} props.data - Datos formateados para Recharts [{ name, [topicName]: valor, ... }]
 * @param {Array} props.topics - Lista de temas con { id, nombre }
 * @param {Object} props.descendingSegments - Mapa de topicId -> array de índices descendentes
 * @param {string|null} props.selectedTopicId - ID del tema seleccionado (null = todos)
 */
export default function ProgressLineChart({ data, topics, descendingSegments, selectedTopicId }) {
  if (!data || data.length === 0) {
    return null;
  }

  // Determinar qué temas mostrar
  const visibleTopics = selectedTopicId
    ? topics.filter(t => t.id === selectedTopicId)
    : topics;

  return (
    <div className={styles.container} role="img" aria-label="Gráfico de progreso del estudiante">
      <ResponsiveContainer width="100%" height={350}>
        <LineChart
          data={data}
          margin={{ top: 10, right: 30, left: 10, bottom: 30 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: COLORS.TEXTO }}
            angle={-30}
            textAnchor="end"
            height={60}
            label={{ value: 'Evaluaciones', position: 'insideBottom', offset: -10, fontSize: 12 }}
          />
          <YAxis
            domain={[0, 10]}
            ticks={[0, 2, 4, 6, 8, 10]}
            tick={{ fontSize: 12, fill: COLORS.TEXTO }}
            label={{ value: 'Calificación', angle: -90, position: 'insideLeft', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={6} stroke={COLORS.ALERTA} strokeDasharray="4 4" label="" />
          <ReferenceLine y={9} stroke={COLORS.EXITO} strokeDasharray="4 4" label="" />

          {visibleTopics.map((topic, topicIndex) => {
            const color = TOPIC_COLORS[topicIndex % TOPIC_COLORS.length];
            const descIndices = descendingSegments?.[topic.id] || [];

            return (
              <Line
                key={topic.id}
                type="monotone"
                dataKey={topic.nombre}
                name={topic.nombre}
                stroke={color}
                strokeWidth={2}
                dot={(dotProps) => (
                  <CustomDot
                    {...dotProps}
                    descendingIndices={descIndices}
                  />
                )}
                activeDot={{ r: 6 }}
                connectNulls={false}
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>

      {/* Leyenda de temas */}
      {visibleTopics.length > 1 && (
        <div className={styles.legend} aria-label="Leyenda de temas">
          {visibleTopics.map((topic, index) => (
            <div key={topic.id} className={styles.legendItem}>
              <span
                className={styles.legendDot}
                style={{ backgroundColor: TOPIC_COLORS[index % TOPIC_COLORS.length] }}
              />
              <span className={styles.legendLabel}>{topic.nombre}</span>
            </div>
          ))}
        </div>
      )}

      {/* Leyenda de segmento descendente */}
      {Object.values(descendingSegments || {}).some(arr => arr.length > 0) && (
        <div className={styles.warningLegend}>
          <span className={styles.warningLine} />
          <span className={styles.warningLabel}>Tendencia descendente (3 evaluaciones consecutivas)</span>
        </div>
      )}
    </div>
  );
}

ProgressLineChart.propTypes = {
  data: PropTypes.arrayOf(PropTypes.object).isRequired,
  topics: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  descendingSegments: PropTypes.object,
  selectedTopicId: PropTypes.string,
};
