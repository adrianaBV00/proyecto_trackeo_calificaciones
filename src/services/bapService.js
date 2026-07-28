import { db } from '../data/db.js';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import {
  TIPO_BARRERA_BAP,
  LIMITS_NUEVOS,
  SYNC_STATUS,
  DOMAIN_THRESHOLDS
} from '../data/constants.js';

/**
 * Servicio para gestión de Barreras para el Aprendizaje y la Participación (BAP).
 * Asignación de etiquetas, observaciones de seguimiento, retiro y reportes PDF.
 * Todas las operaciones trabajan offline vía IndexedDB (Dexie).
 */

/**
 * Genera un ID único. Usa crypto.randomUUID() si está disponible,
 * o un fallback basado en timestamp + random.
 * @returns {string}
 */
function generarId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Formatea la fecha actual en formato legible.
 * @returns {string}
 */
function formatearFecha() {
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date().toLocaleDateString('es-MX', options);
}

/**
 * Clasificar un promedio numérico en nivel de desempeño SEP.
 * @param {number} promedio
 * @returns {{nivel: string, etiqueta: string}}
 */
function clasificarNivelDesempeno(promedio) {
  if (promedio >= DOMAIN_THRESHOLDS.DESTACADO) {
    return { nivel: 'IV', etiqueta: 'Destacado' };
  }
  if (promedio >= DOMAIN_THRESHOLDS.EN_DESARROLLO) {
    return { nivel: 'III', etiqueta: 'Satisfactorio' };
  }
  if (promedio >= 5) {
    return { nivel: 'II', etiqueta: 'En desarrollo' };
  }
  return { nivel: 'I', etiqueta: 'Requiere apoyo' };
}

/**
 * Traduce el tipo de barrera a un texto legible.
 * @param {string} tipo
 * @returns {string}
 */
function traducirTipoBarrera(tipo) {
  const traducciones = {
    discapacidad: 'Discapacidad',
    aptitudes_sobresalientes: 'Aptitudes sobresalientes',
    dificultades_aprendizaje: 'Dificultades de aprendizaje',
    conducta: 'Conducta',
    contexto_social: 'Contexto social'
  };
  return traducciones[tipo] || tipo;
}

/**
 * Asigna una etiqueta BAP a un estudiante.
 * Validaciones: máximo 3 etiquetas activas, tipo de barrera válido,
 * descripción de adecuación 10-300 caracteres.
 *
 * @param {string} estudianteId - ID del estudiante
 * @param {Object} etiqueta - Datos de la etiqueta BAP
 * @param {string} etiqueta.tipoBarrera - Tipo de barrera del catálogo
 * @param {string} etiqueta.descripcionAdecuacion - Descripción de la adecuación curricular (10-300 chars)
 * @param {string} [etiqueta.fechaInicio] - Fecha de inicio (YYYY-MM-DD), por defecto hoy
 * @returns {Promise<string>} ID del registro BAP creado
 */
export async function asignarEtiquetaBAP(estudianteId, etiqueta) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido para asignar una etiqueta BAP');
  }
  if (!etiqueta) {
    throw new Error('Los datos de la etiqueta BAP son requeridos');
  }

  const { tipoBarrera, descripcionAdecuacion, fechaInicio } = etiqueta;

  // Validar tipo de barrera
  if (!tipoBarrera) {
    throw new Error('El tipo de barrera es requerido');
  }
  if (!TIPO_BARRERA_BAP.includes(tipoBarrera)) {
    throw new Error(`Tipo de barrera inválido. Debe ser: ${TIPO_BARRERA_BAP.join(', ')}`);
  }

  // Validar descripción de adecuación
  if (!descripcionAdecuacion) {
    throw new Error('La descripción de la adecuación curricular es requerida');
  }
  if (descripcionAdecuacion.length < LIMITS_NUEVOS.MIN_ADECUACION_CHARS) {
    throw new Error(`La descripción de la adecuación debe tener al menos ${LIMITS_NUEVOS.MIN_ADECUACION_CHARS} caracteres`);
  }
  if (descripcionAdecuacion.length > LIMITS_NUEVOS.MAX_ADECUACION_CHARS) {
    throw new Error(`La descripción de la adecuación no puede exceder ${LIMITS_NUEVOS.MAX_ADECUACION_CHARS} caracteres`);
  }

  try {
    // Verificar máximo de etiquetas activas
    const etiquetasActivas = await db.bapRegistros
      .where('[estudianteId+activo]')
      .equals([estudianteId, 1])
      .count();

    if (etiquetasActivas >= LIMITS_NUEVOS.MAX_BAP_ETIQUETAS) {
      throw new Error(`El estudiante ya tiene el máximo de ${LIMITS_NUEVOS.MAX_BAP_ETIQUETAS} etiquetas BAP activas`);
    }

    const id = generarId();
    const now = new Date().toISOString();
    const fechaInicioFinal = fechaInicio || now.substring(0, 10);

    const registro = {
      id,
      estudianteId,
      tipoBarrera,
      descripcionAdecuacion,
      fechaInicio: fechaInicioFinal,
      fechaCierre: null,
      activo: 1,
      syncStatus: SYNC_STATUS.PENDING,
      creadoEn: now
    };

    await db.bapRegistros.add(registro);
    return id;
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('inválido') ||
        error.message.includes('máximo') ||
        error.message.includes('debe tener') ||
        error.message.includes('no puede exceder')) {
      throw error;
    }
    throw new Error('No se pudo asignar la etiqueta BAP. Intente nuevamente.', { cause: error });
  }
}

/**
 * Agrega una observación de seguimiento a un registro BAP.
 * Validaciones: observación 10-500 caracteres, máximo 200 observaciones por registro.
 *
 * @param {string} bapId - ID del registro BAP
 * @param {string} observacion - Texto de la observación (10-500 caracteres)
 * @returns {Promise<string>} ID de la observación creada
 */
export async function agregarObservacionBAP(bapId, observacion) {
  if (!bapId) {
    throw new Error('El ID del registro BAP es requerido');
  }
  if (!observacion) {
    throw new Error('La observación es requerida');
  }
  if (observacion.length < LIMITS_NUEVOS.MIN_OBSERVACION_BAP) {
    throw new Error(`La observación debe tener al menos ${LIMITS_NUEVOS.MIN_OBSERVACION_BAP} caracteres`);
  }
  if (observacion.length > LIMITS_NUEVOS.MAX_OBSERVACION_BAP) {
    throw new Error(`La observación no puede exceder ${LIMITS_NUEVOS.MAX_OBSERVACION_BAP} caracteres`);
  }

  try {
    // Verificar que el registro BAP existe y está activo
    const registro = await db.bapRegistros.get(bapId);
    if (!registro) {
      throw new Error('Registro BAP no encontrado');
    }
    if (!registro.activo) {
      throw new Error('No se pueden agregar observaciones a un registro BAP cerrado');
    }

    // Verificar máximo de observaciones
    const totalObservaciones = await db.bapObservaciones
      .where('bapRegistroId')
      .equals(bapId)
      .count();

    if (totalObservaciones >= LIMITS_NUEVOS.MAX_OBSERVACIONES_BAP) {
      throw new Error(`Se alcanzó el máximo de ${LIMITS_NUEVOS.MAX_OBSERVACIONES_BAP} observaciones para este registro BAP`);
    }

    const id = generarId();
    const now = new Date().toISOString();

    const nuevaObservacion = {
      id,
      bapRegistroId: bapId,
      texto: observacion,
      fecha: now,
      syncStatus: SYNC_STATUS.PENDING
    };

    await db.bapObservaciones.add(nuevaObservacion);
    return id;
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('no encontrado') ||
        error.message.includes('cerrado') ||
        error.message.includes('máximo') ||
        error.message.includes('debe tener') ||
        error.message.includes('no puede exceder') ||
        error.message.includes('no pueden')) {
      throw error;
    }
    throw new Error('No se pudo agregar la observación BAP. Intente nuevamente.', { cause: error });
  }
}

/**
 * Retira una etiqueta BAP (cierra el registro con fecha de cierre).
 * Preserva el historial para consulta futura.
 *
 * @param {string} bapId - ID del registro BAP a retirar
 * @returns {Promise<void>}
 */
export async function retirarEtiquetaBAP(bapId) {
  if (!bapId) {
    throw new Error('El ID del registro BAP es requerido');
  }

  try {
    const registro = await db.bapRegistros.get(bapId);
    if (!registro) {
      throw new Error('Registro BAP no encontrado');
    }
    if (!registro.activo) {
      throw new Error('El registro BAP ya está cerrado');
    }

    const now = new Date().toISOString();

    await db.bapRegistros.update(bapId, {
      activo: 0,
      fechaCierre: now.substring(0, 10),
      syncStatus: SYNC_STATUS.PENDING
    });
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('no encontrado') ||
        error.message.includes('ya está cerrado')) {
      throw error;
    }
    throw new Error('No se pudo retirar la etiqueta BAP. Intente nuevamente.', { cause: error });
  }
}

/**
 * Obtiene los datos BAP de un estudiante: etiquetas activas, historial cerrado
 * y observaciones ordenadas (más recientes primero).
 *
 * @param {string} estudianteId - ID del estudiante
 * @returns {Promise<Object>} Datos BAP del estudiante
 */
export async function obtenerBAPEstudiante(estudianteId) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido');
  }

  try {
    // Obtener todos los registros BAP del estudiante
    const registros = await db.bapRegistros
      .where('estudianteId')
      .equals(estudianteId)
      .toArray();

    const activos = registros.filter(r => r.activo === 1);

    // Obtener observaciones para cada registro
    const registrosConObservaciones = [];

    for (const registro of registros) {
      const observaciones = await db.bapObservaciones
        .where('bapRegistroId')
        .equals(registro.id)
        .toArray();

      // Ordenar observaciones más recientes primero
      observaciones.sort((a, b) => b.fecha.localeCompare(a.fecha));

      registrosConObservaciones.push({
        ...registro,
        observaciones
      });
    }

    const activosConObs = registrosConObservaciones.filter(r => r.activo === 1);
    const cerradosConObs = registrosConObservaciones.filter(r => r.activo === 0);

    return {
      estudianteId,
      tieneBAP: activos.length > 0,
      totalActivas: activos.length,
      activos: activosConObs,
      cerrados: cerradosConObs
    };
  } catch (error) {
    if (error.message.includes('requerido')) {
      throw error;
    }
    throw new Error('No se pudieron obtener los datos BAP del estudiante. Intente nuevamente.', { cause: error });
  }
}

/**
 * Genera un reporte PDF grupal de BAP: estudiantes con etiquetas activas,
 * tipo de barrera, adecuaciones, observaciones del periodo activo y
 * comparación de nivel de desempeño.
 *
 * @param {string} grupoId - ID del grupo
 * @param {string} periodoId - ID del periodo (ciclo escolar)
 * @returns {Promise<Blob>} PDF del reporte BAP
 */
export async function generarReporteBAP(grupoId, periodoId) {
  if (!grupoId) {
    throw new Error('El grupo es requerido para generar el reporte BAP');
  }
  if (!periodoId) {
    throw new Error('El periodo es requerido para generar el reporte BAP');
  }

  try {
    // Obtener grupo
    const grupo = await db.grupos.get(grupoId);
    if (!grupo) {
      throw new Error('Grupo no encontrado');
    }

    // Obtener periodo
    const periodo = await db.cicloEscolar.get(periodoId);
    if (!periodo) {
      throw new Error('Periodo no encontrado');
    }

    // Obtener estudiantes activos del grupo
    const estudiantes = await db.estudiantes
      .where('grupoId')
      .equals(grupoId)
      .and(e => e.activo !== false)
      .sortBy('nombreCompleto');

    // Filtrar estudiantes con BAP activo
    const estudiantesBAP = [];

    for (const est of estudiantes) {
      const registrosActivos = await db.bapRegistros
        .where('[estudianteId+activo]')
        .equals([est.id, 1])
        .toArray();

      if (registrosActivos.length === 0) continue;

      // Obtener observaciones de cada registro activo
      const registrosConDatos = [];
      for (const reg of registrosActivos) {
        const observaciones = await db.bapObservaciones
          .where('bapRegistroId')
          .equals(reg.id)
          .toArray();

        observaciones.sort((a, b) => b.fecha.localeCompare(a.fecha));
        registrosConDatos.push({ ...reg, observaciones });
      }

      // Calcular nivel de desempeño del estudiante
      const temas = await db.temas
        .where('grupoId')
        .equals(grupoId)
        .toArray();

      let sumaPromedios = 0;
      let contadorTemas = 0;

      for (const tema of temas) {
        const evaluaciones = await db.evaluaciones
          .where('temaId')
          .equals(tema.id)
          .toArray();

        const evaluacionesPeriodo = evaluaciones.filter(ev => {
          if (!ev.fecha) return true;
          return ev.fecha >= periodo.fechaInicio && ev.fecha <= periodo.fechaFin;
        });

        if (evaluacionesPeriodo.length === 0) continue;

        const califs = [];
        for (const ev of evaluacionesPeriodo) {
          const calif = await db.calificaciones
            .where('[evaluacionId+estudianteId]')
            .equals([ev.id, est.id])
            .first();
          if (calif) califs.push(calif);
        }

        if (califs.length === 0) continue;

        const promTema = califs.reduce((acc, c) => acc + c.valor, 0) / califs.length;
        sumaPromedios += promTema;
        contadorTemas++;
      }

      const promedioGeneral = contadorTemas > 0
        ? Math.round((sumaPromedios / contadorTemas) * 10) / 10
        : null;

      const nivelDesempeno = promedioGeneral !== null
        ? clasificarNivelDesempeno(promedioGeneral)
        : null;

      estudiantesBAP.push({
        estudiante: est,
        registros: registrosConDatos,
        promedioGeneral,
        nivelDesempeno
      });
    }

    // Generar PDF
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const MARGIN_LEFT = 20;
    const MARGIN_RIGHT = 20;
    const PAGE_WIDTH = 215.9;
    const PAGE_HEIGHT = 279.4;
    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
    const PRIMARIO = [27, 58, 92];
    const TEXTO = [26, 35, 50];

    let y = 20;

    // --- Encabezado ---
    doc.setFontSize(16);
    doc.setTextColor(...PRIMARIO);
    doc.text('Reporte de Barreras para el Aprendizaje y la Participación (BAP)', MARGIN_LEFT, y, {
      maxWidth: CONTENT_WIDTH
    });
    y += 12;

    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);
    doc.text(`Grupo: ${grupo.nombre} - ${grupo.grado}`, MARGIN_LEFT, y);
    y += 6;
    doc.text(`Periodo: ${periodo.fechaInicio} a ${periodo.fechaFin}`, MARGIN_LEFT, y);
    y += 6;
    doc.text(`Fecha de generación: ${formatearFecha()}`, MARGIN_LEFT, y);
    y += 6;
    doc.text(`Estudiantes con BAP activo: ${estudiantesBAP.length}`, MARGIN_LEFT, y);
    y += 8;

    // Línea separadora
    doc.setDrawColor(...PRIMARIO);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_LEFT, y, MARGIN_LEFT + CONTENT_WIDTH, y);
    y += 8;

    if (estudiantesBAP.length === 0) {
      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      doc.text('No hay estudiantes con etiquetas BAP activas en este grupo.', MARGIN_LEFT, y);
    } else {
      // Tabla resumen
      doc.setFontSize(13);
      doc.setTextColor(...PRIMARIO);
      doc.text('Resumen General', MARGIN_LEFT, y);
      y += 6;

      doc.autoTable({
        startY: y,
        head: [['Estudiante', 'Tipo de Barrera', 'Adecuación', 'Nivel Desempeño']],
        body: estudiantesBAP.flatMap(item =>
          item.registros.map(reg => [
            item.estudiante.nombreCompleto,
            traducirTipoBarrera(reg.tipoBarrera),
            reg.descripcionAdecuacion.length > 50
              ? reg.descripcionAdecuacion.substring(0, 47) + '...'
              : reg.descripcionAdecuacion,
            item.nivelDesempeno
              ? `Nivel ${item.nivelDesempeno.nivel} (${item.promedioGeneral})`
              : 'Sin datos'
          ])
        ),
        margin: { left: MARGIN_LEFT, right: MARGIN_RIGHT },
        headStyles: {
          fillColor: PRIMARIO,
          textColor: [255, 255, 255],
          fontSize: 10
        },
        bodyStyles: {
          fontSize: 9,
          textColor: TEXTO
        },
        styles: { cellPadding: 3 },
        columnStyles: {
          2: { cellWidth: 50 }
        }
      });
      y = doc.lastAutoTable.finalY + 12;

      // Detalle por estudiante
      for (const item of estudiantesBAP) {
        // Verificar si necesitamos nueva página
        if (y > PAGE_HEIGHT - 60) {
          doc.addPage();
          y = 20;
        }

        doc.setFontSize(12);
        doc.setTextColor(...PRIMARIO);
        doc.text(`${item.estudiante.nombreCompleto}`, MARGIN_LEFT, y);
        y += 6;

        for (const reg of item.registros) {
          if (y > PAGE_HEIGHT - 40) {
            doc.addPage();
            y = 20;
          }

          doc.setFontSize(10);
          doc.setTextColor(...TEXTO);
          doc.text(`• Barrera: ${traducirTipoBarrera(reg.tipoBarrera)}`, MARGIN_LEFT + 4, y);
          y += 5;
          doc.text(`  Adecuación: ${reg.descripcionAdecuacion}`, MARGIN_LEFT + 4, y, {
            maxWidth: CONTENT_WIDTH - 8
          });
          y += Math.ceil(reg.descripcionAdecuacion.length / 80) * 5 + 2;
          doc.text(`  Inicio: ${reg.fechaInicio}`, MARGIN_LEFT + 4, y);
          y += 5;

          // Observaciones del periodo activo
          if (reg.observaciones.length > 0) {
            doc.text(`  Observaciones (${reg.observaciones.length}):`, MARGIN_LEFT + 4, y);
            y += 5;

            // Mostrar hasta 5 observaciones más recientes en el PDF
            const obsVisibles = reg.observaciones.slice(0, 5);
            for (const obs of obsVisibles) {
              if (y > PAGE_HEIGHT - 20) {
                doc.addPage();
                y = 20;
              }
              const fechaObs = obs.fecha.substring(0, 10);
              doc.setFontSize(9);
              doc.text(`    [${fechaObs}] ${obs.texto}`, MARGIN_LEFT + 8, y, {
                maxWidth: CONTENT_WIDTH - 16
              });
              y += Math.ceil(obs.texto.length / 70) * 4 + 2;
            }

            if (reg.observaciones.length > 5) {
              doc.setFontSize(9);
              doc.text(`    ... y ${reg.observaciones.length - 5} observaciones más`, MARGIN_LEFT + 8, y);
              y += 5;
            }
          }
          y += 4;
        }

        // Separador entre estudiantes
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.3);
        doc.line(MARGIN_LEFT, y, MARGIN_LEFT + CONTENT_WIDTH, y);
        y += 6;
      }
    }

    // Pie de página
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 150);
      doc.text(
        `Página ${i} de ${pageCount}`,
        PAGE_WIDTH / 2,
        PAGE_HEIGHT - 10,
        { align: 'center' }
      );
    }

    const pdfBlob = doc.output('blob');
    return pdfBlob;
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('no encontrado')) {
      throw error;
    }
    throw new Error('Error al generar el reporte BAP. Intente nuevamente.', { cause: error });
  }
}
