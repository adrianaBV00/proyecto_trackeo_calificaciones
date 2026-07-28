import { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Trophy, Star, BookOpen, HandsClapping, Warning, FileText } from '@phosphor-icons/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db.js';
import plantillasBase from '../../data/plantillasRetroalimentacion.json';
import styles from './PlantillaSelector.module.css';

const ICON_MAP = {
  Trophy,
  Star,
  BookOpen,
  HandsClapping,
  Warning,
  FileText,
};

/**
 * Reemplaza variables {nombre}, {tema}, {promedio}, {asistencia} en el texto de la plantilla.
 * @param {string} texto - Texto con variables entre llaves
 * @param {object} variables - Objeto con valores para las variables
 * @returns {string} Texto con variables reemplazadas
 */
export function reemplazarVariables(texto, variables = {}) {
  if (!texto) return '';
  return texto
    .replace(/\{nombre\}/g, variables.nombre || '[nombre]')
    .replace(/\{tema\}/g, variables.tema || '[tema]')
    .replace(/\{promedio\}/g, variables.promedio || '[promedio]')
    .replace(/\{asistencia\}/g, variables.asistencia || '[asistencia]');
}

/**
 * Selector de plantillas de retroalimentación predefinidas y personalizadas.
 * Muestra un grid de plantillas seleccionables con preview del texto resultante.
 */
export default function PlantillaSelector({ variables, onSelect }) {
  const [selectedId, setSelectedId] = useState(null);

  // Cargar plantillas personalizadas del profesor desde Dexie
  const plantillasPersonalizadas = useLiveQuery(
    () => db.plantillasPersonalizadas?.toArray() || [],
    [],
    []
  );

  // Combinar plantillas base con personalizadas
  const todasLasPlantillas = useMemo(() => {
    const personalizadas = (plantillasPersonalizadas || []).map((p) => ({
      ...p,
      id: `custom-${p.id}`,
      icono: 'FileText',
      categoria: 'personalizada',
    }));
    return [...plantillasBase, ...personalizadas];
  }, [plantillasPersonalizadas]);

  const selectedPlantilla = useMemo(
    () => todasLasPlantillas.find((p) => p.id === selectedId) || null,
    [todasLasPlantillas, selectedId]
  );

  const previewText = useMemo(
    () => selectedPlantilla ? reemplazarVariables(selectedPlantilla.contenido, variables) : '',
    [selectedPlantilla, variables]
  );

  function handleSelect(plantilla) {
    setSelectedId(plantilla.id);
  }

  function handleConfirm() {
    if (previewText) {
      onSelect(previewText);
      setSelectedId(null);
    }
  }

  function getCategoriaLabel(categoria) {
    const labels = {
      positiva: 'Positiva',
      mejora: 'Mejora',
      urgente: 'Urgente',
      personalizada: 'Personalizada',
    };
    return labels[categoria] || categoria;
  }

  return (
    <div className={styles.container}>
      <h3 className={styles.title}>
        <FileText size={18} weight="regular" aria-hidden="true" />
        Plantillas de retroalimentación
      </h3>

      <div className={styles.grid} role="listbox" aria-label="Plantillas disponibles">
        {todasLasPlantillas.map((plantilla) => {
          const IconComponent = ICON_MAP[plantilla.icono] || FileText;
          const isSelected = selectedId === plantilla.id;

          return (
            <button
              key={plantilla.id}
              className={`${styles.card} ${isSelected ? styles.cardSelected : ''} ${styles[`card${plantilla.categoria}`] || ''}`}
              onClick={() => handleSelect(plantilla)}
              role="option"
              aria-selected={isSelected}
              type="button"
            >
              <div className={styles.cardIcon}>
                <IconComponent size={24} weight="regular" aria-hidden="true" />
              </div>
              <span className={styles.cardTitle}>{plantilla.titulo}</span>
              <span className={styles.cardCategoria}>
                {getCategoriaLabel(plantilla.categoria)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Preview del texto resultante */}
      {selectedPlantilla && (
        <div className={styles.preview}>
          <h4 className={styles.previewTitle}>Vista previa</h4>
          <p className={styles.previewText}>{previewText}</p>
          <button
            className={styles.confirmButton}
            onClick={handleConfirm}
            type="button"
          >
            Usar esta plantilla
          </button>
        </div>
      )}
    </div>
  );
}

PlantillaSelector.propTypes = {
  variables: PropTypes.shape({
    nombre: PropTypes.string,
    tema: PropTypes.string,
    promedio: PropTypes.string,
    asistencia: PropTypes.string,
  }),
  onSelect: PropTypes.func.isRequired,
};
