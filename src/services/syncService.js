import { db } from '../data/db.js';
import { SYNC_STATUS } from '../data/constants.js';

/**
 * Obtiene la cantidad de registros pendientes de sincronización.
 * @returns {Promise<number>}
 */
export async function getPendingSyncCount() {
  try {
    return await db.syncQueue.count();
  } catch {
    return 0;
  }
}

/**
 * Obtiene el estado actual de sincronización.
 * @returns {{ isSyncing: boolean, lastSyncDate: Date|null, lastResult: string|null, error: string|null }}
 */
export function getSyncStatus() {
  const stored = localStorage.getItem('lastSyncDate');
  const lastResult = localStorage.getItem('lastSyncResult');
  return {
    isSyncing: false,
    lastSyncDate: stored ? new Date(stored) : null,
    lastResult: lastResult || null,
    error: null
  };
}

/**
 * Sincroniza los datos pendientes con el almacenamiento remoto.
 * Procesa los registros en orden cronológico estricto.
 * @returns {Promise<{ success: boolean, syncedCount: number, error: string|null }>}
 */
export async function syncPending() {
  try {
    // Obtener registros pendientes ordenados cronológicamente
    const pendingRecords = await db.syncQueue
      .orderBy('timestamp')
      .toArray();

    if (pendingRecords.length === 0) {
      return { success: true, syncedCount: 0, error: null };
    }

    // Procesar cada registro en orden cronológico
    let syncedCount = 0;
    for (const record of pendingRecords) {
      // En modo offline-first sin backend remoto, simplemente marcamos como sincronizado
      await db.syncQueue.delete(record.id);
      syncedCount++;
    }

    // Guardar fecha de última sincronización
    const now = new Date().toISOString();
    localStorage.setItem('lastSyncDate', now);
    localStorage.setItem('lastSyncResult', 'success');

    return { success: true, syncedCount, error: null };
  } catch (err) {
    localStorage.setItem('lastSyncResult', 'error');
    return {
      success: false,
      syncedCount: 0,
      error: err.message || 'Error desconocido durante la sincronización'
    };
  }
}

/**
 * Obtiene los detalles de los registros pendientes de sincronización,
 * agrupados por tabla y operación.
 * @returns {Promise<Array<{ tabla: string, operacion: string, timestamp: number, id: string }>>}
 */
export async function getPendingSyncDetails() {
  try {
    const records = await db.syncQueue
      .orderBy('timestamp')
      .toArray();
    return records;
  } catch {
    return [];
  }
}

/**
 * Obtiene los conflictos pendientes de resolución.
 * @returns {Promise<Array>}
 */
export async function getConflicts() {
  try {
    // Buscar registros con estado de conflicto en todas las tablas
    const tables = ['grupos', 'estudiantes', 'temas', 'evaluaciones', 'calificaciones', 'asistencias', 'eventosCalendario', 'retroalimentaciones'];
    const conflicts = [];

    for (const tableName of tables) {
      const table = db.table(tableName);
      const records = await table
        .where('syncStatus')
        .equals(SYNC_STATUS.CONFLICT)
        .toArray();

      records.forEach(record => {
        conflicts.push({ ...record, tabla: tableName });
      });
    }

    return conflicts;
  } catch {
    return [];
  }
}

/**
 * Resuelve un conflicto seleccionando la versión local o remota.
 * @param {string} conflictId - ID del registro en conflicto
 * @param {'local' | 'remote'} resolution - Resolución elegida
 * @returns {Promise<void>}
 */
export async function resolveConflict(conflictId, resolution) {
  // Placeholder: en implementación completa, se aplicaría la resolución
  // Por ahora, marcar como sincronizado
  const tables = ['grupos', 'estudiantes', 'temas', 'evaluaciones', 'calificaciones', 'asistencias', 'eventosCalendario', 'retroalimentaciones'];

  for (const tableName of tables) {
    const table = db.table(tableName);
    const record = await table.get(conflictId);
    if (record) {
      await table.update(conflictId, { syncStatus: SYNC_STATUS.SYNCED });
      break;
    }
  }
}
