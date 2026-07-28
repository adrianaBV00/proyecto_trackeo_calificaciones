import { useState, useEffect, useRef } from 'react';
import { Envelope, Lock, PencilSimple, Camera, Key } from '@phosphor-icons/react';
import { db } from '../../data/db.js';
import { updateProfile, changePassword } from '../../services/authService.js';
import { getInitials, validateProfilePhoto } from '../../services/configuracionUtils.js';
import { validateName, validateEmail } from '../../services/validationService.js';
import styles from './SeccionMiCuenta.module.css';

/**
 * SeccionMiCuenta — Vista de perfil del usuario con modo lectura y edición.
 * Muestra imagen de perfil (o avatar con iniciales), nombre, email y contraseña enmascarada.
 * En modo edición permite cambiar nombre, email y foto de perfil.
 * Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5
 */
export default function SeccionMiCuenta() {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({ nombre: '', email: '' });
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  // Estado del formulario de cambio de contraseña
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const session = await db.sesionUsuario
        .where('activa')
        .equals(1)
        .first();

      if (!session) {
        setError('No se encontró una sesión activa');
        return;
      }

      setUserData({
        nombre: session.nombre,
        email: session.email,
        foto: session.foto || null
      });
    } catch {
      setError('Error al cargar los datos del perfil');
    } finally {
      setLoading(false);
    }
  }

  function handleEdit() {
    setFormData({
      nombre: userData.nombre,
      email: userData.email
    });
    setSelectedPhoto(null);
    setPhotoPreview(null);
    setFormErrors({});
    setEditing(true);
  }

  function handleCancel() {
    setEditing(false);
    setFormData({ nombre: '', email: '' });
    setSelectedPhoto(null);
    setPhotoPreview(null);
    setFormErrors({});
  }

  function handlePhotoSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const result = validateProfilePhoto(file);
    if (!result.valid) {
      setFormErrors(prev => ({ ...prev, foto: result.error }));
      return;
    }

    setSelectedPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setFormErrors(prev => {
      const next = { ...prev };
      delete next.foto;
      return next;
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormErrors({});

    // Validate fields
    const errors = {};

    const nameResult = validateName(formData.nombre);
    if (!nameResult.valid) {
      errors.nombre = nameResult.error;
    }

    const emailResult = validateEmail(formData.email);
    if (!emailResult.valid) {
      errors.email = emailResult.error;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const updateData = {
        nombre: formData.nombre,
        email: formData.email
      };

      if (selectedPhoto) {
        updateData.foto = selectedPhoto;
      }

      await updateProfile(updateData);

      // Reload profile data
      await loadProfile();
      setEditing(false);
      setSelectedPhoto(null);
      setPhotoPreview(null);
    } catch (err) {
      if (err.message === 'El correo ya tiene una cuenta asociada') {
        setFormErrors({ email: err.message });
      } else {
        setFormErrors({ general: err.message });
      }
    } finally {
      setSaving(false);
    }
  }

  function handleShowPasswordForm() {
    setShowPasswordForm(true);
    setPasswordError(null);
    setPasswordSuccess(false);
    setPasswordActual('');
    setPasswordNueva('');
    setConfirmacion('');
  }

  function handleCancelPasswordForm() {
    setShowPasswordForm(false);
    setPasswordError(null);
    setPasswordSuccess(false);
    setPasswordActual('');
    setPasswordNueva('');
    setConfirmacion('');
  }

  async function handleSubmitPassword(e) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);
    setPasswordLoading(true);

    try {
      await changePassword({ passwordActual, passwordNueva, confirmacion });
      setPasswordSuccess(true);
      setPasswordActual('');
      setPasswordNueva('');
      setConfirmacion('');
      // Ocultar formulario después de un cambio exitoso
      setTimeout(() => {
        setShowPasswordForm(false);
        setPasswordSuccess(false);
      }, 2000);
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setPasswordLoading(false);
    }
  }

  if (loading) {
    return <p className={styles.loadingText}>Cargando perfil...</p>;
  }

  if (error) {
    return <p className={styles.errorText}>{error}</p>;
  }

  const initials = getInitials(userData.nombre);
  const fotoUrl = userData.foto
    ? URL.createObjectURL(userData.foto)
    : null;

  // Edit mode
  if (editing) {
    const editInitials = getInitials(formData.nombre);
    const editFotoUrl = photoPreview || fotoUrl;

    return (
      <div className={styles.container}>
        <form className={styles.editForm} onSubmit={handleSave}>
          <div className={styles.editAvatarSection}>
            <div className={styles.avatar}>
              {editFotoUrl ? (
                <img
                  className={styles.avatarImage}
                  src={editFotoUrl}
                  alt="Vista previa de foto de perfil"
                />
              ) : (
                <div className={styles.avatarInitials} aria-label={`Iniciales: ${editInitials}`}>
                  {editInitials}
                </div>
              )}
            </div>
            <button
              type="button"
              className={styles.photoButton}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Seleccionar foto de perfil"
            >
              <Camera size={18} />
              Cambiar foto
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              className={styles.hiddenInput}
              onChange={handlePhotoSelect}
              aria-label="Selector de foto de perfil"
            />
            {formErrors.foto && (
              <p className={styles.fieldError}>{formErrors.foto}</p>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="edit-nombre">
              Nombre completo
            </label>
            <input
              id="edit-nombre"
              type="text"
              className={styles.fieldInput}
              value={formData.nombre}
              onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
              maxLength={100}
              aria-invalid={!!formErrors.nombre}
              aria-describedby={formErrors.nombre ? 'error-nombre' : undefined}
            />
            {formErrors.nombre && (
              <p id="error-nombre" className={styles.fieldError}>{formErrors.nombre}</p>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="edit-email">
              Correo electrónico
            </label>
            <input
              id="edit-email"
              type="email"
              className={styles.fieldInput}
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              aria-invalid={!!formErrors.email}
              aria-describedby={formErrors.email ? 'error-email' : undefined}
            />
            {formErrors.email && (
              <p id="error-email" className={styles.fieldError}>{formErrors.email}</p>
            )}
          </div>

          {formErrors.general && (
            <p className={styles.fieldError}>{formErrors.general}</p>
          )}

          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleCancel}
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.saveButton}
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Read-only mode
  return (
    <div className={styles.container}>
      <div className={styles.profileCard}>
        <div className={styles.avatar}>
          {fotoUrl ? (
            <img
              className={styles.avatarImage}
              src={fotoUrl}
              alt={`Foto de perfil de ${userData.nombre}`}
            />
          ) : (
            <div className={styles.avatarInitials} aria-label={`Iniciales: ${initials}`}>
              {initials}
            </div>
          )}
        </div>

        <div className={styles.profileInfo}>
          <h3 className={styles.profileName}>{userData.nombre}</h3>

          <div className={styles.profileDetail}>
            <Envelope size={18} />
            <span>{userData.email}</span>
          </div>

          <div className={styles.profileDetail}>
            <Lock size={18} />
            <span className={styles.maskedPassword}>••••••••</span>
          </div>
        </div>

        <button
          className={styles.editButton}
          onClick={handleEdit}
          aria-label="Editar perfil"
        >
          <PencilSimple size={20} />
          Editar
        </button>
      </div>

      {/* Botón para mostrar formulario de cambio de contraseña */}
      {!showPasswordForm && (
        <button
          className={styles.changePasswordButton}
          onClick={handleShowPasswordForm}
          type="button"
        >
          <Key size={18} />
          Cambiar contraseña
        </button>
      )}

      {/* Formulario de cambio de contraseña */}
      {showPasswordForm && (
        <form className={styles.passwordForm} onSubmit={handleSubmitPassword}>
          <h4 className={styles.passwordFormTitle}>Cambiar contraseña</h4>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="passwordActual">
              Contraseña actual
            </label>
            <input
              id="passwordActual"
              className={styles.fieldInput}
              type="password"
              value={passwordActual}
              onChange={(e) => setPasswordActual(e.target.value)}
              placeholder="Ingresa tu contraseña actual"
              required
              autoComplete="current-password"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="passwordNueva">
              Nueva contraseña
            </label>
            <input
              id="passwordNueva"
              className={styles.fieldInput}
              type="password"
              value={passwordNueva}
              onChange={(e) => setPasswordNueva(e.target.value)}
              placeholder="8-128 caracteres"
              required
              autoComplete="new-password"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="confirmacion">
              Confirmar nueva contraseña
            </label>
            <input
              id="confirmacion"
              className={styles.fieldInput}
              type="password"
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              placeholder="Confirma tu nueva contraseña"
              required
              autoComplete="new-password"
            />
          </div>

          {passwordError && (
            <p className={styles.fieldError}>{passwordError}</p>
          )}

          {passwordSuccess && (
            <p className={styles.successText}>Contraseña actualizada correctamente</p>
          )}

          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleCancelPasswordForm}
              disabled={passwordLoading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={styles.saveButton}
              disabled={passwordLoading}
            >
              {passwordLoading ? 'Guardando...' : 'Guardar contraseña'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
