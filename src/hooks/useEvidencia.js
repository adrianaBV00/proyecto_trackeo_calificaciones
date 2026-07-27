import { useState, useCallback } from 'react';
import { validateImageFile, compressImage, saveEvidencia, getEvidencia } from '../services/evidenciaService.js';

/**
 * Umbral de tamaño para iniciar compresión (5 MB).
 */
const COMPRESSION_THRESHOLD = 5 * 1024 * 1024;

/**
 * Hook personalizado para gestión de evidencia fotográfica.
 * Maneja la subida, compresión y recuperación de imágenes asociadas a calificaciones.
 *
 * @returns {{ uploadImage: Function, getImage: Function, compressing: boolean, error: string|null }}
 */
export function useEvidencia() {
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Sube una imagen como evidencia asociada a una calificación.
   * Valida el archivo, comprime si excede 5MB y almacena en IndexedDB.
   * @param {string} calificacionId - ID de la calificación asociada
   * @param {File} file - Archivo de imagen a subir
   * @returns {Promise<string|null>} ID de la evidencia creada o null si falla
   */
  const uploadImage = useCallback(async (calificacionId, file) => {
    setError(null);

    // Validar archivo
    const validation = validateImageFile(file);
    if (!validation.valid) {
      setError(validation.error);
      return null;
    }

    setCompressing(true);

    try {
      // Comprimir si excede 5MB, de lo contrario usar el archivo directamente
      let blob;
      if (file.size > COMPRESSION_THRESHOLD) {
        blob = await compressImage(file);
      } else {
        blob = file;
      }

      // Almacenar la evidencia
      const evidenciaId = await saveEvidencia(calificacionId, blob);
      setCompressing(false);
      return evidenciaId;
    } catch (err) {
      setError('Error al guardar la evidencia. Intente nuevamente.');
      setCompressing(false);
      return null;
    }
  }, []);

  /**
   * Obtiene la imagen de evidencia asociada a una calificación.
   * @param {string} calificacionId - ID de la calificación
   * @returns {Promise<Blob|null>} Blob de la imagen o null si no existe
   */
  const getImage = useCallback(async (calificacionId) => {
    return await getEvidencia(calificacionId);
  }, []);

  return {
    uploadImage,
    getImage,
    compressing,
    error
  };
}

export default useEvidencia;
