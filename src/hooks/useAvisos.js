import { useState, useEffect, useCallback, useRef } from 'react';
import {
  generarAvisosAutomaticos,
  obtenerAvisos,
  contarAvisosNoLeidos,
  marcarComoLeido,
  eliminarAviso,
  crearAvisoPersonalizado
} from '../services/avisosService.js';
import {
  enviarNotificacionPush,
  programarNotificacionAviso,
  verificarSoporteNotificaciones
} from '../services/notificacionesService.js';

/**
 * Hook para gestión reactiva de avisos y notificaciones.
 * Genera avisos automáticos al montar y proporciona funciones CRUD.
 * Integra notificaciones push cuando la app no está en primer plano.
 * @param {string} grupoId - ID del grupo activo
 * @returns {{ avisos: Array, noLeidos: number, marcarLeido: Function, eliminar: Function, crearPersonalizado: Function, loading: boolean }}
 */
export function useAvisos(grupoId) {
  const [avisos, setAvisos] = useState([]);
  const [noLeidos, setNoLeidos] = useState(0);
  const [loading, setLoading] = useState(true);
  const timersRef = useRef([]);

  /**
   * Carga avisos y actualiza el conteo de no leídos.
   */
  const refrescarAvisos = useCallback(async () => {
    try {
      const [listaAvisos, conteo] = await Promise.all([
        obtenerAvisos(),
        contarAvisosNoLeidos()
      ]);
      setAvisos(listaAvisos);
      setNoLeidos(conteo);
    } catch (error) {
      console.error('Error al refrescar avisos:', error);
    }
  }, []);

  // Al montar y cuando grupoId cambia: generar avisos automáticos y cargar lista
  useEffect(() => {
    let cancelado = false;

    async function inicializar() {
      setLoading(true);
      try {
        // Generar avisos automáticos si hay grupo activo
        if (grupoId) {
          const nuevosAvisos = await generarAvisosAutomaticos(grupoId);

          // Enviar notificaciones push para avisos nuevos si la app no está en primer plano
          if (nuevosAvisos && nuevosAvisos.length > 0 && verificarSoporteNotificaciones()) {
            for (const aviso of nuevosAvisos) {
              enviarNotificacionPush(aviso);
              // Programar notificaciones para avisos futuros
              const timerId = programarNotificacionAviso(aviso);
              if (timerId !== null) {
                timersRef.current.push(timerId);
              }
            }
          }
        }

        if (!cancelado) {
          await refrescarAvisos();
        }
      } catch (error) {
        console.error('Error al inicializar avisos:', error);
      } finally {
        if (!cancelado) {
          setLoading(false);
        }
      }
    }

    inicializar();

    return () => {
      cancelado = true;
      // Limpiar timers programados al desmontar
      timersRef.current.forEach(id => clearTimeout(id));
      timersRef.current = [];
    };
  }, [grupoId, refrescarAvisos]);

  /**
   * Marca un aviso como leído y refresca el estado.
   * @param {string} avisoId
   */
  const marcarLeido = useCallback(async (avisoId) => {
    try {
      await marcarComoLeido(avisoId);
      await refrescarAvisos();
    } catch (error) {
      console.error('Error al marcar aviso como leído:', error);
    }
  }, [refrescarAvisos]);

  /**
   * Elimina un aviso y refresca el estado.
   * @param {string} avisoId
   */
  const eliminar = useCallback(async (avisoId) => {
    try {
      await eliminarAviso(avisoId);
      await refrescarAvisos();
    } catch (error) {
      console.error('Error al eliminar aviso:', error);
    }
  }, [refrescarAvisos]);

  /**
   * Crea un aviso personalizado y refresca el estado.
   * Envía notificación push si la app no está en primer plano.
   * @param {Object} aviso - { titulo, fechaHora, descripcion? }
   * @returns {Promise<string|null>} id del aviso creado o null si falla
   */
  const crearPersonalizado = useCallback(async (aviso) => {
    try {
      const id = await crearAvisoPersonalizado(aviso);
      await refrescarAvisos();

      // Programar notificación push para el aviso creado
      if (verificarSoporteNotificaciones() && id) {
        const avisoCompleto = { ...aviso, id };
        const timerId = programarNotificacionAviso(avisoCompleto);
        if (timerId !== null) {
          timersRef.current.push(timerId);
        }
      }

      return id;
    } catch (error) {
      console.error('Error al crear aviso personalizado:', error);
      return null;
    }
  }, [refrescarAvisos]);

  return {
    avisos,
    noLeidos,
    marcarLeido,
    eliminar,
    crearPersonalizado,
    loading
  };
}
