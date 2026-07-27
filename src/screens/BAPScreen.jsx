import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  UserFocus,
  Tag,
  Plus,
  Trash,
  FileText,
  ArrowLeft,
  Warning
} from '@phosphor-icons/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db.js';
import { useAppContext } from '../context/AppContext.jsx';
import { useGroupContext } from '../context/GroupContext.jsx';
import {
  asignarEtiquetaBAP,
  agregarObservacionBAP,
  retirarEtiquetaBAP,
  generarReporteBAP,
  obtenerBAPEstudiante
} from '../services/bapService.js';
import { BAPForm, BAPSeguimiento } from '../components/bap';
import styles from './BAPScreen.module.css';

/**
 * Pantalla de seguimiento BAP (Barreras para el Aprendizaje y la Participación)
 * para un estudiante específico.
 * Ruta: /bap/:estudianteId
 *
 * Funcionalidades:
 * - Vista de seguimiento por estudiante
 * - Asignar/retirar etiquetas con confirmación
 * - Agregar observaciones, ver historial
 * - Generar reporte BAP del grupo
 */
export default function BAPScreen() {
  const { estudianteId } = useParams();
  const navigate = useNavigate();
  const { activeGroupId } = useAppContext();
  const { group } = useGroupContext();

  const [bapData, setBapData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmRetiro, setConfirmRetiro] = useState(null);
  const [generandoReporte, setGenerandoReporte] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);

  // Obtener datos del estudiante
  const estudiante = useLiveQuery(
    () => estudianteId ? db.estudiantes.get(estudianteId) : null,
    [estudianteId],
    null
  );

  // Obtener periodo activo del grupo
  const periodo = useLiveQuery(
    () => activeGroupId
      ? db.cicloEscolar.where('grupoId').equals(activeGroupId).first()
      : null,
    [activeGroupId],
    null
  );

  /**
   * Carga los datos BAP del estudiante.
   */
  const cargarDatosBAP = useCallback(async () => {
    if (!estudianteId) return;
    setLoading(true);
    setError(null);
    try {
      const datos = await obtenerBAPEstudiante(estudianteId);
      setBapData(datos);
    } catch (err) {
      setError(err.message || 'Error al cargar datos BAP');
    } finally {
      setLoading(false);
    }
  }, [estudianteId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarDatosBAP();
  }, [cargarDatosBAP]);

  // Auto-ocultar mensajes de éxito después de 4 segundos
  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(null), 4000);
    return () => clearTimeout(timer);
  }, [successMsg]);

  /**
   * Asigna una nueva etiqueta BAP al estudiante.
   */
  const handleAsignar = useCallback(async (etiqueta) => {
    setError(null);
    try {
      await asignarEtiquetaBAP(estudianteId, etiqueta);
      setShowForm(false);
      setSuccessMsg('Etiqueta BAP asignada correctamente');
      await cargarDatosBAP();
    } catch (err) {
      setError(err.message || 'No se pudo asignar la etiqueta BAP');
    }
  }, [estudianteId, cargarDatosBAP]);

  /**
   * Agrega una observación a un registro BAP.
   */
  const handleAgregarObservacion = useCallback(async (bapId, observacion) => {
    setError(null);
    await agregarObservacionBAP(bapId, observacion);
    setSuccessMsg('Observación agregada correctamente');
    await cargarDatosBAP();
  }, [cargarDatosBAP]);

  /**
   * Inicia el flujo de retiro (muestra confirmación).
   */
  const handleIniciarRetiro = useCallback((registro) => {
    setConfirmRetiro(registro);
  }, []);

  /**
   * Confirma el retiro de una etiqueta BAP.
   */
  const handleConfirmarRetiro = useCallback(async () => {
    if (!confirmRetiro) return;
    setError(null);
    try {
      await retirarEtiquetaBAP(confirmRetiro.id);
      setConfirmRetiro(null);
      setSuccessMsg('Etiqueta BAP retirada. El historial se conserva como registro cerrado.');
      await cargarDatosBAP();
    } catch (err) {
      setError(err.message || 'No se pudo retirar la etiqueta BAP');
      setConfirmRetiro(null);
    }
  }, [confirmRetiro, cargarDatosBAP]);

  /**
   * Genera el reporte BAP del grupo en PDF.
   */
  const handleGenerarReporte = useCallback(async () => {
    if (!activeGroupId || !periodo) {
      setError('Se requiere un grupo activo con periodo configurado para generar el reporte');
      return;
    }
    setGenerandoReporte(true);
    setError(null);
    try {
      const pdfBlob = await generarReporteBAP(activeGroupId, periodo.id);
      // Descargar el PDF
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `reporte-bap-${group?.nombre || 'grupo'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setSuccessMsg('Reporte BAP generado y descargado correctamente');
    } catch (err) {
      setError(err.message || 'Error al generar el reporte BAP');
    } finally {
      setGenerandoReporte(false);
    }
  }, [activeGroupId, periodo, group]);

  // --- Estado de carga ---
  if (loading) {
    return (
      <div className={styles.screen}>
        <div className={styles.loading}>
          <UserFocus size={48} weight="light" />
          <p>Cargando datos BAP...</p>
        </div>
      </div>
    );
  }

  // --- Estudiante no encontrado ---
  if (!estudiante) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <Warning size={48} weight="light" />
          <h2 className={styles.emptyTitle}>Estudiante no encontrado</h2>
          <p className={styles.emptyText}>
            No se encontró un estudiante con este identificador.
          </p>
          <button className={styles.btnBack} onClick={() => navigate(-1)}>
            <ArrowLeft size={20} weight="regular" />
            Regresar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <button
            className={styles.btnBack}
            onClick={() => navigate(-1)}
            aria-label="Regresar"
          >
            <ArrowLeft size={20} weight="regular" />
            <span className={styles.btnBackLabel}>Regresar</span>
          </button>
          <button
            className={styles.btnReporte}
            onClick={handleGenerarReporte}
            disabled={generandoReporte || !periodo}
            aria-label="Generar reporte BAP del grupo"
          >
            {generandoReporte ? (
              <>Generando...</>
            ) : (
              <>
                <FileText size={20} weight="regular" />
                <span className={styles.btnReporteLabel}>Reporte BAP</span>
              </>
            )}
          </button>
        </div>

        <div className={styles.studentInfo}>
          <UserFocus size={32} weight="regular" className={styles.studentIcon} />
          <div className={styles.studentDetails}>
            <h1 className={styles.studentName}>{estudiante.nombreCompleto}</h1>
            <p className={styles.studentMeta}>
              {group ? `${group.nombre} - ${group.grado}` : 'Sin grupo activo'}
              {estudiante.numeroDeLista && ` • #${estudiante.numeroDeLista}`}
            </p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <div className={styles.bapSummary}>
            <Tag size={18} weight="regular" />
            <span>
              {bapData?.totalActivas || 0} etiqueta{bapData?.totalActivas !== 1 ? 's' : ''} BAP activa{bapData?.totalActivas !== 1 ? 's' : ''}
            </span>
          </div>
          <button
            className={styles.btnAsignar}
            onClick={() => setShowForm(true)}
            disabled={showForm || (bapData?.totalActivas || 0) >= 3}
            aria-label="Asignar nueva etiqueta BAP"
          >
            <Plus size={18} weight="bold" />
            Asignar etiqueta
          </button>
        </div>
      </header>

      {/* Mensajes */}
      {error && (
        <div className={styles.errorBanner} role="alert">
          <p>{error}</p>
          <button
            className={styles.errorDismiss}
            onClick={() => setError(null)}
            aria-label="Cerrar error"
          >
            ×
          </button>
        </div>
      )}

      {successMsg && (
        <div className={styles.successBanner} role="status">
          <p>{successMsg}</p>
        </div>
      )}

      {/* Formulario de asignación */}
      {showForm && (
        <section className={styles.formSection} aria-label="Asignar etiqueta BAP">
          <BAPForm
            onAsignar={handleAsignar}
            onCancelar={() => setShowForm(false)}
            etiquetasActivas={bapData?.totalActivas || 0}
          />
        </section>
      )}

      {/* Registros BAP activos */}
      {bapData && bapData.activos.length > 0 && (
        <section className={styles.registrosSection} aria-label="Etiquetas BAP activas">
          <h2 className={styles.sectionTitle}>Etiquetas activas</h2>
          {bapData.activos.map((registro) => (
            <div key={registro.id} className={styles.registroCard}>
              <BAPSeguimiento
                registro={registro}
                onAgregarObservacion={handleAgregarObservacion}
              />
              <div className={styles.registroActions}>
                <button
                  className={styles.btnRetirar}
                  onClick={() => handleIniciarRetiro(registro)}
                  aria-label={`Retirar etiqueta BAP: ${registro.tipoBarrera}`}
                >
                  <Trash size={18} weight="regular" />
                  Retirar etiqueta
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Sin registros activos */}
      {bapData && bapData.activos.length === 0 && !showForm && (
        <div className={styles.emptyState}>
          <Tag size={48} weight="light" />
          <h2 className={styles.emptyTitle}>Sin etiquetas BAP activas</h2>
          <p className={styles.emptyText}>
            Este estudiante no tiene etiquetas de Barreras para el Aprendizaje y la Participación asignadas.
          </p>
          <button
            className={styles.btnAsignarLarge}
            onClick={() => setShowForm(true)}
          >
            <Plus size={20} weight="bold" />
            Asignar primera etiqueta
          </button>
        </div>
      )}

      {/* Registros cerrados (historial) */}
      {bapData && bapData.cerrados.length > 0 && (
        <section className={styles.historialSection} aria-label="Historial de etiquetas BAP cerradas">
          <h2 className={styles.sectionTitle}>Historial cerrado</h2>
          <p className={styles.sectionSubtitle}>
            Registros BAP retirados. El historial se conserva para consulta.
          </p>
          {bapData.cerrados.map((registro) => (
            <div key={registro.id} className={`${styles.registroCard} ${styles.registroCerrado}`}>
              <BAPSeguimiento
                registro={registro}
                onAgregarObservacion={handleAgregarObservacion}
              />
            </div>
          ))}
        </section>
      )}

      {/* Diálogo de confirmación de retiro */}
      {confirmRetiro && (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="confirm-retiro-title">
          <div className={styles.confirmDialog}>
            <div className={styles.confirmIcon}>
              <Warning size={40} weight="regular" />
            </div>
            <h3 id="confirm-retiro-title" className={styles.confirmTitle}>
              ¿Retirar etiqueta BAP?
            </h3>
            <p className={styles.confirmText}>
              El registro se cerrará con la fecha actual. El historial de seguimiento y
              observaciones se conservará como registro cerrado para consulta futura.
            </p>
            <div className={styles.confirmActions}>
              <button
                className={styles.btnCancelar}
                onClick={() => setConfirmRetiro(null)}
              >
                Cancelar
              </button>
              <button
                className={styles.btnConfirmarRetiro}
                onClick={handleConfirmarRetiro}
              >
                Confirmar retiro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
