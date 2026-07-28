// Web Workers - Service Worker (Workbox) y OCR Worker
// Barrel file para exportar configuración de workers

/**
 * Registra el Service Worker generado por vite-plugin-pwa.
 * El registro se maneja automáticamente por el plugin con registerType: 'autoUpdate'.
 * Este archivo expone utilidades para verificar el estado del SW si se necesita.
 */

/**
 * Verifica si el Service Worker está activo y controlando la página.
 * @returns {boolean} true si hay un SW activo
 */
export function isServiceWorkerActive() {
  return !!(navigator.serviceWorker && navigator.serviceWorker.controller);
}

/**
 * Verifica si la aplicación se puede instalar como PWA.
 * Escucha el evento beforeinstallprompt.
 * @param {Function} callback - Se llama con el evento cuando la app es instalable
 * @returns {Function} Función para cancelar el listener
 */
export function onInstallPrompt(callback) {
  const handler = (event) => {
    event.preventDefault();
    callback(event);
  };
  window.addEventListener('beforeinstallprompt', handler);
  return () => window.removeEventListener('beforeinstallprompt', handler);
}

// Re-exportar utilidades de notificaciones para acceso centralizado
export {
  verificarSoporteNotificaciones,
  solicitarPermisoNotificaciones,
  enviarNotificacionPush,
  programarNotificacionAviso,
  obtenerEstadoPermiso
} from '../services/notificacionesService.js';
