import { db } from '../data/db.js';
import { validatePassword, validateName, validateEmail } from './validationService.js';

/**
 * Genera un hash SHA-256 de un string y lo retorna como hexadecimal.
 * Exportada para uso en testing y utilidades.
 * @param {string} input - Texto a hashear
 * @returns {Promise<string>} Hash hexadecimal
 */
export async function hashPasswordPublic(input) {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Servicio de autenticación offline-first.
 * Gestiona registro, login, logout y sesiones usando la tabla sesionUsuario de Dexie.
 */

/**
 * Genera un hash SHA-256 de la contraseña y lo retorna como string hexadecimal.
 * @param {string} password - Contraseña en texto plano
 * @returns {Promise<string>} Hash hexadecimal
 */
async function hashPassword(password) {
  return hashPasswordPublic(password);
}

/**
 * Registra un nuevo usuario.
 * Valida nombre, email y contraseña. Verifica que el email no esté registrado.
 * Almacena los datos en la tabla sesionUsuario con la contraseña hasheada.
 * @param {{ nombre: string, email: string, password: string }} data
 * @returns {Promise<{ id: string, nombre: string, email: string }>}
 * @throws {Error} Si los datos son inválidos o el correo ya existe
 */
export async function register({ nombre, email, password }) {
  // Validar nombre
  const nameResult = validateName(nombre);
  if (!nameResult.valid) {
    throw new Error(nameResult.error);
  }

  // Validar email
  const emailResult = validateEmail(email);
  if (!emailResult.valid) {
    throw new Error(emailResult.error);
  }

  // Validar contraseña
  const passwordResult = validatePassword(password);
  if (!passwordResult.valid) {
    throw new Error(passwordResult.error);
  }

  // Verificar que el email no esté registrado
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await db.sesionUsuario
    .where('email')
    .equals(normalizedEmail)
    .first();

  if (existing) {
    throw new Error('El correo ya tiene una cuenta asociada');
  }

  // Hash de la contraseña
  const passwordHash = await hashPassword(password);

  // Crear usuario
  const id = crypto.randomUUID();
  await db.sesionUsuario.add({
    id,
    nombre: nombre.trim(),
    email: normalizedEmail,
    passwordHash,
    token: null,
    activa: 0,
    createdAt: new Date().toISOString()
  });

  return { id, nombre: nombre.trim(), email: normalizedEmail };
}

/**
 * Inicia sesión con credenciales.
 * Busca el usuario por email y verifica la contraseña.
 * Si es válida, marca la sesión como activa y genera un token.
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: { id: string, nombre: string, email: string } }>}
 * @throws {Error} Si las credenciales son inválidas
 */
export async function login({ email, password }) {
  if (!email || !password) {
    throw new Error('Correo o contraseña incorrectos');
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Buscar usuario por email
  const user = await db.sesionUsuario
    .where('email')
    .equals(normalizedEmail)
    .first();

  if (!user) {
    // Mensaje genérico sin revelar si el correo existe
    throw new Error('Correo o contraseña incorrectos');
  }

  // Verificar contraseña
  const passwordHash = await hashPassword(password);
  if (passwordHash !== user.passwordHash) {
    throw new Error('Correo o contraseña incorrectos');
  }

  // Generar token y activar sesión
  const token = crypto.randomUUID();
  await db.sesionUsuario.update(user.id, {
    token,
    activa: 1
  });

  return {
    token,
    user: {
      id: user.id,
      nombre: user.nombre,
      email: user.email
    }
  };
}

/**
 * Cierra la sesión activa.
 * Busca la sesión activa y la marca como inactiva.
 * @returns {Promise<void>}
 */
export async function logout() {
  const activeSession = await db.sesionUsuario
    .where('activa')
    .equals(1)
    .first();

  if (activeSession) {
    await db.sesionUsuario.update(activeSession.id, {
      activa: 0,
      token: null
    });
  }
}

/**
 * Obtiene la sesión activa almacenada localmente.
 * @returns {Promise<{ token: string, user: { id: string, nombre: string, email: string } }|null>}
 */
export async function getActiveSession() {
  const activeSession = await db.sesionUsuario
    .where('activa')
    .equals(1)
    .first();

  if (!activeSession || !activeSession.token) {
    return null;
  }

  return {
    token: activeSession.token,
    user: {
      id: activeSession.id,
      nombre: activeSession.nombre,
      email: activeSession.email
    }
  };
}

/**
 * Actualiza nombre, email y/o foto de perfil del usuario activo.
 * Valida nombre (2-100 chars), email (formato válido) y foto (JPG/PNG, max 2MB).
 * @param {{ nombre?: string, email?: string, foto?: Blob }} data
 * @returns {Promise<void>}
 * @throws {Error} Si los datos son inválidos o el correo ya está registrado por otro usuario
 */
export async function updateProfile(data) {
  const activeSession = await db.sesionUsuario
    .where('activa')
    .equals(1)
    .first();

  if (!activeSession) {
    throw new Error('No se encontró una sesión activa');
  }

  const updates = {};

  // Validar y preparar nombre
  if (data.nombre !== undefined) {
    const nameResult = validateName(data.nombre);
    if (!nameResult.valid) {
      throw new Error(nameResult.error);
    }
    updates.nombre = data.nombre.trim();
  }

  // Validar y preparar email
  if (data.email !== undefined) {
    const emailResult = validateEmail(data.email);
    if (!emailResult.valid) {
      throw new Error(emailResult.error);
    }

    const normalizedEmail = data.email.toLowerCase().trim();

    // Verificar que el email no esté en uso por otro usuario
    const existing = await db.sesionUsuario
      .where('email')
      .equals(normalizedEmail)
      .first();

    if (existing && existing.id !== activeSession.id) {
      throw new Error('El correo ya tiene una cuenta asociada');
    }

    updates.email = normalizedEmail;
  }

  // Validar y preparar foto
  if (data.foto !== undefined) {
    if (data.foto !== null) {
      const validTypes = ['image/jpeg', 'image/png'];
      if (!validTypes.includes(data.foto.type)) {
        throw new Error('La foto debe ser JPG o PNG de máximo 2 MB');
      }
      if (data.foto.size > 2097152) {
        throw new Error('La foto debe ser JPG o PNG de máximo 2 MB');
      }
      updates.foto = data.foto;
    } else {
      updates.foto = null;
    }
  }

  if (Object.keys(updates).length === 0) {
    return;
  }

  await db.sesionUsuario.update(activeSession.id, updates);
}

/**
 * Cambia la contraseña del usuario activo.
 * Verifica que la contraseña actual coincida con el hash almacenado,
 * valida la nueva contraseña con validationService, y verifica que
 * la nueva contraseña y la confirmación coincidan.
 * Almacena el hash SHA-256 de la nueva contraseña.
 * @param {{ passwordActual: string, passwordNueva: string, confirmacion: string }} data
 * @returns {Promise<void>}
 * @throws {Error} Si la contraseña actual es incorrecta, la nueva no es válida o no coinciden
 */
export async function changePassword({ passwordActual, passwordNueva, confirmacion }) {
  const activeSession = await db.sesionUsuario
    .where('activa')
    .equals(1)
    .first();

  if (!activeSession) {
    throw new Error('No se encontró una sesión activa');
  }

  // Verificar contraseña actual contra hash almacenado
  const currentHash = await hashPassword(passwordActual);
  if (currentHash !== activeSession.passwordHash) {
    throw new Error('La contraseña actual es incorrecta');
  }

  // Validar nueva contraseña con validationService
  const passwordResult = validatePassword(passwordNueva);
  if (!passwordResult.valid) {
    throw new Error(passwordResult.error);
  }

  // Verificar que nueva contraseña y confirmación coincidan
  if (passwordNueva !== confirmacion) {
    throw new Error('Las contraseñas no coinciden');
  }

  // Almacenar hash SHA-256 de nueva contraseña
  const newHash = await hashPassword(passwordNueva);
  await db.sesionUsuario.update(activeSession.id, {
    passwordHash: newHash
  });
}
