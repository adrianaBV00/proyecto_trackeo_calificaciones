import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { COLORS, DOMAIN_LEVELS } from '../data/constants.js';

/**
 * Servicio de generación de reportes PDF.
 * Usa jsPDF + jspdf-autotable para crear documentos con estilo profesional y amigable.
 */

// Constantes de estilo para los PDFs
const PDF_STYLES = {
  FONT_SIZE_TITLE: 18,
  FONT_SIZE_SUBTITLE: 14,
  FONT_SIZE_BODY: 11,
  FONT_SIZE_SMALL: 9,
  MARGIN_LEFT: 20,
  MARGIN_TOP: 20,
  LINE_HEIGHT: 7,
  PAGE_WIDTH: 210, // A4
  CONTENT_WIDTH: 170 // A4 - márgenes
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
 * Formatea la fecha actual en formato legible para los reportes.
 * @returns {string} Fecha formateada (ej: "15 de enero de 2025")
 */
function formatDate() {
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date().toLocaleDateString('es-MX', options);
}

/**
 * Obtiene la etiqueta en español para un nivel de dominio.
 * @param {string} level - Nivel de dominio
 * @returns {string} Etiqueta en español
 */
function getDomainLabel(level) {
  switch (level) {
    case DOMAIN_LEVELS.DESTACADO:
      return 'Destacado (9-10)';
    case DOMAIN_LEVELS.EN_DESARROLLO:
      return 'En desarrollo (6-8.9)';
    case DOMAIN_LEVELS.REQUIERE_APOYO:
      return 'Requiere apoyo (<6)';
    default:
      return level;
  }
}

/**
 * Genera un PDF completo del dashboard del grupo.
 * Incluye: resumen general, distribución de niveles y áreas de oportunidad.
 *
 * @param {Object} groupData - Datos del grupo para el reporte
 * @param {string} groupData.nombre - Nombre del grupo
 * @param {string} groupData.grado - Grado escolar
 * @param {number} groupData.promedio - Promedio general del grupo
 * @param {number} groupData.totalEstudiantes - Total de estudiantes
 * @param {Object} groupData.distribucion - Distribución por nivel { destacado, enDesarrollo, requiereApoyo, total }
 * @param {Array} groupData.areasOportunidad - Temas con menor promedio [{ topic: { nombre }, average }]
 * @returns {jsPDF} Instancia del documento PDF generado
 */
export function generateDashboardPDF(groupData) {
  if (!groupData) {
    throw new Error('Los datos del grupo son requeridos para generar el PDF');
  }

  const doc = new jsPDF();
  let y = PDF_STYLES.MARGIN_TOP;

  // --- Encabezado / Título ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_TITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Reporte de Grupo', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT + 2;

  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.TEXTO));
  doc.text(`${groupData.nombre || 'Sin nombre'} - ${groupData.grado || ''}`, PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT;

  doc.setFontSize(PDF_STYLES.FONT_SIZE_SMALL);
  doc.setTextColor(100, 100, 100);
  doc.text(`Generado el ${formatDate()}`, PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT * 2;

  // --- Línea separadora ---
  doc.setDrawColor(...hexToRgb(COLORS.PRIMARIO));
  doc.setLineWidth(0.5);
  doc.line(PDF_STYLES.MARGIN_LEFT, y, PDF_STYLES.MARGIN_LEFT + PDF_STYLES.CONTENT_WIDTH, y);
  y += PDF_STYLES.LINE_HEIGHT * 2;

  // --- Sección: Resumen General ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Resumen General', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT + 2;

  doc.setFontSize(PDF_STYLES.FONT_SIZE_BODY);
  doc.setTextColor(...hexToRgb(COLORS.TEXTO));

  const promedio = groupData.promedio !== null && groupData.promedio !== undefined
    ? groupData.promedio.toFixed(1)
    : 'N/A';
  doc.text(`Promedio general del grupo: ${promedio}`, PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT;

  doc.text(`Total de estudiantes: ${groupData.totalEstudiantes || 0}`, PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT * 2;

  // --- Sección: Distribución de Niveles ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Distribución de Niveles de Dominio', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT + 4;

  const distribucion = groupData.distribucion || { destacado: 0, enDesarrollo: 0, requiereApoyo: 0, total: 0 };

  doc.autoTable({
    startY: y,
    head: [['Nivel', 'Estudiantes', 'Porcentaje']],
    body: [
      [
        getDomainLabel(DOMAIN_LEVELS.DESTACADO),
        String(distribucion.destacado),
        distribucion.total > 0 ? `${Math.round((distribucion.destacado / distribucion.total) * 100)}%` : '0%'
      ],
      [
        getDomainLabel(DOMAIN_LEVELS.EN_DESARROLLO),
        String(distribucion.enDesarrollo),
        distribucion.total > 0 ? `${Math.round((distribucion.enDesarrollo / distribucion.total) * 100)}%` : '0%'
      ],
      [
        getDomainLabel(DOMAIN_LEVELS.REQUIERE_APOYO),
        String(distribucion.requiereApoyo),
        distribucion.total > 0 ? `${Math.round((distribucion.requiereApoyo / distribucion.total) * 100)}%` : '0%'
      ]
    ],
    margin: { left: PDF_STYLES.MARGIN_LEFT },
    headStyles: {
      fillColor: hexToRgb(COLORS.PRIMARIO),
      textColor: [255, 255, 255],
      fontSize: PDF_STYLES.FONT_SIZE_BODY
    },
    bodyStyles: {
      fontSize: PDF_STYLES.FONT_SIZE_BODY,
      textColor: hexToRgb(COLORS.TEXTO)
    },
    alternateRowStyles: {
      fillColor: [255, 251, 240] // FONDO color
    },
    styles: {
      cellPadding: 4
    }
  });

  y = doc.lastAutoTable.finalY + PDF_STYLES.LINE_HEIGHT * 2;

  // --- Sección: Áreas de Oportunidad ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Áreas de Oportunidad', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT + 4;

  const areas = groupData.areasOportunidad || [];

  if (areas.length === 0) {
    doc.setFontSize(PDF_STYLES.FONT_SIZE_BODY);
    doc.setTextColor(...hexToRgb(COLORS.TEXTO));
    doc.text('No se identificaron áreas de oportunidad prioritarias.', PDF_STYLES.MARGIN_LEFT, y);
  } else {
    doc.autoTable({
      startY: y,
      head: [['Tema', 'Promedio']],
      body: areas.map(area => [
        area.topic?.nombre || area.nombre || 'Sin nombre',
        area.average !== null && area.average !== undefined ? area.average.toFixed(1) : 'N/A'
      ]),
      margin: { left: PDF_STYLES.MARGIN_LEFT },
      headStyles: {
        fillColor: hexToRgb(COLORS.PELIGRO),
        textColor: [255, 255, 255],
        fontSize: PDF_STYLES.FONT_SIZE_BODY
      },
      bodyStyles: {
        fontSize: PDF_STYLES.FONT_SIZE_BODY,
        textColor: hexToRgb(COLORS.TEXTO)
      },
      styles: {
        cellPadding: 4
      }
    });
  }

  // --- Pie de página ---
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(PDF_STYLES.FONT_SIZE_SMALL);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Página ${i} de ${pageCount}`,
      PDF_STYLES.PAGE_WIDTH / 2,
      doc.internal.pageSize.height - 10,
      { align: 'center' }
    );
  }

  return doc;
}

/**
 * Genera un PDF de retroalimentación individual para un estudiante.
 *
 * @param {Object} student - Datos del estudiante
 * @param {string} student.nombreCompleto - Nombre completo del estudiante
 * @param {number} [student.numeroDeLista] - Número de lista
 * @param {Object} feedback - Datos de la retroalimentación
 * @param {string} feedback.contenido - Texto de la retroalimentación
 * @param {Array} [feedback.fortalezas] - Lista de fortalezas [{ nombre, promedio }]
 * @param {Array} [feedback.mejoras] - Lista de áreas de mejora [{ nombre, promedio }]
 * @returns {jsPDF} Instancia del documento PDF generado
 */
export function generateFeedbackPDF(student, feedback) {
  if (!student) {
    throw new Error('Los datos del estudiante son requeridos');
  }
  if (!feedback) {
    throw new Error('Los datos de retroalimentación son requeridos');
  }

  const doc = new jsPDF();
  let y = PDF_STYLES.MARGIN_TOP;

  // --- Encabezado ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_TITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Retroalimentación del Estudiante', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT + 4;

  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.TEXTO));
  doc.text(student.nombreCompleto || 'Estudiante', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT;

  if (student.numeroDeLista) {
    doc.setFontSize(PDF_STYLES.FONT_SIZE_BODY);
    doc.text(`No. de lista: ${student.numeroDeLista}`, PDF_STYLES.MARGIN_LEFT, y);
    y += PDF_STYLES.LINE_HEIGHT;
  }

  doc.setFontSize(PDF_STYLES.FONT_SIZE_SMALL);
  doc.setTextColor(100, 100, 100);
  doc.text(`Fecha: ${formatDate()}`, PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT * 2;

  // --- Línea separadora ---
  doc.setDrawColor(...hexToRgb(COLORS.PRIMARIO));
  doc.setLineWidth(0.5);
  doc.line(PDF_STYLES.MARGIN_LEFT, y, PDF_STYLES.MARGIN_LEFT + PDF_STYLES.CONTENT_WIDTH, y);
  y += PDF_STYLES.LINE_HEIGHT * 2;

  // --- Contenido de retroalimentación ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
  doc.setTextColor(...hexToRgb(COLORS.PRIMARIO));
  doc.text('Comentarios', PDF_STYLES.MARGIN_LEFT, y);
  y += PDF_STYLES.LINE_HEIGHT + 2;

  doc.setFontSize(PDF_STYLES.FONT_SIZE_BODY);
  doc.setTextColor(...hexToRgb(COLORS.TEXTO));

  // Dividir texto largo en líneas que quepan en el ancho
  const contenido = feedback.contenido || '';
  const lines = doc.splitTextToSize(contenido, PDF_STYLES.CONTENT_WIDTH);
  doc.text(lines, PDF_STYLES.MARGIN_LEFT, y);
  y += lines.length * PDF_STYLES.LINE_HEIGHT + PDF_STYLES.LINE_HEIGHT;

  // --- Fortalezas ---
  const fortalezas = feedback.fortalezas || [];
  if (fortalezas.length > 0) {
    y += PDF_STYLES.LINE_HEIGHT;
    doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
    doc.setTextColor(...hexToRgb(COLORS.EXITO));
    doc.text('Fortalezas', PDF_STYLES.MARGIN_LEFT, y);
    y += PDF_STYLES.LINE_HEIGHT + 2;

    doc.setFontSize(PDF_STYLES.FONT_SIZE_BODY);
    doc.setTextColor(...hexToRgb(COLORS.TEXTO));

    for (const fortaleza of fortalezas) {
      const texto = `• ${fortaleza.nombre}${fortaleza.promedio !== undefined ? ` (Promedio: ${fortaleza.promedio})` : ''}`;
      doc.text(texto, PDF_STYLES.MARGIN_LEFT + 4, y);
      y += PDF_STYLES.LINE_HEIGHT;
    }
  }

  // --- Áreas de mejora ---
  const mejoras = feedback.mejoras || [];
  if (mejoras.length > 0) {
    y += PDF_STYLES.LINE_HEIGHT;
    doc.setFontSize(PDF_STYLES.FONT_SIZE_SUBTITLE);
    doc.setTextColor(...hexToRgb(COLORS.ALERTA));
    doc.text('Áreas de Mejora', PDF_STYLES.MARGIN_LEFT, y);
    y += PDF_STYLES.LINE_HEIGHT + 2;

    doc.setFontSize(PDF_STYLES.FONT_SIZE_BODY);
    doc.setTextColor(...hexToRgb(COLORS.TEXTO));

    for (const mejora of mejoras) {
      const texto = `• ${mejora.nombre}${mejora.promedio !== undefined ? ` (Promedio: ${mejora.promedio})` : ''}`;
      doc.text(texto, PDF_STYLES.MARGIN_LEFT + 4, y);
      y += PDF_STYLES.LINE_HEIGHT;
    }
  }

  // --- Pie de página ---
  doc.setFontSize(PDF_STYLES.FONT_SIZE_SMALL);
  doc.setTextColor(150, 150, 150);
  doc.text(
    'Generado por Sistema de Trackeo de Calificaciones',
    PDF_STYLES.PAGE_WIDTH / 2,
    doc.internal.pageSize.height - 10,
    { align: 'center' }
  );

  return doc;
}

/**
 * Descarga un PDF generado como archivo.
 * Dispara la descarga en el navegador del usuario.
 *
 * @param {jsPDF} doc - Instancia de jsPDF con el documento generado
 * @param {string} filename - Nombre del archivo (sin extensión)
 */
export function downloadPDF(doc, filename) {
  if (!doc) {
    throw new Error('El documento PDF es requerido');
  }
  if (!filename || filename.trim().length === 0) {
    throw new Error('El nombre del archivo es requerido');
  }

  // Asegurar extensión .pdf
  const cleanFilename = filename.trim().endsWith('.pdf')
    ? filename.trim()
    : `${filename.trim()}.pdf`;

  doc.save(cleanFilename);
}
