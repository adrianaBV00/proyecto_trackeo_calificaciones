import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import PropTypes from 'prop-types';
import {
  ListChecks,
  Plus,
  MagnifyingGlass,
  Copy,
  ArrowLeft,
  Star,
  Eye,
  Play,
  Warning,
} from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { db } from '../data/db.js';
import { GRADOS } from '../data/constants.js';
import {
  obtenerRubricasCatalogo,
  crearRubricaPersonalizada,
  duplicarRubrica,
  aplicarRubrica,
  detectarConflicto,
  calcularCalificacionRubrica,
} from '../services/rubricaService.js';
import { RubricaViewer, RubricaApplicator, RubricaForm } from '../components/rubricas';
import styles from './RubricaScreen.module.css';

const ASIGNATURAS = [
  'Español',
  'Matemáticas',
  'Ciencias Naturales',
  'Historia',
  'Geografía',
  'Formación Cívica y Ética',
  'Educación Artística',
  'Educación Física',
];

/**
 * Pantalla principal de Rúbricas.
 * Permite explorar catálogo, crear personalizadas, duplicar y aplicar a evaluaciones.
 * Requirement 4.1, 4.3, 4.5, 4.6, 4.7, 4.8
 */
export default function RubricaScreen() {
  const { group, students } = useGroupContext();

  // Screen state: catalog | creating | viewing | applying
  const [vista, setVista] = useState('catalog');
  const [rubricaSeleccionada, setRubricaSeleccionada] = useState(null);
  const [evaluacionSeleccionada, setEvaluacionSeleccionada] = useState(null);

  // Filter state
  const [gradoFiltro, setGradoFiltro] = useState(group?.grado || '');
  const [asignaturaFiltro, setAsignaturaFiltro] = useState('');

  // Catalog results
  const [rubricas, setRubricas] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Messages
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Conflict modal
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [conflictData, setConflictData] = useState(null);
  const [pendingAplicacion, setPendingAplicacion] = useState(null);

  // Evaluaciones del grupo activo
  const evaluaciones = useLiveQuery(
    () => {
      if (!group) return [];
      return db.temas
        .where('grupoId')
        .equals(group.id)
        .toArray()
        .then((temas) => {
          const temaIds = temas.map((t) => t.id);
          if (temaIds.length === 0) return [];
          return db.evaluaciones
            .where('temaId')
            .anyOf(temaIds)
            .toArray();
        });
    },
    [group?.id],
    []
  );

  // --- CATALOG SEARCH ---
  const handleBuscarCatalogo = useCallback(async () => {
    if (!gradoFiltro || !asignaturaFiltro) {
      setError('Selecciona un grado y una asignatura para buscar rúbricas.');
      return;
    }
    setError(null);
    setLoadingCatalog(true);
    try {
      const resultado = await obtenerRubricasCatalogo(gradoFiltro, asignaturaFiltro);
      setRubricas(resultado);
      if (resultado.length === 0) {
        setError('No se encontraron rúbricas para la combinación seleccionada.');
      }
    } catch (err) {
      setError(err.message || 'Error al buscar rúbricas del catálogo.');
    } finally {
      setLoadingCatalog(false);
    }
  }, [gradoFiltro, asignaturaFiltro]);

  // --- VIEW RUBRIC ---
  const handleVerRubrica = useCallback((rubrica) => {
    setRubricaSeleccionada(rubrica);
    setVista('viewing');
    setError(null);
  }, []);

  // --- CREATE CUSTOM ---
  const handleCrearPersonalizada = useCallback(async (datos) => {
    setError(null);
    try {
      await crearRubricaPersonalizada(datos);
      setSuccess('Rúbrica personalizada creada exitosamente.');
      setTimeout(() => setSuccess(null), 3000);
      setVista('catalog');
      // Refresh catalog if filters match
      if (gradoFiltro && asignaturaFiltro) {
        const resultado = await obtenerRubricasCatalogo(gradoFiltro, asignaturaFiltro);
        setRubricas(resultado);
      }
    } catch (err) {
      setError(err.message || 'Error al crear la rúbrica personalizada.');
    }
  }, [gradoFiltro, asignaturaFiltro]);

  // --- DUPLICATE ---
  const handleDuplicar = useCallback(async (rubrica) => {
    setError(null);
    try {
      await duplicarRubrica(rubrica.id);
      setSuccess(`Rúbrica "${rubrica.nombre}" duplicada exitosamente.`);
      setTimeout(() => setSuccess(null), 3000);
      // Refresh catalog if filters match
      if (gradoFiltro && asignaturaFiltro) {
        const resultado = await obtenerRubricasCatalogo(gradoFiltro, asignaturaFiltro);
        setRubricas(resultado);
      }
    } catch (err) {
      setError(err.message || 'Error al duplicar la rúbrica.');
    }
  }, [gradoFiltro, asignaturaFiltro]);

  // --- APPLY: Start ---
  const handleIniciarAplicacion = useCallback((rubrica) => {
    if (!evaluaciones || evaluaciones.length === 0) {
      setError('No hay evaluaciones disponibles para aplicar la rúbrica. Crea una evaluación primero.');
      return;
    }
    setRubricaSeleccionada(rubrica);
    setEvaluacionSeleccionada(null);
    setVista('applying');
    setError(null);
  }, [evaluaciones]);

  // --- APPLY: Execute with conflict detection ---
  const handleAplicarRubrica = useCallback(async (estudianteId, selecciones) => {
    if (!rubricaSeleccionada || !evaluacionSeleccionada) {
      setError('Selecciona una evaluación antes de aplicar la rúbrica.');
      return;
    }
    setError(null);

    try {
      // Check conflict before applying
      const conflicto = await detectarConflicto(evaluacionSeleccionada, estudianteId);

      if (conflicto.existe) {
        // Show confirmation modal
        setConflictData(conflicto);
        setPendingAplicacion({ estudianteId, selecciones });
        setShowConflictModal(true);
        return;
      }

      // No conflict, apply directly
      await aplicarRubrica(
        rubricaSeleccionada.id,
        evaluacionSeleccionada,
        estudianteId,
        selecciones
      );

      const calificacion = calcularCalificacionRubrica(selecciones);
      const estudiante = students.find((s) => s.id === estudianteId);
      setSuccess(
        `Calificación ${calificacion} registrada para ${estudiante?.nombreCompleto || 'estudiante'}.`
      );
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al aplicar la rúbrica.');
    }
  }, [rubricaSeleccionada, evaluacionSeleccionada, students]);

  // --- CONFLICT: Confirm overwrite ---
  const handleConfirmarSobreescritura = useCallback(async () => {
    if (!pendingAplicacion || !rubricaSeleccionada || !evaluacionSeleccionada) return;

    setShowConflictModal(false);
    setError(null);

    try {
      await aplicarRubrica(
        rubricaSeleccionada.id,
        evaluacionSeleccionada,
        pendingAplicacion.estudianteId,
        pendingAplicacion.selecciones
      );

      const calificacion = calcularCalificacionRubrica(pendingAplicacion.selecciones);
      const estudiante = students.find((s) => s.id === pendingAplicacion.estudianteId);
      setSuccess(
        `Calificación ${calificacion} registrada para ${estudiante?.nombreCompleto || 'estudiante'} (sobreescrita).`
      );
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Error al sobreescribir la calificación.');
    } finally {
      setConflictData(null);
      setPendingAplicacion(null);
    }
  }, [pendingAplicacion, rubricaSeleccionada, evaluacionSeleccionada, students]);

  const handleCancelarSobreescritura = useCallback(() => {
    setShowConflictModal(false);
    setConflictData(null);
    setPendingAplicacion(null);
  }, []);

  // --- NAVIGATION ---
  const handleVolver = useCallback(() => {
    setVista('catalog');
    setRubricaSeleccionada(null);
    setEvaluacionSeleccionada(null);
    setError(null);
  }, []);

  // --- RENDER: No group selected ---
  if (!group) {
    return (
      <div className={styles.screen}>
        <div className={styles.emptyState}>
          <ListChecks size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            Selecciona un grupo para gestionar las rúbricas.
          </p>
        </div>
      </div>
    );
  }

  // --- RENDER: Creating ---
  if (vista === 'creating') {
    return (
      <div className={styles.screen}>
        <button
          type="button"
          className={styles.backButton}
          onClick={handleVolver}
        >
          <ArrowLeft size={18} weight="bold" />
          Volver al catálogo
        </button>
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
        <RubricaForm
          onGuardar={handleCrearPersonalizada}
          onCancelar={handleVolver}
        />
      </div>
    );
  }

  // --- RENDER: Viewing ---
  if (vista === 'viewing' && rubricaSeleccionada) {
    return (
      <div className={styles.screen}>
        <button
          type="button"
          className={styles.backButton}
          onClick={handleVolver}
        >
          <ArrowLeft size={18} weight="bold" />
          Volver al catálogo
        </button>
        <RubricaViewer rubrica={rubricaSeleccionada} />
        <div className={styles.viewerActions}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => handleIniciarAplicacion(rubricaSeleccionada)}
          >
            <Play size={18} weight="fill" />
            Aplicar a evaluación
          </button>
          <button
            type="button"
            className={styles.actionButtonSecondary}
            onClick={() => handleDuplicar(rubricaSeleccionada)}
          >
            <Copy size={18} weight="regular" />
            Duplicar como personalizada
          </button>
        </div>
      </div>
    );
  }

  // --- RENDER: Applying ---
  if (vista === 'applying' && rubricaSeleccionada) {
    return (
      <div className={styles.screen}>
        <div className={styles.applyingContainer}>
          <div className={styles.applyingHeader}>
            <button
              type="button"
              className={styles.backButton}
              onClick={handleVolver}
            >
              <ArrowLeft size={18} weight="bold" />
              Volver
            </button>
            <h2 className={styles.applyingTitle}>
              Aplicar: {rubricaSeleccionada.nombre}
            </h2>
          </div>

          {/* Evaluation selector */}
          <div className={styles.evaluacionSelector}>
            <label className={styles.filterLabel} htmlFor="select-evaluacion">
              Evaluación
            </label>
            <select
              id="select-evaluacion"
              className={styles.filterSelect}
              value={evaluacionSeleccionada || ''}
              onChange={(e) => setEvaluacionSeleccionada(e.target.value || null)}
            >
              <option value="">Seleccionar evaluación</option>
              {evaluaciones.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.nombre}
                </option>
              ))}
            </select>
          </div>

          {!evaluacionSeleccionada && (
            <p className={styles.infoText}>
              Selecciona una evaluación para aplicar la rúbrica a los estudiantes.
            </p>
          )}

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

          {success && (
            <div className={styles.successBanner} role="status">
              {success}
            </div>
          )}

          {evaluacionSeleccionada && (
            <RubricaApplicator
              rubrica={rubricaSeleccionada}
              estudiantes={students}
              onAplicar={handleAplicarRubrica}
            />
          )}
        </div>

        {/* Conflict Confirmation Modal */}
        {showConflictModal && (
          <div
            className={styles.modalOverlay}
            onClick={handleCancelarSobreescritura}
            role="dialog"
            aria-modal="true"
            aria-labelledby="conflict-modal-title"
          >
            <div
              className={styles.modal}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.modalIconRow}>
                <Warning size={32} weight="fill" className={styles.warningIcon} />
              </div>
              <h3 id="conflict-modal-title" className={styles.modalTitle}>
                Calificación existente
              </h3>
              <p className={styles.modalMessage}>
                Este estudiante ya tiene una calificación de{' '}
                <strong>{conflictData?.calificacion}</strong> en esta evaluación.
                ¿Deseas reemplazarla con el resultado de la rúbrica?
              </p>
              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.modalCancelBtn}
                  onClick={handleCancelarSobreescritura}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={styles.modalConfirmBtn}
                  onClick={handleConfirmarSobreescritura}
                >
                  Reemplazar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- RENDER: Catalog View (default) ---
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>Rúbricas</h1>
          <p className={styles.subtitle}>{group.nombre}</p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => { setVista('creating'); setError(null); }}
          >
            <Plus size={18} weight="bold" />
            Nueva rúbrica
          </button>
        </div>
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

      {/* Success message */}
      {success && (
        <div className={styles.successBanner} role="status">
          {success}
        </div>
      )}

      {/* Filters */}
      <section className={styles.filterSection}>
        <h2 className={styles.sectionTitle}>Catálogo de rúbricas</h2>
        <div className={styles.filterRow}>
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel} htmlFor="filtro-grado">
              Grado
            </label>
            <select
              id="filtro-grado"
              className={styles.filterSelect}
              value={gradoFiltro}
              onChange={(e) => setGradoFiltro(e.target.value)}
            >
              <option value="">Seleccionar grado</option>
              {GRADOS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel} htmlFor="filtro-asignatura">
              Asignatura
            </label>
            <select
              id="filtro-asignatura"
              className={styles.filterSelect}
              value={asignaturaFiltro}
              onChange={(e) => setAsignaturaFiltro(e.target.value)}
            >
              <option value="">Seleccionar asignatura</option>
              {ASIGNATURAS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className={styles.searchButton}
            onClick={handleBuscarCatalogo}
            disabled={!gradoFiltro || !asignaturaFiltro}
            aria-label="Buscar rúbricas"
          >
            <MagnifyingGlass size={18} weight="bold" />
            Buscar
          </button>
        </div>
      </section>

      {/* Loading */}
      {loadingCatalog && (
        <p className={styles.loadingText}>Buscando rúbricas...</p>
      )}

      {/* Results */}
      {!loadingCatalog && rubricas.length > 0 && (
        <section>
          <h2 className={styles.sectionTitle}>
            Resultados ({rubricas.length})
          </h2>
          <div className={styles.rubricasGrid}>
            {rubricas.map((rubrica) => (
              <RubricaCard
                key={rubrica.id}
                rubrica={rubrica}
                onVer={handleVerRubrica}
                onAplicar={handleIniciarAplicacion}
                onDuplicar={handleDuplicar}
              />
            ))}
          </div>
        </section>
      )}

      {/* Empty state when no search done yet */}
      {!loadingCatalog && rubricas.length === 0 && !error && (
        <div className={styles.emptyState}>
          <Star size={40} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>
            Selecciona un grado y asignatura para explorar el catálogo de rúbricas.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Card individual para cada rúbrica en el catálogo.
 */
function RubricaCard({ rubrica, onVer, onAplicar, onDuplicar }) {
  const criteriosCount = rubrica.criterios?.length || 0;

  return (
    <div className={styles.rubricaCard}>
      <div className={styles.rubricaInfo}>
        <h3 className={styles.rubricaNombre}>{rubrica.nombre}</h3>
        <div className={styles.rubricaMeta}>
          <span className={styles.rubricaGrado}>
            {rubrica.grado} — {rubrica.asignatura}
          </span>
          <span className={styles.rubricaCriterios}>
            {criteriosCount} {criteriosCount === 1 ? 'criterio' : 'criterios'}
          </span>
          {rubrica.esPredefinida && (
            <span className={styles.predefinidaBadge}>Catálogo SEP</span>
          )}
          {!rubrica.esPredefinida && (
            <span className={styles.personalizadaBadge}>Personalizada</span>
          )}
        </div>
      </div>
      <div className={styles.rubricaActions}>
        <button
          type="button"
          className={styles.rubricaActionBtn}
          onClick={() => onVer(rubrica)}
          aria-label={`Ver ${rubrica.nombre}`}
          title="Ver detalles"
        >
          <Eye size={16} weight="regular" />
          Ver
        </button>
        <button
          type="button"
          className={`${styles.rubricaActionBtn} ${styles.rubricaActionBtnPrimary}`}
          onClick={() => onAplicar(rubrica)}
          aria-label={`Aplicar ${rubrica.nombre}`}
          title="Aplicar a evaluación"
        >
          <Play size={16} weight="fill" />
          Aplicar
        </button>
        <button
          type="button"
          className={styles.rubricaActionBtn}
          onClick={() => onDuplicar(rubrica)}
          aria-label={`Duplicar ${rubrica.nombre}`}
          title="Duplicar como personalizada"
        >
          <Copy size={16} weight="regular" />
        </button>
      </div>
    </div>
  );
}

RubricaCard.propTypes = {
  rubrica: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nombre: PropTypes.string.isRequired,
    grado: PropTypes.string,
    asignatura: PropTypes.string,
    esPredefinida: PropTypes.bool,
    criterios: PropTypes.array,
  }).isRequired,
  onVer: PropTypes.func.isRequired,
  onAplicar: PropTypes.func.isRequired,
  onDuplicar: PropTypes.func.isRequired,
};
