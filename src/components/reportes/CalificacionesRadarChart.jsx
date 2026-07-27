import PropTypes from 'prop-types';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

/**
 * Gráfica de radar con el promedio por materia (escala 0-10).
 * Validates: Requirements 6.2, 6.7
 *
 * @param {Object} props
 * @param {Array<{ materiaId: string, nombre: string, promedio: number }>} props.calificacionesPorMateria
 */
export default function CalificacionesRadarChart({ calificacionesPorMateria }) {
  // Req 6.7: Se requieren al menos 2 materias para el radar chart
  if (!calificacionesPorMateria || calificacionesPorMateria.length < 2) {
    return (
      <p style={{ fontFamily: 'var(--font-family)', fontSize: 'var(--font-size-cuerpo)', color: 'var(--color-texto-secundario)', fontStyle: 'italic', textAlign: 'center', padding: '16px 0' }}>
        Se necesitan al menos 2 materias con calificaciones para mostrar esta gráfica.
      </p>
    );
  }

  const data = calificacionesPorMateria.map((item) => ({
    materia: item.nombre,
    promedio: item.promedio,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
        <PolarGrid stroke="var(--color-borde, #E2E8F0)" />
        <PolarAngleAxis
          dataKey="materia"
          tick={{ fontSize: 12, fontFamily: 'Poppins, sans-serif', fill: '#5A6A7E' }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 10]}
          tick={{ fontSize: 11, fontFamily: 'Poppins, sans-serif' }}
          tickCount={6}
        />
        <Radar
          name="Promedio"
          dataKey="promedio"
          stroke="#1B3A5C"
          fill="#1B3A5C"
          fillOpacity={0.5}
        />
        <Tooltip
          contentStyle={{ borderRadius: '8px', fontFamily: 'Poppins, sans-serif' }}
          formatter={(value) => [value.toFixed(1), 'Promedio']}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}

CalificacionesRadarChart.propTypes = {
  calificacionesPorMateria: PropTypes.arrayOf(
    PropTypes.shape({
      materiaId: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      promedio: PropTypes.number.isRequired,
    })
  ).isRequired,
};
