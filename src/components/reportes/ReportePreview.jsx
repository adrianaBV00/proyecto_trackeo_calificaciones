import { useState } from 'react';
import PropTypes from 'prop-types';
import { Student, ChartBar, FilePdf } from '@phosphor-icons/react';
import EscalaSEPBlock from './EscalaSEPBlock';
import TemplateSuggestion from './TemplateSuggestion';
import { obtenerSugerenciaTemplate } from '../../services/templateRecomendacionesService';
import styles from './ReportePreview.module.css';

/**
 * Vista previa del reporte para padres de familia.
 * Muestra todas las secciones del reporte: datos del estudiante,
 * calificaciones, comparativo alumno/grupo, desglose ponderaciones,
 * escala SEP, asistencia, conducta, áreas de mejora y observaciones.
 *
 * @param {Object} datosReporte - Datos generados por generarDatosReporte
 * @param {Function} [onObservacionesChange] - Callback cuando cambian las observaciones
 */
export default function ReportePreview({ datosReporte, onObservacionesChange }) {
  const [observaciones, setObservaciones] = useState(
    datosReporte?.observaciones || ''
  );
  const [templateIgnorado, setTemplateIgnorado] = useState(false);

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

  function handleAceptarTemplate(texto) {
    const truncado = texto.slice(0, MAX_OBSERVACIONES);
    setObservaciones(truncado);
    if (onObservacionesChange) {
      onObservacionesChange(truncado);
    }
  }

  function handleEditarTemplate(texto) {
    const truncado = texto.slice(0, MAX_OBSERVACIONES);
    setObservaciones(truncado);
    if (onObservacionesChange) {
      onObservacionesChange(truncado);
    }
  }

  function handleIgnorarTemplate() {
    setTemplateIgnorado(true);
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

  // Calcular sugerencia de template si observaciones están vacías
  const mostrarSugerencia = !observaciones && !templateIgnorado && datosReporte.calificaciones.length > 0;
  let sugerenciaTemplate = null;
  if (mostrarSugerencia) {
    const calificacionesConValor = datosReporte.calificaciones.filter(c => c.promedio !== null && c.promedio !== undefined);
    const promedioGeneral = calificacionesConValor.length > 0
      ? calificacionesConValor.reduce((sum, c) => sum + c.promedio, 0) / calificacionesConValor.length
      : null;
    const areasMejora = (datosReporte.areasMejora || []).map(a => a.asignatura);
    if (promedioGeneral !== null) {
      sugerenciaTemplate = obtenerSugerenciaTemplate(
        promedioGeneral,
        datosReporte.estudiante.nombreCompleto,
        areasMejora
      );
    }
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
                    <td className={styles.promedio}>
                      {c.promedio !== null && c.promedio !== undefined ? c.promedio : 'Sin calificación'}
                    </td>
                    <td>
                      {c.promedio !== null && c.promedio !== undefined ? (
                        <span
                          className={`${styles.nivelBadge} ${styles[`nivel${c.nivel}`]}`}
                        >
                          Nivel {c.nivel} - {c.etiqueta}
                        </span>
                      ) : (
                        <span className={styles.noData}>Sin calificación</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sección: Comparativo alumno vs grupo */}
      {datosReporte.comparativo && (
        <section className={styles.section} aria-label="Comparativo alumno versus grupo">
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>📊 Comparativo Alumno vs Grupo</h3>
          </div>
          <div className={styles.comparativoContent}>
            <span className={styles.comparativoItem}>
              <span className={styles.comparativoLabel}>Promedio de su hijo:</span>
              <span className={styles.comparativoValor}>
                {datosReporte.comparativo.alumno}
              </span>
            </span>
            <span className={styles.comparativoDivider}>|</span>
            <span className={styles.comparativoItem}>
              <span className={styles.comparativoLabel}>Promedio del grupo:</span>
              <span className={styles.comparativoValor}>
                {datosReporte.comparativo.grupo}
              </span>
            </span>
          </div>
        </section>
      )}

      {/* Sección: Desglose de ponderaciones */}
      {datosReporte.desglosePonderaciones && datosReporte.desglosePonderaciones.length > 0 && (
        <section className={styles.section} aria-label="Desglose de ponderaciones por asignatura">
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>📋 Desglose de Ponderaciones</h3>
          </div>
          <div className={styles.desgloseContent}>
            {datosReporte.desglosePonderaciones.map((asig) => (
              <details key={asig.asignatura} className={styles.desgloseDetails}>
                <summary className={styles.desgloseSummary}>
                  <span className={styles.desgloseAsignatura}>{asig.asignatura}</span>
                  <span className={styles.desglosePromedio}>
                    Promedio: {asig.promedioFinal != null ? asig.promedioFinal : 'Sin dato'}
                  </span>
                </summary>
                <div className={styles.desgloseBody}>
                  <table className={styles.desgloseTable} aria-label={`Ponderaciones de ${asig.asignatura}`}>
                    <thead>
                      <tr>
                        <th>Área</th>
                        <th>Peso</th>
                        <th>Calificación</th>
                      </tr>
                    </thead>
                    <tbody>
                      {asig.areas.map((area) => (
                        <tr key={area.nombre}>
                          <td>{area.nombre}</td>
                          <td>{area.peso}%</td>
                          <td>{area.calificacion != null ? area.calificacion : 'Sin dato'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Sección: Escala de Referencia SEP */}
      <section className={styles.section}>
        <EscalaSEPBlock />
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
          {mostrarSugerencia && sugerenciaTemplate && (
            <TemplateSuggestion
              textoSugerido={sugerenciaTemplate.texto}
              onAceptar={() => handleAceptarTemplate(sugerenciaTemplate.texto)}
              onEditar={() => handleEditarTemplate(sugerenciaTemplate.texto)}
              onIgnorar={handleIgnorarTemplate}
            />
          )}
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
        promedio: PropTypes.number,
        nivel: PropTypes.string.isRequired,
        etiqueta: PropTypes.string.isRequired,
      })
    ).isRequired,
    comparativo: PropTypes.shape({
      alumno: PropTypes.number.isRequired,
      grupo: PropTypes.number.isRequired,
    }),
    desglosePonderaciones: PropTypes.arrayOf(
      PropTypes.shape({
        asignatura: PropTypes.string.isRequired,
        areas: PropTypes.arrayOf(
          PropTypes.shape({
            nombre: PropTypes.string.isRequired,
            peso: PropTypes.number.isRequired,
            calificacion: PropTypes.number,
          })
        ).isRequired,
        promedioFinal: PropTypes.number,
      })
    ),
    asistencia: PropTypes.shape({
      diasPresentes: PropTypes.number.isRequired,
      diasTotales: PropTypes.number.isRequired,
      porcentaje: PropTypes.number.isRequired,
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
