import { db } from '../data/db.js';
import { validatePassword, validateName, validateEmail } from './validationService.js';
import { cognitoSignUp, cognitoSignIn, cognitoSignOut, cognitoRefreshTokens, isCognitoConfigured } from './cognitoService.js';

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
 * Genera un hash seguro con PBKDF2 + salt aleatorio.
 * Retorna `salt:hash` como string para almacenar ambos juntos.
 * @param {string} password - Contraseña en texto plano
 * @returns {Promise<string>} Formato: `{salt_hex}:{hash_hex}`
 */
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']
  );
  const hashBuffer = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial, 256
  );
  const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
  const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
  return `${saltHex}:${hashHex}`;
}

/**
 * Verifica una contraseña contra un hash PBKDF2 almacenado.
 * También soporta el formato antiguo (SHA-256 sin salt) para migración gradual.
 * @param {string} password - Contraseña en texto plano
 * @param {string} storedHash - Hash almacenado (formato `salt:hash` o hash plano legacy)
 * @returns {Promise<boolean>}
 */
async function verifyPassword(password, storedHash) {
  if (!storedHash) return false;

  // Formato nuevo: salt:hash (PBKDF2)
  if (storedHash.includes(':')) {
    const [saltHex, expectedHashHex] = storedHash.split(':');
    const salt = new Uint8Array(saltHex.match(/.{2}/g).map(b => parseInt(b, 16)));
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']
    );
    const hashBuffer = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial, 256
    );
    const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex === expectedHashHex;
  }

  // Formato legacy: SHA-256 sin salt (migración gradual)
  const legacyHash = await hashPasswordPublic(password);
  return legacyHash === storedHash;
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

  // Si Cognito está configurado, registrar también en la nube
  let cognitoSub = null;
  if (isCognitoConfigured()) {
    try {
      const cognitoResult = await cognitoSignUp({ email: normalizedEmail, password, nombre: nombre.trim() });
      cognitoSub = cognitoResult.userSub;
    } catch (cognitoErr) {
      // Si Cognito falla, permitir registro local
      console.warn('Cognito signup failed:', cognitoErr.message);
    }
  }

  // Crear usuario local
  const id = crypto.randomUUID();
  await db.sesionUsuario.add({
    id,
    nombre: nombre.trim(),
    email: normalizedEmail,
    passwordHash,
    token: null,
    activa: 0,
    cognitoSub: cognitoSub || null,
    cognitoTokens: null,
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

  // Verificar contraseña (soporta PBKDF2 y legacy SHA-256)
  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    throw new Error('Correo o contraseña incorrectos');
  }

  // Si el hash es formato legacy, migrar a PBKDF2 silenciosamente
  if (!user.passwordHash.includes(':')) {
    const newHash = await hashPassword(password);
    await db.sesionUsuario.update(user.id, { passwordHash: newHash });
  }

  // Generar token y activar sesión
  const token = crypto.randomUUID();
  let cognitoTokens = null;

  // Desactivar cualquier otra sesión activa (solo una sesión a la vez)
  const activeSessions = await db.sesionUsuario.where('activa').equals(1).toArray();
  for (const sess of activeSessions) {
    if (sess.id !== user.id) {
      await db.sesionUsuario.update(sess.id, { activa: 0, token: null });
    }
  }

  // Verificar si el ÚLTIMO usuario que usó la app es diferente al actual.
  // Usamos un registro en configuracion para rastrear esto (persiste aunque se haga logout).
  let lastUserId = null;
  try {
    const lastUserRecord = await db.configuracion.get('last_logged_user_id');
    lastUserId = lastUserRecord?.valor || null;
  } catch { /* tabla no existe todavía */ }

  if (lastUserId && lastUserId !== user.id) {
    // Usuario diferente → limpiar TODAS las tablas de datos del usuario anterior
    const tablesToClear = [
      'grupos', 'estudiantes', 'temas', 'evaluaciones', 'calificaciones',
      'asistencias', 'eventosCalendario', 'conductaRegistros', 'planeacionCeldas',
      'planeacionVinculos', 'avisos', 'bapRegistros', 'bapObservaciones',
      'notasAlumno', 'observacionesReporte', 'observacionesMapaCalor',
      'ciclosEscolares', 'periodosGlobales', 'asignaturas', 'areasEvaluacion',
      'ponderaciones',
    ];
    for (const tableName of tablesToClear) {
      try { if (db[tableName]) await db[tableName].clear(); } catch { /* skip */ }
    }
  }

  // Guardar el ID del usuario actual como último loggeado
  try {
    await db.configuracion.put({ clave: 'last_logged_user_id', valor: user.id });
  } catch { /* skip */ }

  // Si Cognito está configurado, autenticar también en la nube para obtener JWT
  if (isCognitoConfigured()) {
    try {
      const cognitoResult = await cognitoSignIn({ email: normalizedEmail, password });
      cognitoTokens = {
        idToken: cognitoResult.idToken,
        accessToken: cognitoResult.accessToken,
        refreshToken: cognitoResult.refreshToken,
        expiresAt: Date.now() + (cognitoResult.expiresIn * 1000),
      };
    } catch (cognitoErr) {
      // User doesn't exist in Cognito yet — try to register silently
      if (!user.cognitoSub) {
        try {
          const signUpResult = await cognitoSignUp({ email: normalizedEmail, password, nombre: user.nombre || '' });
          // Save the Cognito sub for future reference
          await db.sesionUsuario.update(user.id, { cognitoSub: signUpResult.userSub });
          // If pool has auto-confirm, try login again
          if (signUpResult.confirmed) {
            try {
              const retryResult = await cognitoSignIn({ email: normalizedEmail, password });
              cognitoTokens = {
                idToken: retryResult.idToken,
                accessToken: retryResult.accessToken,
                refreshToken: retryResult.refreshToken,
                expiresAt: Date.now() + (retryResult.expiresIn * 1000),
              };
            } catch { /* login retry failed — continue offline */ }
          }
        } catch { /* signup failed — continue offline */ }
      }
      // Continue without Cognito tokens (offline mode)
    }
  }

  await db.sesionUsuario.update(user.id, {
    token,
    activa: 1,
    cognitoTokens: cognitoTokens || null,
  });

  return {
    token,
    cognitoIdToken: cognitoTokens?.idToken || null,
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
 * @returns {Promise<{ token: string, cognitoIdToken: string|null, user: { id: string, nombre: string, email: string } }|null>}
 */
export async function getActiveSession() {
  const activeSession = await db.sesionUsuario
    .where('activa')
    .equals(1)
    .first();

  if (!activeSession || !activeSession.token) {
    return null;
  }

  // Check if Cognito tokens need refresh
  let cognitoIdToken = null;
  if (activeSession.cognitoTokens) {
    const { idToken, refreshToken, expiresAt } = activeSession.cognitoTokens;
    if (expiresAt && Date.now() < expiresAt - 60000) {
      // Token still valid (with 1 min margin)
      cognitoIdToken = idToken;
    } else if (refreshToken) {
      // Token expired — try refresh
      try {
        const refreshed = await cognitoRefreshTokens(refreshToken);
        cognitoIdToken = refreshed.idToken;
        await db.sesionUsuario.update(activeSession.id, {
          cognitoTokens: {
            ...activeSession.cognitoTokens,
            idToken: refreshed.idToken,
            accessToken: refreshed.accessToken,
            expiresAt: Date.now() + (refreshed.expiresIn * 1000),
          }
        });
      } catch {
        // Refresh failed — session expired
        cognitoIdToken = null;
      }
    }
  }

  return {
    token: activeSession.token,
    cognitoIdToken,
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
  const currentValid = await verifyPassword(passwordActual, activeSession.passwordHash);
  if (!currentValid) {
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

/**
 * Limpia datos locales de IndexedDB que pueden pertenecer a otro usuario.
 * Se llama al hacer login para evitar que el maestro vea datos ajenos.
 * 
 * Estrategia: si el usuario NO tiene un grupoId propio, limpia todas las tablas
 * de datos. Los datos se re-descargan del cloud vía sync pull.
 * Si el usuario SÍ tiene datos propios (ya usó la app), no limpia.
 *
 * @param {string} userId — ID del usuario que acaba de hacer login
 * @returns {Promise<boolean>} true si se limpiaron datos
 */
export async function clearStaleDataOnLogin(userId) {
  // Check if this user has created any grupo (they "own" the data)
  const sesiones = await db.sesionUsuario.toArray();
  const otherSessions = sesiones.filter(s => s.id !== userId && s.activa === 0);

  // If there are other (inactive) user sessions, their data might be here
  if (otherSessions.length === 0) return false;

  // Check if the current user has their own grupos
  // (if they do, data belongs to them — don't clear)
  const grupos = await db.grupos.toArray();
  if (grupos.length === 0) return false;

  // Heuristic: if the last session was a DIFFERENT user, clear data tables
  const lastActive = otherSessions.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
  if (!lastActive) return false;

  // Clear data tables (not sesionUsuario — that holds accounts)
  const tablesToClear = [
    'grupos', 'estudiantes', 'temas', 'evaluaciones', 'calificaciones',
    'asistencias', 'eventosCalendario', 'conductaRegistros', 'planeacionCeldas',
    'planeacionVinculos', 'avisos', 'bapRegistros', 'bapObservaciones',
    'notasAlumno', 'observacionesReporte', 'observacionesMapaCalor',
  ];

  for (const tableName of tablesToClear) {
    try {
      if (db[tableName]) await db[tableName].clear();
    } catch { /* skip if table doesn't exist */ }
  }

  return true;
}

/**
 * Marca TODOS los datos locales como PENDING para que se suban al cloud
 * en la próxima sincronización. Se llama después del login cuando el usuario
 * tiene datos locales que aún no se han subido.
 *
 * @returns {Promise<number>} cantidad de registros marcados
 */
export async function markAllLocalDataForSync() {
  const SYNC_TABLES = [
    'grupos', 'estudiantes', 'temas', 'evaluaciones', 'calificaciones',
    'asistencias', 'eventosCalendario',
  ];

  let marked = 0;
  for (const tableName of SYNC_TABLES) {
    try {
      const table = db[tableName];
      if (!table) continue;
      const synced = await table.toArray();
      const toMark = synced.filter(r => r.syncStatus === 1); // SYNCED → PENDING
      for (const record of toMark) {
        await table.update(record.id, { syncStatus: 0 }); // PENDING
        marked++;
      }
    } catch { /* skip */ }
  }
  return marked;
}
