import { db } from '../data/db.js';

/**
 * Determina el rango de fechas para un bimestre según el ciclo escolar mexicano.
 * Ciclo: agosto-julio. Bimestres: 1(ago-sep), 2(oct-nov), 3(dic-ene), 4(feb-mar), 5(abr-jul)
 * @param {number} bimestre - 1 a 5
 * @returns {{ startDate: string, endDate: string }} Fechas en formato YYYY-MM-DD
 */
function getBimestreDateRange(bimestre) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1; // 1-12
  // Determinar el año del ciclo escolar
  // Si estamos en agosto-diciembre, el ciclo inicia este año
  // Si estamos en enero-julio, el ciclo inició el año anterior
  const cicloStartYear = currentMonth >= 8 ? now.getFullYear() : now.getFullYear() - 1;

  switch (bimestre) {
    case 1: // ago-sep
      return {
        startDate: `${cicloStartYear}-08-01`,
        endDate: `${cicloStartYear}-09-30`
      };
    case 2: // oct-nov
      return {
        startDate: `${cicloStartYear}-10-01`,
        endDate: `${cicloStartYear}-11-30`
      };
    case 3: // dic-ene
      return {
        startDate: `${cicloStartYear}-12-01`,
        endDate: `${cicloStartYear + 1}-01-31`
      };
    case 4: // feb-mar
      return {
        startDate: `${cicloStartYear + 1}-02-01`,
        endDate: `${cicloStartYear + 1}-03-31`
      };
    case 5: // abr-jul
      return {
        startDate: `${cicloStartYear + 1}-04-01`,
        endDate: `${cicloStartYear + 1}-07-31`
      };
    default:
      return {
        startDate: `${cicloStartYear}-08-01`,
        endDate: `${cicloStartYear + 1}-07-31`
      };
  }
}

/**
 * Genera datos de reporte para un alumno o grupo.
 * @param {{ grupoId: string, bimestre: number, estudianteId?: string }} params
 * @returns {Promise<{ promedio: number|null, materiasCount: number, asistencia: { presente: number, ausente: number, retardo: number, justificado: number }, calificacionesPorMateria: Array<{ materiaId: string, nombre: string, promedio: number }>, calificacionesPorArea: Array<{ areaId: string, nombre: string, promedio: number }> }>}
 */
export async function getReporteData({ grupoId, bimestre, estudianteId }) {
  // 1. Obtener materias (temas) del grupo
  const materias = await db.temas
    .where('grupoId')
    .equals(grupoId)
    .toArray();

  // 2. Obtener estudiantes del grupo (para reporte grupal)
  let estudianteIds = [];
  if (estudianteId) {
    estudianteIds = [estudianteId];
  } else {
    const estudiantes = await db.estudiantes
      .where('grupoId')
      .equals(grupoId)
      .toArray();
    estudianteIds = estudiantes
      .filter(e => e.activo !== false)
      .map(e => e.id);
  }

  // 3. Obtener evaluaciones filtradas por bimestre (periodoId) para cada materia
  let allCalificaciones = [];
  const calificacionesPorMateriaMap = {};

  for (const materia of materias) {
    const evaluaciones = await db.evaluaciones
      .where('temaId')
      .equals(materia.id)
      .toArray();

    // Filtrar por bimestre (periodoId)
    const evaluacionesBimestre = evaluaciones.filter(
      e => e.periodoId === bimestre || e.periodoId === String(bimestre)
    );

    if (evaluacionesBimestre.length === 0) continue;

    const evaluacionIds = evaluacionesBimestre.map(e => e.id);

    // 4. Obtener calificaciones para esas evaluaciones
    let calificaciones = await db.calificaciones
      .where('evaluacionId')
      .anyOf(evaluacionIds)
      .toArray();

    // Filtrar por estudiante(s)
    calificaciones = calificaciones.filter(
      c => estudianteIds.includes(c.estudianteId)
    );

    if (calificaciones.length > 0) {
      calificacionesPorMateriaMap[materia.id] = {
        nombre: materia.nombre,
        calificaciones
      };
      allCalificaciones = allCalificaciones.concat(calificaciones);
    }
  }

  // 5. Calcular promedio general
  let promedio = null;
  if (allCalificaciones.length > 0) {
    const sum = allCalificaciones.reduce((acc, c) => acc + Number(c.valor), 0);
    promedio = Math.round((sum / allCalificaciones.length) * 10) / 10;
  }

  // 6. Calcular materias evaluadas (con al menos 1 calificación)
  const materiasCount = Object.keys(calificacionesPorMateriaMap).length;

  // 7. Calcular distribución de asistencia
  const asistencia = await calcularAsistencia(grupoId, bimestre, estudianteIds);

  // 8. Calcular calificaciones por materia (para radar chart)
  const calificacionesPorMateria = Object.entries(calificacionesPorMateriaMap)
    .map(([materiaId, data]) => {
      const sum = data.calificaciones.reduce((acc, c) => acc + Number(c.valor), 0);
      const avg = Math.round((sum / data.calificaciones.length) * 10) / 10;
      return {
        materiaId,
        nombre: data.nombre,
        promedio: avg
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  // 9. Calcular calificaciones por área de evaluación (para bar chart)
  const calificacionesPorArea = await calcularCalificacionesPorArea(
    materias,
    bimestre,
    estudianteIds
  );

  return {
    promedio,
    materiasCount,
    asistencia,
    calificacionesPorMateria,
    calificacionesPorArea
  };
}

/**
 * Calcula la distribución porcentual de asistencia para el bimestre.
 * @param {string} grupoId
 * @param {number} bimestre
 * @param {Array<string>} estudianteIds
 * @returns {Promise<{ presente: number, ausente: number, retardo: number, justificado: number }>}
 */
async function calcularAsistencia(grupoId, bimestre, estudianteIds) {
  const { startDate, endDate } = getBimestreDateRange(bimestre);

  // Consultar asistencias del grupo en el rango de fechas del bimestre
  const registros = await db.asistencias
    .where('[grupoId+fecha]')
    .between(
      [grupoId, startDate],
      [grupoId, endDate],
      true,
      true
    )
    .toArray();

  // Filtrar por estudiantes relevantes
  const registrosFiltrados = registros.filter(
    r => estudianteIds.includes(r.estudianteId)
  );

  const total = registrosFiltrados.length;

  if (total === 0) {
    return { presente: 0, ausente: 0, retardo: 0, justificado: 0 };
  }

  const conteos = {
    presente: 0,
    ausente: 0,
    retardo: 0,
    justificado: 0
  };

  for (const registro of registrosFiltrados) {
    const estado = registro.estado;
    if (estado === 'presente') conteos.presente++;
    else if (estado === 'ausente') conteos.ausente++;
    else if (estado === 'retardo') conteos.retardo++;
    else if (estado === 'justificado') conteos.justificado++;
  }

  // Convertir a porcentajes que sumen 100%
  const presente = Math.round((conteos.presente / total) * 100);
  const ausente = Math.round((conteos.ausente / total) * 100);
  const retardo = Math.round((conteos.retardo / total) * 100);
  // justificado absorbe el residuo del redondeo para sumar exactamente 100
  const justificado = 100 - presente - ausente - retardo;

  return { presente, ausente, retardo, justificado };
}

/**
 * Calcula promedios por área de evaluación usando la tabla ponderaciones.
 * @param {Array} materias - Materias del grupo
 * @param {number} bimestre
 * @param {Array<string>} estudianteIds
 * @returns {Promise<Array<{ areaId: string, nombre: string, promedio: number }>>}
 */
async function calcularCalificacionesPorArea(materias, bimestre, estudianteIds) {
  // Obtener todas las áreas de evaluación
  const areas = await db.areasEvaluacion.toArray();
  if (areas.length === 0) return [];

  // Para cada materia, obtener ponderaciones del bimestre
  const areaCalificaciones = {}; // areaId -> [valores]

  for (const materia of materias) {
    // Obtener ponderaciones para materia+bimestre
    const ponderaciones = await db.ponderaciones
      .where('[materiaId+bimestre]')
      .equals([materia.id, bimestre])
      .toArray();

    if (ponderaciones.length === 0) continue;

    // Obtener evaluaciones del bimestre para esta materia
    const evaluaciones = await db.evaluaciones
      .where('temaId')
      .equals(materia.id)
      .toArray();

    const evaluacionesBimestre = evaluaciones.filter(
      e => e.periodoId === bimestre || e.periodoId === String(bimestre)
    );

    if (evaluacionesBimestre.length === 0) continue;

    const evaluacionIds = evaluacionesBimestre.map(e => e.id);

    // Obtener calificaciones
    let calificaciones = await db.calificaciones
      .where('evaluacionId')
      .anyOf(evaluacionIds)
      .toArray();

    calificaciones = calificaciones.filter(
      c => estudianteIds.includes(c.estudianteId)
    );

    if (calificaciones.length === 0) continue;

    // Calcular promedio general de esta materia
    const promedioMateria = calificaciones.reduce((acc, c) => acc + Number(c.valor), 0) / calificaciones.length;

    // Distribuir a cada área según su ponderación
    for (const pond of ponderaciones) {
      if (!areaCalificaciones[pond.areaId]) {
        areaCalificaciones[pond.areaId] = [];
      }
      // El promedio ponderado por área: promedio de la materia multiplicado por el peso del área
      // Para simplificar, usamos el promedio general de la materia como representante de cada área
      areaCalificaciones[pond.areaId].push(promedioMateria);
    }
  }

  // Construir resultado con promedio por área
  const resultado = [];
  for (const area of areas) {
    const areaId = String(area.id);
    const valores = areaCalificaciones[areaId];
    if (valores && valores.length > 0) {
      const avg = Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 10) / 10;
      resultado.push({
        areaId,
        nombre: area.nombre,
        promedio: avg
      });
    }
  }

  return resultado;
}

/**
 * Exporta el reporte actual a PDF.
 * @param {HTMLElement} reportContainer - Contenedor DOM con gráficas
 * @param {{ nombre: string, bimestre: number, fecha: string, maestro: string }} metadata
 * @returns {Promise<Blob>} Archivo PDF generado
 */
export async function exportToPDF(reportContainer, metadata) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    // Dynamic imports
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf')
    ]);

    // Check if aborted
    if (controller.signal.aborted) {
      throw new Error('No se pudo generar el PDF. Intente nuevamente.');
    }

    // Render container to canvas
    const canvas = await html2canvas(reportContainer, {
      scale: 2,
      useCORS: true,
      logging: false
    });

    // Check if aborted after canvas rendering
    if (controller.signal.aborted) {
      throw new Error('No se pudo generar el PDF. Intente nuevamente.');
    }

    // Create PDF (A4, portrait)
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;

    // Add header with metadata
    pdf.setFontSize(16);
    pdf.setTextColor(27, 58, 92); // Primario #1B3A5C
    pdf.text(metadata.nombre || 'Reporte', margin, 20);

    pdf.setFontSize(11);
    pdf.setTextColor(90, 106, 126); // Texto secundario #5A6A7E
    pdf.text(`Bimestre: ${metadata.bimestre || ''}`, margin, 28);
    pdf.text(`Fecha: ${metadata.fecha || ''}`, margin, 34);
    pdf.text(`Maestro: ${metadata.maestro || ''}`, margin, 40);

    // Add separator line
    pdf.setDrawColor(226, 232, 240); // Borde #E2E8F0
    pdf.setLineWidth(0.5);
    pdf.line(margin, 44, pageWidth - margin, 44);

    // Add canvas as image
    const imgData = canvas.toDataURL('image/png');
    const imgWidth = contentWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const startY = 48;

    // If image fits on one page
    if (imgHeight + startY <= pageHeight - margin) {
      pdf.addImage(imgData, 'PNG', margin, startY, imgWidth, imgHeight);
    } else {
      // Multi-page: split the image across pages
      let remainingHeight = imgHeight;
      let sourceY = 0;
      let isFirstPage = true;

      while (remainingHeight > 0) {
        const availableHeight = isFirstPage
          ? pageHeight - startY - margin
          : pageHeight - margin * 2;

        const sliceHeight = Math.min(remainingHeight, availableHeight);

        if (!isFirstPage) {
          pdf.addPage();
        }

        const currentStartY = isFirstPage ? startY : margin;

        pdf.addImage(
          imgData,
          'PNG',
          margin,
          currentStartY - (sourceY * imgWidth) / canvas.width,
          imgWidth,
          imgHeight
        );

        sourceY += (sliceHeight * canvas.width) / imgWidth;
        remainingHeight -= sliceHeight;
        isFirstPage = false;
      }
    }

    clearTimeout(timeoutId);

    // Return as Blob
    const pdfBlob = pdf.output('blob');
    return pdfBlob;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError' || controller.signal.aborted) {
      throw new Error('No se pudo generar el PDF. Intente nuevamente.');
    }
    throw error;
  }
}
