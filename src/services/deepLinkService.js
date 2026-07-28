/**
 * Servicio de deep-link para navegación cruzada entre módulos.
 * Construye y parsea URLs con query parameters para el spreadsheet de calificaciones.
 */

// ─── Constantes ─────────────────────────────────────────────────────────────────

const SPREADSHEET_PATH = '/calificaciones';
const ALLOWED_PARAMS = ['grupoId', 'asignaturaId', 'periodoId'];

// ─── Funciones puras ────────────────────────────────────────────────────────────

/**
 * Construye la URL del spreadsheet con query parameters de filtros.
 * Solo incluye parámetros con valor no vacío.
 * @param {{ grupoId?: string, asignaturaId?: string, periodoId?: string }} filters
 * @returns {string} Path con query string, e.g. "/calificaciones?grupoId=abc&periodoId=1"
 */
export function buildSpreadsheetLink(filters) {
  const params = new URLSearchParams();

  for (const key of ALLOWED_PARAMS) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value);
    }
  }

  const queryString = params.toString();
  return queryString ? `${SPREADSHEET_PATH}?${queryString}` : SPREADSHEET_PATH;
}

/**
 * Parsea query parameters de la URL a un objeto de filtros.
 * @param {URLSearchParams} searchParams
 * @returns {{ grupoId?: string, asignaturaId?: string, periodoId?: string }}
 */
export function parseSpreadsheetParams(searchParams) {
  const filters = {};

  for (const key of ALLOWED_PARAMS) {
    const value = searchParams.get(key);
    if (value !== null && value !== '') {
      filters[key] = value;
    }
  }

  return filters;
}
