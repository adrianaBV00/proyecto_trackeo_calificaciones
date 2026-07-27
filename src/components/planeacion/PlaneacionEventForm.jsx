import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useLiveQuery } from 'dexie-react-hooks';
import { Input, Button } from '../common';
import { db } from '../../data/db.js';
import styles from './PlaneacionEventForm.module.css';

/**
 * Formulario para crear/editar un evento de planeación semanal.
 * Campos: Título, Concepto/Tema (opcional), Área de evaluación (selector), Descripción (opcional).
 * Asignatura y Fecha se rellenan automáticamente desde la celda seleccionada.
 */
export default function PlaneacionEventForm({
  initialData,
  prefilledAsignatura,
  prefilledFecha,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [nombre, setNombre] = useState('');
  const [concepto, setConcepto] = useState('');
  const [areaEvaluacion, setAreaEvaluacion] = useState('');
  const [customArea, setCustomArea] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [errors, setErrors] = useState({});

  // Cargar áreas de evaluación configuradas
  const areasConfig = useLiveQuery(() => db.areasEvaluacion?.toArray() ?? [], []) ?? [];

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre || '');
      setConcepto(initialData.concepto || '');
      setDescripcion(initialData.descripcion || '');
      // Si el área del evento está en las configuradas, seleccionarla; sino ponerla como custom
      const areaValue = initialData.areaEvaluacion || '';
      const existsInConfig = areasConfig.some(a => a.nombre === areaValue);
      if (existsInConfig) {
        setAreaEvaluacion(areaValue);
        setCustomArea('');
      } else if (areaValue) {
        setAreaEvaluacion('__custom__');
        setCustomArea(areaValue);
      } else {
        setAreaEvaluacion('');
        setCustomArea('');
      }
    } else {
      setNombre('');
      setConcepto('');
      setAreaEvaluacion('');
      setCustomArea('');
      setDescripcion('');
    }
    setErrors({});
  }, [initialData, areasConfig.length]);

  function getSelectedArea() {
    if (areaEvaluacion === '__custom__') return customArea.trim();
    return areaEvaluacion;
  }

  function validate() {
    const newErrors = {};

    if (!nombre.trim()) {
      newErrors.nombre = 'El título es requerido';
    } else if (nombre.trim().length > 100) {
      newErrors.nombre = 'El título no puede exceder 100 caracteres';
    }

    const area = getSelectedArea();
    if (!area) {
      newErrors.areaEvaluacion = 'Selecciona o escribe un área de evaluación';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      nombre: nombre.trim(),
      concepto: concepto.trim() || null,
      areaEvaluacion: getSelectedArea(),
      descripcion: descripcion.trim() || null,
      asignatura: prefilledAsignatura,
      fecha: prefilledFecha,
      tipo: 'evaluacion',
    });
  }

  // Formatear fecha para mostrar
  const fechaDisplay = prefilledFecha
    ? new Date(prefilledFecha + 'T12:00:00').toLocaleDateString('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : '';

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {/* Info auto-rellenada */}
      <div className={styles.prefilledInfo}>
        <div className={styles.prefilledItem}>
          <span className={styles.prefilledLabel}>Asignatura</span>
          <span className={styles.prefilledValue}>{prefilledAsignatura}</span>
        </div>
        <div className={styles.prefilledItem}>
          <span className={styles.prefilledLabel}>Fecha</span>
          <span className={styles.prefilledValue}>{fechaDisplay}</span>
        </div>
      </div>

      {/* Título */}
      <Input
        label="Título *"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Examen de fracciones"
        error={errors.nombre}
        required
        maxLength={100}
      />

      {/* Concepto / Tema (opcional) */}
      <Input
        label="Concepto / Tema (opcional)"
        value={concepto}
        onChange={(e) => setConcepto(e.target.value)}
        placeholder="Ej: Fracciones equivalentes"
      />

      {/* Área de evaluación — selector o texto libre */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel} htmlFor="area-evaluacion">
          Área de evaluación *
        </label>
        {areasConfig.length > 0 ? (
          <>
            <select
              id="area-evaluacion"
              className={`${styles.select} ${errors.areaEvaluacion ? styles.selectError : ''}`}
              value={areaEvaluacion}
              onChange={(e) => {
                setAreaEvaluacion(e.target.value);
                if (e.target.value !== '__custom__') setCustomArea('');
                if (errors.areaEvaluacion) setErrors(prev => ({ ...prev, areaEvaluacion: '' }));
              }}
            >
              <option value="">— Seleccionar área —</option>
              {areasConfig.map((area) => (
                <option key={area.id} value={area.nombre}>
                  {area.nombre}
                </option>
              ))}
              <option value="__custom__">Otra (escribir)</option>
            </select>
            {areaEvaluacion === '__custom__' && (
              <input
                type="text"
                className={styles.customInput}
                value={customArea}
                onChange={(e) => {
                  setCustomArea(e.target.value);
                  if (errors.areaEvaluacion) setErrors(prev => ({ ...prev, areaEvaluacion: '' }));
                }}
                placeholder="Escribe el área de evaluación"
                maxLength={50}
              />
            )}
          </>
        ) : (
          <Input
            value={areaEvaluacion === '__custom__' ? customArea : areaEvaluacion}
            onChange={(e) => setAreaEvaluacion(e.target.value)}
            placeholder="Ej: Examen, Tarea, Participación"
            error={errors.areaEvaluacion}
          />
        )}
        {errors.areaEvaluacion && areasConfig.length > 0 && (
          <span className={styles.errorText}>{errors.areaEvaluacion}</span>
        )}
      </div>

      {/* Descripción (opcional) */}
      <div className={styles.textareaWrapper}>
        <label className={styles.textareaLabel} htmlFor="planeacion-description">
          Descripción (opcional)
        </label>
        <textarea
          id="planeacion-description"
          className={styles.textarea}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Notas o detalles adicionales..."
          rows={3}
        />
      </div>

      {/* Acciones */}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel} type="button" disabled={loading}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" loading={loading}>
          {initialData ? 'Guardar cambios' : 'Crear evento'}
        </Button>
      </div>
    </form>
  );
}

PlaneacionEventForm.propTypes = {
  initialData: PropTypes.object,
  prefilledAsignatura: PropTypes.string.isRequired,
  prefilledFecha: PropTypes.string.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  loading: PropTypes.bool,
};
