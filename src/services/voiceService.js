import { LIMITS, ATTENDANCE_STATUS } from '../data/constants.js';

/**
 * Servicio de procesamiento de comandos de voz para registro de calificaciones y asistencia.
 */

/**
 * Normaliza un nombre para comparación fonética.
 * Convierte a minúsculas, aplica NFD y elimina marcas diacríticas.
 * @param {string} name - Nombre a normalizar
 * @returns {string} Nombre normalizado
 */
export function normalizeName(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Calcula la distancia de Levenshtein entre dos cadenas.
 * @param {string} a - Primera cadena
 * @param {string} b - Segunda cadena
 * @returns {number} Distancia de edición mínima
 */
export function levenshteinDistance(a, b) {
  const lenA = a.length;
  const lenB = b.length;

  // Crear matriz de distancias
  const matrix = Array.from({ length: lenA + 1 }, () => Array(lenB + 1).fill(0));

  // Inicializar primera columna y primera fila
  for (let i = 0; i <= lenA; i++) {
    matrix[i][0] = i;
  }
  for (let j = 0; j <= lenB; j++) {
    matrix[0][j] = j;
  }

  // Llenar la matriz
  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,       // eliminación
        matrix[i][j - 1] + 1,       // inserción
        matrix[i - 1][j - 1] + cost // sustitución
      );
    }
  }

  return matrix[lenA][lenB];
}

/**
 * Busca nombres fonéticamente similares en la lista de estudiantes.
 * @param {string} spokenName - Nombre dictado por voz
 * @param {Array<{id: string, nombre: string}>} students - Lista de estudiantes
 * @param {number} maxSuggestions - Máximo de sugerencias (default: LIMITS.MAX_VOICE_SUGGESTIONS)
 * @returns {Array<{student: object, similarity: number}>} Sugerencias ordenadas por similitud descendente
 */
export function findSimilarNames(spokenName, students, maxSuggestions = LIMITS.MAX_VOICE_SUGGESTIONS) {
  if (!spokenName || !students || students.length === 0) {
    return [];
  }

  const normalizedSpoken = normalizeName(spokenName);

  const results = students
    .map(student => {
      const normalizedStudent = normalizeName(student.nombre);
      const distance = levenshteinDistance(normalizedSpoken, normalizedStudent);
      const maxLen = Math.max(normalizedSpoken.length, normalizedStudent.length);
      const similarity = maxLen === 0 ? 1 : 1 - (distance / maxLen);
      return { student, similarity };
    })
    .filter(result => result.similarity > LIMITS.MIN_SIMILARITY_THRESHOLD)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, maxSuggestions);

  return results;
}

/**
 * Parsea un comando de voz para registro de calificaciones.
 * Formato esperado: "[nombre del estudiante] [calificación 0-10]"
 * @param {string} transcript - Texto transcrito del comando de voz
 * @param {Array<{id: string, nombre: string}>} students - Lista de estudiantes del grupo activo
 * @returns {{ student: object, grade: number, confidence: number } | null} Comando interpretado o null
 */
export function parseGradeCommand(transcript, students) {
  if (!transcript || !students || students.length === 0) {
    return null;
  }

  const trimmed = transcript.trim();
  if (!trimmed) {
    return null;
  }

  // La calificación es la última palabra/número del transcript
  const words = trimmed.split(/\s+/);
  if (words.length < 2) {
    return null;
  }

  const lastWord = words[words.length - 1];
  const grade = parseFloat(lastWord);

  // Validar que la calificación sea un número válido entre 0-10
  if (isNaN(grade) || grade < LIMITS.MIN_GRADE || grade > LIMITS.MAX_GRADE) {
    return null;
  }

  // El nombre es todo excepto la última palabra
  const spokenName = words.slice(0, -1).join(' ');

  if (!spokenName) {
    return null;
  }

  // Buscar coincidencia exacta primero (normalizada)
  const normalizedSpoken = normalizeName(spokenName);
  const exactMatch = students.find(s => normalizeName(s.nombre) === normalizedSpoken);

  if (exactMatch) {
    return { student: exactMatch, grade, confidence: 1.0 };
  }

  // Buscar coincidencia similar
  const suggestions = findSimilarNames(spokenName, students);
  if (suggestions.length > 0) {
    return {
      student: suggestions[0].student,
      grade,
      confidence: suggestions[0].similarity
    };
  }

  return null;
}

/**
 * Parsea un comando de voz para registro de asistencia.
 * Formatos esperados:
 * - "[nombre del estudiante] [presente|ausente|retardo]"
 * - "TODOS [presente|ausente|retardo]" para asistencia grupal
 * @param {string} transcript - Texto transcrito del comando de voz
 * @param {Array<{id: string, nombre: string}>} students - Lista de estudiantes del grupo activo
 * @returns {{ student: object | null, status: string, isBulk: boolean } | null} Comando interpretado o null
 */
export function parseAttendanceCommand(transcript, students) {
  if (!transcript || !students || students.length === 0) {
    return null;
  }

  const trimmed = transcript.trim();
  if (!trimmed) {
    return null;
  }

  const words = trimmed.split(/\s+/);
  if (words.length < 2) {
    return null;
  }

  // Verificar si la última palabra es un status de asistencia válido
  const lastWord = words[words.length - 1].toLowerCase();
  const validStatuses = Object.values(ATTENDANCE_STATUS);
  const normalizedStatus = normalizeName(lastWord);

  const matchedStatus = validStatuses.find(s => normalizeName(s) === normalizedStatus);
  if (!matchedStatus) {
    return null;
  }

  // Verificar si es comando grupal (TODOS)
  const namepart = words.slice(0, -1).join(' ');
  if (normalizeName(namepart) === 'todos') {
    return { student: null, status: matchedStatus, isBulk: true };
  }

  // Buscar coincidencia exacta
  const normalizedSpoken = normalizeName(namepart);
  const exactMatch = students.find(s => normalizeName(s.nombre) === normalizedSpoken);

  if (exactMatch) {
    return { student: exactMatch, status: matchedStatus, isBulk: false };
  }

  // Buscar coincidencia similar
  const suggestions = findSimilarNames(namepart, students);
  if (suggestions.length > 0) {
    return { student: suggestions[0].student, status: matchedStatus, isBulk: false };
  }

  return null;
}
