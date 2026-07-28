import { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { NoteBlank, X, FloppyDisk, Trash, Funnel } from '@phosphor-icons/react';
import {
  crearNota,
  actualizarNota,
  eliminarNota,
  obtenerNotasPorEstudiante,
  obtenerNotasPorTema,
  obtenerNotasPorFecha,
} from '../../services/notasService.js';
import styles from './NotaRapida.module.css';

const MAX_CHARS = 200;

/**
 * Componente de notas rápidas por alumno.
 * Permite crear, ver timeline, filtrar y eliminar notas.
 * Se usa como modal/popover desde la fila de asistencia o perfil del alumno.
 *
 * @param {Object} props
 * @param {string} props.estudianteId - ID del estudiante
 * @param {string} props.grupoId - ID del grupo
 * @param {string} props.nombreEstudiante - Nombre para mostrar
 * @param {Array} [props.temas] - Lista de temas del grupo para filtrar
 * @param {boolean} [props.visible] - Si el popover está visible
 * @param {Function} [props.onClose] - Callback al cerrar
 * @param {string} [props.mode] - 'popover' (desde asistencia) o 'timeline' (perfil)
 */
export default function NotaRapida({
  estudianteId,
  grupoId,
  nombreEstudiante,
  temas = [],
  visible = true,
  onClose,
  mode = 'popover',
}) {
  const [notas, setNotas] = useState([]);
  const [texto, setTexto] = useState('');
  const [temaId, setTemaId] = useState('');
  const [loading, setLoading] = useState(false);
  const [filtroTema, setFiltroTema] = useState('');
  const [filtroFechaInicio, setFiltroFechaInicio] = useState('');
  const [filtroFechaFin, setFiltroFechaFin] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editTexto, setEditTexto] = useState('');

  const cargarNotas = useCallback(async () => {
    try {
      setLoading(true);
      let result;

      if (filtroTema) {
        result = await obtenerNotasPorTema(estudianteId, filtroTema);
      } else if (filtroFechaInicio && filtroFechaFin) {
        result = await obtenerNotasPorFecha(estudianteId, filtroFechaInicio, filtroFechaFin);
      } else {
        result = await obtenerNotasPorEstudiante(estudianteId);
      }

      setNotas(result);
    } catch (err) {
      console.error('Error al cargar notas:', err);
    } finally {
      setLoading(false);
    }
  }, [estudianteId, filtroTema, filtroFechaInicio, filtroFechaFin]);

  useEffect(() => {
    if (visible && estudianteId) {
      cargarNotas();
    }
  }, [visible, estudianteId, cargarNotas]);

  const handleGuardar = async () => {
    if (!texto.trim()) return;

    try {
      const hoy = new Date().toISOString().substring(0, 10);
      await crearNota({
        estudianteId,
        grupoId,
        fecha: hoy,
        texto: texto.trim(),
        temaId: temaId || undefined,
      });
      setTexto('');
      setTemaId('');
      await cargarNotas();
    } catch (err) {
      console.error('Error al guardar nota:', err);
    }
  };

  const handleEliminar = async (id) => {
    try {
      await eliminarNota(id);
      await cargarNotas();
    } catch (err) {
      console.error('Error al eliminar nota:', err);
    }
  };

  const handleEditarGuardar = async (id) => {
    if (!editTexto.trim()) return;
    try {
      await actualizarNota(id, editTexto.trim());
      setEditingId(null);
      setEditTexto('');
      await cargarNotas();
    } catch (err) {
      console.error('Error al actualizar nota:', err);
    }
  };

  const startEditing = (nota) => {
    setEditingId(nota.id);
    setEditTexto(nota.texto);
  };

  const limpiarFiltros = () => {
    setFiltroTema('');
    setFiltroFechaInicio('');
    setFiltroFechaFin('');
  };

  const formatFecha = (fecha) => {
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(fecha + 'T12:00:00').toLocaleDateString('es-MX', options);
  };

  const getNombreTema = (id) => {
    const tema = temas.find((t) => t.id === id);
    return tema ? tema.nombre : '';
  };

  if (!visible) return null;

  const containerClass = mode === 'timeline' ? styles.timelineContainer : styles.popoverContainer;

  return (
    <>
      {mode === 'popover' && (
        <div className={styles.overlay} onClick={onClose} aria-hidden="true" />
      )}
      <div className={containerClass} role="dialog" aria-label={`Notas de ${nombreEstudiante}`}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <NoteBlank size={20} weight="regular" aria-hidden="true" />
          <span>
            {mode === 'timeline' ? 'Historial de notas' : 'Nota rápida'}
            {nombreEstudiante && ` — ${nombreEstudiante}`}
          </span>
        </div>
        {onClose && (
          <button className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
            <X size={18} weight="bold" />
          </button>
        )}
      </div>

      {/* Form para nueva nota */}
      <div className={styles.formSection}>
        <textarea
          className={styles.textarea}
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, MAX_CHARS))}
          placeholder="Escribe una nota rápida..."
          maxLength={MAX_CHARS}
          rows={3}
          aria-label="Texto de la nota"
        />
        <div className={styles.formFooter}>
          <span className={styles.charCount}>
            {texto.length}/{MAX_CHARS}
          </span>
          {temas.length > 0 && (
            <select
              className={styles.temaSelect}
              value={temaId}
              onChange={(e) => setTemaId(e.target.value)}
              aria-label="Tema asociado"
            >
              <option value="">Sin tema</option>
              {temas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          )}
          <button
            className={styles.saveBtn}
            onClick={handleGuardar}
            disabled={!texto.trim()}
            aria-label="Guardar nota"
          >
            <FloppyDisk size={16} weight="bold" />
            Guardar
          </button>
        </div>
      </div>

      {/* Filtros (solo en modo timeline) */}
      {mode === 'timeline' && (
        <div className={styles.filterSection}>
          <button
            className={styles.filterToggle}
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
          >
            <Funnel size={16} weight="regular" />
            Filtrar
          </button>

          {showFilters && (
            <div className={styles.filterControls}>
              {temas.length > 0 && (
                <select
                  className={styles.filterSelect}
                  value={filtroTema}
                  onChange={(e) => {
                    setFiltroTema(e.target.value);
                    setFiltroFechaInicio('');
                    setFiltroFechaFin('');
                  }}
                  aria-label="Filtrar por tema"
                >
                  <option value="">Todos los temas</option>
                  {temas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              )}
              <div className={styles.dateFilters}>
                <input
                  type="date"
                  className={styles.dateInput}
                  value={filtroFechaInicio}
                  onChange={(e) => {
                    setFiltroFechaInicio(e.target.value);
                    setFiltroTema('');
                  }}
                  aria-label="Fecha inicio"
                />
                <input
                  type="date"
                  className={styles.dateInput}
                  value={filtroFechaFin}
                  onChange={(e) => {
                    setFiltroFechaFin(e.target.value);
                    setFiltroTema('');
                  }}
                  aria-label="Fecha fin"
                />
              </div>
              {(filtroTema || filtroFechaInicio || filtroFechaFin) && (
                <button className={styles.clearFilterBtn} onClick={limpiarFiltros}>
                  Limpiar filtros
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Timeline de notas */}
      <div className={styles.timeline} role="list" aria-label="Notas del alumno">
        {loading && <p className={styles.loadingText}>Cargando notas...</p>}
        {!loading && notas.length === 0 && (
          <p className={styles.emptyText}>No hay notas registradas.</p>
        )}
        {!loading &&
          notas.map((nota) => (
            <div key={nota.id} className={styles.notaItem} role="listitem">
              <div className={styles.notaHeader}>
                <span className={styles.notaFecha}>{formatFecha(nota.fecha)}</span>
                {nota.temaId && (
                  <span className={styles.notaTema}>{getNombreTema(nota.temaId)}</span>
                )}
              </div>

              {editingId === nota.id ? (
                <div className={styles.editSection}>
                  <textarea
                    className={styles.editTextarea}
                    value={editTexto}
                    onChange={(e) => setEditTexto(e.target.value.slice(0, MAX_CHARS))}
                    maxLength={MAX_CHARS}
                    rows={2}
                  />
                  <div className={styles.editActions}>
                    <button
                      className={styles.editSaveBtn}
                      onClick={() => handleEditarGuardar(nota.id)}
                      disabled={!editTexto.trim()}
                    >
                      Guardar
                    </button>
                    <button
                      className={styles.editCancelBtn}
                      onClick={() => setEditingId(null)}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  className={styles.notaTexto}
                  onClick={() => startEditing(nota)}
                  title="Clic para editar"
                >
                  {nota.texto}
                </p>
              )}

              <button
                className={styles.deleteBtn}
                onClick={() => handleEliminar(nota.id)}
                aria-label="Eliminar nota"
              >
                <Trash size={14} weight="regular" />
              </button>
            </div>
          ))}
      </div>
    </div>
    </>
  );
}

NotaRapida.propTypes = {
  estudianteId: PropTypes.string.isRequired,
  grupoId: PropTypes.string.isRequired,
  nombreEstudiante: PropTypes.string,
  temas: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ),
  visible: PropTypes.bool,
  onClose: PropTypes.func,
  mode: PropTypes.oneOf(['popover', 'timeline']),
};
