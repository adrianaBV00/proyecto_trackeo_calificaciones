import { useState, useCallback } from 'react';
import {
  Upload,
  CheckCircle,
  WarningCircle,
  ArrowCounterClockwise,
  ArrowRight,
  ArrowLeft,
  Users,
  Spinner,
} from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import {
  procesarArchivo,
  validarRegistrosImportacion,
  importarEstudiantes,
} from '../services/importacionOficialService.js';
import { FileUploader, ImportPreview, ImportErrors } from '../components/importacion';
import styles from './ImportacionScreen.module.css';

/**
 * Pasos del flujo de importación.
 */
const PASO = {
  SUBIR: 'subir',
  PROCESANDO: 'procesando',
  PREVIEW: 'preview',
  ERRORES: 'errores',
  RESULTADO: 'resultado',
};

/**
 * Pantalla de Importación de listado oficial (SIIE/SIGE).
 * Flujo: subir archivo → procesando → preview → errores → confirmar → resultado.
 */
export default function ImportacionScreen() {
  const { group, students } = useGroupContext();

  const [paso, setPaso] = useState(PASO.SUBIR);
  const [registros, setRegistros] = useState([]);
  const [erroresProceso, setErroresProceso] = useState([]);
  const [validacion, setValidacion] = useState({ validos: [], errores: [], duplicados: [] });
  const [progreso, setProgreso] = useState(0);
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [duplicadosAccion, setDuplicadosAccion] = useState({});
  const [archivoActual, setArchivoActual] = useState(null);

  /**
   * Callback de progreso OCR.
   */
  const handleProgress = useCallback((porcentaje) => {
    setProgreso(porcentaje);
  }, []);

  /**
   * Maneja la selección de archivo y comienza el procesamiento.
   */
  const handleFileSelect = useCallback(async (archivo) => {
    setErrorGeneral(null);
    setArchivoActual(archivo);
    setPaso(PASO.PROCESANDO);
    setProgreso(0);

    try {
      const { registros: regs, errores: errs } = await procesarArchivo(archivo, handleProgress);

      if (regs.length === 0 && errs.length === 0) {
        setErrorGeneral('No se encontraron registros válidos en el archivo.');
        setPaso(PASO.SUBIR);
        return;
      }

      setRegistros(regs);
      setErroresProceso(errs);

      // Ejecutar validación
      const resultado = validarRegistrosImportacion(regs, students);
      setValidacion(resultado);
      setPaso(PASO.PREVIEW);
    } catch (error) {
      setErrorGeneral(error.message || 'Error al procesar el archivo.');
      setPaso(PASO.SUBIR);
    }
  }, [handleProgress, students]);

  /**
   * Maneja la edición de registros desde la vista previa.
   */
  const handleRegistrosChange = useCallback((nuevosRegistros) => {
    setRegistros(nuevosRegistros);
    // Re-validar con los registros editados
    const resultado = validarRegistrosImportacion(nuevosRegistros, students);
    setValidacion(resultado);
  }, [students]);

  /**
   * Avanza del preview a la pantalla de errores/confirmación.
   */
  const handleContinuar = useCallback(() => {
    setPaso(PASO.ERRORES);
  }, []);

  /**
   * Vuelve a la vista previa.
   */
  const handleVolverPreview = useCallback(() => {
    setPaso(PASO.PREVIEW);
  }, []);

  /**
   * Reinicia todo el flujo de importación.
   */
  const handleReiniciar = useCallback(() => {
    setPaso(PASO.SUBIR);
    setRegistros([]);
    setErroresProceso([]);
    setValidacion({ validos: [], errores: [], duplicados: [] });
    setProgreso(0);
    setErrorGeneral(null);
    setResultado(null);
    setDuplicadosAccion({});
    setArchivoActual(null);
  }, []);

  /**
   * Maneja la acción seleccionada para un duplicado: 'omitir' o 'actualizar'.
   */
  const handleDuplicadoAccion = useCallback((fila, accion) => {
    setDuplicadosAccion((prev) => ({
      ...prev,
      [fila]: accion,
    }));
  }, []);

  /**
   * Confirma e importa los registros válidos al grupo activo.
   */
  const handleConfirmarImportacion = useCallback(async () => {
    if (!group) return;

    setImportando(true);
    setErrorGeneral(null);

    try {
      // Registros a importar: válidos + duplicados marcados como actualizar
      const registrosAImportar = [...validacion.validos];

      // Manejar duplicados según la acción elegida
      for (const dup of validacion.duplicados) {
        const accion = duplicadosAccion[dup.fila] || 'omitir';
        if (accion === 'actualizar') {
          registrosAImportar.push({
            nombreCompleto: dup.registro.nombreCompleto,
            numeroDeLista: dup.registro.numeroDeLista,
            ...(dup.registro.curp ? { curp: dup.registro.curp } : {}),
          });
        }
      }

      if (registrosAImportar.length === 0) {
        setErrorGeneral('No hay registros válidos para importar.');
        setImportando(false);
        return;
      }

      const res = await importarEstudiantes(registrosAImportar, group.id);
      setResultado(res);
      setPaso(PASO.RESULTADO);
    } catch (error) {
      setErrorGeneral(error.message || 'Error al importar estudiantes.');
    } finally {
      setImportando(false);
    }
  }, [group, validacion, duplicadosAccion]);

  // --- Sin grupo seleccionado ---
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <Users size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            Selecciona un grupo para importar el listado oficial.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>Importar Listado Oficial</h1>
          <p className={styles.subtitle}>
            {group.nombre} — Importar estudiantes desde archivo CSV o PDF (SIIE/SIGE)
          </p>
        </div>
      </header>

      {/* Error general */}
      {errorGeneral && (
        <div className={styles.errorBanner} role="alert">
          <WarningCircle size={18} weight="bold" aria-hidden="true" />
          <span>{errorGeneral}</span>
          {paso === PASO.SUBIR && (
            <button
              type="button"
              className={styles.retryButton}
              onClick={handleReiniciar}
              aria-label="Reintentar"
            >
              <ArrowCounterClockwise size={16} weight="bold" />
              Reintentar
            </button>
          )}
        </div>
      )}

      {/* Step indicator */}
      <div className={styles.steps}>
        <StepIndicator paso={paso} />
      </div>

      {/* PASO: Subir archivo */}
      {paso === PASO.SUBIR && (
        <div className={styles.content}>
          <FileUploader onFileSelect={handleFileSelect} disabled={false} />
          <p className={styles.helpText}>
            Sube un archivo CSV exportado de SIIE/SIGE o un PDF escaneado del listado oficial.
            Se detectarán automáticamente los datos de cada estudiante.
          </p>
        </div>
      )}

      {/* PASO: Procesando */}
      {paso === PASO.PROCESANDO && (
        <div className={styles.content}>
          <div className={styles.processingContainer}>
            <Spinner size={40} weight="bold" className={styles.spinner} />
            <p className={styles.processingText}>
              {archivoActual?.name?.endsWith('.pdf')
                ? 'Procesando PDF con OCR...'
                : 'Procesando archivo CSV...'}
            </p>
            {archivoActual?.name?.endsWith('.pdf') && (
              <div className={styles.progressWrapper}>
                <div className={styles.progressBar}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${progreso}%` }}
                    role="progressbar"
                    aria-valuenow={progreso}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Progreso del procesamiento OCR"
                  />
                </div>
                <span className={styles.progressLabel}>{progreso}%</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PASO: Preview */}
      {paso === PASO.PREVIEW && (
        <div className={styles.content}>
          <ImportPreview
            registros={registros}
            onRegistrosChange={handleRegistrosChange}
          />

          {/* Errores del procesamiento (no de validación) */}
          {erroresProceso.length > 0 && (
            <div className={styles.processErrors}>
              <p className={styles.processErrorsLabel}>
                <WarningCircle size={16} weight="fill" />
                {erroresProceso.length} advertencia(s) durante el procesamiento:
              </p>
              <ul className={styles.processErrorsList}>
                {erroresProceso.map((err, i) => (
                  <li key={i}>{err.causa}</li>
                ))}
              </ul>
            </div>
          )}

          <div className={styles.previewSummary}>
            <span className={styles.summaryItem}>
              <CheckCircle size={16} weight="fill" className={styles.summaryIconOk} />
              {validacion.validos.length} válidos
            </span>
            {validacion.errores.length > 0 && (
              <span className={styles.summaryItem}>
                <WarningCircle size={16} weight="fill" className={styles.summaryIconError} />
                {validacion.errores.length} con errores
              </span>
            )}
            {validacion.duplicados.length > 0 && (
              <span className={styles.summaryItem}>
                <WarningCircle size={16} weight="fill" className={styles.summaryIconWarn} />
                {validacion.duplicados.length} duplicados
              </span>
            )}
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleReiniciar}
            >
              <ArrowLeft size={16} weight="bold" />
              Cancelar
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleContinuar}
              disabled={validacion.validos.length === 0 && validacion.duplicados.length === 0}
            >
              Continuar
              <ArrowRight size={16} weight="bold" />
            </button>
          </div>
        </div>
      )}

      {/* PASO: Errores y duplicados */}
      {paso === PASO.ERRORES && (
        <div className={styles.content}>
          <ImportErrors
            errores={validacion.errores}
            duplicados={validacion.duplicados}
          />

          {/* Manejo de duplicados */}
          {validacion.duplicados.length > 0 && (
            <div className={styles.duplicadosSection}>
              <h4 className={styles.duplicadosTitulo}>
                ¿Qué deseas hacer con los duplicados?
              </h4>
              <div className={styles.duplicadosList}>
                {validacion.duplicados.map((dup) => (
                  <div key={dup.fila} className={styles.duplicadoRow}>
                    <span className={styles.duplicadoNombre}>
                      {dup.registro?.nombreCompleto}
                    </span>
                    <div className={styles.duplicadoActions}>
                      <button
                        type="button"
                        className={`${styles.dupBtn} ${
                          duplicadosAccion[dup.fila] === 'omitir' || !duplicadosAccion[dup.fila]
                            ? styles.dupBtnActive
                            : ''
                        }`}
                        onClick={() => handleDuplicadoAccion(dup.fila, 'omitir')}
                      >
                        Omitir
                      </button>
                      <button
                        type="button"
                        className={`${styles.dupBtn} ${
                          duplicadosAccion[dup.fila] === 'actualizar'
                            ? styles.dupBtnActive
                            : ''
                        }`}
                        onClick={() => handleDuplicadoAccion(dup.fila, 'actualizar')}
                      >
                        Actualizar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Resumen antes de importar */}
          <div className={styles.confirmSummary}>
            <p className={styles.confirmText}>
              Se importarán <strong>{calcularTotalAImportar(validacion, duplicadosAccion)}</strong> estudiantes al grupo <strong>{group.nombre}</strong>.
            </p>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleVolverPreview}
            >
              <ArrowLeft size={16} weight="bold" />
              Volver
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleConfirmarImportacion}
              disabled={importando || calcularTotalAImportar(validacion, duplicadosAccion) === 0}
            >
              {importando ? (
                <>
                  <Spinner size={16} weight="bold" className={styles.spinner} />
                  Importando...
                </>
              ) : (
                <>
                  <Upload size={16} weight="bold" />
                  Confirmar importación
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* PASO: Resultado */}
      {paso === PASO.RESULTADO && resultado && (
        <div className={styles.content}>
          <div className={styles.resultContainer}>
            <CheckCircle size={56} weight="fill" className={styles.resultIcon} />
            <h2 className={styles.resultTitle}>Importación exitosa</h2>
            <p className={styles.resultText}>
              Se importaron <strong>{resultado.importados}</strong> estudiantes al grupo <strong>{group.nombre}</strong>.
            </p>
            {resultado.erroresImportacion?.length > 0 && (
              <div className={styles.resultWarnings}>
                <p>{resultado.erroresImportacion.length} registro(s) no se pudieron importar:</p>
                <ul>
                  {resultado.erroresImportacion.map((err, i) => (
                    <li key={i}>Fila {err.fila}: {err.causa}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleReiniciar}
            >
              <ArrowCounterClockwise size={16} weight="bold" />
              Nueva importación
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Calcula cuántos registros se importarán en total.
 */
function calcularTotalAImportar(validacion, duplicadosAccion) {
  let total = validacion.validos.length;
  for (const dup of validacion.duplicados) {
    const accion = duplicadosAccion[dup.fila] || 'omitir';
    if (accion === 'actualizar') {
      total += 1;
    }
  }
  return total;
}

/**
 * Indicador de pasos del flujo.
 */
function StepIndicator({ paso }) {
  const pasos = [
    { key: PASO.SUBIR, label: 'Subir' },
    { key: PASO.PROCESANDO, label: 'Procesar' },
    { key: PASO.PREVIEW, label: 'Revisar' },
    { key: PASO.ERRORES, label: 'Confirmar' },
    { key: PASO.RESULTADO, label: 'Resultado' },
  ];

  const pasoIndex = pasos.findIndex((p) => p.key === paso);

  return (
    <div className={styles.stepContainer}>
      {pasos.map((p, i) => (
        <div
          key={p.key}
          className={`${styles.step} ${i <= pasoIndex ? styles.stepActive : ''} ${
            i === pasoIndex ? styles.stepCurrent : ''
          }`}
        >
          <div className={styles.stepDot} />
          <span className={styles.stepLabel}>{p.label}</span>
        </div>
      ))}
    </div>
  );
}
