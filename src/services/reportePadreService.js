import { db } from '../data/db.js';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { LIMITS_NUEVOS, DOMAIN_THRESHOLDS } from '../data/constants.js';
import { obtenerBAPEstudiante } from './bapService.js';
import { obtenerNotasPorEstudiante } from './notasService.js';
import { calcularPromedio, calcularPromedioPonderado } from './promedioService.js';
import { getDatosEscuela } from './escuelaConfigService.js';

/**
 * Servicio de generación de reportes para padres de familia.
 * Genera datos estructurados, PDF tamaño carta (11pt) y texto WhatsApp (max 2000 chars).
 * Individual <10s, lote <60s.
 */

/**
 * Clasifica un promedio numérico en nivel de desempeño SEP.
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
 * Formatea la fecha actual en formato legible.
 * @returns {string}
 */
function formatearFecha() {
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date().toLocaleDateString('es-MX', options);
}

/**
 * Genera los datos estructurados del reporte para un estudiante y periodo.
 * Incluye: calificaciones por asignatura, asistencia, conducta, áreas de mejora.
 *
 * @param {string} estudianteId - ID del estudiante
 * @param {string} periodoId - ID del periodo (ciclo escolar)
 * @param {string} [observaciones] - Observaciones personalizadas (max 500 chars)
 * @returns {Promise<Object>} Datos del reporte con secciones
 */
export async function generarDatosReporte(estudianteId, periodoId, observaciones) {
  if (!estudianteId) {
    throw new Error('El estudiante es requerido para generar el reporte');
  }
  if (!periodoId) {
    throw new Error('El periodo es requerido para generar el reporte');
  }

  if (observaciones && observaciones.length > LIMITS_NUEVOS.MAX_OBSERVACIONES_REPORTE) {
    throw new Error(`Las observaciones no pueden exceder ${LIMITS_NUEVOS.MAX_OBSERVACIONES_REPORTE} caracteres`);
  }

  try {
    // Obtener datos del estudiante
    const estudiante = await db.estudiantes.get(estudianteId);
    if (!estudiante) {
      throw new Error('Estudiante no encontrado');
    }

    // Obtener grupo del estudiante
    const grupo = await db.grupos.get(estudiante.grupoId);
    if (!grupo) {
      throw new Error('Grupo del estudiante no encontrado');
    }

    // Obtener periodo — buscar primero en periodosGlobales (nuevo modelo),
    // luego en cicloEscolar (modelo legacy) como fallback
    let periodo = await db.periodosGlobales.get(Number(periodoId));
    if (!periodo) {
      periodo = await db.cicloEscolar.get(periodoId);
    }
    if (!periodo) {
      throw new Error('Periodo no encontrado');
    }

    // Obtener temas del grupo
    const temas = await db.temas
      .where('grupoId')
      .equals(estudiante.grupoId)
      .toArray();

    // Obtener asignaturas configuradas para resolver nombres reales
    const asignaturas = await db.asignaturas.toArray();
    const asignaturaMap = {};
    for (const a of asignaturas) {
      asignaturaMap[a.id] = a.nombre;
    }

    // Agrupar temas por asignaturaId para reportar a nivel de asignatura
    // Si un tema no tiene asignaturaId, se reporta individualmente (legacy)
    const temasConAsignatura = {};
    const temasSinAsignatura = [];

    for (const tema of temas) {
      if (tema.asignaturaId && asignaturaMap[tema.asignaturaId]) {
        if (!temasConAsignatura[tema.asignaturaId]) {
          temasConAsignatura[tema.asignaturaId] = [];
        }
        temasConAsignatura[tema.asignaturaId].push(tema);
      } else {
        temasSinAsignatura.push(tema);
      }
    }

    // Calcular calificaciones agrupadas por asignatura
    const calificaciones = [];
    const areasMejora = [];

    // Procesar temas agrupados por asignatura
    for (const [asignaturaId, temasAsignatura] of Object.entries(temasConAsignatura)) {
      const califsAsignatura = [];

      for (const tema of temasAsignatura) {
        const evaluaciones = await db.evaluaciones
          .where('temaId')
          .equals(tema.id)
          .toArray();

        const evaluacionesPeriodo = evaluaciones.filter(ev => {
          if (!ev.fecha) return true;
          return ev.fecha >= periodo.fechaInicio && ev.fecha <= periodo.fechaFin;
        });

        for (const ev of evaluacionesPeriodo) {
          const calif = await db.calificaciones
            .where('[evaluacionId+estudianteId]')
            .equals([ev.id, estudianteId])
            .first();
          if (calif) {
            califsAsignatura.push(calif);
          }
        }
      }

      if (califsAsignatura.length === 0) continue;

      const suma = califsAsignatura.reduce((acc, c) => acc + c.valor, 0);
      const promedio = Math.round((suma / califsAsignatura.length) * 10) / 10;
      const { nivel, etiqueta } = clasificarNivelDesempeno(promedio);
      const nombreAsignatura = asignaturaMap[asignaturaId];

      calificaciones.push({
        temaId: asignaturaId,
        asignatura: nombreAsignatura,
        promedio,
        nivel,
        etiqueta
      });

      if (nivel === 'II' || nivel === 'I') {
        areasMejora.push({
          asignatura: nombreAsignatura,
          promedio,
          nivel,
          etiqueta
        });
      }
    }

    // Procesar temas sin asignatura (legacy: se reportan individualmente)
    for (const tema of temasSinAsignatura) {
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
          .equals([ev.id, estudianteId])
          .first();
        if (calif) {
          califs.push(calif);
        }
      }

      if (califs.length === 0) continue;

      const suma = califs.reduce((acc, c) => acc + c.valor, 0);
      const promedio = Math.round((suma / califs.length) * 10) / 10;
      const { nivel, etiqueta } = clasificarNivelDesempeno(promedio);

      calificaciones.push({
        temaId: tema.id,
        asignatura: tema.nombre,
        promedio,
        nivel,
        etiqueta
      });

      if (nivel === 'II' || nivel === 'I') {
        areasMejora.push({
          asignatura: tema.nombre,
          promedio,
          nivel,
          etiqueta
        });
      }
    }

    // Calcular asistencia en el periodo
    const asistencias = await db.asistencias
      .where('estudianteId')
      .equals(estudianteId)
      .toArray();

    const asistenciasPeriodo = asistencias.filter(a => {
      return a.fecha >= periodo.fechaInicio && a.fecha <= periodo.fechaFin;
    });

    let asistencia = null;
    if (asistenciasPeriodo.length > 0) {
      const presentes = asistenciasPeriodo.filter(a => a.estado === 'presente').length;
      const totalDias = asistenciasPeriodo.length;
      const porcentaje = Math.round((presentes / totalDias) * 100);
      asistencia = {
        diasPresentes: presentes,
        diasTotales: totalDias,
        porcentaje
      };
    }

    // Obtener conducta (stickers positivos y negativos del periodo)
    const conductaRegistros = await db.conductaRegistros
      .where('estudianteId')
      .equals(estudianteId)
      .toArray();

    const conductaPeriodo = conductaRegistros.filter(r => {
      const fecha = r.fechaHora.substring(0, 10);
      return fecha >= periodo.fechaInicio && fecha <= periodo.fechaFin;
    });

    let conducta = null;
    if (conductaPeriodo.length > 0) {
      const positivos = conductaPeriodo.filter(r => r.esPositivo === true).length;
      const negativos = conductaPeriodo.filter(r => r.esPositivo === false).length;
      conducta = { positivos, negativos };
    }

    // Obtener datos BAP si el estudiante tiene etiquetas activas
    let bap = null;
    try {
      const datosBAP = await obtenerBAPEstudiante(estudianteId);
      if (datosBAP.tieneBAP && datosBAP.activos.length > 0) {
        const etiquetas = datosBAP.activos.map(reg => ({
          tipoBarrera: reg.tipoBarrera,
          descripcionAdecuacion: reg.descripcionAdecuacion
        }));

        // Filtrar observaciones dentro del rango de fechas del periodo
        const observacionesPeriodo = [];
        for (const reg of datosBAP.activos) {
          if (reg.observaciones && reg.observaciones.length > 0) {
            const obsFiltradas = reg.observaciones.filter(obs => {
              const fechaObs = obs.fecha.substring(0, 10);
              return fechaObs >= periodo.fechaInicio && fechaObs <= periodo.fechaFin;
            });
            observacionesPeriodo.push(...obsFiltradas);
          }
        }

        bap = {
          etiquetas,
          observaciones: observacionesPeriodo
        };
      }
    } catch {
      // Si falla la consulta BAP, continuar sin esa sección
      bap = null;
    }

    // Obtener notas rápidas del estudiante dentro del periodo
    let notasRapidas = [];
    try {
      const todasNotas = await obtenerNotasPorEstudiante(estudianteId);
      notasRapidas = todasNotas.filter(n =>
        n.fecha >= periodo.fechaInicio && n.fecha <= periodo.fechaFin
      );
    } catch {
      notasRapidas = [];
    }

    // --- Comparativo alumno vs grupo (Req 2.1, 2.5) ---
    let comparativo = null;

    // Recolectar todas las calificaciones del estudiante en el periodo
    const todasCalifsEstudiante = [];
    for (const tema of temas) {
      const evaluaciones = await db.evaluaciones
        .where('temaId')
        .equals(tema.id)
        .toArray();

      const evaluacionesPeriodo = evaluaciones.filter(ev => {
        if (!ev.fecha) return true;
        return ev.fecha >= periodo.fechaInicio && ev.fecha <= periodo.fechaFin;
      });

      for (const ev of evaluacionesPeriodo) {
        const calif = await db.calificaciones
          .where('[evaluacionId+estudianteId]')
          .equals([ev.id, estudianteId])
          .first();
        if (calif) {
          todasCalifsEstudiante.push(calif.valor);
        }
      }
    }

    // Solo calcular comparativo si el estudiante tiene calificaciones
    if (todasCalifsEstudiante.length > 0) {
      const promedioAlumno = calcularPromedio(todasCalifsEstudiante);

      // Calcular promedio del grupo: calificaciones de todos los estudiantes activos en el periodo
      const estudiantesGrupo = await db.estudiantes
        .where('grupoId')
        .equals(estudiante.grupoId)
        .and(e => e.activo !== false)
        .toArray();

      const todasCalifsGrupo = [];
      for (const est of estudiantesGrupo) {
        for (const tema of temas) {
          const evaluaciones = await db.evaluaciones
            .where('temaId')
            .equals(tema.id)
            .toArray();

          const evaluacionesPeriodo = evaluaciones.filter(ev => {
            if (!ev.fecha) return true;
            return ev.fecha >= periodo.fechaInicio && ev.fecha <= periodo.fechaFin;
          });

          for (const ev of evaluacionesPeriodo) {
            const calif = await db.calificaciones
              .where('[evaluacionId+estudianteId]')
              .equals([ev.id, est.id])
              .first();
            if (calif) {
              todasCalifsGrupo.push(calif.valor);
            }
          }
        }
      }

      const promedioGrupo = calcularPromedio(todasCalifsGrupo);

      comparativo = {
        alumno: promedioAlumno,
        grupo: promedioGrupo
      };
    }

    // --- Desglose de ponderaciones (Req 3.1, 3.4) ---
    const desglosePonderaciones = [];

    for (const tema of temas) {
      // Obtener evaluaciones del tema en el periodo
      const evaluaciones = await db.evaluaciones
        .where('temaId')
        .equals(tema.id)
        .toArray();

      const evaluacionesPeriodo = evaluaciones.filter(ev => {
        if (!ev.fecha) return true;
        return ev.fecha >= periodo.fechaInicio && ev.fecha <= periodo.fechaFin;
      });

      if (evaluacionesPeriodo.length === 0) continue;

      // Determinar el bimestre/periodo para las ponderaciones
      // Intentar obtener ponderaciones para este tema (materiaId = tema.id)
      // Probamos con bimestre 1, 2, 3... dependiendo de la estructura del proyecto
      let ponderacionesTema = [];
      try {
        // Intentar con bimestres 1, 2, 3 para encontrar las ponderaciones configuradas
        for (let bimestre = 1; bimestre <= 3; bimestre++) {
          const ponds = await db.ponderaciones
            .where('[materiaId+bimestre]')
            .equals([String(tema.id), bimestre])
            .toArray();
          if (ponds.length > 0) {
            ponderacionesTema = ponds;
            break;
          }
        }

        // Si también hay asignaturaId, intentar con ese
        if (ponderacionesTema.length === 0 && tema.asignaturaId) {
          for (let bimestre = 1; bimestre <= 3; bimestre++) {
            const ponds = await db.ponderaciones
              .where('[materiaId+bimestre]')
              .equals([String(tema.asignaturaId), bimestre])
              .toArray();
            if (ponds.length > 0) {
              ponderacionesTema = ponds;
              break;
            }
          }
        }
      } catch {
        ponderacionesTema = [];
      }

      // Si no hay ponderaciones configuradas, omitir desglose para esta asignatura (Req 3.4)
      if (ponderacionesTema.length === 0) continue;

      // Obtener nombres de las áreas de evaluación
      const areas = [];

      // Collect all student grades for this tema in the period ONCE
      const califsDelEstudianteEnTema = [];
      for (const ev of evaluacionesPeriodo) {
        const calif = await db.calificaciones
          .where('[evaluacionId+estudianteId]')
          .equals([ev.id, estudianteId])
          .first();
        if (calif) {
          califsDelEstudianteEnTema.push(calif.valor);
        }
      }

      for (let i = 0; i < ponderacionesTema.length; i++) {
        const pond = ponderacionesTema[i];
        let nombreArea = 'Área';
        try {
          const area = await db.areasEvaluacion.get(Number(pond.areaId) || pond.areaId);
          if (area) {
            nombreArea = area.nombre;
          }
        } catch {
          // Usar nombre genérico si falla
        }

        // Assign calificación by index: if there's a matching evaluation for this area position, use it
        // If there are fewer calificaciones than areas, the area gets null
        let calificacionArea = null;
        if (i < califsDelEstudianteEnTema.length) {
          calificacionArea = califsDelEstudianteEnTema[i];
        }

        areas.push({
          nombre: nombreArea,
          peso: pond.peso,
          calificacion: calificacionArea
        });
      }

      // Calcular promedioFinal usando promedio ponderado
      const itemsPonderados = areas.map(a => ({
        valor: a.calificacion,
        peso: a.peso
      }));
      const promedioFinal = calcularPromedioPonderado(itemsPonderados);

      desglosePonderaciones.push({
        asignatura: tema.nombre,
        areas,
        promedioFinal
      });
    }

    return {
      estudiante: {
        id: estudiante.id,
        nombreCompleto: estudiante.nombreCompleto,
        numeroDeLista: estudiante.numeroDeLista
      },
      grupo: {
        id: grupo.id,
        nombre: grupo.nombre,
        grado: grupo.grado
      },
      periodo: {
        id: periodo.id,
        fechaInicio: periodo.fechaInicio,
        fechaFin: periodo.fechaFin
      },
      calificaciones,
      asistencia,
      conducta,
      areasMejora,
      bap,
      notasRapidas,
      comparativo,
      desglosePonderaciones,
      observaciones: observaciones || null,
      fechaGeneracion: new Date().toISOString()
    };
  } catch (error) {
    if (error.message.includes('requerido') ||
        error.message.includes('no encontrado') ||
        error.message.includes('no pueden exceder')) {
      throw error;
    }
    throw new Error('Error al generar los datos del reporte. Intente nuevamente.', { cause: error });
  }
}

/**
 * Renderiza el bloque de Escala de Referencia SEP en el documento PDF.
 * @param {jsPDF} doc - Instancia de jsPDF
 * @param {number} y - Posición Y actual
 * @param {number} MARGIN_LEFT
 * @param {number} MARGIN_RIGHT
 * @param {number[]} PRIMARIO - Color primario RGB
 * @param {number[]} TEXTO - Color texto RGB
 * @returns {number} Nueva posición Y después del bloque
 */
function renderEscalaSEP(doc, y, MARGIN_LEFT, MARGIN_RIGHT, PRIMARIO, TEXTO) {
  doc.setFontSize(12);
  doc.setTextColor(...PRIMARIO);
  doc.text('Escala de Referencia SEP', MARGIN_LEFT, y);
  y += 5;

  doc.autoTable({
    startY: y,
    head: [['Nivel', 'Calificación', 'Descriptor']],
    body: [
      ['IV', '10', 'Dominio sobresaliente'],
      ['III', '8 - 9', 'Dominio satisfactorio'],
      ['II', '6 - 7', 'Dominio básico'],
      ['I', '5 o menos', 'Dominio insuficiente']
    ],
    margin: { left: MARGIN_LEFT, right: MARGIN_RIGHT },
    headStyles: {
      fillColor: PRIMARIO,
      textColor: [255, 255, 255],
      fontSize: 10
    },
    bodyStyles: {
      fontSize: 10,
      textColor: TEXTO
    },
    styles: { cellPadding: 2 }
  });

  return doc.lastAutoTable.finalY + 8;
}

/**
 * Renderiza el header institucional (nombre escuela, CCT, nombre maestro) en el PDF.
 * @param {jsPDF} doc - Instancia de jsPDF
 * @param {number} y - Posición Y actual
 * @param {number} MARGIN_LEFT
 * @param {number} CONTENT_WIDTH
 * @param {number[]} PRIMARIO
 * @param {number[]} TEXTO
 * @param {Object} datosEscuela - {nombreEscuela, cct, nombreMaestro}
 * @returns {number} Nueva posición Y después del header
 */
function renderHeaderInstitucional(doc, y, MARGIN_LEFT, CONTENT_WIDTH, PRIMARIO, TEXTO, datosEscuela) {
  doc.setFontSize(13);
  doc.setTextColor(...PRIMARIO);
  doc.text(datosEscuela.nombreEscuela, MARGIN_LEFT + CONTENT_WIDTH / 2, y, { align: 'center' });
  y += 6;

  doc.setFontSize(10);
  doc.setTextColor(...TEXTO);
  doc.text(`CCT: ${datosEscuela.cct}`, MARGIN_LEFT + CONTENT_WIDTH / 2, y, { align: 'center' });
  y += 5;
  doc.text(`Maestro(a): ${datosEscuela.nombreMaestro}`, MARGIN_LEFT + CONTENT_WIDTH / 2, y, { align: 'center' });
  y += 7;

  // Línea separadora del header institucional
  doc.setDrawColor(...PRIMARIO);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_LEFT, y, MARGIN_LEFT + CONTENT_WIDTH, y);
  y += 6;

  return y;
}

/**
 * Renderiza la línea de comparativo alumno vs grupo en el PDF.
 * @param {jsPDF} doc
 * @param {number} y
 * @param {number} MARGIN_LEFT
 * @param {number[]} TEXTO
 * @param {Object} comparativo - {alumno: number, grupo: number}
 * @returns {number} Nueva posición Y
 */
function renderComparativo(doc, y, MARGIN_LEFT, TEXTO, comparativo) {
  doc.setFontSize(11);
  doc.setTextColor(...TEXTO);
  doc.text(
    `Promedio de su hijo: ${comparativo.alumno.toFixed(1)} | Promedio del grupo: ${comparativo.grupo.toFixed(1)}`,
    MARGIN_LEFT, y
  );
  return y + 8;
}

/**
 * Renderiza el desglose de ponderaciones en el PDF.
 * @param {jsPDF} doc
 * @param {number} y
 * @param {number} MARGIN_LEFT
 * @param {number} MARGIN_RIGHT
 * @param {number[]} PRIMARIO
 * @param {number[]} TEXTO
 * @param {Array} desglosePonderaciones
 * @returns {number} Nueva posición Y
 */
function renderDesglosePonderaciones(doc, y, MARGIN_LEFT, MARGIN_RIGHT, PRIMARIO, TEXTO, desglosePonderaciones) {
  doc.setFontSize(12);
  doc.setTextColor(...PRIMARIO);
  doc.text('Desglose de Ponderaciones', MARGIN_LEFT, y);
  y += 5;

  for (const asig of desglosePonderaciones) {
    doc.setFontSize(11);
    doc.setTextColor(...PRIMARIO);
    doc.text(`${asig.asignatura} — Final: ${asig.promedioFinal !== null ? asig.promedioFinal : 'Sin dato'}`, MARGIN_LEFT, y);
    y += 4;

    doc.autoTable({
      startY: y,
      head: [['Área', 'Peso (%)', 'Calificación']],
      body: asig.areas.map(a => [
        a.nombre,
        String(a.peso),
        a.calificacion !== null ? String(a.calificacion) : 'Sin dato'
      ]),
      margin: { left: MARGIN_LEFT, right: MARGIN_RIGHT },
      headStyles: {
        fillColor: PRIMARIO,
        textColor: [255, 255, 255],
        fontSize: 9
      },
      bodyStyles: {
        fontSize: 9,
        textColor: TEXTO
      },
      styles: { cellPadding: 2 }
    });
    y = doc.lastAutoTable.finalY + 5;
  }

  return y + 3;
}

/**
 * Genera un PDF del reporte para padres en tamaño carta con fuente 11pt.
 * Incluye: encabezado institucional (si configurado), calificaciones, comparativo,
 * desglose de ponderaciones, escala SEP, asistencia, conducta, áreas de mejora y observaciones.
 *
 * @param {Object} datosReporte - Datos generados por generarDatosReporte
 * @returns {Promise<{blob: Blob, tieneHeaderInstitucional: boolean}>} PDF generado y metadata
 */
export async function generarPDF(datosReporte) {
  if (!datosReporte) {
    throw new Error('Los datos del reporte son requeridos para generar el PDF');
  }

  try {
    // Obtener datos de escuela para header institucional
    let datosEscuela = null;
    let tieneHeaderInstitucional = false;
    try {
      datosEscuela = await getDatosEscuela();
      if (datosEscuela.nombreEscuela && datosEscuela.cct && datosEscuela.nombreMaestro) {
        tieneHeaderInstitucional = true;
      }
    } catch {
      // Si falla la consulta, continuar sin header institucional
      datosEscuela = null;
    }

    // jsPDF en formato 'letter' (carta) = 215.9mm × 279.4mm
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const MARGIN_LEFT = 20;
    const MARGIN_RIGHT = 20;
    const PAGE_WIDTH = 215.9;
    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
    const PRIMARIO = [27, 58, 92]; // #1B3A5C
    const TEXTO = [26, 35, 50]; // #1A2332
    const EXITO = [22, 163, 74]; // #16A34A
    const PELIGRO = [220, 38, 38]; // #DC2626
    const ALERTA = [233, 154, 30]; // #E99A1E

    let y = 20;

    // --- Header institucional (si configurado) ---
    if (tieneHeaderInstitucional) {
      y = renderHeaderInstitucional(doc, y, MARGIN_LEFT, CONTENT_WIDTH, PRIMARIO, TEXTO, datosEscuela);
    }

    // --- Encabezado ---
    doc.setFontSize(16);
    doc.setTextColor(...PRIMARIO);
    doc.text('Reporte para Padres de Familia', MARGIN_LEFT, y);
    y += 8;

    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);
    doc.text(`Grupo: ${datosReporte.grupo.nombre || ''} - ${datosReporte.grupo.grado || ''}`, MARGIN_LEFT, y);
    y += 6;
    doc.text(`Fecha de generación: ${formatearFecha()}`, MARGIN_LEFT, y);
    y += 8;

    // Línea separadora
    doc.setDrawColor(...PRIMARIO);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_LEFT, y, MARGIN_LEFT + CONTENT_WIDTH, y);
    y += 8;

    // --- Datos del estudiante ---
    doc.setFontSize(14);
    doc.setTextColor(...PRIMARIO);
    doc.text('Estudiante', MARGIN_LEFT, y);
    y += 7;

    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);
    doc.text(`Nombre: ${datosReporte.estudiante.nombreCompleto}`, MARGIN_LEFT, y);
    y += 6;
    if (datosReporte.estudiante.numeroDeLista) {
      doc.text(`No. de lista: ${datosReporte.estudiante.numeroDeLista}`, MARGIN_LEFT, y);
      y += 6;
    }
    y += 4;

    // --- Sección: Calificaciones ---
    doc.setFontSize(14);
    doc.setTextColor(...PRIMARIO);
    doc.text('Calificaciones', MARGIN_LEFT, y);
    y += 6;

    if (datosReporte.calificaciones.length === 0) {
      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      doc.text('No hay calificaciones registradas para este periodo.', MARGIN_LEFT, y);
      y += 8;
    } else {
      doc.autoTable({
        startY: y,
        head: [['Asignatura', 'Promedio', 'Nivel de Desempeño']],
        body: datosReporte.calificaciones.map(c => [
          c.asignatura,
          String(c.promedio),
          `Nivel ${c.nivel} - ${c.etiqueta}`
        ]),
        margin: { left: MARGIN_LEFT, right: MARGIN_RIGHT },
        headStyles: {
          fillColor: PRIMARIO,
          textColor: [255, 255, 255],
          fontSize: 11
        },
        bodyStyles: {
          fontSize: 11,
          textColor: TEXTO
        },
        styles: {
          cellPadding: 3
        }
      });
      y = doc.lastAutoTable.finalY + 10;

      // --- Comparativo alumno vs grupo (Req 2.2) ---
      if (datosReporte.comparativo) {
        y = renderComparativo(doc, y, MARGIN_LEFT, TEXTO, datosReporte.comparativo);
      }
    }

    // --- Desglose de ponderaciones (Req 3.2) ---
    if (datosReporte.desglosePonderaciones && datosReporte.desglosePonderaciones.length > 0) {
      y = renderDesglosePonderaciones(doc, y, MARGIN_LEFT, MARGIN_RIGHT, PRIMARIO, TEXTO, datosReporte.desglosePonderaciones);
    }

    // --- Escala de Referencia SEP (Req 4.1, 4.2) ---
    y = renderEscalaSEP(doc, y, MARGIN_LEFT, MARGIN_RIGHT, PRIMARIO, TEXTO);

    // --- Sección: Asistencia ---
    doc.setFontSize(14);
    doc.setTextColor(...PRIMARIO);
    doc.text('Asistencia', MARGIN_LEFT, y);
    y += 7;

    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);

    if (!datosReporte.asistencia) {
      doc.text('No hay registros de asistencia para este periodo.', MARGIN_LEFT, y);
      y += 8;
    } else {
      const { diasPresentes, diasTotales, porcentaje } = datosReporte.asistencia;
      doc.text(`Días presentes: ${diasPresentes} de ${diasTotales}`, MARGIN_LEFT, y);
      y += 6;

      // Barra visual de porcentaje
      const barWidth = 80;
      const barHeight = 6;
      doc.setFillColor(230, 230, 230);
      doc.rect(MARGIN_LEFT, y, barWidth, barHeight, 'F');

      const fillColor = porcentaje >= 80 ? EXITO : porcentaje >= 60 ? ALERTA : PELIGRO;
      doc.setFillColor(...fillColor);
      doc.rect(MARGIN_LEFT, y, (barWidth * porcentaje) / 100, barHeight, 'F');

      doc.text(`${porcentaje}%`, MARGIN_LEFT + barWidth + 4, y + 5);
      y += barHeight + 8;
    }

    // --- Sección: Conducta ---
    doc.setFontSize(14);
    doc.setTextColor(...PRIMARIO);
    doc.text('Conducta', MARGIN_LEFT, y);
    y += 7;

    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);

    if (!datosReporte.conducta) {
      doc.text('No hay registros de conducta para este periodo.', MARGIN_LEFT, y);
      y += 8;
    } else {
      doc.text(`Reconocimientos positivos: ${datosReporte.conducta.positivos}`, MARGIN_LEFT, y);
      y += 6;
      doc.text(`Observaciones de conducta: ${datosReporte.conducta.negativos}`, MARGIN_LEFT, y);
      y += 10;
    }

    // --- Sección: Áreas de mejora ---
    doc.setFontSize(14);
    doc.setTextColor(...PRIMARIO);
    doc.text('Áreas de Mejora', MARGIN_LEFT, y);
    y += 7;

    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);

    if (datosReporte.areasMejora.length === 0) {
      doc.text('No se identificaron áreas de mejora prioritarias.', MARGIN_LEFT, y);
      y += 8;
    } else {
      for (const area of datosReporte.areasMejora) {
        doc.text(`• ${area.asignatura} - Nivel ${area.nivel} (${area.etiqueta})`, MARGIN_LEFT + 4, y);
        y += 6;
      }
      y += 4;
    }

    // --- Sección: Adecuaciones Curriculares (BAP) ---
    if (datosReporte.bap) {
      doc.setFontSize(14);
      doc.setTextColor(...PRIMARIO);
      doc.text('Adecuaciones Curriculares (BAP)', MARGIN_LEFT, y);
      y += 7;

      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);

      // Listar adecuaciones
      for (const etiqueta of datosReporte.bap.etiquetas) {
        doc.text(`• ${etiqueta.descripcionAdecuacion}`, MARGIN_LEFT + 4, y, {
          maxWidth: CONTENT_WIDTH - 8
        });
        y += Math.ceil(etiqueta.descripcionAdecuacion.length / 80) * 5 + 2;
      }

      // Observaciones del periodo
      if (datosReporte.bap.observaciones.length > 0) {
        y += 3;
        doc.setFontSize(11);
        doc.setTextColor(...PRIMARIO);
        doc.text('Observaciones de seguimiento:', MARGIN_LEFT + 4, y);
        y += 6;

        doc.setFontSize(10);
        doc.setTextColor(...TEXTO);
        for (const obs of datosReporte.bap.observaciones) {
          const fechaObs = obs.fecha.substring(0, 10);
          doc.text(`[${fechaObs}] ${obs.texto}`, MARGIN_LEFT + 8, y, {
            maxWidth: CONTENT_WIDTH - 16
          });
          y += Math.ceil(obs.texto.length / 70) * 4 + 3;
        }
      }
      y += 4;
    }

    // --- Sección: Observaciones ---
    if (datosReporte.observaciones) {
      doc.setFontSize(14);
      doc.setTextColor(...PRIMARIO);
      doc.text('Observaciones', MARGIN_LEFT, y);
      y += 7;

      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      const lineas = doc.splitTextToSize(datosReporte.observaciones, CONTENT_WIDTH);
      doc.text(lineas, MARGIN_LEFT, y);
      y += lineas.length * 5 + 6;
    }

    // --- Sección: Notas rápidas del profesor ---
    if (datosReporte.notasRapidas && datosReporte.notasRapidas.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(...PRIMARIO);
      doc.text('Notas del Profesor', MARGIN_LEFT, y);
      y += 7;

      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      for (const nota of datosReporte.notasRapidas.slice(0, 10)) {
        const fechaNota = nota.fecha;
        const textoNota = `[${fechaNota}] ${nota.texto}`;
        const lineasNota = doc.splitTextToSize(textoNota, CONTENT_WIDTH - 4);
        doc.text(lineasNota, MARGIN_LEFT + 4, y);
        y += lineasNota.length * 5 + 2;

        // Check page overflow
        if (y > 250) {
          doc.addPage();
          y = 20;
        }
      }
      y += 4;
    }

    // --- Pie de página ---
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 150);
      doc.text(
        `Página ${i} de ${pageCount}`,
        PAGE_WIDTH / 2,
        doc.internal.pageSize.height - 10,
        { align: 'center' }
      );
    }

    // Retornar como Blob con metadata
    const pdfBlob = doc.output('blob');
    return { blob: pdfBlob, tieneHeaderInstitucional };
  } catch (error) {
    if (error.message.includes('requeridos')) {
      throw error;
    }
    throw new Error('Error al generar el PDF del reporte. Intente nuevamente.', { cause: error });
  }
}

/**
 * Emojis de materia por nombre (heurística simple).
 * @param {string} nombre - Nombre de la materia
 * @returns {string} Emoji representativo
 */
function emojiMateria(nombre) {
  const lower = nombre.toLowerCase();
  if (lower.includes('matemática') || lower.includes('mate')) return '📚';
  if (lower.includes('español') || lower.includes('lectura') || lower.includes('lenguaje')) return '📖';
  if (lower.includes('ciencia') || lower.includes('natural')) return '🔬';
  if (lower.includes('historia') || lower.includes('social')) return '📜';
  if (lower.includes('arte') || lower.includes('música')) return '🎨';
  if (lower.includes('deporte') || lower.includes('física') || lower.includes('educación física')) return '⚽';
  return '📚';
}

/**
 * Genera un mensaje corto de WhatsApp formateado con emojis para la boleta rápida.
 * Máximo 500 caracteres. Diseñado para compartir rápido desde BoletaRapida.
 * Formato: "📊 Reporte de [Alumno] — [Fecha]\n\n📚 Matemáticas: 8.5 ✅\n📖 Español: 7.2 ⚠️\n..."
 *
 * @param {Object} datosAlumno - Datos de la boleta (student, group, temas, asistencia, promedioGeneral)
 * @returns {string} Mensaje formateado (max 500 chars)
 */
export function generarMensajeWhatsApp(datosAlumno) {
  const MAX_CHARS = 500;
  const emojisNivel = { destacado: '✅', en_desarrollo: '⚠️', requiere_apoyo: '🔴' };

  const fecha = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

  let msg = `📊 *Reporte de ${datosAlumno.student.nombre}* — ${fecha}\n\n`;

  // Materias con emojis por tipo y nivel
  const temasConNota = datosAlumno.temas.filter(t => t.promedio !== null);
  const temasParaMostrar = [];

  for (const tema of temasConNota) {
    const emoji = emojiMateria(tema.nombre);
    const nivelEmoji = emojisNivel[tema.nivel] || '';
    temasParaMostrar.push(`${emoji} ${tema.nombre}: ${tema.promedio} ${nivelEmoji}`);
  }

  // Construir footer
  let footer = '';
  if (datosAlumno.promedioGeneral !== null && datosAlumno.promedioGeneral !== undefined) {
    footer += `\n📈 Promedio general: ${datosAlumno.promedioGeneral}`;
  }
  footer += `\n📋 Asistencia: ${datosAlumno.asistencia}%`;

  // Calcular espacio disponible para materias
  const baseLength = msg.length + footer.length;
  const maxTemasLength = MAX_CHARS - baseLength - 20; // 20 chars buffer para "...y X más"

  let temasText = '';
  let temasIncluidos = 0;

  for (const linea of temasParaMostrar) {
    const nuevaLinea = linea + '\n';
    if ((temasText + nuevaLinea).length <= maxTemasLength) {
      temasText += nuevaLinea;
      temasIncluidos++;
    } else {
      break;
    }
  }

  // Si se truncó, agregar indicador
  const temasRestantes = temasConNota.length - temasIncluidos;
  if (temasRestantes > 0) {
    temasText += `...y ${temasRestantes} más\n`;
  }

  msg += temasText + footer;

  // Truncar como fallback de seguridad
  if (msg.length > MAX_CHARS) {
    msg = msg.substring(0, MAX_CHARS - 3) + '...';
  }

  return msg;
}

/**
 * Genera un texto formateado para compartir por WhatsApp.
 * Máximo 2000 caracteres. Incluye: nombre, calificaciones con nivel,
 * asistencia y áreas de mejora.
 *
 * @param {Object} datosReporte - Datos generados por generarDatosReporte
 * @returns {string} Texto formateado (max 2000 chars)
 */
export function generarTextoWhatsApp(datosReporte) {
  if (!datosReporte) {
    throw new Error('Los datos del reporte son requeridos para generar el texto');
  }

  const MAX_CHARS = LIMITS_NUEVOS.MAX_TEXTO_WHATSAPP;
  const partes = [];

  // Encabezado
  partes.push(`📋 *Reporte de ${datosReporte.estudiante.nombreCompleto}*`);
  partes.push(`Grupo: ${datosReporte.grupo.nombre} - ${datosReporte.grupo.grado}`);
  partes.push('');

  // Calificaciones
  if (datosReporte.calificaciones.length > 0) {
    partes.push('📚 *Calificaciones:*');
    for (const c of datosReporte.calificaciones) {
      partes.push(`• ${c.asignatura}: ${c.promedio} (Nivel ${c.nivel} - ${c.etiqueta})`);
    }
    partes.push('');
  } else {
    partes.push('📚 *Calificaciones:* Sin datos para este periodo.');
    partes.push('');
  }

  // Comparativo alumno vs grupo (Req 2.3)
  if (datosReporte.comparativo) {
    partes.push(`📊 Promedio de su hijo: ${datosReporte.comparativo.alumno.toFixed(1)} | Promedio del grupo: ${datosReporte.comparativo.grupo.toFixed(1)}`);
    partes.push('');
  }

  // Asistencia
  if (datosReporte.asistencia) {
    partes.push(`📅 *Asistencia:* ${datosReporte.asistencia.porcentaje}% (${datosReporte.asistencia.diasPresentes}/${datosReporte.asistencia.diasTotales} días)`);
  } else {
    partes.push('📅 *Asistencia:* Sin registros para este periodo.');
  }
  partes.push('');

  // Conducta
  if (datosReporte.conducta) {
    partes.push(`⭐ *Conducta:* +${datosReporte.conducta.positivos} / -${datosReporte.conducta.negativos}`);
    partes.push('');
  }

  // Áreas de mejora
  if (datosReporte.areasMejora.length > 0) {
    partes.push('⚠️ *Áreas de mejora:*');
    for (const area of datosReporte.areasMejora) {
      partes.push(`• ${area.asignatura} (${area.etiqueta})`);
    }
    partes.push('');
  }

  // BAP (Adecuaciones Curriculares)
  if (datosReporte.bap) {
    partes.push('🔵 *Adecuaciones Curriculares (BAP):*');
    for (const etiqueta of datosReporte.bap.etiquetas) {
      partes.push(`• ${etiqueta.descripcionAdecuacion}`);
    }
    partes.push('');
  }

  // Observaciones
  if (datosReporte.observaciones) {
    partes.push(`💬 *Observaciones:* ${datosReporte.observaciones}`);
    partes.push('');
  }

  // Notas rápidas del profesor
  if (datosReporte.notasRapidas && datosReporte.notasRapidas.length > 0) {
    partes.push('📝 *Notas del profesor:*');
    for (const nota of datosReporte.notasRapidas.slice(0, 5)) {
      partes.push(`• [${nota.fecha}] ${nota.texto}`);
    }
    partes.push('');
  }

  partes.push(`Generado: ${formatearFecha()}`);

  let texto = partes.join('\n');

  // Truncar si excede el máximo
  if (texto.length > MAX_CHARS) {
    texto = texto.substring(0, MAX_CHARS - 3) + '...';
  }

  return texto;
}

/**
 * Genera reportes en lote para todos los estudiantes de un grupo.
 * Crea un PDF consolidado con una página por estudiante.
 *
 * @param {string} grupoId - ID del grupo
 * @param {string} periodoId - ID del periodo
 * @returns {Promise<{blob: Blob, tieneHeaderInstitucional: boolean}>} PDF consolidado y metadata
 */
export async function generarReportesLote(grupoId, periodoId) {
  if (!grupoId) {
    throw new Error('El grupo es requerido para generar reportes en lote');
  }
  if (!periodoId) {
    throw new Error('El periodo es requerido para generar reportes en lote');
  }

  try {
    // Obtener estudiantes activos del grupo
    const estudiantes = await db.estudiantes
      .where('grupoId')
      .equals(grupoId)
      .and(e => e.activo !== false)
      .sortBy('numeroDeLista');

    if (estudiantes.length === 0) {
      throw new Error('No hay estudiantes activos en el grupo');
    }

    // Obtener datos de escuela para header institucional
    let datosEscuela = null;
    let tieneHeaderInstitucional = false;
    try {
      datosEscuela = await getDatosEscuela();
      if (datosEscuela.nombreEscuela && datosEscuela.cct && datosEscuela.nombreMaestro) {
        tieneHeaderInstitucional = true;
      }
    } catch {
      datosEscuela = null;
    }

    // jsPDF tamaño carta
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter'
    });

    const MARGIN_LEFT = 20;
    const MARGIN_RIGHT = 20;
    const PAGE_WIDTH = 215.9;
    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
    const PRIMARIO = [27, 58, 92];
    const TEXTO = [26, 35, 50];
    const PELIGRO = [220, 38, 38];

    for (let i = 0; i < estudiantes.length; i++) {
      if (i > 0) {
        doc.addPage();
      }

      const estudiante = estudiantes[i];

      // Generar datos del reporte para este estudiante
      let datosReporte;
      try {
        datosReporte = await generarDatosReporte(estudiante.id, periodoId);
      } catch {
        // Si falla para un estudiante, crear página con error
        doc.setFontSize(14);
        doc.setTextColor(...PRIMARIO);
        doc.text(`${estudiante.nombreCompleto}`, MARGIN_LEFT, 20);
        doc.setFontSize(11);
        doc.setTextColor(...PELIGRO);
        doc.text('No se pudieron obtener los datos para este estudiante.', MARGIN_LEFT, 32);
        continue;
      }

      let y = 20;

      // --- Header institucional (Req 9.4) ---
      if (tieneHeaderInstitucional) {
        y = renderHeaderInstitucional(doc, y, MARGIN_LEFT, CONTENT_WIDTH, PRIMARIO, TEXTO, datosEscuela);
      }

      // --- Encabezado ---
      doc.setFontSize(14);
      doc.setTextColor(...PRIMARIO);
      doc.text('Reporte para Padres de Familia', MARGIN_LEFT, y);
      y += 7;

      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      doc.text(`Grupo: ${datosReporte.grupo.nombre} - ${datosReporte.grupo.grado}`, MARGIN_LEFT, y);
      y += 5;
      doc.text(`Fecha: ${formatearFecha()}`, MARGIN_LEFT, y);
      y += 7;

      // Separador
      doc.setDrawColor(...PRIMARIO);
      doc.setLineWidth(0.4);
      doc.line(MARGIN_LEFT, y, MARGIN_LEFT + CONTENT_WIDTH, y);
      y += 6;

      // --- Estudiante ---
      doc.setFontSize(12);
      doc.setTextColor(...PRIMARIO);
      doc.text(datosReporte.estudiante.nombreCompleto, MARGIN_LEFT, y);
      y += 6;
      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      if (datosReporte.estudiante.numeroDeLista) {
        doc.text(`No. de lista: ${datosReporte.estudiante.numeroDeLista}`, MARGIN_LEFT, y);
        y += 6;
      }
      y += 3;

      // --- Calificaciones ---
      doc.setFontSize(12);
      doc.setTextColor(...PRIMARIO);
      doc.text('Calificaciones', MARGIN_LEFT, y);
      y += 5;

      if (datosReporte.calificaciones.length === 0) {
        doc.setFontSize(11);
        doc.setTextColor(...TEXTO);
        doc.text('Sin calificaciones para este periodo.', MARGIN_LEFT, y);
        y += 7;
      } else {
        doc.autoTable({
          startY: y,
          head: [['Asignatura', 'Promedio', 'Nivel']],
          body: datosReporte.calificaciones.map(c => [
            c.asignatura,
            String(c.promedio),
            `${c.nivel} - ${c.etiqueta}`
          ]),
          margin: { left: MARGIN_LEFT, right: MARGIN_RIGHT },
          headStyles: {
            fillColor: PRIMARIO,
            textColor: [255, 255, 255],
            fontSize: 10
          },
          bodyStyles: {
            fontSize: 10,
            textColor: TEXTO
          },
          styles: { cellPadding: 2 }
        });
        y = doc.lastAutoTable.finalY + 6;

        // --- Comparativo alumno vs grupo ---
        if (datosReporte.comparativo) {
          y = renderComparativo(doc, y, MARGIN_LEFT, TEXTO, datosReporte.comparativo);
        }
      }

      // --- Desglose de ponderaciones ---
      if (datosReporte.desglosePonderaciones && datosReporte.desglosePonderaciones.length > 0) {
        y = renderDesglosePonderaciones(doc, y, MARGIN_LEFT, MARGIN_RIGHT, PRIMARIO, TEXTO, datosReporte.desglosePonderaciones);
      }

      // --- Escala de Referencia SEP (Req 4.4) ---
      y = renderEscalaSEP(doc, y, MARGIN_LEFT, MARGIN_RIGHT, PRIMARIO, TEXTO);

      // --- Asistencia ---
      doc.setFontSize(12);
      doc.setTextColor(...PRIMARIO);
      doc.text('Asistencia', MARGIN_LEFT, y);
      y += 5;

      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      if (!datosReporte.asistencia) {
        doc.text('Sin registros de asistencia.', MARGIN_LEFT, y);
        y += 7;
      } else {
        doc.text(`${datosReporte.asistencia.porcentaje}% (${datosReporte.asistencia.diasPresentes}/${datosReporte.asistencia.diasTotales} días)`, MARGIN_LEFT, y);
        y += 7;
      }

      // --- Conducta ---
      doc.setFontSize(12);
      doc.setTextColor(...PRIMARIO);
      doc.text('Conducta', MARGIN_LEFT, y);
      y += 5;

      doc.setFontSize(11);
      doc.setTextColor(...TEXTO);
      if (!datosReporte.conducta) {
        doc.text('Sin registros de conducta.', MARGIN_LEFT, y);
        y += 7;
      } else {
        doc.text(`Positivos: ${datosReporte.conducta.positivos} | Negativos: ${datosReporte.conducta.negativos}`, MARGIN_LEFT, y);
        y += 7;
      }

      // --- Áreas de mejora ---
      if (datosReporte.areasMejora.length > 0) {
        doc.setFontSize(12);
        doc.setTextColor(...PRIMARIO);
        doc.text('Áreas de Mejora', MARGIN_LEFT, y);
        y += 5;

        doc.setFontSize(11);
        doc.setTextColor(...TEXTO);
        for (const area of datosReporte.areasMejora) {
          doc.text(`• ${area.asignatura} (${area.etiqueta})`, MARGIN_LEFT + 3, y);
          y += 5;
        }
        y += 3;
      }
    }

    // Pie de página en todas las páginas
    const pageCount = doc.internal.getNumberOfPages();
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 150);
      doc.text(
        `Página ${p} de ${pageCount}`,
        PAGE_WIDTH / 2,
        doc.internal.pageSize.height - 10,
        { align: 'center' }
      );
    }

    const pdfBlob = doc.output('blob');
    return { blob: pdfBlob, tieneHeaderInstitucional };
  } catch (error) {
    if (error.message.includes('requerido') || error.message.includes('No hay estudiantes')) {
      throw error;
    }
    throw new Error('Error al generar los reportes en lote. Intente nuevamente.', { cause: error });
  }
}
