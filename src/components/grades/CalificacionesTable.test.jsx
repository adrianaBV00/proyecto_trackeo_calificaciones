import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CalificacionesTable from './CalificacionesTable';

const mockStudents = [
  { id: 'student-1', nombreCompleto: 'Ana García López', numeroDeLista: 1 },
  { id: 'student-2', nombreCompleto: 'Carlos Rodríguez Méndez', numeroDeLista: 2 },
  { id: 'student-3', nombreCompleto: 'María Hernández Ruiz', numeroDeLista: 3 },
];

const mockEvaluations = [
  { id: 'eval-1', nombre: 'Examen Parcial 1', temaId: 'tema-1', temaNombre: 'Fracciones', fecha: '2024-03-01' },
  { id: 'eval-2', nombre: 'Tarea 3', temaId: 'tema-2', temaNombre: 'Álgebra', fecha: '2024-03-05' },
];

const mockGradesMap = {
  'student-1_eval-1': { id: 'g1', valor: 9.0, fechaRegistro: '2024-03-01' },
  'student-1_eval-2': { id: 'g2', valor: 7.5, fechaRegistro: '2024-03-05' },
  'student-2_eval-1': { id: 'g3', valor: 5.0, fechaRegistro: '2024-03-01' },
};

const defaultProps = {
  students: mockStudents,
  evaluations: mockEvaluations,
  gradesMap: mockGradesMap,
  umbrales: { verde: 8, amarillo: 6 },
  onSaveGrade: vi.fn().mockResolvedValue(undefined),
  savingCellKey: null,
};

describe('CalificacionesTable', () => {
  describe('Estructura de tabla', () => {
    it('renderiza una tabla con aria-label', () => {
      render(<CalificacionesTable {...defaultProps} />);
      const wrapper = screen.getByLabelText('Tabla de calificaciones');
      expect(wrapper).toBeInTheDocument();
    });

    it('renderiza header "Estudiante" como primera columna', () => {
      render(<CalificacionesTable {...defaultProps} />);
      expect(screen.getByText('Estudiante')).toBeInTheDocument();
    });

    it('renderiza headers de evaluaciones con nombre de evaluación', () => {
      render(<CalificacionesTable {...defaultProps} />);
      expect(screen.getByText('Examen Parcial 1')).toBeInTheDocument();
      expect(screen.getByText('Tarea 3')).toBeInTheDocument();
    });

    it('renderiza headers de evaluaciones con nombre del tema', () => {
      render(<CalificacionesTable {...defaultProps} />);
      expect(screen.getByText('Fracciones')).toBeInTheDocument();
      expect(screen.getByText('Álgebra')).toBeInTheDocument();
    });

    it('renderiza nombres de estudiantes en filas', () => {
      render(<CalificacionesTable {...defaultProps} />);
      expect(screen.getByText('Ana García López')).toBeInTheDocument();
      expect(screen.getByText('Carlos Rodríguez Méndez')).toBeInTheDocument();
      expect(screen.getByText('María Hernández Ruiz')).toBeInTheDocument();
    });

    it('renderiza el número correcto de filas (una por estudiante)', () => {
      render(<CalificacionesTable {...defaultProps} />);
      const table = screen.getByRole('table');
      const rows = table.querySelectorAll('tbody tr');
      expect(rows).toHaveLength(3);
    });

    it('renderiza celdas de calificación (CalificacionesCell) para cada combinación', () => {
      render(<CalificacionesTable {...defaultProps} />);
      // 3 students x 2 evaluations = 6 grid cells
      const gridcells = screen.getAllByRole('gridcell');
      expect(gridcells).toHaveLength(6);
    });
  });

  describe('Columna sticky', () => {
    it('aplica clase sticky a la columna de nombres', () => {
      render(<CalificacionesTable {...defaultProps} />);
      const nameCell = screen.getByText('Ana García López').closest('td');
      expect(nameCell.className).toContain('stickyColumn');
    });

    it('aplica clase sticky al header de Estudiante', () => {
      render(<CalificacionesTable {...defaultProps} />);
      const headerCell = screen.getByText('Estudiante').closest('th');
      expect(headerCell.className).toContain('stickyColumn');
    });
  });

  describe('Estados vacíos', () => {
    it('muestra mensaje cuando no hay estudiantes', () => {
      render(<CalificacionesTable {...defaultProps} students={[]} />);
      expect(screen.getByText('No hay estudiantes activos en este grupo')).toBeInTheDocument();
    });

    it('muestra mensaje cuando no hay evaluaciones', () => {
      render(<CalificacionesTable {...defaultProps} evaluations={[]} />);
      expect(screen.getByText('No hay evaluaciones para los filtros seleccionados')).toBeInTheDocument();
    });

    it('no renderiza tabla cuando no hay estudiantes', () => {
      render(<CalificacionesTable {...defaultProps} students={[]} />);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('no renderiza tabla cuando no hay evaluaciones', () => {
      render(<CalificacionesTable {...defaultProps} evaluations={[]} />);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('estado vacío tiene role="status" para accesibilidad', () => {
      render(<CalificacionesTable {...defaultProps} students={[]} />);
      expect(screen.getByRole('status')).toBeInTheDocument();
    });
  });

  describe('Integración con CalificacionesCell', () => {
    it('pasa el valor correcto del gradesMap a cada celda', () => {
      render(<CalificacionesTable {...defaultProps} />);
      // Student 1, Eval 1 has value 9.0
      expect(screen.getByText('9')).toBeInTheDocument();
      // Student 1, Eval 2 has value 7.5
      expect(screen.getByText('7.5')).toBeInTheDocument();
      // Student 2, Eval 1 has value 5.0
      expect(screen.getByText('5')).toBeInTheDocument();
    });

    it('pasa savingCellKey correctamente a la celda activa', () => {
      render(<CalificacionesTable {...defaultProps} savingCellKey="student-1_eval-1" />);
      // The saving cell should show a spinner
      expect(screen.getByLabelText('Guardando')).toBeInTheDocument();
    });
  });

  describe('Header sin temaNombre', () => {
    it('no muestra span de tema cuando temaNombre es undefined', () => {
      const evalsWithoutTopic = [
        { id: 'eval-1', nombre: 'Examen Final', temaId: 'tema-1', fecha: '2024-03-01' },
      ];
      render(<CalificacionesTable {...defaultProps} evaluations={evalsWithoutTopic} />);
      expect(screen.getByText('Examen Final')).toBeInTheDocument();
      // No topic text should be rendered
      expect(screen.queryByText('Fracciones')).not.toBeInTheDocument();
    });
  });
});
