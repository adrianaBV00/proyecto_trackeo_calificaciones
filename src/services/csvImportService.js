import { LIMITS } from '../data/constants.js';
import { validateStudentName, validateListNumber } from './validationService.js';
import { createStudent } from './studentService.js';
import { getStudentsByGroup } from './studentService.js';

/**
 * Servicio de importación de estudiantes desde CSV.
 * Permite parsear, validar e importar listas de estudiantes desde texto CSV.
 */

/**
 * Parsea texto CSV en filas estructuradas.
 * Detecta inteligentemente cuál columna contiene el nombre del estudiante
 * basándose en los encabezados o en el contenido.
 *
 * @param {string} csvText - Texto CSV a parsear
 * @returns {Array<{ nombreCompleto: string, numeroDeLista: string, rowIndex: number }>}
 */
export function parseCSV(csvText) {
  if (!csvText || typeof csvText !== 'string') {
    return [];
  }

  // Remover BOM
  let text = csvText.replace(/^\uFEFF/, '');
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const lines = text.split('\n').filter(line => line.trim().length > 0);
  if (lines.length === 0) return [];

  // Detectar encabezado y determinar qué columna es el nombre
  const firstLine = lines[0].toLowerCase().trim();
  const isHeader = detectHeader(firstLine);

  let nameColIndex = 0; // default: primera columna
  let numColIndex = -1; // -1 = no hay columna de número

  if (isHeader) {
    const headerCols = parseLine(lines[0]).map(c => c.toLowerCase().trim());

    // Buscar columna de nombre (tiene prioridad)
    const nameKeywords = ['nombre', 'alumno', 'estudiante', 'name', 'student', 'nombre completo', 'nombre alumno'];
    const numKeywords = ['lista', 'numero', 'número', 'num', 'no.', 'no', '#', 'number'];

    for (let i = 0; i < headerCols.length; i++) {
      if (nameKeywords.some(k => headerCols[i].includes(k))) {
        nameColIndex = i;
        break;
      }
    }

    for (let i = 0; i < headerCols.length; i++) {
      if (i !== nameColIndex && numKeywords.some(k => headerCols[i].includes(k))) {
        numColIndex = i;
        break;
      }
    }
  }

  const startIndex = isHeader ? 1 : 0;
  const dataLines = lines.slice(startIndex);
  const limitedLines = dataLines.slice(0, LIMITS.MAX_CSV_ROWS);

  const rows = [];
  for (let i = 0; i < limitedLines.length; i++) {
    const columns = parseLine(limitedLines[i]);

    const nombre = (columns[nameColIndex] || '').trim();
    const numero = numColIndex >= 0 ? (columns[numColIndex] || '').trim() : '';

    if (nombre.length > 0) {
      rows.push({
        nombreCompleto: nombre,
        numeroDeLista: numero,
        rowIndex: startIndex + i + 1,
      });
    }
  }

  return rows;
}

/**
 * Detecta si una línea es un encabezado basándose en palabras clave comunes.
 * @param {string} line - Línea normalizada a minúsculas
 * @returns {boolean}
 */
function detectHeader(line) {
  const headerKeywords = [
    'nombre', 'alumno', 'estudiante', 'lista',
    'numero', 'número', 'num', 'no.',
    'name', 'student', 'number'
  ];
  return headerKeywords.some(keyword => line.includes(keyword));
}

/**
 * Parsea una línea CSV separando por coma o punto y coma.
 * Maneja campos entre comillas.
 * @param {string} line - Línea a parsear
 * @returns {string[]}
 */
function parseLine(line) {
  // Detectar separador: punto y coma tiene prioridad si existe
  const separator = line.includes(';') ? ';' : ',';

  const columns = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        current += '"';
        i++; // saltar la siguiente comilla
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      columns.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  columns.push(current);

  return columns;
}

/**
 * Valida cada fila parseada del CSV.
 * Solo requiere nombre — numeroDeLista es opcional (se auto-asigna si está vacío).
 *
 * @param {Array<{ nombreCompleto: string, numeroDeLista: string, rowIndex: number }>} rows
 * @param {number[]} existingListNumbers - Números de lista ya existentes
 * @returns {{ validRows: Array, errors: Array<{ row: number, field: string, message: string }> }}
 */
export function validateCSVRows(rows, existingListNumbers = []) {
  const validRows = [];
  const errors = [];
  const seenListNumbers = [...existingListNumbers];

  for (const row of rows) {
    let rowIsValid = true;

    // Validar nombre (requerido)
    const nameResult = validateStudentName(row.nombreCompleto);
    if (!nameResult.valid) {
      errors.push({ row: row.rowIndex, field: 'nombreCompleto', message: nameResult.error });
      rowIsValid = false;
    }

    // Validar número de lista (opcional — si se proporcionó, debe ser válido y único)
    let numLista = null;
    if (row.numeroDeLista && row.numeroDeLista.trim() !== '') {
      const listNumResult = validateListNumber(row.numeroDeLista, seenListNumbers);
      if (!listNumResult.valid) {
        errors.push({ row: row.rowIndex, field: 'numeroDeLista', message: listNumResult.error });
        rowIsValid = false;
      } else {
        numLista = Number(row.numeroDeLista);
      }
    }

    if (rowIsValid) {
      if (numLista !== null) seenListNumbers.push(numLista);
      validRows.push({
        nombreCompleto: row.nombreCompleto.trim(),
        numeroDeLista: numLista,
        rowIndex: row.rowIndex,
      });
    }
  }

  return { validRows, errors };
}

/**
 * Pipeline completo de importación de estudiantes desde CSV.
 * Parsea el texto, valida las filas e importa las válidas.
 *
 * @param {string} csvText - Texto CSV con la lista de estudiantes
 * @param {string} grupoId - ID del grupo donde importar los estudiantes
 * @returns {Promise<{ imported: number, errors: Array<{ row: number, field: string, message: string }>, total: number }>}
 */
export async function importStudentsFromCSV(csvText, grupoId) {
  // 1. Parsear CSV
  const rows = parseCSV(csvText);

  if (rows.length === 0) {
    return {
      imported: 0,
      errors: [{ row: 0, field: 'archivo', message: 'El archivo CSV está vacío o no contiene datos válidos' }],
      total: 0
    };
  }

  // 2. Obtener números de lista existentes en el grupo
  const existingStudents = await getStudentsByGroup(grupoId);
  const existingListNumbers = existingStudents.map(s => s.numeroDeLista);

  // 3. Validar filas
  const { validRows, errors } = validateCSVRows(rows, existingListNumbers);

  // 4. Importar filas válidas
  let imported = 0;
  for (const row of validRows) {
    try {
      await createStudent({
        grupoId,
        nombreCompleto: row.nombreCompleto,
        // numeroDeLista is optional — service auto-assigns alphabetically if not provided
        ...(row.numeroDeLista ? { numeroDeLista: row.numeroDeLista } : {}),
      });
      imported++;
    } catch (error) {
      errors.push({
        row: row.rowIndex,
        field: 'importación',
        message: error.message || 'Error al importar el estudiante'
      });
    }
  }

  return {
    imported,
    errors,
    total: rows.length
  };
}
