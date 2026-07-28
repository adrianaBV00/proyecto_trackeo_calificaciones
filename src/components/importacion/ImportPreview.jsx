import { useState } from 'react';
import PropTypes from 'prop-types';
import { PencilSimple, Check, X } from '@phosphor-icons/react';
import styles from './ImportPreview.module.css';

/**
 * Vista previa editable de los primeros 5 registros importados.
 * Permite al maestro corregir datos antes de confirmar la importación.
 */
export default function ImportPreview({ registros, onRegistrosChange }) {
  const [editingCell, setEditingCell] = useState(null);
  const [editValue, setEditValue] = useState('');

  // Mostrar solo los primeros 5 registros
  const previewRegistros = registros.slice(0, 5);
  const totalRegistros = registros.length;

  function startEdit(rowIndex, field) {
    const value = previewRegistros[rowIndex][field] || '';
    setEditingCell({ rowIndex, field });
    setEditValue(String(value));
  }

  function confirmEdit() {
    if (!editingCell) return;

    const { rowIndex, field } = editingCell;
    const updatedRegistros = [...registros];
    let newValue = editValue.trim();

    // Para número de lista, convertir a entero
    if (field === 'numeroDeLista') {
      const parsed = parseInt(newValue, 10);
      newValue = isNaN(parsed) ? '' : parsed;
    }

    updatedRegistros[rowIndex] = {
      ...updatedRegistros[rowIndex],
      [field]: newValue,
    };

    onRegistrosChange(updatedRegistros);
    setEditingCell(null);
    setEditValue('');
  }

  function cancelEdit() {
    setEditingCell(null);
    setEditValue('');
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      confirmEdit();
    } else if (e.key === 'Escape') {
      cancelEdit();
    }
  }

  function isEditing(rowIndex, field) {
    return editingCell?.rowIndex === rowIndex && editingCell?.field === field;
  }

  const hasCurp = registros.some((r) => r.curp);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h4 className={styles.title}>Vista previa de importación</h4>
        <span className={styles.count}>
          Mostrando {previewRegistros.length} de {totalRegistros} registros
        </span>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>No. Lista</th>
              <th className={styles.th}>Nombre completo</th>
              {hasCurp && <th className={styles.th}>CURP</th>}
              <th className={styles.thActions}>Editar</th>
            </tr>
          </thead>
          <tbody>
            {previewRegistros.map((registro, index) => (
              <tr key={index} className={styles.tr}>
                {/* Número de lista */}
                <td className={styles.td}>
                  {isEditing(index, 'numeroDeLista') ? (
                    <div className={styles.editCell}>
                      <input
                        type="number"
                        className={styles.editInput}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        min={1}
                        max={60}
                        autoFocus
                        aria-label={`Editar número de lista fila ${index + 1}`}
                      />
                      <button
                        className={styles.editBtn}
                        onClick={confirmEdit}
                        title="Confirmar"
                        aria-label="Confirmar edición"
                      >
                        <Check size={16} weight="bold" />
                      </button>
                      <button
                        className={styles.editBtnCancel}
                        onClick={cancelEdit}
                        title="Cancelar"
                        aria-label="Cancelar edición"
                      >
                        <X size={16} weight="bold" />
                      </button>
                    </div>
                  ) : (
                    <span
                      className={styles.cellValue}
                      onClick={() => startEdit(index, 'numeroDeLista')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') startEdit(index, 'numeroDeLista');
                      }}
                      aria-label={`Número de lista: ${registro.numeroDeLista}. Clic para editar`}
                    >
                      {registro.numeroDeLista || '—'}
                    </span>
                  )}
                </td>

                {/* Nombre completo */}
                <td className={styles.td}>
                  {isEditing(index, 'nombreCompleto') ? (
                    <div className={styles.editCell}>
                      <input
                        type="text"
                        className={styles.editInput}
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        maxLength={100}
                        autoFocus
                        aria-label={`Editar nombre fila ${index + 1}`}
                      />
                      <button
                        className={styles.editBtn}
                        onClick={confirmEdit}
                        title="Confirmar"
                        aria-label="Confirmar edición"
                      >
                        <Check size={16} weight="bold" />
                      </button>
                      <button
                        className={styles.editBtnCancel}
                        onClick={cancelEdit}
                        title="Cancelar"
                        aria-label="Cancelar edición"
                      >
                        <X size={16} weight="bold" />
                      </button>
                    </div>
                  ) : (
                    <span
                      className={styles.cellValue}
                      onClick={() => startEdit(index, 'nombreCompleto')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') startEdit(index, 'nombreCompleto');
                      }}
                      aria-label={`Nombre: ${registro.nombreCompleto}. Clic para editar`}
                    >
                      {registro.nombreCompleto || '—'}
                    </span>
                  )}
                </td>

                {/* CURP (si aplica) */}
                {hasCurp && (
                  <td className={styles.td}>
                    {isEditing(index, 'curp') ? (
                      <div className={styles.editCell}>
                        <input
                          type="text"
                          className={styles.editInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value.toUpperCase())}
                          onKeyDown={handleKeyDown}
                          maxLength={18}
                          autoFocus
                          aria-label={`Editar CURP fila ${index + 1}`}
                        />
                        <button
                          className={styles.editBtn}
                          onClick={confirmEdit}
                          title="Confirmar"
                          aria-label="Confirmar edición"
                        >
                          <Check size={16} weight="bold" />
                        </button>
                        <button
                          className={styles.editBtnCancel}
                          onClick={cancelEdit}
                          title="Cancelar"
                          aria-label="Cancelar edición"
                        >
                          <X size={16} weight="bold" />
                        </button>
                      </div>
                    ) : (
                      <span
                        className={styles.cellValue}
                        onClick={() => startEdit(index, 'curp')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') startEdit(index, 'curp');
                        }}
                        aria-label={`CURP: ${registro.curp || 'vacío'}. Clic para editar`}
                      >
                        {registro.curp || '—'}
                      </span>
                    )}
                  </td>
                )}

                {/* Botón editar */}
                <td className={styles.tdActions}>
                  <button
                    className={styles.editRowBtn}
                    onClick={() => startEdit(index, 'nombreCompleto')}
                    title={`Editar registro ${index + 1}`}
                    aria-label={`Editar registro ${index + 1}`}
                  >
                    <PencilSimple size={18} weight="regular" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalRegistros > 5 && (
        <p className={styles.moreRecords}>
          +{totalRegistros - 5} registros adicionales no mostrados en la vista previa.
        </p>
      )}
    </div>
  );
}

ImportPreview.propTypes = {
  /** Array de registros importados con { numeroDeLista, nombreCompleto, curp? } */
  registros: PropTypes.arrayOf(
    PropTypes.shape({
      numeroDeLista: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      nombreCompleto: PropTypes.string,
      curp: PropTypes.string,
    })
  ).isRequired,
  /** Callback cuando los registros son editados */
  onRegistrosChange: PropTypes.func.isRequired,
};
