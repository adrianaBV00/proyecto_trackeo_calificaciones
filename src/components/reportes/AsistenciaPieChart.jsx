import PropTypes from 'prop-types';
import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from 'recharts';

const COLORS = {
  presente: '#16A34A',
  ausente: '#DC2626',
  retardo: '#E99A1E',
  justificado: '#5A6A7E',
};

const LABELS = {
  presente: 'Presente',
  ausente: 'Ausente',
  retardo: 'Retardo',
  justificado: 'Justificado',
};

/**
 * Gráfica circular (pie chart) de distribución de asistencia.
 * Validates: Requirements 6.1, 6.7
 *
 * @param {Object} props
 * @param {{ presente: number, ausente: number, retardo: number, justificado: number }} props.asistencia
 *   Porcentajes que suman 100.
 */
export default function AsistenciaPieChart({ asistencia }) {
  // Req 6.7: Ocultar si no hay datos suficientes
  const total = asistencia.presente + asistencia.ausente + asistencia.retardo + asistencia.justificado;

  if (total === 0) {
    return (
      <p style={{ fontFamily: 'var(--font-family)', fontSize: 'var(--font-size-cuerpo)', color: 'var(--color-texto-secundario)', fontStyle: 'italic', textAlign: 'center', padding: '16px 0' }}>
        No hay datos de asistencia disponibles para esta selección.
      </p>
    );
  }

  const data = Object.entries(asistencia)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      name: LABELS[key],
      value,
      color: COLORS[key],
    }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          outerRadius={90}
          innerRadius={45}
          dataKey="value"
          label={({ name, value }) => `${name}: ${value}%`}
          labelLine={true}
        >
          {data.map((entry) => (
            <Cell key={entry.name} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => `${value}%`}
          contentStyle={{ borderRadius: '8px', fontFamily: 'Poppins, sans-serif' }}
        />
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          wrapperStyle={{ fontFamily: 'Poppins, sans-serif', fontSize: '13px' }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

AsistenciaPieChart.propTypes = {
  asistencia: PropTypes.shape({
    presente: PropTypes.number.isRequired,
    ausente: PropTypes.number.isRequired,
    retardo: PropTypes.number.isRequired,
    justificado: PropTypes.number.isRequired,
  }).isRequired,
};
