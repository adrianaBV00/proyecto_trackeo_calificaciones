import { db } from '../data/db.js';
import { SYNC_STATUS } from '../data/constants.js';
import { AWS_CONFIG, buildAuthHeaders, apiUrl } from './awsConfig.js';

/**
 * Servicio de sincronización offline-first.
 *
 * Estrategia:
 * 1. Dexie.js es la fuente de verdad local (el maestro siempre trabaja offline)
 * 2. Cada registro tiene syncStatus: PENDING (0) | SYNCED (1) | CONFLICT (2)
 * 3. Cuando hay conexión, el servicio empuja los registros PENDING al backend
 * 4. El backend (API Gateway + Lambda + DynamoDB) almacena la copia en la nube
 * 5. Conflictos se resuelven con "last write wins" basado en updatedAt
 *
 * Tablas sincronizables (en orden de dependencia):
 * grupos → estudiantes → temas → evaluaciones → calificaciones → asistencias → eventosCalendario
 */

const SYNC_TABLES = [
  'grupos',
  'estudiantes',
  'temas',
  'evaluaciones',
  'calificaciones',
  'asistencias',
  'eventosCalendario',
];

const BATCH_SIZE = 50; // Registros por request

/**
 * Estado interno del servicio de sync.
 */
let _syncInProgress = false;
let _lastSyncTimestamp = null;
let _listeners = [];

// ─── Event emitter simple ─────────────────────────────────────────────────────

function emit(event, data) {
  _listeners.forEach(fn => fn(event, data));
}

/**
 * Registra un listener para eventos de sync.
 * @param {(event: string, data: any) => void} fn
 * @returns {() => void} unsubscribe function
 */
export function onSyncEvent(fn) {
  _listeners.push(fn);
  return () => { _listeners = _listeners.filter(l => l !== fn); };
}

// ─── Utilidades ───────────────────────────────────────────────────────────────

/**
 * Verifica si hay conexión a internet.
 * @returns {boolean}
 */
export function isOnline() {
  return navigator.onLine;
}

/**
 * Obtiene el conteo total de registros pendientes de sincronización.
 * @returns {Promise<number>}
 */
export async function getPendingCount() {
  let total = 0;
  for (const tableName of SYNC_TABLES) {
    try {
      const table = db[tableName];
      if (!table) continue;
      // Use toArray + filter as safest approach (some tables may not have syncStatus indexed)
      const all = await table.toArray();
      const pending = all.filter(r => r.syncStatus === SYNC_STATUS.PENDING);
      total += pending.length;
    } catch {
      // Skip table if any error
    }
  }
  return total;
}

/**
 * Obtiene detalle de registros pendientes por tabla (para OfflineIndicator).
 * @returns {Promise<Array<{ tabla: string, count: number }>>}
 */
export async function getPendingSyncDetails() {
  const details = [];
  for (const tableName of SYNC_TABLES) {
    try {
      const table = db[tableName];
      if (!table) continue;
      const all = await table.toArray();
      const count = all.filter(r => r.syncStatus === SYNC_STATUS.PENDING).length;
      if (count > 0) {
        details.push({ tabla: tableName, count });
      }
    } catch {
      // Skip
    }
  }
  return details;
}

/**
 * Obtiene registros pendientes de una tabla.
 * @param {string} tableName
 * @returns {Promise<Array>}
 */
async function getPendingRecords(tableName) {
  const table = db[tableName];
  if (!table) return [];
  try {
    return await table
      .where('syncStatus')
      .equals(SYNC_STATUS.PENDING)
      .limit(BATCH_SIZE)
      .toArray();
  } catch {
    // Fallback: filter in memory if syncStatus isn't indexed
    const all = await table.toArray();
    return all.filter(r => r.syncStatus === SYNC_STATUS.PENDING).slice(0, BATCH_SIZE);
  }
}

/**
 * Marca registros como sincronizados.
 * @param {string} tableName
 * @param {string[]} ids
 */
async function markSynced(tableName, ids) {
  const table = db[tableName];
  if (!table || ids.length === 0) return;
  await Promise.all(
    ids.map(id => table.update(id, { syncStatus: SYNC_STATUS.SYNCED }))
  );
}

/**
 * Marca un registro como en conflicto.
 * @param {string} tableName
 * @param {string} id
 */
async function markConflict(tableName, id) {
  const table = db[tableName];
  if (!table) return;
  await table.update(id, { syncStatus: SYNC_STATUS.CONFLICT });
}

// ─── Push sync (local → cloud) ───────────────────────────────────────────────

/**
 * Empuja un lote de registros al backend.
 * @param {string} tableName
 * @param {Array} records
 * @param {string} idToken - JWT de Cognito
 * @returns {Promise<{ synced: string[], conflicts: string[], errors: string[] }>}
 */
async function pushBatch(tableName, records, idToken) {
  const result = { synced: [], conflicts: [], errors: [] };

  if (!AWS_CONFIG.api.baseUrl) {
    // No API configured — mark all as synced (local-only mode)
    result.synced = records.map(r => r.id);
    return result;
  }

  try {
    const response = await fetch(apiUrl(`/sync/push/${tableName}`), {
      method: 'POST',
      headers: buildAuthHeaders(idToken),
      body: JSON.stringify({
        records: records.map(r => ({ ...r, syncStatus: undefined })),
      }),
    });

    if (response.status === 401) {
      emit('auth_expired', {});
      return result;
    }

    if (!response.ok) {
      // Network/server error — leave as pending for retry
      result.errors = records.map(r => r.id);
      return result;
    }

    const body = await response.json();

    // API returns { synced: ['id1', 'id2'], conflicts: ['id3'] }
    result.synced = body.synced || records.map(r => r.id);
    result.conflicts = body.conflicts || [];
  } catch {
    // Network error — leave as pending
    result.errors = records.map(r => r.id);
  }

  return result;
}

// ─── Pull sync (cloud → local) ───────────────────────────────────────────────

/**
 * Descarga cambios del servidor que son más recientes que nuestra última sincronización.
 * @param {string} idToken - JWT de Cognito
 * @returns {Promise<number>} Cantidad de registros actualizados localmente
 */
async function pullChanges(idToken) {
  if (!AWS_CONFIG.api.baseUrl) return 0;

  let totalUpdated = 0;

  try {
    const since = _lastSyncTimestamp || '1970-01-01T00:00:00.000Z';
    const response = await fetch(apiUrl(`/sync/pull?since=${encodeURIComponent(since)}`), {
      method: 'GET',
      headers: buildAuthHeaders(idToken),
    });

    if (!response.ok) return 0;

    const body = await response.json();
    // body = { [tableName]: [records] }

    for (const tableName of SYNC_TABLES) {
      const remoteRecords = body[tableName];
      if (!remoteRecords || remoteRecords.length === 0) continue;

      const table = db[tableName];
      if (!table) continue;

      for (const remote of remoteRecords) {
        const local = await table.get(remote.id);

        if (!local) {
          // New record from server
          await table.add({ ...remote, syncStatus: SYNC_STATUS.SYNCED });
          totalUpdated++;
        } else if (local.syncStatus === SYNC_STATUS.SYNCED) {
          // Server has a newer version and local hasn't changed
          if (remote.updatedAt > local.updatedAt) {
            await table.update(remote.id, { ...remote, syncStatus: SYNC_STATUS.SYNCED });
            totalUpdated++;
          }
        } else if (local.syncStatus === SYNC_STATUS.PENDING) {
          // Conflict: both changed — last write wins based on updatedAt
          if (remote.updatedAt > local.updatedAt) {
            await table.update(remote.id, { ...remote, syncStatus: SYNC_STATUS.SYNCED });
            totalUpdated++;
          }
          // If local is newer, keep it pending (will push on next sync)
        }
      }
    }
  } catch {
    // Network error — skip pull
  }

  return totalUpdated;
}

// ─── Main sync orchestrator ───────────────────────────────────────────────────

/**
 * Ejecuta un ciclo completo de sincronización.
 * 1. Pull: descarga cambios del servidor
 * 2. Push: empuja registros locales pendientes
 *
 * @param {string|null} idToken - JWT de Cognito (null = modo local sin backend)
 * @returns {Promise<{ pushed: number, pulled: number, conflicts: number, error: string|null }>}
 */
export async function runSync(idToken = null) {
  if (_syncInProgress) {
    return { pushed: 0, pulled: 0, conflicts: 0, error: 'Sincronización en progreso' };
  }

  if (!isOnline()) {
    return { pushed: 0, pulled: 0, conflicts: 0, error: 'Sin conexión' };
  }

  // If no API URL configured, just mark everything as synced (local-only mode)
  if (!AWS_CONFIG.api.baseUrl) {
    const count = await getPendingCount();
    if (count > 0) {
      for (const tableName of SYNC_TABLES) {
        try {
          const table = db[tableName];
          if (!table) continue;
          await table.where('syncStatus').equals(SYNC_STATUS.PENDING).modify({ syncStatus: SYNC_STATUS.SYNCED });
        } catch {
          // Some tables may not have syncStatus indexed, use toArray
          try {
            const table = db[tableName];
            const all = await table.toArray();
            const pending = all.filter(r => r.syncStatus === SYNC_STATUS.PENDING);
            for (const r of pending) {
              await table.update(r.id, { syncStatus: SYNC_STATUS.SYNCED });
            }
          } catch { /* skip */ }
        }
      }
    }
    return { pushed: count, pulled: 0, conflicts: 0, error: null };
  }

  // If no token and API requires auth, mark local as synced (best-effort local mode)
  if (!idToken) {
    _syncInProgress = true;
    emit('sync_start', {});
    const count = await getPendingCount();
    if (count > 0) {
      for (const tableName of SYNC_TABLES) {
        try {
          const table = db[tableName];
          if (!table) continue;
          const all = await table.toArray();
          const pending = all.filter(r => r.syncStatus === SYNC_STATUS.PENDING);
          for (const r of pending) {
            await table.update(r.id, { syncStatus: SYNC_STATUS.SYNCED });
          }
        } catch { /* skip */ }
      }
    }
    _syncInProgress = false;
    const result = { pushed: count, pulled: 0, conflicts: 0, error: null };
    emit('sync_complete', result);
    return result;
  }

  _syncInProgress = true;
  emit('sync_start', {});

  const stats = { pushed: 0, pulled: 0, conflicts: 0, error: null };

  try {
    // 1. Pull remote changes
    stats.pulled = await pullChanges(idToken);

    // 2. Push local changes table by table
    for (const tableName of SYNC_TABLES) {
      let hasMore = true;
      while (hasMore) {
        const pending = await getPendingRecords(tableName);
        if (pending.length === 0) { hasMore = false; break; }

        const result = await pushBatch(tableName, pending, idToken);

        // Mark synced
        if (result.synced.length > 0) {
          await markSynced(tableName, result.synced);
          stats.pushed += result.synced.length;
        }

        // Mark conflicts
        for (const conflictId of result.conflicts) {
          await markConflict(tableName, conflictId);
          stats.conflicts++;
        }

        // If there were errors, stop retrying this table
        if (result.errors.length > 0) {
          hasMore = false;
        }

        // If fewer than BATCH_SIZE, we're done with this table
        if (pending.length < BATCH_SIZE) {
          hasMore = false;
        }
      }
    }

    _lastSyncTimestamp = new Date().toISOString();
  } catch (err) {
    stats.error = err.message || 'Error desconocido durante la sincronización';
  } finally {
    _syncInProgress = false;
    emit('sync_complete', stats);
  }

  return stats;
}

/**
 * Estado actual del servicio.
 * @returns {{ inProgress: boolean, lastSync: string|null }}
 */
export function getSyncStatus() {
  return {
    inProgress: _syncInProgress,
    lastSync: _lastSyncTimestamp,
  };
}

// ─── Auto-sync: escucha cambios de conectividad ──────────────────────────────

let _autoSyncEnabled = false;
let _autoSyncToken = null;
let _autoSyncInterval = null;

/**
 * Habilita la sincronización automática.
 * - Se ejecuta cuando el dispositivo vuelve a estar online
 * - Se ejecuta cada 5 minutos si hay conexión
 * @param {string|null} idToken
 */
export function enableAutoSync(idToken) {
  _autoSyncToken = idToken;
  _autoSyncEnabled = true;

  // Sync when coming back online
  window.addEventListener('online', handleOnline);

  // Periodic sync every 5 minutes
  _autoSyncInterval = setInterval(() => {
    if (isOnline() && _autoSyncEnabled && _autoSyncToken) {
      runSync(_autoSyncToken);
    }
  }, 5 * 60 * 1000);

  // Initial sync only if we have a token AND are online
  if (isOnline() && idToken) {
    setTimeout(() => runSync(_autoSyncToken), 2000);
  }
}

/**
 * Deshabilita la sincronización automática.
 */
export function disableAutoSync() {
  _autoSyncEnabled = false;
  _autoSyncToken = null;
  window.removeEventListener('online', handleOnline);
  if (_autoSyncInterval) {
    clearInterval(_autoSyncInterval);
    _autoSyncInterval = null;
  }
}

function handleOnline() {
  if (_autoSyncEnabled) {
    // Delay to let connection stabilize
    setTimeout(() => runSync(_autoSyncToken), 3000);
  }
}

/**
 * Actualiza el token de autenticación para auto-sync.
 * Llamar cuando Cognito refresque el token.
 * @param {string} newToken
 */
export function updateSyncToken(newToken) {
  _autoSyncToken = newToken;
}
