import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Chalkboard } from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { guardarSesionClaseVivo } from '../services/modoClaseVivoService.js';
import { Temporizador, SelectorAleatorio, PanelPuntos } from '../components/clase-vivo';
import { Toast } from '../components/common';
import styles from './ModoClaseVivoScreen.module.css';

/**
 * Pantalla integrada de Modo Clase en Vivo.
 * Tres zonas: Temporizador (izquierda/arriba), Selector Aleatorio (centro),
 * Panel de Puntos (derecha/abajo).
 * Layout responsive: 3 columnas en desktop (≥768px), vertical en móvil.
 * Al cerrar, guarda todos los registros de la sesión en IndexedDB.
 */
export default function ModoClaseVivoScreen() {
  const { group, students } = useGroupContext();
  const navigate = useNavigate();

  const [estudianteSeleccionado, setEstudianteSeleccionado] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [registrosSesion, setRegistrosSesion] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const sesionGuardadaRef = useRef(false);

  const estudianteIds = students.map((s) => s.id);

  /**
   * Obtiene el nombre de un estudiante por su ID.
   */
  const obtenerNombre = useCallback(
    (id) => {
      const estudiante = students.find((s) => s.id === id);
      return estudiante ? estudiante.nombreCompleto : id;
    },
    [students]
  );

  /**
   * Callback cuando SelectorAleatorio selecciona un estudiante.
   */
  const handleSeleccionado = useCallback((id) => {
    setEstudianteSeleccionado(id);
  }, []);

  /**
   * Callback cuando PanelPuntos registra un punto.
   */
  const handleRegistrarPunto = useCallback((registro) => {
    setRegistrosSesion((prev) => [...prev, registro]);
  }, []);

  /**
   * Guarda la sesión en IndexedDB.
   */
  const guardarSesion = useCallback(async () => {
    if (sesionGuardadaRef.current) return;
    if (!group || registrosSesion.length === 0) return;

    sesionGuardadaRef.current = true;
    setGuardando(true);
    try {
      await guardarSesionClaseVivo(registrosSesion, group.id);
    } catch {
      sesionGuardadaRef.current = false;
      setSaveError('No se pudo guardar la sesión. Tus datos podrían perderse.');
    } finally {
      setGuardando(false);
    }
  }, [group, registrosSesion]);

  /**
   * Cierre explícito: guardar y navegar al inicio.
   */
  const handleCerrar = useCallback(async () => {
    await guardarSesion();
    navigate('/');
  }, [guardarSesion, navigate]);

  // Guardar sesión al desmontar (navegar fuera) o beforeunload
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (registrosSesion.length > 0 && !sesionGuardadaRef.current) {
        // Intentar guardar sincrónicamente no es posible con IndexedDB,
        // pero podemos notificar al usuario
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      // Guardar al desmontar si hay registros pendientes
      if (registrosSesion.length > 0 && !sesionGuardadaRef.current && group) {
        sesionGuardadaRef.current = true;
        guardarSesionClaseVivo(registrosSesion, group.id).catch(() => {
          // Error silencioso al desmontar
        });
      }
    };
  }, [registrosSesion, group]);

  // --- RENDER: Sin grupo seleccionado ---
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <Chalkboard size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            Selecciona un grupo para iniciar el modo clase en vivo.
          </p>
        </div>
      </div>
    );
  }

  // --- RENDER: Sin estudiantes ---
  if (students.length === 0) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <Chalkboard size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            No hay estudiantes registrados en este grupo.
          </p>
        </div>
      </div>
    );
  }

  const nombreSeleccionado = estudianteSeleccionado
    ? obtenerNombre(estudianteSeleccionado)
    : '';

  // --- RENDER: Principal ---
  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>Clase en Vivo</h1>
          <p className={styles.subtitle}>{group.nombre}</p>
        </div>
        <button
          type="button"
          className={styles.closeButton}
          onClick={handleCerrar}
          disabled={guardando}
          aria-label="Cerrar modo clase en vivo"
          title="Cerrar sesión"
        >
          <X size={20} weight="bold" aria-hidden="true" />
          {guardando ? 'Guardando...' : 'Cerrar'}
        </button>
      </header>

      {/* Layout de 3 zonas */}
      <div className={styles.zonas}>
        <div className={styles.zonaTemporizador}>
          <Temporizador duracionInicial={5} />
        </div>

        <div className={styles.zonaSelector}>
          <SelectorAleatorio
            estudianteIds={estudianteIds}
            obtenerNombre={obtenerNombre}
            onSeleccionado={handleSeleccionado}
          />
        </div>

        <div className={styles.zonaPuntos}>
          <PanelPuntos
            estudianteSeleccionado={estudianteSeleccionado}
            nombreEstudiante={nombreSeleccionado}
            historial={registrosSesion}
            onRegistrarPunto={handleRegistrarPunto}
          />
        </div>
      </div>

      {saveError && (
        <Toast message={saveError} variant="error" onDismiss={() => setSaveError(null)} />
      )}
    </div>
  );
}
