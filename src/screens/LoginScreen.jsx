import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { LoginForm } from '../components/auth';

/**
 * Pantalla de inicio de sesión.
 * Redirige a `/` si el usuario ya tiene sesión activa.
 * Usa LoginForm y pasa login, error y loading desde useAuth.
 */
export default function LoginScreen() {
  const { isAuthenticated, login, error, loading } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: 'var(--color-fondo, #F8F9FC)',
      padding: '1rem',
    }}>
      <LoginForm
        onSubmit={({ email, password }) => login(email, password)}
        error={error}
        loading={loading}
      />
    </div>
  );
}
