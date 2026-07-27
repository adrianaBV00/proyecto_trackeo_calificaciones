import styles from './EscalaSEPBlock.module.css';

/**
 * Bloque informativo con la escala de referencia SEP (4 niveles).
 * Se usa en ReportePreview y en la generación de PDF.
 * No recibe props — contenido estático.
 *
 * Validates: Requirements 4.1, 4.3
 */
export default function EscalaSEPBlock() {
  return (
    <section className={styles.container} aria-labelledby="escala-sep-titulo">
      <h4 id="escala-sep-titulo" className={styles.titulo}>
        Escala de Referencia SEP
      </h4>

      <table className={styles.tabla} aria-label="Escala de niveles de desempeño SEP">
        <thead>
          <tr>
            <th className={styles.th} scope="col">Nivel</th>
            <th className={styles.th} scope="col">Calificación</th>
            <th className={styles.th} scope="col">Descriptor</th>
          </tr>
        </thead>
        <tbody>
          <tr className={styles.nivelIV}>
            <td className={styles.td}>IV</td>
            <td className={styles.td}>10</td>
            <td className={styles.td}>Dominio sobresaliente</td>
          </tr>
          <tr className={styles.nivelIII}>
            <td className={styles.td}>III</td>
            <td className={styles.td}>8–9</td>
            <td className={styles.td}>Dominio satisfactorio</td>
          </tr>
          <tr className={styles.nivelII}>
            <td className={styles.td}>II</td>
            <td className={styles.td}>6–7</td>
            <td className={styles.td}>Dominio básico</td>
          </tr>
          <tr className={styles.nivelI}>
            <td className={styles.td}>I</td>
            <td className={styles.td}>≤5</td>
            <td className={styles.td}>Dominio insuficiente</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
