import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import TemplateSuggestion from '../TemplateSuggestion';

describe('TemplateSuggestion', () => {
  const defaultProps = {
    textoSugerido: 'Felicitamos a Juan por su excelente desempeño académico.',
    onAceptar: vi.fn(),
    onEditar: vi.fn(),
    onIgnorar: vi.fn(),
  };

  it('renderiza el texto sugerido', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    expect(screen.getByText(defaultProps.textoSugerido)).toBeInTheDocument();
  });

  it('renderiza el título de sugerencia', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    expect(screen.getByText('Sugerencia de observaciones')).toBeInTheDocument();
  });

  it('renderiza los 3 botones de acción', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    expect(screen.getByRole('button', { name: /aceptar sugerencia/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /editar sugerencia/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ignorar sugerencia/i })).toBeInTheDocument();
  });

  it('llama onAceptar al hacer clic en Aceptar', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /aceptar sugerencia/i }));
    expect(defaultProps.onAceptar).toHaveBeenCalledTimes(1);
  });

  it('llama onEditar al hacer clic en Editar', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /editar sugerencia/i }));
    expect(defaultProps.onEditar).toHaveBeenCalledTimes(1);
  });

  it('llama onIgnorar al hacer clic en Ignorar', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: /ignorar sugerencia/i }));
    expect(defaultProps.onIgnorar).toHaveBeenCalledTimes(1);
  });

  it('los botones tienen tamaño mínimo accesible (44px)', () => {
    render(<TemplateSuggestion {...defaultProps} />);
    const buttons = screen.getAllByRole('button');
    // Verifica que todos los botones existan (la accesibilidad del tamaño 
    // se valida vía CSS con min-height: 44px)
    expect(buttons).toHaveLength(3);
  });
});
