import { useState, useCallback, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { Plus, PencilSimple, Trash } from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { db } from '../data/db.js';
import { CATEGORIA_STICKER, LIMITS_NUEVOS } from '../data/constants.js';
import { registrarSticker, deshacerSticker, obtenerHistorial } from '../services/conductaService.js';
import { StudentStickerRow, StickerHistory, UndoToast } from '../components/conducta';
import { useUndoAction } from '../hooks/useUndoAction.js';
import { useBAPStatus } from '../hooks/useBAPStatus.js';
import styles from './ConductaScreen.module.css';

/**
 * Tipos de sticker predeterminados que se crean si no existen en la DB.
 */
const DEFAULT_STICKER_TYPES = [
  { id: 'star', nombre: 'Participación positiva', icono: 'star', esPositivo: true, esPredefinido: true, orden: 1 },
  { id: 'thumbsUp', nombre: 'Buena conducta', icono: 'thumbsUp', esPositivo: true, esPredefinido: true, orden: 2 },
  { id: 'warning', nombre: 'Conducta negativa', icono: 'warning', esPositivo: false, esPredefinido: true, orden: 3 },
  { id: 'handWaving', nombre: 'Participación voluntaria', icono: 'handWaving', esPositivo: true, esPredefinido: true, orden: 4 },
];

/**
 * Pantalla de registro rápido de conducta y participación.
 * Muestra la lista de estudiantes del grupo activo con botones de sticker
 * para registrar eventos con un solo toque (<300ms, sin formularios).
 */
export default function ConductaScreen() {
  const { group, students } = useGroupContext();
  const navigate = useNavigate();
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);
  const [error, setError] = useState(null);

  // Estado para gestión de tipos de sticker
  const [showStickerManager, setShowStickerManager] = useState(false);
  const [editingSticker, setEditingSticker] = useState(null);
  const [newStickerName, setNewStickerName] = useState('');

  // BAP status for students in the group
  const estudianteIds = students.map(s => s.id);
  const bapMap = useBAPStatus(estudianteIds);

  // Hook de deshacer
  const { showUndo, triggerUndo, cancelUndo } = useUndoAction(
    async (registroId) => {
      try {
        await deshacerSticker(registroId);
      } catch {
        setError('No se pudo deshacer el registro. Intente nuevamente.');
      }
    },
    LIMITS_NUEVOS.UNDO_TIMEOUT_MS
  );

  // Cargar tipos de sticker desde la DB (reactivo)
  const tiposSticker = useLiveQuery(
    () => db.tiposSticker.orderBy('orden').toArray(),
    [],
    []
  );

  // Inicializar tipos de sticker predeterminados si no existen
  useEffect(() => {
    async function initDefaults() {
      try {
        const count = await db.tiposSticker.count();
        if (count === 0) {
          await db.tiposSticker.bulkAdd(DEFAULT_STICKER_TYPES);
        }
      } catch (err) {
        console.warn('Error al inicializar tipos de sticker:', err);
      }
    }
    initDefaults();
  }, []);

  // Contadores diarios (reactivos)
  const hoy = new Date().toISOString().split('T')[0];
  const contadoresDia = useLiveQuery(
    async () => {
      if (!group || students.length === 0) return {};

      const registros = await db.conductaRegistros
        .where('[grupoId+fechaHora]')
        .between([group.id, hoy], [group.id, hoy + '\uffff'], true, true)
        .toArray();

      const contadores = {};
      for (const student of students) {
        contadores[student.id] = { positivos: 0, negativos: 0 };
      }

      for (const reg of registros) {
        if (contadores[reg.estudianteId]) {
          if (reg.esPositivo) {
            contadores[reg.estudianteId].positivos++;
          } else {
            contadores[reg.estudianteId].negativos++;
          }
        }
      }

      return contadores;
    },
    [group?.id, students, hoy],
    {}
  );

  // Manejar clic en sticker
  const handleStickerClick = useCallback(async (estudianteId, tipo) => {
    if (!group) return;
    setError(null);

    const categoria = tipo.esPositivo
      ? CATEGORIA_STICKER[1] // participacion para positivos por defecto
      : CATEGORIA_STICKER[0]; // conducta para negativos por defecto

    try {
      const registroId = await registrarSticker({
        estudianteId,
        grupoId: group.id,
        tipoSticker: tipo.id,
        categoria,
      });
      triggerUndo(registroId);
    } catch (err) {
      setError(err.message || 'No se pudo registrar el sticker. Intente nuevamente.');
    }
  }, [group, triggerUndo]);

  // Manejar selección de estudiante para ver historial
  const handleSelectStudent = useCallback(async (estudiante) => {
    if (selectedStudent?.id === estudiante.id) {
      setSelectedStudent(null);
      setHistorial([]);
      return;
    }

    setSelectedStudent(estudiante);
    setLoadingHistorial(true);
    try {
      const hist = await obtenerHistorial(estudiante.id, LIMITS_NUEVOS.MAX_HISTORIAL_CONDUCTA_DIAS);
      setHistorial(hist);
    } catch {
      setError('No se pudo cargar el historial. Intente nuevamente.');
      setHistorial([]);
    } finally {
      setLoadingHistorial(false);
    }
  }, [selectedStudent]);

  // Gestión de tipos de sticker - Agregar
  const handleAddStickerType = useCallback(async () => {
    if (!newStickerName.trim()) return;
    if (tiposSticker.length >= LIMITS_NUEVOS.MAX_STICKER_TYPES) {
      setError(`No se pueden agregar más de ${LIMITS_NUEVOS.MAX_STICKER_TYPES} tipos de sticker.`);
      return;
    }

    try {
      const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
      const maxOrden = tiposSticker.reduce((max, t) => Math.max(max, t.orden || 0), 0);
      await db.tiposSticker.add({
        id,
        nombre: newStickerName.trim(),
        icono: 'star',
        esPositivo: true,
        esPredefinido: false,
        orden: maxOrden + 1,
      });
      setNewStickerName('');
    } catch {
      setError('No se pudo agregar el tipo de sticker. Intente nuevamente.');
    }
  }, [newStickerName, tiposSticker]);

  // Gestión de tipos de sticker - Renombrar
  const handleRenameSticker = useCallback(async (stickerId, nuevoNombre) => {
    if (!nuevoNombre.trim()) return;
    try {
      await db.tiposSticker.update(stickerId, { nombre: nuevoNombre.trim() });
      setEditingSticker(null);
    } catch {
      setError('No se pudo renombrar el sticker. Intente nuevamente.');
    }
  }, []);

  // Gestión de tipos de sticker - Eliminar
  const handleDeleteSticker = useCallback(async (stickerId) => {
    try {
      await db.tiposSticker.delete(stickerId);
    } catch {
      setError('No se pudo eliminar el tipo de sticker. Intente nuevamente.');
    }
  }, []);

  // Sin grupo activo
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>
            Selecciona un grupo para registrar conducta y participación.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>Conducta y Participación</h1>
          <p className={styles.subtitle}>{group.nombre} — {hoy}</p>
        </div>
        <button
          type="button"
          className={styles.manageButton}
          onClick={() => setShowStickerManager(!showStickerManager)}
          aria-label="Gestionar tipos de sticker"
        >
          <PencilSimple size={18} weight="regular" />
          <span>Stickers</span>
        </button>
      </header>

      {/* Error message */}
      {error && (
        <div className={styles.errorBanner} role="alert">
          <span>{error}</span>
          <button
            type="button"
            className={styles.errorDismiss}
            onClick={() => setError(null)}
            aria-label="Cerrar error"
          >
            ×
          </button>
        </div>
      )}

      {/* Sticker type manager */}
      {showStickerManager && (
        <section className={styles.stickerManager} aria-label="Gestión de tipos de sticker">
          <h2 className={styles.managerTitle}>Tipos de sticker ({tiposSticker.length}/{LIMITS_NUEVOS.MAX_STICKER_TYPES})</h2>
          <ul className={styles.stickerList}>
            {tiposSticker.map((tipo) => (
              <li key={tipo.id} className={styles.stickerItem}>
                {editingSticker === tipo.id ? (
                  <form
                    className={styles.editForm}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const input = e.target.elements.stickerName;
                      handleRenameSticker(tipo.id, input.value);
                    }}
                  >
                    <input
                      name="stickerName"
                      type="text"
                      defaultValue={tipo.nombre}
                      className={styles.editInput}
                      autoFocus
                      maxLength={50}
                    />
                    <button type="submit" className={styles.editSave}>Guardar</button>
                    <button type="button" className={styles.editCancel} onClick={() => setEditingSticker(null)}>Cancelar</button>
                  </form>
                ) : (
                  <>
                    <span className={`${styles.stickerBadge} ${tipo.esPositivo ? styles.positivo : styles.negativo}`}>
                      {tipo.esPositivo ? '+' : '−'}
                    </span>
                    <span className={styles.stickerName}>{tipo.nombre}</span>
                    <div className={styles.stickerActions}>
                      <button
                        type="button"
                        className={styles.stickerActionBtn}
                        onClick={() => setEditingSticker(tipo.id)}
                        aria-label={`Renombrar ${tipo.nombre}`}
                      >
                        <PencilSimple size={14} weight="regular" />
                      </button>
                      {!tipo.esPredefinido && (
                        <button
                          type="button"
                          className={styles.stickerActionBtn}
                          onClick={() => handleDeleteSticker(tipo.id)}
                          aria-label={`Eliminar ${tipo.nombre}`}
                        >
                          <Trash size={14} weight="regular" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>

          {tiposSticker.length < LIMITS_NUEVOS.MAX_STICKER_TYPES && (
            <form
              className={styles.addForm}
              onSubmit={(e) => {
                e.preventDefault();
                handleAddStickerType();
              }}
            >
              <input
                type="text"
                className={styles.addInput}
                placeholder="Nombre del nuevo sticker..."
                value={newStickerName}
                onChange={(e) => setNewStickerName(e.target.value)}
                maxLength={50}
              />
              <button
                type="submit"
                className={styles.addButton}
                disabled={!newStickerName.trim()}
                aria-label="Agregar tipo de sticker"
              >
                <Plus size={16} weight="bold" />
                Agregar
              </button>
            </form>
          )}
        </section>
      )}

      {/* Main content: student list + optional history panel */}
      <div className={styles.mainContent}>
        {/* Student list */}
        <section className={styles.studentList} aria-label="Lista de estudiantes">
          {students.length === 0 ? (
            <p className={styles.emptyText}>No hay estudiantes en este grupo.</p>
          ) : (
            students.map((estudiante) => (
              <div
                key={estudiante.id}
                className={`${styles.studentWrapper} ${selectedStudent?.id === estudiante.id ? styles.studentSelected : ''}`}
                onClick={() => handleSelectStudent(estudiante)}
                role="button"
                tabIndex={0}
                aria-label={`Seleccionar a ${estudiante.nombreCompleto}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectStudent(estudiante);
                  }
                }}
              >
                <StudentStickerRow
                  estudiante={estudiante}
                  contadores={contadoresDia[estudiante.id] || { positivos: 0, negativos: 0 }}
                  onStickerClick={handleStickerClick}
                  tiposSticker={tiposSticker}
                  bapActivas={bapMap[estudiante.id] || 0}
                  onBAPClick={() => navigate(`/bap/${estudiante.id}`)}
                />
              </div>
            ))
          )}
        </section>

        {/* History panel */}
        {selectedStudent && (
          <aside className={styles.historyPanel} aria-label={`Historial de ${selectedStudent.nombreCompleto}`}>
            <div className={styles.historyHeader}>
              <h2 className={styles.historyTitle}>{selectedStudent.nombreCompleto}</h2>
              <button
                type="button"
                className={styles.historyClose}
                onClick={() => {
                  setSelectedStudent(null);
                  setHistorial([]);
                }}
                aria-label="Cerrar historial"
              >
                ×
              </button>
            </div>
            {loadingHistorial ? (
              <p className={styles.loadingText}>Cargando historial...</p>
            ) : (
              <StickerHistory historial={historial} />
            )}
          </aside>
        )}
      </div>

      {/* Undo toast */}
      <UndoToast
        visible={showUndo}
        message="Sticker registrado"
        onUndo={cancelUndo}
        onDismiss={() => {}}
      />
    </div>
  );
}
