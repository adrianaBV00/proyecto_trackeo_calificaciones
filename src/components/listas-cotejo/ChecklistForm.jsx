import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { ListChecks, Plus, Trash } from '@phosphor-icons/react';
import { LIMITS_NUEVOS } from '../../data/constants.js';
import styles from './ChecklistForm.module.css';

/**
 * Formulario para crear o editar una lista de cotejo.
 * Permite definir nombre y agregar/eliminar ítems (1-20, max 80 chars).
 * Validación con mensajes en español.
 */
export default function ChecklistForm({
  onGuardar,
  onCancelar,
  listaInicial = null,
}) {
  const [nombre, setNombre] = useState(listaInicial?.nombre || '');
  const [items, setItems] = useState(listaInicial?.items || ['']);
  const [errores, setErrores] = useState({});

  const validar = useCallback(() => {
    const nuevosErrores = {};

    if (!nombre.trim()) {
      nuevosErrores.nombre = 'El nombre de la lista es obligatorio.';
    } else if (nombre.trim().length > LIMITS_NUEVOS.MAX_NOMBRE_COTEJO) {
      nuevosErrores.nombre = `El nombre no puede exceder ${LIMITS_NUEVOS.MAX_NOMBRE_COTEJO} caracteres.`;
    }

    const itemsValidos = items.filter((item) => item.trim().length > 0);
    if (itemsValidos.length === 0) {
      nuevosErrores.items = 'Debes agregar al menos un ítem.';
    }

    const itemsConError = [];
    items.forEach((item, index) => {
      if (item.trim().length > LIMITS_NUEVOS.MAX_ITEM_CHARS) {
        itemsConError.push(index);
      }
    });
    if (itemsConError.length > 0) {
      nuevosErrores.itemsLargo = itemsConError;
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  }, [nombre, items]);

  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    if (!validar()) return;

    const itemsLimpios = items
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    onGuardar({
      nombre: nombre.trim(),
      items: itemsLimpios,
    });
  }, [nombre, items, validar, onGuardar]);

  const handleAgregarItem = useCallback(() => {
    if (items.length >= LIMITS_NUEVOS.MAX_ITEMS_COTEJO) return;
    setItems((prev) => [...prev, '']);
  }, [items.length]);

  const handleEliminarItem = useCallback((index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleItemChange = useCallback((index, value) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  }, []);

  return (
    <form className={styles.container} onSubmit={handleSubmit} noValidate>
      <div className={styles.header}>
        <ListChecks size={24} weight="regular" className={styles.headerIcon} />
        <h3 className={styles.title}>
          {listaInicial ? 'Editar lista de cotejo' : 'Nueva lista de cotejo'}
        </h3>
      </div>

      {/* Campo nombre */}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="checklist-nombre">
          Nombre de la lista *
        </label>
        <input
          id="checklist-nombre"
          type="text"
          className={`${styles.input} ${errores.nombre ? styles.inputError : ''}`}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej: Tarea de matemáticas"
          maxLength={LIMITS_NUEVOS.MAX_NOMBRE_COTEJO}
          aria-describedby={errores.nombre ? 'nombre-error' : undefined}
          aria-invalid={!!errores.nombre}
        />
        {errores.nombre && (
          <span id="nombre-error" className={styles.errorMsg} role="alert">
            {errores.nombre}
          </span>
        )}
        <span className={styles.charCount}>
          {nombre.length}/{LIMITS_NUEVOS.MAX_NOMBRE_COTEJO}
        </span>
      </div>

      {/* Lista de ítems */}
      <div className={styles.field}>
        <label className={styles.label}>
          Ítems a verificar * ({items.filter((i) => i.trim()).length}/{LIMITS_NUEVOS.MAX_ITEMS_COTEJO})
        </label>
        {errores.items && (
          <span className={styles.errorMsg} role="alert">
            {errores.items}
          </span>
        )}

        <div className={styles.itemsList}>
          {items.map((item, index) => (
            <div key={index} className={styles.itemRow}>
              <span className={styles.itemNumber}>{index + 1}.</span>
              <input
                type="text"
                className={`${styles.itemInput} ${
                  errores.itemsLargo?.includes(index) ? styles.inputError : ''
                }`}
                value={item}
                onChange={(e) => handleItemChange(index, e.target.value)}
                placeholder="Descripción del ítem"
                maxLength={LIMITS_NUEVOS.MAX_ITEM_CHARS}
                aria-label={`Ítem ${index + 1}`}
              />
              {items.length > 1 && (
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => handleEliminarItem(index)}
                  aria-label={`Eliminar ítem ${index + 1}`}
                  title="Eliminar ítem"
                >
                  <Trash size={18} weight="regular" />
                </button>
              )}
            </div>
          ))}
        </div>

        {items.length < LIMITS_NUEVOS.MAX_ITEMS_COTEJO && (
          <button
            type="button"
            className={styles.addBtn}
            onClick={handleAgregarItem}
          >
            <Plus size={18} weight="bold" />
            <span>Agregar ítem</span>
          </button>
        )}
      </div>

      {/* Acciones */}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={onCancelar}
        >
          Cancelar
        </button>
        <button type="submit" className={styles.saveBtn}>
          {listaInicial ? 'Guardar cambios' : 'Crear lista'}
        </button>
      </div>
    </form>
  );
}

ChecklistForm.propTypes = {
  onGuardar: PropTypes.func.isRequired,
  onCancelar: PropTypes.func.isRequired,
  listaInicial: PropTypes.shape({
    nombre: PropTypes.string,
    items: PropTypes.arrayOf(PropTypes.string),
  }),
};
