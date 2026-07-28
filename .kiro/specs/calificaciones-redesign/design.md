# Design Document: Calificaciones Redesign

## Overview

Este diseño describe el rediseño de la pantalla de calificaciones como una vista tipo spreadsheet con filtros avanzados (grupo, asignatura, área de evaluación, tema), ordenamiento multi-criterio (fecha, nombre, tarea finalizada), codificación por colores según umbrales configurables, y edición inline con doble clic. El objetivo es maximizar la velocidad de captura para maestros de primaria.

El rediseño reemplaza la funcionalidad del componente `GradeSpreadsheet` existente, expandiéndolo con filtros jerárquicos (asignatura → tema), ordenamiento flexible, y color-coding dinámico basado en la tabla `configuracion`.

### Decisiones de diseño clave

1. **Composición sobre monolito**: Se descompone en componentes especializados (filtros, tabla, celda editable) para mantener responsabilidad única.
2. **Service layer extendido**: Se crea un nuevo servicio `calificacionesSpreadsheetService.js` que extiende `gradeService.js` con soporte para los nuevos filtros y ordenamiento.
3. **Custom hook `useCalificacionesSpreadsheet`**: Encapsula toda la lógica de estado (filtros, ordenamiento, datos) para separar presentación de lógica de negocio.
4. **Reutilización de contextos existentes**: Se aprovecha `AppContext` (activeGroupId) y `GroupContext` (students, topics), extendiendo con datos de asignaturas y áreas.

## Architecture

```mermaid
graph TD
    subgraph Screen
        A[CalificacionesScreen]
    end
    
    subgraph Components
        B[CalificacionesFilters]
        C[CalificacionesTable]
        D[CalificacionesCell]
        E[CalificacionesSortControls]
    end
    
    subgraph Hooks
        F[useCalificacionesSpreadsheet]
    end
    
    subgraph Services
        G[calificacionesSpreadsheetService.js]
        H[gradeService.js]
        I[asignaturaService.js]
    end
    
    subgraph Data
        J[(IndexedDB / Dexie)]
    end
    
    subgraph Context
        K[AppContext]
        L[GroupContext]
    end
    
    A --> B
    A --> E
    A --> C
    C --> D
    A --> F
    F --> G
    F --> K
    F --> L
    G --> H
    G --> I
    G --> J
```

### Flujo de datos

1. `CalificacionesScreen` monta `useCalificacionesSpreadsheet` que lee `activeGroupId` de `AppContext`.
2. El hook carga asignaturas, áreas de evaluación y estudiantes.
3. Cuando cambian los filtros, el hook ejecuta una query sobre Dexie que filtra evaluaciones por asignaturaId, areaId y temaId.
4. El hook aplica el ordenamiento seleccionado (fecha, nombre, tarea finalizada) sobre los resultados.
5. Los umbrales se leen de la tabla `configuracion` y se pasan al componente de tabla para color-coding.
6. `CalificacionesCell` maneja edición inline (doble clic → input → Enter/blur → guardar).

## Components and Interfaces

### CalificacionesScreen (Screen)

Pantalla principal. Orquesta filtros, controles de ordenamiento y tabla.

```jsx
// src/screens/CalificacionesScreen.jsx
export default function CalificacionesScreen() {
  const {
    // Datos
    students, evaluations, gradesMap, loading,
    // Filtros
    filters, setFilter, clearFilter,
    // Ordenamiento
    sortConfig, setSortConfig,
    // Umbrales
    umbrales,
    // Edición
    saveGrade, savingCellKey,
    // Opciones de filtros
    gruposOptions, asignaturasOptions, areasOptions, temasOptions
  } = useCalificacionesSpreadsheet();

  // Render: filters + sort controls + table
}
```

### CalificacionesFilters

Barra de filtros con 4 selectores encadenados.

```jsx
// src/components/grades/CalificacionesFilters.jsx
CalificacionesFilters.propTypes = {
  filters: PropTypes.shape({
    grupoId: PropTypes.string,
    asignaturaId: PropTypes.string,
    areaId: PropTypes.string,
    temaId: PropTypes.string
  }).isRequired,
  onFilterChange: PropTypes.func.isRequired,
  gruposOptions: PropTypes.array.isRequired,
  asignaturasOptions: PropTypes.array.isRequired,
  areasOptions: PropTypes.array.isRequired,
  temasOptions: PropTypes.array.isRequired
};
```

### CalificacionesSortControls

Controles de ordenamiento (fecha asc/desc, nombre asc/desc, tarea finalizada/pendiente).

```jsx
// src/components/grades/CalificacionesSortControls.jsx
CalificacionesSortControls.propTypes = {
  sortConfig: PropTypes.shape({
    field: PropTypes.oneOf(['fecha', 'nombre', 'tareaFinalizada']).isRequired,
    direction: PropTypes.oneOf(['asc', 'desc']).isRequired
  }).isRequired,
  onSortChange: PropTypes.func.isRequired
};
```

### CalificacionesTable

Tabla spreadsheet con columna sticky de nombres y scroll horizontal.

```jsx
// src/components/grades/CalificacionesTable.jsx
CalificacionesTable.propTypes = {
  students: PropTypes.array.isRequired,
  evaluations: PropTypes.array.isRequired,
  gradesMap: PropTypes.object.isRequired,  // { `${estudianteId}_${evaluacionId}`: calificacionObj }
  umbrales: PropTypes.shape({
    verde: PropTypes.number.isRequired,
    amarillo: PropTypes.number.isRequired
  }).isRequired,
  onSaveGrade: PropTypes.func.isRequired,
  savingCellKey: PropTypes.string
};
```

### CalificacionesCell

Celda individual con modo lectura (muestra valor + color) y modo edición (input numérico).

```jsx
// src/components/grades/CalificacionesCell.jsx
CalificacionesCell.propTypes = {
  studentId: PropTypes.string.isRequired,
  evaluationId: PropTypes.string.isRequired,
  value: PropTypes.number,            // null si no hay calificación
  umbrales: PropTypes.object.isRequired,
  onSave: PropTypes.func.isRequired,
  isSaving: PropTypes.bool
};
```

### useCalificacionesSpreadsheet (Hook)

Hook principal que encapsula toda la lógica de negocio.

```jsx
// src/hooks/useCalificacionesSpreadsheet.js
/**
 * @returns {{
 *   students: Array,
 *   evaluations: Array,
 *   gradesMap: Object,
 *   loading: boolean,
 *   filters: { grupoId, asignaturaId, areaId, temaId },
 *   setFilter: (filterName, value) => void,
 *   clearFilter: (filterName) => void,
 *   sortConfig: { field, direction },
 *   setSortConfig: ({ field, direction }) => void,
 *   umbrales: { verde: number, amarillo: number },
 *   saveGrade: (studentId, evaluationId, temaId, valor) => Promise,
 *   savingCellKey: string|null,
 *   gruposOptions: Array,
 *   asignaturasOptions: Array,
 *   areasOptions: Array,
 *   temasOptions: Array
 * }}
 */
export function useCalificacionesSpreadsheet() { ... }
```

### calificacionesSpreadsheetService.js (Service)

Servicio de datos con queries optimizadas para el nuevo spreadsheet.

```jsx
// src/services/calificacionesSpreadsheetService.js

/**
 * Obtiene datos del spreadsheet con filtros aplicados.
 * @param {{ grupoId: string, asignaturaId?: string, areaId?: string, temaId?: string }} filters
 * @returns {Promise<{ students: Array, evaluations: Array, gradesMap: Object }>}
 */
export async function getFilteredSpreadsheetData(filters) { ... }

/**
 * Obtiene los umbrales de color de la tabla configuracion.
 * @returns {Promise<{ verde: number, amarillo: number }>}
 */
export async function getUmbralesColor() { ... }

/**
 * Guarda o actualiza una calificación individual.
 * @param {{ estudianteId, evaluacionId, temaId, valor }} data
 * @returns {Promise<{ id: string, isNew: boolean }>}
 */
export async function saveOrUpdateGrade(data) { ... }

/**
 * Calcula si una evaluación tiene todas las calificaciones completas para un grupo.
 * @param {string} evaluationId
 * @param {number} totalStudents - Número de estudiantes activos del grupo
 * @returns {Promise<boolean>}
 */
export async function isEvaluationComplete(evaluationId, totalStudents) { ... }
```

## Data Models

### Tablas Dexie existentes utilizadas

```javascript
// Tabla: grupos
{ id, nombre, grado, cicloEscolarId, ponderacionConfigId, syncStatus }

// Tabla: estudiantes (filtradas por grupoId y activo=true)
{ id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus }

// Tabla: asignaturas
{ id, nombre }  // ++id autoincrement

// Tabla: areasEvaluacion
{ id, nombre, createdAt }  // ++id autoincrement

// Tabla: temas (con asignaturaId desde version 9)
{ id, grupoId, asignaturaId, nombre, syncStatus }

// Tabla: evaluaciones
{ id, temaId, nombre, fecha, periodoId, syncStatus }

// Tabla: calificaciones
{ id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus }

// Tabla: configuracion
{ clave, valor }  // Claves: 'umbral_verde', 'umbral_amarillo'
```

### Estructuras de estado del hook

```javascript
// Objeto de filtros
const filters = {
  grupoId: 'uuid-grupo',        // Requerido
  asignaturaId: '',              // Opcional
  areaId: '',                    // Opcional
  temaId: ''                     // Opcional, requiere asignaturaId
};

// Configuración de ordenamiento
const sortConfig = {
  field: 'fecha',                // 'fecha' | 'nombre' | 'tareaFinalizada'
  direction: 'desc'             // 'asc' | 'desc'
};

// Mapa de calificaciones (key = `${estudianteId}_${evaluacionId}`)
const gradesMap = {
  'student1_eval1': { id: '...', valor: 8.5, fechaRegistro: '...', ... },
  'student2_eval1': { id: '...', valor: 6.0, fechaRegistro: '...', ... }
};

// Umbrales (leídos de tabla configuracion, con defaults)
const umbrales = {
  verde: 8,      // >= verde = fondo verde
  amarillo: 6    // >= amarillo && < verde = fondo amarillo; < amarillo = fondo rojo
};
```

### Relación de filtros con queries Dexie

```javascript
// 1. Filtro Grupo → obtener estudiantes
db.estudiantes.where('grupoId').equals(grupoId).and(s => s.activo === true)

// 2. Filtro Asignatura → filtrar temas por asignaturaId
db.temas.where('grupoId').equals(grupoId).and(t => t.asignaturaId === asignaturaId)

// 3. Filtro Tema → filtrar evaluaciones por temaId
db.evaluaciones.where('temaId').equals(temaId)

// 4. Filtro Área → evaluaciones cuyo tema tenga areaId (requiere join lógico)
// Se filtra en memoria: evaluaciones.filter(e => temasConArea.includes(e.temaId))

// 5. Umbrales → leer de configuracion
db.configuracion.get('umbral_verde')  // default: 8
db.configuracion.get('umbral_amarillo')  // default: 6
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Group filter returns only group students

*For any* group ID and any set of students distributed across multiple groups, filtering students by that group ID SHALL return only students whose `grupoId` matches the selected group and whose `activo` field is `true`.

**Validates: Requirements 1.2**

### Property 2: Asignatura filter on evaluations

*For any* selected asignatura ID and any set of temas and evaluaciones, filtering evaluations by asignatura SHALL return only evaluations whose associated tema has `asignaturaId` equal to the selected asignatura.

**Validates: Requirements 2.2**

### Property 3: Area filter on evaluations

*For any* selected area ID and any set of evaluaciones with associated temas, filtering evaluations by area SHALL return only evaluations whose associated tema has a matching area association.

**Validates: Requirements 3.2**

### Property 4: Asignatura filter on temas

*For any* selected asignatura ID and any set of temas, filtering temas by asignatura SHALL return only temas whose `asignaturaId` matches the selected asignatura.

**Validates: Requirements 4.1**

### Property 5: Tema filter on evaluations

*For any* selected tema ID and any set of evaluaciones, filtering evaluations by tema SHALL return only evaluations whose `temaId` matches the selected tema.

**Validates: Requirements 4.2**

### Property 6: Sort evaluations by fecha preserves order

*For any* array of evaluations with fecha values and any sort direction (ascending or descending), sorting by fecha SHALL produce a sequence where consecutive elements satisfy the ordering constraint (ascending: `fecha[i] <= fecha[i+1]`, descending: `fecha[i] >= fecha[i+1]`).

**Validates: Requirements 5.2, 5.3**

### Property 7: Sort students by nombre preserves alphabetical order

*For any* array of students with nombreCompleto values and any sort direction, sorting by nombre SHALL produce a sequence where consecutive elements satisfy alphabetical ordering (ascending: `localeCompare(a, b) <= 0`, descending: `localeCompare(a, b) >= 0`).

**Validates: Requirements 6.2, 6.3**

### Property 8: Sort evaluations by completeness

*For any* array of evaluations with associated grade counts and a known total student count, sorting by "tarea finalizada" SHALL place evaluations with `gradeCount === totalStudents` before evaluations with `gradeCount < totalStudents`, and sorting by "tarea pendiente" SHALL produce the inverse ordering.

**Validates: Requirements 7.2, 7.3**

### Property 9: Color coding by thresholds

*For any* numeric grade value in [0, 10] and any valid threshold configuration where `umbralAmarillo <= umbralVerde`, the color assignment function SHALL return: "verde" if `value >= umbralVerde`, "amarillo" if `umbralAmarillo <= value < umbralVerde`, "rojo" if `value < umbralAmarillo`, and "neutro" if value is null/undefined.

**Validates: Requirements 9.1, 9.2, 9.3, 12.1**

### Property 10: Grade validation accepts only valid range

*For any* numeric input value, the validation function SHALL accept values where `0 <= value <= 10` and the value is a multiple of 0.1 (within floating point tolerance), and SHALL reject all values outside this range.

**Validates: Requirements 10.2, 10.5**

### Property 11: Grade save/update round-trip

*For any* valid grade data (estudianteId, evaluacionId, temaId, valor in [0,10]), saving the grade and then querying the calificaciones table for that estudianteId+evaluacionId pair SHALL return exactly one record with the correct valor. Saving again with a different valor SHALL update the existing record (not create a duplicate).

**Validates: Requirements 10.6, 10.7**

## Error Handling

### Errores de validación de entrada

| Escenario | Comportamiento |
|-----------|---------------|
| Valor fuera de rango (< 0 o > 10) | La celda muestra indicador de error visual, no se guarda el valor |
| Valor no numérico | El input type="number" impide entrada no numérica; si se fuerza, se rechaza silenciosamente |
| Campo vacío en blur/enter | Se interpreta como "sin calificación" — no se guarda, no se muestra error |

### Errores de persistencia

| Escenario | Comportamiento |
|-----------|---------------|
| Fallo al guardar en Dexie (IndexedDB lleno, transacción fallida) | Se muestra Toast de error con mensaje "Error al guardar la calificación" y la celda vuelve al valor anterior |
| Fallo al cargar datos (tabla corrupta) | Se muestra estado de error con opción de reintentar |

### Errores de filtros

| Escenario | Comportamiento |
|-----------|---------------|
| Grupo seleccionado no existe (borrado concurrentemente) | Se limpia el filtro y se muestra estado vacío |
| Asignatura/Area/Tema sin datos | Se muestra tabla sin columnas con mensaje informativo |

### Estados edge-case

| Escenario | Comportamiento |
|-----------|---------------|
| Umbrales no configurados en tabla `configuracion` | Se usan valores por defecto: verde=8, amarillo=6 |
| Grupo sin estudiantes activos | Tabla muestra mensaje "No hay estudiantes activos en este grupo" |
| Sin evaluaciones para los filtros activos | Tabla muestra mensaje "No hay evaluaciones para los filtros seleccionados" |
| Múltiples ediciones concurrentes (misma celda en diferentes pestañas) | Última escritura gana (last-write-wins) |

## Testing Strategy

### Unit Tests (Vitest + @testing-library/react)

- **CalificacionesFilters**: Verifica render de opciones, estado disabled del filtro tema, reset de tema al cambiar asignatura.
- **CalificacionesCell**: Verifica modo lectura vs edición (doble clic), color de fondo por umbrales, indicador de error para valores inválidos, guardado con Enter y blur.
- **CalificacionesSortControls**: Verifica render de opciones de ordenamiento, callbacks correctos.
- **CalificacionesTable**: Verifica estructura (columna sticky, columnas de evaluaciones), estado vacío.
- **calificacionesSpreadsheetService**: Verifica queries con filtros individuales y combinados, manejo de datos vacíos, defaults de umbrales.

### Property-Based Tests (Vitest + fast-check)

Cada propiedad definida en la sección de Correctness Properties se implementa como un test con `fast-check`, ejecutando mínimo 100 iteraciones.

Configuración:
```javascript
import { fc } from 'fast-check';

// Generadores reutilizables
const gradeValueArb = fc.double({ min: 0, max: 10, noNaN: true });
const umbralesArb = fc.record({
  verde: fc.double({ min: 0, max: 10, noNaN: true }),
  amarillo: fc.double({ min: 0, max: 10, noNaN: true })
}).filter(u => u.amarillo <= u.verde);
const studentArb = fc.record({
  id: fc.uuid(),
  grupoId: fc.uuid(),
  nombreCompleto: fc.string({ minLength: 1, maxLength: 50 }),
  numeroDeLista: fc.nat({ max: 50 }),
  activo: fc.boolean()
});
const evaluationArb = fc.record({
  id: fc.uuid(),
  temaId: fc.uuid(),
  nombre: fc.string({ minLength: 1, maxLength: 30 }),
  fecha: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString().split('T')[0])
});
```

Tests de propiedad:
- **Property 1**: Filtro grupo → estudiantes (Feature: calificaciones-redesign, Property 1)
- **Property 2**: Filtro asignatura → evaluaciones (Feature: calificaciones-redesign, Property 2)
- **Property 3**: Filtro área → evaluaciones (Feature: calificaciones-redesign, Property 3)
- **Property 4**: Filtro asignatura → temas (Feature: calificaciones-redesign, Property 4)
- **Property 5**: Filtro tema → evaluaciones (Feature: calificaciones-redesign, Property 5)
- **Property 6**: Ordenamiento por fecha (Feature: calificaciones-redesign, Property 6)
- **Property 7**: Ordenamiento por nombre (Feature: calificaciones-redesign, Property 7)
- **Property 8**: Ordenamiento por completitud (Feature: calificaciones-redesign, Property 8)
- **Property 9**: Codificación de color (Feature: calificaciones-redesign, Property 9)
- **Property 10**: Validación de rango (Feature: calificaciones-redesign, Property 10)
- **Property 11**: Round-trip de persistencia (Feature: calificaciones-redesign, Property 11)

### Integration Tests

- Flujo completo: seleccionar grupo → seleccionar asignatura → seleccionar tema → editar celda → verificar persistencia en Dexie.
- Cambio de umbrales en `configuracion` → recarga → colores actualizados.

### Accessibility Tests

- Verificar roles ARIA correctos en la tabla (`role="grid"` o tabla semántica).
- Verificar que la celda en edición tiene `aria-label` descriptivo.
- Verificar contraste de colores de umbral (verde, amarillo, rojo) cumple WCAG 2.1 AA.
- Verificar navegación con teclado entre celdas.
