# Design Document: Mejoras Pedagógicas para Reportes

## Overview

Este diseño cubre 10 mejoras pedagógicas al módulo de reportes del sistema de Trackeo de Calificaciones. Las mejoras se organizan en tres categorías:

1. **Cálculos y visualización de datos** (Req 1-3, 5-6): Promedios en spreadsheet, comparativo alumno/grupo, ponderaciones, evolución trimestral, correlación asistencia-calificaciones.
2. **Alineación SEP** (Req 4, 7, 10): Escala de desempeño oficial, templates de recomendaciones, presets de periodos.
3. **Presentación institucional** (Req 8-9): Agrupaciones en reportes, datos de escuela en PDFs.

### Decisiones de Diseño Clave

- **Funciones puras para cálculos**: Todos los algoritmos de promedio, correlación y fechas se implementan como funciones puras exportadas desde servicios, facilitando testing con fast-check.
- **Extensión de servicios existentes**: Se extienden `reportePadreService`, `reportesService` y `calificacionesSpreadsheetService` en lugar de crear servicios nuevos.
- **Nuevo servicio dedicado**: `correlacionService.js` para lógica de correlación asistencia-calificaciones y `templateRecomendacionesService.js` para templates.
- **Sin cambios de schema DB**: Se reutiliza la tabla `configuracion` (clave-valor) para datos de escuela. No se requieren tablas nuevas.

## Architecture

### Diagrama de Componentes Modificados

```mermaid
graph TD
    subgraph Screens
        RS[ReportesScreen.jsx]
        RPS[ReportePadreScreen.jsx]
        CS[ConfiguracionScreen.jsx]
    end

    subgraph Components_New
        ELC[EvolucionLineChart.jsx]
        CAP[CorrelacionAlertPanel.jsx]
        TPR[TemplateSuggestion.jsx]
        EscSEP[EscalaSEPBlock.jsx]
        AGToggle[AgrupacionToggle.jsx]
        PresetBtn[PresetSEPButton.jsx]
    end

    subgraph Components_Modified
        RP[ReportePreview.jsx]
        SS[SpreadsheetTable.jsx]
    end

    subgraph Services_Modified
        RServ[reportesService.js]
        RPServ[reportePadreService.js]
        CSSServ[calificacionesSpreadsheetService.js]
        CEServ[cicloEscolarService.js]
    end

    subgraph Services_New
        CorrServ[correlacionService.js]
        TplServ[templateRecomendacionesService.js]
        PromServ[promedioService.js]
        AgrupServ[agrupacionReportesService.js]
        EscuelaServ[escuelaConfigService.js]
    end

    subgraph Data
        DB[(Dexie DB)]
        Config[configuracion table]
    end

    RS --> ELC
    RS --> CAP
    RS --> AGToggle
    RPS --> RP
    RP --> TPR
    RP --> EscSEP
    CS --> PresetBtn

    ELC --> RServ
    CAP --> CorrServ
    RP --> RPServ
    SS --> PromServ
    AGToggle --> AgrupServ
    PresetBtn --> CEServ

    RServ --> DB
    RPServ --> DB
    CorrServ --> DB
    PromServ --> CSSServ
    AgrupServ --> DB
    EscuelaServ --> Config
    CEServ --> DB
end
```

### Flujo de Datos Principal

```mermaid
sequenceDiagram
    participant U as Docente
    participant RS as ReportesScreen
    participant PS as promedioService
    participant CS as correlacionService
    participant DB as Dexie DB

    U->>RS: Selecciona grupo + periodo
    RS->>DB: Query calificaciones, asistencias
    RS->>PS: calcularPromediosPorPeriodo(grupoId, periodos)
    PS-->>RS: { alumno: [...], grupo: [...] }
    RS->>CS: calcularCorrelacion(grupoId, periodoId)
    CS-->>RS: { mensaje, diferencia, hayAlerta }
    RS->>RS: Render EvolucionLineChart + CorrelacionAlertPanel
```

## Components and Interfaces

### Nuevos Componentes

#### 1. EvolucionLineChart (src/components/reportes/EvolucionLineChart.jsx)

```jsx
/**
 * Gráfica de evolución trimestral usando Recharts LineChart.
 * @param {Object} props
 * @param {Array<{periodo: string, promedioAlumno: number|null, promedioGrupo: number}>} props.data
 * @param {boolean} props.mostrarAlumno - Si hay alumno seleccionado
 */
```

#### 2. CorrelacionAlertPanel (src/components/reportes/CorrelacionAlertPanel.jsx)

```jsx
/**
 * Panel de alertas de correlación asistencia-calificaciones.
 * @param {Object} props
 * @param {string} props.mensaje - Mensaje descriptivo de la correlación
 * @param {number|null} props.diferencia - Diferencia de promedios (puntos)
 * @param {boolean} props.hayAlerta - Si hay estudiantes bajo 80% asistencia
 * @param {boolean} props.sinDatos - Si no hay datos de asistencia
 */
```

#### 3. TemplateSuggestion (src/components/reportes/TemplateSuggestion.jsx)

```jsx
/**
 * Sugerencia de template de observaciones basado en nivel SEP.
 * @param {Object} props
 * @param {string} props.textoSugerido - Texto del template
 * @param {Function} props.onAceptar - Inserta texto tal cual
 * @param {Function} props.onEditar - Inserta texto en modo editable
 * @param {Function} props.onIgnorar - Descarta sugerencia
 */
```

#### 4. EscalaSEPBlock (src/components/reportes/EscalaSEPBlock.jsx)

```jsx
/**
 * Bloque informativo con la escala de referencia SEP (4 niveles).
 * Se usa en ReportePreview y en la generación de PDF.
 * No recibe props — contenido estático.
 */
```

#### 5. AgrupacionToggle (src/components/reportes/AgrupacionToggle.jsx)

```jsx
/**
 * Toggle para alternar vista individual vs agrupada en reportes.
 * @param {Object} props
 * @param {boolean} props.activo - Estado del toggle
 * @param {Function} props.onChange - Callback al cambiar
 * @param {boolean} props.disabled - Deshabilitado si no hay agrupaciones
 * @param {string} [props.tooltip] - Mensaje de tooltip cuando disabled
 */
```

#### 6. PresetSEPButton (src/components/configuracion/PresetSEPButton.jsx)

```jsx
/**
 * Botón "Usar distribución SEP oficial" para pre-llenar fechas de trimestres.
 * @param {Object} props
 * @param {Function} props.onApplyPreset - Callback con {tipoDivision, periodos[]}
 */
```

### Componentes Modificados

#### SpreadsheetTable — Extensiones

- Nueva columna final "Promedio" por estudiante (calculada por `calcularPromedioFila`)
- Nueva fila final "Promedio del grupo" (calculada por `calcularPromedioColumna`)
- Celdas de promedio usan estilo `styles.promedioCell` (fondo sutil, font-weight 600)
- Valor "—" cuando no hay calificaciones

#### ReportePreview — Extensiones

- Sección nueva: comparativo alumno vs grupo (después de tabla calificaciones)
- Sección nueva: desglose de ponderaciones (colapsable por asignatura)
- Sección nueva: EscalaSEPBlock (después de calificaciones, antes de asistencia)
- Integración con TemplateSuggestion en sección de observaciones

### Nuevos Servicios

#### promedioService.js (src/services/promedioService.js)

```javascript
/**
 * Funciones puras para cálculo de promedios.
 */

/**
 * Calcula el promedio aritmético de un array de calificaciones.
 * @param {number[]} calificaciones - Array de valores 0-10
 * @returns {number|null} Promedio redondeado a 1 decimal, o null si array vacío
 */
export function calcularPromedio(calificaciones) {}

/**
 * Calcula el promedio ponderado dadas calificaciones y sus pesos.
 * @param {Array<{valor: number|null, peso: number}>} items - Pares valor/peso
 * @returns {number|null} Promedio ponderado, o null si no hay valores
 */
export function calcularPromedioPonderado(items) {}

/**
 * Calcula promedios por fila (por estudiante) para el spreadsheet.
 * @param {Object} gradesMap - { estudianteId: { evaluacionId: valor } }
 * @param {string[]} evaluacionIds - IDs de evaluaciones visibles
 * @returns {Object} { estudianteId: number|null }
 */
export function calcularPromediosFila(gradesMap, evaluacionIds) {}

/**
 * Calcula promedios por columna (por evaluación) para el spreadsheet.
 * @param {Object} gradesMap - { estudianteId: { evaluacionId: valor } }
 * @param {string[]} estudianteIds - IDs de estudiantes activos
 * @returns {Object} { evaluacionId: number|null }
 */
export function calcularPromediosColumna(gradesMap, estudianteIds) {}

/**
 * Calcula promedios por periodo para la gráfica de evolución.
 * @param {Array<{periodoId: string, calificaciones: number[]}>} datosPorPeriodo
 * @returns {Array<{periodoId: string, promedio: number|null}>}
 */
export function calcularPromediosPorPeriodo(datosPorPeriodo) {}
```

#### correlacionService.js (src/services/correlacionService.js)

```javascript
/**
 * Servicio de análisis de correlación asistencia-calificaciones.
 */

/**
 * Calcula la correlación entre asistencia y calificaciones de un grupo.
 * Función pura que recibe datos pre-procesados.
 * @param {Array<{estudianteId: string, porcentajeAsistencia: number, promedioCalif: number}>} datos
 * @param {number} umbralAsistencia - Porcentaje mínimo (default 80)
 * @returns {{
 *   hayAlerta: boolean,
 *   diferencia: number|null,
 *   mensaje: string,
 *   estudiantesEnRiesgo: number,
 *   totalEstudiantes: number
 * }}
 */
export function calcularCorrelacion(datos, umbralAsistencia = 80) {}

/**
 * Obtiene datos de correlación para un grupo y periodo desde la DB.
 * @param {string} grupoId
 * @param {string} periodoId
 * @returns {Promise<Object>} Resultado de calcularCorrelacion
 */
export async function getCorrelacionGrupo(grupoId, periodoId) {}
```

#### templateRecomendacionesService.js (src/services/templateRecomendacionesService.js)

```javascript
/**
 * Servicio de templates de recomendaciones para padres.
 */

/** Mapa de templates por nivel SEP */
export const TEMPLATES_SEP = {
  IV: "Felicitamos a {nombre} por su excelente desempeño...",
  III: "Reconocemos el buen esfuerzo de {nombre}...",
  II: "{nombre} presenta áreas de oportunidad en {asignaturas}...",
  I: "Es necesario agendar una reunión para establecer un plan de apoyo para {nombre}..."
};

/**
 * Genera el texto de recomendación personalizado según el nivel SEP.
 * @param {string} nivelSEP - 'I'|'II'|'III'|'IV'
 * @param {string} nombreAlumno - Nombre del estudiante
 * @param {string[]} areasMejora - Asignaturas con bajo desempeño
 * @returns {string} Texto limitado a 500 caracteres
 */
export function generarRecomendacion(nivelSEP, nombreAlumno, areasMejora) {}

/**
 * Clasifica el nivel SEP y genera la recomendación completa.
 * @param {number} promedio - Promedio general del alumno
 * @param {string} nombreAlumno
 * @param {string[]} areasMejora
 * @returns {{ nivelSEP: string, texto: string }}
 */
export function obtenerSugerenciaTemplate(promedio, nombreAlumno, areasMejora) {}
```

#### agrupacionReportesService.js (src/services/agrupacionReportesService.js)

```javascript
/**
 * Servicio para transformar datos de reporte según agrupaciones de asignaturas.
 */

/**
 * Aplica agrupaciones a una lista de calificaciones por asignatura.
 * Función pura: las asignaturas miembro de una agrupación se reemplazan
 * por una sola entrada con el promedio del grupo.
 *
 * @param {Array<{asignaturaId: string, nombre: string, promedio: number|null}>} calificaciones
 * @param {Array<{id: string, nombre: string, asignaturaIds: string[]}>} agrupaciones
 * @returns {Array<{nombre: string, promedio: number|null, esAgrupacion: boolean}>}
 */
export function aplicarAgrupaciones(calificaciones, agrupaciones) {}

/**
 * Obtiene las agrupaciones configuradas con sus asignaturas miembro.
 * @returns {Promise<Array<{id, nombre, asignaturaIds}>>}
 */
export async function getAgrupacionesConAsignaturas() {}
```

#### escuelaConfigService.js (src/services/escuelaConfigService.js)

```javascript
/**
 * Servicio para datos institucionales de la escuela.
 */

/**
 * Obtiene datos de escuela desde tabla configuracion.
 * @returns {Promise<{nombreEscuela: string|null, cct: string|null, nombreMaestro: string|null}>}
 */
export async function getDatosEscuela() {}

/**
 * Guarda datos de escuela en tabla configuracion.
 * @param {{nombreEscuela: string, cct: string, nombreMaestro: string}} datos
 * @throws Error si CCT no tiene formato válido (10 chars alfanuméricos)
 */
export async function saveDatosEscuela(datos) {}

/**
 * Valida el formato del CCT (10 caracteres alfanuméricos).
 * Función pura.
 * @param {string} cct
 * @returns {boolean}
 */
export function validarCCT(cct) {}
```

### Extensiones a Servicios Existentes

#### cicloEscolarService.js — Nueva función

```javascript
/**
 * Genera las fechas preset SEP para los 3 trimestres oficiales.
 * Función pura.
 * @param {number} mes - Mes actual (1-12)
 * @param {number} anio - Año actual
 * @returns {{
 *   cicloAnioInicio: number,
 *   tipoDivision: 'trimestre',
 *   periodos: Array<{nombre: string, fechaInicio: string, fechaFin: string}>
 * }}
 */
export function generarPresetSEP(mes, anio) {}
```

#### reportePadreService.js — Extensiones

- `generarDatosReporte` incluye nuevo campo `comparativo: { alumno, grupo }`
- `generarDatosReporte` incluye nuevo campo `desglosePonderaciones: [...]`
- `generarPDF` incluye sección de Escala SEP y datos de escuela en header
- `generarTextoWhatsApp` incluye línea de comparativo con emoji

## Data Models

### No se requieren tablas nuevas

Todos los datos adicionales se almacenan en la tabla existente `configuracion` (clave-valor):

| Clave | Tipo valor | Descripción |
|-------|-----------|-------------|
| `nombre_escuela` | string (max 100) | Nombre de la institución |
| `cct_escuela` | string (10 alfanumérico) | Clave del Centro de Trabajo |
| `nombre_maestro` | string (max 100) | Nombre completo del docente |

### Estructuras de Datos en Memoria

#### Datos de Evolución Trimestral

```javascript
/** Estructura para EvolucionLineChart */
const evolucionData = [
  { periodo: 'Trimestre 1', promedioAlumno: 8.5, promedioGrupo: 7.8 },
  { periodo: 'Trimestre 2', promedioAlumno: null, promedioGrupo: 8.0 },
  { periodo: 'Trimestre 3', promedioAlumno: 9.1, promedioGrupo: 8.2 }
];
```

#### Datos de Correlación

```javascript
/** Resultado de calcularCorrelacion */
const correlacionResult = {
  hayAlerta: true,
  diferencia: 1.8,
  mensaje: 'Los alumnos con asistencia <80% tienen promedio 1.8 puntos menor que el resto',
  estudiantesEnRiesgo: 4,
  totalEstudiantes: 30
};
```

#### Datos de Desglose de Ponderaciones

```javascript
/** Estructura por asignatura en ReportePreview */
const desglosePonderaciones = [
  {
    asignatura: 'Matemáticas',
    areas: [
      { nombre: 'Examen', peso: 40, calificacion: 8.5 },
      { nombre: 'Tarea', peso: 30, calificacion: 9.0 },
      { nombre: 'Participación', peso: 30, calificacion: null }
    ],
    promedioFinal: 8.7
  }
];
```

#### Datos de Agrupación Transformados

```javascript
/** Resultado de aplicarAgrupaciones */
const datosAgrupados = [
  { nombre: 'Lenguaje', promedio: 8.3, esAgrupacion: true },
  { nombre: 'Matemáticas', promedio: 7.5, esAgrupacion: false },
  { nombre: 'Ciencias', promedio: null, esAgrupacion: true }
];
```

#### Preset SEP

```javascript
/** Resultado de generarPresetSEP(10, 2024) */
const presetResult = {
  cicloAnioInicio: 2024,
  tipoDivision: 'trimestre',
  periodos: [
    { nombre: 'Trimestre 1', fechaInicio: '2024-09-01', fechaFin: '2024-11-30' },
    { nombre: 'Trimestre 2', fechaInicio: '2024-12-01', fechaFin: '2025-03-31' },
    { nombre: 'Trimestre 3', fechaInicio: '2025-04-01', fechaFin: '2025-07-15' }
  ]
};
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Cálculo de promedio aritmético

*For any* non-empty array of valid calificaciones (números entre 0 y 10), `calcularPromedio` SHALL return a value equal to the sum of all values divided by the count, rounded to 1 decimal place. For an empty array, SHALL return null.

**Validates: Requirements 1.1, 1.2**

### Property 2: Cálculo de promedio ponderado

*For any* array of pares {valor, peso} donde los pesos suman exactamente 100 y cada valor es un número entre 0 y 10 (o null), `calcularPromedioPonderado` SHALL return sum(valor_i × peso_i) / 100, excluyendo pares con valor null, redondeado a 1 decimal. Si todos los valores son null, SHALL return null.

**Validates: Requirements 3.1**

### Property 3: Formato WhatsApp del comparativo

*For any* par de promedios válidos (números 0-10 con 1 decimal), el texto WhatsApp generado por `generarTextoWhatsApp` SHALL contener la cadena "📊 Promedio de su hijo: {X} | Promedio del grupo: {Y}" donde X e Y son los promedios proporcionados.

**Validates: Requirements 2.3**

### Property 4: Promedios por periodo para evolución trimestral

*For any* conjunto de calificaciones particionado por periodo, `calcularPromediosPorPeriodo` SHALL producir un array donde cada entrada tiene el promedio correcto de las calificaciones de ese periodo (sum/count redondeado a 1 decimal), y periodos sin calificaciones tienen promedio null.

**Validates: Requirements 5.2**

### Property 5: Cálculo de correlación asistencia-calificaciones

*For any* array de datos {porcentajeAsistencia, promedioCalif} con al menos un estudiante con asistencia < 80%, `calcularCorrelacion` SHALL retornar hayAlerta=true y diferencia igual a la diferencia entre el promedio de calificaciones del grupo con asistencia ≥80% menos el promedio de calificaciones del grupo con asistencia <80%. Si todos tienen ≥80%, hayAlerta=false.

**Validates: Requirements 6.2**

### Property 6: Clasificación de nivel SEP y selección de template

*For any* promedio entre 0 y 10, `obtenerSugerenciaTemplate` SHALL clasificar el nivel SEP correctamente (IV si promedio=10, III si 8≤promedio≤9, II si 6≤promedio≤7, I si promedio≤5) y retornar un texto no vacío correspondiente al template de ese nivel.

**Validates: Requirements 7.1**

### Property 7: Template no excede 500 caracteres

*For any* combinación de nivel SEP, nombre de alumno (1-100 chars) y lista de áreas de mejora (0-10 asignaturas de 1-100 chars cada una), `generarRecomendacion` SHALL retornar un string de longitud ≤ 500 caracteres.

**Validates: Requirements 7.4**

### Property 8: Template incluye áreas de mejora

*For any* lista no vacía de asignaturas como áreas de mejora y un nivel SEP de II o I, `generarRecomendacion` SHALL producir un texto que contiene al menos la primera asignatura de la lista de áreas de mejora.

**Validates: Requirements 7.5**

### Property 9: Transformación de agrupaciones preserva datos

*For any* lista de calificaciones por asignatura y conjunto de agrupaciones, `aplicarAgrupaciones` SHALL producir una lista donde: (a) la cantidad de filas es igual a asignaturas_no_agrupadas + cantidad_de_agrupaciones, (b) cada agrupación tiene promedio igual al promedio aritmético de las calificaciones de sus asignaturas miembro, y (c) las asignaturas no agrupadas mantienen su promedio original sin cambios.

**Validates: Requirements 8.2, 8.3**

### Property 10: Validación de CCT

*For any* string de exactamente 10 caracteres alfanuméricos (letras A-Z mayúsculas/minúsculas + dígitos 0-9), `validarCCT` SHALL retornar true. Para cualquier string que no cumpla estas condiciones (distinta longitud, caracteres especiales, vacío), SHALL retornar false.

**Validates: Requirements 9.3**

### Property 11: Preset SEP genera fechas correctas

*For any* combinación de mes (1-12) y año (2020-2100), `generarPresetSEP` SHALL producir: (a) exactamente 3 periodos, (b) cicloAnioInicio = año si mes ∈ [8,12], o año-1 si mes ∈ [1,7], (c) Trimestre 1 con fechaInicio = 1 septiembre del cicloAnioInicio y fechaFin = 30 noviembre del cicloAnioInicio, (d) Trimestre 2 con fechaInicio = 1 diciembre del cicloAnioInicio y fechaFin = 31 marzo del cicloAnioInicio+1, (e) Trimestre 3 con fechaInicio = 1 abril del cicloAnioInicio+1 y fechaFin = 15 julio del cicloAnioInicio+1.

**Validates: Requirements 10.2, 10.3, 10.5**

## Error Handling

### Estrategia General

| Escenario | Manejo |
|-----------|--------|
| Sin calificaciones para promedio | Mostrar "—" (null → UI muestra guión) |
| Sin asistencia para correlación | Mensaje "Sin datos de asistencia para calcular correlación" |
| Sin ponderaciones configuradas | Fallback a promedio simple |
| Sin agrupaciones configuradas | Toggle deshabilitado con tooltip |
| Datos de escuela no configurados | PDF sin header institucional + warning toast |
| CCT inválido al guardar | Error inline en formulario |
| Template excede 500 chars | Truncar automáticamente |
| Periodo sin calificaciones en evolución | Punto omitido (null en data) |
| Error de DB al consultar | Toast de error genérico, UI muestra estado vacío |

### Validaciones de Entrada

- **CCT**: exactamente 10 caracteres alfanuméricos (`/^[A-Za-z0-9]{10}$/`)
- **Nombre escuela**: 1-100 caracteres, no solo espacios
- **Nombre maestro**: 1-100 caracteres, no solo espacios
- **Observaciones**: máximo 500 caracteres
- **Calificaciones**: 0-10, múltiplos de 0.1
- **Pesos de ponderación**: 1-100, suma exacta de 100

## Testing Strategy

### Enfoque Dual: Unit Tests + Property-Based Tests

Este feature es altamente adecuado para property-based testing porque la mayoría de la lógica consiste en funciones puras de cálculo numérico (promedios, correlaciones, fechas) con espacios de entrada amplios y propiedades universales verificables.

### Property-Based Tests (fast-check)

- **Librería**: fast-check 4 (ya instalada en el proyecto)
- **Configuración**: Mínimo 100 iteraciones por propiedad
- **Runner**: Vitest con `test.prop` o `fc.assert(fc.property(...))`
- **Archivos**: `src/services/__tests__/promedioService.property.test.js`, `src/services/__tests__/correlacionService.property.test.js`, etc.

Cada test debe incluir un tag en formato:
```
// Feature: mejoras-pedagogicas-reportes, Property {N}: {descripción}
```

#### Tests de Propiedad a Implementar

| # | Propiedad | Servicio | Generadores |
|---|-----------|----------|-------------|
| 1 | Promedio aritmético | promedioService | `fc.array(fc.float({min:0, max:10, noNaN:true}))` |
| 2 | Promedio ponderado | promedioService | Pesos sumando 100 + valores 0-10 |
| 3 | WhatsApp comparativo | reportePadreService | `fc.float({min:0, max:10})` pares |
| 4 | Promedios por periodo | promedioService | Array de arrays de grades |
| 5 | Correlación | correlacionService | Array de {asistencia%, promedio} |
| 6 | Clasificación SEP + template | templateRecomendacionesService | `fc.float({min:0, max:10})` |
| 7 | Template max 500 chars | templateRecomendacionesService | Nombres + asignaturas largos |
| 8 | Template incluye áreas | templateRecomendacionesService | Listas de asignaturas |
| 9 | Agrupaciones | agrupacionReportesService | Listas de calificaciones + agrupaciones |
| 10 | Validación CCT | escuelaConfigService | `fc.string()` + strings válidos |
| 11 | Preset SEP fechas | cicloEscolarService | `fc.integer({min:1, max:12})` + año |

### Unit Tests (example-based)

- Verificar UI reactiva (promedio se actualiza al cambiar calificación)
- Verificar renderizado de componentes nuevos con datos mock
- Verificar PDF incluye secciones correctas (integration tests con mock de jsPDF)
- Verificar toggle deshabilitado sin agrupaciones
- Verificar preset llena el formulario
- Verificar edge cases: arrays vacíos, todos null, un solo elemento

### Integration Tests

- PDF contiene header institucional con datos de escuela
- PDF contiene bloque Escala SEP en posición correcta
- Batch PDF incluye datos en cada página
- WhatsApp text format matches expected pattern

### Estructura de Archivos de Test

```
src/services/__tests__/
├── promedioService.property.test.js       (Properties 1, 2, 4)
├── correlacionService.property.test.js    (Property 5)
├── templateRecomendaciones.property.test.js (Properties 6, 7, 8)
├── agrupacionReportes.property.test.js    (Property 9)
├── escuelaConfigService.property.test.js  (Property 10)
├── cicloEscolarService.property.test.js   (Property 11)
└── reportePadreService.property.test.js   (Property 3)
```
