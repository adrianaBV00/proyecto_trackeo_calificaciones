import { useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { RegisterForm } from '../components/auth';

/**
 * Pantalla de registro de cuenta.
 * Usa RegisterForm y navega a /login tras registro exitoso.
 */
export default function RegisterScreen() {
  const { register, error, loading } = useAuth();
  const navigate = useNavigate();
  const submittedRef = useRef(false);
  const prevLoadingRef = useRef(loading);

  async function handleRegister({ nombre, email, password }) {
    submittedRef.current = true;
    await register(nombre, email, password);
  }

  // Navegar a /login cuando loading pasa de true a false sin error (registro exitoso)
  useEffect(() => {
    if (prevLoadingRef.current && !loading && submittedRef.current && !error) {
      navigate('/login');
    }
    prevLoadingRef.current = loading;
  }, [loading, error, navigate]);

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      backgroundColor: 'var(--color-fondo, #F8F9FC)',
      padding: '1rem',
    }}>
      <RegisterForm
        onSubmit={handleRegister}
        error={error}
        loading={loading}
      />
    </div>
  );
}
