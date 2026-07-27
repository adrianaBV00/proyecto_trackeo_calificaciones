# Design Document: Mejoras para Maestros de Primaria

## Overview

Conjunto de 10 mejoras modulares para la PWA de Trackeo de Calificaciones, diseñadas para optimizar el flujo de trabajo diario de maestros de primaria en México. Cada mejora se integra al sistema existente (React 19 + Dexie.js + CSS Modules) como módulos independientes que comparten la capa de datos y contexto global.

### Decisiones Técnicas Clave

| Decisión | Tecnología | Justificación |
|----------|-----------|---------------|
| Stickers de conducta | Dexie.js + useLiveQuery | Reactividad inmediata, almacenamiento offline |
| Catálogo SEP | JSON estático en `src/data/` | Sin servidor, cargable offline, versionable en Git |
| Reportes PDF | jsPDF + jspdf-autotable | Ya en el proyecto, generación client-side |
| OCR para importación | Tesseract.js 7 | Ya en el proyecto, procesamiento offline con workers |
| Temporizador clase vivo | `useRef` + `requestAnimationFrame` | Precisión sin re-renders excesivos |
| Notificaciones push | Service Worker + Notification API | PWA nativa, sin servidor externo |
| Selector aleatorio | Fisher-Yates shuffle | Distribución uniforme garantizada |
| Listas de cotejo | Tabla `listasCotejo` + `registrosCotejo` en Dexie | Estructura relacional simple y consultable |


## Architecture

### Diagrama de Módulos Nuevos

```mermaid
graph TB
    subgraph "Nuevas Pantallas"
        ConductScreen[ConductaScreen]
        PlanningScreen[PlaneacionSemanalScreen]
        ParentReportScreen[ReportePadreScreen]
        RubricScreen[RubricaScreen]
        ChecklistScreen[ListaCotejoScreen]
        ExpressAttScreen[PaseListaExpressScreen]
        NotifScreen[AvisosScreen]
        BAPScreen[BAPScreen]
        ImportScreen[ImportacionScreen]
        LiveClassScreen[ModoClaseVivoScreen]
    end

    subgraph "Nuevos Servicios"
        ConductService[conductaService]
        PlanningService[planeacionService]
        ParentReportService[reportePadreService]
        RubricService[rubricaService]
        ChecklistService[listaCotejoService]
        NotifService[avisosService]
        BAPService[bapService]
        ImportService[importacionOficialService]
        LiveClassService[modoClaseVivoService]
    end

    subgraph "Capa de Datos Existente"
        DexieDB[(Dexie.js / IndexedDB)]
        GroupCtx[GroupContext]
        AppCtx[AppContext]
    end

    ConductScreen --> ConductService
    PlanningScreen --> PlanningService
    ParentReportScreen --> ParentReportService
    RubricScreen --> RubricService
    ChecklistScreen --> ChecklistService
    ExpressAttScreen --> attendanceService
    NotifScreen --> NotifService
    BAPScreen --> BAPService
    ImportScreen --> ImportService
    LiveClassScreen --> LiveClassService

    ConductService --> DexieDB
    PlanningService --> DexieDB
    ParentReportService --> DexieDB
    RubricService --> DexieDB
    ChecklistService --> DexieDB
    NotifService --> DexieDB
    BAPService --> DexieDB
    ImportService --> DexieDB
    LiveClassService --> DexieDB

    ConductScreen --> GroupCtx
    LiveClassScreen --> GroupCtx
    ExpressAttScreen --> GroupCtx
```


### Patrón de Integración

Cada mejora sigue el mismo patrón arquitectónico del proyecto existente:

1. **Screen** (pantalla lazy-loaded en AppRouter) → usa hooks y servicios
2. **Service** (lógica de negocio pura) → CRUD sobre Dexie, cálculos, validaciones
3. **Componentes** (presentación) → CSS Modules, PropTypes, Phosphor Icons
4. **Hook personalizado** (opcional) → encapsula lógica reactiva compleja (temporizador, selector aleatorio)

### Estrategia de Migración de Base de Datos

Se añadirá una `db.version(3)` con las nuevas tablas. Las tablas existentes no se modifican, solo se agregan nuevas y un campo opcional `bapEtiquetas` al modelo de Estudiante mediante upgrade.

## Components and Interfaces

### Nuevas Pantallas

| Pantalla | Ruta | Descripción |
|----------|------|-------------|
| ConductaScreen | `/conducta` | Registro rápido de stickers por estudiante |
| PlaneacionSemanalScreen | `/planeacion` | Vista semanal con aprendizajes esperados |
| ReportePadreScreen | `/reportes-padres` | Generación de reportes PDF/WhatsApp |
| RubricaScreen | `/rubricas` | Aplicación y gestión de rúbricas |
| ListaCotejoScreen | `/listas-cotejo` | Listas de cotejo con checkboxes |
| PaseListaExpressScreen | `/pase-lista-express` | Asistencia en cuadrícula sin scroll |
| AvisosScreen | `/avisos` | Centro de notificaciones y recordatorios |
| BAPScreen | `/bap/:estudianteId` | Seguimiento de necesidades especiales |
| ImportacionScreen | `/importacion` | Importar listados SIIE/SIGE |
| ModoClaseVivoScreen | `/clase-vivo` | Temporizador + selector + puntos |


### Nuevos Componentes por Dominio

```
src/components/
├── conducta/
│   ├── StickerButton.jsx          # Botón de sticker con animación
│   ├── StickerButton.module.css
│   ├── StudentStickerRow.jsx      # Fila de estudiante con contadores
│   ├── StudentStickerRow.module.css
│   ├── StickerHistory.jsx         # Historial de 30 días
│   ├── StickerHistory.module.css
│   ├── UndoToast.jsx              # Toast flotante de deshacer (5s)
│   ├── UndoToast.module.css
│   └── index.js
├── planeacion/
│   ├── WeekGrid.jsx               # Cuadrícula lunes-viernes × asignaturas
│   ├── WeekGrid.module.css
│   ├── AprendizajeSelector.jsx    # Selector de aprendizajes esperados
│   ├── AprendizajeSelector.module.css
│   ├── CoberturaResumen.jsx       # Resumen de cobertura curricular
│   ├── CoberturaResumen.module.css
│   └── index.js
├── reportes/
│   ├── ReportePreview.jsx         # Vista previa del reporte
│   ├── ReportePreview.module.css
│   ├── ReporteBatchList.jsx       # Lista para generación en lote
│   ├── ReporteBatchList.module.css
│   └── index.js
├── rubricas/
│   ├── RubricaViewer.jsx          # Vista de criterios y niveles
│   ├── RubricaViewer.module.css
│   ├── RubricaApplicator.jsx      # Aplicar rúbrica a estudiantes
│   ├── RubricaApplicator.module.css
│   ├── RubricaForm.jsx            # Crear/editar rúbrica personalizada
│   ├── RubricaForm.module.css
│   └── index.js
├── listas-cotejo/
│   ├── ChecklistGrid.jsx          # Grid estudiantes × ítems
│   ├── ChecklistGrid.module.css
│   ├── ChecklistForm.jsx          # Crear/editar lista
│   ├── ChecklistForm.module.css
│   ├── ChecklistHistory.jsx       # Historial con porcentajes
│   ├── ChecklistHistory.module.css
│   └── index.js
├── pase-lista-express/
│   ├── AttendanceGrid.jsx         # Cuadrícula sin scroll
│   ├── AttendanceGrid.module.css
│   ├── StatusCounter.jsx          # Contador presentes/ausentes/retardos
│   ├── StatusCounter.module.css
│   └── index.js
├── avisos/
│   ├── AvisosList.jsx             # Lista de notificaciones
│   ├── AvisosList.module.css
│   ├── AvisoForm.jsx              # Crear aviso personalizado
│   ├── AvisoForm.module.css
│   ├── AvisoBadge.jsx             # Badge numérico en navegación
│   ├── AvisoBadge.module.css
│   └── index.js
├── bap/
│   ├── BAPIndicator.jsx           # Ícono 16×16 junto a nombre
│   ├── BAPIndicator.module.css
│   ├── BAPForm.jsx                # Asignar/editar etiqueta BAP
│   ├── BAPForm.module.css
│   ├── BAPSeguimiento.jsx         # Historial de observaciones
│   ├── BAPSeguimiento.module.css
│   └── index.js
├── importacion/
│   ├── FileUploader.jsx           # Carga de CSV/PDF
│   ├── FileUploader.module.css
│   ├── ImportPreview.jsx          # Vista previa editable
│   ├── ImportPreview.module.css
│   ├── ImportErrors.jsx           # Resumen de errores
│   ├── ImportErrors.module.css
│   └── index.js
└── clase-vivo/
    ├── Temporizador.jsx           # Cronómetro regresivo
    ├── Temporizador.module.css
    ├── SelectorAleatorio.jsx      # Selector con animación
    ├── SelectorAleatorio.module.css
    ├── PanelPuntos.jsx            # Registro rápido + historial sesión
    ├── PanelPuntos.module.css
    └── index.js
```


### Interfaces de Servicios Nuevos

```javascript
// conductaService.js
/**
 * @param {Object} registro - { estudianteId, grupoId, tipoSticker, categoria }
 * @returns {Promise<string>} id del registro creado
 */
export async function registrarSticker(registro) {}

/**
 * @param {string} registroId
 * @returns {Promise<void>}
 */
export async function deshacerSticker(registroId) {}

/**
 * @param {string} estudianteId
 * @param {string} fecha - YYYY-MM-DD
 * @returns {Promise<{positivos: number, negativos: number}>}
 */
export async function obtenerContadoresDia(estudianteId, fecha) {}

/**
 * @param {string} estudianteId
 * @param {number} dias - últimos N días
 * @returns {Promise<Array>} historial por día
 */
export async function obtenerHistorial(estudianteId, dias) {}

// planeacionService.js
/**
 * @param {string} grupoId
 * @param {string} fechaInicioSemana - YYYY-MM-DD (lunes)
 * @returns {Promise<Object>} planeación de la semana
 */
export async function obtenerPlaneacionSemanal(grupoId, fechaInicioSemana) {}

/**
 * @param {string} celdaId
 * @param {Array<string>} aprendizajeIds
 * @returns {Promise<void>}
 */
export async function vincularAprendizajes(celdaId, aprendizajeIds) {}

/**
 * @param {string} grupoId
 * @param {string} grado
 * @param {string} asignatura
 * @returns {Promise<{trabajados: number, total: number, porcentaje: number}>}
 */
export async function calcularCoberturaCurricular(grupoId, grado, asignatura) {}

// reportePadreService.js
/**
 * @param {string} estudianteId
 * @param {string} periodoId
 * @param {string} [observaciones]
 * @returns {Promise<Object>} datos del reporte
 */
export async function generarDatosReporte(estudianteId, periodoId, observaciones) {}

/**
 * @param {Object} datosReporte
 * @returns {Promise<Blob>} PDF generado
 */
export async function generarPDF(datosReporte) {}

/**
 * @param {Object} datosReporte
 * @returns {string} texto formateado (max 2000 chars)
 */
export function generarTextoWhatsApp(datosReporte) {}

/**
 * @param {string} grupoId
 * @param {string} periodoId
 * @returns {Promise<Blob>} PDF consolidado
 */
export async function generarReportesLote(grupoId, periodoId) {}
```


```javascript
// rubricaService.js
/**
 * @param {string} grado
 * @param {string} asignatura
 * @returns {Promise<Array>} rúbricas del catálogo
 */
export async function obtenerRubricasCatalogo(grado, asignatura) {}

/**
 * @param {Array<{criterioId: string, nivel: number}>} selecciones
 * @returns {number} calificación calculada (redondeada a 1 decimal)
 */
export function calcularCalificacionRubrica(selecciones) {}

/**
 * @param {Object} rubrica - { nombre, asignatura, criterios[] }
 * @returns {Promise<string>} id de la rúbrica creada
 */
export async function crearRubricaPersonalizada(rubrica) {}

// listaCotejoService.js
/**
 * @param {Object} lista - { nombre, items[], grupoId }
 * @returns {Promise<string>} id de la lista creada
 */
export async function crearListaCotejo(lista) {}

/**
 * @param {string} listaId
 * @param {string} grupoId
 * @param {Object} registros - { [estudianteId]: [boolean] }
 * @returns {Promise<string>} id del registro guardado
 */
export async function guardarRegistroCotejo(listaId, grupoId, registros) {}

/**
 * @param {string} listaId
 * @param {number} limite - últimas N aplicaciones
 * @returns {Promise<Array>} historial con porcentajes
 */
export async function obtenerHistorialCotejo(listaId, limite) {}

/**
 * @param {Object} registros - { [estudianteId]: [boolean] }
 * @param {number} totalItems
 * @returns {number} porcentaje de cumplimiento (0-100)
 */
export function calcularPorcentajeCumplimiento(registros, totalItems) {}

// avisosService.js
/**
 * @param {string} grupoId
 * @returns {Promise<Array>} avisos generados automáticamente
 */
export async function generarAvisosAutomaticos(grupoId) {}

/**
 * @param {Object} aviso - { titulo, fechaHora, descripcion? }
 * @returns {Promise<string>} id del aviso
 */
export async function crearAvisoPersonalizado(aviso) {}

/**
 * @returns {Promise<number>} cantidad de avisos no leídos
 */
export async function contarAvisosNoLeidos() {}

/**
 * @param {string} avisoId
 * @returns {Promise<void>}
 */
export async function marcarComoLeido(avisoId) {}

// bapService.js
/**
 * @param {string} estudianteId
 * @param {Object} etiqueta - { tipoBarrera, descripcionAdecuacion, fechaInicio }
 * @returns {Promise<string>} id del registro BAP
 */
export async function asignarEtiquetaBAP(estudianteId, etiqueta) {}

/**
 * @param {string} bapId
 * @param {string} observacion - 10-500 caracteres
 * @returns {Promise<void>}
 */
export async function agregarObservacionBAP(bapId, observacion) {}

/**
 * @param {string} grupoId
 * @param {string} periodoId
 * @returns {Promise<Blob>} PDF del reporte BAP
 */
export async function generarReporteBAP(grupoId, periodoId) {}

// importacionOficialService.js
/**
 * @param {File} archivo - CSV o PDF
 * @returns {Promise<{registros: Array, errores: Array}>}
 */
export async function procesarArchivo(archivo) {}

/**
 * @param {File} archivo
 * @returns {{delimitador: string, codificacion: string}}
 */
export function detectarFormatoCSV(archivo) {}

/**
 * @param {Array} registros - registros validados
 * @param {string} grupoId
 * @returns {Promise<{importados: number, duplicados: Array}>}
 */
export async function importarEstudiantes(registros, grupoId) {}

// modoClaseVivoService.js
/**
 * @param {Array<string>} estudianteIds - IDs del grupo
 * @param {Array<string>} excluidos - ya seleccionados
 * @returns {string|null} estudianteId seleccionado o null si ronda completa
 */
export function seleccionarAleatorio(estudianteIds, excluidos) {}

/**
 * @param {Array} registrosSesion
 * @param {string} grupoId
 * @returns {Promise<void>}
 */
export async function guardarSesionClaseVivo(registrosSesion, grupoId) {}
```


### Nuevos Custom Hooks

```javascript
// useTemporizador.js - Cronómetro regresivo para Modo Clase Vivo
/**
 * @param {number} duracionMinutos
 * @returns {{ segundosRestantes, isRunning, iniciar, pausar, reiniciar, onFinalizar }}
 */
export function useTemporizador(duracionMinutos) {}

// useSelectorAleatorio.js - Selección sin repetición
/**
 * @param {Array} estudiantes
 * @returns {{ seleccionado, excluidos, seleccionar, reiniciarRonda, rondaCompleta }}
 */
export function useSelectorAleatorio(estudiantes) {}

// useUndoAction.js - Deshacer con timeout de 5 segundos
/**
 * @param {Function} onUndo - callback al deshacer
 * @param {number} timeoutMs - default 5000
 * @returns {{ showUndo, triggerUndo, cancelUndo }}
 */
export function useUndoAction(onUndo, timeoutMs) {}

// useAvisos.js - Gestión de notificaciones y badge
/**
 * @returns {{ avisos, noLeidos, marcarLeido, eliminar, crearPersonalizado }}
 */
export function useAvisos() {}
```

## Data Models

### Nuevas Tablas (Dexie.js versión 3)

```mermaid
erDiagram
    CONDUCTA_REGISTRO {
        string id PK
        string estudianteId FK
        string grupoId FK
        string tipoSticker
        string categoria
        string fechaHora
        number syncStatus
    }

    TIPO_STICKER {
        string id PK
        string nombre
        string icono
        boolean esPositivo
        boolean esPredefinido
        number orden
    }

    PLANEACION_CELDA {
        string id PK
        string grupoId FK
        string fechaSemana
        string dia
        string asignatura
        string createdAt
    }

    PLANEACION_VINCULO {
        string id PK
        string celdaId FK
        string aprendizajeId FK
        boolean trabajado
        string fechaTrabajado
    }

    APRENDIZAJE_ESPERADO {
        string id PK
        string grado
        string asignatura
        string bloque
        string descripcion
    }

    RUBRICA {
        string id PK
        string nombre
        string grado
        string asignatura
        boolean esPredefinida
        string createdAt
    }

    RUBRICA_CRITERIO {
        string id PK
        string rubricaId FK
        string nombre
        string descriptorNivel4
        string descriptorNivel3
        string descriptorNivel2
        string descriptorNivel1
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

    LISTA_COTEJO {
        string id PK
        string nombre
        string grupoId FK
        boolean esPlantilla
        string createdAt
    }

    LISTA_COTEJO_ITEM {
        string id PK
        string listaCotejoId FK
        string descripcion
        number orden
    }

    REGISTRO_COTEJO {
        string id PK
        string listaCotejoId FK
        string grupoId FK
        string fecha
        string createdAt
    }

    REGISTRO_COTEJO_DETALLE {
        string id PK
        string registroCotejoId FK
        string estudianteId FK
        string itemId FK
        boolean cumplido
    }

    AVISO {
        string id PK
        string titulo
        string tipo
        string eventoId
        string fechaHora
        string descripcion
        boolean leido
        boolean esPersonalizado
        number anticipacionDias
        string createdAt
    }

    BAP_REGISTRO {
        string id PK
        string estudianteId FK
        string tipoBarrera
        string descripcionAdecuacion
        string fechaInicio
        string fechaCierre
        boolean activo
        string createdAt
    }

    BAP_OBSERVACION {
        string id PK
        string bapRegistroId FK
        string texto
        string fecha
    }

    SESION_CLASE_VIVO {
        string id PK
        string grupoId FK
        string fecha
        string horaInicio
        string horaFin
    }

    CONDUCTA_REGISTRO }o--|| ESTUDIANTE : pertenece
    CONDUCTA_REGISTRO }o--|| TIPO_STICKER : usa
    PLANEACION_CELDA }o--|| GRUPO : pertenece
    PLANEACION_VINCULO }o--|| PLANEACION_CELDA : vincula
    PLANEACION_VINCULO }o--|| APRENDIZAJE_ESPERADO : referencia
    RUBRICA ||--o{ RUBRICA_CRITERIO : tiene
    RUBRICA_APLICACION }o--|| RUBRICA_CRITERIO : evalua
    RUBRICA_APLICACION }o--|| ESTUDIANTE : aplica
    LISTA_COTEJO ||--o{ LISTA_COTEJO_ITEM : contiene
    REGISTRO_COTEJO }o--|| LISTA_COTEJO : aplica
    REGISTRO_COTEJO_DETALLE }o--|| REGISTRO_COTEJO : pertenece
    BAP_REGISTRO }o--|| ESTUDIANTE : etiqueta
    BAP_REGISTRO ||--o{ BAP_OBSERVACION : tiene
    SESION_CLASE_VIVO }o--|| GRUPO : pertenece
```


### Esquema Dexie.js versión 3

```javascript
db.version(3).stores({
  // Tablas existentes (sin cambios)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, fechaInicio, fechaFin',

  // Nuevas tablas - Conducta y Participación
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',

  // Nuevas tablas - Planeación Semanal
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',

  // Nuevas tablas - Rúbricas
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',

  // Nuevas tablas - Listas de Cotejo
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',

  // Nuevas tablas - Avisos
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',

  // Nuevas tablas - BAP
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',

  // Nuevas tablas - Sesiones Clase Vivo
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]'
});
```

### Tipos de Datos Nuevos

```javascript
// Enums nuevos
const CATEGORIA_STICKER = ['conducta', 'participacion'];
const TIPO_BARRERA_BAP = ['discapacidad', 'aptitudes_sobresalientes', 'dificultades_aprendizaje', 'conducta', 'contexto_social'];
const NIVEL_DESEMPENO = { IV: 10, III: 8, II: 6, I: 5 };
const TIPO_AVISO = ['evaluacion', 'reunion_padres', 'cte', 'cierre_periodo', 'personalizado'];
const DIAS_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];

// Constantes nuevas a agregar en constants.js
const LIMITS_NUEVOS = {
  MAX_STICKER_TYPES: 8,
  UNDO_TIMEOUT_MS: 5000,
  STICKER_REGISTER_MAX_MS: 300,
  MAX_HISTORIAL_CONDUCTA_DIAS: 30,
  MAX_APRENDIZAJES_POR_CELDA: 10,
  PLANEACION_LOAD_MAX_MS: 2000,
  REPORTE_INDIVIDUAL_MAX_MS: 10000,
  REPORTE_LOTE_MAX_MS: 60000,
  MAX_OBSERVACIONES_REPORTE: 500,
  MAX_TEXTO_WHATSAPP: 2000,
  MAX_CRITERIOS_RUBRICA: 6,
  MIN_CRITERIOS_RUBRICA: 2,
  MAX_NOMBRE_RUBRICA: 100,
  MAX_NOMBRE_CRITERIO: 80,
  MAX_DESCRIPTOR: 200,
  MAX_ITEMS_COTEJO: 20,
  MAX_NOMBRE_COTEJO: 100,
  MAX_ITEM_CHARS: 80,
  MAX_HISTORIAL_COTEJO_FECHAS: 30,
  MAX_ESTUDIANTES_GRID: 60,
  TARGET_TACTIL_MIN: 44,
  TARGET_TACTIL_EXPRESS: 48,
  MAX_AVISOS_BADGE: 99,
  AVISO_TOAST_MS: 5000,
  MAX_TITULO_AVISO: 100,
  MAX_DESCRIPCION_AVISO: 200,
  MAX_BAP_ETIQUETAS: 3,
  MIN_ADECUACION_CHARS: 10,
  MAX_ADECUACION_CHARS: 300,
  MIN_OBSERVACION_BAP: 10,
  MAX_OBSERVACION_BAP: 500,
  MAX_OBSERVACIONES_BAP: 200,
  MAX_CSV_SIZE_MB: 2,
  MAX_PDF_IMPORT_SIZE_MB: 10,
  MAX_REGISTROS_IMPORTACION: 60,
  OCR_IMPORT_MAX_MS: 45000,
  TEMPORIZADOR_MIN_MINUTOS: 1,
  TEMPORIZADOR_MAX_MINUTOS: 60,
  ANIMACION_SELECTOR_MS: 2000,
  ANIMACION_FIN_TEMPORIZADOR_MS: 3000,
  MIN_FONT_SELECTOR: 24,
  MAX_HISTORIAL_SESION: 10
};
```


### Algoritmos Clave

#### Cálculo de Calificación por Rúbrica

```javascript
/**
 * Calcula la calificación numérica resultante de una rúbrica aplicada.
 * Promedio de valores numéricos de cada nivel seleccionado.
 * Nivel IV = 10, Nivel III = 8, Nivel II = 6, Nivel I = 5
 * @param {Array<number>} nivelesSeleccionados - valores [5, 6, 8, 10]
 * @returns {number} calificación redondeada a 1 decimal
 */
function calcularCalificacionRubrica(nivelesSeleccionados) {
  if (nivelesSeleccionados.length === 0) return 0;
  const suma = nivelesSeleccionados.reduce((acc, val) => acc + val, 0);
  const promedio = suma / nivelesSeleccionados.length;
  return Math.round(promedio * 10) / 10;
}
```

#### Porcentaje de Cumplimiento de Lista de Cotejo

```javascript
/**
 * Calcula el porcentaje de cumplimiento general.
 * @param {Object} registros - { [estudianteId]: boolean[] }
 * @param {number} totalItems - cantidad de ítems en la lista
 * @returns {number} porcentaje 0-100
 */
function calcularPorcentajeCumplimiento(registros, totalItems) {
  const estudianteIds = Object.keys(registros);
  if (estudianteIds.length === 0 || totalItems === 0) return 0;
  const totalPosible = estudianteIds.length * totalItems;
  const totalMarcados = estudianteIds.reduce((sum, id) => {
    return sum + registros[id].filter(Boolean).length;
  }, 0);
  return Math.round((totalMarcados / totalPosible) * 100);
}
```

#### Generación de Avisos Automáticos (sin duplicados)

```javascript
/**
 * Genera avisos para eventos próximos sin crear duplicados.
 * @param {Array} eventos - eventos del calendario
 * @param {Array} avisosExistentes - avisos ya generados
 * @param {Date} hoy - fecha actual
 * @returns {Array} nuevos avisos a crear
 */
function generarAvisosAutomaticos(eventos, avisosExistentes, hoy) {
  const nuevos = [];
  const anticipaciones = { evaluacion: [3, 1], reunion_padres: [3, 1], cte: [7, 1], cierre_periodo: [3, 1] };

  for (const evento of eventos) {
    const dias = anticipaciones[evento.tipo] || [3, 1];
    for (const d of dias) {
      const fechaAviso = restarDias(evento.fecha, d);
      if (fechaAviso <= hoy) continue;
      const yaExiste = avisosExistentes.some(
        a => a.eventoId === evento.id && a.anticipacionDias === d
      );
      if (!yaExiste) {
        nuevos.push({ eventoId: evento.id, titulo: evento.nombre, tipo: evento.tipo, anticipacionDias: d, fechaHora: fechaAviso });
      }
    }
  }
  return nuevos;
}
```

#### Selector Aleatorio sin Repetición (Fisher-Yates)

```javascript
/**
 * Selecciona un estudiante aleatorio excluyendo los ya seleccionados.
 * @param {Array<string>} estudianteIds - todos los IDs del grupo
 * @param {Array<string>} excluidos - IDs ya seleccionados en esta ronda
 * @returns {string|null} ID seleccionado o null si ronda completa
 */
function seleccionarAleatorio(estudianteIds, excluidos) {
  const disponibles = estudianteIds.filter(id => !excluidos.includes(id));
  if (disponibles.length === 0) return null;
  const indice = Math.floor(Math.random() * disponibles.length);
  return disponibles[indice];
}
```

#### Detección de Formato CSV

```javascript
/**
 * Detecta delimitador y codificación de un archivo CSV.
 * @param {string} contenido - primeras líneas del archivo
 * @returns {{ delimitador: string, codificacion: string }}
 */
function detectarFormatoCSV(contenido) {
  const comas = (contenido.match(/,/g) || []).length;
  const puntoYComa = (contenido.match(/;/g) || []).length;
  const delimitador = puntoYComa > comas ? ';' : ',';
  // Codificación se detecta al leer el File con FileReader
  return { delimitador };
}
```

#### Validación de Importación

```javascript
/**
 * Valida registros importados antes de insertar.
 * @param {Array} registros - { numeroDeLista, nombreCompleto, curp? }
 * @param {Array} estudiantesExistentes - ya en el grupo
 * @returns {{ validos: Array, errores: Array, duplicados: Array }}
 */
function validarRegistrosImportacion(registros, estudiantesExistentes) {
  const validos = [];
  const errores = [];
  const duplicados = [];
  const numerosVistos = new Set();

  for (let i = 0; i < registros.length; i++) {
    const r = registros[i];
    if (!r.nombreCompleto || r.nombreCompleto.trim().length === 0) {
      errores.push({ fila: i + 1, causa: 'Nombre vacío' });
    } else if (r.nombreCompleto.length > 100) {
      errores.push({ fila: i + 1, causa: 'Nombre excede 100 caracteres' });
    } else if (r.numeroDeLista < 1 || r.numeroDeLista > 60) {
      errores.push({ fila: i + 1, causa: 'Número de lista fuera de rango (1-60)' });
    } else if (numerosVistos.has(r.numeroDeLista)) {
      errores.push({ fila: i + 1, causa: 'Número de lista duplicado en archivo' });
    } else {
      numerosVistos.add(r.numeroDeLista);
      const existente = estudiantesExistentes.find(
        e => e.nombreCompleto.toLowerCase() === r.nombreCompleto.toLowerCase()
      );
      if (existente) {
        duplicados.push({ fila: i + 1, registro: r, existente });
      } else {
        validos.push(r);
      }
    }
  }
  return { validos, errores, duplicados };
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Sticker registration stores correct associations

*For any* valid student, group, sticker type, and category (conducta or participacion), registering a sticker SHALL create a record with the correct estudianteId, grupoId, tipoStickerId, categoria, and a fechaHora matching the current device date and time.

**Validates: Requirements 1.2, 1.3**

### Property 2: Daily sticker counter accuracy

*For any* student with N sticker records on a given calendar day (00:00–23:59 local time), the counter function SHALL return the exact count of positive stickers and the exact count of negative stickers, where positive + negative = N.

**Validates: Requirements 1.4**

### Property 3: Sticker history filters by 30-day window

*For any* set of sticker records for a student spanning multiple dates, the history function with parameter 30 SHALL return only those records whose fechaHora falls within the last 30 calendar days from today, and SHALL exclude all records older than 30 days.

**Validates: Requirements 1.5**

### Property 4: Sticker undo removes record (round-trip)

*For any* sticker that was just registered, calling deshacerSticker with that record's ID SHALL remove the record from storage, and the daily counter SHALL reflect the decremented count.

**Validates: Requirements 1.6**

### Property 5: Aprendizaje linking validation (1–10 per cell)

*For any* planning cell and a set of aprendizaje IDs of size K, vincularAprendizajes SHALL succeed when 1 ≤ K ≤ 10 and SHALL reject the operation when K = 0 or K > 10.

**Validates: Requirements 2.2**


### Property 6: Catalogue filtering by grado and asignatura

*For any* valid grado (1°–6°) and asignatura, querying the aprendizajes esperados catalogue SHALL return only items whose grado and asignatura fields match the query parameters, and SHALL return zero items for invalid combinations.

**Validates: Requirements 2.3**

### Property 7: Planning duplication strips worked state

*For any* weekly planning with N linked aprendizajes in various worked/not-worked states, duplicating that week SHALL produce a new planning with exactly N links where all have trabajado = false and fechaTrabajado = null, while preserving the original aprendizajeId associations.

**Validates: Requirements 2.7**

### Property 8: Curriculum coverage percentage calculation

*For any* set of aprendizajes esperados for a grado and asignatura where T is the total count and W is the count marked as worked, the coverage percentage SHALL equal Math.round((W / T) * 100) when T > 0, and 0 when T = 0.

**Validates: Requirements 2.8**

### Property 9: Parent report contains all required sections

*For any* student with at least one grade in the active period, the generated report data SHALL contain: calificaciones promedio by asignatura with corresponding Nivel_Desempeno, asistencia percentage, conducta summary with positive and negative totals, and a list of improvement areas containing only asignaturas at Nivel II or Nivel I.

**Validates: Requirements 3.1, 3.2**

### Property 10: WhatsApp text respects 2000 character limit

*For any* student report data regardless of the number of subjects, name length, or observation content, the generated WhatsApp share text SHALL have a length ≤ 2000 characters.

**Validates: Requirements 3.5**

### Property 11: Batch report generates one report per student

*For any* group with N students (1 ≤ N ≤ 60), batch report generation SHALL produce exactly N individual report data objects, one per student in the group.

**Validates: Requirements 3.6**

### Property 12: Rubric grade calculation

*For any* array of selected nivel values (each from the set {5, 6, 8, 10}) with length between 2 and 6, the calculated grade SHALL equal the arithmetic mean of those values rounded to exactly 1 decimal place.

**Validates: Requirements 4.4**

### Property 13: Rubric creation validation

*For any* rubric definition with nombre of length L, N criterios where each criterio name has length C and each descriptor has length D, creation SHALL succeed if and only if: L ≤ 100, 2 ≤ N ≤ 6, all C ≤ 80, and all D ≤ 200.

**Validates: Requirements 4.5**


### Property 14: Existing grade conflict detection

*For any* student that already has a rubric-based grade for a given evaluation, applying a new rubric to the same student and evaluation SHALL detect the existing record and return it for confirmation before replacing.

**Validates: Requirements 4.7**

### Property 15: Pending criteria count disables calculation

*For any* rubric with N criteria applied to a student where M criteria have been filled (0 ≤ M < N), the pending count SHALL equal N − M, and the grade calculation SHALL be disabled (return null) until M = N.

**Validates: Requirements 4.8**

### Property 16: Checklist creation validation

*For any* checklist definition with nombre of length L and items array of length K where each item has length I, creation SHALL succeed if and only if: L > 0, L ≤ 100, 1 ≤ K ≤ 20, and all I ≤ 80.

**Validates: Requirements 5.1, 5.10**

### Property 17: Checklist record round-trip

*For any* set of item states (boolean arrays) per student for a checklist, saving a registro and then retrieving it SHALL return the identical states for each student and item combination.

**Validates: Requirements 5.4**

### Property 18: Checklist compliance percentage calculation

*For any* checklist application where S students each have T items with varying marked/unmarked states, the group compliance percentage SHALL equal Math.round((totalMarked / (S × T)) × 100), and each individual student's percentage SHALL equal Math.round((studentMarked / T) × 100).

**Validates: Requirements 5.5, 5.7**

### Property 19: Express attendance counter invariant

*For any* group with N students during express attendance, the sum of presentes + ausentes + retardos SHALL always equal N, regardless of how states are changed. On initialization, presentes SHALL equal N and ausentes + retardos SHALL equal 0.

**Validates: Requirements 6.4, 6.6**

### Property 20: Express attendance persistence round-trip

*For any* set of N attendance states (each ∈ {presente, ausente, retardo}) for a group on a given date, saving and then retrieving by group+date SHALL return the same state for each student.

**Validates: Requirements 6.5**

### Property 21: Automatic aviso generation no-duplicate invariant

*For any* set of calendar events and existing avisos, running generarAvisosAutomaticos SHALL never produce an aviso where the combination of eventoId and anticipacionDias already exists in the current avisos list. Running the generation function twice with the same input SHALL produce zero new avisos on the second run.

**Validates: Requirements 7.1, 7.2**


### Property 22: Badge display logic

*For any* count of unread avisos N, the badge SHALL display the string representation of N when 1 ≤ N ≤ 99, SHALL display "99+" when N > 99, and SHALL not be visible when N = 0.

**Validates: Requirements 7.3**

### Property 23: Aviso list sorted by date descending

*For any* set of avisos with different fechaHora values, the list function SHALL return them ordered from most recent to oldest (fechaHora descending), with no element appearing before a more recent element.

**Validates: Requirements 7.4**

### Property 24: Aviso creation validation

*For any* custom aviso with título of length L, descripcion of length D, and fechaHora F relative to current time NOW, creation SHALL succeed if and only if: L > 0, L ≤ 100, D ≤ 200, and F > NOW.

**Validates: Requirements 7.5, 7.6**

### Property 25: Marking aviso as read preserves linked event

*For any* aviso linked to an eventoId, marking it as read or deleting the aviso SHALL leave the linked eventosCalendario record completely unchanged (same fields, same values).

**Validates: Requirements 7.9**

### Property 26: BAP tag limit per student (max 3)

*For any* student with N active BAP tags (0 ≤ N ≤ 3), assigning a new BAP tag SHALL succeed when N < 3 and SHALL be rejected when N = 3.

**Validates: Requirements 8.1**

### Property 27: BAP text field validations

*For any* BAP assignment with descripcionAdecuacion of length L, it SHALL succeed when 10 ≤ L ≤ 300 and fail otherwise. *For any* BAP observation with texto of length T, it SHALL be accepted when 10 ≤ T ≤ 500 and rejected otherwise. *For any* BAP record with N existing observations, adding a new one SHALL succeed when N < 200.

**Validates: Requirements 8.2, 8.5**

### Property 28: BAP retirement preserves history

*For any* active BAP record with M observations, retiring the tag SHALL set activo = false and fechaCierre to the current date, while preserving all M observations and the original descripcionAdecuacion unchanged and queryable.

**Validates: Requirements 8.7**

### Property 29: Parent report includes BAP section for BAP students

*For any* student with at least one active BAP tag, generating a Reporte_Padre SHALL include an additional section containing the adecuaciones curriculares and observations from the active period. *For any* student without BAP tags, the report SHALL NOT include this section.

**Validates: Requirements 8.8**


### Property 30: CSV delimiter detection

*For any* text content where the count of semicolons exceeds the count of commas, the delimiter detector SHALL return ';'. *For any* text where commas are equal to or exceed semicolons, it SHALL return ','.

**Validates: Requirements 9.2**

### Property 31: Import validation with error details

*For any* set of import records, the validation function SHALL classify each record as valid (non-empty name ≤ 100 chars, unique number 1–60), invalid (with specific error cause per row), or duplicate (exact case-insensitive name match with existing student). The sum of valid + invalid + duplicate counts SHALL equal the total input record count.

**Validates: Requirements 9.5, 9.6, 9.7**

### Property 32: Selector aleatorio exclusion and reset

*For any* group of N students and a set of M excluded IDs (M < N), the selector SHALL return an ID from the remaining N − M students and SHALL never return an excluded ID. When M = N, the selector SHALL return null. After reset, all N students SHALL be available again (M = 0).

**Validates: Requirements 10.4, 10.5, 10.11**

### Property 33: Session history limited to last 10 records

*For any* live class session with R total registration records (R > 0), the panel history SHALL display at most min(R, 10) records, showing only the 10 most recent by timestamp.

**Validates: Requirements 10.7**

### Property 34: Session persistence on close

*For any* set of participacion/conducta records generated during a Modo_Clase_Vivo session, closing the mode SHALL persist all records to IndexedDB with correct grupoId and the current date, and the count of persisted records SHALL equal the count of records generated during the session.

**Validates: Requirements 10.8**


## Error Handling

### Estrategia General

Todos los errores se manejan en la capa de servicio y se comunican al usuario mediante componentes de UI reutilizables (Toast, inline messages). Los mensajes siempre están en español.

### Errores por Módulo

| Módulo | Error | Manejo |
|--------|-------|--------|
| Conducta | Fallo al guardar sticker en IndexedDB | Revertir contador, mostrar toast de error, permitir reintentar |
| Conducta | Undo expirado (>5s) | No-op, el botón desaparece automáticamente |
| Planeación | Grupo no seleccionado | Mensaje inline con enlace a selección de grupo |
| Planeación | Excede 10 aprendizajes por celda | Toast de advertencia, no guardar excedente |
| Reportes | Sin calificaciones en periodo | Mostrar "Sin datos disponibles" en sección, generar resto |
| Reportes | Sin asistencia/conducta en periodo | Mostrar "Sin datos" en sección específica |
| Reportes | PDF generation timeout (>10s individual, >60s lote) | Toast de error, sugerir reintentar |
| Rúbricas | Criterios pendientes al calcular | Inhabilitar botón, mostrar conteo pendiente |
| Rúbricas | Calificación existente detectada | Modal de confirmación con valor actual |
| Listas Cotejo | Nombre vacío o sin ítems | Inline error en formulario, impedir guardado |
| Listas Cotejo | Eliminar lista con historial | Modal de confirmación indicando pérdida |
| Pase Lista | Registro existente para la fecha | Cargar registro previo, permitir editar |
| Pase Lista | Fallo al guardar asistencia | Toast de error, conservar estados en pantalla |
| Avisos | Fecha pasada en aviso personalizado | Inline error, impedir guardado |
| BAP | Excede 3 etiquetas activas | Toast indicando límite alcanzado |
| BAP | Descripción fuera de rango | Inline error con caracteres restantes |
| Importación | Formato no soportado | Toast indicando formatos válidos (CSV, PDF) |
| Importación | Excede tamaño (2MB CSV, 10MB PDF) | Toast con límite indicado |
| Importación | OCR sin resultados válidos | Modal sugiriendo verificar calidad o usar CSV |
| Importación | Filas inválidas en archivo | Tabla de errores editable con causa por fila |
| Clase Vivo | Ronda completa (todos seleccionados) | Mensaje inline + botón "Reiniciar ronda" |

### Patrón de Error en Servicios

```javascript
/**
 * Patrón estándar para manejo de errores en servicios.
 * Todos los servicios siguen este patrón try/catch.
 */
async function operacionServicio(params) {
  try {
    // Validaciones previas
    const erroresValidacion = validar(params);
    if (erroresValidacion.length > 0) {
      return { exito: false, errores: erroresValidacion };
    }
    // Operación principal
    const resultado = await db.tabla.add(params);
    return { exito: true, id: resultado };
  } catch (error) {
    console.error('[servicio] Error:', error);
    return { exito: false, errores: [{ mensaje: 'Error al guardar los datos' }] };
  }
}
```


## Testing Strategy

### Enfoque Dual: Unit Tests + Property-Based Tests

La estrategia de testing combina pruebas unitarias para ejemplos específicos y casos edge, con pruebas basadas en propiedades (PBT) para verificar invariantes universales.

### Herramientas

- **Runner**: Vitest 4
- **DOM**: jsdom
- **Utilidades**: @testing-library/react, @testing-library/jest-dom
- **Property-Based Testing**: fast-check 4

### Property-Based Tests (PBT)

Cada correctness property se implementa como un test con fast-check ejecutando mínimo 100 iteraciones. Los tests se etiquetan con referencia al documento de diseño:

```javascript
// Ejemplo de estructura PBT
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

describe('Feature: mejoras-maestros-primaria', () => {
  it('Property 12: Rubric grade calculation', () => {
    // Feature: mejoras-maestros-primaria, Property 12: Rubric grade calculation
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(5, 6, 8, 10), { minLength: 2, maxLength: 6 }),
        (niveles) => {
          const resultado = calcularCalificacionRubrica(niveles);
          const esperado = Math.round(
            (niveles.reduce((a, b) => a + b, 0) / niveles.length) * 10
          ) / 10;
          expect(resultado).toBe(esperado);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Organización de Tests

```
src/
├── services/
│   ├── __tests__/
│   │   ├── conductaService.test.js       # Props 1-4
│   │   ├── planeacionService.test.js     # Props 5-8
│   │   ├── reportePadreService.test.js   # Props 9-11, 29
│   │   ├── rubricaService.test.js        # Props 12-15
│   │   ├── listaCotejoService.test.js    # Props 16-18
│   │   ├── attendanceExpress.test.js     # Props 19-20
│   │   ├── avisosService.test.js         # Props 21-25
│   │   ├── bapService.test.js            # Props 26-28
│   │   ├── importacionService.test.js    # Props 30-31
│   │   └── modoClaseVivoService.test.js  # Props 32-34
│   └── ...
```

### Unit Tests (Ejemplos y Edge Cases)

Los unit tests cubren:

- **Ejemplos específicos**: Verificar comportamiento con datos concretos (1.1, 2.1, 3.3, 3.4, 4.2, 5.2, 6.1, 6.2, 10.1)
- **Edge cases**: Archivos inválidos (9.8, 9.10), OCR vacío (9.11), fallo de storage (1.9, 6.9), grupo >40 estudiantes (6.7)
- **Integration**: Offline storage (1.8, 2.9, 5.8, 6.10, 7.10, 8.9, 9.9, 10.10), push notifications (7.8)
- **Smoke**: Plantillas predefinidas existen (5.3), catálogo de rúbricas cargado (4.1)

### Configuración PBT

```javascript
// vitest.config.js - sin cambios, fast-check ya está como dependencia
// Cada test PBT usa { numRuns: 100 } como mínimo
// Tag format en comentario del test:
// Feature: mejoras-maestros-primaria, Property {N}: {título}
```

### Cobertura Objetivo

| Tipo | Cantidad | Descripción |
|------|----------|-------------|
| Property tests | 34 | Una por correctness property |
| Unit tests (ejemplo) | ~20 | UI renders, layouts, specific scenarios |
| Unit tests (edge case) | ~15 | Validations at boundaries, error paths |
| Integration tests | ~12 | IndexedDB persistence, API integrations |

