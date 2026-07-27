import { db } from '../data/db.js';
import { validateImageFile } from './validationService.js';

// Re-export validateImageFile para uso directo desde este módulo
export { validateImageFile };

/**
 * Tamaño umbral para iniciar compresión (5 MB).
 */
const COMPRESSION_THRESHOLD = 5 * 1024 * 1024;

/**
 * Tamaño objetivo máximo después de compresión (2 MB).
 */
const TARGET_SIZE = 2 * 1024 * 1024;

/**
 * Comprime una imagen si excede 5MB, target ≤ 2MB.
 * Usa reducción iterativa de calidad JPEG y escalado de dimensiones.
 * @param {File} file - Archivo imagen (JPEG, PNG, HEIC)
 * @returns {Promise<Blob>} Imagen comprimida o original si ya es ≤ 5MB
 */
export async function compressImage(file) {
  // Si el archivo ya es menor o igual a 5MB, retornar sin comprimir
  if (file.size <= COMPRESSION_THRESHOLD) {
    return file;
  }

  // Crear ImageBitmap a partir del archivo
  const imageBitmap = await createImageBitmap(file);
  let width = imageBitmap.width;
  let height = imageBitmap.height;

  // Crear canvas para la compresión
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imageBitmap, 0, 0, width, height);

  // Fase 1: Reducción iterativa de calidad
  let quality = 0.8;
  let blob = await canvasToBlob(canvas, quality);

  while (blob.size > TARGET_SIZE && quality > 0.1) {
    quality = Math.round((quality - 0.1) * 10) / 10; // Evitar errores de punto flotante
    blob = await canvasToBlob(canvas, quality);
  }

  // Fase 2: Si aún excede 2MB, escalar dimensiones
  if (blob.size > TARGET_SIZE) {
    const scale = Math.sqrt(TARGET_SIZE / blob.size);
    width = Math.floor(width * scale);
    height = Math.floor(height * scale);

    canvas.width = width;
    canvas.height = height;
    const ctxScaled = canvas.getContext('2d');
    ctxScaled.drawImage(imageBitmap, 0, 0, width, height);

    blob = await canvasToBlob(canvas, quality);
  }

  imageBitmap.close();
  return blob;
}

/**
 * Convierte un canvas a Blob JPEG con la calidad especificada.
 * @param {HTMLCanvasElement} canvas
 * @param {number} quality - Calidad JPEG (0-1)
 * @returns {Promise<Blob>}
 */
function canvasToBlob(canvas, quality) {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Almacena evidencia asociada a una calificación en IndexedDB.
 * @param {string} calificacionId - ID de la calificación asociada
 * @param {Blob} imageBlob - Imagen (comprimida o no)
 * @returns {Promise<string>} ID de la evidencia generada
 */
export async function saveEvidencia(calificacionId, imageBlob) {
  const id = await db.evidencias.add({
    calificacionId,
    blob: imageBlob,
    createdAt: new Date().toISOString()
  });

  return String(id);
}

/**
 * Obtiene la evidencia asociada a una calificación.
 * @param {string} calificacionId - ID de la calificación
 * @returns {Promise<Blob|null>} Blob de la imagen o null si no existe
 */
export async function getEvidencia(calificacionId) {
  const record = await db.evidencias
    .where('calificacionId')
    .equals(calificacionId)
    .first();

  return record ? record.blob : null;
}
