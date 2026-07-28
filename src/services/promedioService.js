/**
 * Funciones puras para cálculo de promedios.
 * No tienen efectos secundarios ni dependencias de DB.
 */

/**
 * Calcula el promedio aritmético de un array de calificaciones.
 * @param {number[]} calificaciones - Array de valores 0-10
 * @returns {number|null} Promedio redondeado a 1 decimal, o null si array vacío
 */
export function calcularPromedio(calificaciones) {
  if (!Array.isArray(calificaciones) || calificaciones.length === 0) {
    return null;
  }

  const suma = calificaciones.reduce((acc, val) => acc + val, 0);
  const promedio = suma / calificaciones.length;

  return Math.round(promedio * 10) / 10;
}

/**
 * Calcula el promedio ponderado dadas calificaciones y sus pesos.
 * Excluye pares donde el valor es null.
 * @param {Array<{valor: number|null, peso: number}>} items - Pares valor/peso
 * @returns {number|null} Promedio ponderado redondeado a 1 decimal, o null si no hay valores válidos
 */
export function calcularPromedioPonderado(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  const validos = items.filter(item => item.valor !== null && item.valor !== undefined);

  if (validos.length === 0) {
    return null;
  }

  const sumaPonderada = validos.reduce((acc, item) => acc + item.valor * item.peso, 0);
  const sumaPesos = validos.reduce((acc, item) => acc + item.peso, 0);

  if (sumaPesos === 0) {
    return null;
  }

  const promedio = sumaPonderada / sumaPesos;

  return Math.round(promedio * 10) / 10;
}

/**
 * Calcula promedios por fila (por estudiante) para el spreadsheet.
 * Para cada estudiante, calcula el promedio de sus calificaciones en las evaluaciones visibles.
 * @param {Object} gradesMap - { estudianteId: { evaluacionId: valor } }
 * @param {string[]} evaluacionIds - IDs de evaluaciones visibles
 * @returns {Object} { estudianteId: number|null }
 */
export function calcularPromediosFila(gradesMap, evaluacionIds) {
  if (!gradesMap || !evaluacionIds) {
    return {};
  }

  const resultado = {};

  for (const estudianteId of Object.keys(gradesMap)) {
    const calificaciones = [];

    for (const evaluacionId of evaluacionIds) {
      const valor = gradesMap[estudianteId]?.[evaluacionId];
      if (valor !== null && valor !== undefined) {
        calificaciones.push(valor);
      }
    }

    resultado[estudianteId] = calcularPromedio(calificaciones);
  }

  return resultado;
}

/**
 * Calcula promedios por columna (por evaluación) para el spreadsheet.
 * Para cada evaluación, calcula el promedio de las calificaciones de todos los estudiantes activos.
 * @param {Object} gradesMap - { estudianteId: { evaluacionId: valor } }
 * @param {string[]} estudianteIds - IDs de estudiantes activos
 * @returns {Object} { evaluacionId: number|null }
 */
export function calcularPromediosColumna(gradesMap, estudianteIds) {
  if (!gradesMap || !estudianteIds) {
    return {};
  }

  // Recolectar todas las evaluaciones presentes en los datos
  const evaluacionIdsSet = new Set();
  for (const estudianteId of estudianteIds) {
    const califs = gradesMap[estudianteId];
    if (califs) {
      for (const evaluacionId of Object.keys(califs)) {
        evaluacionIdsSet.add(evaluacionId);
      }
    }
  }

  const resultado = {};

  for (const evaluacionId of evaluacionIdsSet) {
    const calificaciones = [];

    for (const estudianteId of estudianteIds) {
      const valor = gradesMap[estudianteId]?.[evaluacionId];
      if (valor !== null && valor !== undefined) {
        calificaciones.push(valor);
      }
    }

    resultado[evaluacionId] = calcularPromedio(calificaciones);
  }

  return resultado;
}

/**
 * Calcula promedios por periodo para la gráfica de evolución.
 * @param {Array<{periodoId: string, calificaciones: number[]}>} datosPorPeriodo
 * @returns {Array<{periodoId: string, promedio: number|null}>}
 */
export function calcularPromediosPorPeriodo(datosPorPeriodo) {
  if (!Array.isArray(datosPorPeriodo)) {
    return [];
  }

  return datosPorPeriodo.map(({ periodoId, calificaciones }) => ({
    periodoId,
    promedio: calcularPromedio(calificaciones || [])
  }));
}
