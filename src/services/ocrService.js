import { createWorker } from 'tesseract.js';
import { LIMITS } from '../data/constants.js';
import { normalizeName, levenshteinDistance } from './voiceService.js';

/**
 * Servicio de OCR para procesamiento de imágenes de calificaciones.
 * Utiliza Tesseract.js con idioma español para extraer texto de imágenes.
 */

/**
 * Procesa una imagen usando Tesseract.js con idioma español.
 * Aplica un timeout máximo de 30 segundos.
 * @param {File|Blob|string} file - Imagen a procesar
 * @param {function} [onProgress] - Callback de progreso (recibe { status, progress })
 * @returns {Promise<string>} Texto extraído de la imagen
 * @throws {Error} Si el procesamiento excede el tiempo máximo
 */
export async function processImage(file, onProgress) {
  let worker = null;

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error('El procesamiento de OCR excedió el tiempo máximo de 30 segundos'));
    }, LIMITS.OCR_TIMEOUT_MS);
  });

  const ocrPromise = (async () => {
    const loggerFn = onProgress
      ? (m) => onProgress({ status: m.status, progress: m.progress })
      : undefined;

    worker = await createWorker('spa', 1, {
      logger: loggerFn,
    });

    const { data: { text } } = await worker.recognize(file);
    return text;
  })();

  try {
    const result = await Promise.race([ocrPromise, timeoutPromise]);
    return result;
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}

/**
 * Extrae pares nombre-calificación del texto OCR.
 * Busca patrones como "nombre ... número" en cada línea.
 * Marca como inválidos los valores fuera del rango 0-10.
 * @param {string} text - Texto extraído por OCR
 * @returns {Array<{nombre: string, valor: number, isValid: boolean}>}
 */
export function extractGradeTable(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const lines = text.split('\n').filter(line => line.trim());
  const results = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Buscar patrón: texto seguido de un número (posiblemente separado por puntos, espacios, guiones, etc.)
    // Soporta: "Juan Pérez 8", "María López ... 9.5", "Pedro García - 10"
    const match = trimmed.match(/^(.+?)\s*[.\-–—:|\s]{0,10}\s*(\d+(?:\.\d+)?)\s*$/);

    if (match) {
      const nombre = match[1].replace(/[.\-–—:|]+\s*$/, '').trim();
      const valor = parseFloat(match[2]);

      if (nombre && !isNaN(valor)) {
        const isValid = valor >= LIMITS.MIN_GRADE && valor <= LIMITS.MAX_GRADE;
        results.push({ nombre, valor, isValid });
      }
    }
  }

  return results;
}

/**
 * Extrae lista de estudiantes con número de lista del texto OCR.
 * Busca patrones como "número nombre" o "nombre número" por línea.
 * @param {string} text - Texto extraído por OCR
 * @returns {Array<{nombre: string, numeroDeLista: number, confidence: number}>}
 */
export function extractStudentList(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const lines = text.split('\n').filter(line => line.trim());
  const results = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Patrón 1: "número nombre" (ej: "1. Juan Pérez", "1 Juan Pérez", "01 Juan")
    const numFirst = trimmed.match(/^(\d{1,2})[.\-–—:)\s]+\s*(.+)$/);
    if (numFirst) {
      const numeroDeLista = parseInt(numFirst[1], 10);
      const nombre = numFirst[2].trim();
      if (nombre && numeroDeLista > 0) {
        // Alta confianza si tiene formato claro con separador
        const confidence = numFirst[0].match(/^\d{1,2}[.)\-]/) ? 0.9 : 0.7;
        results.push({ nombre, numeroDeLista, confidence });
        continue;
      }
    }

    // Patrón 2: "nombre número" (ej: "Juan Pérez 1", "María López - 3")
    const numLast = trimmed.match(/^(.+?)\s*[.\-–—:|\s]+\s*(\d{1,2})\s*$/);
    if (numLast) {
      const nombre = numLast[1].trim();
      const numeroDeLista = parseInt(numLast[2], 10);
      if (nombre && numeroDeLista > 0 && !/\d/.test(nombre)) {
        results.push({ nombre, numeroDeLista, confidence: 0.6 });
      }
    }
  }

  return results;
}

/**
 * Realiza matching de nombres extraídos con estudiantes registrados.
 * Usa comparación case-insensitive y accent-normalized.
 * @param {Array<{nombre: string}>} extractedEntries - Entradas extraídas del OCR
 * @param {Array<{id: string, nombre: string}>} registeredStudents - Estudiantes registrados
 * @returns {Array<{extracted: string, matched: object|null, similarity: number}>}
 */
export function matchStudents(extractedEntries, registeredStudents) {
  if (!extractedEntries || !registeredStudents) {
    return [];
  }

  return extractedEntries.map(entry => {
    const normalizedExtracted = normalizeName(entry.nombre);

    // Buscar coincidencia exacta primero
    const exactMatch = registeredStudents.find(
      student => normalizeName(student.nombre) === normalizedExtracted
    );

    if (exactMatch) {
      return { extracted: entry.nombre, matched: exactMatch, similarity: 1.0 };
    }

    // Buscar mejor coincidencia parcial usando Levenshtein
    let bestMatch = null;
    let bestSimilarity = 0;

    for (const student of registeredStudents) {
      const normalizedStudent = normalizeName(student.nombre);
      const distance = levenshteinDistance(normalizedExtracted, normalizedStudent);
      const maxLen = Math.max(normalizedExtracted.length, normalizedStudent.length);
      const similarity = maxLen === 0 ? 0 : 1 - (distance / maxLen);

      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestMatch = student;
      }
    }

    // Solo reportar match si la similitud supera un umbral mínimo razonable
    if (bestSimilarity >= LIMITS.MIN_SIMILARITY_THRESHOLD) {
      return { extracted: entry.nombre, matched: bestMatch, similarity: bestSimilarity };
    }

    return { extracted: entry.nombre, matched: null, similarity: bestSimilarity };
  });
}
