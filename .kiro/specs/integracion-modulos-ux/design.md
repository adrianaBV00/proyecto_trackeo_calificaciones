# Design Document: Integración Módulos UX

## Overview

Este diseño describe las mejoras de integración UX entre Configuración, Calificaciones Spreadsheet y Reportes. El objetivo principal es transformar estos módulos de pantallas aisladas en un flujo cohesivo que maximice la velocidad de captura del docente y ofrezca navegación cruzada entre ellos.

### Decisiones de diseño clave

1. **Extensión del hook existente**: Se extiende `useCalificacionesSpreadsheet` con filtro de periodo, modo captura rápida y navegación por teclado en lugar de crear hooks nuevos separados — mantiene la cohesión del estado del spreadsheet.
2. **Servicio de navegación por teclado como lógica pura**: La función `findNextEmptyCell` y `moveWithinRow` se implementan como funciones puras en el servicio, separadas de los event handlers del componente, para facilitar testing con fast-check.
3. **Deep-link via query parameters**: Se usa React Router's `useSearchParams` para leer filtros iniciales de la URL al montar el spreadsheet. La construcción del link es una función pura exportable.
4. **PDF con jsPDF + jspdf-autotable**: Se reutiliza el stack de PDF existente del proyecto (ya usado en Reportes) para generar el concentrado desde el spreadsheet.
5. **Accesibilidad con iconos inline**: Los indicadores de daltonismo se implementan como `<span>` con `aria-hidden="true"` dentro de la celda, complementados con un `aria-label` descriptivo en el contenedor.
6. **CSS Modules con media queries**: El layout responsive 2×2 se resuelve con `@media` queries en el archivo `.module.css` existente de CalificacionesFilters, sin JavaScript adicional.
7. **localStorage para estado de sesión**: El modo captura rápida persiste en `localStorage` bajo una clave específica para no depender de IndexedDB para preferencias efímeras de UI.

## Architecture

```mermaid
graph TD
    subgraph "CalificacionesScreen (Pantalla)"
        CS[CalificacionesScreen]
        CS --> CF[CalificacionesFilters]
        CS --> CSC[CalificacionesSortControls]
        CS --> QCT[QuickCaptureToggle]
        CS --> EPB[ExportPDFButton]
        CS --> CT[CalificacionesTable]
        CT --> CH[ColumnHeader + ProgressIndicator]
        CT --> CC[CalificacionesCell + AccessibilityIcon]
    end

    subgraph "ReportesScreen (Pantalla)"
        RS[ReportesScreen]
        RS --> DL[DeepLink "Ver calificaciones"]
    end

    subgraph "ConfiguraciónScreen"
        CCS[CentroConfiguracionScreen]
        CCS --> SU[SeccionUmbral + CellPreview]
    end

    subgraph "Hooks"
        H1[useCalificacionesSpreadsheet - extendido]
        H2[useKeyboardNavigation - nuevo]
        H3[useReportes - existente]
    end

    subgraph "Servicios (Lógica pura)"
        S1[calificacionesSpreadsheetService - extendido]
        S2[spreadsheetNavigationService - nuevo]
        S3[spreadsheetPDFService - nuevo]
        S4[deepLinkService - nuevo]
    end

    subgraph "Base de datos (Dexie)"
        DB[(IndexedDB)]
        DB --- PG[periodosGlobales]
        DB --- EV[evaluaciones.periodoId]
        DB --- EST[estudiantes.numLista]
        DB --- CONF[configuracion]
    end

    CS --> H1
    CS --> H2
    RS --> H3
    H1 --> S1
    H1 --> S4
    H2 --> S2
    EPB --> S3
    S1 --> DB
    DL --> S4
```

### Flujo de navegación cruzada

```mermaid
sequenceDiagram
    participant R as ReportesScreen
    participant Router as React Router
    participant S as CalificacionesScreen

    R->>R: Docente ve reporte con grupo+periodo
    R->>R: Click "Ver calificaciones"
    R->>Router: navigate(/calificaciones-spreadsheet?grupoId=X&periodoId=Y)
    Router->>S: Renderiza con searchParams
    S->>S: useSearchParams() extrae filtros
    S->>S: Aplica filtros al hook
    S->>S: Muestra datos filtrados
```

## Components and Interfaces

### Componentes nuevos

| Componente | Archivo | Propósito |
|---|---|---|
| `QuickCaptureToggle` | `src/components/grades/QuickCaptureToggle.jsx` | Toggle para activar/desactivar modo captura rápida |
| `ColumnProgressIndicator` | `src/components/grades/ColumnProgressIndicator.jsx` | Muestra "N/M" en header de columna con estilo completo |
| `CellAccessibilityIcon` | `src/components/grades/CellAccessibilityIcon.jsx` | Icono sutil (✓/—/▼) por nivel de desempeño |
| `UmbralCellPreview` | `src/components/configuracion/UmbralCellPreview.jsx` | Mini-preview de 5 celdas simuladas en SeccionUmbral |

### Componentes modificados

| Componente | Modificación |
|---|---|
| `CalificacionesFilters` | Agregar selector de periodo (5° filtro), actualizar CSS para layout 2×2 en tablet |
| `CalificacionesSortControls` | Agregar opción "N° Lista", cambiar default a numLista |
| `CalificacionesCell` | Soportar single-click (prop `quickCapture`), agregar `CellAccessibilityIcon`, emitir eventos de teclado Tab/Shift+Tab |
| `CalificacionesTable` | Integrar `ColumnProgressIndicator` en headers, gestionar refs de celdas para navegación |
| `CalificacionesScreen` | Agregar `QuickCaptureToggle`, `ExportPDFButton`, leer searchParams, orquestar navegación por teclado |
| `SeccionUmbral` | Agregar `UmbralCellPreview` debajo de la vista previa de bandas |
| `ReportesScreen` | Agregar enlace "Ver calificaciones" con deep-link |

### Hooks

```javascript
// src/hooks/useKeyboardNavigation.js
/**
 * Hook para gestionar navegación por teclado en el grid de calificaciones.
 * @param {{ students: Array, evaluations: Array, gradesMap: Object, quickCapture: boolean }} gridState
 * @returns {{
 *   focusedCell: { row: number, col: number } | null,
 *   setFocusedCell: Function,
 *   handleCellKeyDown: (e: KeyboardEvent, row: number, col: number) => void,
 *   handleCellSaved: (row: number, col: number) => void,
 *   columnComplete: boolean
 * }}
 */
export function useKeyboardNavigation(gridState) {}
```

### Servicios nuevos

```javascript
// src/services/spreadsheetNavigationService.js

/**
 * Encuentra la siguiente celda vacía en una columna, comenzando desde la fila dada.
 * @param {Object} gradesMap - Mapa de calificaciones { `${studentId}_${evalId}`: grade }
 * @param {Array<string>} studentIds - IDs de estudiantes ordenados como se muestran
 * @param {string} evaluationId - ID de la evaluación (columna)
 * @param {number} currentRow - Fila actual (índice 0-based)
 * @returns {number | null} Índice de la siguiente fila vacía, o null si columna completa
 */
export function findNextEmptyInColumn(gradesMap, studentIds, evaluationId, currentRow) {}

/**
 * Calcula la posición destino al presionar Tab o Shift+Tab.
 * @param {number} currentCol - Columna actual
 * @param {number} totalCols - Total de columnas
 * @param {'forward' | 'backward'} direction - Dirección de movimiento
 * @returns {number | null} Nueva columna o null si ya está en el borde
 */
export function moveWithinRow(currentCol, totalCols, direction) {}

/**
 * Calcula el progreso de captura para una columna.
 * @param {Object} gradesMap - Mapa de calificaciones
 * @param {Array<string>} studentIds - IDs de estudiantes visibles
 * @param {string} evaluationId - ID de la evaluación
 * @returns {{ captured: number, total: number, isComplete: boolean }}
 */
export function calculateColumnProgress(gradesMap, studentIds, evaluationId) {}
```

```javascript
// src/services/spreadsheetPDFService.js

/**
 * Genera un PDF concentrado del spreadsheet actual.
 * @param {{
 *   students: Array<{ id: string, nombreCompleto: string }>,
 *   evaluations: Array<{ id: string, nombre: string }>,
 *   gradesMap: Object,
 *   umbrales: { verde: number, amarillo: number },
 *   metadata: { grupo: string, periodo?: string, asignatura?: string, fecha: string }
 * }} data
 * @returns {Blob} PDF blob para descarga
 */
export function generateSpreadsheetPDF(data) {}

/**
 * Calcula el promedio de un estudiante sobre las evaluaciones visibles.
 * Ignora celdas sin calificación (null/undefined).
 * @param {Object} gradesMap - Mapa de calificaciones
 * @param {string} studentId - ID del estudiante
 * @param {Array<string>} evaluationIds - IDs de evaluaciones visibles
 * @returns {number | null} Promedio o null si no hay calificaciones
 */
export function calculateStudentAverage(gradesMap, studentId, evaluationIds) {}
```

```javascript
// src/services/deepLinkService.js

/**
 * Construye la URL del spreadsheet con query parameters de filtros.
 * Solo incluye parámetros con valor no vacío.
 * @param {{ grupoId?: string, asignaturaId?: string, periodoId?: string }} filters
 * @returns {string} Path con query string, e.g. "/calificaciones-spreadsheet?grupoId=abc&periodoId=1"
 */
export function buildSpreadsheetLink(filters) {}

/**
 * Parsea query parameters de la URL a un objeto de filtros.
 * @param {URLSearchParams} searchParams
 * @returns {{ grupoId?: string, asignaturaId?: string, periodoId?: string }}
 */
export function parseSpreadsheetParams(searchParams) {}
```

### Extensiones al servicio existente

```javascript
// calificacionesSpreadsheetService.js — funciones nuevas

/**
 * Filtra evaluaciones por periodoId.
 * Si periodoId es vacío/null/undefined, retorna todas las evaluaciones sin filtrar.
 * @param {Array} evaluations - Lista de evaluaciones
 * @param {string|null} periodoId - ID del periodo a filtrar
 * @returns {Array} Evaluaciones filtradas
 */
export function filterEvaluationsByPeriodo(evaluations, periodoId) {}

/**
 * Ordena estudiantes por numLista (ascendente). Estudiantes sin numLista van al final.
 * @param {Array} students - Lista de estudiantes con campo `numLista`
 * @param {'asc'|'desc'} direction - Dirección de ordenamiento
 * @returns {Array} Lista ordenada
 */
export function sortStudentsByNumLista(students, direction) {}

/**
 * Determina el icono de accesibilidad según el color de la celda.
 * @param {'verde'|'amarillo'|'rojo'|'neutro'} color
 * @returns {{ icon: string|null, label: string }}
 *   - verde → { icon: '✓', label: 'dominio' }
 *   - amarillo → { icon: '—', label: 'en desarrollo' }
 *   - rojo → { icon: '▼', label: 'requiere apoyo' }
 *   - neutro → { icon: null, label: '' }
 */
export function getAccessibilityIndicator(color) {}
```

## Data Models

### Sin cambios al schema de Dexie

No se requieren nuevas tablas ni migraciones. Todas las funcionalidades se apoyan en tablas existentes:

- **periodosGlobales**: Ya contiene `id, cicloEscolarId, nombre, fechaInicio, fechaFin` — se usa para poblar el filtro de periodo
- **evaluaciones**: Ya tiene campo `periodoId` (agregado en version 3) — se usa para filtrar por periodo
- **estudiantes**: Ya tiene campo `numLista` (alias `numeroDeLista`) — se usa para ordenamiento
- **configuracion**: Ya almacena `umbral_verde` y `umbral_amarillo` — se reutiliza para preview
- **calificaciones**: Ya tiene índice `[evaluacionId+estudianteId]` — eficiente para calcular progreso

### Estado local (no persistido en DB)

```javascript
// Nuevo estado en useCalificacionesSpreadsheet
{
  filters: {
    grupoId: string,
    asignaturaId: string,
    areaId: string,
    temaId: string,
    periodoId: string       // ← NUEVO: filtro de periodo
  },
  sortConfig: {
    field: 'numLista' | 'fecha' | 'nombre' | 'tareaFinalizada',  // ← NUEVO default: 'numLista'
    direction: 'asc' | 'desc'
  },
  quickCapture: boolean     // ← NUEVO: persistido en localStorage
}

// Estado en useKeyboardNavigation
{
  focusedCell: { row: number, col: number } | null,
  columnComplete: boolean   // Feedback visual cuando columna está llena
}
```

### localStorage keys

| Clave | Tipo | Propósito |
|---|---|---|
| `trackeo_quickCapture` | `"true" \| "false"` | Persistir estado del modo captura rápida entre sesiones |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Period filter correctness

*For any* array of evaluations with various `periodoId` values and *for any* selected `periodoId`, the `filterEvaluationsByPeriodo` function should return only evaluations whose `periodoId` matches the selected value. When `periodoId` is empty/null/undefined, it should return all evaluations unfiltered.

**Validates: Requirements 1.2, 1.3**

### Property 2: Find next empty cell in column

*For any* grid state (gradesMap, ordered studentIds, evaluationId) and *for any* current row position, the `findNextEmptyInColumn` function should return the index of the first student below `currentRow` (wrapping around if needed) for whom no grade exists in `gradesMap` for that evaluation. If all cells are filled, it should return null.

**Validates: Requirements 2.1, 2.4**

### Property 3: Tab navigation within row

*For any* grid with `totalCols` columns and *for any* `currentCol` position: `moveWithinRow(currentCol, totalCols, 'forward')` should return `currentCol + 1` if `currentCol < totalCols - 1`, otherwise null. `moveWithinRow(currentCol, totalCols, 'backward')` should return `currentCol - 1` if `currentCol > 0`, otherwise null.

**Validates: Requirements 2.2, 2.3, 2.5**

### Property 4: Column progress calculation

*For any* array of studentIds, evaluationId, and gradesMap where some cells are filled and some are empty, `calculateColumnProgress` should return `{ captured: N, total: M, isComplete: N === M }` where N is the count of students that have a grade entry in gradesMap for that evaluationId, and M is the total number of studentIds.

**Validates: Requirements 4.1, 4.3**

### Property 5: Sort by numLista with nulls-last

*For any* array of student objects with numeric or null `numLista` fields, `sortStudentsByNumLista(students, 'asc')` should produce an array where: (a) all students with non-null numLista appear before those with null numLista, and (b) students with non-null numLista are in ascending numeric order.

**Validates: Requirements 5.3, 5.4**

### Property 6: Preview cells color mapping with dynamic thresholds

*For any* valid umbrales pair (verde > amarillo, both in [0, 10]), applying `getColorForValue` to each of the fixed values [2, 5, 6, 8, 10] should produce colors consistent with the threshold rules: value >= verde → 'verde', value >= amarillo → 'amarillo', otherwise → 'rojo'. When umbrales are invalid (verde <= amarillo), all cells should map to 'neutro'.

**Validates: Requirements 6.2, 6.4**

### Property 7: Student average calculation

*For any* student and array of evaluationIds, `calculateStudentAverage` should return the arithmetic mean of all non-null grade values in gradesMap for that student. If all grades are null (no grades captured), it should return null.

**Validates: Requirements 7.4**

### Property 8: Accessibility icon and aria-label consistency

*For any* numeric grade value in [0, 10] and *for any* valid umbrales, the `getAccessibilityIndicator(getColorForValue(value, umbrales))` should return an icon ('✓', '—', or '▼') and label ('dominio', 'en desarrollo', 'requiere apoyo') that is consistent with the color. For null values (neutro), icon should be null and label empty.

**Validates: Requirements 9.1, 9.3, 9.4**

### Property 9: Deep-link URL round-trip

*For any* filter object with non-empty string values for grupoId, asignaturaId, and periodoId, `parseSpreadsheetParams(new URLSearchParams(buildSpreadsheetLink(filters).split('?')[1]))` should produce a filter object equivalent to the original. Empty/missing values should not appear in the URL and should parse back as undefined.

**Validates: Requirements 10.2, 10.3**

## Error Handling

### Estrategia general

- Los errores de navegación por teclado son silenciosos (no-op si no hay celda destino).
- Los errores de generación PDF muestran un toast de error al usuario.
- Los filtros desde URL con IDs inexistentes se ignoran silenciosamente (fallback a valor vacío).
- Los errores de localStorage (modo privado) no impiden el funcionamiento — el toggle funciona sin persistencia.

### Tabla de errores

| Contexto | Error | Comportamiento |
|---|---|---|
| Filtro periodo | No hay periodos configurados | Selector muestra solo opción "Todos" |
| Filtro periodo | periodoId inválido en URL | Se ignora, se usa "Todos" |
| Navegación teclado | Columna completa (sin celdas vacías) | Flash visual en header de columna, foco se queda |
| Modo captura rápida | localStorage no disponible | Toggle funciona en memoria sin persistir |
| Exportar PDF | Sin calificaciones | Botón deshabilitado, tooltip explica |
| Exportar PDF | Error en jsPDF | Toast: "No se pudo generar el PDF. Intenta de nuevo." |
| Deep-link | grupoId no existe en DB | Se ignora, spreadsheet carga sin filtro de grupo |
| Deep-link | periodoId no existe en periodosGlobales | Se ignora, se muestra "Todos" |
| Ordenamiento numLista | Estudiantes sin numLista | Se colocan al final con indicador visual "—" |
| Preview umbrales | Valores inválidos (verde <= amarillo) | Celdas preview en color neutro (gris) |

### Recuperación ante fallos

- La generación de PDF es una operación cliente-side sin efecto en datos — si falla, el usuario simplemente reintenta.
- La navegación por teclado no modifica datos — solo mueve foco.
- El deep-link es graceful degradation: si los params no son válidos, el spreadsheet carga en estado normal.

## Testing Strategy

### Property-Based Testing (fast-check)

Se utiliza **fast-check** para validar las 9 propiedades de correctness. Cada test ejecuta un mínimo de **100 iteraciones**.

**Archivos de test:**

| Archivo | Propiedades |
|---|---|
| `src/services/calificacionesSpreadsheetService.test.js` | P1 (periodo filter), P5 (numLista sort), P6 (preview colors), P8 (accessibility) |
| `src/services/spreadsheetNavigationService.test.js` | P2 (next empty cell), P3 (tab navigation), P4 (column progress) |
| `src/services/spreadsheetPDFService.test.js` | P7 (student average) |
| `src/services/deepLinkService.test.js` | P9 (URL round-trip) |

**Formato de tag:**
```javascript
// Feature: integracion-modulos-ux, Property 1: Period filter correctness
```

**Generadores custom (fast-check):**
```javascript
// Generador de evaluaciones con periodoId aleatorio
const evaluationArb = fc.record({
  id: fc.uuid(),
  temaId: fc.uuid(),
  nombre: fc.string({ minLength: 1, maxLength: 50 }),
  fecha: fc.date().map(d => d.toISOString().slice(0, 10)),
  periodoId: fc.oneof(fc.uuid(), fc.constant(null))
});

// Generador de estudiantes con numLista opcional
const studentArb = fc.record({
  id: fc.uuid(),
  nombreCompleto: fc.string({ minLength: 2, maxLength: 80 }),
  numLista: fc.oneof(fc.integer({ min: 1, max: 60 }), fc.constant(null))
});

// Generador de umbrales válidos
const umbralesArb = fc.tuple(
  fc.float({ min: 0, max: 10, noNaN: true }),
  fc.float({ min: 0, max: 10, noNaN: true })
).filter(([v, a]) => v > a)
 .map(([v, a]) => ({ verde: v, amarillo: a }));
```

### Unit Tests (example-based)

- Verificar que selector de periodo aparece en CalificacionesFilters (Req 1.1)
- Verificar que periodo persiste al cambiar grupo (Req 1.5)
- Verificar toggle QuickCaptureToggle se renderiza y cambia estado (Req 3.1, 3.2)
- Verificar single-click activa edición en modo captura rápida (Req 3.2)
- Verificar double-click es necesario cuando modo está inactivo (Req 3.4)
- Verificar localStorage persiste quickCapture (Req 3.5)
- Verificar progreso se actualiza al guardar calificación (Req 4.2)
- Verificar estilo "completo" cuando N=M (Req 4.3)
- Verificar "N° Lista" como opción y default en sort controls (Req 5.1, 5.2)
- Verificar 5 celdas preview con valores 2,5,6,8,10 en SeccionUmbral (Req 6.1)
- Verificar botón "Exportar PDF" existe y se deshabilita sin datos (Req 7.1, 7.6)
- Verificar layout 2×2 en viewport 768-1279px (Req 8.1, 8.2, 8.3)
- Verificar iconos con opacidad 0.6 (Req 9.2)
- Verificar enlace "Ver calificaciones" en Reportes (Req 10.1)

### Integration Tests

- Flujo completo: seleccionar periodo → verificar evaluaciones filtradas desde DB (Req 1.2)
- Flujo completo: deep-link desde Reportes → spreadsheet carga con filtros (Req 10.2, 10.3, 10.4)
- Flujo completo: exportar PDF → verificar blob generado con jsPDF (Req 7.2, 7.3)
- Navegación: Enter guarda y avanza a siguiente vacía en columna (Req 2.1, 3.3)
- Deep-link con ID inexistente → fallback a defaults (Req 10.5)

### Cobertura esperada

| Tipo de test | Cantidad aprox. | Propósito |
|---|---|---|
| Property-based | 9 propiedades × 100+ iteraciones | Validar invariantes universales de lógica pura |
| Unit (example) | ~18 tests | Verificar flujos UI, estados iniciales y renderizado |
| Integration | ~5 tests | Verificar flujos end-to-end con base de datos |
