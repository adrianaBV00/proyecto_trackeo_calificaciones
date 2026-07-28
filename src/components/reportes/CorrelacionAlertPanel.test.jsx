import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import CorrelacionAlertPanel from './CorrelacionAlertPanel';

describe('CorrelacionAlertPanel', () => {
  it('muestra mensaje de sin datos cuando sinDatos es true', () => {
    render(
      <CorrelacionAlertPanel
        mensaje="Sin datos de asistencia para calcular correlación"
        diferencia={null}
        hayAlerta={false}
        sinDatos={true}
      />
    );

    expect(screen.getByText('Sin datos de asistencia')).toBeInTheDocument();
    expect(screen.getByText('Sin datos de asistencia para calcular correlación')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('muestra alerta cuando hayAlerta es true', () => {
    render(
      <CorrelacionAlertPanel
        mensaje="Los alumnos con asistencia <80% tienen promedio 1.8 puntos menor que el resto"
        diferencia={1.8}
        hayAlerta={true}
        sinDatos={false}
      />
    );

    expect(screen.getByText('Alerta de correlación')).toBeInTheDocument();
    expect(screen.getByText(/Los alumnos con asistencia/)).toBeInTheDocument();
    expect(screen.getByText('(1.8 pts)')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('muestra éxito cuando no hay alerta ni falta de datos', () => {
    render(
      <CorrelacionAlertPanel
        mensaje="Todos los alumnos mantienen asistencia adecuada (≥80%)"
        diferencia={null}
        hayAlerta={false}
        sinDatos={false}
      />
    );

    expect(screen.getByText('Correlación positiva')).toBeInTheDocument();
    expect(screen.getByText('Todos los alumnos mantienen asistencia adecuada (≥80%)')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('no muestra diferencia en puntos cuando diferencia es null', () => {
    render(
      <CorrelacionAlertPanel
        mensaje="Hay estudiantes en riesgo"
        diferencia={null}
        hayAlerta={true}
        sinDatos={false}
      />
    );

    expect(screen.queryByText(/pts/)).not.toBeInTheDocument();
  });

  it('prioriza sinDatos sobre hayAlerta', () => {
    render(
      <CorrelacionAlertPanel
        mensaje="Sin datos de asistencia para calcular correlación"
        diferencia={null}
        hayAlerta={true}
        sinDatos={true}
      />
    );

    // sinDatos takes priority
    expect(screen.getByText('Sin datos de asistencia')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('tiene aria-live="polite" para accesibilidad', () => {
    const { container } = render(
      <CorrelacionAlertPanel
        mensaje="Todo bien"
        diferencia={null}
        hayAlerta={false}
        sinDatos={false}
      />
    );

    const panel = container.firstChild;
    expect(panel).toHaveAttribute('aria-live', 'polite');
  });
});
