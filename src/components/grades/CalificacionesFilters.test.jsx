import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CalificacionesFilters from './CalificacionesFilters';

const defaultProps = {
  filters: { grupoId: '', periodoId: '', asignaturaId: '', areaId: '', temaId: '' },
  onFilterChange: vi.fn(),
  gruposOptions: [
    { id: '1', nombre: '1A' },
    { id: '2', nombre: '2B' }
  ],
  periodosOptions: [
    { id: '100', nombre: 'Trimestre 1' },
    { id: '101', nombre: 'Trimestre 2' }
  ],
  asignaturasOptions: [
    { id: '10', nombre: 'Matemáticas' },
    { id: '11', nombre: 'Español' }
  ],
  areasOptions: [
    { id: '20', nombre: 'Examen' },
    { id: '21', nombre: 'Tarea' }
  ],
  temasOptions: [
    { id: '30', nombre: 'Fracciones' },
    { id: '31', nombre: 'Geometría' }
  ]
};

describe('CalificacionesFilters', () => {
  it('renderiza los 5 selectores con labels correctos', () => {
    render(<CalificacionesFilters {...defaultProps} />);

    expect(screen.getByLabelText('Grupo')).toBeInTheDocument();
    expect(screen.getByLabelText('Periodo')).toBeInTheDocument();
    expect(screen.getByLabelText('Asignatura')).toBeInTheDocument();
    expect(screen.getByLabelText('Área de evaluación')).toBeInTheDocument();
    expect(screen.getByLabelText('Tema')).toBeInTheDocument();
  });

  it('muestra placeholder "Todos/as" o "Todos" en cada selector cuando no hay selección', () => {
    render(<CalificacionesFilters {...defaultProps} />);

    const selects = screen.getAllByRole('combobox');
    selects.forEach((select) => {
      const defaultOption = select.querySelector('option[value=""]');
      expect(defaultOption.textContent).toMatch(/^Todos/);
    });
  });

  it('renderiza las opciones de grupo correctamente', () => {
    render(<CalificacionesFilters {...defaultProps} />);

    const grupoSelect = screen.getByLabelText('Grupo');
    expect(grupoSelect).toContainHTML('1A');
    expect(grupoSelect).toContainHTML('2B');
  });

  it('el filtro Tema está deshabilitado cuando no hay asignatura seleccionada', () => {
    render(<CalificacionesFilters {...defaultProps} />);

    const temaSelect = screen.getByLabelText('Tema');
    expect(temaSelect).toBeDisabled();
  });

  it('el filtro Tema se habilita cuando hay asignatura seleccionada', () => {
    const props = {
      ...defaultProps,
      filters: { grupoId: '1', periodoId: '', asignaturaId: '10', areaId: '', temaId: '' }
    };
    render(<CalificacionesFilters {...props} />);

    const temaSelect = screen.getByLabelText('Tema');
    expect(temaSelect).not.toBeDisabled();
  });

  it('emite onFilterChange con (filterName, value) al cambiar un selector', () => {
    const onFilterChange = vi.fn();
    render(<CalificacionesFilters {...defaultProps} onFilterChange={onFilterChange} />);

    const grupoSelect = screen.getByLabelText('Grupo');
    fireEvent.change(grupoSelect, { target: { value: '2' } });

    expect(onFilterChange).toHaveBeenCalledWith('grupoId', '2');
  });

  it('emite valor vacío al seleccionar la opción por defecto (limpiar filtro)', () => {
    const onFilterChange = vi.fn();
    const props = {
      ...defaultProps,
      filters: { grupoId: '1', periodoId: '', asignaturaId: '10', areaId: '', temaId: '' },
      onFilterChange
    };
    render(<CalificacionesFilters {...props} />);

    const asignaturaSelect = screen.getByLabelText('Asignatura');
    fireEvent.change(asignaturaSelect, { target: { value: '' } });

    expect(onFilterChange).toHaveBeenCalledWith('asignaturaId', '');
  });

  it('refleja el valor actual del filtro en el selector', () => {
    const props = {
      ...defaultProps,
      filters: { grupoId: '1', periodoId: '100', asignaturaId: '10', areaId: '20', temaId: '' }
    };
    render(<CalificacionesFilters {...props} />);

    expect(screen.getByLabelText('Grupo')).toHaveValue('1');
    expect(screen.getByLabelText('Periodo')).toHaveValue('100');
    expect(screen.getByLabelText('Asignatura')).toHaveValue('10');
    expect(screen.getByLabelText('Área de evaluación')).toHaveValue('20');
  });
});
