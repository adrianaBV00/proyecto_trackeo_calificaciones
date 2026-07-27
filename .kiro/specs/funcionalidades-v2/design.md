# Design Document: Funcionalidades V2

## Overview

Este documento describe el diseño técnico para las funcionalidades V2 de Trackeo de Calificaciones. Incluye seis módulos principales:

1. **Sistema de Autenticación** — Login y registro con correo/contraseña, gestión de sesiones
2. **Mapa de Calor de Dominio** — Visualización matricial alumnos × conceptos con semáforo configurable
3. **Reportes Visuales con PDF** — Gráficas de rendimiento (pie, radar, barras) con exportación PDF
4. **Configuración de Ponderaciones** — Áreas de evaluación, pesos por materia/bimestre, umbrales de semáforo
5. **Mejoras al Registro de Calificaciones** — Tarjetas de actividad, evidencia fotográfica, vista móvil por alumno
6. **Mejoras al Panel de Inicio** — Tarjetas de grupo enriquecidas con materia y promedio por bimestre

### Decisiones Clave de Diseño

| Decisión | Elección | Justificación |
|----------|----------|---------------|
| Autenticación | Backend API externo (futuro) + modo offline con sesión local | PWA offline-first requiere soporte sin conexión; la app persiste token y datos de sesión en IndexedDB |
| Mapa de calor | Tabla HTML con scroll virtual (CSS overflow) | Grupos de hasta 60 alumnos × N conceptos requieren scroll horizontal; CSS Grid no es práctico para tablas grandes |
| Gráficas | Recharts (existente) | Ya integrado en el proyecto; pie, radar y bar charts nativos |
| Exportación PDF | jsPDF + html2canvas para gráficas | jsPDF ya instalado; html2canvas captura gráficas SVG como imagen raster para el PDF |
| Evidencia fotográfica | Compresión canvas + almacenamiento Blob en IndexedDB | No requiere servidor; compresión client-side a ≤2MB |
| Vista móvil tarjetas | CSS Media query + swipe con touch events nativos | Sin dependencias externas; comportamiento táctil con touchstart/touchmove/touchend |
| Umbrales configurables | Tabla `configuracion` en Dexie.js | Reemplaza las constantes hardcodeadas `DOMAIN_THRESHOLDS` con valores dinámicos por maestro |

## Architecture

### Diagrama de Módulos V2

```mermaid
graph TB
    subgraph "Nuevas Pantallas"
        LoginScreen[LoginScreen]
        RegisterScreen[RegisterScreen]
        HeatmapScreen[HeatmapScreen]
        ReportesScreen[ReportesScreen]
        ConfigPonderacionesScreen[ConfigPonderacionesScreen]
    end

    subgraph "Pantallas Modificadas"
        HomeScreen[HomeScreen - Enriquecido]
        GradeRegScreen[GradeRegistrationScreen - Tarjetas + Evidencia + Móvil]
    end

    subgraph "Nuevos Servicios"
        AuthService[authService.js]
        HeatmapService[heatmapService.js]
        ReportesService[reportesService.js]
        PonderacionService[ponderacionService.js]
        EvidenciaService[evidenciaService.js]
    end

    subgraph "Nuevos Hooks"
        UseAuth[useAuth.js]
        UseHeatmap[useHeatmap.js]
        UseReportes[useReportes.js]
        UsePonderaciones[usePonderaciones.js]
        UseEvidencia[useEvidencia.js]
        UseMobileGrade[useMobileGrade.js]
    end

    subgraph "Datos (Dexie v8)"
        ConfigTable[configuracion]
        AreasEvalTable[areasEvaluacion]
        PonderacionesTable[ponderaciones]
        EvidenciasTable[evidencias]
        ObservacionesTable[observacionesMapaCalor]
        UsuariosTable[usuarios - sesión local]
    end

    LoginScreen --> UseAuth
    RegisterScreen --> UseAuth
    UseAuth --> AuthService

    HeatmapScreen --> UseHeatmap
    UseHeatmap --> HeatmapService
    HeatmapService --> ConfigTable

    ReportesScreen --> UseReportes
    UseReportes --> ReportesService

    ConfigPonderacionesScreen --> UsePonderaciones
    UsePonderaciones --> PonderacionService
    PonderacionService --> AreasEvalTable
    PonderacionService --> PonderacionesTable

    GradeRegScreen --> UseEvidencia
    GradeRegScreen --> UseMobileGrade
    UseEvidencia --> EvidenciaService

    HomeScreen --> ConfigTable
```

### Flujo de Autenticación

```mermaid
sequenceDiagram
    participant M as Maestro
    participant App as React App
    participant Auth as AuthService
    participant DB as Dexie.js

    M->>App: Accede a la app
    App->>DB: Busca sesión activa
    alt Sesión encontrada
        DB-->>App: Token + datos usuario
        App-->>M: Redirige a Panel de Inicio
    else Sin sesión
        App-->>M: Muestra LoginScreen
        M->>App: Ingresa credenciales
        App->>Auth: login(email, password)
        Auth-->>App: Token + userData
        App->>DB: Persiste sesión
        App-->>M: Redirige a Panel de Inicio
    end
```

### Flujo de Mapa de Calor

```mermaid
sequenceDiagram
    participant M as Maestro
    participant Screen as HeatmapScreen
    participant Hook as useHeatmap
    participant Service as heatmapService
    participant DB as Dexie.js

    M->>Screen: Selecciona bimestre + materia
    Screen->>Hook: setBimestre(), setMateria()
    Hook->>Service: getHeatmapData(grupoId, bimestre, materiaId)
    Service->>DB: Query calificaciones + umbrales
    DB-->>Service: Datos crudos
    Service-->>Hook: Matriz [alumno][concepto] con colores
    Hook-->>Screen: Renderiza tabla con colores semáforo
    M->>Screen: Clic en celda/fila
    Screen->>Hook: selectAlumno(id)
    Hook->>DB: Load observaciones + plan
    Hook-->>Screen: Panel lateral con datos editables
```

## Components and Interfaces

### Nuevas Pantallas

```
src/screens/
├── LoginScreen.jsx              # Formulario de login
├── RegisterScreen.jsx           # Formulario de registro
├── HeatmapScreen.jsx            # Mapa de calor de dominio
├── ReportesScreen.jsx           # Reportes visuales + PDF
├── ConfigPonderacionesScreen.jsx # Configuración de ponderaciones y umbrales
```

### Nuevos Componentes por Dominio

```
src/components/
├── auth/
│   ├── LoginForm.jsx
│   ├── LoginForm.module.css
│   ├── RegisterForm.jsx
│   ├── RegisterForm.module.css
│   ├── ProtectedRoute.jsx
│   └── index.js
├── heatmap/
│   ├── HeatmapTable.jsx
│   ├── HeatmapTable.module.css
│   ├── HeatmapCell.jsx
│   ├── HeatmapCell.module.css
│   ├── HeatmapSidePanel.jsx
│   ├── HeatmapSidePanel.module.css
│   ├── BimestreSelector.jsx
│   ├── BimestreSelector.module.css
│   └── index.js
├── reportes/
│   ├── ReporteCard.jsx
│   ├── ReporteCard.module.css
│   ├── AsistenciaPieChart.jsx
│   ├── CalificacionesRadarChart.jsx
│   ├── AreasBarChart.jsx
│   ├── ObservacionesPanel.jsx
│   ├── ObservacionesPanel.module.css
│   ├── ExportPDFButton.jsx
│   └── index.js
├── configuracion/
│   ├── AreaEvaluacionList.jsx
│   ├── AreaEvaluacionList.module.css
│   ├── PonderacionEditor.jsx
│   ├── PonderacionEditor.module.css
│   ├── UmbralSemaforoForm.jsx
│   ├── UmbralSemaforoForm.module.css
│   └── index.js
├── grades/  (modificados/nuevos)
│   ├── ActivityCard.jsx           # Nueva tarjeta de actividad
│   ├── ActivityCard.module.css
│   ├── EvidenciaUpload.jsx        # Nuevo campo de evidencia
│   ├── EvidenciaUpload.module.css
│   ├── MobileGradeCard.jsx        # Nueva tarjeta móvil por alumno
│   ├── MobileGradeCard.module.css
│   ├── MobileGradeNav.jsx         # Navegación prev/next móvil
│   ├── MobileGradeNav.module.css
│   └── index.js
└── home/  (modificados)
    ├── GroupCard.jsx              # Enriquecido con materia + promedio
    └── GroupCard.module.css
```

### Nuevos Servicios

```javascript
// src/services/authService.js
/**
 * Registra un nuevo usuario.
 * @param {{ nombre: string, email: string, password: string }} data
 * @returns {Promise<{ id: string, nombre: string, email: string }>}
 */
export async function register({ nombre, email, password }) { }

/**
 * Inicia sesión con credenciales.
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: { id, nombre, email } }>}
 */
export async function login({ email, password }) { }

/**
 * Cierra la sesión activa.
 * @returns {Promise<void>}
 */
export async function logout() { }

/**
 * Obtiene la sesión activa almacenada localmente.
 * @returns {Promise<{ token: string, user: object }|null>}
 */
export async function getActiveSession() { }
```

```javascript
// src/services/heatmapService.js
/**
 * Genera la matriz de datos del mapa de calor.
 * @param {string} grupoId
 * @param {number} bimestre - 1 a 5
 * @param {string} materiaId - ID del tema/materia
 * @returns {Promise<{ alumnos: Array, conceptos: Array, matriz: Array<Array<{valor, color}>> }>}
 */
export async function getHeatmapData(grupoId, bimestre, materiaId) { }

/**
 * Obtiene observaciones y plan de acción de un alumno.
 * @param {string} estudianteId
 * @param {number} bimestre
 * @returns {Promise<{ observaciones: string, planAccion: string }>}
 */
export async function getObservaciones(estudianteId, bimestre) { }

/**
 * Guarda observaciones/plan de acción del alumno.
 * @param {string} estudianteId
 * @param {number} bimestre
 * @param {{ observaciones?: string, planAccion?: string }} data
 * @returns {Promise<void>}
 */
export async function saveObservaciones(estudianteId, bimestre, data) { }
```

```javascript
// src/services/reportesService.js
/**
 * Genera datos de reporte para un alumno o grupo.
 * @param {{ grupoId: string, bimestre: number, estudianteId?: string }} params
 * @returns {Promise<{ promedio, materiasCount, asistencia, calificacionesPorMateria, calificacionesPorArea }>}
 */
export async function getReporteData({ grupoId, bimestre, estudianteId }) { }

/**
 * Exporta el reporte actual a PDF.
 * @param {HTMLElement} reportContainer - Contenedor DOM con gráficas
 * @param {{ nombre: string, bimestre: number, fecha: string, maestro: string }} metadata
 * @returns {Promise<Blob>} Archivo PDF generado
 */
export async function exportToPDF(reportContainer, metadata) { }
```

```javascript
// src/services/ponderacionService.js
/**
 * Obtiene las áreas de evaluación del maestro.
 * @returns {Promise<Array<{ id, nombre, createdAt }>>}
 */
export async function getAreasEvaluacion() { }

/**
 * Crea una nueva área de evaluación.
 * @param {string} nombre - 1-50 caracteres, no solo espacios
 * @returns {Promise<string>} ID creado
 */
export async function createAreaEvaluacion(nombre) { }

/**
 * Elimina un área de evaluación sin calificaciones asociadas.
 * @param {string} areaId
 * @returns {Promise<void>}
 */
export async function deleteAreaEvaluacion(areaId) { }

/**
 * Obtiene ponderaciones para una materia y bimestre.
 * @param {string} materiaId
 * @param {number} bimestre
 * @returns {Promise<Array<{ areaId, peso }>>}
 */
export async function getPonderaciones(materiaId, bimestre) { }

/**
 * Guarda ponderaciones (suma debe ser 100%).
 * @param {string} materiaId
 * @param {number} bimestre
 * @param {Array<{ areaId: string, peso: number }>} pesos
 * @returns {Promise<void>}
 */
export async function savePonderaciones(materiaId, bimestre, pesos) { }

/**
 * Obtiene los umbrales del semáforo configurados.
 * @returns {Promise<{ verde: number, amarillo: number }>}
 */
export async function getUmbrales() { }

/**
 * Guarda umbrales del semáforo (verde > amarillo, ambos 0-10).
 * @param {{ verde: number, amarillo: number }} umbrales
 * @returns {Promise<void>}
 */
export async function saveUmbrales(umbrales) { }
```

```javascript
// src/services/evidenciaService.js
/**
 * Comprime una imagen si excede 5MB, target ≤ 2MB.
 * @param {File} file - Archivo imagen (JPEG, PNG, HEIC)
 * @returns {Promise<Blob>} Imagen comprimida o original
 */
export async function compressImage(file) { }

/**
 * Valida formato y tamaño de la imagen.
 * @param {File} file
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateImageFile(file) { }

/**
 * Almacena evidencia asociada a una calificación.
 * @param {string} calificacionId
 * @param {Blob} imageBlob
 * @returns {Promise<string>} ID de la evidencia
 */
export async function saveEvidencia(calificacionId, imageBlob) { }

/**
 * Obtiene la evidencia de una calificación.
 * @param {string} calificacionId
 * @returns {Promise<Blob|null>}
 */
export async function getEvidencia(calificacionId) { }
```

### Nuevos Hooks

```javascript
// src/hooks/useAuth.js
// Retorna: { user, isAuthenticated, loading, login, register, logout, error }

// src/hooks/useHeatmap.js
// Retorna: { data, loading, error, bimestre, setBimestre, materia, setMateria, selectedAlumno, setSelectedAlumno, observaciones, saveObservaciones }

// src/hooks/useReportes.js
// Retorna: { reporteData, loading, grupo, setGrupo, bimestre, setBimestre, alumno, setAlumno, observaciones, setObservaciones, exportPDF, exporting }

// src/hooks/usePonderaciones.js
// Retorna: { areas, pesos, umbrales, loading, createArea, deleteArea, savePesos, saveUmbrales, error }

// src/hooks/useEvidencia.js
// Retorna: { uploadImage, getImage, compressing, error }

// src/hooks/useMobileGrade.js
// Retorna: { currentIndex, totalStudents, student, grade, feedback, evidencia, next, prev, save, saving, error }
```

### Nuevas Rutas

```javascript
// En AppRouter.jsx se agregan:
'/login'           → LoginScreen
'/registro'        → RegisterScreen
'/mapa-calor'      → HeatmapScreen
'/reportes'        → ReportesScreen
'/configuracion/ponderaciones' → ConfigPonderacionesScreen
```

## Data Models

### Migración a Dexie v8 — Nuevas Tablas

```javascript
// Nuevas tablas en db.version(8)
db.version(8).stores({
  // ... todas las tablas existentes de v7 ...

  // Sesión de usuario (almacenamiento local del token y datos)
  sesionUsuario: 'id, email, token, nombre, activa',

  // Áreas de evaluación personalizadas del maestro
  areasEvaluacion: '++id, nombre, createdAt',

  // Ponderaciones por materia y bimestre
  ponderaciones: '++id, materiaId, bimestre, areaId, peso, [materiaId+bimestre]',

  // Configuración general (umbrales, preferencias)
  configuracion: 'clave, valor',

  // Evidencia fotográfica asociada a calificaciones
  evidencias: '++id, calificacionId, blob, createdAt',

  // Observaciones y plan de acción del mapa de calor
  observacionesMapaCalor: '++id, estudianteId, bimestre, observaciones, planAccion, updatedAt, [estudianteId+bimestre]',

  // Observaciones de reportes
  observacionesReporte: '++id, grupoId, estudianteId, bimestre, texto, updatedAt, [grupoId+estudianteId+bimestre]'
});
```

### Modelos de Datos Nuevos

```javascript
// Sesión de usuario
const SesionUsuario = {
  id: 'string',          // UUID
  email: 'string',       // correo del maestro
  nombre: 'string',      // nombre completo
  token: 'string',       // JWT o token de sesión
  activa: 'boolean',     // true si la sesión está vigente
  createdAt: 'string',   // ISO 8601
  updatedAt: 'string'
};

// Área de evaluación
const AreaEvaluacion = {
  id: 'number',          // autoincrement
  nombre: 'string',      // 1-50 chars, único case-insensitive
  createdAt: 'string'    // ISO 8601
};

// Ponderación
const Ponderacion = {
  id: 'number',          // autoincrement
  materiaId: 'string',   // FK a temas.id
  bimestre: 'number',    // 1-5
  areaId: 'number',      // FK a areasEvaluacion.id
  peso: 'number'         // 1-100 (entero, porcentaje)
};

// Configuración (key-value)
const Configuracion = {
  clave: 'string',       // PK: 'umbral_verde', 'umbral_amarillo', etc.
  valor: 'any'           // Valor JSON serializable
};

// Evidencia
const Evidencia = {
  id: 'number',          // autoincrement
  calificacionId: 'string', // FK a calificaciones.id
  blob: 'Blob',          // Imagen comprimida (≤2MB)
  createdAt: 'string'    // ISO 8601
};

// Observaciones del Mapa de Calor
const ObservacionMapaCalor = {
  id: 'number',          // autoincrement
  estudianteId: 'string', // FK a estudiantes.id
  bimestre: 'number',    // 1-5
  observaciones: 'string', // máx 500 chars
  planAccion: 'string',  // máx 500 chars
  updatedAt: 'string'    // ISO 8601
};

// Observaciones de Reporte
const ObservacionReporte = {
  id: 'number',          // autoincrement
  grupoId: 'string',     // FK a grupos.id
  estudianteId: 'string|null', // FK a estudiantes.id (null = reporte grupal)
  bimestre: 'number',    // 1-5
  texto: 'string',       // máx 500 chars
  updatedAt: 'string'    // ISO 8601
};
```

### Algoritmos Clave

#### Clasificación por Semáforo con Umbrales Configurables

```javascript
/**
 * Clasifica un promedio según los umbrales configurados.
 * @param {number} promedio - Valor entre 0 y 10
 * @param {{ verde: number, amarillo: number }} umbrales
 * @returns {'verde'|'amarillo'|'rojo'|'gris'}
 */
function clasificarSemaforo(promedio, umbrales) {
  if (promedio === null || promedio === undefined) return 'gris';
  if (promedio >= umbrales.verde) return 'verde';
  if (promedio >= umbrales.amarillo) return 'amarillo';
  return 'rojo';
}
```

#### Cálculo de Promedio Ponderado por Área de Evaluación

```javascript
/**
 * Calcula el promedio ponderado de un alumno en una materia/bimestre.
 * @param {Array<{ areaId, valor }>} calificaciones
 * @param {Array<{ areaId, peso }>} ponderaciones
 * @returns {number|null} Promedio ponderado (0-10) o null si no hay datos
 */
function calcularPromedioPonderado(calificaciones, ponderaciones) {
  if (!calificaciones.length || !ponderaciones.length) return null;

  const pesoMap = new Map(ponderaciones.map(p => [p.areaId, p.peso]));
  let sumaProductos = 0;
  let sumaPesos = 0;

  for (const cal of calificaciones) {
    const peso = pesoMap.get(cal.areaId);
    if (peso) {
      sumaProductos += cal.valor * peso;
      sumaPesos += peso;
    }
  }

  if (sumaPesos === 0) return null;
  return Math.round((sumaProductos / sumaPesos) * 10) / 10;
}
```

#### Compresión de Imagen (Canvas)

```javascript
/**
 * Comprime imagen usando canvas con reducción de calidad iterativa.
 * @param {File} file - Imagen original
 * @param {number} targetMaxBytes - Tamaño máximo objetivo en bytes (default 2MB)
 * @returns {Promise<Blob>} Blob comprimido
 */
async function compressImage(file, targetMaxBytes = 2 * 1024 * 1024) {
  const img = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  let quality = 0.8;
  let blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });

  while (blob.size > targetMaxBytes && quality > 0.1) {
    quality -= 0.1;
    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  }

  // Si aún excede, reducir dimensiones
  if (blob.size > targetMaxBytes) {
    const scale = Math.sqrt(targetMaxBytes / blob.size);
    const newCanvas = new OffscreenCanvas(
      Math.floor(img.width * scale),
      Math.floor(img.height * scale)
    );
    const newCtx = newCanvas.getContext('2d');
    newCtx.drawImage(img, 0, 0, newCanvas.width, newCanvas.height);
    blob = await newCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.7 });
  }

  return blob;
}
```

#### Cálculo del Bimestre Activo

```javascript
/**
 * Determina el bimestre activo según el mes dentro del ciclo escolar.
 * Ciclo: agosto-julio. Bimestres: 1(ago-sep), 2(oct-nov), 3(dic-ene), 4(feb-mar), 5(abr-jul)
 * @returns {number} 1-5
 */
function getBimestreActivo() {
  const month = new Date().getMonth() + 1;
  if (month >= 8 && month <= 9) return 1;
  if (month >= 10 && month <= 11) return 2;
  if (month === 12 || month === 1) return 3;
  if (month >= 2 && month <= 3) return 4;
  return 5; // abril a julio
}
```

#### Progreso del Ciclo Escolar

```javascript
/**
 * Calcula el porcentaje del ciclo escolar transcurrido.
 * @returns {number} 0-100
 */
function getProgresoCiclo() {
  const month = new Date().getMonth() + 1;
  const mesesCiclo = [8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7];
  const index = mesesCiclo.indexOf(month);
  if (index === -1) return 100;
  return Math.round(((index + 1) / 12) * 100);
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Password length validation

*For any* string, the password validation function SHALL accept it if and only if its length is between 8 and 128 characters (inclusive). Strings shorter than 8 or longer than 128 SHALL be rejected.

**Validates: Requirements 1.4**

### Property 2: Name validation

*For any* string, the name validation function SHALL accept it if and only if the trimmed string has a length between 2 and 100 characters (inclusive). Empty strings, strings with only whitespace, and strings shorter than 2 characters after trimming SHALL be rejected.

**Validates: Requirements 1.7**

### Property 3: Email format validation

*For any* string, the email validation function SHALL accept it if and only if it matches a valid email format (contains exactly one `@`, has non-empty local part and domain with at least one dot in the domain). All other strings SHALL be rejected.

**Validates: Requirements 1.5**

### Property 4: Semáforo classification with configurable thresholds

*For any* numeric average value in [0, 10] and any valid threshold pair (verde, amarillo) where 0 ≤ amarillo < verde ≤ 10, the classification function SHALL return: "verde" if average ≥ verde, "amarillo" if amarillo ≤ average < verde, "rojo" if average < amarillo. For null/undefined input, it SHALL return "gris".

**Validates: Requirements 4.2, 4.3, 4.4, 4.5, 4.6, 10.2**

### Property 5: Students sorted alphabetically by apellido

*For any* list of students, the heatmap rendering order SHALL be alphabetically sorted by apellido (last name). For every consecutive pair of students in the displayed order, the first student's apellido SHALL be lexicographically ≤ the second's.

**Validates: Requirements 4.1**

### Property 6: Average calculation correctness

*For any* non-empty set of numeric grades in [0, 10], the simple average SHALL equal the sum divided by the count, rounded to 1 decimal place. *For any* non-empty set of grades with associated weights (1-100) that sum to 100, the weighted average SHALL equal sum(grade × weight) / sum(weights), rounded to 1 decimal place.

**Validates: Requirements 5.2, 5.3, 14.1**

### Property 7: Attendance distribution percentages sum to 100%

*For any* non-empty set of attendance records with states in {presente, ausente, retardo, justificado}, the sum of the calculated percentage for each state SHALL equal 100% (within floating point tolerance of ±0.1%).

**Validates: Requirements 6.1**

### Property 8: Area de evaluación name validation

*For any* string, the area name validation function SHALL accept it if and only if the trimmed string has length between 1 and 50 characters (inclusive) and is not composed entirely of whitespace.

**Validates: Requirements 8.2, 8.4**

### Property 9: Duplicate area detection (case-insensitive)

*For any* two area names that are equal when compared case-insensitively (using locale-aware comparison), creating the second area SHALL be rejected with a duplicate error.

**Validates: Requirements 8.3**

### Property 10: Area with associated grades cannot be deleted

*For any* area de evaluación that has at least one calificación record associated with it, attempting to delete that area SHALL be rejected and return an error indicating it cannot be deleted.

**Validates: Requirements 8.6**

### Property 11: Ponderaciones sum validation

*For any* array of integer weights where each weight is between 1 and 100, the save function SHALL accept the configuration if and only if the sum equals exactly 100. If the sum is not 100, it SHALL reject and report the actual sum.

**Validates: Requirements 9.2, 9.3**

### Property 12: Umbral validation

*For any* pair of values (verde, amarillo), the umbral save function SHALL accept if and only if both values are in the range [0, 10] AND amarillo < verde. All other combinations SHALL be rejected.

**Validates: Requirements 10.2, 10.3, 10.4**

### Property 13: Activities sorted by fecha descending

*For any* list of activities with dates, the displayed order SHALL be sorted by fecha de entrega in descending order (most recent first). For every consecutive pair in the rendered list, the first activity's date SHALL be ≥ the second's.

**Validates: Requirements 11.1**

### Property 14: Grade progress indicator correctness

*For any* evaluation in a group with M total students and N students who have been graded (0 ≤ N ≤ M), the progress indicator SHALL display "N/M" and the progress bar SHALL represent the ratio N/M.

**Validates: Requirements 11.2**

### Property 15: Semáforo count invariant

*For any* set of graded students in an activity or group, the sum of students classified as verde + amarillo + rojo SHALL equal exactly the total number of students who have at least one grade. No student SHALL be counted in more than one category.

**Validates: Requirements 11.3, 14.4**

### Property 16: Image file validation

*For any* file, the evidence validation function SHALL accept it if and only if: the file type is one of JPEG, PNG, or HEIC AND the file size is ≤ 10 MB. All other files SHALL be rejected.

**Validates: Requirements 12.1, 12.5**

### Property 17: Evidence storage round trip

*For any* valid image blob associated with a calificación ID, storing the evidence and then retrieving it by calificación ID SHALL return a blob with the same size and content.

**Validates: Requirements 12.2**

### Property 18: Image compression target

*For any* image file with size > 5 MB, the compression function SHALL produce an output blob with size ≤ 2 MB while maintaining valid JPEG format.

**Validates: Requirements 12.4**

### Property 19: Mobile navigation bounds

*For any* list of N students (N ≥ 1) and any current index i (0 ≤ i < N): navigating "next" from index i < N-1 SHALL move to index i+1; navigating "prev" from index i > 0 SHALL move to index i-1; at index 0, prev SHALL be disabled; at index N-1, next SHALL be disabled. The position indicator SHALL always display "(i+1) de N".

**Validates: Requirements 13.1, 13.3, 13.4**

### Property 20: Cycle progress calculation

*For any* month in the school year cycle (August through July), the progress function SHALL return a percentage value between 0 and 100 representing the proportion of completed months. August = ~8%, September = ~17%, ..., July = 100%.

**Validates: Requirements 14.3**

### Property 21: Pending evaluations capped at 8

*For any* set of N evaluations with pending students, the displayed list SHALL contain at most min(N, 8) items, sorted by date ascending (earliest deadline first).

**Validates: Requirements 15.1**

### Property 22: Upcoming events filtered, sorted, and capped at 5

*For any* set of calendar events, the upcoming events display SHALL show only events with dates within the next 7 days from today, sorted by date ascending, with a maximum of 5 events displayed.

**Validates: Requirements 15.2, 15.3**

## Error Handling

### Estrategia General

| Tipo de Error | Estrategia | UX |
|--------------|------------|-----|
| Validación de formulario | Prevención inline | Mensaje junto al campo, borde rojo |
| Error de persistencia (Dexie) | Catch + mensaje + retry | Toast con botón reintentar |
| Error de red (auth) | Catch + mensaje | Banner de error con retry |
| Timeout (PDF) | AbortController con 30s timeout | Spinner → mensaje de error |
| Archivo inválido (evidencia) | Validación previa al almacenamiento | Mensaje inline bajo el campo |
| Error de compresión | Fallback: almacenar original si ≤ 10MB | Alerta silenciosa al usuario |

### Patrones de Error por Módulo

**Autenticación:**
- Credenciales inválidas → Mensaje genérico "Correo o contraseña incorrectos" (sin revelar si el correo existe)
- Cuenta no confirmada → Mensaje específico con opción de reenviar confirmación
- Error de red → "No se pudo conectar. Verifica tu conexión a internet."
- Máximo 3 reintentos de envío de correo de confirmación

**Mapa de Calor:**
- Error de lectura DB → "No se pudieron cargar los datos. Intentar de nuevo." con botón retry
- Debounce de auto-guardado (2s) con indicador visual de estado (guardando/guardado/error)

**Reportes:**
- Sin datos suficientes → Gráfica se oculta + mensaje descriptivo por cada gráfica faltante
- PDF timeout (30s) → Cancelar operación + "No se pudo generar el PDF. Intente nuevamente."
- Error de generación → Limpiar estado + mensaje de error

**Configuración:**
- Suma ≠ 100% → Mostrar suma actual + "La suma debe ser exactamente 100%"
- Umbral amarillo ≥ verde → "El umbral amarillo debe ser menor al verde"
- Error de persistencia → Preservar valores del formulario + mensaje de error

**Registro de Calificaciones (Mejoras):**
- Archivo no válido → "Solo se aceptan imágenes en formato JPEG, PNG o HEIC"
- Fallo de auto-guardado (móvil) → Mantener en tarjeta actual + datos preservados + botón reintentar
- Actividad sin título → "El título es obligatorio"

## Testing Strategy

### Enfoque Dual

La estrategia de testing combina:

1. **Tests basados en propiedades (PBT)** — Verifican propiedades universales con 100+ iteraciones por propiedad usando `fast-check`
2. **Tests unitarios basados en ejemplos** — Verifican casos específicos, edge cases y comportamientos de integración

### Property-Based Tests (fast-check)

**Configuración:**
- Librería: `fast-check` 4.x (ya instalada)
- Mínimo 100 iteraciones por propiedad
- Cada test referencia su propiedad del documento de diseño

**Tag format:** `Feature: funcionalidades-v2, Property {number}: {description}`

**Archivos de test:**
```
src/services/__tests__/
├── validationService.pbt.test.js    # Properties 1, 2, 3, 8, 12, 16
├── heatmapService.pbt.test.js       # Properties 4, 5
├── gradeService.pbt.test.js         # Properties 6, 11, 14, 15
├── reportesService.pbt.test.js      # Properties 7, 13
├── evidenciaService.pbt.test.js     # Properties 17, 18
├── mobileGradeService.pbt.test.js   # Property 19
├── homeService.pbt.test.js          # Properties 20, 21, 22
└── ponderacionService.pbt.test.js   # Properties 9, 10
```

### Unit Tests (ejemplos específicos)

**Casos a cubrir con tests unitarios:**
- Login/registro: mocks de API, estados de sesión, redirección
- Mapa de calor: debounce de auto-guardado, panel lateral toggle
- Reportes: cada tipo de gráfica con datos conocidos, PDF metadata
- Configuración: UI states (defaults, saved, error)
- Vista móvil: gesture handling, auto-save on navigation
- Panel de inicio: tarjeta de grupo con/sin datos, clic en pendiente navega

### Integration Tests

- Flujo completo de registro → login → sesión persistida
- Generación de PDF con datos reales (verificar Blob válido)
- Almacenamiento y recuperación de evidencia fotográfica
- Configuración de ponderaciones → cálculo de promedio ponderado en mapa de calor

### Coverage Targets

| Módulo | Unit | Property | Integration |
|--------|------|----------|-------------|
| Validación | 90%+ | 6 properties | — |
| Heatmap | 80%+ | 2 properties | 1 test |
| Reportes | 80%+ | 2 properties | 1 test (PDF) |
| Configuración | 85%+ | 4 properties | 1 test |
| Evidencia | 80%+ | 3 properties | 1 test |
| Navegación móvil | 80%+ | 1 property | — |
| Panel inicio | 80%+ | 3 properties | — |
