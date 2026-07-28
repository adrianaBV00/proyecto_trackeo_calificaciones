import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Student, WhatsappLogo, FilePdf, CheckCircle, Warning, XCircle, Copy, Check } from '@phosphor-icons/react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { useBoletaData } from '../../hooks/useBoletaData.js';
import { generarMensajeWhatsApp } from '../../services/reportePadreService.js';
import { LoadingSpinner } from '../common';
import styles from './BoletaRapida.module.css';

const NIVEL_CONFIG = {
  destacado: { icon: CheckCircle, color: 'var(--color-exito)', label: 'Destacado' },
  en_desarrollo: { icon: Warning, color: 'var(--color-alerta)', label: 'En desarrollo' },
  requiere_apoyo: { icon: XCircle, color: 'var(--color-peligro)', label: 'Requiere apoyo' },
};

const NIVEL_LABELS = {
  destacado: 'Destacado',
  en_desarrollo: 'En desarrollo',
  requiere_apoyo: 'Requiere apoyo',
};

const NIVEL_COLORS_RGB = {
  destacado: [22, 163, 74],
  en_desarrollo: [233, 154, 30],
  requiere_apoyo: [220, 38, 38],
};

/**
 * Genera y descarga un PDF con la boleta rápida del alumno.
 * @param {Object} data - Datos de la boleta desde useBoletaData
 */
function descargarPDF(data) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  let y = 20;

  // Título
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Boleta Rápida', 20, y);
  y += 10;

  // Alumno info
  doc.setFontSize(14);
  doc.setFont('helvetica', 'normal');
  doc.text(`${data.student.nombre}`, 20, y);
  y += 7;
  doc.setFontSize(11);
  doc.text(`${data.group.nombre} — ${data.group.grado}`, 20, y);
  y += 7;

  const fechaStr = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
  doc.text(`Fecha: ${fechaStr}`, 20, y);
  y += 10;

  // Resumen
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Resumen', 20, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Promedio general: ${data.promedioGeneral ?? 'Sin datos'}`, 20, y);
  y += 6;
  doc.text(`Asistencia: ${data.asistencia}%`, 20, y);
  y += 10;

  // Tabla de asignaturas
  const tableData = data.temas.map(tema => [
    tema.nombre,
    tema.promedio !== null ? String(tema.promedio) : '—',
    tema.nivel ? NIVEL_LABELS[tema.nivel] : 'Sin evaluaciones',
  ]);

  doc.autoTable({
    startY: y,
    head: [['Asignatura', 'Promedio', 'Nivel']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [27, 58, 92], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 80 },
      1: { cellWidth: 30, halign: 'center' },
      2: { cellWidth: 50 },
    },
    didParseCell(hookData) {
      if (hookData.section === 'body' && hookData.column.index === 2) {
        const tema = data.temas[hookData.row.index];
        if (tema?.nivel && NIVEL_COLORS_RGB[tema.nivel]) {
          hookData.cell.styles.textColor = NIVEL_COLORS_RGB[tema.nivel];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  // Pie
  const finalY = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(9);
  doc.setTextColor(150);
  doc.text('Generado desde Trackeo de Calificaciones', 20, finalY);

  const filename = `boleta_${data.student.nombre.replace(/\s+/g, '_')}.pdf`;
  doc.save(filename);
}

/**
 * Componente de boleta rápida que muestra los promedios del alumno.
 * Diseñado para mostrar en juntas con padres desde el celular.
 * Funciona offline usando datos locales de Dexie.
 */
export default function BoletaRapida({ studentId, groupId, onClose }) {
  const { data, loading, error, loadBoleta } = useBoletaData();
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    loadBoleta(studentId, groupId);
  }, [studentId, groupId, loadBoleta]);

  function handleCopiar() {
    if (!data) return;
    const msg = generarMensajeWhatsApp(data);
    navigator.clipboard.writeText(msg).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  }

  function handleAbrirWhatsApp() {
    if (!data) return;
    const msg = generarMensajeWhatsApp(data);
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  }

  function handleDescargarPDF() {
    if (!data) return;
    descargarPDF(data);
  }

  if (loading) {
    return (
      <div className={styles.container}>
        <LoadingSpinner label="Cargando boleta..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <p className={styles.error}>{error}</p>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className={styles.container} aria-label="Boleta rápida del alumno">
      {/* Header del alumno */}
      <div className={styles.studentHeader}>
        <div className={styles.avatar}>
          <Student size={28} weight="regular" color="#fff" />
        </div>
        <div className={styles.studentInfo}>
          <h2 className={styles.studentName}>{data.student.nombre}</h2>
          <span className={styles.groupInfo}>{data.group.nombre} — {data.group.grado}</span>
        </div>
        {onClose && (
          <button className={styles.closeBtn} onClick={onClose} type="button" aria-label="Cerrar boleta">
            ×
          </button>
        )}
      </div>

      {/* Resumen */}
      <div className={styles.summary}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{data.promedioGeneral ?? '—'}</span>
          <span className={styles.summaryLabel}>Promedio</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{data.asistencia}%</span>
          <span className={styles.summaryLabel}>Asistencia</span>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryValue}>{data.temas.length}</span>
          <span className={styles.summaryLabel}>Materias</span>
        </div>
      </div>

      {/* Lista de asignaturas/temas con promedios */}
      <ul className={styles.temasList} aria-label="Asignaturas con promedios">
        {data.temas.map((tema) => {
          const config = tema.nivel ? NIVEL_CONFIG[tema.nivel] : null;
          const NivelIcon = config?.icon || CheckCircle;

          return (
            <li key={tema.id} className={styles.temaRow}>
              <span className={styles.temaNombre}>{tema.nombre}</span>
              <div className={styles.temaRight}>
                <span className={styles.temaPromedio} style={{ color: config?.color || 'var(--color-texto)' }}>
                  {tema.promedio !== null ? tema.promedio : '—'}
                </span>
                {config && (
                  <NivelIcon size={18} weight="bold" color={config.color} aria-label={config.label} />
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Acciones */}
      <div className={styles.actions}>
        <button className={styles.copyBtn} onClick={handleCopiar} type="button" aria-label="Copiar mensaje">
          {copiado ? <Check size={20} weight="bold" /> : <Copy size={20} weight="bold" />}
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
        <button className={styles.whatsappBtn} onClick={handleAbrirWhatsApp} type="button">
          <WhatsappLogo size={20} weight="bold" />
          WhatsApp
        </button>
        <button className={styles.pdfBtn} onClick={handleDescargarPDF} type="button">
          <FilePdf size={20} weight="bold" />
          PDF
        </button>
      </div>
    </div>
  );
}

BoletaRapida.propTypes = {
  studentId: PropTypes.string.isRequired,
  groupId: PropTypes.string.isRequired,
  onClose: PropTypes.func,
};
