import { useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { validateName, validateEmail, validatePassword } from '../../services/validationService.js';
import styles from './RegisterForm.module.css';

/**
 * Formulario de registro con validación inline.
 * Campos: nombre completo, correo electrónico, contraseña, confirmar contraseña.
 * Muestra errores de validación con bordes rojos y mensajes en español.
 *
 * @param {{ onSubmit: function, error: string|null, loading: boolean }} props
 */
export default function RegisterForm({ onSubmit, error = null, loading = false }) {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});

  function validateField(field, value) {
    if (field === 'nombre') {
      const result = validateName(value);
      return result.valid ? '' : result.error;
    }
    if (field === 'email') {
      const result = validateEmail(value);
      return result.valid ? '' : result.error;
    }
    if (field === 'password') {
      const result = validatePassword(value);
      return result.valid ? '' : result.error;
    }
    if (field === 'confirmPassword') {
      if (!value || value !== password) {
        return 'Las contraseñas no coinciden';
      }
      return '';
    }
    return '';
  }

  function handleBlur(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const values = { nombre, email, password, confirmPassword };
    const errorMsg = validateField(field, values[field]);
    setFieldErrors((prev) => ({ ...prev, [field]: errorMsg }));
  }

  function handleSubmit(e) {
    e.preventDefault();

    // Validar todos los campos al enviar
    const errors = {};
    const nombreError = validateField('nombre', nombre);
    const emailError = validateField('email', email);
    const passwordError = validateField('password', password);
    const confirmError = validateField('confirmPassword', confirmPassword);

    if (nombreError) errors.nombre = nombreError;
    if (emailError) errors.email = emailError;
    if (passwordError) errors.password = passwordError;
    if (confirmError) errors.confirmPassword = confirmError;

    setFieldErrors(errors);
    setTouched({ nombre: true, email: true, password: true, confirmPassword: true });

    if (Object.keys(errors).length > 0) return;

    onSubmit({ nombre, email, password });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h2 className={styles.title}>Crear Cuenta</h2>

      {error && (
        <div className={styles.serverError} role="alert">
          {error}
        </div>
      )}

      <div className={styles.fieldGroup}>
        <label htmlFor="register-nombre" className={styles.label}>
          Nombre completo
        </label>
        <input
          id="register-nombre"
          type="text"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={() => handleBlur('nombre')}
          placeholder="Tu nombre completo"
          className={`${styles.input} ${touched.nombre && fieldErrors.nombre ? styles.fieldError : ''}`}
          aria-invalid={!!(touched.nombre && fieldErrors.nombre)}
          aria-describedby={touched.nombre && fieldErrors.nombre ? 'register-nombre-error' : undefined}
          autoComplete="name"
          disabled={loading}
        />
        {touched.nombre && fieldErrors.nombre && (
          <span id="register-nombre-error" className={styles.errorMessage} role="alert">
            {fieldErrors.nombre}
          </span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="register-email" className={styles.label}>
          Correo electrónico
        </label>
        <input
          id="register-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => handleBlur('email')}
          placeholder="correo@ejemplo.com"
          className={`${styles.input} ${touched.email && fieldErrors.email ? styles.fieldError : ''}`}
          aria-invalid={!!(touched.email && fieldErrors.email)}
          aria-describedby={touched.email && fieldErrors.email ? 'register-email-error' : undefined}
          autoComplete="email"
          disabled={loading}
        />
        {touched.email && fieldErrors.email && (
          <span id="register-email-error" className={styles.errorMessage} role="alert">
            {fieldErrors.email}
          </span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="register-password" className={styles.label}>
          Contraseña
        </label>
        <input
          id="register-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => handleBlur('password')}
          placeholder="Mínimo 8 caracteres"
          className={`${styles.input} ${touched.password && fieldErrors.password ? styles.fieldError : ''}`}
          aria-invalid={!!(touched.password && fieldErrors.password)}
          aria-describedby={touched.password && fieldErrors.password ? 'register-password-error' : undefined}
          autoComplete="new-password"
          disabled={loading}
        />
        {touched.password && fieldErrors.password && (
          <span id="register-password-error" className={styles.errorMessage} role="alert">
            {fieldErrors.password}
          </span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="register-confirm-password" className={styles.label}>
          Confirmar contraseña
        </label>
        <input
          id="register-confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          onBlur={() => handleBlur('confirmPassword')}
          placeholder="Repite tu contraseña"
          className={`${styles.input} ${touched.confirmPassword && fieldErrors.confirmPassword ? styles.fieldError : ''}`}
          aria-invalid={!!(touched.confirmPassword && fieldErrors.confirmPassword)}
          aria-describedby={touched.confirmPassword && fieldErrors.confirmPassword ? 'register-confirm-error' : undefined}
          autoComplete="new-password"
          disabled={loading}
        />
        {touched.confirmPassword && fieldErrors.confirmPassword && (
          <span id="register-confirm-error" className={styles.errorMessage} role="alert">
            {fieldErrors.confirmPassword}
          </span>
        )}
      </div>

      <button
        type="submit"
        className={styles.submitButton}
        disabled={loading}
        aria-busy={loading}
      >
        {loading ? 'Creando cuenta...' : 'Crear Cuenta'}
      </button>

      <p className={styles.link}>
        ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
      </p>
    </form>
  );
}

RegisterForm.propTypes = {
  onSubmit: PropTypes.func.isRequired,
  error: PropTypes.string,
  loading: PropTypes.bool,
};
