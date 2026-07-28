# Design Document: Mejoras UX Periodos

## Overview

Este diseño cubre 5 mejoras interrelacionadas que mejoran la experiencia del maestro con periodos/trimestres y la integración rúbricas↔calificaciones:

1. **Configuración de Periodos** — Pantalla para definir fechas de cada trimestre por grupo
2. **Selector Global de Periodo** — Chip persistente en TopBar que filtra toda la app por trimestre
3. **Integración Rúbricas desde Tabla** — Menú contextual en encabezado de evaluación para aplicar rúbricas
4. **Tipo de Evaluación** — Campo para elegir "Numérica directa" o "Con rúbrica" al crear evaluaciones
5. **Auto-guardado al Aplicar Rúbrica** — Guardar calificación automáticamente al completar la rúbrica

Todas las mejoras operan sobre la infraestructura existente (Dexie.js, React Context, CSS Modules) sin introducir dependencias nuevas.

## Architecture

### Diagrama de Componentes de Alto Nivel

```mermaid
graph TD
    subgraph TopBar
        GS[GroupSelector]
        PS[PeriodoSelector]
    end

    subgraph Context
        AC[AppContext<br/>activeGroupId<br/>activePeriodoId]
        GC[GroupContext]
    end

    subgraph Screens
        PCS[PeriodoConfigScreen]
        TMS[TopicManagementScreen]
        GrS[GradesScreen]
    end

    subgraph Components
        EF[EvaluationForm<br/>+ tipoEvaluacion<br/>+ rubricaId]
        GSP[GradeSpreadsheet<br/>+ contextMenu]
        RA[RubricaApplicator<br/>+ autoSave]
    end

    subgraph Services
        PeriodoSvc[periodoService]
        EvalSvc[evaluationService]
        RubSvc[rubricaService]
        GradeSvc[gradeService]
    end

    subgraph DB[IndexedDB - Dexie]
        CE[(cicloEscolar)]
        EV[(evaluaciones)]
        CAL[(calificaciones)]
        RUB[(rubricaAplicaciones)]
    end

    PS -->|lee/escribe| AC
    AC -->|activePeriodoId| GSP
    AC -->|activePeriodoId| GrS

    PCS -->|CRUD fechas| PeriodoSvc
    PeriodoSvc -->|R/W| CE

    TMS -->|crea evaluaciones| EvalSvc
    EF -->|tipoEvaluacion, rubricaId| EvalSvc
    EvalSvc -->|R/W| EV

    GSP -->|menú contextual| RA
    RA -->|auto-save| RubSvc
    RubSvc -->|aplicar| RUB
    RubSvc -->|save grade| GradeSvc
    GradeSvc -->|R/W| CAL
```

### Flujo de Datos del Periodo Activo

```mermaid
sequenceDiagram
    participant U as Maestro
    participant PS as PeriodoSelector
    participant AC as AppContext
    participant GSP as GradeSpreadsheet
    participant GS as gradeService

    U->>PS: Selecciona "Trimestre 2"
    PS->>AC: setActivePeriodoId('trimestre_2')
    AC-->>GSP: re-render (activePeriodoId cambió)
    GSP->>GS: getGradesSpreadsheet(groupId, topicId, 'trimestre_2')
    GS-->>GSP: {students, evaluations (filtradas), grades}
    GSP-->>U: Tabla actualizada con evaluaciones del Trimestre 2
```

## Components and Interfaces

### 1. PeriodoConfigScreen (Nueva pantalla)

**Ruta:** `/configuracion/periodos`

**Responsabilidad:** CRUD de fechas de inicio/fin para cada trimestre del grupo activo.

```jsx
// Props: ninguna (lee activeGroupId de AppContext)
// Estado interno:
//   periodos: [{ id, periodoId, fechaInicio, fechaFin }]
//   errors: { [periodoId]: { fechaInicio?, fechaFin?, solapamiento? } }
//   saving: boolean
```

**Funciones principales:**
```js
/**
 * Carga la configuración de periodos existente para el grupo activo.
 * @param {string} grupoId
 * @returns {Promise<Array<{id, periodoId, fechaInicio, fechaFin}>>}
 */
async function cargarConfiguracionPeriodos(grupoId)

/**
 * Guarda la configuración de periodos validando solapamientos y orden.
 * @param {string} grupoId
 * @param {Array<{periodoId, fechaInicio, fechaFin}>} periodos
 * @returns {Promise<void>}
 * @throws {Error} Si hay solapamientos o fechas inválidas
 */
async function guardarConfiguracionPeriodos(grupoId, periodos)
```

### 2. PeriodoSelector (Nuevo componente en TopBar)

**Ubicación:** `src/components/common/PeriodoSelector.jsx`

**Responsabilidad:** Selector de periodo activo persistente en la barra superior.

```jsx
/**
 * @prop {string} activePeriodoId - Periodo actualmente seleccionado (de AppContext)
 * @prop {function} onChange - Callback cuando cambia la selección
 */
function PeriodoSelector({ activePeriodoId, onChange })
```

**Opciones renderizadas:** "Todos" (valor `''`), "Trimestre 1", "Trimestre 2", "Trimestre 3"

**Estilo:** Chips/pills con el periodo activo resaltado con `var(--color-acento)`.

### 3. EvaluationForm (Modificación)

**Cambios:** Agregar campo `tipoEvaluacion` con opciones:
- `'numerica'` — Comportamiento actual (input numérico 0-10)
- `'rubrica'` — Vincula una rúbrica; al calificar abre RubricaApplicator

Cuando `tipoEvaluacion === 'rubrica'`, se muestra un selector de rúbricas del catálogo filtrado por grado y asignatura.

```jsx
// Nuevos campos en el estado del formulario:
const [tipoEvaluacion, setTipoEvaluacion] = useState('numerica');
const [rubricaId, setRubricaId] = useState('');

// Nuevo campo en data enviada por onSubmit:
// { nombre, fecha, ponderacion, periodoId, tipoEvaluacion, rubricaId }
```

### 4. GradeSpreadsheet (Modificación — Menú Contextual)

**Cambios:** Al hacer clic en el encabezado de una evaluación (`<th>`), mostrar un menú contextual con la opción "Aplicar rúbrica".

```jsx
// Nuevo estado:
const [contextMenu, setContextMenu] = useState(null);
// { evaluationId, position: { x, y } }

const [showRubricaPanel, setShowRubricaPanel] = useState(false);
const [selectedEvalForRubrica, setSelectedEvalForRubrica] = useState(null);
```

**Menú contextual:** Componente ligero posicionado absolutamente junto al header clickeado.

### 5. RubricaApplicator (Modificación — Auto-guardado)

**Cambios:** El callback `onAplicar` ahora ejecuta internamente:
1. Calcula calificación con `calcularCalificacionRubrica(selecciones)`
2. Llama a `aplicarRubrica(rubricaId, evaluacionId, estudianteId, selecciones)` — que ya guarda en `calificaciones` y `rubricaAplicaciones`
3. Muestra toast de confirmación "Calificación guardada: X.X"
4. En caso de error, muestra toast de error y mantiene selecciones

```jsx
/**
 * @prop {Object} rubrica - Rúbrica con criterios
 * @prop {Array} estudiantes - Lista de estudiantes
 * @prop {string} evaluacionId - ID de la evaluación (nuevo prop)
 * @prop {function} onCalificacionGuardada - Callback tras auto-save exitoso (nuevo prop)
 * @prop {function} onError - Callback en caso de error (nuevo prop)
 */
```

### 6. periodoService (Nuevo servicio)

**Ubicación:** `src/services/periodoService.js`

```js
/**
 * Obtiene la configuración de periodos de un grupo.
 * @param {string} grupoId
 * @returns {Promise<Array<{id, grupoId, periodoId, fechaInicio, fechaFin}>>}
 */
export async function obtenerPeriodosGrupo(grupoId)

/**
 * Guarda o actualiza los periodos de un grupo.
 * Valida: fechaFin > fechaInicio, sin solapamientos entre trimestres.
 * @param {string} grupoId
 * @param {Array<{periodoId, fechaInicio, fechaFin}>} periodos
 * @returns {Promise<void>}
 */
export async function guardarPeriodosGrupo(grupoId, periodos)

/**
 * Valida que las fechas de los periodos no se solapen y que fechaFin > fechaInicio.
 * @param {Array<{periodoId, fechaInicio, fechaFin}>} periodos
 * @returns {{ valido: boolean, errores: Array<{periodoId, mensaje}> }}
 */
export function validarPeriodos(periodos)

/**
 * Determina a qué periodo pertenece una fecha dada basándose en la configuración del grupo.
 * @param {string} grupoId
 * @param {string} fecha - Fecha ISO (YYYY-MM-DD)
 * @returns {Promise<string|null>} periodoId o null si no cae en ningún periodo
 */
export async function detectarPeriodoPorFecha(grupoId, fecha)
```

### 7. Modificación de AppContext

```jsx
// Nuevos valores en el contexto:
const [activePeriodoId, setActivePeriodoId] = useState('');
// '' significa "Todos" (sin filtro)

// Persistencia en localStorage:
const STORAGE_KEY_PERIODO = 'trackeo_activePeriodoId';

// El value del contexto pasa a incluir:
// { activeGroupId, setActiveGroupId, activeTopicId, setActiveTopicId,
//   activePeriodoId, setActivePeriodoId }
```

## Data Models

### Tabla `cicloEscolar` (existente, nuevo campo `periodoId`)

La tabla ya existe pero actualmente solo tiene `id, grupoId, fechaInicio, fechaFin`. Se requiere agregar `periodoId` para distinguir qué trimestre representan las fechas.

**Migración requerida (DB version 4):**

```js
// Nuevo índice compuesto para búsqueda eficiente
cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]'
```

**Schema del registro:**
```js
{
  id: string,           // UUID
  grupoId: string,      // FK al grupo
  periodoId: string,    // 'trimestre_1' | 'trimestre_2' | 'trimestre_3'
  fechaInicio: string,  // ISO date 'YYYY-MM-DD'
  fechaFin: string,     // ISO date 'YYYY-MM-DD'
}
```

### Tabla `evaluaciones` (existente, nuevos campos)

Se agregan `tipoEvaluacion` y `rubricaId`:

```js
{
  id: string,
  temaId: string,
  nombre: string,
  fecha: string,
  ponderacion: number | null,
  periodoId: string | null,       // ya existe
  tipoEvaluacion: string | null,  // NUEVO: 'numerica' | 'rubrica' (default: 'numerica')
  rubricaId: string | null,       // NUEVO: FK a rubricas.id (solo si tipoEvaluacion === 'rubrica')
  syncStatus: number,
}
```

**Migración (DB version 4):** No requiere nuevo índice para estos campos, solo guardar los valores. La búsqueda de evaluaciones sigue siendo por `temaId`.

### Esquema DB Version 4 (cambios)

```js
db.version(4).stores({
  // Solo cambia cicloEscolar (nuevo índice compuesto)
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
  // El resto de tablas se mantiene igual que version 3
  // ...
}).upgrade(tx => {
  // Migrar evaluaciones existentes: asignar tipoEvaluacion='numerica' por defecto
  return tx.table('evaluaciones').toCollection().modify(evaluacion => {
    if (!evaluacion.tipoEvaluacion) {
      evaluacion.tipoEvaluacion = 'numerica';
    }
    if (evaluacion.rubricaId === undefined) {
      evaluacion.rubricaId = null;
    }
  });
});
```

### Diagrama Entidad-Relación

```mermaid
erDiagram
    GRUPO ||--o{ CICLO_ESCOLAR : "tiene periodos"
    GRUPO ||--o{ TEMA : "tiene"
    TEMA ||--o{ EVALUACION : "tiene"
    EVALUACION }o--o| RUBRICA : "vinculada (opcional)"
    EVALUACION ||--o{ CALIFICACION : "tiene"
    EVALUACION ||--o{ RUBRICA_APLICACION : "tiene"
    ESTUDIANTE ||--o{ CALIFICACION : "recibe"
    ESTUDIANTE ||--o{ RUBRICA_APLICACION : "evaluado"

    CICLO_ESCOLAR {
        string id PK
        string grupoId FK
        string periodoId
        string fechaInicio
        string fechaFin
    }

    EVALUACION {
        string id PK
        string temaId FK
        string nombre
        string fecha
        number ponderacion
        string periodoId
        string tipoEvaluacion
        string rubricaId FK
    }

    CALIFICACION {
        string id PK
        string estudianteId FK
        string evaluacionId FK
        string temaId FK
        number valor
        string fechaRegistro
    }

    RUBRICA_APLICACION {
        string id PK
        string rubricaId FK
        string evaluacionId FK
        string estudianteId FK
        string criterioId FK
        number nivelSeleccionado
        string fechaAplicacion
    }
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Period configuration round-trip

*For any* valid period configuration (3 trimestres with valid non-overlapping dates), saving the configuration via `guardarPeriodosGrupo` and then reading it back via `obtenerPeriodosGrupo` should return the same periodoId, fechaInicio, and fechaFin values for each trimester.

**Validates: Requirements 1.2**

### Property 2: Invalid date range detection

*For any* period where `fechaFin <= fechaInicio`, the `validarPeriodos` function SHALL return `{ valido: false }` with an error containing "La fecha de fin debe ser posterior a la fecha de inicio" for that period.

**Validates: Requirements 1.3**

### Property 3: Overlap detection between trimesters

*For any* set of 3 date ranges where at least two ranges overlap (i.e., one range's start falls within another range, or one range fully contains another), the `validarPeriodos` function SHALL return `{ valido: false }` with an error about overlapping dates. Conversely, for any set of 3 non-overlapping, correctly ordered ranges, `validarPeriodos` SHALL return `{ valido: true }`.

**Validates: Requirements 1.4**

### Property 4: Period filter returns only matching evaluations

*For any* list of evaluations with various `periodoId` values and any selected `periodoId` filter, the filtered result SHALL contain only evaluations whose `periodoId` matches the selected filter. When the filter is empty (representing "Todos"), all evaluations SHALL be returned without filtering.

**Validates: Requirements 2.3, 2.5**

### Property 5: Rubric grade calculation is arithmetic mean

*For any* array of valid level selections (each level being one of 5, 6, 8, or 10), `calcularCalificacionRubrica` SHALL return a value equal to the arithmetic mean of all selected levels, rounded to one decimal place. Formally: `result === Math.round((sum / count) * 10) / 10`.

**Validates: Requirements 5.6**

### Property 6: Rubric application persists grade and detail records

*For any* valid rubric application (rubricaId, evaluacionId, estudianteId, and N level selections where N equals the number of criteria), after calling `aplicarRubrica`, the system SHALL have exactly one calificación record for that (evaluacionId, estudianteId) pair with `valor` equal to the calculated average, AND exactly N records in `rubricaAplicaciones` for that (evaluacionId, estudianteId) pair — one per criterio with the correct `nivelSeleccionado`.

**Validates: Requirements 5.1, 5.2**

### Property 7: Rubric re-application is idempotent on grade count

*For any* student and evaluation pair, applying a rubric multiple times (even with different level selections each time) SHALL result in exactly one calificación record for that pair, with the value reflecting the most recent application.

**Validates: Requirements 5.3**

## Error Handling

### Validación de Periodos (periodoService)

| Caso de error | Mensaje | Recuperación |
|---|---|---|
| fechaFin ≤ fechaInicio | "La fecha de fin debe ser posterior a la fecha de inicio" | Resaltar campo, no guardar |
| Solapamiento entre trimestres | "Las fechas no pueden solaparse con otro trimestre" | Resaltar los trimestres que se solapan |
| grupoId no proporcionado | "El grupo activo es requerido" | Redirigir a selección de grupo |
| Error de escritura IndexedDB | "Error al guardar la configuración de periodos. Intenta de nuevo." | Botón de reintento |

### Auto-guardado de Rúbrica (rubricaService.aplicarRubrica)

| Caso de error | Mensaje | Recuperación |
|---|---|---|
| Error de escritura en calificaciones | "Error al guardar la calificación. Intenta de nuevo." | Mantener selecciones, botón reintento |
| evaluacionId no encontrada | "Evaluación no encontrada" | Recargar tabla de calificaciones |
| Nivel inválido en selecciones | "Nivel inválido: X. Los valores permitidos son: 5, 6, 8, 10" | Resaltar selección errónea |

### Menú Contextual (GradeSpreadsheet)

| Caso de error | Mensaje | Recuperación |
|---|---|---|
| Rúbrica vinculada no encontrada en catálogo | "La rúbrica vinculada ya no existe. Selecciona otra." | Mostrar selector de catálogo |
| Error al cargar catálogo de rúbricas | "Error al cargar las rúbricas. Intenta de nuevo." | Botón de reintento en el panel |

### Patrón General de Errores

- Todos los errores de escritura a BD usan `try/catch` con toast de error
- Los errores de validación se muestran inline junto al campo
- Los errores no bloquean la navegación; el usuario puede reintentar o cancelar
- Se usa el patrón existente de Toast con `variant: 'error'` y auto-dismiss

## Testing Strategy

### Enfoque Dual: Unit Tests + Property-Based Tests

**Property-Based Tests (fast-check 4):**
- Mínimo 100 iteraciones por propiedad
- Librería: `fast-check` (ya configurada en el proyecto)
- Cada test referencia su propiedad de diseño con tag:
  - Formato: `// Feature: mejoras-ux-periodos, Property N: [título]`
- Se testean las 7 propiedades de correctitud definidas arriba

**Unit Tests (Vitest + @testing-library/react):**
- Validaciones de formulario en PeriodoConfigScreen
- Renderizado condicional del selector de rúbrica en EvaluationForm
- Interacción del menú contextual en GradeSpreadsheet
- Flujo completo de auto-guardado en RubricaApplicator
- Persistencia de activePeriodoId en AppContext

### Estructura de Tests

```
src/
├── services/
│   ├── periodoService.test.js       # Properties 1, 2, 3
│   ├── rubricaService.test.js       # Properties 5, 6, 7 (ya existe parcialmente)
│   └── gradeService.test.js         # Property 4
├── components/
│   ├── common/
│   │   └── PeriodoSelector.test.jsx # Unit tests
│   ├── grades/
│   │   └── GradeSpreadsheet.test.jsx # Context menu unit tests
│   └── topics/
│       └── EvaluationForm.test.jsx  # Type selector unit tests
├── screens/
│   └── PeriodoConfigScreen.test.jsx # Integration test
└── context/
    └── AppContext.test.jsx          # Periodo state unit tests
```

### Configuración de PBT

```js
import fc from 'fast-check';

// Generadores comunes para este feature:
const fechaArb = fc.date({ min: new Date('2024-08-01'), max: new Date('2025-07-31') })
  .map(d => d.toISOString().split('T')[0]);

const nivelArb = fc.constantFrom(5, 6, 8, 10);

const seleccionesArb = (numCriterios) =>
  fc.array(
    fc.record({
      criterioId: fc.uuid(),
      nivel: nivelArb,
    }),
    { minLength: numCriterios, maxLength: numCriterios }
  );
```

### Cobertura Objetivo

- 100% de cobertura en `periodoService.js` (validación pura)
- 100% de cobertura en `calcularCalificacionRubrica` (cálculo puro)
- 90%+ en flujos de auto-guardado de `aplicarRubrica`
- Unit tests para cada nuevo componente UI (render + interacción básica)

