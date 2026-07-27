import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, UsersThree, PencilSimple, Trash, FileArrowUp, FloppyDisk, Eye } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { getGroups, getStudentCount, createGroup, updateGroup, deleteGroup } from '../../services/groupService';
import { getCiclosEscolares } from '../../services/cicloEscolarService';
import { getPonderaciones, savePonderaciones } from '../../services/ponderacionService';
import { db } from '../../data/db';
import { LIMITS } from '../../data/constants';
import { ConfirmDialog, Toast } from '../common';
import { formatCicloLabel } from './SeccionCicloEscolar';
import ImportarEstudiantes from './ImportarEstudiantes';
import styles from './SeccionGrupos.module.css';

/**
 * Sección Grupos del Centro de Configuración.
 * Muestra lista de grupos activos con CRUD completo (crear, editar, eliminar).
 * Cuando un grupo está expandido, muestra:
 * - Conteo de alumnos con botón "Ver alumnos"
 * - Editor de ponderaciones inline (por asignatura y periodo)
 * - Importar estudiantes
 */
export default function SeccionGrupos() {
  const [grupos, setGrupos] = useState([]);
  const [ciclos, setCiclos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showImport, setShowImport] = useState(null);
  const [toast, setToast] = useState(null);

  // Edit/delete state
  const [editingGroup, setEditingGroup] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteStudentCount, setDeleteStudentCount] = useState(0);
  const [actionLoading, setActionLoading] = useState(false);

  // Form state
  const [formGrado, setFormGrado] = useState('');
  const [formNombre, setFormNombre] = useState('');
  const [formCicloId, setFormCicloId] = useState('');
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      try {
        if (!cancelled) setLoading(true);
        const [gruposData, ciclosData] = await Promise.all([
          getGroups(),
          getCiclosEscolares(),
        ]);

        const gruposEnriched = await Promise.all(
          gruposData.map(async (grupo) => {
            const studentCount = await getStudentCount(grupo.id);
            const ciclo = ciclosData.find(c => c.id === grupo.cicloEscolarId);
            return { ...grupo, studentCount, ciclo };
          })
        );

        if (!cancelled) {
          setGrupos(gruposEnriched);
          setCiclos(ciclosData);
        }
      } catch {
        if (!cancelled) setError('Error al cargar los grupos');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [refreshKey]);

  function reload() {
    setRefreshKey(k => k + 1);
  }

  // --- Create form handlers ---
  function handleShowForm() {
    setEditingGroup(null);
    setShowForm(true);
    setFormGrado('');
    setFormNombre('');
    setFormCicloId('');
    setFormError('');
  }

  function handleEditGroup(grupo) {
    // Pre-fill form for editing
    setEditingGroup(grupo);
    setFormGrado(grupo.grado.replace('°', ''));
    setFormNombre(grupo.nombre);
    setFormCicloId(grupo.cicloEscolarId ? String(grupo.cicloEscolarId) : '');
    setFormError('');
    setShowForm(true);
  }

  function handleCancelForm() {
    setShowForm(false);
    setEditingGroup(null);
    setFormError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    const gradoNum = parseInt(formGrado, 10);
    if (!gradoNum || gradoNum < 1 || gradoNum > 6) {
      setFormError('El grado debe ser un número entre 1 y 6');
      return;
    }

    const nombreTrimmed = formNombre.trim();
    if (!nombreTrimmed) {
      setFormError('El nombre del grupo es requerido');
      return;
    }
    if (nombreTrimmed.length > LIMITS.MAX_GROUP_NAME_LENGTH) {
      setFormError(`El nombre no puede exceder ${LIMITS.MAX_GROUP_NAME_LENGTH} caracteres`);
      return;
    }

    if (!formCicloId) {
      setFormError('Debes seleccionar un ciclo escolar');
      return;
    }

    const gradoStr = `${gradoNum}°`;

    // Check duplicate (excluding current editing group)
    const duplicado = grupos.find(
      g =>
        g.grado === gradoStr &&
        g.nombre.toLowerCase() === nombreTrimmed.toLowerCase() &&
        g.cicloEscolarId === Number(formCicloId) &&
        g.id !== editingGroup?.id
    );

    if (duplicado) {
      setFormError('Ya existe un grupo con esa combinación de grado, nombre y ciclo');
      return;
    }

    try {
      setFormLoading(true);
      if (editingGroup) {
        await updateGroup(editingGroup.id, {
          nombre: nombreTrimmed,
          grado: gradoStr,
        });
        // Update cicloEscolarId directly
        await db.grupos.update(editingGroup.id, { cicloEscolarId: Number(formCicloId) });
        setToast({ message: 'Grupo actualizado correctamente', variant: 'success' });
      } else {
        await createGroup({
          nombre: nombreTrimmed,
          grado: gradoStr,
          cicloEscolarId: Number(formCicloId),
        });
        setToast({ message: 'Grupo creado correctamente', variant: 'success' });
      }
      setShowForm(false);
      setEditingGroup(null);
      reload();
    } catch (err) {
      setFormError(err.message || 'Error al guardar el grupo');
    } finally {
      setFormLoading(false);
    }
  }

  // --- Delete handlers ---
  async function handleDeleteRequest(grupo) {
    setDeleteTarget(grupo);
    setDeleteStudentCount(grupo.studentCount || 0);
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    try {
      setActionLoading(true);
      await deleteGroup(deleteTarget.id);
      setToast({ message: 'Grupo eliminado correctamente', variant: 'success' });
      setDeleteTarget(null);
      if (selectedGroup?.id === deleteTarget.id) {
        setSelectedGroup(null);
      }
      reload();
    } catch (err) {
      setToast({ message: err.message || 'Error al eliminar el grupo', variant: 'error' });
    } finally {
      setActionLoading(false);
    }
  }

  function handleSelectGroup(grupo) {
    setSelectedGroup(selectedGroup?.id === grupo.id ? null : grupo);
  }

  if (loading) {
    return <p className={styles.loadingText}>Cargando grupos...</p>;
  }

  return (
    <div className={styles.container}>
      {error && <p className={styles.errorMessage}>{error}</p>}

      {/* Header with create button */}
      <div className={styles.headerActions}>
        <span className={styles.groupCount}>
          {grupos.length} {grupos.length === 1 ? 'grupo' : 'grupos'}
        </span>
        <button
          type="button"
          className={styles.btnCrear}
          onClick={handleShowForm}
          aria-label="Crear nuevo grupo"
        >
          <Plus size={18} weight="regular" />
          Crear nuevo grupo
        </button>
      </div>

      {/* Creation / Edit form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleSubmit} aria-label={editingGroup ? 'Formulario de edición de grupo' : 'Formulario de creación de grupo'}>
          <h4 className={styles.formTitle}>{editingGroup ? 'Editar grupo' : 'Nuevo grupo'}</h4>
          <div className={styles.formRow}>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="grupo-grado">Grado</label>
              <select
                id="grupo-grado"
                className={styles.select}
                value={formGrado}
                onChange={(e) => setFormGrado(e.target.value)}
                disabled={formLoading}
              >
                <option value="">Seleccionar</option>
                {[1, 2, 3, 4, 5, 6].map(g => (
                  <option key={g} value={g}>{g}°</option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="grupo-nombre">Nombre</label>
              <input
                id="grupo-nombre"
                type="text"
                className={styles.input}
                value={formNombre}
                onChange={(e) => setFormNombre(e.target.value)}
                placeholder="Ej: A, B, Matutino"
                maxLength={LIMITS.MAX_GROUP_NAME_LENGTH}
                disabled={formLoading}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="grupo-ciclo">Ciclo Escolar</label>
              <select
                id="grupo-ciclo"
                className={styles.select}
                value={formCicloId}
                onChange={(e) => setFormCicloId(e.target.value)}
                disabled={formLoading}
              >
                <option value="">Seleccionar ciclo</option>
                {ciclos.map(ciclo => (
                  <option key={ciclo.id} value={ciclo.id}>
                    {formatCicloLabel(ciclo.fechaInicio, ciclo.fechaFin)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formError && <p className={styles.formErrorText}>{formError}</p>}

          <div className={styles.formActions}>
            <button
              type="submit"
              className={styles.btnSubmit}
              disabled={formLoading}
            >
              {formLoading ? 'Guardando...' : (editingGroup ? 'Guardar cambios' : 'Crear grupo')}
            </button>
            <button
              type="button"
              className={styles.btnCancel}
              onClick={handleCancelForm}
              disabled={formLoading}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Group list */}
      {grupos.length === 0 ? (
        <div className={styles.emptyState}>
          <UsersThree size={48} weight="regular" className={styles.emptyIcon} />
          <p className={styles.emptyText}>No hay grupos registrados aún.</p>
        </div>
      ) : (
        <ul className={styles.list} aria-label="Lista de grupos">
          {grupos.map(grupo => (
            <li key={grupo.id} className={styles.listItem}>
              <button
                type="button"
                className={styles.groupCard}
                onClick={() => handleSelectGroup(grupo)}
                aria-expanded={selectedGroup?.id === grupo.id}
                aria-label={`Ver detalle de ${grupo.grado} ${grupo.nombre}`}
              >
                <div className={styles.groupInfo}>
                  <span className={styles.gradoBadge}>{grupo.grado}</span>
                  <span className={styles.groupName}>{grupo.nombre}</span>
                </div>
                <div className={styles.groupMeta}>
                  <span className={styles.studentCount}>
                    {grupo.studentCount} {grupo.studentCount === 1 ? 'alumno' : 'alumnos'}
                  </span>
                  <span className={styles.cicloLabel}>
                    {grupo.ciclo
                      ? formatCicloLabel(grupo.ciclo.fechaInicio, grupo.ciclo.fechaFin)
                      : 'Sin ciclo asignado'}
                  </span>
                </div>
              </button>

              {/* Group detail panel - expanded */}
              {selectedGroup?.id === grupo.id && (
                <GroupDetailPanel
                  grupo={grupo}
                  onEdit={() => handleEditGroup(grupo)}
                  onDelete={() => handleDeleteRequest(grupo)}
                  showImport={showImport}
                  setShowImport={setShowImport}
                  reload={reload}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Delete confirmation dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar grupo"
        message={
          <span>
            ¿Estás seguro de eliminar el grupo{' '}
            <strong>{deleteTarget?.nombre}</strong>?
            {deleteStudentCount > 0 && (
              <>
                <br /><br />
                Este grupo tiene{' '}
                <strong>{deleteStudentCount} {deleteStudentCount === 1 ? 'estudiante' : 'estudiantes'}</strong>{' '}
                que serán afectados.
              </>
            )}
          </span>
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        variant="danger"
        loading={actionLoading}
      />

      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}

/**
 * Panel de detalle de grupo expandido.
 * Incluye: acciones (editar/eliminar), alumnos, ponderaciones inline, importar.
 */
function GroupDetailPanel({ grupo, onEdit, onDelete, showImport, setShowImport, reload }) {
  const navigate = useNavigate();

  return (
    <div className={styles.detailPanel}>
      {/* Action buttons */}
      <div className={styles.detailActions}>
        <button
          type="button"
          className={styles.btnAction}
          onClick={onEdit}
          aria-label={`Editar ${grupo.grado} ${grupo.nombre}`}
        >
          <PencilSimple size={16} weight="regular" />
          Editar
        </button>
        <button
          type="button"
          className={`${styles.btnAction} ${styles.btnActionDanger}`}
          onClick={onDelete}
          aria-label={`Eliminar ${grupo.grado} ${grupo.nombre}`}
        >
          <Trash size={16} weight="regular" />
          Eliminar
        </button>
      </div>

      {/* Student count + view link */}
      <div className={styles.studentSection}>
        <span className={styles.studentInfo}>
          {grupo.studentCount} {grupo.studentCount === 1 ? 'alumno' : 'alumnos'} en este grupo
        </span>
        <button
          type="button"
          className={styles.btnViewStudents}
          onClick={() => navigate(`/grupos/${grupo.id}/alumnos`)}
          aria-label={`Ver alumnos de ${grupo.grado} ${grupo.nombre}`}
        >
          <Eye size={16} weight="regular" />
          Ver alumnos
        </button>
      </div>

      {/* Ponderaciones inline */}
      <PonderacionesInline grupoId={grupo.id} />

      {/* Import students */}
      <div className={styles.importSection}>
        {showImport === grupo.id ? (
          <ImportarEstudiantesWrapper
            groupId={grupo.id}
            onImportComplete={() => {
              setShowImport(null);
              reload();
            }}
            onCancel={() => setShowImport(null)}
          />
        ) : (
          <button
            type="button"
            className={styles.btnImport}
            onClick={() => setShowImport(grupo.id)}
            aria-label={`Importar estudiantes a ${grupo.grado} ${grupo.nombre}`}
          >
            <FileArrowUp size={18} weight="regular" />
            Importar estudiantes
          </button>
        )}
      </div>
    </div>
  );
}

GroupDetailPanel.propTypes = {
  grupo: PropTypes.object.isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  showImport: PropTypes.string,
  setShowImport: PropTypes.func.isRequired,
  reload: PropTypes.func.isRequired,
};

/**
 * Editor de ponderaciones inline dentro del grupo expandido.
 * Muestra selector de asignatura + periodo + editor de pesos por área.
 */
function PonderacionesInline({ grupoId }) {
  const [selectedAsignatura, setSelectedAsignatura] = useState('');
  const [selectedPeriodo, setSelectedPeriodo] = useState('');
  const [localPesos, setLocalPesos] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Reactive queries
  const asignaturas = useLiveQuery(() => db.asignaturas.toArray(), []) ?? [];
  const areas = useLiveQuery(() => db.areasEvaluacion.toArray(), []) ?? [];
  const periodos = useLiveQuery(() => db.periodosGlobales.toArray(), []) ?? [];

  // Load existing ponderaciones when selection changes
  useEffect(() => {
    if (!selectedAsignatura || !selectedPeriodo) return;

    let cancelled = false;
    async function loadPesos() {
      setLoading(true);
      setError('');
      setSuccessMsg('');
      try {
        const existingPesos = await getPonderaciones(
          String(selectedAsignatura),
          Number(selectedPeriodo)
        );
        if (cancelled) return;

        const pesoMap = {};
        for (const area of areas) {
          pesoMap[String(area.id)] = 0;
        }
        for (const p of existingPesos) {
          pesoMap[String(p.areaId)] = p.peso;
        }
        setLocalPesos(pesoMap);
      } catch {
        if (!cancelled) setError('Error al cargar ponderaciones');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPesos();
    return () => { cancelled = true; };
  }, [selectedAsignatura, selectedPeriodo, areas]);

  const suma = useMemo(() => {
    return Object.values(localPesos).reduce((acc, val) => acc + (Number(val) || 0), 0);
  }, [localPesos]);

  const sumaValida = suma === 100;

  function handlePesoChange(areaId, value) {
    const numValue = value === '' ? 0 : Math.max(0, Math.min(100, parseInt(value, 10) || 0));
    setLocalPesos(prev => ({ ...prev, [String(areaId)]: numValue }));
    setError('');
    setSuccessMsg('');
  }

  async function handleGuardar() {
    if (!sumaValida) {
      setError('La suma de ponderaciones debe ser exactamente 100%');
      return;
    }
    if (!selectedAsignatura || !selectedPeriodo) {
      setError('Debe seleccionar asignatura y periodo');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const pesosArray = areas.map(area => ({
        areaId: String(area.id),
        peso: localPesos[String(area.id)] || 0
      }));
      await savePonderaciones(String(selectedAsignatura), Number(selectedPeriodo), pesosArray);
      setSuccessMsg('Ponderaciones guardadas correctamente');
    } catch (saveErr) {
      setError(saveErr.message || 'Error al guardar ponderaciones');
    } finally {
      setLoading(false);
    }
  }

  const showEditor = selectedAsignatura && selectedPeriodo;

  return (
    <div className={styles.ponderacionesSection}>
      <h4 className={styles.detailTitle}>Ponderaciones</h4>
      <p className={styles.detailDescription}>
        Configura los pesos de evaluación por asignatura y periodo para este grupo.
      </p>

      <div className={styles.ponderacionSelectors}>
        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor={`pond-asig-${grupoId}`}>Asignatura</label>
          <select
            id={`pond-asig-${grupoId}`}
            className={styles.select}
            value={selectedAsignatura}
            onChange={(e) => {
              setSelectedAsignatura(e.target.value);
              if (!e.target.value) setLocalPesos({});
            }}
            disabled={loading}
          >
            <option value="">Seleccionar asignatura</option>
            {asignaturas.map(asig => (
              <option key={asig.id} value={asig.id}>{asig.nombre}</option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor={`pond-per-${grupoId}`}>Periodo</label>
          <select
            id={`pond-per-${grupoId}`}
            className={styles.select}
            value={selectedPeriodo}
            onChange={(e) => {
              setSelectedPeriodo(e.target.value);
              if (!e.target.value) setLocalPesos({});
            }}
            disabled={loading}
          >
            <option value="">Seleccionar periodo</option>
            {periodos.map(periodo => (
              <option key={periodo.id} value={periodo.id}>{periodo.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      {!showEditor && (
        <p className={styles.ponderacionHint}>
          Selecciona una asignatura y un periodo para configurar las ponderaciones.
        </p>
      )}

      {showEditor && areas.length === 0 && (
        <p className={styles.ponderacionHint}>
          No hay áreas de evaluación. Agrega al menos una área primero.
        </p>
      )}

      {showEditor && areas.length > 0 && (
        <>
          <div className={styles.pesosGrid}>
            {areas.map(area => (
              <div key={area.id} className={styles.pesoItem}>
                <label className={styles.pesoLabel} htmlFor={`peso-${grupoId}-${area.id}`}>
                  {area.nombre}
                </label>
                <div className={styles.pesoInputWrapper}>
                  <input
                    id={`peso-${grupoId}-${area.id}`}
                    type="number"
                    className={styles.pesoInput}
                    value={localPesos[String(area.id)] || 0}
                    onChange={(e) => handlePesoChange(area.id, e.target.value)}
                    min={0}
                    max={100}
                    step={1}
                    disabled={loading}
                    aria-label={`Peso para ${area.nombre}`}
                  />
                  <span className={styles.pesoUnit}>%</span>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.sumaRow}>
            <span className={styles.sumaLabel}>Suma total:</span>
            <span className={`${styles.sumaValue} ${sumaValida ? styles.sumaValid : styles.sumaInvalid}`}>
              {suma}%
            </span>
            {!sumaValida && (
              <span className={styles.sumaHint}>Debe ser exactamente 100%</span>
            )}
          </div>

          {error && <p className={styles.ponderacionError}>{error}</p>}
          {successMsg && <p className={styles.ponderacionSuccess}>{successMsg}</p>}

          <button
            type="button"
            className={styles.btnGuardarPond}
            onClick={handleGuardar}
            disabled={loading || !sumaValida}
          >
            <FloppyDisk size={18} weight="regular" />
            Guardar ponderaciones
          </button>
        </>
      )}

      {loading && <p className={styles.detailLoading}>Cargando...</p>}
    </div>
  );
}

PonderacionesInline.propTypes = {
  grupoId: PropTypes.string.isRequired,
};

/**
 * Wrapper that fetches existing students before rendering ImportarEstudiantes.
 */
function ImportarEstudiantesWrapper({ groupId, onImportComplete, onCancel }) {
  const [existingStudents, setExistingStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function fetchExisting() {
      try {
        const students = await db.estudiantes
          .where('grupoId')
          .equals(groupId)
          .and(s => s.activo !== false)
          .toArray();
        if (!cancelled) setExistingStudents(students);
      } catch {
        // If fetch fails, proceed without existing students
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchExisting();
    return () => { cancelled = true; };
  }, [groupId]);

  if (loading) {
    return <p className={styles.detailLoading}>Cargando datos del grupo...</p>;
  }

  return (
    <ImportarEstudiantes
      groupId={groupId}
      existingStudents={existingStudents}
      onImportComplete={onImportComplete}
      onCancel={onCancel}
    />
  );
}

ImportarEstudiantesWrapper.propTypes = {
  groupId: PropTypes.string.isRequired,
  onImportComplete: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
