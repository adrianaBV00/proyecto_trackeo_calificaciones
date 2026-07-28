import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Confetti } from '@phosphor-icons/react';
import { PeriodoStep, GruposStep, AlumnosStep, TemasStep, ConfirmStep } from '../components/wizard';
import { crearCicloEscolar } from '../services/cicloEscolarService';
import styles from './WizardCicloScreen.module.css';

const STEPS = [
  { id: 'periodos', label: 'Trimestres' },
  { id: 'grupos', label: 'Grupos' },
  { id: 'alumnos', label: 'Alumnos' },
  { id: 'temas', label: 'Temas' },
  { id: 'confirmar', label: 'Confirmar' },
];

/**
 * Pantalla wizard para iniciar un nuevo ciclo escolar.
 * Guía al docente por 5 pasos: periodos, grupos, alumnos, temas y confirmación.
 */
export default function WizardCicloScreen() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [completado, setCompletado] = useState(false);

  // Datos del wizard
  const [periodos, setPeriodos] = useState(null);
  const [grupos, setGrupos] = useState([]);
  const [alumnos, setAlumnos] = useState({});
  const [temas, setTemas] = useState({});

  function handleNext() {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  }

  function handlePrev() {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  }

  async function handleCrearCiclo() {
    setLoading(true);
    try {
      await crearCicloEscolar({ periodos, grupos, alumnos, temas });
      setCompletado(true);
    } catch (error) {
      console.error('Error al crear ciclo escolar:', error);
      alert('Hubo un error al crear el ciclo escolar. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  if (completado) {
    return (
      <div className={styles.screen}>
        <div className={styles.successContainer}>
          <Confetti size={64} weight="regular" className={styles.successIcon} />
          <h1 className={styles.successTitle}>¡Ciclo escolar creado!</h1>
          <p className={styles.successDescription}>
            Todos los grupos, alumnos y temas se configuraron correctamente.
            Los datos del ciclo anterior se conservan intactos.
          </p>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => navigate('/')}
          >
            Ir al inicio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <h1 className={styles.title}>Nuevo ciclo escolar</h1>
      </header>

      {/* Stepper */}
      <div className={styles.stepper}>
        {STEPS.map((step, index) => (
          <div
            key={step.id}
            className={`${styles.stepIndicator} ${index === currentStep ? styles.stepActive : ''} ${index < currentStep ? styles.stepCompleted : ''}`}
          >
            <div className={styles.stepNumber}>{index + 1}</div>
            <span className={styles.stepLabel}>{step.label}</span>
          </div>
        ))}
      </div>

      {/* Content */}
      <div className={styles.content}>
        {currentStep === 0 && (
          <PeriodoStep data={periodos} onUpdate={setPeriodos} />
        )}
        {currentStep === 1 && (
          <GruposStep data={grupos} onUpdate={setGrupos} />
        )}
        {currentStep === 2 && (
          <AlumnosStep data={alumnos} onUpdate={setAlumnos} grupos={grupos} />
        )}
        {currentStep === 3 && (
          <TemasStep data={temas} onUpdate={setTemas} grupos={grupos} />
        )}
        {currentStep === 4 && (
          <ConfirmStep periodos={periodos} grupos={grupos} alumnos={alumnos} temas={temas} />
        )}
      </div>

      {/* Navigation */}
      <div className={styles.navigation}>
        <button
          type="button"
          className={styles.btnSecondary}
          onClick={handlePrev}
          disabled={currentStep === 0}
        >
          <ArrowLeft size={18} weight="regular" />
          Anterior
        </button>

        {currentStep < STEPS.length - 1 ? (
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={handleNext}
          >
            Siguiente
            <ArrowRight size={18} weight="regular" />
          </button>
        ) : (
          <button
            type="button"
            className={styles.btnSuccess}
            onClick={handleCrearCiclo}
            disabled={loading}
          >
            {loading ? 'Creando...' : 'Crear ciclo escolar'}
          </button>
        )}
      </div>
    </div>
  );
}
