import { db } from '../data/db';

/**
 * Servicio para gestión de ciclo escolar.
 * Incluye funciones de clonación de grupos, alumnos y temas,
 * así como funciones para el modelo global de ciclos escolares.
 */

// --- Ciclo Escolar Global (Centro de Configuración) ---

/**
 * Mapa de tipos de división a cantidad de periodos.
 */
const DIVISION_PERIODOS = {
  bimestre: 5,
  trimestre: 3,
  semestre: 2,
  cuatrimestre: 3,
};

/**
 * Genera el nombre de un periodo según su tipo y número secuencial.
 * @param {string} tipoDivision - Tipo de división (bimestre, trimestre, semestre, cuatrimestre)
 * @param {number} numero - Número secuencial (1-based)
 * @returns {string} Nombre del periodo (ej. "Bimestre 1")
 */
export function generarNombrePeriodo(tipoDivision, numero) {
  const nombre = tipoDivision.charAt(0).toUpperCase() + tipoDivision.slice(1);
  return `${nombre} ${numero}`;
}

/**
 * Valida que la fecha de fin sea al menos 1 día posterior a la fecha de inicio.
 * @param {string} fechaInicio - Fecha de inicio ISO
 * @param {string} fechaFin - Fecha de fin ISO
 * @returns {boolean} true si las fechas son válidas
 */
export function validarFechasCiclo(fechaInicio, fechaFin) {
  const inicio = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  // fechaFin must be at least 1 day after fechaInicio
  const diff = fin.getTime() - inicio.getTime();
  return diff >= 86400000; // 24 * 60 * 60 * 1000
}

/**
 * Genera periodos con fechas distribuidas proporcionalmente dentro del rango del ciclo.
 * @param {string} fechaInicio - Fecha de inicio del ciclo (ISO date)
 * @param {string} fechaFin - Fecha de fin del ciclo (ISO date)
 * @param {string} tipoDivision - Tipo de división
 * @returns {Array<{ nombre: string, fechaInicio: string, fechaFin: string }>}
 */
export function generarPeriodos(fechaInicio, fechaFin, tipoDivision) {
  const cantidadPeriodos = DIVISION_PERIODOS[tipoDivision];
  if (!cantidadPeriodos) {
    throw new Error(`Tipo de división no válido: ${tipoDivision}`);
  }

  const inicio = new Date(fechaInicio);
  const fin = new Date(fechaFin);
  const totalMs = fin.getTime() - inicio.getTime();
  const msPorPeriodo = totalMs / cantidadPeriodos;

  const periodos = [];
  for (let i = 0; i < cantidadPeriodos; i++) {
    const periodoInicio = new Date(inicio.getTime() + msPorPeriodo * i);
    // La fecha de fin de cada periodo es el día anterior al inicio del siguiente,
    // excepto el último que termina en la fecha de fin del ciclo
    const periodoFin = i < cantidadPeriodos - 1
      ? new Date(inicio.getTime() + msPorPeriodo * (i + 1) - 86400000)
      : fin;

    periodos.push({
      nombre: generarNombrePeriodo(tipoDivision, i + 1),
      fechaInicio: periodoInicio.toISOString().split('T')[0],
      fechaFin: periodoFin.toISOString().split('T')[0],
    });
  }

  return periodos;
}

/**
 * Valida que los periodos no se solapen entre sí y que todos estén dentro del rango del ciclo.
 * @param {Array<{ fechaInicio: string, fechaFin: string }>} periodos - Periodos a validar
 * @param {string} cicloInicio - Fecha de inicio del ciclo
 * @param {string} cicloFin - Fecha de fin del ciclo
 * @returns {{ valido: boolean, error?: string }}
 */
export function validarPeriodosNoSolapados(periodos, cicloInicio, cicloFin) {
  const cicloInicioDate = new Date(cicloInicio);
  const cicloFinDate = new Date(cicloFin);

  for (let i = 0; i < periodos.length; i++) {
    const pInicio = new Date(periodos[i].fechaInicio);
    const pFin = new Date(periodos[i].fechaFin);

    // Verificar que las fechas del periodo estén dentro del rango del ciclo
    if (pInicio < cicloInicioDate || pFin > cicloFinDate) {
      return {
        valido: false,
        error: `Conflicto de fechas: el periodo ${i + 1} tiene fechas fuera del rango del ciclo escolar`,
      };
    }

    // Verificar que fecha inicio sea <= fecha fin del periodo
    if (pInicio > pFin) {
      return {
        valido: false,
        error: `Conflicto de fechas: el periodo ${i + 1} tiene fecha de inicio posterior a su fecha de fin`,
      };
    }

    // Verificar que no se solape con el periodo anterior
    if (i > 0) {
      const prevFin = new Date(periodos[i - 1].fechaFin);
      if (pInicio <= prevFin) {
        return {
          valido: false,
          error: `Conflicto de fechas: el periodo ${i + 1} se solapa con el periodo ${i}`,
        };
      }
    }
  }

  return { valido: true };
}

/**
 * Crea un ciclo escolar con periodos auto-generados o custom.
 * @param {{ fechaInicio: string, fechaFin: string, tipoDivision: string, periodosCustom?: Array }} data
 * @returns {Promise<{ cicloId: number, periodos: Array }>}
 * @throws {Error} Si las fechas son inválidas o el tipo de división no es válido
 */
export async function crearCicloEscolarGlobal(data) {
  const { fechaInicio, fechaFin, tipoDivision, periodosCustom } = data;

  // Validar fechas
  if (!validarFechasCiclo(fechaInicio, fechaFin)) {
    throw new Error('La fecha de fin debe ser posterior a la fecha de inicio');
  }

  // Validar tipo de división
  if (!DIVISION_PERIODOS[tipoDivision]) {
    throw new Error(`Tipo de división no válido: ${tipoDivision}. Opciones: bimestre, trimestre, semestre, cuatrimestre`);
  }

  // Usar periodos custom si se proporcionan, o auto-generar
  const periodosGenerados = (periodosCustom && periodosCustom.length > 0)
    ? periodosCustom
    : generarPeriodos(fechaInicio, fechaFin, tipoDivision);

  // Validar que no se solapen
  const validacion = validarPeriodosNoSolapados(periodosGenerados, fechaInicio, fechaFin);
  if (!validacion.valido) {
    throw new Error(validacion.error);
  }

  // Guardar ciclo escolar
  const cicloId = await db.ciclosEscolares.add({
    fechaInicio,
    fechaFin,
    tipoDivision,
  });

  // Guardar periodos globales
  const periodosConCiclo = periodosGenerados.map(p => ({
    cicloEscolarId: cicloId,
    nombre: p.nombre,
    fechaInicio: p.fechaInicio,
    fechaFin: p.fechaFin,
  }));

  await db.periodosGlobales.bulkAdd(periodosConCiclo);

  // Obtener los periodos recién creados para retornarlos con sus IDs
  const periodosGuardados = await db.periodosGlobales
    .where('cicloEscolarId')
    .equals(cicloId)
    .toArray();

  return { cicloId, periodos: periodosGuardados };
}

/**
 * Obtiene todos los ciclos escolares con sus periodos.
 * @returns {Promise<Array<{ id: number, fechaInicio: string, fechaFin: string, tipoDivision: string, periodos: Array }>>}
 */
export async function getCiclosEscolares() {
  const ciclos = await db.ciclosEscolares.toArray();

  const ciclosConPeriodos = await Promise.all(
    ciclos.map(async (ciclo) => {
      const periodos = await db.periodosGlobales
        .where('cicloEscolarId')
        .equals(ciclo.id)
        .toArray();
      return { ...ciclo, periodos };
    })
  );

  return ciclosConPeriodos;
}

/**
 * Elimina un ciclo escolar y sus periodos asociados.
 * Verifica que no tenga calificaciones registradas antes de eliminar.
 * @param {number} cicloId - ID del ciclo escolar a eliminar
 * @returns {Promise<void>}
 * @throws {Error} Si el ciclo tiene calificaciones registradas
 */
export async function eliminarCicloEscolar(cicloId) {
  // Obtener los grupos asociados a este ciclo escolar
  const gruposAsociados = await db.grupos
    .where('cicloEscolarId')
    .equals(cicloId)
    .toArray();

  // Verificar si alguno de los grupos tiene calificaciones
  if (gruposAsociados.length > 0) {
    const grupoIds = gruposAsociados.map(g => g.id);
    // Buscar temas de esos grupos
    const temas = await db.temas
      .where('grupoId')
      .anyOf(grupoIds)
      .toArray();

    if (temas.length > 0) {
      const temaIds = temas.map(t => t.id);
      // Buscar calificaciones asociadas a esos temas
      const calificacion = await db.calificaciones
        .where('temaId')
        .anyOf(temaIds)
        .first();

      if (calificacion) {
        throw new Error('No se puede eliminar un ciclo escolar con calificaciones registradas');
      }
    }
  }

  // También verificar periodos globales asociados — si alguno tiene calificaciones vía evaluaciones con periodoId
  const periodosGlobales = await db.periodosGlobales
    .where('cicloEscolarId')
    .equals(cicloId)
    .toArray();

  if (periodosGlobales.length > 0) {
    const periodoIds = periodosGlobales.map(p => p.id);
    // Verificar si hay evaluaciones vinculadas a estos periodos
    for (const periodoId of periodoIds) {
      const evaluacion = await db.evaluaciones
        .where('periodoId')
        .equals(periodoId)
        .first();
      if (evaluacion) {
        // Verificar si la evaluación tiene calificaciones
        const cal = await db.calificaciones
          .where('evaluacionId')
          .equals(evaluacion.id)
          .first();
        if (cal) {
          throw new Error('No se puede eliminar un ciclo escolar con calificaciones registradas');
        }
      }
    }
  }

  // Eliminar periodos globales asociados
  await db.periodosGlobales
    .where('cicloEscolarId')
    .equals(cicloId)
    .delete();

  // Eliminar el ciclo escolar
  await db.ciclosEscolares.delete(cicloId);
}

/**
 * Obtiene todos los grupos existentes.
 * @returns {Promise<Array>} Lista de grupos
 */
export async function getGruposExistentes() {
  return db.grupos.toArray();
}

/**
 * Obtiene estudiantes de un grupo específico.
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<Array>} Lista de estudiantes del grupo
 */
export async function getEstudiantesPorGrupo(grupoId) {
  return db.estudiantes.where('grupoId').equals(grupoId).toArray();
}

/**
 * Obtiene temas de un grupo específico.
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<Array>} Lista de temas del grupo
 */
export async function getTemasPorGrupo(grupoId) {
  return db.temas.where('grupoId').equals(grupoId).toArray();
}

/**
 * Clona grupos existentes con nuevos IDs.
 * @param {Array<string>} grupoIds - IDs de los grupos a clonar
 * @returns {Promise<Array>} Nuevos grupos creados
 */
export async function clonarGrupos(grupoIds) {
  const gruposOriginales = await db.grupos.where('id').anyOf(grupoIds).toArray();
  const nuevosGrupos = gruposOriginales.map(grupo => ({
    ...grupo,
    id: crypto.randomUUID(),
    nombre: grupo.nombre,
    grado: grupo.grado,
    syncStatus: 0,
    _origenId: grupo.id, // referencia temporal para clonar alumnos/temas
  }));
  await db.grupos.bulkAdd(nuevosGrupos.map(({ _origenId, ...g }) => g));
  return nuevosGrupos;
}

/**
 * Clona estudiantes de un grupo origen a un grupo destino.
 * @param {string} grupoOrigenId - ID del grupo origen
 * @param {string} grupoDestinoId - ID del grupo destino
 * @returns {Promise<Array>} Nuevos estudiantes creados
 */
export async function clonarEstudiantes(grupoOrigenId, grupoDestinoId) {
  const estudiantes = await db.estudiantes.where('grupoId').equals(grupoOrigenId).toArray();
  const nuevosEstudiantes = estudiantes.map(est => ({
    id: crypto.randomUUID(),
    grupoId: grupoDestinoId,
    nombreCompleto: est.nombreCompleto,
    numeroDeLista: est.numeroDeLista,
    activo: true,
    syncStatus: 0,
  }));
  await db.estudiantes.bulkAdd(nuevosEstudiantes);
  return nuevosEstudiantes;
}

/**
 * Clona temas de un grupo origen a un grupo destino.
 * @param {string} grupoOrigenId - ID del grupo origen
 * @param {string} grupoDestinoId - ID del grupo destino
 * @returns {Promise<Array>} Nuevos temas creados
 */
export async function clonarTemas(grupoOrigenId, grupoDestinoId) {
  const temas = await db.temas.where('grupoId').equals(grupoOrigenId).toArray();
  const nuevosTemas = temas.map(tema => ({
    id: crypto.randomUUID(),
    grupoId: grupoDestinoId,
    nombre: tema.nombre,
    syncStatus: 0,
  }));
  await db.temas.bulkAdd(nuevosTemas);
  return nuevosTemas;
}

/**
 * Crea nuevos grupos desde datos proporcionados por el wizard.
 * @param {Array<{nombre: string, grado: string}>} datosGrupos - Datos de los nuevos grupos
 * @returns {Promise<Array>} Grupos creados
 */
export async function crearGruposNuevos(datosGrupos) {
  const nuevosGrupos = datosGrupos.map(g => ({
    id: crypto.randomUUID(),
    nombre: g.nombre,
    grado: g.grado,
    syncStatus: 0,
  }));
  await db.grupos.bulkAdd(nuevosGrupos);
  return nuevosGrupos;
}

/**
 * Crea nuevos temas para un grupo.
 * @param {string} grupoId - ID del grupo
 * @param {Array<string>} nombresTemas - Nombres de los temas
 * @returns {Promise<Array>} Temas creados
 */
export async function crearTemasNuevos(grupoId, nombresTemas) {
  const nuevosTemas = nombresTemas.map(nombre => ({
    id: crypto.randomUUID(),
    grupoId,
    nombre,
    syncStatus: 0,
  }));
  await db.temas.bulkAdd(nuevosTemas);
  return nuevosTemas;
}

/**
 * Importa estudiantes desde datos CSV parseados.
 * @param {string} grupoId - ID del grupo destino
 * @param {Array<{nombreCompleto: string, numeroDeLista: number}>} estudiantes - Datos de estudiantes
 * @returns {Promise<Array>} Estudiantes creados
 */
export async function importarEstudiantesCSV(grupoId, estudiantes) {
  const nuevosEstudiantes = estudiantes.map(est => ({
    id: crypto.randomUUID(),
    grupoId,
    nombreCompleto: est.nombreCompleto,
    numeroDeLista: est.numeroDeLista,
    activo: true,
    syncStatus: 0,
  }));
  await db.estudiantes.bulkAdd(nuevosEstudiantes);
  return nuevosEstudiantes;
}

/**
 * Guarda los periodos (trimestres) del ciclo escolar.
 * @param {string} grupoId - ID del grupo
 * @param {Array<{nombre: string, fechaInicio: string, fechaFin: string}>} periodos - Datos de periodos
 * @returns {Promise<Array>} Periodos creados
 */
export async function guardarPeriodos(grupoId, periodos) {
  const registros = periodos.map(p => ({
    id: crypto.randomUUID(),
    grupoId,
    periodoId: p.nombre,
    fechaInicio: p.fechaInicio,
    fechaFin: p.fechaFin,
  }));
  await db.cicloEscolar.bulkAdd(registros);
  return registros;
}

/**
 * Ejecuta la creación completa de un ciclo escolar.
 * @param {object} datosCiclo - Todos los datos recopilados por el wizard
 * @param {Array} datosCiclo.periodos - Fechas de trimestres
 * @param {Array} datosCiclo.grupos - Grupos a crear/clonar
 * @param {object} datosCiclo.alumnos - Mapa de grupoId → datos de alumnos
 * @param {object} datosCiclo.temas - Mapa de grupoId → datos de temas
 * @returns {Promise<{grupos: Array, periodos: Array}>} Resultado de la creación
 */
export async function crearCicloEscolar(datosCiclo) {
  const { periodos, grupos, alumnos, temas } = datosCiclo;
  const resultados = { grupos: [], periodos: [] };

  // 1. Crear grupos
  for (const grupo of grupos) {
    let nuevoGrupo;
    if (grupo.clonarDe) {
      const [clonado] = await clonarGrupos([grupo.clonarDe]);
      nuevoGrupo = clonado;
    } else {
      const [creado] = await crearGruposNuevos([{ nombre: grupo.nombre, grado: grupo.grado }]);
      nuevoGrupo = creado;
    }
    resultados.grupos.push(nuevoGrupo);

    // 2. Alumnos para este grupo
    const alumnosGrupo = alumnos[grupo.id || grupo.nombre];
    if (alumnosGrupo) {
      if (alumnosGrupo.clonarDe) {
        await clonarEstudiantes(alumnosGrupo.clonarDe, nuevoGrupo.id);
      } else if (alumnosGrupo.lista && alumnosGrupo.lista.length > 0) {
        await importarEstudiantesCSV(nuevoGrupo.id, alumnosGrupo.lista);
      }
    }

    // 3. Temas para este grupo
    const temasGrupo = temas[grupo.id || grupo.nombre];
    if (temasGrupo) {
      if (temasGrupo.clonarDe) {
        await clonarTemas(temasGrupo.clonarDe, nuevoGrupo.id);
      } else if (temasGrupo.lista && temasGrupo.lista.length > 0) {
        await crearTemasNuevos(nuevoGrupo.id, temasGrupo.lista);
      }
    }

    // 4. Periodos para este grupo
    if (periodos && periodos.length > 0) {
      const periodosCreados = await guardarPeriodos(nuevoGrupo.id, periodos);
      resultados.periodos.push(...periodosCreados);
    }
  }

  return resultados;
}

/**
 * Parsea un archivo CSV de estudiantes.
 * Espera formato: nombreCompleto,numeroDeLista (una columna o dos)
 * @param {string} csvText - Contenido del CSV como texto
 * @returns {Array<{nombreCompleto: string, numeroDeLista: number}>} Estudiantes parseados
 */
export function parsearCSVEstudiantes(csvText) {
  const lineas = csvText.trim().split('\n');
  const estudiantes = [];

  if (lineas.length === 0) return estudiantes;

  // Detectar encabezado y columna de nombre
  const firstLine = lineas[0].toLowerCase().trim();
  const nameKeywords = ['nombre', 'alumno', 'estudiante', 'name', 'nombre completo', 'nombre alumno'];
  const numKeywords = ['lista', 'numero', 'número', 'num', 'no.', 'no', '#'];

  let hasHeader = nameKeywords.some(k => firstLine.includes(k)) || numKeywords.some(k => firstLine.includes(k));
  let nameColIndex = 0;
  let numColIndex = -1;

  if (hasHeader) {
    const headerCols = lineas[0].split(/[,;]/).map(c => c.trim().toLowerCase().replace(/^["']|["']$/g, ''));
    for (let i = 0; i < headerCols.length; i++) {
      if (nameKeywords.some(k => headerCols[i].includes(k))) { nameColIndex = i; break; }
    }
    for (let i = 0; i < headerCols.length; i++) {
      if (i !== nameColIndex && numKeywords.some(k => headerCols[i].includes(k))) { numColIndex = i; break; }
    }
  }

  const startIndex = hasHeader ? 1 : 0;

  for (let i = startIndex; i < lineas.length; i++) {
    const linea = lineas[i].trim();
    if (!linea) continue;

    const separator = linea.includes(';') ? ';' : ',';
    const partes = linea.split(separator).map(p => p.trim().replace(/^["']|["']$/g, ''));

    const nombre = (partes[nameColIndex] || '').trim();
    const numero = numColIndex >= 0 ? parseInt(partes[numColIndex], 10) : NaN;

    if (nombre) {
      estudiantes.push({
        nombreCompleto: nombre,
        numeroDeLista: !isNaN(numero) ? numero : (estudiantes.length + 1),
      });
    }
  }

  return estudiantes;
}


// --- Funciones de integración con Calendario ---

/**
 * Elimina todos los eventos de calendario de tipo "periodo" (globales, grupoId null).
 * Evita duplicados antes de registrar nuevos eventos.
 * @returns {Promise<void>}
 */
export async function limpiarEventosPeriodo() {
  const eventosPeriodo = await db.eventosCalendario
    .where('tipo')
    .equals('periodo')
    .and(e => e.grupoId === null || e.grupoId === undefined)
    .toArray();

  if (eventosPeriodo.length > 0) {
    await db.eventosCalendario.bulkDelete(eventosPeriodo.map(e => e.id));
  }
}

/**
 * Formatea las fechas de un ciclo escolar como label legible.
 * @param {string} fechaInicio
 * @param {string} fechaFin
 * @returns {string}
 */
function formatCicloLabelInternal(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return '';
  const MESES_ABREV = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const [yearInicio, monthInicio] = fechaInicio.split('-').map(Number);
  const [yearFin, monthFin] = fechaFin.split('-').map(Number);

  if (yearFin - yearInicio >= 1) {
    return `${yearInicio} - ${yearFin}`;
  }
  return `${MESES_ABREV[monthInicio - 1]} - ${MESES_ABREV[monthFin - 1]} ${yearFin}`;
}

/**
 * Registra eventos de calendario para el ciclo y sus periodos.
 * Crea eventos de "Inicio de ciclo", "Fin de ciclo", y para cada periodo su inicio y fin.
 * Limpia eventos previos de tipo "periodo" para evitar duplicados.
 * @param {Array} periodos - Periodos con nombre, fechaInicio, fechaFin
 * @param {string} cicloFechaInicio
 * @param {string} cicloFechaFin
 * @returns {Promise<void>}
 */
export async function registrarPeriodosEnCalendario(periodos, cicloFechaInicio, cicloFechaFin) {
  await limpiarEventosPeriodo();

  const cicloLabel = formatCicloLabelInternal(cicloFechaInicio, cicloFechaFin);
  const eventos = [];

  eventos.push({
    id: crypto.randomUUID(),
    grupoId: null,
    temaId: null,
    evaluacionId: null,
    fecha: cicloFechaInicio,
    fechaFin: cicloFechaInicio,
    tipo: 'periodo',
    nombre: `Inicio de ciclo ${cicloLabel}`,
    syncStatus: 0,
  });

  periodos.forEach((periodo) => {
    eventos.push({
      id: crypto.randomUUID(),
      grupoId: null,
      temaId: null,
      evaluacionId: null,
      fecha: periodo.fechaInicio,
      fechaFin: periodo.fechaInicio,
      tipo: 'periodo',
      nombre: `Inicio de ${periodo.nombre}`,
      syncStatus: 0,
    });
    eventos.push({
      id: crypto.randomUUID(),
      grupoId: null,
      temaId: null,
      evaluacionId: null,
      fecha: periodo.fechaFin,
      fechaFin: periodo.fechaFin,
      tipo: 'periodo',
      nombre: `Fin de ${periodo.nombre}`,
      syncStatus: 0,
    });
  });

  eventos.push({
    id: crypto.randomUUID(),
    grupoId: null,
    temaId: null,
    evaluacionId: null,
    fecha: cicloFechaFin,
    fechaFin: cicloFechaFin,
    tipo: 'periodo',
    nombre: `Fin de ciclo ${cicloLabel}`,
    syncStatus: 0,
  });

  await db.eventosCalendario.bulkAdd(eventos);
}

/**
 * Genera las fechas preset SEP para los 3 trimestres oficiales.
 * Función pura.
 * @param {number} mes - Mes actual (1-12)
 * @param {number} anio - Año actual
 * @returns {{
 *   cicloAnioInicio: number,
 *   tipoDivision: 'trimestre',
 *   periodos: Array<{nombre: string, fechaInicio: string, fechaFin: string}>
 * }}
 */
export function generarPresetSEP(mes, anio) {
  // Determinar el año de inicio del ciclo escolar
  // Si mes está entre agosto(8) y diciembre(12), el ciclo inicia en el año actual
  // Si mes está entre enero(1) y julio(7), el ciclo inició el año anterior
  const cicloAnioInicio = mes >= 8 ? anio : anio - 1;

  // Generar fechas de los 3 trimestres SEP oficiales
  const periodos = [
    {
      nombre: 'Trimestre 1',
      fechaInicio: `${cicloAnioInicio}-09-01`,
      fechaFin: `${cicloAnioInicio}-11-30`,
    },
    {
      nombre: 'Trimestre 2',
      fechaInicio: `${cicloAnioInicio}-12-01`,
      fechaFin: `${cicloAnioInicio + 1}-03-31`,
    },
    {
      nombre: 'Trimestre 3',
      fechaInicio: `${cicloAnioInicio + 1}-04-01`,
      fechaFin: `${cicloAnioInicio + 1}-07-15`,
    },
  ];

  return {
    cicloAnioInicio,
    tipoDivision: 'trimestre',
    periodos,
  };
}
