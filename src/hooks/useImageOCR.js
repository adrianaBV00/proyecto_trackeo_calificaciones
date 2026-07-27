import { useState, useCallback, useRef, useEffect } from 'react';
import { validateFile } from '../services/validationService.js';

/**
 * Hook personalizado para procesamiento OCR de imágenes y documentos.
 * Gestiona estados de procesamiento, progreso, resultados y errores.
 *
 * @param {{ students?: Array, mode?: 'grades' | 'students' }} options
 * @returns {{ isProcessing: boolean, progress: number, results: Array, error: string|null, processFile: Function, clearResults: Function }}
 */
export function useImageOCR({ students = [], mode = 'grades' } = {}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);

  // Ref para controlar cancelación en unmount
  const cancelledRef = useRef(false);
  const mountedRef = useRef(true);

  // Cleanup en unmount
  useEffect(() => {
    mountedRef.current = true;
    cancelledRef.current = false;

    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
    };
  }, []);

  /**
   * Determina el tipo de validación según el tipo MIME del archivo.
   * @param {File} file
   * @returns {'image' | 'pdf'}
   */
  const getFileValidationType = useCallback((file) => {
    const fileType = (file.type || '').toLowerCase();
    const fileName = (file.name || '').toLowerCase();

    if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
      return 'pdf';
    }
    return 'image';
  }, []);

  /**
   * Procesa un archivo (imagen o PDF) mediante OCR.
   * Valida el archivo, ejecuta OCR y extrae datos según el modo.
   * @param {File} file - Archivo a procesar
   */
  const processFile = useCallback(async (file) => {
    // Reset estado
    setError(null);
    setResults([]);
    setProgress(0);

    // Validar archivo
    const fileType = getFileValidationType(file);
    const validation = validateFile(file, fileType);

    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setIsProcessing(true);
    cancelledRef.current = false;

    try {
      // Importar ocrService dinámicamente para evitar errores si no existe aún
      const ocrService = await import('../services/ocrService.js');

      // Callback de progreso para actualización visual
      const onProgress = (progressValue) => {
        if (mountedRef.current && !cancelledRef.current) {
          setProgress(Math.min(Math.max(0, Math.round(progressValue)), 100));
        }
      };

      // Procesar imagen con OCR
      const ocrResult = await ocrService.processImage(file, onProgress);

      // Verificar si fue cancelado durante el procesamiento
      if (cancelledRef.current || !mountedRef.current) {
        return;
      }

      let extractedData;

      // Extraer datos según el modo
      if (mode === 'grades') {
        extractedData = ocrService.extractGradeTable(ocrResult);
      } else {
        extractedData = ocrService.extractStudentList(ocrResult);
      }

      // Si hay estudiantes registrados, hacer matching
      if (students.length > 0 && extractedData.length > 0) {
        extractedData = ocrService.matchStudents(extractedData, students);
      }

      if (!cancelledRef.current && mountedRef.current) {
        setResults(extractedData);
        setProgress(100);
      }
    } catch (err) {
      if (!cancelledRef.current && mountedRef.current) {
        // Mensajes de error en español
        const errorMessage = getSpanishErrorMessage(err);
        setError(errorMessage);
      }
    } finally {
      if (mountedRef.current) {
        setIsProcessing(false);
      }
    }
  }, [mode, students, getFileValidationType]);

  /**
   * Limpia los resultados y el estado de error.
   */
  const clearResults = useCallback(() => {
    setResults([]);
    setError(null);
    setProgress(0);
  }, []);

  return {
    isProcessing,
    progress,
    results,
    error,
    processFile,
    clearResults
  };
}

/**
 * Convierte errores a mensajes en español comprensibles para el usuario.
 * @param {Error} err
 * @returns {string}
 */
function getSpanishErrorMessage(err) {
  if (!err) {
    return 'Ocurrió un error inesperado durante el procesamiento';
  }

  const message = err.message || '';

  // Error de módulo no encontrado (ocrService no disponible)
  if (message.includes('Failed to fetch dynamically imported module') ||
      message.includes('Cannot find module') ||
      message.includes('Module not found')) {
    return 'El servicio de procesamiento de imágenes no está disponible';
  }

  // Timeout
  if (message.includes('timeout') || message.includes('Timeout')) {
    return 'El procesamiento tardó demasiado tiempo. Intente con una imagen más clara o de menor tamaño';
  }

  // Error de OCR / procesamiento
  if (message.includes('OCR') || message.includes('recognition')) {
    return 'No se pudo procesar la imagen. Verifique que la imagen sea legible y tenga buena iluminación';
  }

  // No se detectaron datos
  if (message.includes('no data') || message.includes('empty') || message.includes('No se detectaron')) {
    return 'No se pudieron extraer datos de la imagen. Intente mejorar la calidad de la imagen o recortar la zona relevante';
  }

  // Error genérico con mensaje del error original si es informativo
  if (message && message.length < 200) {
    return `Error al procesar el archivo: ${message}`;
  }

  return 'Ocurrió un error inesperado durante el procesamiento';
}

export default useImageOCR;
