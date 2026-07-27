import { db } from '../data/db.js';
import mapeoSEP from '../data/mapeoSEP.json';

/**
 * Servicio para exportar datos en formato SEP (boleta oficial) y SISAT.
 * Incluye generación de boleta tabular y exportación CSV.
 */

const MAPEO_KEY = 'sep_mapeo_temas';

/**
 * Obtiene el mapeo de temas del profesor → asignaturas oficiales SEP almacenado en localStorage.
 * @param {string} grupoId
 * @returns {Object} Mapa { temaId: asignaturaId }
 */
export function obtenerMapeoTemas(grupoId) {
  try {
    const stored = localStorage.getItem(`${MAPEO_KEY}_${grupoId}`);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

/**
 * Guarda el mapeo de temas del profesor → asignaturas oficiales SEP en localStorage.
 * @param {string} grupoId
 * @param {Object} mapeo - Mapa { temaId: asignaturaId }
 */
export function guardarMapeoTemas(grupoId, mapeo) {
  localStorage.setItem(`${MAPEO_KEY}_${grupoId}`, JSON.stringify(mapeo));
}

/**
 * Obtiene las asignaturas oficiales SEP filtradas por grado.
 * @param {number|null} grado - Grado escolar (1-6) o null para todas
 * @returns {Array} Lista de asignaturas aplicables
 */
export function obtenerAsignaturasSEP(grado = null) {
  if (grado === null) return mapeoSEP.asignaturas;
  return mapeoSEP.asignaturas.filter(a => a.grados.includes(grado));
}

/**
 * Obtiene los indicadores SISAT predefinidos.
 * @returns {Array} Lista de indicadores SISAT
 */
export function obtenerIndicadoresSISAT() {
  return mapeoSEP.indicadoresSISAT;
}

/**
 * Genera datos de boleta SEP para un grupo y trimestre.
 * Calcula el promedio por asignatura oficial para cada alumno.
 * @param {string} grupoId - ID del grupo
 * @param {string} trimestre - ID del periodo/trimestre
 * @returns {Promise<{encabezados: string[], filas: Array<Array<string|number>>, metadata: Object}>}
 */
export async function generarBoletaSEP(grupoId, trimestre) {
  if (!grupoId) throw new Error('El grupo es requerido');
  if (!trimestre) throw new Error('El trimestre es requerido');

  // Obtener grupo para determinar grado
  const grupo = await db.grupos.get(grupoId);
  if (!grupo) throw new Error('Grupo no encontrado');

  const grado = parseInt(grupo.grado) || null;

  // Obtener asignaturas aplicables al grado
  const asignaturas = obtenerAsignaturasSEP(grado);

  // Obtener mapeo de temas → asignaturas
  const mapeo = obtenerMapeoTemas(grupoId);

  // Obtener estudiantes activos del grupo
  const estudiantes = await db.estudiantes
    .where('grupoId')
    .equals(grupoId)
    .and(s => s.activo === true)
    .toArray();

  estudiantes.sort((a, b) => a.numeroDeLista - b.numeroDeLista);

  // Obtener temas del grupo
  const temas = await db.temas.where('grupoId').equals(grupoId).toArray();

  // Obtener evaluaciones del trimestre para cada tema
  const evaluacionesPorTema = {};
  for (const tema of temas) {
    let evals = await db.evaluaciones.where('temaId').equals(tema.id).toArray();
    if (trimestre) {
      evals = evals.filter(e => e.periodoId === trimestre);
    }
    if (evals.length > 0) {
      evaluacionesPorTema[tema.id] = evals;
    }
  }

  // Agrupar temas por asignatura SEP usando el mapeo
  const temasPorAsignatura = {};
  for (const asignatura of asignaturas) {
    temasPorAsignatura[asignatura.id] = [];
  }

  for (const tema of temas) {
    const asignaturaId = mapeo[tema.id];
    if (asignaturaId && temasPorAsignatura[asignaturaId] !== undefined) {
      temasPorAsignatura[asignaturaId].push(tema.id);
    }
  }

  // Calcular promedio por alumno por asignatura
  const filas = [];

  for (const estudiante of estudiantes) {
    const fila = [estudiante.numeroDeLista, estudiante.nombreCompleto];

    for (const asignatura of asignaturas) {
      const temasAsignatura = temasPorAsignatura[asignatura.id] || [];
      let totalValor = 0;
      let totalCalificaciones = 0;

      for (const temaId of temasAsignatura) {
        const evaluaciones = evaluacionesPorTema[temaId] || [];
        for (const evaluacion of evaluaciones) {
          const calificaciones = await db.calificaciones
            .where('[evaluacionId+estudianteId]')
            .equals([evaluacion.id, estudiante.id])
            .toArray();

          for (const cal of calificaciones) {
            totalValor += cal.valor;
            totalCalificaciones++;
          }
        }
      }

      const promedio = totalCalificaciones > 0
        ? Math.round((totalValor / totalCalificaciones) * 10) / 10
        : '';

      fila.push(promedio);
    }

    filas.push(fila);
  }

  // Construir encabezados
  const encabezados = ['No.', 'Nombre del Alumno', ...asignaturas.map(a => a.nombre)];

  return {
    encabezados,
    filas,
    metadata: {
      grupo: grupo.nombre,
      grado: grupo.grado,
      trimestre,
      totalAlumnos: estudiantes.length,
      asignaturasMapeadas: Object.keys(mapeo).length,
      totalAsignaturas: asignaturas.length
    }
  };
}

/**
 * Genera datos SISAT para un grupo.
 * Retorna la estructura tabular con indicadores predefinidos.
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<{encabezados: string[], filas: Array<Array<string|number>>, indicadores: Array}>}
 */
export async function generarDatosSISAT(grupoId) {
  if (!grupoId) throw new Error('El grupo es requerido');

  const indicadores = obtenerIndicadoresSISAT();

  // Obtener estudiantes activos del grupo
  const estudiantes = await db.estudiantes
    .where('grupoId')
    .equals(grupoId)
    .and(s => s.activo === true)
    .toArray();

  estudiantes.sort((a, b) => a.numeroDeLista - b.numeroDeLista);

  // Los datos SISAT se llenan manualmente por el profesor,
  // aquí generamos la plantilla vacía para exportar
  const encabezados = ['No.', 'Nombre del Alumno', ...indicadores.map(i => i.nombre)];

  const filas = estudiantes.map(est => [
    est.numeroDeLista,
    est.nombreCompleto,
    ...indicadores.map(() => '')
  ]);

  return {
    encabezados,
    filas,
    indicadores
  };
}

/**
 * Convierte datos tabulares (encabezados + filas) a formato CSV.
 * @param {string[]} encabezados
 * @param {Array<Array<string|number>>} filas
 * @returns {string} Contenido CSV
 */
export function convertirACSV(encabezados, filas) {
  const escapar = (valor) => {
    const str = String(valor ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lineas = [
    encabezados.map(escapar).join(','),
    ...filas.map(fila => fila.map(escapar).join(','))
  ];

  return lineas.join('\n');
}

/**
 * Descarga contenido CSV como archivo en el navegador.
 * @param {string} contenidoCSV - String con contenido CSV
 * @param {string} nombreArchivo - Nombre del archivo (sin extensión)
 */
export function descargarCSV(contenidoCSV, nombreArchivo) {
  const blob = new Blob(['\uFEFF' + contenidoCSV], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nombreArchivo}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exporta la boleta SEP completa como CSV descargable.
 * @param {string} grupoId - ID del grupo
 * @param {string} trimestre - ID del periodo/trimestre
 * @returns {Promise<void>}
 */
export async function exportarBoletaSEPComoCSV(grupoId, trimestre) {
  const { encabezados, filas, metadata } = await generarBoletaSEP(grupoId, trimestre);
  const csv = convertirACSV(encabezados, filas);
  const nombre = `Boleta_SEP_${metadata.grupo}_Trimestre${trimestre}`.replace(/\s+/g, '_');
  descargarCSV(csv, nombre);
}

/**
 * Exporta el formato SISAT como CSV descargable (plantilla vacía).
 * @param {string} grupoId - ID del grupo
 * @returns {Promise<void>}
 */
export async function exportarSISATComoCSV(grupoId) {
  const { encabezados, filas } = await generarDatosSISAT(grupoId);
  const grupo = await db.grupos.get(grupoId);
  const csv = convertirACSV(encabezados, filas);
  const nombre = `SISAT_${grupo?.nombre || grupoId}`.replace(/\s+/g, '_');
  descargarCSV(csv, nombre);
}
