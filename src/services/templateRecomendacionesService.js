/**
 * Servicio de templates de recomendaciones para padres.
 * Genera textos sugeridos de observaciones según el nivel de desempeño SEP del alumno.
 * Funciones puras sin efectos secundarios.
 */

/** Mapa de templates por nivel SEP */
export const TEMPLATES_SEP = {
  IV: "Felicitamos a {nombre} por su excelente desempeño académico. Su dedicación y esfuerzo se reflejan en resultados sobresalientes. Lo motivamos a mantener este nivel y a seguir siendo un ejemplo para sus compañeros.",
  III: "Reconocemos el buen esfuerzo de {nombre} durante este periodo. Su desempeño es satisfactorio y muestra compromiso con su aprendizaje. Sugerimos reforzar en casa las áreas de {asignaturas} para alcanzar un nivel sobresaliente.",
  II: "{nombre} presenta áreas de oportunidad en {asignaturas}. Recomendamos establecer un horario de estudio en casa y practicar ejercicios adicionales en estas materias. Su apoyo como familia es fundamental para su mejora.",
  I: "Es necesario agendar una reunión para establecer un plan de apoyo para {nombre}. Las áreas que requieren atención urgente son: {asignaturas}. Solicitamos su colaboración activa para implementar estrategias de refuerzo en casa."
};

/**
 * Clasifica el promedio general del alumno en un nivel SEP.
 * @param {number} promedio - Promedio general del alumno (0-10)
 * @returns {string} Nivel SEP: 'IV', 'III', 'II' o 'I'
 */
export function clasificarNivelSEP(promedio) {
  if (promedio >= 10) return 'IV';
  if (promedio >= 8) return 'III';
  if (promedio >= 6) return 'II';
  return 'I';
}

/**
 * Genera el texto de recomendación personalizado según el nivel SEP.
 * Para niveles II y I con áreas de mejora no vacías, garantiza que al menos
 * la primera asignatura aparezca en el texto resultante.
 * @param {string} nivelSEP - 'I'|'II'|'III'|'IV'
 * @param {string} nombreAlumno - Nombre del estudiante
 * @param {string[]} areasMejora - Asignaturas con bajo desempeño
 * @returns {string} Texto limitado a 500 caracteres
 */
export function generarRecomendacion(nivelSEP, nombreAlumno, areasMejora) {
  const template = TEMPLATES_SEP[nivelSEP] || TEMPLATES_SEP['I'];
  const nombre = nombreAlumno || 'el alumno';
  const areas = Array.isArray(areasMejora) ? areasMejora : [];

  // Para niveles II y I con áreas de mejora, construir lista de asignaturas
  // que quepa en 500 caracteres garantizando al menos la primera
  const asignaturas = areas.length > 0
    ? buildAsignaturasString(template, nombre, areas)
    : 'las materias asignadas';

  let texto = template
    .replace(/\{nombre\}/g, nombre)
    .replace(/\{asignaturas\}/g, asignaturas);

  // Truncar a 500 caracteres máximo
  if (texto.length > 500) {
    texto = texto.slice(0, 497) + '...';
  }

  return texto;
}

/**
 * Construye la cadena de asignaturas asegurando que el resultado final
 * no exceda 500 caracteres y siempre incluya al menos la primera asignatura.
 * @param {string} template - Template base con placeholders
 * @param {string} nombre - Nombre del alumno
 * @param {string[]} areas - Lista de áreas de mejora (no vacía)
 * @returns {string} Cadena de asignaturas separadas por coma
 */
function buildAsignaturasString(template, nombre, areas) {
  // Calcular el espacio disponible para asignaturas dentro de 500 chars
  const templateSinAsig = template.replace(/\{nombre\}/g, nombre).replace(/\{asignaturas\}/g, '');
  const espacioDisponible = 497 - templateSinAsig.length; // 497 para dejar espacio a "..."

  // Siempre incluir la primera asignatura
  let resultado = areas[0];

  // Intentar agregar más asignaturas si caben
  for (let i = 1; i < areas.length; i++) {
    const candidato = resultado + ', ' + areas[i];
    if (candidato.length <= espacioDisponible) {
      resultado = candidato;
    } else {
      break;
    }
  }

  return resultado;
}

/**
 * Clasifica el nivel SEP y genera la recomendación completa.
 * @param {number} promedio - Promedio general del alumno (0-10)
 * @param {string} nombreAlumno - Nombre del estudiante
 * @param {string[]} areasMejora - Asignaturas con bajo desempeño
 * @returns {{ nivelSEP: string, texto: string }}
 */
export function obtenerSugerenciaTemplate(promedio, nombreAlumno, areasMejora) {
  const nivelSEP = clasificarNivelSEP(promedio);
  const texto = generarRecomendacion(nivelSEP, nombreAlumno, areasMejora);

  return { nivelSEP, texto };
}
