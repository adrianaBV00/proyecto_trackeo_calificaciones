import { GRADOS, LIMITS } from '../data/constants.js';

/**
 * Error de validación personalizado con campo, mensaje y valor original preservado.
 */
export class ValidationError extends Error {
  constructor(field, message, value) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.message = message;
    this.value = value;
  }
}

/**
 * Valida que una calificación sea un número entre 0 y 10 (admite decimales).
 * @param {*} value - Valor a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateGrade(value) {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    typeof value === 'boolean'
  ) {
    return { valid: false, error: 'Se requiere un número entre 0 y 10' };
  }
  const num = Number(value);
  if (
    isNaN(num) ||
    num < LIMITS.MIN_GRADE ||
    num > LIMITS.MAX_GRADE
  ) {
    return { valid: false, error: 'Se requiere un número entre 0 y 10' };
  }
  return { valid: true };
}

/**
 * Valida el nombre de un estudiante (no vacío, máximo 100 caracteres).
 * @param {*} name - Nombre a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateStudentName(name) {
  if (
    !name ||
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    name.trim().length > LIMITS.MAX_STUDENT_NAME_LENGTH
  ) {
    return { valid: false, error: 'El nombre no debe estar vacío y debe tener máximo 100 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida el nombre de un grupo (no vacío, máximo 50 caracteres).
 * @param {*} name - Nombre del grupo a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateGroupName(name) {
  if (
    !name ||
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    name.trim().length > LIMITS.MAX_GROUP_NAME_LENGTH
  ) {
    return { valid: false, error: 'El nombre del grupo debe tener entre 1 y 50 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida que el grado sea uno de los valores permitidos (1° a 6°).
 * @param {*} grado - Grado a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateGrado(grado) {
  if (!GRADOS.includes(grado)) {
    return { valid: false, error: 'El grado debe ser entre 1° y 6°' };
  }
  return { valid: true };
}

/**
 * Valida un número de lista (entero 1-50, único en grupo).
 * @param {*} number - Número de lista a validar
 * @param {number[]} existingNumbers - Números de lista ya existentes en el grupo
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateListNumber(number, existingNumbers = []) {
  const num = Number(number);
  if (
    number === null ||
    number === undefined ||
    number === '' ||
    typeof number === 'boolean' ||
    !Number.isInteger(num) ||
    num < LIMITS.MIN_LIST_NUMBER ||
    num > LIMITS.MAX_LIST_NUMBER
  ) {
    return { valid: false, error: 'El número de lista debe ser un entero entre 1 y 50' };
  }
  if (existingNumbers.includes(num)) {
    return { valid: false, error: 'El número de lista ya está en uso' };
  }
  return { valid: true };
}

/**
 * Valida una ponderación (número 1-100 o null).
 * @param {*} weight - Ponderación a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateWeight(weight) {
  if (weight === null || weight === undefined) {
    return { valid: true };
  }
  const num = Number(weight);
  if (
    isNaN(num) ||
    typeof weight === 'boolean' ||
    num < LIMITS.MIN_WEIGHT ||
    num > LIMITS.MAX_WEIGHT
  ) {
    return { valid: false, error: 'La ponderación debe ser un valor entre 1 y 100' };
  }
  return { valid: true };
}

/**
 * Valida la suma de ponderaciones de un tema.
 * Bloquea si la suma excede 100%, informativo si es menor a 100%.
 * @param {number[]} weights - Array de ponderaciones
 * @returns {{ valid: boolean, exceeded: boolean, remaining: number, message?: string }}
 */
export function validateWeightSum(weights) {
  const sum = weights.reduce((acc, w) => acc + (Number(w) || 0), 0);

  if (sum > 100) {
    return {
      valid: false,
      exceeded: true,
      remaining: 0,
      message: `La suma de ponderaciones excede el 100% por ${sum - 100}%`
    };
  }

  if (sum < 100) {
    return {
      valid: true,
      exceeded: false,
      remaining: 100 - sum,
      message: `Resta ${100 - sum}% de ponderación por asignar`
    };
  }

  return {
    valid: true,
    exceeded: false,
    remaining: 0
  };
}

/**
 * Valida un archivo según su tipo (imagen o PDF).
 * - Imagen: PNG/JPG, máximo 10MB
 * - PDF: máximo 10MB, máximo 5 páginas
 * @param {{ name: string, size: number, type: string, pages?: number }} file - Archivo a validar
 * @param {'image' | 'pdf'} type - Tipo de archivo esperado
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateFile(file, type) {
  if (!file) {
    return { valid: false, error: 'No se proporcionó un archivo' };
  }

  const maxSizeBytes = LIMITS.MAX_IMAGE_SIZE_MB * 1024 * 1024;

  if (type === 'image') {
    const validImageTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    const validExtensions = ['.png', '.jpg', '.jpeg'];
    const fileName = (file.name || '').toLowerCase();
    const fileType = (file.type || '').toLowerCase();

    const isValidType = validImageTypes.includes(fileType) ||
      validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValidType || file.size > maxSizeBytes) {
      return { valid: false, error: 'El archivo debe ser PNG o JPG de máximo 10MB' };
    }
    return { valid: true };
  }

  if (type === 'pdf') {
    const fileName = (file.name || '').toLowerCase();
    const fileType = (file.type || '').toLowerCase();

    const isValidType = fileType === 'application/pdf' || fileName.endsWith('.pdf');

    if (!isValidType || file.size > maxSizeBytes) {
      return { valid: false, error: 'El archivo debe ser PDF de máximo 10MB y 5 páginas' };
    }

    if (file.pages !== undefined && file.pages > LIMITS.MAX_PDF_PAGES) {
      return { valid: false, error: 'El archivo debe ser PDF de máximo 10MB y 5 páginas' };
    }

    return { valid: true };
  }

  return { valid: false, error: 'Tipo de archivo no soportado' };
}

/**
 * Valida el nombre de un tema (no vacío, máximo 100 caracteres).
 * @param {*} name - Nombre del tema a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateTopicName(name) {
  if (
    !name ||
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    name.trim().length > LIMITS.MAX_TOPIC_NAME_LENGTH
  ) {
    return { valid: false, error: 'El nombre del tema debe tener entre 1 y 100 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida el nombre de una evaluación (no vacío, máximo 100 caracteres).
 * @param {*} name - Nombre de la evaluación a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateEvaluationName(name) {
  if (
    !name ||
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    name.trim().length > LIMITS.MAX_EVALUATION_NAME_LENGTH
  ) {
    return { valid: false, error: 'El nombre de la evaluación debe tener entre 1 y 100 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida el nombre de un evento (no vacío, máximo 100 caracteres).
 * @param {*} name - Nombre del evento a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateEventName(name) {
  if (
    !name ||
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    name.trim().length > LIMITS.MAX_EVENT_NAME_LENGTH
  ) {
    return { valid: false, error: 'El nombre del evento debe tener entre 1 y 100 caracteres' };
  }
  return { valid: true };
}

// ─── Funcionalidades V2: Validaciones de autenticación, ponderaciones y evidencia ───

/**
 * Valida que una contraseña tenga entre 8 y 128 caracteres (inclusive).
 * @param {string} str - Contraseña a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validatePassword(str) {
  if (!str || typeof str !== 'string' || str.length < 8 || str.length > 128) {
    return { valid: false, error: 'La contraseña debe tener entre 8 y 128 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida el nombre completo del maestro.
 * - El string trimmed debe tener entre 2 y 100 caracteres (inclusive).
 * @param {string} str - Nombre completo a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateName(str) {
  if (!str || typeof str !== 'string' || str.trim().length < 2) {
    return { valid: false, error: 'El nombre completo es obligatorio y debe tener al menos 2 caracteres' };
  }
  if (str.trim().length > 100) {
    return { valid: false, error: 'El nombre no debe exceder 100 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida que un correo electrónico tenga formato válido.
 * - Debe contener exactamente un `@`
 * - La parte local (antes de @) no debe estar vacía
 * - El dominio (después de @) debe contener al menos un punto
 * @param {string} str - Correo electrónico a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateEmail(str) {
  if (!str || typeof str !== 'string') {
    return { valid: false, error: 'El formato de correo es incorrecto' };
  }

  const parts = str.split('@');
  if (parts.length !== 2) {
    return { valid: false, error: 'El formato de correo es incorrecto' };
  }

  const [local, domain] = parts;
  if (local.length === 0 || !domain.includes('.')) {
    return { valid: false, error: 'El formato de correo es incorrecto' };
  }

  return { valid: true };
}

/**
 * Valida el nombre de un área de evaluación.
 * - El string trimmed debe tener entre 1 y 50 caracteres (inclusive).
 * - No puede ser solo espacios en blanco.
 * @param {string} str - Nombre del área a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateAreaName(str) {
  if (!str || typeof str !== 'string' || str.trim().length === 0) {
    return { valid: false, error: 'El nombre del área es obligatorio' };
  }
  if (str.trim().length > 50) {
    return { valid: false, error: 'El nombre del área no debe exceder 50 caracteres' };
  }
  return { valid: true };
}

/**
 * Valida un archivo de imagen para evidencia fotográfica.
 * - Formatos aceptados: JPEG (image/jpeg), PNG (image/png), HEIC (image/heic)
 * - Tamaño máximo: 10 MB
 * @param {{ type: string, size: number }} file - Objeto archivo con type y size
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Solo se aceptan imágenes en formato JPEG, PNG o HEIC' };
  }

  const validTypes = ['image/jpeg', 'image/png', 'image/heic'];
  const fileType = (file.type || '').toLowerCase();

  if (!validTypes.includes(fileType)) {
    return { valid: false, error: 'Solo se aceptan imágenes en formato JPEG, PNG o HEIC' };
  }

  const maxSizeBytes = 10 * 1024 * 1024; // 10 MB
  if (file.size > maxSizeBytes) {
    return { valid: false, error: 'La imagen no debe exceder 10 MB' };
  }

  return { valid: true };
}

/**
 * Valida los umbrales del semáforo de dominio.
 * - Ambos valores deben estar en el rango [0, 10].
 * - El umbral amarillo debe ser estrictamente menor al verde.
 * @param {{ verde: number, amarillo: number }} umbrales - Umbrales a validar
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateUmbrales({ verde, amarillo } = {}) {
  if (
    verde === undefined || verde === null ||
    amarillo === undefined || amarillo === null ||
    typeof verde !== 'number' || typeof amarillo !== 'number' ||
    isNaN(verde) || isNaN(amarillo) ||
    verde < 0 || verde > 10 ||
    amarillo < 0 || amarillo > 10
  ) {
    return { valid: false, error: 'Los umbrales deben estar entre 0 y 10' };
  }

  if (amarillo >= verde) {
    return { valid: false, error: 'El umbral amarillo debe ser menor al verde' };
  }

  return { valid: true };
}

/**
 * Valida que un array de ponderaciones (pesos) sume exactamente 100.
 * - Cada peso es un número entero entre 1 y 100.
 * - La suma debe ser exactamente 100.
 * @param {number[]} pesos - Array de pesos porcentuales
 * @returns {{ valid: boolean, error?: string }}
 */
export function validatePonderaciones(pesos) {
  if (!Array.isArray(pesos)) {
    return { valid: false, error: 'La suma de ponderaciones debe ser exactamente 100% (actual: 0%)' };
  }

  const sum = pesos.reduce((acc, p) => acc + (Number(p) || 0), 0);

  if (sum !== 100) {
    return { valid: false, error: `La suma de ponderaciones debe ser exactamente 100% (actual: ${sum}%)` };
  }

  return { valid: true };
}
