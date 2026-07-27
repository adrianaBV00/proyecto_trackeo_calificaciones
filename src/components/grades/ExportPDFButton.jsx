import PropTypes from 'prop-types';
import { FilePdf } from '@phosphor-icons/react';
import { generateSpreadsheetPDF } from '../../services/spreadsheetPDFService.js';
import styles from './ExportPDFButton.module.css';

/**
 * Botón para exportar el spreadsheet actual como PDF.
 * Deshabilitado cuando no hay calificaciones capturadas en la vista actual.
 * Al presionar, genera el PDF y dispara la descarga del blob resultante.
 *
 * @param {{
 *   students: Array,
 *   evaluations: Array,
 *   gradesMap: Object,
 *   umbrales: Object,
 *   metadata: Object
 * }} props
 */
export default function ExportPDFButton({ students, evaluations, gradesMap, umbrales, metadata }) {
  const hasGrades = Object.keys(gradesMap).length > 0;

  function handleClick() {
    try {
      const blob = generateSpreadsheetPDF({ students, evaluations, gradesMap, umbrales, metadata });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `concentrado_${metadata.grupo || 'calificaciones'}_${metadata.fecha || 'sin-fecha'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      window.alert('No se pudo generar el PDF. Intenta de nuevo.');
    }
  }

  return (
    <button
      type="button"
      className={styles.button}
      onClick={handleClick}
      disabled={!hasGrades}
      aria-label="Exportar concentrado de calificaciones en PDF"
      title={!hasGrades ? 'No hay calificaciones capturadas para exportar' : 'Exportar PDF'}
    >
      <FilePdf
        size={20}
        weight="regular"
        className={styles.icon}
        aria-hidden="true"
      />
      <span className={styles.label}>Exportar PDF</span>
    </button>
  );
}

ExportPDFButton.propTypes = {
  students: PropTypes.array.isRequired,
  evaluations: PropTypes.array.isRequired,
  gradesMap: PropTypes.object.isRequired,
  umbrales: PropTypes.shape({
    verde: PropTypes.number.isRequired,
    amarillo: PropTypes.number.isRequired,
  }).isRequired,
  metadata: PropTypes.shape({
    grupo: PropTypes.string.isRequired,
    periodo: PropTypes.string,
    asignatura: PropTypes.string,
    fecha: PropTypes.string.isRequired,
  }).isRequired,
};
