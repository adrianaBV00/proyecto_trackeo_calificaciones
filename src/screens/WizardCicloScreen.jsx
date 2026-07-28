import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Confetti } from '@phosphor-icons/react';
import { PeriodoStep, GruposStep, AlumnosStep, ConfirmStep } from '../components/wizard';
import { crearCicloEscolar } from '../services/cicloEscolarService';
import styles from './WizardCicloScreen.module.css';

const STEPS = [
  { id: 'periodos', label: 'Ciclo Escolar' },
  { id: 'grupos', label: 'Grupos' },
  { id: 'alumnos', label: 'Alumnos' },
  { id: 'confirmar', label: 'Confirmar' },
];

/**
 * Pantalla wizard para iniciar un nuevo ciclo escolar.
 * El paso actual se refleja en la URL (?paso=periodos, ?paso=grupos, etc.)
 * para que el maestro pueda usar el botón atrás del navegador.
 */
export default function WizardCicloScreen() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [completado, setCompletado] = useState(false);

  // Leer paso actual de la URL
  const pasoUrl = searchParams.get('paso') || STEPS[0].id;
  const currentStep = Math.max(0, STEPS.findIndex(s => s.id === pasoUrl));

  // Datos del wizard
  const [periodos, setPeriodos] = useState(null);
  const [grupos, setGrupos] = useState([]);
  const [alumnos, setAlumnos] = useState({});
  const [temas, setTemas] = useState({});

  function handleNext() {
    if (currentStep < STEPS.length - 1) {
      setSearchParams({ paso: STEPS[currentStep + 1].id }, { replace: false });
    }
  }

  function handlePrev() {
    if (currentStep > 0) {
      setSearchParams({ paso: STEPS[currentStep - 1].id }, { replace: false });
    }
  }

  async function handleCrearCiclo() {
    setLoading(true);
    try {
      // Extraer el array de periodos del objeto de estado
      const periodosArray = Array.isArray(periodos) ? periodos : (periodos?.periodos || []);
      const cicloInicio = periodos?.cicloInicio || periodosArray[0]?.fechaInicio || '';
      const cicloFin = periodos?.cicloFin || periodosArray[periodosArray.length - 1]?.fechaFin || '';

      // Mapear división plural → singular (lo que espera el servicio)
      const divisionMap = { bimestres: 'bimestre', trimestres: 'trimestre', semestres: 'semestre', custom: 'trimestre' };
      const tipoDivision = divisionMap[periodos?.division] || 'trimestre';

      // Crear el ciclo escolar global con periodos
      if (cicloInicio && cicloFin) {
        const { crearCicloEscolarGlobal } = await import('../services/cicloEscolarService');
        await crearCicloEscolarGlobal({
          fechaInicio: cicloInicio,
          fechaFin: cicloFin,
          tipoDivision,
          periodosCustom: periodosArray,
        });
      }

      // Crear grupos, alumnos y temas
      await crearCicloEscolar({ periodos: periodosArray, grupos, alumnos, temas });

      // Crear eventos en el calendario para inicio/fin de ciclo y periodos
      try {
        const { db } = await import('../data/db.js');
        // Evento de inicio de ciclo
        if (cicloInicio) {
          await db.eventosCalendario.add({
            id: crypto.randomUUID(),
            grupoId: null,
            temaId: null,
            evaluacionId: null,
            nombre: 'Inicio del ciclo escolar',
            tipo: 'periodo',
            fecha: cicloInicio,
            fechaFin: null,
            hora: null,
            descripcion: null,
            asignatura: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            syncStatus: 0,
          });
        }
        // Evento de fin de ciclo
        if (cicloFin) {
          await db.eventosCalendario.add({
            id: crypto.randomUUID(),
            grupoId: null,
            temaId: null,
            evaluacionId: null,
            nombre: 'Fin del ciclo escolar',
            tipo: 'periodo',
            fecha: cicloFin,
            fechaFin: null,
            hora: null,
            descripcion: null,
            asignatura: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            syncStatus: 0,
          });
        }
        // Eventos por cada periodo (inicio y fin)
        for (const periodo of periodosArray) {
          if (periodo.fechaInicio) {
            await db.eventosCalendario.add({
              id: crypto.randomUUID(),
              grupoId: null,
              temaId: null,
              evaluacionId: null,
              nombre: `Inicio ${periodo.nombre}`,
              tipo: 'periodo',
              fecha: periodo.fechaInicio,
              fechaFin: null,
              hora: null,
              descripcion: null,
              asignatura: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              syncStatus: 0,
            });
          }
          if (periodo.fechaFin) {
            await db.eventosCalendario.add({
              id: crypto.randomUUID(),
              grupoId: null,
              temaId: null,
              evaluacionId: null,
              nombre: `Fin ${periodo.nombre}`,
              tipo: 'periodo',
              fecha: periodo.fechaFin,
              fechaFin: null,
              hora: null,
              descripcion: null,
              asignatura: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              syncStatus: 0,
            });
          }
        }
      } catch { /* non-blocking: calendar events are nice-to-have */ }

      // Auto-seleccionar el primer grupo creado para que la app lo muestre
      try {
        const { db } = await import('../data/db.js');
        const allGrupos = await db.grupos.toArray();
        if (allGrupos.length > 0) {
          localStorage.setItem('trackeo_activeGroupId', allGrupos[0].id);
        }
      } catch { /* non-blocking */ }

      setCompletado(true);
    } catch (error) {
      console.error('Error al crear ciclo escolar:', error);
      alert('Hubo un error al crear el ciclo escolar: ' + (error.message || 'Intenta de nuevo.'));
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
            Los grupos y alumnos se configuraron correctamente.
          </p>
          <p className={styles.successDescription}>
            Ahora configura tus <strong>Campos Formativos</strong> (materias) y <strong>Evaluación y Ponderaciones</strong> en Configuración.
          </p>
          <div className={styles.successActions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => navigate('/configuracion?seccion=asignaturas')}
            >
              Configurar Campos Formativos
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => { window.location.href = '/'; }}
            >
              Ir al inicio
            </button>
          </div>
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
