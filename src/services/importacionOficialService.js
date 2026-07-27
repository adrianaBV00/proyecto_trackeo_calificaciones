import { createWorker } from 'tesseract.js';
import { db } from '../data/db.js';
import { LIMITS_NUEVOS, SYNC_STATUS } from '../data/constants.js';

/**
 * Servicio de importación oficial de listados SIIE/SIGE.
 * Permite importar estudiantes desde archivos CSV o PDF escaneados (OCR).
 * Soporta detección automática de delimitador y codificación para CSV,
 * y procesamiento OCR con Tesseract.js para PDF.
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
 * Procesa un archivo de listado oficial (CSV o PDF).
 * Punto de entrada principal que detecta el tipo de archivo y lo enruta
 * al procesador correspondiente.
 *
 * @param {File} archivo - Archivo CSV o PDF a procesar
 * @param {function} [onProgress] - Callback de progreso para PDF/OCR (recibe 0-100)
 * @returns {Promise<{registros: Array<{nombreCompleto: string, numeroDeLista: number, curp?: string}>, errores: Array<{fila: number, causa: string}>}>}
 */
export async function procesarArchivo(archivo, onProgress) {
  if (!archivo) {
    throw new Error('El archivo es requerido');
  }

  const tipo = archivo.type || '';
  const nombre = archivo.name || '';
  const extension = nombre.split('.').pop().toLowerCase();

  // Validar tipo de archivo
  const esCSV = tipo === 'text/csv' || tipo === 'text/plain' || extension === 'csv';
  const esPDF = tipo === 'application/pdf' || extension === 'pdf';

  if (!esCSV && !esPDF) {
    throw new Error('Formato de archivo no soportado. Solo se aceptan archivos CSV o PDF');
  }

  // Validar tamaño
  const tamanoMB = archivo.size / (1024 * 1024);

  if (esCSV && tamanoMB > LIMITS_NUEVOS.MAX_CSV_SIZE_MB) {
    throw new Error(`El archivo CSV excede el límite de ${LIMITS_NUEVOS.MAX_CSV_SIZE_MB} MB`);
  }

  if (esPDF && tamanoMB > LIMITS_NUEVOS.MAX_PDF_IMPORT_SIZE_MB) {
    throw new Error(`El archivo PDF excede el límite de ${LIMITS_NUEVOS.MAX_PDF_IMPORT_SIZE_MB} MB`);
  }

  try {
    if (esCSV) {
      return await procesarCSV(archivo);
    } else {
      return await procesarPDFconOCR(archivo, onProgress);
    }
  } catch (cause) {
    // Re-lanzar errores ya formateados
    if (cause.message.startsWith('Formato') ||
        cause.message.startsWith('El archivo') ||
        cause.message.startsWith('No se pudo') ||
        cause.message.startsWith('El procesamiento')) {
      throw cause;
    }
    throw new Error('Error al procesar el archivo. Verifique el formato e intente nuevamente.', { cause });
  }
}

/**
 * Detecta el formato de un archivo CSV: delimitador y codificación.
 * Analiza la frecuencia de comas vs punto y coma para determinar el delimitador.
 *
 * @param {string} contenido - Contenido del archivo CSV como texto
 * @returns {{delimitador: string, codificacion: string}}
 */
export function detectarFormatoCSV(contenido) {
  if (!contenido || typeof contenido !== 'string') {
    return { delimitador: ',', codificacion: 'UTF-8' };
  }

  // Contar ocurrencias de posibles delimitadores
  const comas = (contenido.match(/,/g) || []).length;
  const puntoYComa = (contenido.match(/;/g) || []).length;

  const delimitador = puntoYComa > comas ? ';' : ',';

  // Detectar codificación basándose en caracteres problemáticos
  // Si tiene caracteres corruptos típicos de Latin-1 leído como UTF-8
  const tieneCaracteresLatin1 = /[\xC0-\xFF]/.test(contenido) &&
    !/[\u0100-\uFFFF]/.test(contenido);
  const codificacion = tieneCaracteresLatin1 ? 'Latin-1' : 'UTF-8';

  return { delimitador, codificacion };
}

/**
 * Lee y procesa un archivo CSV de listado oficial.
 * Detecta automáticamente el delimitador y la codificación.
 * Extrae número de lista, nombre completo y CURP (opcional).
 *
 * @param {File} archivo - Archivo CSV a procesar
 * @returns {Promise<{registros: Array<{nombreCompleto: string, numeroDeLista: number, curp?: string}>, errores: Array<{fila: number, causa: string}>}>}
 */
export async function procesarCSV(archivo) {
  if (!archivo) {
    throw new Error('El archivo es requerido');
  }

  let contenido;

  try {
    // Intentar leer como UTF-8 primero
    contenido = await leerArchivoComoTexto(archivo, 'UTF-8');

    // Verificar si hay problemas de codificación (caracteres de reemplazo)
    if (contenido.includes('\uFFFD')) {
      // Reintentar con Latin-1
      contenido = await leerArchivoComoTexto(archivo, 'ISO-8859-1');
    }
  } catch (cause) {
    throw new Error('No se pudo leer el archivo CSV. Verifique que el archivo no esté dañado.', { cause });
  }

  // Remover BOM si existe
  contenido = contenido.replace(/^\uFEFF/, '');

  const { delimitador } = detectarFormatoCSV(contenido);

  // Normalizar finales de línea
  contenido = contenido.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Dividir en líneas no vacías
  const lineas = contenido.split('\n').filter(l => l.trim().length > 0);

  if (lineas.length === 0) {
    throw new Error('El archivo CSV está vacío o no contiene datos válidos');
  }

  // Detectar encabezado
  const primeraLinea = lineas[0].toLowerCase();
  const esEncabezado = detectarEncabezado(primeraLinea);
  const indiceInicio = esEncabezado ? 1 : 0;

  // Detectar columnas del encabezado
  const columnas = esEncabezado
    ? detectarColumnas(lineas[0], delimitador)
    : null;

  const lineasDatos = lineas.slice(indiceInicio);
  const registros = [];
  const errores = [];

  // Limitar a 60 registros
  const lineasLimitadas = lineasDatos.slice(0, LIMITS_NUEVOS.MAX_REGISTROS_IMPORTACION);

  for (let i = 0; i < lineasLimitadas.length; i++) {
    const linea = lineasLimitadas[i];
    const campos = parsearLineaCSV(linea, delimitador);

    if (campos.length < 2) {
      errores.push({ fila: i + 1, causa: 'Fila con datos insuficientes (se requiere al menos número y nombre)' });
      continue;
    }

    const registro = extraerRegistroCSV(campos, columnas);

    if (registro) {
      registros.push(registro);
    } else {
      errores.push({ fila: i + 1, causa: 'No se pudo extraer número de lista o nombre del estudiante' });
    }
  }

  // Avisar si se truncaron registros
  if (lineasDatos.length > LIMITS_NUEVOS.MAX_REGISTROS_IMPORTACION) {
    errores.push({
      fila: 0,
      causa: `Se procesaron solo los primeros ${LIMITS_NUEVOS.MAX_REGISTROS_IMPORTACION} registros. El archivo contiene ${lineasDatos.length} filas.`
    });
  }

  return { registros, errores };
}

/**
 * Procesa un archivo PDF escaneado mediante OCR (Tesseract.js).
 * Extrae número de lista y nombre completo con un timeout de 45 segundos.
 *
 * @param {File} archivo - Archivo PDF a procesar
 * @param {function} [onProgress] - Callback de progreso (recibe 0-100)
 * @returns {Promise<{registros: Array<{nombreCompleto: string, numeroDeLista: number}>, errores: Array<{fila: number, causa: string}>}>}
 */
export async function procesarPDFconOCR(archivo, onProgress) {
  if (!archivo) {
    throw new Error('El archivo es requerido');
  }

  let worker = null;

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error('El procesamiento OCR excedió el tiempo máximo de 45 segundos. Intente con un archivo de mejor calidad o use la importación CSV.'));
    }, LIMITS_NUEVOS.OCR_IMPORT_MAX_MS);
  });

  const ocrPromise = (async () => {
    const loggerFn = (m) => {
      if (onProgress && m.progress !== undefined) {
        // Normalizar progreso a 0-100
        const porcentaje = Math.round(m.progress * 100);
        onProgress(porcentaje);
      }
    };

    worker = await createWorker('spa', 1, {
      logger: loggerFn,
    });

    const { data: { text } } = await worker.recognize(archivo);
    return text;
  })();

  let textoExtraido;

  try {
    textoExtraido = await Promise.race([ocrPromise, timeoutPromise]);
  } catch (cause) {
    if (worker) {
      try { await worker.terminate(); } catch { /* ignorar */ }
    }
    if (cause.message.includes('tiempo máximo')) {
      throw cause;
    }
    throw new Error('No se pudo procesar el PDF. Verifique la calidad del escaneo o use la importación CSV.', { cause });
  } finally {
    if (worker) {
      try { await worker.terminate(); } catch { /* ignorar */ }
    }
  }

  if (!textoExtraido || textoExtraido.trim().length === 0) {
    throw new Error('No se pudieron reconocer datos del documento. Verifique la calidad del escaneo o utilice la importación CSV.');
  }

  // Extraer registros del texto OCR
  const registros = [];
  const errores = [];
  const lineas = textoExtraido.split('\n').filter(l => l.trim().length > 0);

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i].trim();
    const resultado = extraerRegistroOCR(linea);

    if (resultado) {
      registros.push(resultado);
    }
  }

  // Limitar a 60 registros
  if (registros.length > LIMITS_NUEVOS.MAX_REGISTROS_IMPORTACION) {
    const registrosLimitados = registros.slice(0, LIMITS_NUEVOS.MAX_REGISTROS_IMPORTACION);
    errores.push({
      fila: 0,
      causa: `Se importaron solo los primeros ${LIMITS_NUEVOS.MAX_REGISTROS_IMPORTACION} registros.`
    });
    return { registros: registrosLimitados, errores };
  }

  if (registros.length === 0) {
    throw new Error('No se pudieron reconocer datos del documento. Verifique la calidad del escaneo o utilice la importación CSV.');
  }

  return { registros, errores };
}

/**
 * Valida los registros importados antes de insertarlos en la base de datos.
 * Verifica nombre (no vacío, ≤100 chars), número de lista (1-60, único)
 * y detecta duplicados por coincidencia exacta de nombre.
 *
 * @param {Array<{nombreCompleto: string, numeroDeLista: number, curp?: string}>} registros - Registros a validar
 * @param {Array<{id: string, nombreCompleto: string, numeroDeLista: number}>} estudiantesExistentes - Estudiantes ya en el grupo
 * @returns {{validos: Array, errores: Array<{fila: number, causa: string}>, duplicados: Array<{fila: number, registro: Object, existente: Object}>}}
 */
export function validarRegistrosImportacion(registros, estudiantesExistentes = []) {
  if (!registros || !Array.isArray(registros)) {
    return { validos: [], errores: [{ fila: 0, causa: 'No hay registros para validar' }], duplicados: [] };
  }

  const validos = [];
  const errores = [];
  const duplicados = [];
  const numerosVistos = new Set();

  for (let i = 0; i < registros.length; i++) {
    const r = registros[i];

    // Validar nombre
    if (!r.nombreCompleto || r.nombreCompleto.trim().length === 0) {
      errores.push({ fila: i + 1, causa: 'Nombre vacío' });
      continue;
    }

    if (r.nombreCompleto.trim().length > 100) {
      errores.push({ fila: i + 1, causa: 'Nombre excede 100 caracteres' });
      continue;
    }

    // Validar número de lista
    const numero = Number(r.numeroDeLista);
    if (!Number.isFinite(numero) || !Number.isInteger(numero) || numero < 1 || numero > 60) {
      errores.push({ fila: i + 1, causa: 'Número de lista fuera de rango (1-60)' });
      continue;
    }

    // Verificar duplicados de número dentro del archivo
    if (numerosVistos.has(numero)) {
      errores.push({ fila: i + 1, causa: 'Número de lista duplicado en archivo' });
      continue;
    }

    numerosVistos.add(numero);

    // Detectar duplicados por nombre exacto con estudiantes existentes
    const existente = estudiantesExistentes.find(
      e => e.nombreCompleto.toLowerCase().trim() === r.nombreCompleto.toLowerCase().trim()
    );

    if (existente) {
      duplicados.push({ fila: i + 1, registro: r, existente });
    } else {
      validos.push({
        nombreCompleto: r.nombreCompleto.trim(),
        numeroDeLista: numero,
        ...(r.curp ? { curp: r.curp.trim() } : {})
      });
    }
  }

  return { validos, errores, duplicados };
}

/**
 * Importa estudiantes válidos al grupo especificado en la base de datos.
 * Inserta los registros en la tabla de estudiantes de Dexie.
 *
 * @param {Array<{nombreCompleto: string, numeroDeLista: number, curp?: string}>} registros - Registros validados
 * @param {string} grupoId - ID del grupo donde importar
 * @returns {Promise<{importados: number, erroresImportacion: Array<{fila: number, causa: string}>}>}
 */
export async function importarEstudiantes(registros, grupoId) {
  if (!registros || registros.length === 0) {
    throw new Error('No hay registros para importar');
  }

  if (!grupoId) {
    throw new Error('El grupo es requerido para la importación');
  }

  const importados = [];
  const erroresImportacion = [];
  const now = new Date().toISOString();

  try {
    for (let i = 0; i < registros.length; i++) {
      const r = registros[i];

      try {
        const id = generarId();
        const estudiante = {
          id,
          grupoId,
          nombreCompleto: r.nombreCompleto.trim(),
          numeroDeLista: r.numeroDeLista,
          activo: true,
          createdAt: now,
          updatedAt: now,
          syncStatus: SYNC_STATUS.PENDING,
          bapEtiquetas: []
        };

        if (r.curp) {
          estudiante.curp = r.curp.trim();
        }

        await db.estudiantes.add(estudiante);
        importados.push(id);
      } catch (error) {
        erroresImportacion.push({
          fila: i + 1,
          causa: error.message || 'Error al insertar el estudiante en la base de datos'
        });
      }
    }

    return { importados: importados.length, erroresImportacion };
  } catch (cause) {
    throw new Error('Error al importar estudiantes. Algunos registros pueden haberse guardado parcialmente.', { cause });
  }
}

// === Funciones auxiliares internas ===

/**
 * Lee un archivo como texto con la codificación especificada.
 * @param {File} archivo
 * @param {string} codificacion - 'UTF-8' o 'ISO-8859-1'
 * @returns {Promise<string>}
 */
function leerArchivoComoTexto(archivo, codificacion) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Error al leer el archivo'));
    reader.readAsText(archivo, codificacion);
  });
}

/**
 * Detecta si la primera línea es un encabezado.
 * @param {string} linea - Primera línea en minúsculas
 * @returns {boolean}
 */
function detectarEncabezado(linea) {
  const palabrasEncabezado = [
    'nombre', 'alumno', 'estudiante', 'lista',
    'numero', 'número', 'num', 'no.',
    'curp', 'clave', 'matricula', 'matrícula'
  ];
  return palabrasEncabezado.some(p => linea.includes(p));
}

/**
 * Detecta el orden de las columnas basándose en los encabezados.
 * @param {string} lineaEncabezado - Línea de encabezado original
 * @param {string} delimitador
 * @returns {{nombre: number, numero: number, curp: number}|null}
 */
function detectarColumnas(lineaEncabezado, delimitador) {
  const campos = lineaEncabezado.split(delimitador).map(c => c.trim().toLowerCase());

  let nombre = -1;
  let numero = -1;
  let curp = -1;

  for (let i = 0; i < campos.length; i++) {
    const campo = campos[i].replace(/['"]/g, '');

    if (campo.includes('nombre') || campo.includes('alumno') || campo.includes('estudiante')) {
      nombre = i;
    } else if (campo.includes('numero') || campo.includes('número') || campo.includes('lista') || campo.includes('no.') || campo.includes('num')) {
      numero = i;
    } else if (campo.includes('curp') || campo.includes('clave')) {
      curp = i;
    }
  }

  if (nombre === -1 && numero === -1) {
    return null;
  }

  return { nombre, numero, curp };
}

/**
 * Parsea una línea CSV respetando campos entre comillas.
 * @param {string} linea
 * @param {string} delimitador
 * @returns {string[]}
 */
function parsearLineaCSV(linea, delimitador) {
  const campos = [];
  let actual = '';
  let enComillas = false;

  for (let i = 0; i < linea.length; i++) {
    const char = linea[i];

    if (char === '"') {
      if (enComillas && i + 1 < linea.length && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else {
        enComillas = !enComillas;
      }
    } else if (char === delimitador && !enComillas) {
      campos.push(actual.trim());
      actual = '';
    } else {
      actual += char;
    }
  }
  campos.push(actual.trim());

  return campos;
}

/**
 * Extrae un registro de estudiante a partir de los campos CSV.
 * Intenta usar la detección de columnas si está disponible,
 * o usa heurísticas (número seguido de nombre).
 * @param {string[]} campos
 * @param {{nombre: number, numero: number, curp: number}|null} columnas
 * @returns {{nombreCompleto: string, numeroDeLista: number, curp?: string}|null}
 */
function extraerRegistroCSV(campos, columnas) {
  let nombreCompleto = null;
  let numeroDeLista = null;
  let curp = null;

  if (columnas && columnas.nombre >= 0 && columnas.numero >= 0) {
    // Usar posiciones detectadas del encabezado
    nombreCompleto = campos[columnas.nombre] || '';
    const numStr = campos[columnas.numero] || '';
    numeroDeLista = parseInt(numStr, 10);

    if (columnas.curp >= 0 && campos[columnas.curp]) {
      curp = campos[columnas.curp];
    }
  } else {
    // Heurística: buscar un campo numérico (número de lista) y un campo texto (nombre)
    for (let i = 0; i < campos.length; i++) {
      const campo = campos[i].replace(/['"]/g, '');
      const num = parseInt(campo, 10);

      if (!isNaN(num) && num >= 1 && num <= 60 && campo.match(/^\d+$/)) {
        if (numeroDeLista === null) {
          numeroDeLista = num;
        }
      } else if (campo.length > 2 && !/^\d+$/.test(campo)) {
        // Campo con texto que podría ser un CURP (18 chars alfanuméricos)
        if (campo.length === 18 && /^[A-Z]{4}\d{6}[A-Z]{6}\d{2}$/i.test(campo)) {
          curp = campo.toUpperCase();
        } else if (nombreCompleto === null) {
          nombreCompleto = campo;
        }
      }
    }
  }

  if (!nombreCompleto || nombreCompleto.trim().length === 0) {
    return null;
  }

  if (isNaN(numeroDeLista) || numeroDeLista < 1 || numeroDeLista > 60) {
    return null;
  }

  const resultado = {
    nombreCompleto: nombreCompleto.replace(/['"]/g, '').trim(),
    numeroDeLista
  };

  if (curp) {
    resultado.curp = curp;
  }

  return resultado;
}

/**
 * Extrae un registro de estudiante de una línea de texto OCR.
 * Busca patrones como "número nombre" o "número. nombre".
 * @param {string} linea
 * @returns {{nombreCompleto: string, numeroDeLista: number}|null}
 */
function extraerRegistroOCR(linea) {
  if (!linea || linea.trim().length === 0) {
    return null;
  }

  const trimmed = linea.trim();

  // Patrón 1: "número separador nombre" (ej: "1. Juan Pérez García", "01 - María López")
  const numPrimero = trimmed.match(/^(\d{1,2})[.\-–—:)\s]+\s*(.+)$/);
  if (numPrimero) {
    const numeroDeLista = parseInt(numPrimero[1], 10);
    const nombre = numPrimero[2].trim();

    // Validar que el nombre sea razonable (al menos 3 chars, no solo números)
    if (nombre.length >= 3 && !/^\d+$/.test(nombre) && numeroDeLista >= 1 && numeroDeLista <= 60) {
      return { nombreCompleto: nombre, numeroDeLista };
    }
  }

  // Patrón 2: "nombre número" (menos común en listas oficiales)
  const numUltimo = trimmed.match(/^(.+?)\s+(\d{1,2})\s*$/);
  if (numUltimo) {
    const nombre = numUltimo[1].trim();
    const numeroDeLista = parseInt(numUltimo[2], 10);

    if (nombre.length >= 3 && !/^\d+$/.test(nombre) && numeroDeLista >= 1 && numeroDeLista <= 60) {
      return { nombreCompleto: nombre, numeroDeLista };
    }
  }

  return null;
}
