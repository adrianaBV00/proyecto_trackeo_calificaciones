import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Input, Button } from '../common';
import styles from './CalendarEventForm.module.css';

/**
 * Formulario para crear/editar un evento del calendario.
 * Campos: Título, Tipo de día (switch), Fecha (con rango), Descripción.
 */
export default function CalendarEventForm({
  initialData,
  selectedDate,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('evaluacion');
  const [hayClases, setHayClases] = useState(true);
  const [fecha, setFecha] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [useDateRange, setUseDateRange] = useState(false);
  const [descripcion, setDescripcion] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre || '');
      setTipo(initialData.tipo || 'evaluacion');
      setHayClases(initialData.tipo !== 'no_clases');
      setFecha(initialData.fecha || '');
      setFechaFin(initialData.fechaFin || '');
      setUseDateRange(!!initialData.fechaFin);
      setDescripcion(initialData.descripcion || '');
    } else {
      setNombre('');
      setTipo('evaluacion');
      setHayClases(true);
      setFecha(selectedDate || '');
      setFechaFin('');
      setUseDateRange(false);
      setDescripcion('');
    }
    setErrors({});
  }, [initialData, selectedDate]);

  function handleHayClasesChange(value) {
    setHayClases(value);
    if (!value) {
      setTipo('no_clases');
    } else if (tipo === 'no_clases') {
      setTipo('evaluacion');
    }
  }

  function validate() {
    const newErrors = {};
    if (!nombre.trim()) {
      newErrors.nombre = 'El título del evento es requerido';
    } else if (nombre.trim().length > 100) {
      newErrors.nombre = 'El título no puede exceder 100 caracteres';
    }
    if (!fecha) {
      newErrors.fecha = 'La fecha es requerida';
    }
    if (useDateRange && fechaFin && fechaFin < fecha) {
      newErrors.fechaFin = 'La fecha fin no puede ser anterior al inicio';
    }
    if (useDateRange && !fechaFin) {
      newErrors.fechaFin = 'Selecciona la fecha de fin';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      nombre: nombre.trim(),
      tipo,
      fecha,
      fechaFin: useDateRange && fechaFin ? fechaFin : null,
      hora: null,
      descripcion: descripcion.trim() || null,
      // Preserve temaId from the original event when editing (don't overwrite linked events)
      temaId: initialData?.temaId !== undefined ? initialData.temaId : null,
    });
  }

  // Fecha legible
  const fechaDisplay = fecha
    ? new Date(fecha + 'T12:00:00').toLocaleDateString('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : '';

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {/* Título */}
      <Input
        label="Título del evento"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej: Examen de matemáticas"
        error={errors.nombre}
        required
        maxLength={100}
      />

      {/* Badge de origen — si el evento viene de otra pantalla */}
      {initialData && (initialData.evaluacionId || initialData.asignatura) && (
        <div className={styles.originBadge}>
          <span className={styles.originIcon}>🔗</span>
          <span className={styles.originText}>
            {initialData.evaluacionId
              ? 'Creado desde Mis Actividades'
              : initialData.asignatura
                ? `Creado desde Planeación (${initialData.asignatura})`
                : 'Evento vinculado'}
          </span>
        </div>
      )}

      {/* Tipo de día — switch compacto */}
      <div className={styles.tipoDiaRow}>
        <span className={styles.tipoDiaLabel}>Tipo de día:</span>
        <div className={styles.switchGroup}>
          <button
            type="button"
            className={`${styles.switchBtn} ${hayClases ? styles.switchActive : ''}`}
            onClick={() => handleHayClasesChange(true)}
          >
            🟢 Normal
          </button>
          <button
            type="button"
            className={`${styles.switchBtn} ${!hayClases ? styles.switchNoClases : ''}`}
            onClick={() => handleHayClasesChange(false)}
          >
            🔴 Asueto
          </button>
        </div>
      </div>

      {/* Fechas */}
      <div className={styles.dateSection}>
        <div className={styles.row}>
          <div className={styles.dateFieldWrapper}>
            <Input
              label="Fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              error={errors.fecha}
              required
            />
            {fechaDisplay && (
              <span className={styles.dateReadable}>{fechaDisplay}</span>
            )}
          </div>

          {useDateRange && (
            <Input
              label="Fecha fin"
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              error={errors.fechaFin}
              min={fecha}
              required
            />
          )}
        </div>

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={useDateRange}
            onChange={(e) => {
              setUseDateRange(e.target.checked);
              if (!e.target.checked) setFechaFin('');
            }}
            className={styles.checkbox}
          />
          Varios días (rango)
        </label>
      </div>

      {/* Descripción */}
      <div className={styles.textareaWrapper}>
        <label className={styles.textareaLabel} htmlFor="event-description">
          Descripción (opcional)
        </label>
        <textarea
          id="event-description"
          className={styles.textarea}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Notas del evento..."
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

CalendarEventForm.propTypes = {
  initialData: PropTypes.object,
  selectedDate: PropTypes.string,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  loading: PropTypes.bool,
};
