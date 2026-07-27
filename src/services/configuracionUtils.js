/**
 * Utilidades para el Centro de Configuración.
 * Funciones auxiliares exportadas para facilitar testing independiente.
 */

/**
 * Genera las iniciales a partir de un nombre.
 * Toma la primera letra de la primera palabra y (si existe) la primera letra de la segunda palabra.
 * Retorna 1-2 caracteres en mayúscula.
 * @param {string} nombre - Nombre completo del usuario
 * @returns {string} Iniciales en mayúscula (1-2 caracteres)
 */
export function getInitials(nombre) {
  if (!nombre || typeof nombre !== 'string') {
    return '';
  }

  const words = nombre.trim().split(/\s+/).filter(w => w.length > 0);

  if (words.length === 0) {
    return '';
  }

  const first = words[0][0].toUpperCase();

  if (words.length >= 2) {
    const second = words[1][0].toUpperCase();
    return first + second;
  }

  return first;
}

/**
 * Valida un archivo de foto de perfil.
 * Acepta solo image/jpeg o image/png con tamaño máximo de 2 MB (2,097,152 bytes).
 * @param {{ type: string, size: number }} file - Objeto con type y size del archivo
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateProfilePhoto(file) {
  if (!file) {
    return { valid: false, error: 'La foto debe ser JPG o PNG de máximo 2 MB' };
  }

  const validTypes = ['image/jpeg', 'image/png'];
  const fileType = (file.type || '').toLowerCase();

  if (!validTypes.includes(fileType)) {
    return { valid: false, error: 'La foto debe ser JPG o PNG de máximo 2 MB' };
  }

  if (file.size > 2097152) {
    return { valid: false, error: 'La foto debe ser JPG o PNG de máximo 2 MB' };
  }

  return { valid: true };
}
