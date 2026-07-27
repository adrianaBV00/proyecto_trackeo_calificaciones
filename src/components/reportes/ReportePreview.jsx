import { useState } from 'react';
import PropTypes from 'prop-types';
import { Student, ChartBar, FilePdf } from '@phosphor-icons/react';
import styles from './ReportePreview.module.css';

/**
 * Vista previa del reporte para padres de familia.
 * Muestra todas las secciones del reporte: datos del estudiante,
 * calificaciones, asistencia, conducta, áreas de mejora y observaciones.
 *
 * @param {Object} datosReporte - Datos generados por generarDatosReporte
 * @param {Function} [onObservacionesChange] - Callback cuando cambian las observaciones
 */
export default function ReportePreview({ datosReporte, onObservacionesChange }) {
  const [observaciones, setObservaciones] = useState(
    datosReporte?.observaciones || ''
  );

  const MAX_OBSERVACIONES = 500;

  function handleObservacionesChange(e) {
    const valor = e.target.value;
    if (valor.length <= MAX_OBSERVACIONES) {
      setObservaciones(valor);
      if (onObservacionesChange) {
        onObservacionesChange(valor);
      }
    }
  }

  if (!datosReporte) {
    return (
      <div className={styles.container}>
        <p className={styles.emptyMessage}>
          Selecciona un estudiante y periodo para generar la vista previa.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Encabezado del reporte */}
      <div className={styles.header}>
        <div className={styles.headerIcon}>
          <FilePdf size={24} weight="regular" />
        </div>
        <h2 className={styles.headerTitle}>Reporte para Padres de Familia</h2>
      </div>

      {/* Sección: Datos del estudiante */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <Student size={20} weight="regular" />
          <h3 className={styles.sectionTitle}>Estudiante</h3>
        </div>
        <div className={styles.studentInfo}>
          <p className={styles.studentName}>
            {datosReporte.estudiante.nombreCompleto}
          </p>
          <p className={styles.studentDetail}>
            Grupo: {datosReporte.grupo.nombre} - {datosReporte.grupo.grado}
          </p>
          {datosReporte.estudiante.numeroDeLista && (
            <p className={styles.studentDetail}>
              No. de lista: {datosReporte.estudiante.numeroDeLista}
            </p>
          )}
        </div>
      </section>

      {/* Sección: Calificaciones */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <ChartBar size={20} weight="regular" />
          <h3 className={styles.sectionTitle}>Calificaciones</h3>
        </div>
        {datosReporte.calificaciones.length === 0 ? (
          <p className={styles.noData}>
            No hay calificaciones registradas para este periodo.
          </p>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Asignatura</th>
                  <th>Promedio</th>
                  <th>Nivel de Desempeño</th>
                </tr>
              </thead>
              <tbody>
                {datosReporte.calificaciones.map((c) => (
                  <tr key={c.asignatura}>
                    <td>{c.asignatura}</td>
                    <td className={styles.promedio}>{c.promedio}</td>
                    <td>
                      <span
                        className={`${styles.nivelBadge} ${styles[`nivel${c.nivel}`]}`}
                      >
                        Nivel {c.nivel} - {c.etiqueta}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sección: Asistencia */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>📅 Asistencia</h3>
        </div>
        {!datosReporte.asistencia ? (
          <p className={styles.noData}>
            No hay registros de asistencia para este periodo.
          </p>
        ) : (
          <div className={styles.asistenciaContent}>
            <div className={styles.asistenciaStats}>
              <span className={styles.asistenciaLabel}>
                {datosReporte.asistencia.diasPresentes} de{' '}
                {datosReporte.asistencia.diasTotales} días
              </span>
              <span className={styles.asistenciaPorcentaje}>
                {datosReporte.asistencia.porcentaje}%
              </span>
            </div>
            <div className={styles.progressBar}>
              <div
                className={`${styles.progressFill} ${
                  datosReporte.asistencia.porcentaje >= 80
                    ? styles.progressExito
                    : datosReporte.asistencia.porcentaje >= 60
                      ? styles.progressAlerta
                      : styles.progressPeligro
                }`}
                style={{ width: `${datosReporte.asistencia.porcentaje}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Sección: Conducta */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>⭐ Conducta</h3>
        </div>
        {!datosReporte.conducta ? (
          <p className={styles.noData}>
            No hay registros de conducta para este periodo.
          </p>
        ) : (
          <div className={styles.conductaContent}>
            <div className={styles.conductaItem}>
              <span className={styles.conductaPositivo}>
                +{datosReporte.conducta.positivos}
              </span>
              <span className={styles.conductaLabel}>Positivos</span>
            </div>
            <div className={styles.conductaItem}>
              <span className={styles.conductaNegativo}>
                -{datosReporte.conducta.negativos}
              </span>
              <span className={styles.conductaLabel}>Observaciones</span>
            </div>
          </div>
        )}
      </section>

      {/* Sección: Áreas de mejora */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>⚠️ Áreas de Mejora</h3>
        </div>
        {datosReporte.areasMejora.length === 0 ? (
          <p className={styles.noData}>
            No se identificaron áreas de mejora prioritarias.
          </p>
        ) : (
          <ul className={styles.mejoraList}>
            {datosReporte.areasMejora.map((area) => (
              <li key={area.asignatura} className={styles.mejoraItem}>
                <span className={styles.mejoraAsignatura}>
                  {area.asignatura}
                </span>
                <span className={styles.mejoraNivel}>
                  Nivel {area.nivel} ({area.etiqueta})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Sección: Observaciones */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>💬 Observaciones</h3>
        </div>
        <div className={styles.observacionesContent}>
          <textarea
            className={styles.observacionesInput}
            value={observaciones}
            onChange={handleObservacionesChange}
            placeholder="Escribe observaciones personalizadas para el padre de familia..."
            maxLength={MAX_OBSERVACIONES}
            rows={4}
          />
          <span className={styles.charCount}>
            {observaciones.length}/{MAX_OBSERVACIONES}
          </span>
        </div>
      </section>
    </div>
  );
}

ReportePreview.propTypes = {
  datosReporte: PropTypes.shape({
    estudiante: PropTypes.shape({
      id: PropTypes.string,
      nombreCompleto: PropTypes.string.isRequired,
      numeroDeLista: PropTypes.number,
    }).isRequired,
    grupo: PropTypes.shape({
      id: PropTypes.string,
      nombre: PropTypes.string.isRequired,
      grado: PropTypes.string,
    }).isRequired,
    periodo: PropTypes.shape({
      id: PropTypes.string,
      fechaInicio: PropTypes.string,
      fechaFin: PropTypes.string,
    }),
    calificaciones: PropTypes.arrayOf(
      PropTypes.shape({
        asignatura: PropTypes.string.isRequired,
        promedio: PropTypes.number.isRequired,
        nivel: PropTypes.string.isRequired,
        etiqueta: PropTypes.string.isRequired,
      })
    ).isRequired,
    asistencia: PropTypes.shape({
      diasPresentes: PropTypes.number.isRequired,
      diasTotales: PropTypes.number.isRequired,
      porcentaje: PropTypes.number.isRequired,
    }),
    conducta: PropTypes.shape({
      positivos: PropTypes.number.isRequired,
      negativos: PropTypes.number.isRequired,
    }),
    areasMejora: PropTypes.arrayOf(
      PropTypes.shape({
        asignatura: PropTypes.string.isRequired,
        nivel: PropTypes.string.isRequired,
        etiqueta: PropTypes.string.isRequired,
      })
    ).isRequired,
    observaciones: PropTypes.string,
    fechaGeneracion: PropTypes.string,
  }),
  onObservacionesChange: PropTypes.func,
};
