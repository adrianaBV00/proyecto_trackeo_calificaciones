import { db } from '../data/db.js';
import { LIMITS, SYNC_STATUS, DOMAIN_LEVELS, SHARE_METHODS } from '../data/constants.js';
import { getStudentById } from './studentService.js';
import { getTopicsByGroup } from './topicService.js';
import { calculateDomainLevel, getGradesByStudentAndTopic, detectDescendingTrend } from './gradeService.js';

/**
 * Servicio de retroalimentación personalizada.
 * Genera, guarda, comparte y consulta historial de retroalimentación para estudiantes.
 */

/**
 * Genera retroalimentación personalizada para un estudiante.
 * Analiza dominio por tema y tendencia para construir un mensaje motivador.
 * Estructura: fortalezas primero, luego áreas de mejora.
 * @param {string} studentId - ID del estudiante
 * @returns {Promise<{contenido: string, fortalezas: Array, mejoras: Array}>}
 */
export async function generateFeedback(studentId) {
  if (!studentId) {
    throw new Error('El ID del estudiante es requerido');
  }

  const student = await getStudentById(studentId);
  const topics = await getTopicsByGroup(student.grupoId);

  if (!topics || topics.length === 0) {
    throw new Error('No hay datos suficientes para generar retroalimentación');
  }

  // Verificar que el estudiante tenga al menos una calificación
  let hasAnyGrade = false;
  const fortalezas = [];
  const mejoras = [];

  for (const topic of topics) {
    const grades = await getGradesByStudentAndTopic(studentId, topic.id);
    if (grades.length === 0) continue;

    hasAnyGrade = true;
    const { level, average } = await calculateDomainLevel(studentId, topic.id);

    if (level === DOMAIN_LEVELS.DESTACADO || (level === DOMAIN_LEVELS.EN_DESARROLLO && average >= 7.5)) {
      fortalezas.push({ nombre: topic.nombre, nivel: level, promedio: average });
    } else if (level === DOMAIN_LEVELS.REQUIERE_APOYO) {
      mejoras.push({ nombre: topic.nombre, nivel: level, promedio: average });
    }
  }

  if (!hasAnyGrade) {
    throw new Error('No hay datos suficientes para generar retroalimentación');
  }

  // Construir mensaje personalizado
  const contenido = buildFeedbackMessage(student.nombreCompleto, fortalezas, mejoras);

  return { contenido, fortalezas, mejoras };
}

/**
 * Construye el mensaje de retroalimentación con fortalezas primero y mejoras después.
 * El mensaje tiene entre 100 y 500 caracteres.
 * @param {string} nombre - Nombre del estudiante
 * @param {Array} fortalezas - Temas donde destaca
 * @param {Array} mejoras - Temas que necesitan refuerzo
 * @returns {string} Mensaje de retroalimentación (100-500 caracteres)
 */
function buildFeedbackMessage(nombre, fortalezas, mejoras) {
  let message = '';

  // Fortalezas primero
  if (fortalezas.length > 0) {
    const nombresFortalezas = fortalezas.map(f => f.nombre).join(', ');
    message += `${nombre} muestra un excelente desempeño en ${nombresFortalezas}. ¡Sigue así! `;
  }

  // Áreas de mejora después
  if (mejoras.length > 0) {
    const nombresMejoras = mejoras.map(m => m.nombre).join(', ');
    message += `Se recomienda dedicar más tiempo de práctica a ${nombresMejoras} para seguir avanzando en su aprendizaje.`;
  }

  // Si no hay fortalezas ni mejoras claras, mensaje general positivo
  if (fortalezas.length === 0 && mejoras.length === 0) {
    message = `${nombre} está progresando de manera constante en sus estudios. Con dedicación y esfuerzo seguirá mejorando en todos los temas. ¡Ánimo!`;
  }

  // Ajustar longitud al rango 100-500 caracteres
  message = adjustMessageLength(message, nombre, fortalezas, mejoras);

  return message;
}

/**
 * Ajusta la longitud del mensaje al rango permitido (100-500 caracteres).
 * @param {string} message - Mensaje original
 * @param {string} nombre - Nombre del estudiante
 * @param {Array} fortalezas - Fortalezas
 * @param {Array} mejoras - Mejoras
 * @returns {string} Mensaje ajustado
 */
function adjustMessageLength(message, nombre, fortalezas, mejoras) {
  const minLength = LIMITS.MIN_FEEDBACK_LENGTH;
  const maxLength = LIMITS.MAX_FEEDBACK_GENERATED_LENGTH;

  // Si es muy largo, truncar con elegancia
  if (message.length > maxLength) {
    message = message.substring(0, maxLength - 3) + '...';
  }

  // Si es muy corto, expandir con contexto adicional
  if (message.length < minLength) {
    const extras = [];
    if (fortalezas.length > 0) {
      extras.push('Su esfuerzo y dedicación se reflejan en sus calificaciones.');
    }
    if (mejoras.length > 0) {
      extras.push('Con práctica constante logrará superar los retos pendientes.');
    }
    extras.push(`${nombre} tiene el potencial para alcanzar sus metas académicas. ¡Adelante!`);

    for (const extra of extras) {
      if (message.length >= minLength) break;
      message += ' ' + extra;
    }

    // Si aún es corto, agregar mensaje motivacional genérico
    if (message.length < minLength) {
      message += ' El aprendizaje es un proceso continuo y cada paso cuenta. Estamos seguros de que con constancia logrará grandes resultados.';
    }
  }

  // Último ajuste: si excede después de expandir, truncar
  if (message.length > maxLength) {
    message = message.substring(0, maxLength - 3) + '...';
  }

  return message.trim();
}

/**
 * Guarda una retroalimentación en la base de datos.
 * @param {{ estudianteId: string, contenido: string, metodoComparticion: string }} feedback
 * @returns {Promise<string>} ID de la retroalimentación guardada
 */
export async function saveFeedback({ estudianteId, contenido, metodoComparticion }) {
  if (!estudianteId) {
    throw new Error('El ID del estudiante es requerido');
  }
  if (!contenido || contenido.trim().length === 0) {
    throw new Error('El contenido de la retroalimentación es requerido');
  }
  if (contenido.length > LIMITS.MAX_FEEDBACK_LENGTH) {
    throw new Error(`La retroalimentación no puede exceder ${LIMITS.MAX_FEEDBACK_LENGTH} caracteres`);
  }
  if (!metodoComparticion) {
    throw new Error('El método de compartición es requerido');
  }

  const validMethods = Object.values(SHARE_METHODS);
  if (!validMethods.includes(metodoComparticion)) {
    throw new Error(`Método de compartición no válido. Opciones: ${validMethods.join(', ')}`);
  }

  const now = new Date().toISOString();
  const record = {
    id: crypto.randomUUID(),
    estudianteId,
    contenido: contenido.trim(),
    metodoComparticion,
    fechaEnvio: now,
    createdAt: now,
    syncStatus: SYNC_STATUS.PENDING
  };

  await db.retroalimentaciones.add(record);
  return record.id;
}

/**
 * Comparte una retroalimentación por el método indicado.
 * @param {string} feedbackId - ID de la retroalimentación
 * @param {string} method - Método de compartición: 'clipboard', 'whatsapp', 'pdf'
 * @returns {Promise<void>}
 */
export async function shareFeedback(feedbackId, method) {
  if (!feedbackId) {
    throw new Error('El ID de la retroalimentación es requerido');
  }

  const validMethods = Object.values(SHARE_METHODS);
  if (!validMethods.includes(method)) {
    throw new Error(`Método de compartición no válido. Opciones: ${validMethods.join(', ')}`);
  }

  const feedback = await db.retroalimentaciones.get(feedbackId);
  if (!feedback) {
    throw new Error('Retroalimentación no encontrada');
  }

  switch (method) {
    case SHARE_METHODS.CLIPBOARD:
      await navigator.clipboard.writeText(feedback.contenido);
      break;

    case SHARE_METHODS.WHATSAPP: {
      const encodedText = encodeURIComponent(feedback.contenido);
      const whatsappUrl = `https://wa.me/?text=${encodedText}`;
      window.open(whatsappUrl, '_blank');
      break;
    }

    case SHARE_METHODS.PDF:
      // La generación PDF se delega a pdfService.
      // Aquí solo marcamos que el método seleccionado es PDF.
      break;

    default:
      throw new Error('Método de compartición no soportado');
  }

  // Actualizar método de compartición en la base de datos
  await db.retroalimentaciones.update(feedbackId, {
    metodoComparticion: method
  });
}

/**
 * Obtiene el historial de retroalimentación de un estudiante.
 * Ordenado por fecha de envío descendente, limitado a MAX_FEEDBACK_HISTORY (20) entradas.
 * @param {string} studentId - ID del estudiante
 * @param {number} [limit=20] - Máximo de entradas a retornar
 * @returns {Promise<Array>}
 */
export async function getHistory(studentId, limit = LIMITS.MAX_FEEDBACK_HISTORY) {
  if (!studentId) {
    throw new Error('El ID del estudiante es requerido');
  }

  // Asegurar que el límite no exceda el máximo permitido
  const effectiveLimit = Math.min(limit, LIMITS.MAX_FEEDBACK_HISTORY);

  const feedbacks = await db.retroalimentaciones
    .where('estudianteId')
    .equals(studentId)
    .toArray();

  // Ordenar por fechaEnvio descendente (más reciente primero)
  feedbacks.sort((a, b) => new Date(b.fechaEnvio) - new Date(a.fechaEnvio));

  // Limitar resultados
  return feedbacks.slice(0, effectiveLimit);
}
