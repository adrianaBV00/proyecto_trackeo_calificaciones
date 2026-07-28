import { render, screen, fireEvent } from '@testing-library/react';
import CollapsibleSection from './CollapsibleSection';

describe('CollapsibleSection', () => {
  const defaultProps = {
    title: 'Mi Sección',
    children: <p>Contenido de la sección</p>,
  };

  it('renders the title', () => {
    render(<CollapsibleSection {...defaultProps} />);
    expect(screen.getByText('Mi Sección')).toBeInTheDocument();
  });

  it('starts collapsed by default (defaultExpanded=false)', () => {
    render(<CollapsibleSection {...defaultProps} />);
    const button = screen.getByRole('button', { name: /Mi Sección/i });
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('starts expanded when defaultExpanded is true', () => {
    render(<CollapsibleSection {...defaultProps} defaultExpanded={true} />);
    const button = screen.getByRole('button', { name: /Mi Sección/i });
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('expands when clicking a collapsed section', () => {
    render(<CollapsibleSection {...defaultProps} />);
    const button = screen.getByRole('button', { name: /Mi Sección/i });

    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('collapses when clicking an expanded section', () => {
    render(<CollapsibleSection {...defaultProps} defaultExpanded={true} />);
    const button = screen.getByRole('button', { name: /Mi Sección/i });

    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('has correct accessibility attributes (role=region, aria-labelledby)', () => {
    render(<CollapsibleSection {...defaultProps} />);
    const region = screen.getByRole('region');
    const button = screen.getByRole('button', { name: /Mi Sección/i });

    expect(region).toHaveAttribute('aria-labelledby', button.id);
  });

  it('button has aria-controls pointing to the region', () => {
    render(<CollapsibleSection {...defaultProps} />);
    const button = screen.getByRole('button', { name: /Mi Sección/i });
    const region = screen.getByRole('region');

    expect(button).toHaveAttribute('aria-controls', region.id);
  });

  it('renders icon when provided', () => {
    render(
      <CollapsibleSection {...defaultProps} icon={<span data-testid="test-icon">★</span>} />
    );
    expect(screen.getByTestId('test-icon')).toBeInTheDocument();
  });

  it('renders children content', () => {
    render(<CollapsibleSection {...defaultProps} />);
    expect(screen.getByText('Contenido de la sección')).toBeInTheDocument();
  });

  it('allows multiple sections to be expanded independently', () => {
    render(
      <>
        <CollapsibleSection title="Sección 1">
          <p>Contenido 1</p>
        </CollapsibleSection>
        <CollapsibleSection title="Sección 2">
          <p>Contenido 2</p>
        </CollapsibleSection>
      </>
    );

    const button1 = screen.getByRole('button', { name: /Sección 1/i });
    const button2 = screen.getByRole('button', { name: /Sección 2/i });

    // Expand both
    fireEvent.click(button1);
    fireEvent.click(button2);

    // Both should remain expanded
    expect(button1).toHaveAttribute('aria-expanded', 'true');
    expect(button2).toHaveAttribute('aria-expanded', 'true');
  });
});
