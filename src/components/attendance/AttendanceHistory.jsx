import { useState, useEffect, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { CalendarBlank, FunnelSimple } from '@phosphor-icons/react';
import { useGroupContext } from '../../context/index.js';
import { getAttendanceHistory, calculateAttendancePercentage } from '../../services/attendanceService.js';
import { ATTENDANCE_STATUS } from '../../data/constants.js';
import styles from './AttendanceHistory.module.css';

/**
 * Historial de asistencia en formato de tabla.
 * Filas = estudiantes, Columnas = fechas.
 * Cada celda codificada visualmente por estado.
 * Última columna: porcentaje de asistencia por estudiante.
 * Incluye filtro por rango de fechas.
 */
export default function AttendanceHistory({ groupId }) {
  const { students } = useGroupContext();

  // Filtro por rango de fechas
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  // Registros de asistencia
  const [records, setRecords] = useState([]);
  const [percentages, setPercentages] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Carga el historial de asistencia del grupo en el rango de fechas.
   */
  const loadHistory = useCallback(async () => {
    if (!groupId || !startDate || !endDate) return;

    setLoading(true);
    setError(null);

    try {
      const history = await getAttendanceHistory(groupId, {
        startDate,
        endDate
      });
      setRecords(history);

      // Calcular porcentajes por estudiante
      const percentMap = {};
      for (const student of students) {
        percentMap[student.id] = await calculateAttendancePercentage(student.id);
      }
      setPercentages(percentMap);
    } catch (err) {
      setError('Error al cargar el historial de asistencia');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [groupId, startDate, endDate, students]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  /**
   * Obtiene las fechas únicas del historial (columnas de la tabla).
   */
  const dates = useMemo(() => {
    const uniqueDates = [...new Set(records.map(r => r.fecha))];
    return uniqueDates.sort((a, b) => a.localeCompare(b));
  }, [records]);

  /**
   * Crea un mapa de búsqueda rápida: { estudianteId: { fecha: estado } }
   */
  const attendanceMap = useMemo(() => {
    const map = {};
    for (const record of records) {
      if (!map[record.estudianteId]) {
        map[record.estudianteId] = {};
      }
      map[record.estudianteId][record.fecha] = record.estado;
    }
    return map;
  }, [records]);

  /**
   * Formatea una fecha YYYY-MM-DD a formato corto (DD/MM).
   */
  const formatDate = (dateStr) => {
    const [, month, day] = dateStr.split('-');
    return `${day}/${month}`;
  };

  /**
   * Obtiene la clase CSS según el estado de asistencia.
   */
  const getStatusClass = (estado) => {
    switch (estado) {
      case ATTENDANCE_STATUS.PRESENTE:
        return styles.presente;
      case ATTENDANCE_STATUS.AUSENTE:
        return styles.ausente;
      case ATTENDANCE_STATUS.RETARDO:
        return styles.retardo;
      default:
        return styles.sinRegistro;
    }
  };

  /**
   * Obtiene la etiqueta corta del estado.
   */
  const getStatusLabel = (estado) => {
    switch (estado) {
      case ATTENDANCE_STATUS.PRESENTE:
        return 'P';
      case ATTENDANCE_STATUS.AUSENTE:
        return 'A';
      case ATTENDANCE_STATUS.RETARDO:
        return 'R';
      default:
        return '—';
    }
  };

  /**
   * Obtiene la etiqueta accesible del estado.
   */
  const getStatusAriaLabel = (estado, studentName, date) => {
    const statusText = estado === ATTENDANCE_STATUS.PRESENTE ? 'Presente'
      : estado === ATTENDANCE_STATUS.AUSENTE ? 'Ausente'
      : estado === ATTENDANCE_STATUS.RETARDO ? 'Retardo'
      : 'Sin registro';
    return `${studentName}, ${date}: ${statusText}`;
  };

  /**
   * Obtiene la clase CSS para el porcentaje de asistencia.
   */
  const getPercentageClass = (percentage) => {
    if (percentage >= 80) return styles.percentageHigh;
    if (percentage >= 60) return styles.percentageMedium;
    return styles.percentageLow;
  };

  /**
   * Obtiene el label de impacto según el porcentaje.
   */
  const getImpactInfo = (percentage) => {
    if (percentage >= 90) return { label: 'OK', className: styles.impactOk };
    if (percentage >= 80) return { label: '⚠ Riesgo', className: styles.impactRiesgo };
    return { label: '● Crítico', className: styles.impactCritico };
  };

  const handleFilter = (e) => {
    e.preventDefault();
    loadHistory();
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <p className={styles.loadingText}>Cargando historial de asistencia...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Filtro por rango de fechas */}
      <form className={styles.filterSection} onSubmit={handleFilter}>
        <div className={styles.filterHeader}>
          <FunnelSimple size={20} weight="bold" aria-hidden="true" />
          <span className={styles.filterTitle}>Filtrar por fechas</span>
        </div>
        <div className={styles.filterInputs}>
          <div className={styles.inputGroup}>
            <label htmlFor="attendance-start-date" className={styles.inputLabel}>
              Desde
            </label>
            <div className={styles.inputWrapper}>
              <CalendarBlank size={16} weight="regular" className={styles.inputIcon} aria-hidden="true" />
              <input
                id="attendance-start-date"
                type="date"
                className={styles.dateInput}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                max={endDate}
                aria-label="Fecha de inicio"
              />
            </div>
          </div>
          <div className={styles.inputGroup}>
            <label htmlFor="attendance-end-date" className={styles.inputLabel}>
              Hasta
            </label>
            <div className={styles.inputWrapper}>
              <CalendarBlank size={16} weight="regular" className={styles.inputIcon} aria-hidden="true" />
              <input
                id="attendance-end-date"
                type="date"
                className={styles.dateInput}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate}
                aria-label="Fecha de fin"
              />
            </div>
          </div>
          <button type="submit" className={styles.filterButton}>
            Aplicar filtro
          </button>
        </div>
      </form>

      {/* Error */}
      {error && (
        <p className={styles.errorMessage} role="alert">{error}</p>
      )}

      {/* Estado vacío */}
      {!error && dates.length === 0 && (
        <div className={styles.emptyState}>
          <CalendarBlank size={48} weight="light" className={styles.emptyIcon} aria-hidden="true" />
          <p className={styles.emptyText}>
            No hay registros de asistencia en el rango de fechas seleccionado.
          </p>
        </div>
      )}

      {/* Tabla de historial */}
      {dates.length > 0 && (
        <div className={styles.tableWrapper} role="region" aria-label="Historial de asistencia" tabIndex={0}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.thStudent}>Estudiante</th>
                {dates.map(date => (
                  <th key={date} className={styles.thDate}>
                    {formatDate(date)}
                  </th>
                ))}
                <th className={styles.thPercentage}>% Asistencia</th>
                <th className={styles.thPercentage}>Impacto</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => {
                const studentRecords = attendanceMap[student.id] || {};
                const percentage = percentages[student.id] ?? 0;

                return (
                  <tr key={student.id} className={styles.tr}>
                    <td className={styles.tdStudent}>
                      <span className={styles.studentNumber}>{student.numeroDeLista}.</span>
                      <span className={styles.studentName}>{student.nombreCompleto}</span>
                    </td>
                    {dates.map(date => {
                      const estado = studentRecords[date];
                      return (
                        <td
                          key={date}
                          className={`${styles.tdStatus} ${getStatusClass(estado)}`}
                          aria-label={getStatusAriaLabel(estado, student.nombreCompleto, formatDate(date))}
                        >
                          <span className={styles.statusBadge}>
                            {getStatusLabel(estado)}
                          </span>
                        </td>
                      );
                    })}
                    <td className={`${styles.tdPercentage} ${getPercentageClass(percentage)}`}>
                      <span className={styles.percentageValue}>{percentage}%</span>
                    </td>
                    <td className={`${styles.tdImpact} ${getImpactInfo(percentage).className}`}>
                      <span>{getImpactInfo(percentage).label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Leyenda */}
      {dates.length > 0 && (
        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.presente}`} aria-hidden="true"></span>
            Presente
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.ausente}`} aria-hidden="true"></span>
            Ausente
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendDot} ${styles.retardo}`} aria-hidden="true"></span>
            Retardo
          </span>
        </div>
      )}
    </div>
  );
}

AttendanceHistory.propTypes = {
  groupId: PropTypes.string.isRequired
};
