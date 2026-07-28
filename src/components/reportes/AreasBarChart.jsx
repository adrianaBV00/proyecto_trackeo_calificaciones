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
} from 'recharts';

/**
 * Gráfica de barras de promedios por área de evaluación con filtro de materia.
 * Validates: Requirements 6.3, 6.4, 6.7
 *
 * @param {Object} props
 * @param {Array<{ areaId: string, nombre: string, promedio: number }>} props.calificacionesPorArea
 * @param {Array<{ materiaId: string, nombre: string }>} [props.materias] - Lista de materias para filtro
 * @param {Function} [props.onMateriaFilter] - Callback cuando se selecciona un filtro de materia
 */
export default function AreasBarChart({ calificacionesPorArea, materias, onMateriaFilter }) {
  const [materiaSeleccionada, setMateriaSeleccionada] = useState('');

  // Req 6.7: Ocultar si no hay datos
  if (!calificacionesPorArea || calificacionesPorArea.length === 0) {
    return (
      <p style={{ fontFamily: 'var(--font-family)', fontSize: 'var(--font-size-cuerpo)', color: 'var(--color-texto-secundario)', fontStyle: 'italic', textAlign: 'center', padding: '16px 0' }}>
        No hay datos de calificaciones por área disponibles para esta selección.
      </p>
    );
  }

  function handleMateriaChange(e) {
    const value = e.target.value;
    setMateriaSeleccionada(value);
    if (onMateriaFilter) {
      onMateriaFilter(value || null);
    }
  }

  const data = calificacionesPorArea.map((item) => ({
    nombre: item.nombre,
    promedio: item.promedio,
  }));

  return (
    <div>
      {/* Filtro de materia - Req 6.4 */}
      {materias && materias.length > 0 && (
        <div style={{ marginBottom: '12px' }}>
          <select
            value={materiaSeleccionada}
            onChange={handleMateriaChange}
            aria-label="Filtrar por materia"
            style={{
              fontFamily: 'Poppins, sans-serif',
              fontSize: '14px',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-borde, #E2E8F0)',
              color: 'var(--color-texto, #1A2332)',
              backgroundColor: '#fff',
              minWidth: '180px',
              cursor: 'pointer',
            }}
          >
            <option value="">Todas las materias</option>
            {materias.map((m) => (
              <option key={m.materiaId} value={m.materiaId}>
                {m.nombre}
              </option>
            ))}
          </select>
        </div>
      )}

      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-borde, #E2E8F0)" />
          <XAxis
            dataKey="nombre"
            tick={{ fontSize: 12, fontFamily: 'Poppins, sans-serif', fill: '#5A6A7E' }}
            angle={-20}
            textAnchor="end"
            height={60}
          />
          <YAxis
            domain={[0, 10]}
            tick={{ fontSize: 11, fontFamily: 'Poppins, sans-serif' }}
            tickCount={6}
          />
          <Tooltip
            contentStyle={{ borderRadius: '8px', fontFamily: 'Poppins, sans-serif' }}
            formatter={(value) => [value.toFixed(1), 'Promedio']}
          />
          <Bar
            dataKey="promedio"
            fill="#F5A623"
            radius={[6, 6, 0, 0]}
            maxBarSize={50}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

AreasBarChart.propTypes = {
  calificacionesPorArea: PropTypes.arrayOf(
    PropTypes.shape({
      areaId: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
      promedio: PropTypes.number.isRequired,
    })
  ).isRequired,
  materias: PropTypes.arrayOf(
    PropTypes.shape({
      materiaId: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ),
  onMateriaFilter: PropTypes.func,
};

AreasBarChart.defaultProps = {
  materias: [],
  onMateriaFilter: null,
};
