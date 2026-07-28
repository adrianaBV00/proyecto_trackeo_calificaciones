import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { getColorForValue } from './calificacionesSpreadsheetService.js';
import { COLORS } from '../data/constants.js';

/**
 * Servicio de generación de PDF concentrado del spreadsheet de calificaciones.
 * Usa jsPDF + jspdf-autotable para crear un documento con la tabla completa,
 * colores de umbrales y columna de promedio por estudiante.
 */

// Constantes de estilo
const PDF_STYLES = {
  FONT_SIZE_TITLE: 16,
  FONT_SIZE_SUBTITLE: 12,
  FONT_SIZE_BODY: 9,
  FONT_SIZE_SMALL: 8,
  MARGIN: 14,
  LINE_HEIGHT: 6
};

// Mapeo de color de umbral a RGB para celdas del PDF
const COLOR_MAP = {
  verde: [200, 240, 200],
  amarillo: [255, 243, 200],
  rojo: [255, 210, 210],
  neutro: [245, 245, 245]
};

/**
 * Convierte un color hexadecimal a componentes RGB.
 * @param {string} hex - Color en formato '#RRGGBB'
 * @returns {[number, number, number]} Array [r, g, b]
 */
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
}

/**
 * Calcula el promedio de un estudiante sobre las evaluaciones visibles.
 * Ignora celdas sin calificación (null/undefined).
 * @param {Object} gradesMap - Mapa de calificaciones { `${studentId}_${evalId}`: { valor } | number }
 * @param {string} studentId - ID del estudiante
 * @param {Array<string>} evaluationIds - IDs de evaluaciones visibles
 * @returns {number | null} Promedio o null si no hay calificaciones
 */
export function calculateStudentAverage(gradesMap, studentId, evaluationIds) {
  if (!evaluationIds || evaluationIds.length === 0) {
    return null;
  }

  let sum = 0;
  let count = 0;

  for (const evalId of evaluationIds) {
    const key = `${studentId}_${evalId}`;
    const entry = gradesMap[key];

    if (entry === null || entry === undefined) {
      continue;
    }

    // Support both raw number values and objects with .valor
    const value = typeof entry === 'object' ? entry.valor : entry;

    if (value === null || value === undefined) {
      continue;
    }

    sum += value;
    count += 1;
  }

  if (count === 0) {
    return null;
  }

  return sum / count;
}

/**
 * Genera un PDF concentrado del spreadsheet actual.
 * @param {{
 *   students: Array<{ id: string, nombreCompleto: string }>,
 *   evaluations: Array<{ id: string, nombre: string }>,
 *   gradesMap: Object,
 *   umbrales: { verde: number, amarillo: number },
 *   metadata: { grupo: string, periodo?: string, asignatura?: string, fecha: string }
 * }} data
 * @returns {Blob} PDF blob para descarga
 */
export function generateSpreadsheetPDF(data) {
  const { students, evaluations, gradesMap, umbrales, metadata } = data;

  // Crear documento en orientación landscape para acomodar muchas columnas
  const doc = new jsPDF({ orientation: 'landscape' });
  let y = PDF_STYLES.MARGIN;

  // --- Encabezado ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_TITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Concentrado de Calificaciones', PDF_STYLES.MARGIN, y);
  y += PDF_STYLES.LINE_HEIGHT + 2;

  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.TEXTO));

  // Línea de metadata: grupo, periodo, asignatura
  const metaParts = [];
  if (metadata.grupo) metaParts.push(`Grupo: ${metadata.grupo}`);
  if (metadata.periodo) metaParts.push(`Periodo: ${metadata.periodo}`);
  if (metadata.asignatura) metaParts.push(`Asignatura: ${metadata.asignatura}`);
  if (metaParts.length > 0) {
    doc.text(metaParts.join('  |  '), PDF_STYLES.MARGIN, y);
    y += PDF_STYLES.LINE_HEIGHT;
  }

  doc.setFontSize(PDF_STYLES.FONT_SIZE_SMALL);
  doc.setTextColor(100, 100, 100);
  doc.text(`Fecha de generación: ${metadata.fecha}`, PDF_STYLES.MARGIN, y);
  y += PDF_STYLES.LINE_HEIGHT + 4;

  // --- Construir tabla ---
  const evaluationIds = evaluations.map(e => e.id);

  // Encabezados: Estudiante | eval1 | eval2 | ... | Promedio
  const head = [
    ['Estudiante', ...evaluations.map(e => e.nombre), 'Promedio']
  ];

  // Cuerpo de la tabla
  const body = students.map(student => {
    const row = [student.nombreCompleto];

    for (const evalItem of evaluations) {
      const key = `${student.id}_${evalItem.id}`;
      const entry = gradesMap[key];
      const value = entry === null || entry === undefined
        ? null
        : (typeof entry === 'object' ? entry.valor : entry);
      row.push(value !== null && value !== undefined ? String(value) : '');
    }

    // Columna de promedio
    const avg = calculateStudentAverage(gradesMap, student.id, evaluationIds);
    row.push(avg !== null ? avg.toFixed(1) : '—');

    return row;
  });

  // --- Generar tabla con autotable ---
  doc.autoTable({
    startY: y,
    head,
    body,
    margin: { left: PDF_STYLES.MARGIN, right: PDF_STYLES.MARGIN },
    headStyles: {
      fillColor: hexToRgb(COLORS.PRIMARIO),
      textColor: [255, 255, 255],
      fontSize: PDF_STYLES.FONT_SIZE_SMALL,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: PDF_STYLES.FONT_SIZE_SMALL,
      textColor: hexToRgb(COLORS.TEXTO)
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 'auto' }
    },
    styles: {
      cellPadding: 2,
      overflow: 'linebreak'
    },
    didParseCell: function (hookData) {
      // Aplicar colores de umbral a celdas de calificación (no al header ni a col 0)
      if (hookData.section === 'body' && hookData.column.index > 0) {
        const cellText = hookData.cell.raw;
        const numValue = cellText !== '' && cellText !== '—' ? parseFloat(cellText) : null;
        const color = getColorForValue(numValue, umbrales);
        const rgb = COLOR_MAP[color];
        if (rgb) {
          hookData.cell.styles.fillColor = rgb;
        }
      }
    }
  });

  // --- Pie de página ---
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(PDF_STYLES.FONT_SIZE_SMALL);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Página ${i} de ${pageCount}`,
      doc.internal.pageSize.width / 2,
      doc.internal.pageSize.height - 8,
      { align: 'center' }
    );
  }

  // Retornar como Blob
  return doc.output('blob');
}
