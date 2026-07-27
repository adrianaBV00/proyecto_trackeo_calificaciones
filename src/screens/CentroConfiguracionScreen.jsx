import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCircle,
  CalendarBlank,
  Users,
  BookOpen,
  ListBullets,
  ClipboardText,
  Thermometer,
  Rocket,
  CheckCircle,
  Circle,
  ArrowLeft,
} from '@phosphor-icons/react';

import {
  SeccionMiCuenta,
  SeccionCicloEscolar,
  SeccionGrupos,
  SeccionAsignaturas,
  SeccionTemas,
  SeccionAreasEvaluacion,
  SeccionUmbral,
} from '../components/configuracion';
import useConfigStatus from '../hooks/useConfigStatus.js';
import styles from './CentroConfiguracionScreen.module.css';

/**
 * Secciones de configuración del ciclo (esenciales).
 */
const SECCIONES_CICLO = [
  {
    id: 'ciclo',
    title: 'Ciclo Escolar',
    subtitle: 'Fechas y periodos del año escolar',
    icon: CalendarBlank,
    statusKey: 'ciclo',
    Component: SeccionCicloEscolar,
  },
  {
    id: 'grupos',
    title: 'Mis Grupos',
    subtitle: 'Administra tus grupos y alumnos',
    icon: Users,
    statusKey: 'grupos',
    Component: SeccionGrupos,
  },
  {
    id: 'asignaturas',
    title: 'Materias',
    subtitle: 'Agrega las materias que impartes',
    icon: BookOpen,
    statusKey: 'asignaturas',
    Component: SeccionAsignaturas,
  },
  {
    id: 'areas',
    title: '¿Cómo evalúas?',
    subtitle: 'Examen, Tarea, Participación, etc.',
    icon: ClipboardText,
    statusKey: 'areas',
    Component: SeccionAreasEvaluacion,
  },
  {
    id: 'temas',
    title: 'Temas / Conceptos',
    subtitle: 'Los temas que enseñas por materia',
    icon: ListBullets,
    statusKey: 'temas',
    Component: SeccionTemas,
  },
];

/**
 * Secciones de preferencias (opcionales).
 */
const SECCIONES_PREFERENCIAS = [
  {
    id: 'cuenta',
    title: 'Mi Cuenta',
    subtitle: 'Perfil, foto y contraseña',
    icon: UserCircle,
    Component: SeccionMiCuenta,
  },
  {
    id: 'umbral',
    title: '¿A partir de qué calificación va bien?',
    subtitle: 'Umbrales del semáforo de colores',
    icon: Thermometer,
    Component: SeccionUmbral,
  },
];

/**
 * Centro de Configuración — Pantalla rediseñada.
 * Layout con checklist de onboarding, cards por categoría, y secciones expandibles.
 * Amigable para docentes de primaria.
 */
export default function CentroConfiguracionScreen() {
  const navigate = useNavigate();
  const configStatus = useConfigStatus();
  const [activeSection, setActiveSection] = useState(null);

  // Si hay una sección activa, mostrarla en pantalla completa
  if (activeSection) {
    const allSections = [...SECCIONES_CICLO, ...SECCIONES_PREFERENCIAS];
    const section = allSections.find(s => s.id === activeSection);
    if (!section) {
      setActiveSection(null);
      return null;
    }
    const { Component, title, icon: Icon } = section;

    return (
      <div className={styles.screen}>
        <header className={styles.sectionHeader}>
          <button
            className={styles.backButton}
            onClick={() => setActiveSection(null)}
            type="button"
            aria-label="Volver a configuración"
          >
            <ArrowLeft size={22} weight="bold" />
          </button>
          <div className={styles.sectionHeaderText}>
            <Icon size={24} weight="regular" />
            <h1 className={styles.sectionTitle}>{title}</h1>
          </div>
        </header>
        <div className={styles.sectionContent}>
          <Component />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Header */}
      <header className={styles.header}>
        <h1 className={styles.title}>Configuración</h1>
        <p className={styles.subtitle}>
          Administra tu ciclo escolar desde un solo lugar
        </p>
      </header>

      {/* Onboarding checklist — solo si no está todo completo */}
      {!configStatus.loading && !configStatus.todoCompleto && (
        <section className={styles.onboarding} aria-label="Progreso de configuración">
          <div className={styles.onboardingHeader}>
            <Rocket size={22} weight="regular" className={styles.onboardingIcon} />
            <div className={styles.onboardingText}>
              <span className={styles.onboardingTitle}>
                Configura tu ciclo en 5 minutos
              </span>
              <span className={styles.onboardingProgress}>
                {configStatus.completados} de {configStatus.total} pasos completados
              </span>
            </div>
          </div>

          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{ width: `${configStatus.porcentaje}%` }}
              role="progressbar"
              aria-valuenow={configStatus.porcentaje}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>

          <div className={styles.checklistItems}>
            {SECCIONES_CICLO.map((sec) => {
              const done = configStatus[sec.statusKey];
              return (
                <button
                  key={sec.id}
                  className={`${styles.checklistItem} ${done ? styles.checklistDone : ''}`}
                  onClick={() => setActiveSection(sec.id)}
                  type="button"
                >
                  {done ? (
                    <CheckCircle size={18} weight="fill" className={styles.checkIcon} />
                  ) : (
                    <Circle size={18} weight="regular" className={styles.uncheckIcon} />
                  )}
                  <span className={styles.checklistLabel}>{sec.title}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Wizard CTA — solo si no hay ciclo */}
      {!configStatus.loading && !configStatus.ciclo && (
        <button
          className={styles.wizardCta}
          onClick={() => navigate('/nuevo-ciclo')}
          type="button"
        >
          <Rocket size={24} weight="fill" />
          <div className={styles.wizardCtaText}>
            <span className={styles.wizardCtaTitle}>¿Primer día de clases?</span>
            <span className={styles.wizardCtaSub}>Configura todo paso a paso con el asistente</span>
          </div>
        </button>
      )}

      {/* Categoría: Configuración del Ciclo */}
      <section className={styles.category}>
        <h2 className={styles.categoryTitle}>📋 Configuración del Ciclo</h2>
        <div className={styles.cardsGrid}>
          {SECCIONES_CICLO.map((sec) => {
            const Icon = sec.icon;
            const done = configStatus[sec.statusKey];
            return (
              <button
                key={sec.id}
                className={styles.card}
                onClick={() => setActiveSection(sec.id)}
                type="button"
                aria-label={`Ir a ${sec.title}`}
              >
                <div className={`${styles.cardIconCircle} ${done ? styles.cardIconDone : ''}`}>
                  <Icon size={24} weight="regular" />
                </div>
                <div className={styles.cardText}>
                  <span className={styles.cardTitle}>{sec.title}</span>
                  <span className={styles.cardSubtitle}>{sec.subtitle}</span>
                </div>
                {done && (
                  <CheckCircle size={20} weight="fill" className={styles.cardCheck} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Categoría: Preferencias */}
      <section className={styles.category}>
        <h2 className={styles.categoryTitle}>⚙️ Preferencias</h2>
        <div className={styles.cardsGrid}>
          {SECCIONES_PREFERENCIAS.map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                className={styles.card}
                onClick={() => setActiveSection(sec.id)}
                type="button"
                aria-label={`Ir a ${sec.title}`}
              >
                <div className={styles.cardIconCircle}>
                  <Icon size={24} weight="regular" />
                </div>
                <div className={styles.cardText}>
                  <span className={styles.cardTitle}>{sec.title}</span>
                  <span className={styles.cardSubtitle}>{sec.subtitle}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
