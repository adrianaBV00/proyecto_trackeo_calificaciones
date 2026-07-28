/**
 * Servicio de notificaciones push del sistema operativo.
 * Permite solicitar permisos, verificar soporte y enviar notificaciones
 * usando la Notification API y el Service Worker registrado por vite-plugin-pwa.
 */

/**
 * Verifica si el navegador soporta la Notification API y Service Workers.
 * @returns {boolean} true si el navegador soporta notificaciones push
 */
export function verificarSoporteNotificaciones() {
  return (
    'Notification' in window &&
    'serviceWorker' in navigator
  );
}

/**
 * Solicita permiso de notificaciones al usuario.
 * Si el permiso ya fue concedido o denegado previamente, retorna el estado actual
 * sin volver a mostrar el diálogo del navegador.
 * @returns {Promise<'granted'|'denied'|'default'>} Estado del permiso
 */
export async function solicitarPermisoNotificaciones() {
  if (!verificarSoporteNotificaciones()) {
    console.warn('Este navegador no soporta notificaciones push.');
    return 'denied';
  }

  // Si ya se otorgó o denegó, no volver a solicitar
  const permisoActual = Notification.permission;
  if (permisoActual !== 'default') {
    return permisoActual;
  }

  try {
    const resultado = await Notification.requestPermission();
    return resultado;
  } catch (error) {
    console.error('Error al solicitar permiso de notificaciones:', error);
    return 'denied';
  }
}

/**
 * Envía una notificación del sistema operativo usando el Service Worker.
 * Solo envía la notificación si el permiso está concedido y la app no está en primer plano.
 * Usa registration.showNotification() para mejor integración con la PWA.
 * @param {Object} aviso - Objeto de aviso con titulo, descripcion, tipo
 * @param {string} aviso.titulo - Título de la notificación
 * @param {string|null} [aviso.descripcion] - Cuerpo de la notificación
 * @param {string} [aviso.tipo] - Tipo del aviso para el icono
 * @param {string} [aviso.id] - ID del aviso
 * @returns {Promise<boolean>} true si la notificación fue enviada exitosamente
 */
export async function enviarNotificacionPush(aviso) {
  if (!verificarSoporteNotificaciones()) {
    return false;
  }

  if (Notification.permission !== 'granted') {
    return false;
  }

  // Solo enviar si la app no está en primer plano
  if (!document.hidden) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;

    const opciones = {
      body: aviso.descripcion || 'Tienes un nuevo aviso pendiente.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: aviso.id || `aviso-${Date.now()}`,
      data: {
        avisoId: aviso.id,
        tipo: aviso.tipo,
        url: '/'
      },
      vibrate: [200, 100, 200],
      requireInteraction: false
    };

    await registration.showNotification(aviso.titulo, opciones);
    return true;
  } catch (error) {
    console.error('Error al enviar notificación push:', error);
    return false;
  }
}

/**
 * Programa una notificación para un aviso futuro.
 * Usa setTimeout desde el hilo principal para disparar la notificación
 * en el momento programado. Solo programa si la fecha es futura.
 * @param {Object} aviso - Objeto de aviso con titulo, fechaHora, descripcion, tipo, id
 * @param {string} aviso.titulo - Título de la notificación
 * @param {string} aviso.fechaHora - Fecha/hora programada (formato ISO o YYYY-MM-DD)
 * @param {string|null} [aviso.descripcion] - Cuerpo de la notificación
 * @param {string} [aviso.tipo] - Tipo del aviso
 * @param {string} [aviso.id] - ID del aviso
 * @returns {number|null} ID del timer para poder cancelarlo, o null si no se programó
 */
export function programarNotificacionAviso(aviso) {
  if (!verificarSoporteNotificaciones()) {
    return null;
  }

  if (Notification.permission !== 'granted') {
    return null;
  }

  if (!aviso || !aviso.fechaHora) {
    return null;
  }

  const fechaObjetivo = new Date(aviso.fechaHora);
  const ahora = new Date();
  const diferencia = fechaObjetivo.getTime() - ahora.getTime();

  // Solo programar si la fecha es futura
  if (diferencia <= 0) {
    return null;
  }

  // Limitar el setTimeout a un máximo de ~24 días (máximo seguro de setTimeout)
  const MAX_TIMEOUT = 2147483647; // ~24.8 días en ms
  if (diferencia > MAX_TIMEOUT) {
    return null;
  }

  const timerId = setTimeout(() => {
    enviarNotificacionPush(aviso);
  }, diferencia);

  return timerId;
}

/**
 * Obtiene el estado actual del permiso de notificaciones.
 * @returns {'granted'|'denied'|'default'|'no-soportado'} Estado del permiso
 */
export function obtenerEstadoPermiso() {
  if (!verificarSoporteNotificaciones()) {
    return 'no-soportado';
  }
  return Notification.permission;
}
