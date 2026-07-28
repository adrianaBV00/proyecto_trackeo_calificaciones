# Design Document: Mejoras Header/TopBar

## Overview

Este diseño transforma el componente `TopBar` de una barra estática (logotipo + fecha + badge de bimestre) en un **hub de productividad contextual**. El nuevo TopBar se compone de sub-componentes especializados que responden al contexto del docente: viewport, grupo activo, hora del día y estado de las tareas pendientes.

La arquitectura actual del TopBar es monolítica: un solo componente que renderiza todo condicionalmente según media queries CSS. El rediseño lo descompone en sub-componentes independientes orquestados por un TopBar container que decide qué renderizar según el viewport y el estado global.

### Decisiones clave de diseño

1. **Composición sobre monolito**: El TopBar se convierte en un orquestador que delega a sub-componentes (`GreetingBar`, `GroupSelector`, `GlobalSearch`, `NotificationCenter`, `Breadcrumbs`, `DailyProgress`, `TeacherAvatar`).
2. **Custom hooks por dominio**: Cada funcionalidad compleja tiene su propio hook (`useGreeting`, `useGlobalSearch`, `useNotifications`, `useDailyProgress`, `useTeacherProfile`).
3. **Responsive por composición**: En lugar de ocultar/mostrar con CSS, el TopBar renderiza componentes diferentes según el viewport (detectado con `window.matchMedia`).
4. **Sin nuevas dependencias**: Todo se implementa con React 19, Dexie, CSS Modules y Phosphor Icons existentes.

## Architecture

### Diagrama de componentes

```mermaid
graph TD
    subgraph TopBar Container
        TB[TopBar.jsx]
    end

    subgraph Mobile Layout
        GB[GreetingBar]
        GS_M[GroupSelector]
        AV_M[TeacherAvatar]
        DP_M[DailyProgress]
        NC_M[NotificationCenter]
        SR_M[GlobalSearch trigger]
    end

    subgraph Desktop Layout
        BC[Breadcrumbs]
        GS_D[GroupSelector]
        SR_D[GlobalSearch trigger]
        NC_D[NotificationCenter]
        DP_D[DailyProgress]
        AV_D[TeacherAvatar]
    end

    subgraph Modals/Overlays
        SM[SearchModal]
        NP[NotificationPanel]
        GD[GroupDropdown]
    end

    subgraph Hooks Layer
        H1[useGreeting]
        H2[useGlobalSearch]
        H3[useNotifications]
        H4[useDailyProgress]
        H5[useTeacherProfile]
        H6[useBreadcrumbs]
        H7[useViewport]
    end

    subgraph Data Layer
        CTX[AppContext]
        DB[(Dexie DB)]
    end

    TB --> |mobile| GB
    TB --> |mobile| GS_M
    TB --> |mobile| AV_M
    TB --> |mobile| DP_M
    TB --> |mobile| NC_M
    TB --> |mobile| SR_M

    TB --> |desktop| BC
    TB --> |desktop| GS_D
    TB --> |desktop| SR_D
    TB --> |desktop| NC_D
    TB --> |desktop| DP_D
    TB --> |desktop| AV_D

    SR_M --> SM
    SR_D --> SM
    NC_M --> NP
    NC_D --> NP
    GS_M --> GD
    GS_D --> GD

    GB --> H1
    SM --> H2
    NP --> H3
    DP_M --> H4
    DP_D --> H4
    AV_M --> H5
    AV_D --> H5
    BC --> H6
    TB --> H7

    H1 --> DB
    H2 --> DB
    H3 --> DB
    H4 --> DB
    H5 --> DB
    H6 --> CTX

    GS_M --> CTX
    GS_D --> CTX
```

### Flujo de datos

```mermaid
sequenceDiagram
    participant U as Docente
    participant TB as TopBar
    participant CTX as AppContext
    participant DB as Dexie DB
    participant H as Custom Hooks

    Note over TB: Monta y detecta viewport
    TB->>H: useViewport()
    H-->>TB: isMobile: true/false

    alt Mobile
        TB->>H: useGreeting()
        H->>DB: query docente.nombre
        H-->>TB: "Buenos días, Laura"
    else Desktop
        TB->>H: useBreadcrumbs()
        H->>CTX: location.pathname
        H-->>TB: [{label, path}, ...]
    end

    TB->>H: useNotifications(activeGroupId)
    H->>DB: query alertasRiesgo + evaluaciones pendientes
    H-->>TB: {count: 5, items: [...]}

    TB->>H: useDailyProgress(activeGroupId)
    H->>DB: query asistencias + calificaciones del día
    H-->>TB: {percentage: 65, completed: 2, total: 3}

    U->>TB: Click en GroupSelector
    TB->>CTX: setActiveGroupId(newId)
    CTX-->>TB: re-render con nuevo grupo
```

## Components and Interfaces

### 1. TopBar (Container refactorizado)

**Archivo**: `src/components/common/TopBar.jsx`

```jsx
// Props: ninguna (consume contexto y hooks internamente)
// Responsabilidad: Orquestar layout mobile/desktop, renderizar sub-componentes
```

| Aspecto | Detalle |
|---------|---------|
| Estado local | Ninguno significativo (delega a hooks) |
| Contexto | `useAppContext()` → `activeGroupId` |
| Hook viewport | `useViewport()` → `{ isMobile }` |

### 2. GreetingBar

**Archivo**: `src/components/common/topbar/GreetingBar.jsx`

```jsx
/**
 * @param {{ greeting: string }} props
 * Muestra el saludo personalizado en mobile.
 * Solo visible cuando isMobile === true.
 */
```

| Prop | Tipo | Descripción |
|------|------|-------------|
| `greeting` | `string` | Texto completo del saludo (e.g. "Buenos días, Laura") |

### 3. GroupSelector

**Archivo**: `src/components/common/topbar/GroupSelector.jsx`

```jsx
/**
 * @param {{ activeGroupId: string|null, groups: Array, onSelect: Function, disabled: boolean }} props
 * Dropdown que muestra el grupo activo y permite cambiar.
 */
```

| Prop | Tipo | Descripción |
|------|------|-------------|
| `activeGroupId` | `string\|null` | ID del grupo actualmente seleccionado |
| `groups` | `Array<{id, nombre, grado}>` | Lista de grupos del docente |
| `onSelect` | `Function(groupId)` | Callback al seleccionar un grupo |
| `disabled` | `boolean` | Si no hay grupos, deshabilitar interacción |

### 4. GlobalSearch (Trigger + Modal)

**Archivo trigger**: `src/components/common/topbar/GlobalSearchTrigger.jsx`  
**Archivo modal**: `src/components/common/topbar/GlobalSearchModal.jsx`

```jsx
// Trigger: Botón con ícono de lupa
// Modal: Campo de búsqueda + resultados agrupados por categoría
```

| Prop (Modal) | Tipo | Descripción |
|------|------|-------------|
| `isOpen` | `boolean` | Estado del modal |
| `onClose` | `Function` | Cerrar modal |
| `activeGroupId` | `string\|null` | Grupo para filtrar resultados |

### 5. NotificationCenter

**Archivo**: `src/components/common/topbar/NotificationCenter.jsx`

```jsx
/**
 * @param {{ count: number, items: Array, onRead: Function, onReadAll: Function, onNavigate: Function }} props
 */
```

| Prop | Tipo | Descripción |
|------|------|-------------|
| `count` | `number` | Total de notificaciones no leídas |
| `items` | `Array` | Notificaciones agrupadas por categoría |
| `onRead` | `Function(id)` | Marcar individual como leída |
| `onReadAll` | `Function` | Marcar todas como leídas |
| `onNavigate` | `Function(path)` | Navegar al detalle de la notificación |

### 6. Breadcrumbs

**Archivo**: `src/components/common/topbar/Breadcrumbs.jsx`

```jsx
/**
 * @param {{ segments: Array<{label: string, path: string}> }} props
 * Solo visible en desktop. Último segmento es no-interactivo.
 */
```

### 7. DailyProgress

**Archivo**: `src/components/common/topbar/DailyProgress.jsx`

```jsx
/**
 * @param {{ percentage: number, visible: boolean }} props
 * Indicador circular miniatura. Oculto si no hay grupo activo.
 */
```

### 8. TeacherAvatar

**Archivo**: `src/components/common/topbar/TeacherAvatar.jsx`

```jsx
/**
 * @param {{ photoUrl: string|null, initials: string, onClick: Function }} props
 * Circular, 36px diámetro, muestra foto o iniciales.
 */
```

### Custom Hooks

| Hook | Archivo | Input | Output |
|------|---------|-------|--------|
| `useViewport` | `src/hooks/useViewport.js` | — | `{ isMobile: boolean }` |
| `useGreeting` | `src/hooks/useGreeting.js` | — | `{ greeting: string }` |
| `useGlobalSearch` | `src/hooks/useGlobalSearch.js` | `query: string, groupId: string\|null` | `{ results: Object, loading: boolean }` |
| `useNotifications` | `src/hooks/useNotifications.js` | `groupId: string\|null` | `{ count: number, items: Array (alertas de riesgo y evaluaciones pendientes), markRead, markAllRead }` |
| `useDailyProgress` | `src/hooks/useDailyProgress.js` | `groupId: string\|null` | `{ percentage: number, tasks: Array }` |
| `useTeacherProfile` | `src/hooks/useTeacherProfile.js` | — | `{ name: string, photoUrl: string\|null, initials: string }` |
| `useBreadcrumbs` | `src/hooks/useBreadcrumbs.js` | — | `{ segments: Array<{label, path}> }` |

## Data Models

### Datos existentes utilizados (sin cambios en schema)

| Tabla | Campos relevantes | Uso en TopBar |
|-------|-------------------|---------------|
| `grupos` | `id, nombre, grado` | GroupSelector: listar grupos |
| `estudiantes` | `id, grupoId, nombreCompleto, activo` | GlobalSearch: buscar estudiantes |
| `temas` | `id, grupoId, nombre` | GlobalSearch: buscar temas |
| `evaluaciones` | `id, temaId, nombre, fecha` | GlobalSearch + DailyProgress |
| `calificaciones` | `id, evaluacionId, estudianteId, valor, fechaRegistro` | DailyProgress: verificar si se calificó hoy |
| `asistencias` | `id, grupoId, fecha, estado` | DailyProgress: verificar asistencia del día |
| `alertasRiesgo` | `id, estudianteId, grupoId, tipo, fechaDeteccion, revisada` | NotificationCenter: alertas de riesgo |

### Nuevo modelo: Perfil del docente

La tabla `grupos` no almacena un perfil del docente. Para soportar nombre, foto e iniciales personalizadas se propone usar `localStorage` como almacenamiento del perfil (ya existe la pantalla de Configuración).

```javascript
// Estructura en localStorage
const TEACHER_PROFILE_KEY = 'trackeo_teacherProfile';

// Formato:
{
  nombre: "Laura García Mendoza",   // string | null
  fotoUrl: "data:image/jpeg;...",    // string (base64 o blob URL) | null
}
```

**Justificación**: No se agrega una tabla Dexie porque el perfil del docente es un dato singleton que no requiere indexación ni relaciones. localStorage es suficiente y ya es el patrón usado para `activeGroupId` y `activePeriodoId`.

### Estructura de datos del NotificationCenter

```javascript
// Cada notificación normalizada internamente
{
  id: string,
  tipo: 'alerta_riesgo' | 'evaluacion_pendiente',
  titulo: string,
  descripcion: string,
  fecha: string (ISO),
  leida: boolean,
  navegarA: string (ruta),
  // Metadata adicional según tipo
  estudianteId?: string,
  evaluacionId?: string,
}
```

### Estructura de resultados del GlobalSearch

```javascript
{
  estudiantes: [{ id, nombreCompleto, grupoNombre? }],  // max 5
  temas: [{ id, nombre, grupoNombre? }],                // max 5
  evaluaciones: [{ id, nombre, temaNombre, grupoNombre? }], // max 5
}
```

### Lógica del saludo (useGreeting)

```javascript
// Franjas horarias
const FRANJAS = [
  { inicio: 5, fin: 11, saludo: 'Buenos días' },
  { inicio: 12, fin: 18, saludo: 'Buenas tardes' },
  { inicio: 19, fin: 4, saludo: 'Buenas noches' },  // wrap-around
];

// Truncamiento del nombre
function truncarNombre(nombre, max = 15) {
  if (!nombre) return 'Profe';
  const primerNombre = nombre.split(' ')[0];
  if (primerNombre.length <= max) return primerNombre;
  return primerNombre.slice(0, max) + '…';
}
```

### Lógica del DailyProgress

```javascript
// Tareas diarias del grupo activo:
// 1. Asistencia: ¿se registró asistencia hoy para el grupo?
// 2. Calificaciones: ¿se calificaron TODAS las evaluaciones con fecha=hoy?

function calcularProgreso(asistenciaRegistrada, evalsPendientesHoy, evalsCalificadasHoy) {
  const tareas = [];
  tareas.push({ nombre: 'Asistencia', completada: asistenciaRegistrada });

  const hayEvals = evalsPendientesHoy + evalsCalificadasHoy > 0;
  if (hayEvals) {
    tareas.push({ nombre: 'Calificaciones', completada: evalsPendientesHoy === 0 });
  }

  const completadas = tareas.filter(t => t.completada).length;
  const total = tareas.length;
  const porcentaje = total > 0 ? Math.round((completadas / total) * 100) : 0;

  return { porcentaje, completadas, total, tareas };
}
```

### Mapa de rutas para Breadcrumbs

```javascript
const ROUTE_MAP = {
  '/': { label: 'Inicio' },
  '/calificaciones': { label: 'Calificaciones', parent: '/' },
  '/analisis': { label: 'Análisis', parent: '/' },
  '/retroalimentacion': { label: 'Retroalimentación', parent: '/' },
  '/grupos': { label: 'Grupos', parent: '/' },
  '/temas': { label: 'Temas', parent: '/' },
  '/asistencia': { label: 'Asistencia', parent: '/' },
  '/calendario': { label: 'Calendario', parent: '/' },
  '/configuracion': { label: 'Configuración', parent: '/' },
  '/configuracion/periodos': { label: 'Periodos', parent: '/configuracion' },
  '/conducta': { label: 'Conducta', parent: '/' },
  '/planeacion': { label: 'Planeación', parent: '/' },
  '/reportes-padres': { label: 'Reportes Padres', parent: '/' },
  '/rubricas': { label: 'Rúbricas', parent: '/' },
  '/listas-cotejo': { label: 'Listas de Cotejo', parent: '/' },
  '/importacion': { label: 'Importar', parent: '/' },
  '/clase-vivo': { label: 'Clase en Vivo', parent: '/' },
  '/nuevo-ciclo': { label: 'Nuevo Ciclo', parent: '/' },
};
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Time-based greeting mapping

*For any* hour value in [0, 23], the greeting function SHALL return "Buenos días" for hours [5–11], "Buenas tardes" for hours [12–18], and "Buenas noches" for hours [19–23] ∪ [0–4]. The mapping must be exhaustive with no gaps or overlaps across the full 24-hour range.

**Validates: Requirements 1.2, 1.3, 1.4**

### Property 2: Name truncation preserves meaning

*For any* non-null, non-empty string representing a teacher's first name, the truncation function SHALL return the original first name if its length is ≤ 15 characters, or the first 15 characters followed by "…" if it exceeds 15 characters. For null, empty, or whitespace-only inputs, it SHALL return "Profe".

**Validates: Requirements 1.2, 1.5**

### Property 3: Viewport determines layout composition

*For any* viewport width, if width ≤ 768px the TopBar layout function SHALL return the mobile component set (GreetingBar visible, Breadcrumbs hidden), and if width > 768px it SHALL return the desktop component set (Breadcrumbs visible, GreetingBar hidden). The two sets are mutually exclusive.

**Validates: Requirements 1.1, 5.1, 5.5**

### Property 4: Group selection resets topic context

*For any* group ID selection in the GroupSelector, after the selection is applied, the global `activeGroupId` SHALL equal the selected group's ID and `activeTopicId` SHALL be null.

**Validates: Requirements 2.3**

### Property 5: Search results are filtered, limited, and ordered

*For any* query string of length ≥ 2 and any backing dataset of students/topics/evaluations, the search function SHALL return results where: (a) every result contains the query as a case-insensitive substring, (b) each category contains at most 5 results, and (c) results within each category are ordered alphabetically by name.

**Validates: Requirements 3.3, 3.4**

### Property 6: Search with active group scopes to that group

*For any* search query and active group ID, ALL returned results (students, topics, evaluations) SHALL belong exclusively to the active group. No result from a different group shall appear.

**Validates: Requirements 3.8**

### Property 7: Search without active group spans all groups with context

*For any* search query executed when no group is active, results MAY span multiple groups and each result object SHALL include a non-empty `grupoNombre` field identifying which group it belongs to.

**Validates: Requirements 3.9**

### Property 8: Notification badge display rules

*For any* integer count of unread notifications: if count = 0 the badge SHALL be hidden, if 1 ≤ count ≤ 99 the badge SHALL display the exact number, and if count > 99 the badge SHALL display "99+".

**Validates: Requirements 4.2, 4.3**

### Property 9: Notifications are grouped and sorted by recency

*For any* set of notification items, the grouping function SHALL partition them into exactly two categories (alertas_riesgo, evaluaciones_pendientes), each sorted from most recent to oldest by date, with a maximum of 20 items per category.

**Validates: Requirements 4.4**

### Property 10: Mark-all-read zeroes the count

*For any* non-empty set of unread notifications, after calling markAllRead, every notification in the set SHALL have `leida = true` and the resulting unread count SHALL be 0.

**Validates: Requirements 4.7**

### Property 11: Breadcrumb hierarchy construction

*For any* valid route path in the application's route map, the breadcrumbs function SHALL produce an ordered array of segments starting from "Inicio" (root) through all parent routes to the current route. The last segment SHALL be marked as non-interactive (`isLast: true`), and all other segments SHALL be marked as interactive with their correct navigation path.

**Validates: Requirements 5.2, 5.4**

### Property 12: Avatar initials extraction

*For any* non-empty teacher name string, the initials function SHALL extract the first letter of the first word and the first letter of the second word (both uppercase). If only one word exists, it SHALL return the first two letters uppercase. For null/empty input, it SHALL return "DC".

**Validates: Requirements 7.2, 7.3**

### Property 13: Daily progress percentage calculation

*For any* combination of daily task states (attendance registered or not, evaluations fully graded or not) for a given group, the progress function SHALL calculate percentage as `Math.round((completedTasks / totalTasks) * 100)` where totalTasks ≥ 1 (attendance always counts), and each task is marked complete based on its specific completion criteria.

**Validates: Requirements 8.2, 8.3, 8.4**

## Error Handling

### Estrategia por componente

| Componente | Error posible | Manejo |
|------------|---------------|--------|
| GreetingBar | Nombre no disponible en localStorage | Fallback: "Hola, Profe" (Req. 1.5) |
| GroupSelector | Dexie query falla | Mostrar "Sin grupos" deshabilitado, log warning |
| GlobalSearch | Query a Dexie falla | Mostrar mensaje "Error al buscar", cerrar modal gracefully |
| NotificationCenter | Conteo falla | Badge oculto (count=0 fallback), log error |
| DailyProgress | Sin grupo activo | Componente no se renderiza (Req. 8.6) |
| TeacherAvatar | Foto corrupta o no cargable | Fallback a iniciales |
| Breadcrumbs | Ruta no mapeada | Mostrar solo "Inicio" como segmento único |
| useViewport | matchMedia no soportado | Fallback: asumir mobile (mobile-first) |

### Principios generales

1. **Nunca crash**: Ningún sub-componente del TopBar debe causar un error que bloquee la aplicación. Cada componente maneja sus propios errores internamente.
2. **Degradación elegante**: Si un hook no puede obtener datos, el sub-componente se oculta o muestra un fallback razonable en lugar de mostrar errores al usuario.
3. **Logging silencioso**: Los errores se registran con `console.warn` para debugging sin interrumpir la experiencia.
4. **Sin estados de carga**: El TopBar nunca muestra spinners. Los datos se renderizan cuando están disponibles; mientras tanto, se usan los valores por defecto.

## Testing Strategy

### Enfoque dual: Unit Tests + Property-Based Tests

**Property-Based Testing (PBT)** con `fast-check`:
- Cada propiedad del documento de correctness se implementa como un test con mínimo 100 iteraciones.
- Las propiedades se etiquetan con formato: `Feature: mejoras-header-topbar, Property N: [texto]`
- Se testean las funciones puras extraídas de los hooks: `getGreetingPrefix(hour)`, `truncarNombre(name)`, `searchFilter(query, data, groupId)`, `formatBadgeCount(count)`, `groupNotifications(items)` (2 categorías: alertas de riesgo, evaluaciones pendientes), `buildBreadcrumbs(path)`, `extractInitials(name)`, `calcDailyProgress(tasks)`.

**Unit Tests (example-based)** con Vitest + Testing Library:
- Renderizado condicional de componentes (mobile vs desktop)
- Interacciones de usuario (click, Escape, focus)
- Integración con AppContext (group selection updates)
- Edge cases: grupos vacíos, datos nulos, 0 notificaciones

### Estructura de archivos de test

```
src/
├── hooks/
│   ├── useGreeting.test.js          # PBT: Properties 1, 2
│   ├── useGlobalSearch.test.js      # PBT: Properties 5, 6, 7
│   ├── useNotifications.test.js     # PBT: Properties 8, 9, 10
│   ├── useBreadcrumbs.test.js       # PBT: Property 11
│   ├── useDailyProgress.test.js     # PBT: Property 13
│   └── useTeacherProfile.test.js    # PBT: Property 12
├── components/common/topbar/
│   ├── GroupSelector.test.js        # Unit: Property 4 + UI interactions
│   ├── TopBar.test.js               # Unit: Property 3 (viewport layout)
│   └── NotificationCenter.test.js   # Unit: UI interactions
```

### Librería PBT: fast-check 4

```javascript
// Ejemplo de configuración
import fc from 'fast-check';

// Mínimo 100 iteraciones por propiedad
const PBT_CONFIG = { numRuns: 100 };

// Tag format
// Feature: mejoras-header-topbar, Property 1: Time-based greeting mapping
```

### Cobertura objetivo

- Funciones puras (hooks utilities): 100% branch coverage via PBT
- Componentes UI: Renderizado correcto y interacciones principales via unit tests
- Edge cases: Todos los fallbacks documentados en Error Handling verificados

