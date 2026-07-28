# Design Document: Semáforo de Calificaciones

## Overview

Este diseño describe cómo integrar el sistema de coloreo por semáforo en el componente `GradeSpreadsheet`. La infraestructura ya existe: `getColorForValue` (función pura), `getUmbralesColor` (lectura de DB), y `getAccessibilityIndicator` (mapeo color→icono). El trabajo consiste en conectar estas piezas al renderizado de celdas, agregar clases CSS con tintes de fondo al 15% de opacidad, e incluir indicadores de accesibilidad (iconos + aria-labels) en cada celda coloreada.

**Decisiones clave:**
- Reutilizar las funciones puras existentes en `calificacionesSpreadsheetService.js` sin modificarlas
- Cargar umbrales una vez al montar el componente (con `getUmbralesColor`)
- Aplicar color tanto a celdas de calificación individuales como a celdas de promedio
- Usar CSS Modules para las clases de color, manteniendo la convención del proyecto
- Indicadores de accesibilidad como `<span>` posicionados dentro de cada celda

## Architecture

```mermaid
flowchart TD
    subgraph Config["Centro de Configuración"]
        UI[SeccionUmbral] --> DB[(Dexie: configuracion)]
    end

    subgraph Spreadsheet["GradeSpreadsheet"]
        Mount[useEffect - mount] -->|getUmbralesColor| DB
        Mount --> State[umbrales state]
        State --> Render[Render celdas]
        CellValue[getCellValue] --> ColorFn[getColorForValue]
        State --> ColorFn
        ColorFn --> CSSClass[CSS class: verde|amarillo|rojo|neutro]
        ColorFn --> A11yFn[getAccessibilityIndicator]
        A11yFn --> Icon[Icono ✓ — ▼]
        A11yFn --> AriaLabel[aria-label]
    end

    CSSClass --> TD[<td> con tinte de fondo]
    Icon --> TD
    AriaLabel --> TD
```

**Flujo de datos:**
1. Al montar `GradeSpreadsheet`, se llama `getUmbralesColor()` que lee de `db.configuracion`
2. Los umbrales se guardan en estado local (`useState`)
3. Al renderizar cada celda, se obtiene el valor numérico y se pasa a `getColorForValue(value, umbrales)`
4. El color retornado determina la clase CSS (`styles.semaforoVerde`, etc.) y el indicador de accesibilidad
5. La misma lógica se aplica a celdas de promedio (fila, columna, general)

## Components and Interfaces

### Modificaciones a GradeSpreadsheet.jsx

```javascript
// Nuevos imports
import { getColorForValue, getUmbralesColor, getAccessibilityIndicator } from '../../services/calificacionesSpreadsheetService.js';

// Nuevo estado
const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });

// Carga de umbrales al montar (dentro del useEffect existente de loadData)
useEffect(() => {
  async function loadUmbrales() {
    const u = await getUmbralesColor();
    setUmbrales(u);
  }
  loadUmbrales();
}, []);
```

### Función helper para renderizar celda con semáforo

```javascript
/**
 * Obtiene las props de semáforo para una celda dada su valor numérico.
 * @param {string} rawValue - Valor crudo de la celda (string del input)
 * @param {{ verde: number, amarillo: number }} umbrales
 * @returns {{ colorClass: string, indicator: { icon: string|null, label: string } }}
 */
function getSemaforoProps(rawValue, umbrales) {
  const numVal = rawValue !== '' ? Number(rawValue) : null;
  const value = (numVal !== null && !isNaN(numVal)) ? numVal : null;
  const color = getColorForValue(value, umbrales);
  const indicator = getAccessibilityIndicator(color);
  return { color, colorClass: styles[`semaforo_${color}`] || '', indicator };
}
```

### Renderizado de celda de calificación (modificado)

```jsx
<td
  key={ev.id}
  className={`${styles.gradeCell} ${isEdited ? styles.editedCell : ''} ${isInvalid ? styles.invalidCell : ''} ${semaforoProps.colorClass}`}
>
  <input
    type="number"
    min={LIMITS.MIN_GRADE}
    max={LIMITS.MAX_GRADE}
    step="0.1"
    value={value}
    onChange={(e) => handleCellChange(student.id, ev.id, e.target.value)}
    className={styles.cellInput}
    aria-label={`Calificación de ${student.nombreCompleto} en ${ev.nombre}: ${value || 'sin valor'}${semaforoProps.indicator.label ? `, ${semaforoProps.indicator.label}` : ''}`}
  />
  {semaforoProps.indicator.icon && (
    <span className={styles.semaforoIndicator} aria-hidden="true">
      {semaforoProps.indicator.icon}
    </span>
  )}
</td>
```

### Renderizado de celdas de promedio (modificado)

```jsx
{/* Promedio por fila (estudiante) */}
<td className={`${styles.promedioCell} ${styles[`semaforo_${getColorForValue(avg, umbrales)}`]}`}>
  {avg !== null ? avg : '—'}
  {avg !== null && getAccessibilityIndicator(getColorForValue(avg, umbrales)).icon && (
    <span className={styles.semaforoIndicator} aria-hidden="true">
      {getAccessibilityIndicator(getColorForValue(avg, umbrales)).icon}
    </span>
  )}
</td>

{/* Promedios por columna y general — misma lógica */}
```

### Interfaces de funciones existentes (sin modificar)

| Función | Signature | Retorno |
|---------|-----------|---------|
| `getColorForValue` | `(value: number\|null, umbrales: {verde, amarillo}) → string` | `'verde'\|'amarillo'\|'rojo'\|'neutro'` |
| `getUmbralesColor` | `() → Promise<{verde: number, amarillo: number}>` | Defaults: `{verde: 8, amarillo: 6}` |
| `getAccessibilityIndicator` | `(color: string) → {icon: string\|null, label: string}` | Mapeo fijo |

## Data Models

### Estado del componente (adiciones)

```javascript
// Nuevo estado en GradeSpreadsheet
const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 });
```

### Modelo de Tabla_Configuracion (existente, sin cambios)

```
db.configuracion: { clave: string (PK), valor: any }
// Registros relevantes:
// { clave: 'umbral_verde', valor: 8 }
// { clave: 'umbral_amarillo', valor: 6 }
```

### Clases CSS de semáforo (nuevas en GradeSpreadsheet.module.css)

```css
/* Tintes de fondo — 15% opacidad */
.semaforo_verde {
  background-color: rgba(22, 163, 74, 0.15);  /* #16A34A */
}

.semaforo_amarillo {
  background-color: rgba(233, 154, 30, 0.15); /* #E99A1E */
}

.semaforo_rojo {
  background-color: rgba(220, 38, 38, 0.15);  /* #DC2626 */
}

.semaforo_neutro {
  /* Sin background adicional */
}

/* Indicador de accesibilidad */
.semaforoIndicator {
  position: absolute;
  top: 2px;
  right: 2px;
  font-size: 10px;
  line-height: 1;
  opacity: 0.7;
  pointer-events: none;
  user-select: none;
}

/* La celda necesita position relative para el indicador */
.gradeCell {
  position: relative;
}

/* Focus no oculta el tinte */
.gradeCell .cellInput:focus {
  background: rgba(255, 255, 255, 0.6); /* semi-transparente para dejar ver tinte */
}
```

### Estilos responsive (mobile ≤ 768px)

```css
@media (max-width: 768px) {
  .semaforoIndicator {
    font-size: 10px; /* mínimo 10px */
    top: 1px;
    right: 1px;
  }

  .semaforo_verde,
  .semaforo_amarillo,
  .semaforo_rojo {
    /* Mantener opacidad ≥ 12% en mobile */
    /* Los valores base (15%) ya cumplen, no se reducen */
  }
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Clasificación correcta de color por rango

*For any* numeric value in [0, 10] and *for any* valid threshold pair where `umbralVerde > umbralAmarillo` (both in [0, 10]), `getColorForValue(value, {verde: umbralVerde, amarillo: umbralAmarillo})` SHALL return:
- `'verde'` if value ≥ umbralVerde
- `'amarillo'` if umbralAmarillo ≤ value < umbralVerde
- `'rojo'` if value < umbralAmarillo

**Validates: Requirements 2.1, 2.2, 2.3, 7.1, 7.2, 7.3**

### Property 2: Exhaustividad y determinismo del output

*For any* input (numeric value in [0, 10], null, or undefined) and *for any* valid threshold pair, `getColorForValue` SHALL always return exactly one value from the set `{'verde', 'amarillo', 'rojo', 'neutro'}`, and calling it multiple times with the same inputs SHALL produce the same result.

**Validates: Requirements 2.4, 7.4, 7.5**

### Property 3: Coherencia del indicador de accesibilidad con el color

*For any* numeric value in [0, 10] and *for any* valid threshold pair, the composition `getAccessibilityIndicator(getColorForValue(value, umbrales))` SHALL return:
- `{icon: '✓', label: 'dominio'}` when color is `'verde'`
- `{icon: '—', label: 'en desarrollo'}` when color is `'amarillo'`
- `{icon: '▼', label: 'requiere apoyo'}` when color is `'rojo'`

And for null/undefined values, SHALL return `{icon: null, label: ''}`.

**Validates: Requirements 4.1, 4.2, 4.3**

## Error Handling

| Escenario | Comportamiento |
|-----------|---------------|
| `getUmbralesColor()` falla (Dexie error) | Usar defaults `{verde: 8, amarillo: 6}` — ya implementado en la función |
| `umbralVerde <= umbralAmarillo` (configuración inválida) | `getColorForValue` sigue funcionando correctamente con la lógica de rangos; la validación está en `SeccionUmbral` al guardar |
| Valor de celda es string no parseable | `Number(value)` retorna `NaN`, se trata como `null` → color `'neutro'` |
| Valor fuera de rango [0, 10] | La función igual clasifica (por diseño no limita rango), pero la UI ya previene con `min`/`max` en el input |

## Testing Strategy

### Property-Based Tests (fast-check)

La función `getColorForValue` es pura y opera sobre un espacio de inputs bien definido, ideal para PBT.

**Configuración:**
- Biblioteca: `fast-check` 4
- Runner: Vitest
- Mínimo 100 iteraciones por propiedad
- Archivo: `src/services/__tests__/calificacionesSpreadsheet.property.test.js`

**Generadores:**
- `validValue`: `fc.double({ min: 0, max: 10, noNaN: true })` redondeado a 1 decimal
- `validThresholds`: `fc.record({ verde: fc.double({min: 0.1, max: 10}), amarillo: fc.double({min: 0, max: 9.9}) }).filter(u => u.verde > u.amarillo)` — ambos redondeados a 1 decimal
- `nullishValue`: `fc.constantFrom(null, undefined)`

**Tests:**
1. **Property 1**: Tag: `Feature: semaforo-calificaciones, Property 1: Clasificación correcta de color por rango`
2. **Property 2**: Tag: `Feature: semaforo-calificaciones, Property 2: Exhaustividad y determinismo del output`
3. **Property 3**: Tag: `Feature: semaforo-calificaciones, Property 3: Coherencia del indicador de accesibilidad con el color`

### Unit Tests (ejemplo y edge cases)

**Archivo:** `src/services/__tests__/calificacionesSpreadsheet.test.js` (existente o nuevo)

- Ejemplo: `getColorForValue(9, {verde: 8, amarillo: 6})` → `'verde'`
- Ejemplo: `getColorForValue(7, {verde: 8, amarillo: 6})` → `'amarillo'`
- Ejemplo: `getColorForValue(4, {verde: 8, amarillo: 6})` → `'rojo'`
- Ejemplo: `getColorForValue(null, {verde: 8, amarillo: 6})` → `'neutro'`
- Edge: valor exacto en umbral (`getColorForValue(8, {verde: 8, amarillo: 6})` → `'verde'`)
- Edge: valor exacto en umbral amarillo (`getColorForValue(6, {verde: 8, amarillo: 6})` → `'amarillo'`)
- Edge: valor 0 (`getColorForValue(0, {verde: 8, amarillo: 6})` → `'rojo'`)
- Edge: valor 10 (`getColorForValue(10, {verde: 8, amarillo: 6})` → `'verde'`)

### Integration Tests (componente)

**Archivo:** `src/components/grades/__tests__/GradeSpreadsheet.semaforo.test.jsx`

- Mount con umbrales en DB → verificar clases CSS aplicadas
- Mount sin configuración → verificar defaults
- Celda con valor → verificar que indicador de accesibilidad aparece
- Celda vacía → verificar que NO aparece indicador
- Celda de promedio → verificar que se colorea
- Editar celda → verificar que color se actualiza en tiempo real
