# Design Document: Centro de Configuración (Rediseño)

## Overview

Este diseño describe la consolidación de las pantallas de configuración dispersas (SettingsScreen, ConfigPonderacionesScreen, PeriodoConfigScreen, WizardCicloScreen, GroupManagementScreen) en un único **Centro de Configuración** con secciones colapsables. La nueva pantalla reemplaza la ruta `/configuracion` y ofrece acceso centralizado a: Mi Cuenta, Ciclo Escolar, Grupos, Asignaturas, Temas/Conceptos, Ponderaciones, Áreas de Evaluación y Umbral para el Mapa de Calor.

### Decisiones de diseño clave

1. **Accordion independiente**: Cada sección es un panel colapsable independiente — se permiten múltiples secciones abiertas simultáneamente (no es un accordion estricto donde solo uno se abre a la vez).
2. **Estado local por sección**: Cada sección gestiona su propio estado de edición con hooks internos. No se requiere estado global adicional.
3. **Reutilización de servicios existentes**: Se aprovechan `authService`, `ponderacionService`, `cicloEscolarService`, `groupService`, `topicService` y `validationService` ya implementados. Se crean servicios nuevos solo para `asignaturas` y `agrupacionAsignaturas`.
4. **Nueva tabla Dexie**: Se agregan las tablas `asignaturas` y `agrupacionAsignaturas` al schema (version 9).
5. **Componente por sección**: Cada sección es un componente React independiente para mantener el principio de responsabilidad única.

## Architecture

```mermaid
graph TD
    subgraph "Centro de Configuración (Pantalla)"
        CC[CentroConfiguracionScreen]
        CC --> SEC1[SeccionMiCuenta]
        CC --> SEC2[SeccionCicloEscolar]
        CC --> SEC3[SeccionGrupos]
        CC --> SEC4[SeccionAsignaturas]
        CC --> SEC5[SeccionTemas]
        CC --> SEC6[SeccionPonderaciones]
        CC --> SEC7[SeccionAreasEvaluacion]
        CC --> SEC8[SeccionUmbral]
    end

    subgraph "Componentes Compartidos"
        COLLAPSE[CollapsibleSection]
        CONFIRM[ConfirmDialog]
        FORM[FormField / FormActions]
    end

    subgraph "Servicios (Capa de datos)"
        AUTH[authService]
        CICLO[cicloEscolarService]
        GROUP[groupService]
        ASIG[asignaturaService *nuevo*]
        TOPIC[topicService]
        POND[ponderacionService]
        VAL[validationService]
    end

    subgraph "Base de datos (Dexie)"
        DB[(IndexedDB)]
    end

    SEC1 --> AUTH
    SEC2 --> CICLO
    SEC3 --> GROUP
    SEC4 --> ASIG
    SEC5 --> TOPIC
    SEC6 --> POND
    SEC7 --> POND
    SEC8 --> POND
    AUTH --> DB
    CICLO --> DB
    GROUP --> DB
    ASIG --> DB
    TOPIC --> DB
    POND --> DB
end
```

### Flujo de navegación

- La ruta `/configuracion` renderiza `CentroConfiguracionScreen` (lazy-loaded).
- Las pantallas anteriores (ConfigPonderacionesScreen, PeriodoConfigScreen, WizardCicloScreen) se deprecan. Las rutas antiguas redirigen a `/configuracion`.
- GroupManagementScreen se mantiene accesible desde la navegación principal pero su funcionalidad CRUD también está disponible dentro de la sección Grupos del Centro.

## Components and Interfaces

### Componente principal

```jsx
// src/screens/CentroConfiguracionScreen.jsx
export default function CentroConfiguracionScreen() {
  // Renderiza header + lista de CollapsibleSection
}
```

### CollapsibleSection (componente reutilizable)

```jsx
// src/components/common/CollapsibleSection.jsx
/**
 * @param {{ title: string, icon: React.ReactNode, children: React.ReactNode, defaultExpanded?: boolean }} props
 */
export function CollapsibleSection({ title, icon, children, defaultExpanded = false })
```

- Gestiona estado `expanded` localmente con `useState`.
- Anima la apertura/cierre con CSS transitions en `max-height` o `grid-template-rows`.
- Accesibilidad: `aria-expanded`, `role="region"`, `aria-labelledby`.

### Secciones individuales

| Componente | Archivo | Servicio principal |
|---|---|---|
| `SeccionMiCuenta` | `src/components/configuracion/SeccionMiCuenta.jsx` | authService |
| `SeccionCicloEscolar` | `src/components/configuracion/SeccionCicloEscolar.jsx` | cicloEscolarService (extendido) |
| `SeccionGrupos` | `src/components/configuracion/SeccionGrupos.jsx` | groupService |
| `SeccionAsignaturas` | `src/components/configuracion/SeccionAsignaturas.jsx` | asignaturaService (nuevo) |
| `SeccionTemas` | `src/components/configuracion/SeccionTemas.jsx` | topicService (extendido) |
| `SeccionPonderaciones` | `src/components/configuracion/SeccionPonderaciones.jsx` | ponderacionService |
| `SeccionAreasEvaluacion` | `src/components/configuracion/SeccionAreasEvaluacion.jsx` | ponderacionService |
| `SeccionUmbral` | `src/components/configuracion/SeccionUmbral.jsx` | ponderacionService |

### Interfaces de servicio nuevas

```javascript
// src/services/asignaturaService.js

/**
 * Obtiene todas las asignaturas.
 * @returns {Promise<Array<{ id: string, nombre: string }>>}
 */
export async function getAsignaturas() {}

/**
 * Crea una nueva asignatura.
 * @param {string} nombre - Nombre (2-80 caracteres)
 * @returns {Promise<string>} ID creado
 * @throws {Error} Si nombre duplicado o inválido
 */
export async function createAsignatura(nombre) {}

/**
 * Actualiza el nombre de una asignatura.
 * @param {string} id
 * @param {string} nombre
 * @returns {Promise<void>}
 */
export async function updateAsignatura(id, nombre) {}

/**
 * Elimina una asignatura (solo si no tiene temas ni ponderaciones asociadas).
 * @param {string} id
 * @returns {Promise<void>}
 * @throws {Error} Si tiene dependencias
 */
export async function deleteAsignatura(id) {}

/**
 * Obtiene todas las agrupaciones de asignaturas.
 * @returns {Promise<Array<{ id: string, nombre: string, asignaturasIds: string[] }>>}
 */
export async function getAgrupaciones() {}

/**
 * Crea una nueva agrupación.
 * @param {{ nombre: string, asignaturasIds: string[] }} data
 * @returns {Promise<string>} ID creado
 */
export async function createAgrupacion(data) {}

/**
 * Actualiza una agrupación existente.
 * @param {string} id
 * @param {{ nombre?: string, asignaturasIds?: string[] }} data
 * @returns {Promise<void>}
 */
export async function updateAgrupacion(id, data) {}

/**
 * Elimina una agrupación.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteAgrupacion(id) {}

/**
 * Calcula la calificación promedio de una agrupación para un estudiante y periodo.
 * Excluye asignaturas sin calificación. Retorna null si todas carecen de calificación.
 * @param {string} agrupacionId
 * @param {string} estudianteId
 * @param {string} periodoId
 * @returns {Promise<number|null>}
 */
export async function calcularPromedioAgrupacion(agrupacionId, estudianteId, periodoId) {}
```

### Extensiones a servicios existentes

**cicloEscolarService** — Se agregan funciones para el nuevo modelo de ciclo escolar global:

```javascript
/**
 * Crea un ciclo escolar con periodos auto-generados.
 * @param {{ fechaInicio: string, fechaFin: string, tipoDivision: string }} data
 * @returns {Promise<{ cicloId: string, periodos: Array }>}
 */
export async function crearCicloEscolarGlobal(data) {}

/**
 * Obtiene todos los ciclos escolares.
 * @returns {Promise<Array<{ id, fechaInicio, fechaFin, tipoDivision, periodos }>>}
 */
export async function getCiclosEscolares() {}

/**
 * Elimina un ciclo escolar y sus periodos (si no tiene calificaciones).
 * @param {string} cicloId
 * @returns {Promise<void>}
 */
export async function eliminarCicloEscolar(cicloId) {}
```

**authService** — Se agregan funciones de edición de perfil:

```javascript
/**
 * Actualiza nombre y email del usuario activo.
 * @param {{ nombre?: string, email?: string, foto?: Blob }} data
 * @returns {Promise<void>}
 */
export async function updateProfile(data) {}

/**
 * Cambia la contraseña del usuario activo.
 * @param {{ passwordActual: string, passwordNueva: string }} data
 * @returns {Promise<void>}
 */
export async function changePassword(data) {}
```

## Data Models

### Tablas nuevas (Dexie Version 9)

```javascript
// Asignaturas independientes del grupo
asignaturas: '++id, nombre'

// Agrupaciones de asignaturas (promedio conjunto)
agrupacionAsignaturas: '++id, nombre'

// Ciclos escolares globales (no por grupo)
ciclosEscolares: '++id, fechaInicio, fechaFin, tipoDivision'

// Periodos del ciclo escolar global
periodosGlobales: '++id, cicloEscolarId, nombre, fechaInicio, fechaFin, [cicloEscolarId+nombre]'
```

### Esquema de entidades nuevas

```
Asignatura {
  id: number (autoincrement)
  nombre: string (2-80 caracteres, único case-insensitive)
}

AgrupacionAsignaturas {
  id: number (autoincrement)
  nombre: string (2-80 caracteres, único case-insensitive)
  asignaturasIds: string[] (IDs de asignaturas miembro, 2-10 elementos)
}

CicloEscolar (global) {
  id: number (autoincrement)
  fechaInicio: string (ISO date)
  fechaFin: string (ISO date)
  tipoDivision: 'bimestre' | 'trimestre' | 'semestre' | 'cuatrimestre'
}

PeriodoGlobal {
  id: number (autoincrement)
  cicloEscolarId: number (FK → ciclosEscolares)
  nombre: string (ej. "Bimestre 1")
  fechaInicio: string (ISO date)
  fechaFin: string (ISO date)
}
```

### Modificaciones a tablas existentes

- **temas**: Se agrega campo `asignaturaId` (FK opcional → asignaturas). Temas existentes sin asignatura mantienen `asignaturaId: null`.
- **ponderaciones**: El campo `materiaId` pasa a referenciar `asignaturas.id` en lugar de `temas.id`. Se agrega `periodoId` que referencia `periodosGlobales.id`.
- **grupos**: Se agrega campo `cicloEscolarId` (FK → ciclosEscolares) y `ponderacionConfigId` (referencia a configuración de ponderación asignada).
- **sesionUsuario**: Se agrega campo `foto` (Blob, nullable) para almacenar la imagen de perfil.

### Relaciones entre entidades

```mermaid
erDiagram
    CicloEscolar ||--o{ PeriodoGlobal : "divide en"
    CicloEscolar ||--o{ Grupo : "contiene"
    Asignatura ||--o{ Tema : "agrupa"
    Asignatura ||--o{ Ponderacion : "tiene pesos"
    PeriodoGlobal ||--o{ Ponderacion : "por periodo"
    AreaEvaluacion ||--o{ Ponderacion : "categoría"
    AgrupacionAsignaturas }o--o{ Asignatura : "promedia"
    Grupo ||--o{ Estudiante : "contiene"
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Toggle round-trip (expand/collapse)

*For any* section in the Centro de Configuración, expanding it and then collapsing it should return the section to its original collapsed state, and the inverse (collapse then expand) should leave it expanded.

**Validates: Requirements 1.3, 1.4**

### Property 2: Multiple sections remain independently expanded

*For any* pair of distinct sections, expanding both should result in both remaining expanded — expanding one section should never collapse another.

**Validates: Requirements 1.5**

### Property 3: Initials generation from name

*For any* non-empty name string, the initials generation function should produce a string of 1-2 uppercase characters taken from the first letter of the first and (if present) second word of the name.

**Validates: Requirements 2.3**

### Property 4: Profile photo file validation

*For any* file metadata (type, size), the photo validation function should accept the file if and only if the MIME type is `image/jpeg` or `image/png` AND the size is ≤ 2 MB (2,097,152 bytes).

**Validates: Requirements 3.2**

### Property 5: Password hash round-trip

*For any* valid password string (8-128 characters), after storing its SHA-256 hash and then verifying the same password against the stored hash, the verification should succeed. For any different password, verification should fail.

**Validates: Requirements 4.2, 4.6**

### Property 6: Password strength validation

*For any* string, the password validation function should accept if and only if the string length is between 8 and 128 characters (inclusive).

**Validates: Requirements 4.4**

### Property 7: Active cycle identification

*For any* list of cycle objects with varying `fechaFin` dates, the function that identifies the active cycle should return the cycle whose `fechaFin` is strictly greater than the current date. If no such cycle exists, it should return null.

**Validates: Requirements 5.1**

### Property 8: Period auto-generation

*For any* valid date range (fechaFin > fechaInicio) and division type (bimestre → 5, trimestre → 3, semestre → 2, cuatrimestre → 3), the period generation function should produce exactly N periods with sequential names in format "[Tipo] [i]", where each period's dates fall within the cycle range, and the periods collectively cover the full range without gaps.

**Validates: Requirements 6.3**

### Property 9: Cycle date validation

*For any* pair of dates (fechaInicio, fechaFin), the cycle date validation should accept if and only if fechaFin is at least 1 day after fechaInicio.

**Validates: Requirements 6.5**

### Property 10: Period non-overlap validation

*For any* list of period date ranges within a cycle, the overlap validation function should accept if and only if: (a) no two periods overlap (the start of each period is after the end of the previous), and (b) all period dates fall within the cycle's start and end range.

**Validates: Requirements 6.7**

### Property 11: CSV student parsing

*For any* valid CSV string containing rows with "nombre,numero" format, the parser should produce an array of student objects where each object's `nombreCompleto` matches the first column and `numeroDeLista` matches the parsed integer of the second column.

**Validates: Requirements 9.3**

### Property 12: Duplicate student detection

*For any* list of student entries, the duplicate detection function should flag an entry as duplicate if and only if another entry in the list (or existing group members) has the same `nombreCompleto` (case-insensitive) or the same `numeroDeLista`.

**Validates: Requirements 9.4**

### Property 13: Student import limit validation

*For any* group with N existing students and an import batch of M students, the limit validation should reject if and only if N + M > 60.

**Validates: Requirements 9.8**

### Property 14: Entity name validation (2-80 characters)

*For any* string, the name validation function for asignaturas and agrupaciones should accept if and only if the trimmed string length is between 2 and 80 characters (inclusive).

**Validates: Requirements 11.2, 14.1**

### Property 15: Case-insensitive uniqueness check

*For any* two strings A and B, the uniqueness check should flag them as duplicates if and only if `A.trim().toLowerCase() === B.trim().toLowerCase()`.

**Validates: Requirements 11.3, 14.3, 15.3**

### Property 16: Tema-asignatura grouping

*For any* list of temas with `asignaturaId` fields, the grouping function should produce groups where each group contains only temas with the same `asignaturaId`, and every tema appears in exactly one group.

**Validates: Requirements 12.4**

### Property 17: Ponderaciones sum validation

*For any* array of positive numbers representing evaluation weights, the validation function should accept if and only if the sum equals exactly 100.

**Validates: Requirements 13.3**

### Property 18: Agrupación member count validation

*For any* array of asignatura IDs, the member count validation should accept if and only if the array length is between 2 and 10 (inclusive).

**Validates: Requirements 14.2**

### Property 19: Agrupación average calculation

*For any* array of nullable numeric values (representing calificaciones of member asignaturas), the average function should return the arithmetic mean of non-null values. If all values are null, it should return null.

**Validates: Requirements 14.4, 14.7**

### Property 20: Asignatura exclusive membership

*For any* asignatura and set of existing agrupaciones, the asignatura should be marked as unavailable for selection if and only if its ID appears in the `asignaturasIds` array of any existing agrupación.

**Validates: Requirements 14.5**

### Property 21: Umbral validation

*For any* pair of numbers (verde, amarillo), the umbral validation function should accept if and only if both values are in the range [0, 10] and verde is strictly greater than amarillo.

**Validates: Requirements 16.2, 16.3**

## Error Handling

### Estrategia general

- Todos los errores de validación se muestran inline debajo del campo correspondiente con estilo `color: var(--color-peligro)`.
- Los errores de operaciones async (eliminación bloqueada, duplicados) se muestran mediante un toast o banner en la parte superior de la sección.
- Los diálogos de confirmación para eliminaciones destructivas usan el componente `ConfirmDialog` existente.

### Errores por sección

| Sección | Error | Mensaje |
|---|---|---|
| Mi Cuenta | Email duplicado | "El correo ya tiene una cuenta asociada" |
| Mi Cuenta | Contraseña incorrecta | "La contraseña actual es incorrecta" |
| Mi Cuenta | Contraseñas no coinciden | "Las contraseñas no coinciden" |
| Mi Cuenta | Foto inválida | "La foto debe ser JPG o PNG de máximo 2 MB" |
| Ciclo Escolar | Fechas inválidas | "La fecha de fin debe ser posterior a la fecha de inicio" |
| Ciclo Escolar | Periodos solapados | "Conflicto de fechas: [detalle del solapamiento]" |
| Ciclo Escolar | Eliminación bloqueada | "No se puede eliminar un ciclo escolar con calificaciones registradas" |
| Grupos | Grupo duplicado | "Ya existe un grupo con esa combinación de grado, nombre y ciclo" |
| Grupos | Límite excedido | "Se excede el límite máximo de 60 estudiantes por grupo" |
| Grupos | Archivo inválido | "El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre." |
| Asignaturas | Nombre duplicado | "Ya existe una asignatura con ese nombre" |
| Asignaturas | Eliminación bloqueada | "No se puede eliminar una asignatura que tiene temas o ponderaciones asociadas" |
| Agrupaciones | Nombre duplicado | "Ya existe una agrupación con ese nombre" |
| Áreas | Nombre duplicado | "El nombre del área ya está en uso" |
| Áreas | Eliminación bloqueada | "No se puede eliminar un área con calificaciones registradas" |
| Ponderaciones | Suma ≠ 100% | "La suma de ponderaciones debe ser exactamente 100%" |
| Umbral | Verde ≤ amarillo | "El umbral verde debe ser mayor que el umbral amarillo" |

### Recuperación ante fallos

- Las operaciones de escritura en Dexie son transaccionales por tabla. Si un `bulkAdd` falla, los datos parciales no se persisten.
- Si la sesión activa no se encuentra al cargar Mi Cuenta, se redirige al login.
- Los formularios preservan los datos ingresados cuando la validación falla (no se limpian).

## Testing Strategy

### Property-Based Testing (fast-check)

Se utiliza **fast-check** (ya instalado en el proyecto) para validar las propiedades de correctness definidas arriba. Cada test ejecuta un mínimo de **100 iteraciones**.

**Archivos de test:**
- `src/services/asignaturaService.test.js` — Properties 14, 15, 16, 18, 19, 20
- `src/services/cicloEscolarService.test.js` — Properties 7, 8, 9, 10
- `src/services/ponderacionService.test.js` — Properties 17, 21
- `src/services/authService.test.js` — Properties 5, 6
- `src/services/importacionService.test.js` — Properties 11, 12, 13
- `src/components/configuracion/CollapsibleSection.test.js` — Properties 1, 2
- `src/services/configuracionUtils.test.js` — Properties 3, 4, 15

**Formato de tag en cada test:**
```javascript
// Feature: configuracion-redesign, Property 19: Agrupación average calculation
```

### Unit Tests (example-based)

- Verificar orden de secciones renderizadas (Req 1.1)
- Verificar estado inicial colapsado (Req 1.2)
- Verificar flujo de edición de perfil: abrir, editar, cancelar (Req 3.1, 3.5)
- Verificar cambio de contraseña con contraseña incorrecta (Req 4.3)
- Verificar opciones de división de ciclo (Req 6.2)
- Verificar diálogo de confirmación de eliminación (Req 7.2)
- Verificar pre-llenado de formulario de edición (Req 7.1)

### Integration Tests

- Flujo completo: crear ciclo → verificar periodos en eventosCalendario (Req 6.9)
- Flujo completo: crear grupo → importar CSV → verificar estudiantes en DB (Req 9.6)
- Flujo completo: crear asignatura → crear tema con asignaturaId → verificar relación (Req 12.3)
- Flujo completo: guardar ponderaciones → verificar registros en tabla ponderaciones (Req 13.5)
- Flujo completo: guardar umbrales → verificar tabla configuracion (Req 16.5)
- Eliminación bloqueada: ciclo con calificaciones, asignatura con temas, área con calificaciones

### Cobertura esperada

| Tipo de test | Cantidad aprox. | Propósito |
|---|---|---|
| Property-based | 21 propiedades × 100+ iteraciones | Validar invariantes universales |
| Unit (example) | ~15 tests | Verificar flujos UI específicos |
| Integration | ~8 tests | Verificar persistencia end-to-end |
