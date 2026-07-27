import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChartBar,
  TrendUp,
  SquaresFour,
  FilePdf,
  Warning,
  PlusCircle,
  Student,
  ListDashes,
  Notebook,
} from '@phosphor-icons/react';
import { useAppContext, useGroupContext } from '../context';
import { EmptyState, LoadingSpinner, Card, Button, Toast } from '../components/common';
import {
  DashboardSummary,
  DistributionPieChart,
  DomainBarChart,
  ProgressLineChart,
} from '../components/charts';
import { BoletaRapida, NotaRapida } from '../components/students';
import { useDashboardData } from '../hooks/useDashboardData.js';
import { useDomainData } from '../hooks/useDomainData.js';
import { useProgressData } from '../hooks/useProgressData.js';
import { COLORS, DOMAIN_LEVELS, DOMAIN_THRESHOLDS } from '../data/constants.js';
import styles from './AnalisisScreen.module.css';

const TABS = [
  { id: 'grupo', label: 'Grupo', icon: SquaresFour },
  { id: 'dominio', label: 'Dominio', icon: ChartBar },
  { id: 'progreso', label: 'Progreso', icon: TrendUp },
  { id: 'boleta', label: 'Boleta', icon: Notebook },
];

/** Obtiene la etiqueta del nivel de dominio. */
function getLevelLabel(level) {
  switch (level) {
    case DOMAIN_LEVELS.DESTACADO: return 'Destacado';
    case DOMAIN_LEVELS.EN_DESARROLLO: return 'En desarrollo';
    case DOMAIN_LEVELS.REQUIERE_APOYO: return 'Requiere apoyo';
    default: return 'Sin evaluaciones';
  }
}

/** Obtiene el color del nivel de dominio. */
function getLevelColor(level) {
  switch (level) {
    case DOMAIN_LEVELS.DESTACADO: return COLORS.EXITO;
    case DOMAIN_LEVELS.EN_DESARROLLO: return COLORS.ALERTA;
    case DOMAIN_LEVELS.REQUIERE_APOYO: return COLORS.PELIGRO;
    default: return '#D1D5DB';
  }
}

/** Determina el nivel de dominio a partir del valor numérico. */
function getGradeLevel(valor) {
  if (valor >= DOMAIN_THRESHOLDS.DESTACADO) return DOMAIN_LEVELS.DESTACADO;
  if (valor >= DOMAIN_THRESHOLDS.EN_DESARROLLO) return DOMAIN_LEVELS.EN_DESARROLLO;
  return DOMAIN_LEVELS.REQUIERE_APOYO;
}

/**
 * Pantalla unificada de Análisis.
 * Tabs: Grupo (dashboard resumen), Dominio (barras por tema), Progreso (línea individual).
 */
export default function AnalisisScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = TABS.some(t => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'grupo';
  const [activeTab, setActiveTab] = useState(initialTab);

  const { activeGroupId, activePeriodoId, activeTopicId, setActiveTopicId } = useAppContext();
  const { group, students, topics } = useGroupContext();

  // Estado para boleta tab
  const [boletaStudentId, setBoletaStudentId] = useState('');

  // Hooks de datos
  const dashboard = useDashboardData(activeGroupId, activePeriodoId, topics, group, students);
  const domain = useDomainData(activeTopicId, students);
  const progress = useProgressData(activeGroupId, topics);

  // Cargar datos según tab activo — usar deps primitivas para evitar loops
  useEffect(() => {
    if (activeTab === 'grupo') dashboard.loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeGroupId, activePeriodoId]);

  useEffect(() => {
    if (activeTab === 'dominio') {
      domain.loadData();
      domain.resetSelection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, activeTopicId]);

  useEffect(() => {
    if (activeTab === 'progreso') progress.loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, progress.selectedStudentId, progress.selectedTopicId]);

  useEffect(() => {
    progress.resetSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGroupId]);

  // Mostrar errores de dominio/progreso como toast
  const activeError = domain.error || progress.error;

  /** Renderiza la diferencia vs grupo con color. */
  function renderDifference(diff) {
    if (diff === null || diff === undefined) return null;
    const sign = diff > 0 ? '+' : '';
    const cls = diff > 0 ? styles.statPositive : diff < 0 ? styles.statNegative : styles.statNeutral;
    return <span className={cls}>{sign}{diff} vs grupo</span>;
  }

  // Sin grupo activo
  if (!activeGroupId) {
    return (
      <div className={styles.screen}>
        <EmptyState icon={ChartBar} title="Sin grupo seleccionado" message="Selecciona un grupo para ver el análisis." />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {/* Tab bar */}
      <div className={styles.tabBar} role="tablist" aria-label="Sección de análisis">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`${styles.tabButton} ${activeTab === tab.id ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={20} weight={activeTab === tab.id ? 'bold' : 'regular'} />
              <span className={styles.tabLabel}>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* === TAB: Grupo (Dashboard) === */}
      {activeTab === 'grupo' && (
        dashboard.loading ? <LoadingSpinner label="Cargando dashboard..." /> : (
          !dashboard.distribution || dashboard.distribution.total === 0 ? (
            <EmptyState
              icon={Warning}
              title="No hay datos disponibles"
              message="Aún no se han registrado calificaciones para este grupo."
              action={
                <Button onClick={() => navigate('/calificaciones')}>
                  <PlusCircle size={20} /> Iniciar registro
                </Button>
              }
            />
          ) : (
            <div className={styles.content}>
              <div className={styles.dashHeader}>
                <h2 className={styles.sectionTitle}>Dashboard — {group?.nombre}</h2>
                <button className={styles.exportButton} onClick={dashboard.handleExportPDF} aria-label="Exportar PDF">
                  <FilePdf size={20} weight="regular" /> Exportar PDF
                </button>
              </div>
              <DashboardSummary average={dashboard.average} studentCount={students.length} />
              <DistributionPieChart distribution={dashboard.distribution} />

              {dashboard.areasOportunidad.length > 0 && (
                <div className={styles.opportunitySection}>
                  <h3 className={styles.sectionTitle}>Áreas de Oportunidad</h3>
                  <div className={styles.opportunityList}>
                    {dashboard.areasOportunidad.map((item) => (
                      <button
                        key={item.topic.id}
                        className={`${styles.opportunityItem} ${dashboard.selectedOpTopic === item.topic.id ? styles.opportunityItemActive : ''}`}
                        onClick={() => dashboard.handleOpportunityClick(item)}
                        aria-expanded={dashboard.selectedOpTopic === item.topic.id}
                      >
                        <span className={styles.opportunityName}>{item.topic.nombre}</span>
                        <span className={styles.opportunityAverage}>Prom: {item.average.toFixed(1)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {dashboard.selectedOpTopic && (
                <div className={styles.supportPanel}>
                  <h3 className={styles.supportTitle}>Estudiantes que requieren apoyo (promedio ≤ 6)</h3>
                  {dashboard.loadingSupportStudents ? <LoadingSpinner /> : dashboard.supportStudents.length > 0 ? (
                    <ul className={styles.supportList}>
                      {dashboard.supportStudents.map(({ student, average: avg }) => (
                        <li key={student.id} className={styles.supportItem}>
                          <span>{student.nombreCompleto}</span>
                          <span className={styles.supportAvg}>{avg.toFixed(1)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className={styles.emptyText}>No hay estudiantes con promedio ≤ 6 en este tema.</p>}
                </div>
              )}
            </div>
          )
        )
      )}

      {/* === TAB: Dominio === */}
      {activeTab === 'dominio' && (
        <div className={styles.content}>
          <div className={styles.filters}>
            <div className={styles.filterGroup}>
              <label htmlFor="domain-topic-select" className={styles.filterLabel}>Tema:</label>
              <select
                id="domain-topic-select"
                className={styles.select}
                value={activeTopicId || ''}
                onChange={(e) => setActiveTopicId(e.target.value || null)}
                aria-label="Seleccionar tema"
              >
                <option value="">Selecciona un tema</option>
                {topics.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </div>
          </div>

          {!activeTopicId ? (
            <EmptyState icon={ChartBar} title="Selecciona un tema" message="Elige un tema para ver el nivel de dominio de cada estudiante." />
          ) : domain.loading ? (
            <LoadingSpinner label="Cargando datos de dominio..." />
          ) : domain.chartData.length === 0 ? (
            <EmptyState icon={Student} title="Sin datos" message="No hay estudiantes activos o calificaciones en este tema." />
          ) : (
            <>
              <DomainBarChart
                data={domain.chartData}
                onStudentClick={domain.handleStudentClick}
                selectedStudentId={domain.selectedStudent?.id || null}
              />
              {domain.selectedStudent && (
                <Card className={styles.detailPanel}>
                  <div className={styles.detailHeader}>
                    <Student size={24} weight="regular" />
                    <h3 className={styles.detailName}>{domain.selectedStudent.name}</h3>
                    <span
                      className={styles.levelBadge}
                      style={{ backgroundColor: getLevelColor(domain.selectedStudent.level), color: '#FFF' }}
                    >
                      {getLevelLabel(domain.selectedStudent.level)}
                    </span>
                  </div>
                  {domain.selectedStudent.average !== null && (
                    <p className={styles.detailAverage}>Promedio: <strong>{domain.selectedStudent.average}</strong></p>
                  )}
                  {domain.evalsLoading ? <LoadingSpinner label="Cargando evaluaciones..." /> : domain.evaluations.length === 0 ? (
                    <p className={styles.emptyText}>Sin evaluaciones registradas.</p>
                  ) : (
                    <div className={styles.evaluationList}>
                      <h4 className={styles.evaluationListTitle}>Evaluaciones</h4>
                      <ul className={styles.evaluations}>
                        {domain.evaluations.map(ev => (
                          <li key={ev.id} className={styles.evaluationItem}>
                            <span className={styles.evalName}>{ev.evaluationName}</span>
                            <span className={styles.evalDate}>
                              {new Date(ev.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                            </span>
                            <span className={styles.evalGrade} style={{ color: getLevelColor(getGradeLevel(ev.valor)) }}>
                              {ev.valor}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* === TAB: Progreso === */}
      {activeTab === 'progreso' && (
        <div className={styles.content}>
          <div className={styles.filters}>
            <div className={styles.filterGroup}>
              <label htmlFor="progress-student" className={styles.filterLabel}>Estudiante:</label>
              <select
                id="progress-student"
                className={styles.select}
                value={progress.selectedStudentId}
                onChange={(e) => progress.setSelectedStudentId(e.target.value)}
                aria-label="Seleccionar estudiante"
              >
                <option value="">Selecciona un estudiante</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.numeroDeLista}. {s.nombreCompleto}</option>
                ))}
              </select>
            </div>
            <div className={styles.filterGroup}>
              <label htmlFor="progress-topic" className={styles.filterLabel}>Tema:</label>
              <select
                id="progress-topic"
                className={styles.select}
                value={progress.selectedTopicId}
                onChange={(e) => progress.setSelectedTopicId(e.target.value)}
                aria-label="Filtrar por tema"
              >
                <option value="">Todos los temas</option>
                {topics.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
              </select>
            </div>
          </div>

          {!progress.selectedStudentId ? (
            <EmptyState icon={TrendUp} title="Selecciona un estudiante" message="Elige un estudiante para ver su progreso a lo largo del tiempo." />
          ) : progress.loading ? (
            <LoadingSpinner label="Cargando progreso..." />
          ) : progress.insufficientData ? (
            <div className={styles.insufficientData}>
              <ListDashes size={48} color={COLORS.ALERTA} weight="regular" />
              <h2 className={styles.insufficientTitle}>Datos insuficientes</h2>
              <p className={styles.emptyText}>Se necesitan al menos 2 calificaciones para generar el gráfico.</p>
              {progress.availableGrades.length > 0 && (
                <ul className={styles.gradesList}>
                  {progress.availableGrades.map((grade, i) => (
                    <li key={i} className={styles.gradeItem}>
                      <span>{grade.topicName} — {grade.evaluationName}</span>
                      <span className={styles.gradeValue}>{grade.valor}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              {progress.alerts.length > 0 && (
                <div className={styles.alertPanel} role="alert">
                  <Warning size={24} weight="bold" className={styles.alertIcon} />
                  <div className={styles.alertContent}>
                    <p className={styles.alertTitle}>Tendencia descendente detectada</p>
                    {progress.alerts.map((a, i) => (
                      <p key={i} className={styles.alertMessage}>{a.topicName}: {a.grades.join(' → ')}</p>
                    ))}
                  </div>
                </div>
              )}
              {progress.stats && progress.stats.generalAverage !== null && (
                <div className={styles.statsPanel}>
                  <div className={styles.statCard}>
                    <p className={styles.statValue}>{progress.stats.generalAverage}</p>
                    <p className={styles.statLabel}>Promedio general</p>
                    {progress.stats.generalDifference !== null && (
                      <p className={styles.statDifference}>{renderDifference(progress.stats.generalDifference)}</p>
                    )}
                  </div>
                  {progress.stats.topicStats.filter(ts => ts.average !== null).slice(0, 3).map(ts => (
                    <div key={ts.topicId} className={styles.statCard}>
                      <p className={styles.statValue}>{ts.average}</p>
                      <p className={styles.statLabel}>{ts.topicName}</p>
                      {ts.difference !== null && (
                        <p className={styles.statDifference}>{renderDifference(ts.difference)}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <ProgressLineChart
                data={progress.chartData}
                topics={
                  progress.selectedTopicId
                    ? topics.filter(t => t.id === progress.selectedTopicId)
                    : topics.filter(t => progress.chartData.some(d => d[t.nombre] != null))
                }
                descendingSegments={progress.descendingSegments}
                selectedTopicId={progress.selectedTopicId || null}
              />
            </>
          )}
        </div>
      )}

      {/* === TAB: Boleta === */}
      {activeTab === 'boleta' && (
        <div className={styles.content}>
          <div className={styles.filters}>
            <div className={styles.filterGroup}>
              <label htmlFor="boleta-student-select" className={styles.filterLabel}>Estudiante:</label>
              <select
                id="boleta-student-select"
                className={styles.select}
                value={boletaStudentId}
                onChange={(e) => setBoletaStudentId(e.target.value)}
                aria-label="Seleccionar estudiante para boleta"
              >
                <option value="">Selecciona un estudiante</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>{s.numeroDeLista}. {s.nombreCompleto}</option>
                ))}
              </select>
            </div>
          </div>

          {!boletaStudentId ? (
            <EmptyState icon={Notebook} title="Selecciona un estudiante" message="Elige un estudiante para ver su boleta rápida con promedios y asistencia." />
          ) : (
            <>
              <BoletaRapida
                studentId={boletaStudentId}
                groupId={activeGroupId}
              />
              <NotaRapida
                estudianteId={boletaStudentId}
                grupoId={activeGroupId}
                nombreEstudiante={students.find(s => s.id === boletaStudentId)?.nombreCompleto || ''}
                temas={topics}
                visible={true}
                mode="timeline"
              />
            </>
          )}
        </div>
      )}

      {/* Toast de error */}
      {activeError && <Toast message={activeError} variant="error" onDismiss={() => {}} />}
    </div>
  );
}
