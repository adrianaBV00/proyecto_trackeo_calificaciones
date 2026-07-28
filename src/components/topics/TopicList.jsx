import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  PencilSimple,
  Trash,
  Plus,
  CaretDown,
  CaretRight,
  Exam,
} from '@phosphor-icons/react';
import { Card, Button } from '../common';
import { getEvaluationsByTopic, getWeightSum } from '../../services';
import WeightingIndicator from './WeightingIndicator';
import styles from './TopicList.module.css';

/**
 * Lista de temas con sub-lista de evaluaciones expandible.
 * Acciones: editar/eliminar tema, agregar/editar/eliminar evaluación.
 */
export default function TopicList({
  topics,
  onEditTopic,
  onDeleteTopic,
  onAddEvaluation,
  onEditEvaluation,
  onDeleteEvaluation,
}) {
  const [expandedTopics, setExpandedTopics] = useState({});
  const [evaluationsMap, setEvaluationsMap] = useState({});
  const [weightSums, setWeightSums] = useState({});

  useEffect(() => {
    async function loadEvaluations() {
      const evMap = {};
      const wsMap = {};
      for (const topic of topics) {
        try {
          evMap[topic.id] = await getEvaluationsByTopic(topic.id);
          wsMap[topic.id] = await getWeightSum(topic.id);
        } catch {
          evMap[topic.id] = [];
          wsMap[topic.id] = 0;
        }
      }
      setEvaluationsMap(evMap);
      setWeightSums(wsMap);
    }

    if (topics.length > 0) {
      loadEvaluations();
    }
  }, [topics]);

  function toggleExpand(topicId) {
    setExpandedTopics((prev) => ({
      ...prev,
      [topicId]: !prev[topicId],
    }));
  }

  return (
    <div className={styles.list} role="list" aria-label="Lista de temas">
      {topics.map((topic) => {
        const isExpanded = expandedTopics[topic.id] || false;
        const evaluations = evaluationsMap[topic.id] || [];
        const weightSum = weightSums[topic.id] || 0;

        return (
          <Card key={topic.id} className={styles.topicCard}>
            <div className={styles.topicHeader}>
              <button
                type="button"
                className={styles.expandButton}
                onClick={() => toggleExpand(topic.id)}
                aria-expanded={isExpanded}
                aria-controls={`evaluations-${topic.id}`}
                aria-label={`${isExpanded ? 'Colapsar' : 'Expandir'} evaluaciones de ${topic.nombre}`}
              >
                {isExpanded ? (
                  <CaretDown size={18} weight="bold" aria-hidden="true" />
                ) : (
                  <CaretRight size={18} weight="bold" aria-hidden="true" />
                )}
              </button>

              <div className={styles.topicInfo}>
                <h3 className={styles.topicName}>{topic.nombre}</h3>
                <span className={styles.evalCount}>
                  <Exam size={16} weight="regular" aria-hidden="true" />
                  {evaluations.length}{' '}
                  {evaluations.length === 1 ? 'evaluación' : 'evaluaciones'}
                </span>
              </div>

              <div className={styles.topicActions}>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => onEditTopic(topic)}
                  icon={PencilSimple}
                  aria-label={`Editar tema ${topic.nombre}`}
                >
                  Editar
                </Button>
                <Button
                  variant="danger"
                  size="small"
                  onClick={() => onDeleteTopic(topic, evaluations.length)}
                  icon={Trash}
                  aria-label={`Eliminar tema ${topic.nombre}`}
                >
                  Eliminar
                </Button>
              </div>
            </div>

            {isExpanded && (
              <div
                id={`evaluations-${topic.id}`}
                className={styles.evaluationsSection}
              >
                <WeightingIndicator
                  weightSum={weightSum}
                  evaluationCount={evaluations.length}
                />

                {evaluations.length === 0 ? (
                  <p className={styles.noEvaluations}>
                    No hay evaluaciones para este tema.
                  </p>
                ) : (
                  <ul className={styles.evaluationList} role="list" aria-label={`Evaluaciones de ${topic.nombre}`}>
                    {evaluations.map((ev) => (
                      <li key={ev.id} className={styles.evaluationItem}>
                        <div className={styles.evalInfo}>
                          <span className={styles.evalName}>{ev.nombre}</span>
                          <span className={styles.evalMeta}>
                            {ev.fecha}
                            {ev.ponderacion != null && (
                              <> · {ev.ponderacion}%</>
                            )}
                          </span>
                        </div>
                        <div className={styles.evalActions}>
                          <Button
                            variant="secondary"
                            size="small"
                            onClick={() => onEditEvaluation(ev, topic)}
                            icon={PencilSimple}
                            aria-label={`Editar evaluación ${ev.nombre}`}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="danger"
                            size="small"
                            onClick={() => onDeleteEvaluation(ev, topic)}
                            icon={Trash}
                            aria-label={`Eliminar evaluación ${ev.nombre}`}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className={styles.addEvalButton}>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => onAddEvaluation(topic)}
                    icon={Plus}
                  >
                    Agregar evaluación
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

TopicList.propTypes = {
  topics: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      nombre: PropTypes.string.isRequired,
    })
  ).isRequired,
  onEditTopic: PropTypes.func.isRequired,
  onDeleteTopic: PropTypes.func.isRequired,
  onAddEvaluation: PropTypes.func.isRequired,
  onEditEvaluation: PropTypes.func.isRequired,
  onDeleteEvaluation: PropTypes.func.isRequired,
};
