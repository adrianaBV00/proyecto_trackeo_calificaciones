/**
 * Constantes compartidas para tipos de eventos del calendario.
 * Usadas por CalendarScreen, CalendarDayDetail y otros componentes.
 */
import {
  CalendarBlank,
  Exam,
  ClipboardText,
  ProjectorScreen,
  CheckCircle,
  PencilLine,
  Package,
  Prohibit,
  GraduationCap,
  Flag,
} from '@phosphor-icons/react';

export const TYPE_LABELS = {
  evaluacion: 'Evaluación',
  entrega: 'Entrega',
  examen: 'Examen',
  proyecto: 'Proyecto',
  participacion: 'Participación',
  tarea: 'Tarea',
  no_clases: 'No hay clases',
  inicio_clases: 'Inicio de clases',
  fin_clases: 'Fin de clases',
};

export const TYPE_ICONS = {
  evaluacion: ClipboardText,
  entrega: Package,
  examen: Exam,
  proyecto: ProjectorScreen,
  participacion: CheckCircle,
  tarea: PencilLine,
  no_clases: Prohibit,
  inicio_clases: GraduationCap,
  fin_clases: Flag,
};

/**
 * Opciones de filtro rápido para el calendario.
 */
export const FILTER_OPTIONS = [
  { value: 'todos', label: 'Todos' },
  { value: 'evaluacion', label: 'Evaluaciones' },
  { value: 'examen', label: 'Exámenes' },
  { value: 'entrega', label: 'Entregas' },
  { value: 'tarea', label: 'Tareas' },
  { value: 'no_clases', label: 'Asuetos' },
];

/**
 * Obtiene la clase CSS de color de fondo del icono según el tipo.
 */
export function getTypeColorCategory(tipo) {
  if (tipo === 'examen' || tipo === 'evaluacion') return 'primario';
  if (tipo === 'entrega') return 'alerta';
  if (tipo === 'proyecto') return 'exito';
  if (tipo === 'no_clases') return 'peligro';
  return 'acento';
}
