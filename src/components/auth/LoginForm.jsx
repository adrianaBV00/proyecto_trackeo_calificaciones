import { useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { validateEmail, validatePassword } from '../../services/validationService.js';
import styles from './LoginForm.module.css';

/**
 * Formulario de inicio de sesión con validación inline.
 * Campos: correo electrónico y contraseña.
 * Muestra errores de validación con bordes rojos y mensajes en español.
 *
 * @param {{ onSubmit: function, error: string|null, loading: boolean }} props
 */
export default function LoginForm({ onSubmit, error = null, loading = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});

  function validateField(field, value) {
    if (field === 'email') {
      const result = validateEmail(value);
      return result.valid ? '' : result.error;
    }
    if (field === 'password') {
      const result = validatePassword(value);
      return result.valid ? '' : result.error;
    }
    return '';
  }

  function handleBlur(field) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const value = field === 'email' ? email : password;
    const errorMsg = validateField(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: errorMsg }));
  }

  function handleSubmit(e) {
    e.preventDefault();

    // Validar todos los campos al enviar
    const emailError = validateField('email', email);
    const passwordError = validateField('password', password);
    const errors = {};
    if (emailError) errors.email = emailError;
    if (passwordError) errors.password = passwordError;

    setFieldErrors(errors);
    setTouched({ email: true, password: true });

    if (Object.keys(errors).length > 0) return;

    onSubmit({ email, password });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h2 className={styles.title}>Iniciar Sesión</h2>

      {error && (
        <div className={styles.serverError} role="alert">
          {error}
        </div>
      )}

      <div className={styles.fieldGroup}>
        <label htmlFor="login-email" className={styles.label}>
          Correo electrónico
        </label>
        <input
          id="login-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => handleBlur('email')}
          placeholder="correo@ejemplo.com"
          className={`${styles.input} ${touched.email && fieldErrors.email ? styles.fieldError : ''}`}
          aria-invalid={!!(touched.email && fieldErrors.email)}
          aria-describedby={touched.email && fieldErrors.email ? 'login-email-error' : undefined}
          autoComplete="email"
          disabled={loading}
        />
        {touched.email && fieldErrors.email && (
          <span id="login-email-error" className={styles.errorMessage} role="alert">
            {fieldErrors.email}
          </span>
        )}
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="login-password" className={styles.label}>
          Contraseña
        </label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => handleBlur('password')}
          placeholder="Mínimo 8 caracteres"
          className={`${styles.input} ${touched.password && fieldErrors.password ? styles.fieldError : ''}`}
          aria-invalid={!!(touched.password && fieldErrors.password)}
          aria-describedby={touched.password && fieldErrors.password ? 'login-password-error' : undefined}
          autoComplete="current-password"
          disabled={loading}
        />
        {touched.password && fieldErrors.password && (
          <span id="login-password-error" className={styles.errorMessage} role="alert">
            {fieldErrors.password}
          </span>
        )}
      </div>

      <button
        type="submit"
        className={styles.submitButton}
        disabled={loading}
        aria-busy={loading}
      >
        {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
      </button>

      <p className={styles.link}>
        ¿No tienes cuenta? <Link to="/registro">Regístrate aquí</Link>
      </p>
    </form>
  );
}

LoginForm.propTypes = {
  onSubmit: PropTypes.func.isRequired,
  error: PropTypes.string,
  loading: PropTypes.bool,
};
