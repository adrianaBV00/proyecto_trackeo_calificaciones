import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  FilePdf,
  Student,
  Users,
  WarningCircle,
  WhatsappLogo,
  Copy,
  Check,
} from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { db } from '../data/db.js';
import {
  generarDatosReporte,
  generarPDF,
  generarTextoWhatsApp,
  generarReportesLote,
} from '../services/reportePadreService.js';
import { ReportePreview, ReporteBatchList } from '../components/reportes';
import styles from './ReportePadreScreen.module.css';

/**
 * Pantalla de Reportes para Padres de Familia.
 * Permite generar reportes individuales y en lote, exportar PDF y compartir por WhatsApp.
 * Ruta: /reportes-padres
 */
export default function ReportePadreScreen() {
  const { group, students } = useGroupContext();

  // Vista actual: 'individual' | 'lote'
  const [vista, setVista] = useState('individual');

  // Individual report state
  const [estudianteSeleccionado, setEstudianteSeleccionado] = useState('');
  const [periodoSeleccionado, setPeriodoSeleccionado] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [datosReporte, setDatosReporte] = useState(null);
  const [loadingReporte, setLoadingReporte] = useState(false);
  const [exportandoPDF, setExportandoPDF] = useState(false);

  // Batch report state
  const [loadingLote, setLoadingLote] = useState(false);
  const [progresoLote, setProgresoLote] = useState(0);

  // Feedback
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [copiado, setCopiado] = useState(false);

  // Obtener periodos (ciclos escolares) del grupo activo
  const periodos = useLiveQuery(
    () =>
      group
        ? db.cicloEscolar.where('grupoId').equals(group.id).toArray()
        : [],
    [group?.id],
    []
  );

  // --- Generar vista previa del reporte individual ---
  const handleGenerarPreview = useCallback(async () => {
    if (!estudianteSeleccionado || !periodoSeleccionado) {
      setError('Selecciona un estudiante y un periodo para generar el reporte.');
      return;
    }

    setError(null);
    setLoadingReporte(true);
    setDatosReporte(null);

    try {
      const datos = await generarDatosReporte(
        estudianteSeleccionado,
        periodoSeleccionado,
        observaciones || undefined
      );
      setDatosReporte(datos);
    } catch (err) {
      setError(err.message || 'Error al generar el reporte. Intente nuevamente.');
    } finally {
      setLoadingReporte(false);
    }
  }, [estudianteSeleccionado, periodoSeleccionado, observaciones]);

  // --- Exportar PDF individual ---
  const handleExportarPDF = useCallback(async () => {
    if (!datosReporte) return;

    setError(null);
    setExportandoPDF(true);

    try {
      // Actualizar observaciones en datosReporte
      const datosConObs = { ...datosReporte, observaciones: observaciones || null };
      const pdfBlob = await generarPDF(datosConObs);

      // Descargar el PDF
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Reporte_${datosReporte.estudiante.nombreCompleto.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setSuccess('PDF descargado exitosamente.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al generar el PDF. Intente nuevamente.');
    } finally {
      setExportandoPDF(false);
    }
  }, [datosReporte, observaciones]);

  // --- Copiar texto al portapapeles ---
  const handleCopiarTexto = useCallback(async () => {
    if (!datosReporte) return;

    setError(null);

    try {
      const datosConObs = { ...datosReporte, observaciones: observaciones || null };
      const texto = generarTextoWhatsApp(datosConObs);
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch (err) {
      setError(err.message || 'Error al copiar el texto.');
    }
  }, [datosReporte, observaciones]);

  // --- Abrir WhatsApp con deep link ---
  const handleAbrirWhatsApp = useCallback(() => {
    if (!datosReporte) return;

    setError(null);

    try {
      const datosConObs = { ...datosReporte, observaciones: observaciones || null };
      const texto = generarTextoWhatsApp(datosConObs);
      const url = `https://wa.me/?text=${encodeURIComponent(texto)}`;
      window.open(url, '_blank');
    } catch (err) {
      setError(err.message || 'Error al abrir WhatsApp.');
    }
  }, [datosReporte, observaciones]);

  // --- Generar reportes en lote ---
  const handleGenerarLote = useCallback(async () => {
    if (!group || !periodoSeleccionado) {
      setError('Selecciona un periodo para generar los reportes en lote.');
      return;
    }

    setError(null);
    setLoadingLote(true);
    setProgresoLote(10);

    try {
      setProgresoLote(30);
      const pdfBlob = await generarReportesLote(group.id, periodoSeleccionado);
      setProgresoLote(90);

      // Descargar el PDF consolidado
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Reportes_${group.nombre.replace(/\s+/g, '_')}_Consolidado.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setProgresoLote(100);
      setSuccess('Reportes en lote generados y descargados exitosamente.');
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.message || 'Error al generar los reportes en lote. Intente nuevamente.');
    } finally {
      setLoadingLote(false);
      setProgresoLote(0);
    }
  }, [group, periodoSeleccionado]);

  // --- Manejar cambio de observaciones desde el preview ---
  const handleObservacionesChange = useCallback((valor) => {
    setObservaciones(valor);
  }, []);

  // --- RENDER: Sin grupo activo ---
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <Users size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            Selecciona un grupo para generar reportes para padres de familia.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>Reportes para Padres</h1>
          <p className={styles.subtitle}>{group.nombre}</p>
        </div>
        <div className={styles.tabsContainer}>
          <button
            type="button"
            className={`${styles.tab} ${vista === 'individual' ? styles.tabActive : ''}`}
            onClick={() => setVista('individual')}
          >
            <Student size={18} weight="regular" />
            Individual
          </button>
          <button
            type="button"
            className={`${styles.tab} ${vista === 'lote' ? styles.tabActive : ''}`}
            onClick={() => setVista('lote')}
          >
            <Users size={18} weight="regular" />
            En Lote
          </button>
        </div>
      </header>

      {/* Error */}
      {error && (
        <div className={styles.errorBanner} role="alert">
          <WarningCircle size={18} weight="regular" />
          <span>{error}</span>
          <button
            type="button"
            className={styles.errorDismiss}
            onClick={() => setError(null)}
            aria-label="Cerrar error"
          >
            ×
          </button>
        </div>
      )}

      {/* Success */}
      {success && (
        <div className={styles.successBanner} role="status">
          {success}
        </div>
      )}

      {/* Selección de periodo (compartida entre ambas vistas) */}
      <div className={styles.selectorsRow}>
        <div className={styles.selectorGroup}>
          <label htmlFor="periodo-select" className={styles.selectLabel}>
            Periodo
          </label>
          <select
            id="periodo-select"
            className={styles.select}
            value={periodoSeleccionado}
            onChange={(e) => {
              setPeriodoSeleccionado(e.target.value);
              setDatosReporte(null);
            }}
          >
            <option value="">Seleccionar periodo...</option>
            {periodos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fechaInicio} — {p.fechaFin}
              </option>
            ))}
          </select>
        </div>

        {/* Selección de estudiante solo en vista individual */}
        {vista === 'individual' && (
          <div className={styles.selectorGroup}>
            <label htmlFor="estudiante-select" className={styles.selectLabel}>
              Estudiante
            </label>
            <select
              id="estudiante-select"
              className={styles.select}
              value={estudianteSeleccionado}
              onChange={(e) => {
                setEstudianteSeleccionado(e.target.value);
                setDatosReporte(null);
              }}
            >
              <option value="">Seleccionar estudiante...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.numeroDeLista ? `${s.numeroDeLista}. ` : ''}
                  {s.nombreCompleto}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* VISTA INDIVIDUAL */}
      {vista === 'individual' && (
        <div className={styles.individualContent}>
          {/* Observaciones personalizadas */}
          <div className={styles.observacionesSection}>
            <label htmlFor="observaciones-input" className={styles.selectLabel}>
              Observaciones personalizadas (opcional)
            </label>
            <textarea
              id="observaciones-input"
              className={styles.observacionesInput}
              value={observaciones}
              onChange={(e) => {
                if (e.target.value.length <= 500) {
                  setObservaciones(e.target.value);
                }
              }}
              placeholder="Escribe observaciones personalizadas para el padre de familia..."
              maxLength={500}
              rows={3}
            />
            <span className={styles.charCount}>
              {observaciones.length}/500
            </span>
          </div>

          {/* Botón generar vista previa */}
          <button
            type="button"
            className={styles.generateBtn}
            onClick={handleGenerarPreview}
            disabled={loadingReporte || !estudianteSeleccionado || !periodoSeleccionado}
          >
            {loadingReporte ? 'Generando...' : 'Generar Vista Previa'}
          </button>

          {/* Vista previa del reporte */}
          {datosReporte && (
            <div className={styles.previewSection}>
              <ReportePreview
                datosReporte={datosReporte}
                onObservacionesChange={handleObservacionesChange}
              />

              {/* Botones de exportación */}
              <div className={styles.exportActions}>
                <button
                  type="button"
                  className={styles.exportBtn}
                  onClick={handleExportarPDF}
                  disabled={exportandoPDF}
                >
                  <FilePdf size={20} weight="regular" />
                  {exportandoPDF ? 'Generando PDF...' : 'Exportar PDF'}
                </button>
                <button
                  type="button"
                  className={styles.copyBtn}
                  onClick={handleCopiarTexto}
                  aria-label="Copiar mensaje"
                >
                  {copiado ? <Check size={20} weight="bold" /> : <Copy size={20} weight="regular" />}
                  {copiado ? 'Copiado' : 'Copiar'}
                </button>
                <button
                  type="button"
                  className={styles.shareBtn}
                  onClick={handleAbrirWhatsApp}
                >
                  <WhatsappLogo size={20} weight="regular" />
                  WhatsApp
                </button>
              </div>
            </div>
          )}

          {/* Estado: estudiante sin datos */}
          {datosReporte &&
            datosReporte.calificaciones.length === 0 &&
            !datosReporte.asistencia &&
            !datosReporte.conducta && (
              <div className={styles.noDataBanner}>
                <WarningCircle size={20} weight="regular" />
                <span>
                  Este estudiante no tiene datos registrados para el periodo seleccionado.
                  El reporte incluirá secciones indicando que no hay datos disponibles.
                </span>
              </div>
          )}
        </div>
      )}

      {/* VISTA EN LOTE */}
      {vista === 'lote' && (
        <div className={styles.loteContent}>
          {!periodoSeleccionado ? (
            <div className={styles.emptyState}>
              <FilePdf size={40} weight="regular" className={styles.emptyIcon} />
              <p className={styles.emptyText}>
                Selecciona un periodo para generar reportes en lote.
              </p>
            </div>
          ) : (
            <ReporteBatchList
              estudiantes={students}
              onGenerar={handleGenerarLote}
              loading={loadingLote}
              progreso={progresoLote}
            />
          )}
        </div>
      )}
    </div>
  );
}
