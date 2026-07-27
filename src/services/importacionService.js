import { createWorker } from 'tesseract.js';
import { db } from '../data/db.js';
import { LIMITS } from '../data/constants.js';

/**
 * Servicio de importación de estudiantes desde archivos CSV y PDF.
 * Proporciona parsing, detección de duplicados y validación de límites.
 * Requirements: 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8
 */

/**
 * Parsea texto CSV con columnas de número de lista y nombre completo.
 * Soporta formatos: "numero,nombre" o "nombre,numero"
 * Máximo 50 filas de datos.
 * @param {string} text - Contenido del CSV como texto
 * @returns {Array<{numeroDeLista: number, nombreCompleto: string}>}
 * @throws {Error} Si el formato no es válido
 */
export function parseCSV(text) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
  }

  const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);

  if (lines.length === 0) {
    throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
  }

  // Detect if first line is a header (non-numeric first value)
  let startIndex = 0;
  const firstLine = lines[0].trim();
  const firstCells = splitCSVLine(firstLine);
  if (firstCells.length >= 2) {
    const firstVal = firstCells[0].trim().toLowerCase();
    const secondVal = firstCells[1].trim().toLowerCase();
    // Check if this looks like a header row
    const headerKeywords = ['numero', 'número', 'num', 'no', 'lista', 'nombre', 'alumno', 'estudiante', 'name', '#'];
    if (headerKeywords.some(k => firstVal.includes(k) || secondVal.includes(k))) {
      startIndex = 1;
    }
  }

  const dataLines = lines.slice(startIndex);

  if (dataLines.length === 0) {
    throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
  }

  // Enforce max 50 rows
  const linesToProcess = dataLines.slice(0, LIMITS.MAX_CSV_ROWS);

  const students = [];

  for (const line of linesToProcess) {
    const cells = splitCSVLine(line);

    if (cells.length < 2) {
      continue; // Skip lines that don't have at least 2 columns
    }

    const col1 = cells[0].trim();
    const col2 = cells[1].trim();

    let numeroDeLista = null;
    let nombreCompleto = null;

    // Detect format: "numero,nombre" or "nombre,numero"
    const num1 = parseInt(col1, 10);
    const num2 = parseInt(col2, 10);

    if (!isNaN(num1) && num1 > 0 && isNaN(num2)) {
      // Format: numero, nombre
      numeroDeLista = num1;
      nombreCompleto = col2;
    } else if (!isNaN(num2) && num2 > 0 && isNaN(num1)) {
      // Format: nombre, numero
      numeroDeLista = num2;
      nombreCompleto = col1;
    } else if (!isNaN(num1) && num1 > 0 && !isNaN(num2)) {
      // Both are numbers - assume first is list number, second is... skip
      continue;
    } else {
      // Neither is a valid number - skip
      continue;
    }

    if (nombreCompleto && nombreCompleto.length > 0) {
      students.push({ numeroDeLista, nombreCompleto });
    }
  }

  if (students.length === 0) {
    throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
  }

  return students;
}

/**
 * Splits a CSV line respecting quoted fields.
 * @param {string} line
 * @returns {string[]}
 */
function splitCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if ((char === ',' || char === ';' || char === '\t') && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

/**
 * Parsea un archivo PDF mediante OCR usando Tesseract.js.
 * Máximo 5 páginas.
 * @param {File} file - Archivo PDF a procesar
 * @param {function} [onProgress] - Callback de progreso (0-100)
 * @returns {Promise<Array<{numeroDeLista: number, nombreCompleto: string}>>}
 * @throws {Error} Si el formato no es válido o no se detectan estudiantes
 */
export async function parsePDF(file, onProgress) {
  if (!file) {
    throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
  }

  const fileType = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();

  if (fileType !== 'application/pdf' && !fileName.endsWith('.pdf')) {
    throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
  }

  let worker = null;

  try {
    worker = await createWorker('spa', 1, {
      logger: onProgress ? (m) => {
        if (m.progress !== undefined) {
          onProgress(Math.round(m.progress * 100));
        }
      } : undefined,
    });

    const { data: { text } } = await worker.recognize(file);

    if (!text || text.trim().length === 0) {
      throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
    }

    // Extract student list from OCR text
    const students = extractStudentsFromText(text);

    if (students.length === 0) {
      throw new Error('El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.');
    }

    return students;
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}

/**
 * Extracts student entries (number + name) from OCR text.
 * Looks for patterns like: "1. Juan Pérez", "1 Juan Pérez", "01- Juan Pérez"
 * @param {string} text - Raw OCR text
 * @returns {Array<{numeroDeLista: number, nombreCompleto: string}>}
 */
export function extractStudentsFromText(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const lines = text.split('\n').filter(line => line.trim().length > 0);
  const students = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Pattern: number at the beginning followed by name
    // Matches: "1. Juan Pérez", "01 Juan", "1- María López", "1) Ana García"
    const match = trimmed.match(/^(\d{1,2})[.\-–—:)\s]+\s*(.+)$/);

    if (match) {
      const numeroDeLista = parseInt(match[1], 10);
      const nombreCompleto = match[2].trim();

      if (numeroDeLista > 0 && numeroDeLista <= LIMITS.MAX_LIST_NUMBER && nombreCompleto.length > 0) {
        students.push({ numeroDeLista, nombreCompleto });
      }
    }
  }

  return students;
}

/**
 * Detecta duplicados entre estudiantes importados y existentes en el grupo.
 * Un estudiante es duplicado si:
 * - Su nombreCompleto coincide (case-insensitive, trimmed) con otro
 * - Su numeroDeLista coincide con otro
 * @param {Array<{numeroDeLista: number, nombreCompleto: string}>} students - Estudiantes a importar
 * @param {Array<{numeroDeLista: number, nombreCompleto: string}>} existingStudents - Estudiantes ya en el grupo
 * @returns {Array<{index: number, reason: string}>} Indices de duplicados con razón
 */
export function detectDuplicates(students, existingStudents = []) {
  const duplicates = [];

  for (let i = 0; i < students.length; i++) {
    const student = students[i];
    const normalizedName = student.nombreCompleto.trim().toLowerCase();
    const numero = student.numeroDeLista;

    // Check against existing students in the group
    const existingNameMatch = existingStudents.some(
      existing => existing.nombreCompleto.trim().toLowerCase() === normalizedName
    );
    const existingNumeroMatch = existingStudents.some(
      existing => existing.numeroDeLista === numero
    );

    if (existingNameMatch) {
      duplicates.push({ index: i, reason: 'nombre' });
      continue;
    }
    if (existingNumeroMatch) {
      duplicates.push({ index: i, reason: 'numero' });
      continue;
    }

    // Check against other students in the same import batch (prior entries)
    for (let j = 0; j < i; j++) {
      const other = students[j];
      if (other.nombreCompleto.trim().toLowerCase() === normalizedName) {
        duplicates.push({ index: i, reason: 'nombre' });
        break;
      }
      if (other.numeroDeLista === numero) {
        duplicates.push({ index: i, reason: 'numero' });
        break;
      }
    }
  }

  return duplicates;
}

/**
 * Valida que no se exceda el límite de 60 estudiantes por grupo.
 * @param {string} groupId - ID del grupo
 * @param {number} newCount - Cantidad de nuevos estudiantes a importar
 * @returns {Promise<{valid: boolean, error?: string, currentCount: number}>}
 */
export async function validateImportLimit(groupId, newCount) {
  const currentCount = await db.estudiantes
    .where('grupoId')
    .equals(groupId)
    .and(s => s.activo !== false)
    .count();

  const total = currentCount + newCount;

  if (total > LIMITS.MAX_STUDENTS_PER_GROUP) {
    return {
      valid: false,
      error: `Se excede el límite máximo de ${LIMITS.MAX_STUDENTS_PER_GROUP} estudiantes por grupo. Actualmente hay ${currentCount} estudiantes.`,
      currentCount
    };
  }

  return { valid: true, currentCount };
}

/**
 * Guarda los estudiantes importados en la tabla `estudiantes` vinculados al grupo.
 * @param {string} groupId - ID del grupo
 * @param {Array<{numeroDeLista: number, nombreCompleto: string}>} students - Estudiantes a guardar
 * @returns {Promise<number>} Cantidad de estudiantes guardados
 */
export async function saveImportedStudents(groupId, students) {
  if (!students || students.length === 0) {
    return 0;
  }

  // Validate limit before saving
  const limitCheck = await validateImportLimit(groupId, students.length);
  if (!limitCheck.valid) {
    throw new Error(limitCheck.error);
  }

  const now = new Date().toISOString();
  const records = students.map(student => ({
    id: crypto.randomUUID(),
    grupoId: groupId,
    nombreCompleto: student.nombreCompleto.trim(),
    numeroDeLista: student.numeroDeLista,
    activo: true,
    syncStatus: 0,
    createdAt: now,
    updatedAt: now
  }));

  await db.estudiantes.bulkAdd(records);
  return records.length;
}

/**
 * Validates an import file type (must be CSV or PDF).
 * @param {File} file
 * @returns {{valid: boolean, type?: 'csv'|'pdf', error?: string}}
 */
export function validateImportFile(file) {
  if (!file) {
    return { valid: false, error: 'El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.' };
  }

  const fileType = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();

  // CSV check
  if (fileType === 'text/csv' || fileName.endsWith('.csv') || fileType === 'application/vnd.ms-excel') {
    return { valid: true, type: 'csv' };
  }

  // PDF check
  if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
    return { valid: true, type: 'pdf' };
  }

  return { valid: false, error: 'El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre.' };
}
