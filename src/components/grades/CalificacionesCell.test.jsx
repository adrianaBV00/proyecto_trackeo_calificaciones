import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import CalificacionesCell from './CalificacionesCell';

const defaultProps = {
  studentId: 'student-1',
  evaluationId: 'eval-1',
  temaId: 'tema-1',
  value: 8.5,
  umbrales: { verde: 8, amarillo: 6 },
  onSave: vi.fn().mockResolvedValue(undefined),
  isSaving: false,
};

describe('CalificacionesCell', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('Modo lectura', () => {
    it('muestra el valor numérico en la celda', () => {
      render(<CalificacionesCell {...defaultProps} />);
      expect(screen.getByText('8.5')).toBeInTheDocument();
    });

    it('muestra celda vacía con "+" cuando value es null', () => {
      render(<CalificacionesCell {...defaultProps} value={null} />);
      const cell = screen.getByRole('gridcell');
      expect(cell).toHaveTextContent('+');
    });

    it('aplica fondo verde cuando value >= umbral verde', () => {
      const { container } = render(<CalificacionesCell {...defaultProps} value={9} />);
      const celda = container.firstChild;
      expect(celda.className).toContain('celdaVerde');
    });

    it('aplica fondo amarillo cuando value >= umbral amarillo y < verde', () => {
      const { container } = render(<CalificacionesCell {...defaultProps} value={7} />);
      const celda = container.firstChild;
      expect(celda.className).toContain('celdaAmarillo');
    });

    it('aplica fondo rojo cuando value < umbral amarillo', () => {
      const { container } = render(<CalificacionesCell {...defaultProps} value={4} />);
      const celda = container.firstChild;
      expect(celda.className).toContain('celdaRojo');
    });

    it('aplica fondo vacío cuando value es null', () => {
      const { container } = render(<CalificacionesCell {...defaultProps} value={null} />);
      const celda = container.firstChild;
      expect(celda.className).toContain('celdaEmpty');
    });
  });

  describe('Modo edición', () => {
    it('activa modo edición con doble clic', () => {
      render(<CalificacionesCell {...defaultProps} />);
      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      expect(screen.getByRole('spinbutton')).toBeInTheDocument();
    });

    it('muestra input con el valor actual al entrar en edición', () => {
      render(<CalificacionesCell {...defaultProps} />);
      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      expect(input).toHaveValue(8.5);
    });

    it('input tiene aria-label con studentId', () => {
      render(<CalificacionesCell {...defaultProps} />);
      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      expect(screen.getByLabelText('Calificación de student-1')).toBeInTheDocument();
    });

    it('no activa edición si isSaving es true', () => {
      render(<CalificacionesCell {...defaultProps} isSaving={true} />);
      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    });
  });

  describe('Guardar', () => {
    it('guarda con Enter cuando valor es válido', () => {
      const onSave = vi.fn().mockResolvedValue(undefined);
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '7.5' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onSave).toHaveBeenCalledWith('student-1', 'eval-1', 'tema-1', 7.5);
    });

    it('guarda con blur cuando valor es válido', () => {
      const onSave = vi.fn().mockResolvedValue(undefined);
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '6.0' } });
      fireEvent.blur(input);

      expect(onSave).toHaveBeenCalledWith('student-1', 'eval-1', 'tema-1', 6.0);
    });

    it('no guarda si el campo queda vacío (no change)', () => {
      const onSave = vi.fn();
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onSave).not.toHaveBeenCalled();
    });

    it('cancela edición con Escape sin guardar', () => {
      const onSave = vi.fn();
      render(<CalificacionesCell {...defaultProps} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '3.0' } });
      fireEvent.keyDown(input, { key: 'Escape' });

      expect(onSave).not.toHaveBeenCalled();
      expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    });
  });

  describe('Validación y error', () => {
    it('muestra indicador de error para valor fuera de rango (> 10)', () => {
      const onSave = vi.fn();
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '11' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onSave).not.toHaveBeenCalled();
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('muestra indicador de error para valor negativo', () => {
      const onSave = vi.fn();
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '-1' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onSave).not.toHaveBeenCalled();
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('limpia el error después de 2 segundos', () => {
      const onSave = vi.fn();
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '15' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(input).toHaveAttribute('aria-invalid', 'true');

      act(() => {
        vi.advanceTimersByTime(2000);
      });

      expect(input).toHaveAttribute('aria-invalid', 'false');
    });

    it('limpia el error al escribir de nuevo', () => {
      const onSave = vi.fn();
      render(<CalificacionesCell {...defaultProps} value={null} onSave={onSave} />);

      const cell = screen.getByRole('gridcell');
      fireEvent.doubleClick(cell);
      const input = screen.getByRole('spinbutton');
      fireEvent.change(input, { target: { value: '12' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(input).toHaveAttribute('aria-invalid', 'true');

      fireEvent.change(input, { target: { value: '8' } });
      expect(input).toHaveAttribute('aria-invalid', 'false');
    });
  });

  describe('Estado de guardado', () => {
    it('muestra indicador de guardado cuando isSaving es true', () => {
      render(<CalificacionesCell {...defaultProps} isSaving={true} />);
      expect(screen.getByLabelText('Guardando')).toBeInTheDocument();
    });

    it('aplica clase saving cuando isSaving es true', () => {
      const { container } = render(<CalificacionesCell {...defaultProps} isSaving={true} />);
      const celda = container.firstChild;
      expect(celda.className).toContain('saving');
    });
  });
});
