import PropTypes from 'prop-types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import styles from './EvolucionLineChart.module.css';

/**
 * Gráfica de evolución trimestral usando Recharts LineChart.
 * Muestra la evolución del promedio del alumno y del grupo a lo largo de los periodos.
 *
 * @param {Object} props
 * @param {Array<{periodo: string, promedioAlumno: number|null, promedioGrupo: number|null}>} props.data
 * @param {boolean} props.mostrarAlumno - Si hay alumno seleccionado
 */
export default function EvolucionLineChart({ data, mostrarAlumno }) {
  if (!data || data.length === 0) {
    return (
      <div className={styles.container} aria-label="Gráfica de evolución trimestral">
        <p className={styles.emptyMessage}>
          No hay datos de periodos para mostrar la evolución.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container} aria-label="Gráfica de evolución trimestral">
      <ResponsiveContainer width="100%" height={280}>
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-borde, #E2E8F0)" />
          <XAxis
            dataKey="periodo"
            tick={{ fontSize: 12, fontFamily: 'Poppins, sans-serif', fill: '#5A6A7E' }}
          />
          <YAxis
            domain={[0, 10]}
            tickCount={6}
            tick={{ fontSize: 11, fontFamily: 'Poppins, sans-serif', fill: '#5A6A7E' }}
          />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              fontFamily: 'Poppins, sans-serif',
              fontSize: '13px',
            }}
            formatter={(value) => [value !== null ? value.toFixed(1) : '—', '']}
          />
          <Legend
            wrapperStyle={{ fontFamily: 'Poppins, sans-serif', fontSize: '13px' }}
          />
          {mostrarAlumno && (
            <Line
              type="monotone"
              dataKey="promedioAlumno"
              name="Alumno"
              stroke="#F5A623"
              strokeWidth={2}
              dot={{ r: 4, fill: '#F5A623' }}
              activeDot={{ r: 6 }}
              connectNulls={true}
            />
          )}
          <Line
            type="monotone"
            dataKey="promedioGrupo"
            name="Grupo"
            stroke="#1B3A5C"
            strokeWidth={2}
            dot={{ r: 4, fill: '#1B3A5C' }}
            activeDot={{ r: 6 }}
            connectNulls={true}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

EvolucionLineChart.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      periodo: PropTypes.string.isRequired,
      promedioAlumno: PropTypes.number,
      promedioGrupo: PropTypes.number,
    })
  ).isRequired,
  mostrarAlumno: PropTypes.bool.isRequired,
};
