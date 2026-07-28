/**
 * Configuración centralizada de AWS para el frontend.
 *
 * Arquitectura:
 * ┌─────────────┐     ┌──────────────┐     ┌──────────────┐     ┌───────────┐
 * │  PWA/Dexie  │────▶│ Sync Service │────▶│ API Gateway  │────▶│  DynamoDB │
 * │  (offline)  │◀────│  (queue)     │◀────│  + Lambda    │     │  / S3     │
 * └─────────────┘     └──────────────┘     └──────────────┘     └───────────┘
 *         │                                        ▲
 *         │              ┌──────────┐              │
 *         └─────────────▶│ Cognito  │──────────────┘
 *                        │ (auth)   │
 *                        └──────────┘
 *
 * - El frontend nunca tiene credenciales IAM directas.
 * - Cognito emite tokens JWT que API Gateway valida.
 * - Dexie.js es la fuente de verdad local (offline-first).
 * - SyncService empuja cambios pendientes cuando hay conexión.
 */

export const AWS_CONFIG = {
  region: import.meta.env.VITE_AWS_REGION || 'us-east-1',
  cognito: {
    userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || '',
    clientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '',
  },
  api: {
    baseUrl: import.meta.env.VITE_API_GATEWAY_URL || '',
  },
  s3: {
    bucket: import.meta.env.VITE_S3_BUCKET || '',
  },
};

/**
 * Verifica que la configuración mínima de AWS esté presente.
 * @returns {{ valid: boolean, missing: string[] }}
 */
export function validateConfig() {
  const missing = [];
  if (!AWS_CONFIG.cognito.userPoolId) missing.push('VITE_COGNITO_USER_POOL_ID');
  if (!AWS_CONFIG.cognito.clientId) missing.push('VITE_COGNITO_CLIENT_ID');
  if (!AWS_CONFIG.api.baseUrl) missing.push('VITE_API_GATEWAY_URL');
  return { valid: missing.length === 0, missing };
}

/**
 * Construye headers para las peticiones a API Gateway.
 * Incluye el token JWT de Cognito para autorización.
 * @param {string|null} idToken - Token JWT de Cognito (null si no autenticado)
 * @returns {Object} Headers para fetch
 */
export function buildAuthHeaders(idToken) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers['Authorization'] = `Bearer ${idToken}`;
  }
  return headers;
}

/**
 * Construye la URL completa de un endpoint de la API.
 * @param {string} path - Ruta relativa (ej: '/sync/push')
 * @returns {string} URL completa
 */
export function apiUrl(path) {
  const base = AWS_CONFIG.api.baseUrl.replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
}
