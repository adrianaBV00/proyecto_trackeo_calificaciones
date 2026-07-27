import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  UsersThree,
  BookOpen,
  CalendarBlank,
  CaretRight,
  PencilSimple,
  SignOut,
  Bell,
  Palette,
  CloudArrowUp,
  Rocket,
  FileText,
  DownloadSimple,
  Trophy,
} from '@phosphor-icons/react';
import { useGroupContext } from '../context/GroupContext.jsx';
import { useAppContext } from '../context/AppContext.jsx';
import {
  obtenerMapeoTemas,
  guardarMapeoTemas,
  obtenerAsignaturasSEP,
  exportarBoletaSEPComoCSV,
  exportarSISATComoCSV,
} from '../services/exportSEPService.js';
import styles from './SettingsScreen.module.css';

/**
 * Pantalla de configuración.
 * Secciones: Mi cuenta, Gestión de grupos, Temas y evaluaciones.
 */
export default function SettingsScreen() {
  const navigate = useNavigate();
  const { group, topics } = useGroupContext();
  const { activeGroupId, activePeriodoId } = useAppContext();

  // Estado local para perfil (placeholder — sin backend)
  const [profile, setProfile] = useState({
    nombre: 'Mtra. Laura García',
    email: 'laura.garcia@escuela.edu.mx',
    turno: 'Matutino',
    grados: '3° y 4°',
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ ...profile });

  // Estado para mapeo SEP
  const [mapeoSEP, setMapeoSEP] = useState({});
  const [sepExporting, setSepExporting] = useState(false);

  // Estado para visibilidad de logros (persiste en localStorage)
  const [logrosVisible, setLogrosVisible] = useState(() => {
    const stored = localStorage.getItem('logros_visible');
    return stored === null ? true : stored === 'true';
  });

  function handleToggleLogros() {
    setLogrosVisible(prev => {
      const next = !prev;
      localStorage.setItem('logros_visible', String(next));
      return next;
    });
  }

  const grado = group ? parseInt(group.grado) || null : null;
  const asignaturasSEP = useMemo(() => obtenerAsignaturasSEP(grado), [grado]);

  useEffect(() => {
    if (activeGroupId) {
      setMapeoSEP(obtenerMapeoTemas(activeGroupId));
    }
  }, [activeGroupId]);

  function handleMapeoChange(temaId, asignaturaId) {
    const nuevoMapeo = { ...mapeoSEP, [temaId]: asignaturaId };
    if (!asignaturaId) {
      delete nuevoMapeo[temaId];
    }
    setMapeoSEP(nuevoMapeo);
    guardarMapeoTemas(activeGroupId, nuevoMapeo);
  }

  async function handleExportarBoletaSEP() {
    if (!activeGroupId || !activePeriodoId) return;
    setSepExporting(true);
    try {
      await exportarBoletaSEPComoCSV(activeGroupId, activePeriodoId);
    } catch (err) {
      console.error('Error exportando boleta SEP:', err);
    } finally {
      setSepExporting(false);
    }
  }

  async function handleExportarSISAT() {
    if (!activeGroupId) return;
    setSepExporting(true);
    try {
      await exportarSISATComoCSV(activeGroupId);
    } catch (err) {
      console.error('Error exportando SISAT:', err);
    } finally {
      setSepExporting(false);
    }
  }

  function handleSaveProfile() {
    setProfile({ ...profileForm });
    setEditingProfile(false);
  }

  function handleCancelProfile() {
    setProfileForm({ ...profile });
    setEditingProfile(false);
  }

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Configuración</h1>
      </header>

      {/* Mi cuenta */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <User size={20} weight="regular" />
          Mi cuenta
        </h2>

        <div className={styles.card}>
          {!editingProfile ? (
            <div className={styles.profileView}>
              <div className={styles.profileAvatar}>
                {profile.nombre.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <div className={styles.profileInfo}>
                <span className={styles.profileName}>{profile.nombre}</span>
                <span className={styles.profileDetail}>{profile.email}</span>
                <span className={styles.profileDetail}>{profile.grados} — Turno {profile.turno}</span>
              </div>
              <button
                className={styles.editButton}
                onClick={() => setEditingProfile(true)}
                type="button"
                aria-label="Editar perfil"
              >
                <PencilSimple size={18} weight="regular" />
                Editar
              </button>
            </div>
          ) : (
            <div className={styles.profileForm}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="settings-nombre">Nombre completo</label>
                <input
                  id="settings-nombre"
                  className={styles.formInput}
                  type="text"
                  value={profileForm.nombre}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, nombre: e.target.value }))}
                />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="settings-email">Correo electrónico</label>
                <input
                  id="settings-email"
                  className={styles.formInput}
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel} htmlFor="settings-grados">Grados</label>
                  <input
                    id="settings-grados"
                    className={styles.formInput}
                    type="text"
                    value={profileForm.grados}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, grados: e.target.value }))}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel} htmlFor="settings-turno">Turno</label>
                  <input
                    id="settings-turno"
                    className={styles.formInput}
                    type="text"
                    value={profileForm.turno}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, turno: e.target.value }))}
                  />
                </div>
              </div>
              <div className={styles.formActions}>
                <button className={styles.btnSecondary} onClick={handleCancelProfile} type="button">
                  Cancelar
                </button>
                <button className={styles.btnPrimary} onClick={handleSaveProfile} type="button">
                  Guardar cambios
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Gestión de grupos */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <UsersThree size={20} weight="regular" />
          Gestión de grupos
        </h2>

        <div className={styles.card}>
          <p className={styles.cardDescription}>
            Crea, edita y organiza tus grupos de clase. Agrega o elimina estudiantes y gestiona listas.
          </p>
          <button
            className={styles.navButton}
            onClick={() => navigate('/grupos')}
            type="button"
          >
            <span>Ir a gestión de grupos</span>
            <CaretRight size={18} weight="regular" />
          </button>
        </div>
      </section>

      {/* Temas y evaluaciones */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <BookOpen size={20} weight="regular" />
          Temas y evaluaciones
        </h2>

        <div className={styles.card}>
          <p className={styles.cardDescription}>
            Administra los temas de cada grupo, crea evaluaciones, asigna ponderaciones y configura los criterios de dominio.
          </p>
          <button
            className={styles.navButton}
            onClick={() => navigate('/temas')}
            type="button"
          >
            <span>Ir a gestión de temas</span>
            <CaretRight size={18} weight="regular" />
          </button>
        </div>
      </section>

      {/* Periodos del ciclo escolar */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <CalendarBlank size={20} weight="regular" />
          Periodos del ciclo escolar
        </h2>

        <div className={styles.card}>
          <p className={styles.cardDescription}>
            Configura las fechas de inicio y fin de cada trimestre para tu grupo activo.
          </p>
          <button
            className={styles.navButton}
            onClick={() => navigate('/configuracion/periodos')}
            type="button"
          >
            <span>Configurar periodos</span>
            <CaretRight size={18} weight="regular" />
          </button>
        </div>
      </section>

      {/* Preferencias */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <Palette size={20} weight="regular" />
          Preferencias
        </h2>

        <div className={styles.card}>
          <div className={styles.prefList}>
            <div className={styles.prefItem}>
              <div className={styles.prefInfo}>
                <Bell size={18} weight="regular" />
                <span>Notificaciones</span>
              </div>
              <label className={styles.toggle}>
                <input type="checkbox" defaultChecked />
                <span className={styles.toggleSlider}></span>
              </label>
            </div>
            <div className={styles.prefItem}>
              <div className={styles.prefInfo}>
                <CloudArrowUp size={18} weight="regular" />
                <span>Sincronización automática</span>
              </div>
              <label className={styles.toggle}>
                <input type="checkbox" defaultChecked />
                <span className={styles.toggleSlider}></span>
              </label>
            </div>
            <div className={styles.prefItem}>
              <div className={styles.prefInfo}>
                <Trophy size={18} weight="regular" />
                <span>Mostrar logros y rachas</span>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={logrosVisible}
                  onChange={handleToggleLogros}
                />
                <span className={styles.toggleSlider}></span>
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* Nuevo ciclo escolar */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <Rocket size={20} weight="regular" />
          Ciclo escolar
        </h2>

        <div className={styles.card}>
          <p className={styles.cardDescription}>
            Inicia un nuevo ciclo escolar. Puedes crear grupos nuevos o copiar la configuración del ciclo anterior.
          </p>
          <button
            className={styles.navButton}
            onClick={() => navigate('/nuevo-ciclo')}
            type="button"
          >
            <span>Iniciar nuevo ciclo</span>
            <CaretRight size={18} weight="regular" />
          </button>
        </div>
      </section>

      {/* Formatos SEP */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          <FileText size={20} weight="regular" />
          Formatos SEP
        </h2>

        <div className={styles.card}>
          <p className={styles.cardDescription}>
            Mapea tus temas a las asignaturas oficiales de la SEP para generar boletas y reportes en formato oficial.
          </p>

          {!activeGroupId ? (
            <p className={styles.cardDescription} style={{ fontStyle: 'italic' }}>
              Selecciona un grupo activo para configurar el mapeo.
            </p>
          ) : (
            <>
              {/* Mapeo tema → asignatura */}
              <div className={styles.sepMapeoList}>
                {topics.map(tema => (
                  <div key={tema.id} className={styles.sepMapeoItem}>
                    <span className={styles.sepTemaName}>{tema.nombre}</span>
                    <select
                      className={styles.sepSelect}
                      value={mapeoSEP[tema.id] || ''}
                      onChange={(e) => handleMapeoChange(tema.id, e.target.value)}
                      aria-label={`Asignatura SEP para ${tema.nombre}`}
                    >
                      <option value="">— Sin asignar —</option>
                      {asignaturasSEP.map(asig => (
                        <option key={asig.id} value={asig.id}>{asig.nombre}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {topics.length === 0 && (
                  <p className={styles.cardDescription} style={{ fontStyle: 'italic' }}>
                    No hay temas creados en el grupo activo.
                  </p>
                )}
              </div>

              {/* Botones de exportación */}
              <div className={styles.sepActions}>
                <button
                  className={styles.navButton}
                  onClick={handleExportarBoletaSEP}
                  disabled={sepExporting}
                  type="button"
                >
                  <span>
                    <DownloadSimple size={18} weight="regular" style={{ marginRight: 8, verticalAlign: 'middle' }} />
                    Exportar Boleta SEP (CSV)
                  </span>
                  <CaretRight size={18} weight="regular" />
                </button>
                <button
                  className={styles.navButton}
                  onClick={handleExportarSISAT}
                  disabled={sepExporting}
                  type="button"
                >
                  <span>
                    <DownloadSimple size={18} weight="regular" style={{ marginRight: 8, verticalAlign: 'middle' }} />
                    Exportar SISAT (CSV)
                  </span>
                  <CaretRight size={18} weight="regular" />
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Cerrar sesión (placeholder) */}
      <section className={styles.section}>
        <button className={styles.logoutButton} type="button">
          <SignOut size={18} weight="regular" />
          Cerrar sesión
        </button>
      </section>
    </div>
  );
}
