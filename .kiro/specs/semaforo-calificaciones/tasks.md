# Implementation Plan: Semáforo de Calificaciones

## Overview

Integrar el sistema de coloreo visual por semáforo en el componente `GradeSpreadsheet`. Las funciones puras (`getColorForValue`, `getUmbralesColor`, `getAccessibilityIndicator`) ya existen en `calificacionesSpreadsheetService.js`. El trabajo consiste en: agregar clases CSS de tinte de fondo, conectar la lógica de color al renderizado de celdas (individuales y promedios), incluir indicadores de accesibilidad (iconos + aria-labels), y escribir property-based tests para validar las propiedades de correctitud.

## Tasks

- [x] 1. Agregar clases CSS de semáforo al módulo de estilos
  - [x] 1.1 Crear clases de tinte de fondo y el indicador de accesibilidad en GradeSpreadsheet.module.css
    - Agregar las clases `.semaforo_verde`, `.semaforo_amarillo`, `.semaforo_rojo`, `.semaforo_neutro` con `background-color: rgba(...)` al 15% de opacidad
    - Agregar la clase `.semaforoIndicator` posicionada absolutamente (top-right, 10px, opacity 0.7, pointer-events none)
    - Agregar `position: relative` a `.gradeCell` para que el indicador se posicione correctamente
    - Ajustar `.cellInput:focus` para usar fondo semi-transparente que deje ver el tinte
    - Agregar media query `@media (max-width: 768px)` para mantener el indicador visible (mínimo 10px) y no reducir opacidad por debajo de 12%
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.3, 6.1, 6.2, 6.3_

- [x] 2. Conectar lógica de semáforo al renderizado de celdas de calificación
  - [x] 2.1 Cargar umbrales y crear helper `getSemaforoProps` en GradeSpreadsheet.jsx
    - Importar `getColorForValue`, `getUmbralesColor`, `getAccessibilityIndicator` desde `calificacionesSpreadsheetService.js`
    - Agregar estado `const [umbrales, setUmbrales] = useState({ verde: 8, amarillo: 6 })`
    - Agregar `useEffect` que llame `getUmbralesColor()` al montar y guarde resultado en estado
    - Crear función helper `getSemaforoProps(rawValue, umbrales)` que retorne `{ color, colorClass, indicator }`
    - _Requirements: 1.1, 1.2, 7.1, 7.2, 7.3, 7.4_

  - [x] 2.2 Aplicar clases CSS e indicador de accesibilidad a celdas de calificación individuales
    - En el loop de renderizado de celdas, llamar `getSemaforoProps(value, umbrales)` para obtener la clase CSS
    - Agregar `semaforoProps.colorClass` al `className` del `<td>`
    - Renderizar `<span className={styles.semaforoIndicator}>` con el icono cuando `indicator.icon` no es null
    - Actualizar el `aria-label` del input para incluir el nivel de desempeño (dominio, en desarrollo, requiere apoyo)
    - El color se actualiza en tiempo real conforme el docente edita (ya que usa `getCellValue` reactivo)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 4.1, 4.2, 4.3_

  - [x] 2.3 Aplicar semáforo a celdas de promedio (fila, columna, general)
    - En la celda de promedio por estudiante (`promediosFila`), aplicar `getColorForValue(avg, umbrales)` para determinar clase CSS
    - Renderizar indicador de accesibilidad en celdas de promedio por fila
    - En la fila de promedios por columna (`promediosColumna`), aplicar la misma lógica
    - En la celda de promedio general del grupo, aplicar la misma lógica
    - _Requirements: 5.1, 5.2, 5.3_

- [x] 3. Checkpoint - Verificar integración visual
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Property-based tests para funciones puras del semáforo
  - [x]* 4.1 Write property test: Clasificación correcta de color por rango
    - **Property 1: Clasificación correcta de color por rango**
    - Crear archivo `src/services/__tests__/calificacionesSpreadsheet.property.test.js`
    - Usar generadores: `fc.double({ min: 0, max: 10, noNaN: true })` para valores, `fc.record(...)` filtrado para umbrales válidos (verde > amarillo)
    - Verificar que `getColorForValue` retorna 'verde' si value ≥ umbralVerde, 'amarillo' si umbralAmarillo ≤ value < umbralVerde, 'rojo' si value < umbralAmarillo
    - Mínimo 100 iteraciones
    - **Validates: Requirements 2.1, 2.2, 2.3, 7.1, 7.2, 7.3**

  - [x]* 4.2 Write property test: Exhaustividad y determinismo del output
    - **Property 2: Exhaustividad y determinismo del output**
    - Verificar que para cualquier input (numérico en [0,10], null, undefined) y umbrales válidos, `getColorForValue` retorna exactamente un valor del set {'verde', 'amarillo', 'rojo', 'neutro'}
    - Verificar idempotencia: llamar dos veces con mismos inputs produce el mismo resultado
    - Mínimo 100 iteraciones
    - **Validates: Requirements 2.4, 7.4, 7.5**

  - [x]* 4.3 Write property test: Coherencia del indicador de accesibilidad con el color
    - **Property 3: Coherencia del indicador de accesibilidad con el color**
    - Verificar que `getAccessibilityIndicator(getColorForValue(value, umbrales))` retorna el icono y label correctos según el color: ✓/dominio para verde, —/en desarrollo para amarillo, ▼/requiere apoyo para rojo, null/'' para neutro
    - Mínimo 100 iteraciones
    - **Validates: Requirements 4.1, 4.2, 4.3**

- [x] 5. Unit tests para funciones puras y edge cases
  - [x]* 5.1 Write unit tests para getColorForValue y getAccessibilityIndicator
    - Crear o extender `src/services/__tests__/calificacionesSpreadsheet.test.js`
    - Test ejemplos: valor 9 → verde, valor 7 → amarillo, valor 4 → rojo, null → neutro
    - Test edge cases: valor exacto en umbral verde (8 → verde), valor exacto en umbral amarillo (6 → amarillo), valor 0 → rojo, valor 10 → verde
    - Test `getAccessibilityIndicator` para cada color y para 'neutro'
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 4.1, 4.2, 4.3_

- [x] 6. Final checkpoint - Verificar que todo funciona
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- Las funciones puras `getColorForValue`, `getUmbralesColor`, y `getAccessibilityIndicator` ya existen y NO se modifican
- El coloreo se aplica en tiempo real porque el renderizado usa valores reactivos de `getCellValue` y `editedCells`
- Los defaults de umbrales (8, 6) ya están manejados dentro de `getUmbralesColor()`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "5.1"] }
  ]
}
```
