import { db } from '../data/db.js';
import { LIMITS_NUEVOS, NIVEL_DESEMPENO } from '../data/constants.js';
import rubricasCatalogo from '../data/rubricasCatalogo.json';

/**
 * Servicio para gestión de rúbricas predefinidas y personalizadas.
 * Permite consultar catálogo, calcular calificaciones, crear/duplicar rúbricas,
 * aplicar a evaluaciones y detectar conflictos de calificación.
 */

/**
 * Genera un ID único.
 * @returns {string}
 */
function generarId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Obtiene una rúbrica por su ID, buscando primero en el catálogo estático y luego en la BD.
 *
 * @param {string} rubricaId - ID de la rúbrica
 * @returns {Promise<Object|null>} Rúbrica con sus criterios, o null si no se encuentra
 */
export async function obtenerRubricaPorId(rubricaId) {
  if (!rubricaId) return null;

  // Buscar en el catálogo estático
  const catalogoMatch = rubricasCatalogo.find(r => r.id === rubricaId);
  if (catalogoMatch) {
    return catalogoMatch;
  }

  // Buscar en la BD (rúbrica personalizada)
  try {
    const rubrica = await db.rubricas.get(rubricaId);
    if (!rubrica) return null;

    const criterios = await db.rubricaCriterios
      .where('rubricaId')
      .equals(rubricaId)
      .toArray();

    return { ...rubrica, criterios };
  } catch {
    return null;
  }
}

/**
 * Obtiene las rúbricas del catálogo filtradas por grado y asignatura.
 * Combina rúbricas predefinidas del JSON estático con las personalizadas de la BD.
 *
 * @param {string} grado - Grado escolar (e.g., "1°", "2°")
 * @param {string} asignatura - Nombre de la asignatura
 * @returns {Promise<Array>} Rúbricas del catálogo filtradas
 */
export async function obtenerRubricasCatalogo(grado, asignatura) {
  if (!grado) {
    throw new Error('El grado es requerido');
  }
  if (!asignatura) {
    throw new Error('La asignatura es requerida');
  }

  try {
    // Filtrar rúbricas predefinidas del catálogo estático
    const predefinidas = rubricasCatalogo.filter(
      r => r.grado === grado && r.asignatura === asignatura
    );

    // Obtener rúbricas personalizadas de la BD filtradas por grado y asignatura
    const personalizadas = await db.rubricas
      .where('[grado+asignatura]')
      .equals([grado, asignatura])
      .toArray();

    // Para las personalizadas, cargar sus criterios
    const personalizadasConCriterios = await Promise.all(
      personalizadas.map(async (rubrica) => {
        const criterios = await db.rubricaCriterios
          .where('rubricaId')
          .equals(rubrica.id)
          .toArray();
        return { ...rubrica, criterios };
      })
    );

    return [...predefinidas, ...personalizadasConCriterios];
  } catch (cause) {
    throw new Error('No se pudieron obtener las rúbricas del catálogo. Intente nuevamente.', { cause });
  }
}

/**
 * Calcula la calificación numérica resultante de una rúbrica aplicada.
 * Promedio de los valores numéricos de cada nivel seleccionado,
 * redondeado a 1 decimal.
 * Nivel IV = 10, Nivel III = 8, Nivel II = 6, Nivel I = 5
 *
 * @param {Array<{criterioId: string, nivel: number}>} selecciones - Selecciones de nivel por criterio
 * @returns {number} Calificación calculada (promedio redondeado a 1 decimal)
 */
export function calcularCalificacionRubrica(selecciones) {
  if (!selecciones || selecciones.length === 0) {
    return 0;
  }

  const valoresValidos = Object.values(NIVEL_DESEMPENO);
  for (const seleccion of selecciones) {
    if (!valoresValidos.includes(seleccion.nivel)) {
      throw new Error(
        `Nivel inválido: ${seleccion.nivel}. Los valores permitidos son: ${valoresValidos.join(', ')}`
      );
    }
  }

  const suma = selecciones.reduce((acc, s) => acc + s.nivel, 0);
  const promedio = suma / selecciones.length;
  return Math.round(promedio * 10) / 10;
}

/**
 * Crea una rúbrica personalizada con validaciones de negocio.
 * Valida nombre, cantidad de criterios y longitud de descriptores.
 *
 * @param {Object} rubrica - Datos de la rúbrica
 * @param {string} rubrica.nombre - Nombre de la rúbrica (máximo 100 caracteres)
 * @param {string} rubrica.asignatura - Asignatura asociada
 * @param {string} rubrica.grado - Grado escolar
 * @param {Array} rubrica.criterios - Criterios de evaluación (2-6)
 * @returns {Promise<string>} ID de la rúbrica creada
 */
export async function crearRubricaPersonalizada(rubrica) {
  const { nombre, asignatura, grado, criterios } = rubrica;

  // Validar nombre
  if (!nombre || nombre.trim().length === 0) {
    throw new Error('El nombre de la rúbrica es requerido');
  }
  if (nombre.length > LIMITS_NUEVOS.MAX_NOMBRE_RUBRICA) {
    throw new Error(`El nombre no debe exceder ${LIMITS_NUEVOS.MAX_NOMBRE_RUBRICA} caracteres`);
  }

  // Validar asignatura y grado
  if (!asignatura) {
    throw new Error('La asignatura es requerida');
  }
  if (!grado) {
    throw new Error('El grado es requerido');
  }

  // Validar criterios
  if (!criterios || !Array.isArray(criterios)) {
    throw new Error('Los criterios son requeridos');
  }
  if (criterios.length < LIMITS_NUEVOS.MIN_CRITERIOS_RUBRICA) {
    throw new Error(`La rúbrica debe tener al menos ${LIMITS_NUEVOS.MIN_CRITERIOS_RUBRICA} criterios`);
  }
  if (criterios.length > LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA) {
    throw new Error(`La rúbrica no debe tener más de ${LIMITS_NUEVOS.MAX_CRITERIOS_RUBRICA} criterios`);
  }

  // Validar cada criterio
  for (let i = 0; i < criterios.length; i++) {
    const criterio = criterios[i];

    if (!criterio.nombre || criterio.nombre.trim().length === 0) {
      throw new Error(`El nombre del criterio ${i + 1} es requerido`);
    }
    if (criterio.nombre.length > LIMITS_NUEVOS.MAX_NOMBRE_CRITERIO) {
      throw new Error(`El nombre del criterio ${i + 1} no debe exceder ${LIMITS_NUEVOS.MAX_NOMBRE_CRITERIO} caracteres`);
    }

    // Validar descriptores
    const descriptores = [
      criterio.descriptorNivel4,
      criterio.descriptorNivel3,
      criterio.descriptorNivel2,
      criterio.descriptorNivel1
    ];

    for (const descriptor of descriptores) {
      if (descriptor && descriptor.length > LIMITS_NUEVOS.MAX_DESCRIPTOR) {
        throw new Error(`Los descriptores del criterio ${i + 1} no deben exceder ${LIMITS_NUEVOS.MAX_DESCRIPTOR} caracteres`);
      }
    }
  }

  try {
    const rubricaId = generarId();
    const now = new Date().toISOString();

    // Guardar rúbrica
    await db.rubricas.add({
      id: rubricaId,
      nombre: nombre.trim(),
      asignatura,
      grado,
      esPredefinida: false,
      createdAt: now
    });

    // Guardar criterios
    for (const criterio of criterios) {
      const criterioId = generarId();
      await db.rubricaCriterios.add({
        id: criterioId,
        rubricaId,
        nombre: criterio.nombre.trim(),
        descriptorNivel4: criterio.descriptorNivel4 || '',
        descriptorNivel3: criterio.descriptorNivel3 || '',
        descriptorNivel2: criterio.descriptorNivel2 || '',
        descriptorNivel1: criterio.descriptorNivel1 || ''
      });
    }

    return rubricaId;
  } catch (cause) {
    if (cause.message && cause.message.includes('requerido')) {
      throw cause;
    }
    throw new Error('No se pudo crear la rúbrica personalizada. Intente nuevamente.', { cause });
  }
}

/**
 * Duplica una rúbrica existente (del catálogo o personalizada) creando una copia editable.
 * La copia se guarda como rúbrica personalizada (esPredefinida = false).
 *
 * @param {string} rubricaId - ID de la rúbrica a duplicar
 * @returns {Promise<string>} ID de la nueva rúbrica duplicada
 */
export async function duplicarRubrica(rubricaId) {
  if (!rubricaId) {
    throw new Error('El ID de la rúbrica es requerido');
  }

  try {
    // Buscar primero en el catálogo estático
    let rubricaOriginal = rubricasCatalogo.find(r => r.id === rubricaId);
    let criteriosOriginales;

    if (rubricaOriginal) {
      criteriosOriginales = rubricaOriginal.criterios;
    } else {
      // Buscar en la BD (rúbrica personalizada)
      rubricaOriginal = await db.rubricas.get(rubricaId);
      if (!rubricaOriginal) {
        throw new Error('Rúbrica no encontrada');
      }
      criteriosOriginales = await db.rubricaCriterios
        .where('rubricaId')
        .equals(rubricaId)
        .toArray();
    }

    const nuevoId = generarId();
    const now = new Date().toISOString();

    // Crear copia de la rúbrica
    await db.rubricas.add({
      id: nuevoId,
      nombre: `${rubricaOriginal.nombre} (copia)`,
      asignatura: rubricaOriginal.asignatura,
      grado: rubricaOriginal.grado,
      esPredefinida: false,
      createdAt: now
    });

    // Copiar criterios con nuevos IDs
    for (const criterio of criteriosOriginales) {
      const nuevoCriterioId = generarId();
      await db.rubricaCriterios.add({
        id: nuevoCriterioId,
        rubricaId: nuevoId,
        nombre: criterio.nombre,
        descriptorNivel4: criterio.descriptorNivel4 || '',
        descriptorNivel3: criterio.descriptorNivel3 || '',
        descriptorNivel2: criterio.descriptorNivel2 || '',
        descriptorNivel1: criterio.descriptorNivel1 || ''
      });
    }

    return nuevoId;
  } catch (cause) {
    if (cause.message === 'Rúbrica no encontrada') {
      throw cause;
    }
    throw new Error('No se pudo duplicar la rúbrica. Intente nuevamente.', { cause });
  }
}

/**
 * Aplica una rúbrica a un estudiante en una evaluación.
 * Guarda las selecciones de nivel por criterio, calcula la calificación final
 * y la almacena en la tabla de calificaciones.
 *
 * @param {string} rubricaId - ID de la rúbrica aplicada
 * @param {string} evaluacionId - ID de la evaluación
 * @param {string} estudianteId - ID del estudiante
 * @param {Array<{criterioId: string, nivel: number}>} selecciones - Nivel seleccionado por criterio
 * @returns {Promise<void>}
 */
export async function aplicarRubrica(rubricaId, evaluacionId, estudianteId, selecciones) {
  if (!rubricaId) {
    throw new Error('El ID de la rúbrica es requerido');
  }
  if (!evaluacionId) {
    throw new Error('El ID de la evaluación es requerido');
  }
  if (!estudianteId) {
    throw new Error('El ID del estudiante es requerido');
  }
  if (!selecciones || selecciones.length === 0) {
    throw new Error('Las selecciones de nivel son requeridas');
  }

  try {
    const now = new Date().toISOString();

    // Eliminar aplicaciones anteriores para garantizar idempotencia en re-aplicaciones
    await db.rubricaAplicaciones
      .where('[evaluacionId+estudianteId]')
      .equals([evaluacionId, estudianteId])
      .delete();

    // Guardar cada selección en rubricaAplicaciones
    for (const seleccion of selecciones) {
      const aplicacionId = generarId();
      await db.rubricaAplicaciones.add({
        id: aplicacionId,
        rubricaId,
        evaluacionId,
        estudianteId,
        criterioId: seleccion.criterioId,
        nivelSeleccionado: seleccion.nivel,
        fechaAplicacion: now
      });
    }

    // Calcular calificación final
    const calificacion = calcularCalificacionRubrica(selecciones);

    // Obtener la evaluación para conseguir el temaId
    const evaluacion = await db.evaluaciones.get(evaluacionId);
    const temaId = evaluacion ? evaluacion.temaId : null;

    // Buscar calificación existente para actualizar o crear
    const calificacionExistente = await db.calificaciones
      .where('[evaluacionId+estudianteId]')
      .equals([evaluacionId, estudianteId])
      .first();

    if (calificacionExistente) {
      // Actualizar calificación existente
      await db.calificaciones.update(calificacionExistente.id, {
        valor: calificacion,
        fechaRegistro: now
      });
    } else {
      // Crear nueva calificación
      const calificacionId = generarId();
      await db.calificaciones.add({
        id: calificacionId,
        estudianteId,
        evaluacionId,
        temaId,
        valor: calificacion,
        fechaRegistro: now,
        syncStatus: 0
      });
    }
  } catch (cause) {
    if (cause.message && (cause.message.includes('requerido') || cause.message.includes('requeridas'))) {
      throw cause;
    }
    throw new Error('No se pudo aplicar la rúbrica. Intente nuevamente.', { cause });
  }
}

/**
 * Detecta si existe un conflicto de calificación para un estudiante en una evaluación.
 * Verifica si ya tiene una calificación registrada previamente.
 *
 * @param {string} evaluacionId - ID de la evaluación
 * @param {string} estudianteId - ID del estudiante
 * @returns {Promise<{existe: boolean, calificacion?: number}>}
 */
export async function detectarConflicto(evaluacionId, estudianteId) {
  if (!evaluacionId) {
    throw new Error('El ID de la evaluación es requerido');
  }
  if (!estudianteId) {
    throw new Error('El ID del estudiante es requerido');
  }

  try {
    const calificacionExistente = await db.calificaciones
      .where('[evaluacionId+estudianteId]')
      .equals([evaluacionId, estudianteId])
      .first();

    if (calificacionExistente) {
      return { existe: true, calificacion: calificacionExistente.valor };
    }

    return { existe: false };
  } catch (cause) {
    throw new Error('No se pudo verificar el conflicto de calificación. Intente nuevamente.', { cause });
  }
}
