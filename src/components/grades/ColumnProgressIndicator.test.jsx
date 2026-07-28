import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import ColumnProgressIndicator from './ColumnProgressIndicator';

describe('ColumnProgressIndicator', () => {
  it('muestra el formato N/M correctamente', () => {
    render(<ColumnProgressIndicator captured={5} total={10} />);
    expect(screen.getByText('5/10')).toBeInTheDocument();
  });

  it('aplica clase "complete" cuando captured === total y total > 0', () => {
    const { container } = render(<ColumnProgressIndicator captured={10} total={10} />);
    const indicator = container.querySelector('span');
    expect(indicator.className).toContain('complete');
  });

  it('no aplica clase "complete" cuando captured < total', () => {
    const { container } = render(<ColumnProgressIndicator captured={3} total={10} />);
    const indicator = container.querySelector('span');
    expect(indicator.className).not.toContain('complete');
  });

  it('no aplica clase "complete" cuando total es 0', () => {
    const { container } = render(<ColumnProgressIndicator captured={0} total={0} />);
    const indicator = container.querySelector('span');
    expect(indicator.className).not.toContain('complete');
  });

  it('incluye aria-label descriptivo', () => {
    render(<ColumnProgressIndicator captured={7} total={12} />);
    expect(screen.getByLabelText('7 de 12 calificaciones capturadas')).toBeInTheDocument();
  });

  it('incluye "columna completa" en aria-label cuando está completa', () => {
    render(<ColumnProgressIndicator captured={8} total={8} />);
    expect(screen.getByLabelText('8 de 8 calificaciones capturadas, columna completa')).toBeInTheDocument();
  });
});
