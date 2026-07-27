import PropTypes from 'prop-types';
import { FilePdf, SpinnerGap } from '@phosphor-icons/react';

/**
 * Botón que invoca la exportación a PDF con indicador de carga.
 * Validates: Requirements 7.1, 7.5
 *
 * @param {Object} props
 * @param {Function} props.onClick - Callback al hacer clic (invoca exportPDF)
 * @param {boolean} props.exporting - Indica si la exportación está en curso
 * @param {boolean} props.disabled - Deshabilitado cuando no hay reporteData (Req 7.5)
 */
export default function ExportPDFButton({ onClick, exporting, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || exporting}
      aria-label="Exportar reporte a PDF"
      aria-busy={exporting}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '12px 20px',
        fontFamily: 'Poppins, sans-serif',
        fontSize: '15px',
        fontWeight: 600,
        color: disabled || exporting ? '#5A6A7E' : '#FFFFFF',
        backgroundColor: disabled || exporting ? '#E2E8F0' : '#1B3A5C',
        border: 'none',
        borderRadius: '12px',
        cursor: disabled || exporting ? 'not-allowed' : 'pointer',
        minHeight: '44px',
        minWidth: '44px',
        boxShadow: disabled || exporting ? 'none' : '0 2px 8px rgba(0,0,0,0.06)',
        transition: 'background-color 0.2s ease, box-shadow 0.2s ease',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {exporting ? (
        <SpinnerGap size={20} weight="bold" className="spin-animation" />
      ) : (
        <FilePdf size={20} weight="regular" />
      )}
      {exporting ? 'Generando PDF...' : 'Exportar PDF'}
    </button>
  );
}

ExportPDFButton.propTypes = {
  onClick: PropTypes.func.isRequired,
  exporting: PropTypes.bool,
  disabled: PropTypes.bool,
};

ExportPDFButton.defaultProps = {
  exporting: false,
  disabled: false,
};
