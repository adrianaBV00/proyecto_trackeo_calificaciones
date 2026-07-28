import { useState, useEffect, useCallback } from 'react';
import { login as authLogin, register as authRegister, logout as authLogout, getActiveSession } from '../services/authService.js';

/**
 * Hook de autenticación que gestiona el estado de sesión del usuario.
 * Restaura la sesión activa al montar y expone funciones de login, registro y logout.
 *
 * @returns {{
 *   user: { id: string, nombre: string, email: string } | null,
 *   isAuthenticated: boolean,
 *   loading: boolean,
 *   error: string | null,
 *   login: (email: string, password: string) => Promise<void>,
 *   register: (nombre: string, email: string, password: string) => Promise<void>,
 *   logout: () => Promise<void>
 * }}
 */
export function useAuth() {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cognitoToken, setCognitoToken] = useState(null);

  // Restaurar sesión activa al montar
  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const session = await getActiveSession();
        if (!cancelled) {
          if (session) {
            setUser(session.user);
            setIsAuthenticated(true);
            setCognitoToken(session.cognitoIdToken || null);
          }
        }
      } catch {
        // Error al restaurar sesión, se queda sin autenticar
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Inicia sesión con correo y contraseña.
   * @param {string} email
   * @param {string} password
   */
  const login = useCallback(async (email, password) => {
    setError(null);
    setLoading(true);

    try {
      const result = await authLogin({ email, password });
      setUser(result.user);
      setIsAuthenticated(true);
      setCognitoToken(result.cognitoIdToken || null);

      // Post-login: mark all local data as pending so it syncs to AWS
      try {
        const { markAllLocalDataForSync } = await import('../services/authService.js');
        await markAllLocalDataForSync();
      } catch { /* non-blocking */ }
    } catch (err) {
      setError(err.message || 'Ocurrió un error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Registra un nuevo usuario. No inicia sesión automáticamente.
   * @param {string} nombre
   * @param {string} email
   * @param {string} password
   */
  const register = useCallback(async (nombre, email, password) => {
    setError(null);
    setLoading(true);

    try {
      await authRegister({ nombre, email, password });
    } catch (err) {
      setError(err.message || 'Ocurrió un error al registrar la cuenta');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Cierra la sesión activa.
   */
  const logout = useCallback(async () => {
    try {
      await authLogout();
    } catch {
      // Error al cerrar sesión, limpiamos el estado igualmente
    } finally {
      setUser(null);
      setIsAuthenticated(false);
      setCognitoToken(null);
    }
  }, []);

  return {
    user,
    isAuthenticated,
    loading,
    login,
    register,
    logout,
    error,
    cognitoToken,
  };
}

export default useAuth;
