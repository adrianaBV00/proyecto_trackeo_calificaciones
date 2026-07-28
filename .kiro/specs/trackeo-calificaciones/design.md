# Design Document: Trackeo de Calificaciones

## Overview

Sistema de trackeo de calificaciones implementado como React PWA offline-first para maestros de primaria. La aplicación permite registrar calificaciones por teclado, voz e imagen; visualizar dominio por tema; dar seguimiento al progreso de estudiantes; generar retroalimentación personalizada; gestionar grupos, temas y asistencia; y visualizar un calendario de actividades.

### Decisiones Tecnológicas Clave

| Decisión | Tecnología | Justificación |
|----------|-----------|---------------|
| Base de datos local | **Dexie.js** (wrapper IndexedDB) | API declarativa, soporte reactivo con `useLiveQuery`, sincronización integrada, ampliamente adoptada (WhatsApp Web, ChatGPT) |
| Reconocimiento de voz | **Web Speech API** (`SpeechRecognition`) | API nativa del navegador, soporte español (`es-MX`), sin dependencias adicionales |
| OCR (imagen a texto) | **Tesseract.js** v5 | OCR cliente-side, soporte español, procesamiento offline posible con workers pre-cacheados |
| Gráficas | **Recharts** | Librería declarativa React-native con SVG, 48M+ descargas semanales, ligera |
| Service Worker / Caching | **Workbox** | Estrategias de caché probadas (precache + runtime), integración con build tools |
| Generación PDF | **jsPDF + jspdf-autotable** | Generación client-side sin servidor, soporte tablas y estilos |
| Ruteo | **React Router v6** | Estándar para SPAs React |
| Estilos | **CSS Modules + Variables CSS** | Aislamiento de estilos, variables para design tokens, sin dependencia externa |
| Iconos | **Phosphor Icons** (`@phosphor-icons/react`) | Estilo rounded, personalizable, ligera |
| Fuente | **Poppins** (Google Fonts, precacheada) | Según especificación del proyecto |

## Architecture

### Diagrama de Arquitectura General

```mermaid
graph TB
    subgraph "Capa de Presentación"
        Screens[Screens / Vistas]
        Components[Componentes Reutilizables]
        Navigation[React Router]
    end

    subgraph "Capa de Lógica de Negocio"
        Hooks[Custom Hooks]
        Context[Context Providers]
        Services[Servicios de Dominio]
    end

    subgraph "Capa de Datos"
        DexieDB[Dexie.js / IndexedDB]
        SyncEngine[Motor de Sincronización]
        Cache[Cache API / Workbox]
    end

    subgraph "Módulos Especializados"
        VoiceModule[Módulo de Voz]
        ImageModule[Módulo de Imagen/OCR]
        PDFModule[Módulo PDF]
        FeedbackModule[Módulo Retroalimentación]
    end

    subgraph "APIs del Navegador"
        SpeechAPI[Web Speech API]
        CameraAPI[MediaDevices API]
        SW[Service Worker]
        StorageAPI[Storage Manager API]
    end

    Screens --> Components
    Screens --> Hooks
    Screens --> Navigation
    Hooks --> Services
    Hooks --> Context
    Services --> DexieDB
    Services --> SyncEngine
    VoiceModule --> SpeechAPI
    ImageModule --> CameraAPI
    SW --> Cache
    SyncEngine --> SW
```

### Patrón Arquitectónico

La aplicación sigue una arquitectura **offline-first** con capas bien definidas:

1. **Presentación**: Componentes React funcionales con Hooks
2. **Lógica de Negocio**: Custom hooks + servicios puros
3. **Datos**: Dexie.js como fuente de verdad local, sincronización eventual con remoto
4. **Módulos Especializados**: Voz, Imagen, PDF y Retroalimentación como módulos independientes

### Flujo de Datos

```mermaid
sequenceDiagram
    participant U as Maestro
    participant V as Vista/Screen
    participant H as Hook/Service
    participant D as Dexie.js (IndexedDB)
    participant S as Sync Engine
    participant R as Remoto (opcional)

    U->>V: Interacción (registro calificación)
    V->>H: Llamada a servicio
    H->>D: Escritura local inmediata
    D-->>V: Actualización reactiva (useLiveQuery)
    V-->>U: Confirmación visual

    Note over S,R: Cuando hay conexión
    S->>D: Lee pendientes de sync
    S->>R: Envía datos
    R-->>S: Confirmación
    S->>D: Marca como sincronizados
```

## Components and Interfaces

### Estructura de Carpetas Detallada

```
src/
├── components/
│   ├── common/
│   │   ├── Button.jsx
│   │   ├── Input.jsx
│   │   ├── Modal.jsx
│   │   ├── Card.jsx
│   │   ├── Toast.jsx
│   │   ├── EmptyState.jsx
│   │   ├── LoadingSpinner.jsx
│   │   ├── OfflineIndicator.jsx
│   │   └── ConfirmDialog.jsx
│   ├── grades/
│   │   ├── GradeInput.jsx
│   │   ├── GradeBatchForm.jsx
│   │   ├── GradeVoiceRecorder.jsx
│   │   ├── GradeImageProcessor.jsx
│   │   └── GradeEditableTable.jsx
│   ├── students/
│   │   ├── StudentList.jsx
│   │   ├── StudentCard.jsx
│   │   ├── StudentProgress.jsx
│   │   └── StudentImportTable.jsx
│   ├── groups/
│   │   ├── GroupSelector.jsx
│   │   ├── GroupForm.jsx
│   │   └── GroupList.jsx
│   ├── topics/
│   │   ├── TopicList.jsx
│   │   ├── TopicForm.jsx
│   │   ├── EvaluationForm.jsx
│   │   └── WeightingIndicator.jsx
│   ├── charts/
│   │   ├── DomainBarChart.jsx
│   │   ├── ProgressLineChart.jsx
│   │   ├── DistributionPieChart.jsx
│   │   └── DashboardSummary.jsx
│   ├── feedback/
│   │   ├── FeedbackGenerator.jsx
│   │   ├── FeedbackEditor.jsx
│   │   └── FeedbackHistory.jsx
│   ├── attendance/
│   │   ├── AttendanceForm.jsx
│   │   ├── AttendanceVoice.jsx
│   │   ├── AttendanceHistory.jsx
│   │   └── AttendanceStatusButton.jsx
│   └── calendar/
│       ├── CalendarMonthView.jsx
│       ├── CalendarWeekList.jsx
│       ├── CalendarEventForm.jsx
│       └── CalendarDayDetail.jsx
├── screens/
│   ├── HomeScreen.jsx
│   ├── GradeRegistrationScreen.jsx
│   ├── DomainVisualizationScreen.jsx
│   ├── StudentProgressScreen.jsx
│   ├── DashboardScreen.jsx
│   ├── FeedbackScreen.jsx
│   ├── GroupManagementScreen.jsx
│   ├── TopicManagementScreen.jsx
│   ├── AttendanceScreen.jsx
│   └── CalendarScreen.jsx
├── hooks/
│   ├── useGrades.js
│   ├── useVoiceRecognition.js
│   ├── useImageOCR.js
│   ├── useStudents.js
│   ├── useGroups.js
│   ├── useTopics.js
│   ├── useEvaluations.js
│   ├── useAttendance.js
│   ├── useCalendarEvents.js
│   ├── useFeedback.js
│   ├── useSync.js
│   ├── useOfflineStatus.js
│   └── useStorageQuota.js
├── services/
│   ├── gradeService.js
│   ├── voiceService.js
│   ├── ocrService.js
│   ├── syncService.js
│   ├── feedbackService.js
│   ├── pdfService.js
│   ├── csvImportService.js
│   ├── attendanceService.js
│   ├── calendarService.js
│   └── validationService.js
├── data/
│   ├── db.js                 # Instancia Dexie.js
│   ├── schema.js             # Esquema de la base de datos
│   ├── constants.js          # Constantes del sistema
│   └── migrations.js         # Migraciones de DB
├── navigation/
│   └── AppRouter.jsx
├── styles/
│   ├── variables.css         # Design tokens CSS
│   ├── global.css            # Estilos globales
│   └── responsive.css        # Media queries
├── assets/
│   └── fonts/
├── context/
│   ├── AppContext.jsx
│   ├── GroupContext.jsx
│   └── SyncContext.jsx
└── workers/
    └── sw.js                 # Service Worker (Workbox)
```

### Interfaces de Servicios Principales

```typescript
// gradeService.js
interface GradeService {
  addGrade(grade: GradeInput): Promise<string>;
  updateGrade(id: string, grade: GradeInput): Promise<void>;
  getGradesByStudentAndTopic(studentId: string, topicId: string): Promise<Grade[]>;
  getGradesByEvaluation(evaluationId: string): Promise<Grade[]>;
  getBatchGrades(groupId: string, topicId: string, evaluationId: string): Promise<Grade[]>;
  calculateDomainLevel(studentId: string, topicId: string): Promise<DomainLevel>;
  calculateWeightedAverage(studentId: string, topicId: string): Promise<number>;
  getGroupAverage(groupId: string, topicId?: string): Promise<number>;
  getStudentsRequiringSupport(groupId: string, topicId: string): Promise<StudentWithAverage[]>;
}

// voiceService.js
interface VoiceService {
  startListening(language: string): void;
  stopListening(): void;
  parseCommand(transcript: string, students: Student[]): VoiceCommand | null;
  findSimilarNames(name: string, students: Student[]): Student[];
}

// ocrService.js
interface OCRService {
  processImage(file: File): Promise<OCRResult>;
  extractGradeTable(text: string): ExtractedEntry[];
  extractStudentList(text: string): ExtractedStudent[];
  matchStudents(extracted: ExtractedEntry[], registered: Student[]): MatchResult[];
}

// syncService.js
interface SyncService {
  syncPending(): Promise<SyncResult>;
  getConflicts(): Promise<Conflict[]>;
  resolveConflict(conflictId: string, resolution: 'local' | 'remote'): Promise<void>;
  getSyncStatus(): SyncStatus;
}

// feedbackService.js
interface FeedbackService {
  generateFeedback(studentId: string): Promise<FeedbackDraft>;
  saveFeedback(feedback: Feedback): Promise<string>;
  shareFeedback(feedbackId: string, method: ShareMethod): Promise<void>;
  getHistory(studentId: string, limit?: number): Promise<Feedback[]>;
}

// attendanceService.js  
interface AttendanceService {
  recordAttendance(record: AttendanceInput): Promise<string>;
  getAttendanceByDate(groupId: string, date: string): Promise<AttendanceRecord[]>;
  getAttendanceHistory(groupId: string, dateRange: DateRange): Promise<AttendanceRecord[]>;
  calculateAttendancePercentage(studentId: string): Promise<number>;
  bulkUpdateAttendance(groupId: string, date: string, status: AttendanceStatus): Promise<void>;
}

// calendarService.js
interface CalendarService {
  createEvent(event: CalendarEventInput): Promise<string>;
  updateEvent(id: string, event: Partial<CalendarEventInput>): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  getEventsByMonth(groupId: string, year: number, month: number): Promise<CalendarEvent[]>;
  getEventsByWeek(groupId: string, startDate: string): Promise<CalendarEvent[]>;
  getEventsByDate(groupId: string, date: string): Promise<CalendarEvent[]>;
}
```

### Interfaces de Custom Hooks

```typescript
// useVoiceRecognition.js
interface UseVoiceRecognitionReturn {
  isListening: boolean;
  transcript: string;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  lastCommand: VoiceCommand | null;
  suggestions: Student[];
}

// useImageOCR.js
interface UseImageOCRReturn {
  isProcessing: boolean;
  progress: number;
  results: ExtractedEntry[];
  error: string | null;
  processFile: (file: File) => Promise<void>;
  clearResults: () => void;
}

// useOfflineStatus.js
interface UseOfflineStatusReturn {
  isOnline: boolean;
  pendingSyncCount: number;
  lastSyncDate: Date | null;
  storageUsagePercent: number;
}
```

## Data Models

### Esquema de Base de Datos (Dexie.js / IndexedDB)

```mermaid
erDiagram
    GRUPO {
        string id PK
        string nombre
        string grado
        string createdAt
        string updatedAt
        number syncStatus
    }

    ESTUDIANTE {
        string id PK
        string grupoId FK
        string nombreCompleto
        number numeroDeLista
        boolean activo
        string createdAt
        string updatedAt
        number syncStatus
    }

    TEMA {
        string id PK
        string grupoId FK
        string nombre
        string createdAt
        string updatedAt
        number syncStatus
    }

    EVALUACION {
        string id PK
        string temaId FK
        string nombre
        string fecha
        number ponderacion
        string createdAt
        string updatedAt
        number syncStatus
    }

    CALIFICACION {
        string id PK
        string estudianteId FK
        string evaluacionId FK
        string temaId FK
        number valor
        string fechaRegistro
        string createdAt
        string updatedAt
        number syncStatus
    }

    ASISTENCIA {
        string id PK
        string estudianteId FK
        string grupoId FK
        string fecha
        string estado
        string createdAt
        string updatedAt
        number syncStatus
    }

    EVENTO_CALENDARIO {
        string id PK
        string grupoId FK
        string temaId FK
        string evaluacionId FK
        string nombre
        string tipo
        string fecha
        string hora
        string descripcion
        string createdAt
        string updatedAt
        number syncStatus
    }

    RETROALIMENTACION {
        string id PK
        string estudianteId FK
        string contenido
        string metodoComparticion
        string fechaEnvio
        string createdAt
        number syncStatus
    }

    GRUPO ||--o{ ESTUDIANTE : contiene
    GRUPO ||--o{ TEMA : tiene
    GRUPO ||--o{ ASISTENCIA : registra
    GRUPO ||--o{ EVENTO_CALENDARIO : programa
    TEMA ||--o{ EVALUACION : incluye
    EVALUACION ||--o{ CALIFICACION : genera
    TEMA ||--o{ CALIFICACION : asocia
    ESTUDIANTE ||--o{ CALIFICACION : recibe
    ESTUDIANTE ||--o{ ASISTENCIA : tiene
    ESTUDIANTE ||--o{ RETROALIMENTACION : recibe
    TEMA ||--o{ EVENTO_CALENDARIO : vincula
    EVALUACION ||--o{ EVENTO_CALENDARIO : vincula
```

### Definición de Esquema Dexie.js

```javascript
// src/data/db.js
import Dexie from 'dexie';

export const db = new Dexie('TrackeoCalificacionesDB');

db.version(1).stores({
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp'
});
```

### Tipos de Datos Principales

```typescript
// Enums
type Grado = '1°' | '2°' | '3°' | '4°' | '5°' | '6°';
type DomainLevel = 'destacado' | 'en_desarrollo' | 'requiere_apoyo';
type AttendanceStatus = 'presente' | 'ausente' | 'retardo';
type EventType = 'evaluacion' | 'entrega' | 'examen' | 'proyecto' | 'participacion' | 'tarea';
type ShareMethod = 'clipboard' | 'whatsapp' | 'pdf';
type SyncStatus = 0 /* pendiente */ | 1 /* sincronizado */ | 2 /* conflicto */;

// Modelos
interface Grupo {
  id: string;
  nombre: string;        // max 50 chars
  grado: Grado;
  createdAt: string;     // ISO 8601
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface Estudiante {
  id: string;
  grupoId: string;
  nombreCompleto: string; // max 100 chars
  numeroDeLista: number;  // 1-50, único en grupo
  activo: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface Tema {
  id: string;
  grupoId: string;
  nombre: string;         // max 100 chars
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface Evaluacion {
  id: string;
  temaId: string;
  nombre: string;         // max 100 chars
  fecha: string;          // YYYY-MM-DD
  ponderacion: number | null; // 1-100 o null
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface Calificacion {
  id: string;
  estudianteId: string;
  evaluacionId: string;
  temaId: string;
  valor: number;          // 0-10 entero
  fechaRegistro: string;  // ISO 8601
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface Asistencia {
  id: string;
  estudianteId: string;
  grupoId: string;
  fecha: string;          // YYYY-MM-DD
  estado: AttendanceStatus;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface EventoCalendario {
  id: string;
  grupoId: string;
  temaId: string | null;
  evaluacionId: string | null;
  nombre: string;         // max 100 chars
  tipo: EventType;
  fecha: string;          // YYYY-MM-DD
  hora: string | null;    // HH:mm
  descripcion: string | null;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

interface Retroalimentacion {
  id: string;
  estudianteId: string;
  contenido: string;      // 100-1000 chars
  metodoComparticion: ShareMethod;
  fechaEnvio: string;     // ISO 8601
  createdAt: string;
  syncStatus: SyncStatus;
}
```

### Algoritmos Clave

#### Cálculo de Dominio por Tema

```javascript
function calculateDomainLevel(grades, evaluations) {
  if (grades.length === 0) return { level: null, average: null };

  const hasWeights = evaluations.every(e => e.ponderacion !== null);
  let average;

  if (hasWeights) {
    const totalWeight = evaluations.reduce((sum, e) => sum + e.ponderacion, 0);
    const weightedSum = grades.reduce((sum, g) => {
      const eval = evaluations.find(e => e.id === g.evaluacionId);
      return sum + (g.valor * eval.ponderacion);
    }, 0);
    average = weightedSum / totalWeight;
  } else {
    average = grades.reduce((sum, g) => sum + g.valor, 0) / grades.length;
  }

  const level = average >= 9 ? 'destacado'
    : average >= 6 ? 'en_desarrollo'
    : 'requiere_apoyo';

  return { level, average: Math.round(average * 10) / 10 };
}
```

#### Detección de Tendencia Descendente

```javascript
function detectDescendingTrend(grades) {
  // grades ordenados cronológicamente por fecha de evaluación
  const alerts = [];
  for (let i = 2; i < grades.length; i++) {
    if (grades[i].valor < grades[i-1].valor && grades[i-1].valor < grades[i-2].valor) {
      alerts.push({
        startIndex: i - 2,
        endIndex: i,
        grades: [grades[i-2], grades[i-1], grades[i]]
      });
    }
  }
  return alerts;
}
```

#### Coincidencia Fonética de Nombres (Voz)

```javascript
function findSimilarNames(spokenName, students, maxSuggestions = 3) {
  const normalized = spokenName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  
  const scored = students.map(student => {
    const studentNorm = student.nombreCompleto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const distance = levenshteinDistance(normalized, studentNorm);
    const similarity = 1 - (distance / Math.max(normalized.length, studentNorm.length));
    return { student, similarity };
  });

  return scored
    .filter(s => s.similarity > 0.4)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, maxSuggestions)
    .map(s => s.student);
}
```

#### Generación de Retroalimentación

```javascript
function generateFeedback(student, gradesByTopic, groupAverages) {
  const strengths = [];
  const improvements = [];

  for (const [topicId, grades] of Object.entries(gradesByTopic)) {
    const { level, average } = calculateDomainLevel(grades, /* evaluations */);
    if (level === 'destacado' || (level === 'en_desarrollo' && average >= 7.5)) {
      strengths.push({ topicName: grades[0].topicName, average });
    } else if (level === 'requiere_apoyo') {
      improvements.push({ topicName: grades[0].topicName, average });
    }
  }

  // Construir mensaje: fortalezas primero, áreas de mejora después
  let message = `${student.nombreCompleto} `;
  if (strengths.length > 0) {
    message += `muestra buen desempeño en ${strengths.map(s => s.topicName).join(', ')}. `;
  }
  if (improvements.length > 0) {
    message += `Se recomienda reforzar ${improvements.map(i => i.topicName).join(', ')} para seguir avanzando.`;
  }

  // Asegurar rango 100-500 caracteres
  return truncateOrExpand(message, 100, 500);
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Grade validation accepts only integers 0-10

*For any* input value, the grade validation function SHALL accept it if and only if it is an integer in the range [0, 10]. All other values (negative, >10, decimals, non-numeric, empty) SHALL be rejected with an error message.

**Validates: Requirements 1.3, 2.7**

### Property 2: Grade storage round-trip preserves all associations

*For any* valid grade (integer 0-10), student, topic, and evaluation, storing the grade and then retrieving it SHALL return the same value with correct associations to student, topic, evaluation, and a valid registration date.

**Validates: Requirements 1.2, 4.2**

### Property 3: Duplicate grade detection

*For any* student that already has a grade for a given evaluation and topic, attempting to store a new grade SHALL detect the existing record and flag it as a conflict requiring confirmation.

**Validates: Requirements 1.6**


### Property 4: Batch grade registration handles up to 60 students

*For any* group with N students (1 ≤ N ≤ 60), batch grade registration SHALL accept and correctly store one grade per student, resulting in exactly N new grade records for the specified evaluation and topic.

**Validates: Requirements 1.5**

### Property 5: Voice command parsing extracts student and grade correctly

*For any* valid voice command in the format "[student name] [grade 0-10]" where the student name matches a registered student in the active group, the parser SHALL correctly identify both the student and the numeric grade value.

**Validates: Requirements 2.2**

### Property 6: Phonetic name matching returns at most 3 sorted suggestions

*For any* spoken name string and list of registered students, the phonetic matching function SHALL return at most 3 suggestions sorted by decreasing similarity score, where each suggestion has a similarity above the minimum threshold.

**Validates: Requirements 2.5, 12.6**

### Property 7: OCR extracted values flagged correctly by range

*For any* set of extracted numeric values from an image, those outside the range [0, 10] SHALL be flagged as invalid, and those within [0, 10] SHALL not be flagged.

**Validates: Requirements 3.2**


### Property 8: File validation by format and size

*For any* file, the validation function SHALL accept it if and only if: (a) format is PNG or JPG and size ≤ 10MB, or (b) format is PDF, size ≤ 10MB, and page count ≤ 5. All other files SHALL be rejected.

**Validates: Requirements 3.4, 14.4**

### Property 9: Student name matching from extracted data

*For any* extracted name that exactly matches (case-insensitive, accent-normalized) a registered student's full name in the active group, the matching algorithm SHALL associate them correctly.

**Validates: Requirements 3.5**

### Property 10: Sync processes records in chronological order

*For any* set of pending synchronization records with different creation timestamps, the sync engine SHALL process them in strictly ascending chronological order.

**Validates: Requirements 4.3**

### Property 11: Sync conflict detection

*For any* record that has been modified both locally and remotely since the last successful synchronization, the system SHALL raise a conflict and make both versions (with timestamps) available.

**Validates: Requirements 4.4**

### Property 12: Failed sync preserves local data unchanged

*For any* set of pending local data, if a synchronization attempt fails, all pending records SHALL remain exactly as they were before the attempt—no data loss, no partial modifications.

**Validates: Requirements 4.5**


### Property 13: Domain level classification

*For any* numeric average value in [0, 10], the classification function SHALL return: "destacado" if average ≥ 9, "en_desarrollo" if average ≥ 6 and < 9, "requiere_apoyo" if average < 6. The corresponding color SHALL be: Éxito (#22C55E) for destacado, Alerta (#F59E0B) for en_desarrollo, Peligro (#EF4444) for requiere_apoyo.

**Validates: Requirements 5.2, 5.4**

### Property 14: Simple arithmetic average calculation

*For any* non-empty set of grades (integers 0-10) where no evaluation has a weight assigned, the calculated average SHALL equal the sum of all grades divided by the count of grades.

**Validates: Requirements 5.1, 10.4**

### Property 15: Weighted average calculation

*For any* non-empty set of grades where every corresponding evaluation has a weight assigned (1-100%), the calculated average SHALL equal the sum of (grade × weight) divided by the sum of weights.

**Validates: Requirements 10.3**

### Property 16: Descending trend detection

*For any* chronologically ordered sequence of grades, if three consecutive grades are strictly descending (grade[i] > grade[i+1] > grade[i+2]), the trend detection function SHALL flag that segment as a descending trend.

**Validates: Requirements 6.3**

### Property 17: Student average difference vs group

*For any* student in a group, the displayed difference SHALL equal the student's average minus the group's average, calculated over the same set of topics.

**Validates: Requirements 6.4**


### Property 18: Dashboard distribution counts sum to total students

*For any* group with N students that have grades, the sum of students classified as "destacado" + "en_desarrollo" + "requiere_apoyo" SHALL equal N (excluding students without any grades).

**Validates: Requirements 7.1**

### Property 19: Lowest-average topics identification (max 3)

*For any* group with T topics that have grades, the highlighted "areas of opportunity" SHALL be the topics with the lowest averages, with a maximum of 3 topics shown (or all topics if T < 3).

**Validates: Requirements 7.3**

### Property 20: Students requiring support filter

*For any* topic in a group, the list of students requiring support SHALL contain exactly those students whose average in that topic is ≤ 6, and no student with average > 6 SHALL appear in the list.

**Validates: Requirements 7.4**

### Property 21: Feedback length constraint

*For any* student with at least one grade, the generated feedback text SHALL have a length between 100 and 500 characters (inclusive).

**Validates: Requirements 8.1**

### Property 22: Feedback structure — strengths before improvements

*For any* student who has both strength topics (level "destacado" or "en_desarrollo" with average ≥ 7.5) and improvement topics (level "requiere_apoyo"), the feedback text SHALL mention at least one strength topic before any improvement topic.

**Validates: Requirements 8.2**

### Property 23: Feedback history limit

*For any* student with N feedback entries, retrieving history SHALL return at most 20 entries ordered by most recent fecha_envio first.

**Validates: Requirements 8.5**


### Property 24: Group and student validation

*For any* group creation with name length ≤ 50 characters and valid grado (1°-6°), the operation SHALL succeed. *For any* student creation with name length ≤ 100 characters and unique list number (1-50 within group), the operation SHALL succeed. Invalid values SHALL be rejected.

**Validates: Requirements 9.1, 9.2, 14.7**

### Property 25: Deleted student grades preserved

*For any* student that is deleted (marked inactive), all their grade records SHALL remain in the database and be queryable for historical consultation.

**Validates: Requirements 9.3**

### Property 26: Group deletion reports correct affected count

*For any* group with N active students, the deletion confirmation SHALL report exactly N as the count of affected students.

**Validates: Requirements 9.4**

### Property 27: CSV partial import — valid rows imported, invalid reported

*For any* CSV file with V valid rows and I invalid rows (total ≤ 50), exactly V students SHALL be imported, and the error summary SHALL contain exactly I error entries identifying each invalid row.

**Validates: Requirements 9.5, 9.6**

### Property 28: Topic count limit per group

*For any* group, creating a topic SHALL succeed when the group has fewer than 50 topics, and SHALL fail when the group already has 50 topics.

**Validates: Requirements 10.1**

### Property 29: Evaluation weight sum validation

*For any* set of evaluation weights within a topic, if the sum exceeds 100%, the system SHALL reject saving and report the excess. If the sum is less than 100%, the system SHALL allow saving and report the remaining percentage.

**Validates: Requirements 10.5, 10.6**


### Property 30: Deletion with associated grades requires confirmation

*For any* topic or evaluation that has at least one associated grade record, the delete operation SHALL require explicit confirmation and SHALL NOT proceed without it.

**Validates: Requirements 10.7**

### Property 31: Color contrast meets WCAG AA

*For any* text-background color pair used in the application's defined palette, the contrast ratio SHALL be at least 4.5:1 for normal text and 3:1 for large text and interactive components.

**Validates: Requirements 11.6**

### Property 32: Attendance storage round-trip

*For any* valid attendance record (student, group, date, status ∈ {presente, ausente, retardo}), storing and retrieving SHALL return the same student, date, and status values.

**Validates: Requirements 12.2**

### Property 33: Attendance voice command parsing

*For any* valid attendance voice command in format "[student name] [presente|ausente|retardo]" where the student name matches a registered student, the parser SHALL correctly identify both the student and the attendance status.

**Validates: Requirements 12.4**

### Property 34: Bulk attendance command "TODOS"

*For any* valid attendance status and group with N students, the "TODOS [status]" command SHALL produce exactly N attendance records, each with the specified status.

**Validates: Requirements 12.5**

### Property 35: Attendance percentage calculation

*For any* student with P days marked "presente" out of T total days with attendance records, the attendance percentage SHALL equal (P / T) × 100, rounded to one decimal place.

**Validates: Requirements 12.9**


### Property 36: Calendar event color mapping by type

*For any* calendar event, the color assignment SHALL be: "evaluacion" → Primario (#1E3A5F), "entrega" → Alerta (#F59E0B), all other types → Acento (#FFD93D).

**Validates: Requirements 13.2**

### Property 37: Calendar event validation

*For any* calendar event with name ≤ 100 characters, valid type (evaluacion, entrega, examen, proyecto, participacion, tarea), valid date, and associated group, creation SHALL succeed.

**Validates: Requirements 13.4**

### Property 38: Evaluation-to-calendar auto-sync

*For any* evaluation created with an assigned fecha, a corresponding calendar event SHALL exist in the same group with matching name, date, and type "evaluacion".

**Validates: Requirements 13.7**

### Property 39: Import by image — duplicate list number detection

*For any* set of imported students where an extracted list number already exists in the target group, the system SHALL flag that entry as a conflict and NOT auto-import it.

**Validates: Requirements 14.8**

## Error Handling

### Estrategia General

| Tipo de Error | Comportamiento | UI |
|---------------|---------------|-----|
| Validación de entrada | Mensaje inline junto al campo, sin borrar valor ingresado | Texto en color Peligro, borde del campo en Peligro |
| OCR falla total | Modal informativo con causa probable y sugerencias | Icono de alerta, mensaje descriptivo en español |
| OCR parcial | Tabla con celdas vacías marcadas visualmente | Celdas con fondo Alerta sutil |
| Voz no reconocida | Toast con mensaje y opción de repetir | Toast temporal 4s |
| Voz timeout (5s) | Mensaje indicando silencio detectado | Toast con ícono de micrófono |
| Sync falla | Datos se conservan localmente, reintento automático | Indicador offline persistente |
| Sync conflicto | Modal con ambas versiones para resolución manual | Tabla comparativa con timestamps |
| Storage al 90% | Notificación persistente con recomendación | Banner superior en color Alerta |
| Archivo inválido | Mensaje indicando formatos/tamaños aceptados | Toast con detalle de restricciones |
| CSV errores | Resumen de errores por fila, importa solo válidas | Lista de errores con número de fila |
| Ponderaciones >100% | Advertencia bloqueante | Mensaje inline en Peligro, botón guardar deshabilitado |
| Red perdida durante sync | Conservar pendientes, reintentar al reconectar | Sin interrupción visible |

### Manejo de Errores por Capa

```javascript
// Capa de Servicios - errores tipados
class ValidationError extends Error {
  constructor(field, message, value) {
    super(message);
    this.field = field;
    this.value = value; // Preservar valor para no borrar input
  }
}

class OCRError extends Error {
  constructor(cause, suggestions) {
    super(`No se pudieron extraer datos: ${cause}`);
    this.suggestions = suggestions;
  }
}

class SyncConflictError extends Error {
  constructor(localVersion, remoteVersion) {
    super('Conflicto de sincronización detectado');
    this.localVersion = localVersion;
    this.remoteVersion = remoteVersion;
  }
}

// Capa de Hooks - manejo centralizado
function useErrorHandler() {
  const [error, setError] = useState(null);
  
  const handleError = useCallback((err) => {
    if (err instanceof ValidationError) {
      // Mostrar inline junto al campo
      return { type: 'validation', field: err.field, message: err.message };
    }
    if (err instanceof SyncConflictError) {
      // Abrir modal de resolución
      return { type: 'conflict', local: err.localVersion, remote: err.remoteVersion };
    }
    // Error genérico - toast
    return { type: 'toast', message: err.message };
  }, []);

  return { error, handleError, clearError: () => setError(null) };
}
```


## Testing Strategy

### Enfoque Dual: Unit Tests + Property Tests

La estrategia de testing combina tests unitarios específicos con tests basados en propiedades (PBT) para lograr cobertura comprehensiva.

### Property-Based Testing

**Librería**: [fast-check](https://github.com/dubzzz/fast-check) — librería PBT para JavaScript/TypeScript, madura y ampliamente adoptada.

**Configuración**:
- Mínimo 100 iteraciones por property test
- Cada test referencia su propiedad del documento de diseño
- Tag format: `Feature: trackeo-calificaciones, Property {number}: {property_text}`

**Properties a implementar con fast-check** (39 propiedades identificadas):

| Grupo | Properties | Descripción |
|-------|-----------|-------------|
| Validación de calificaciones | 1, 2, 3, 4 | Rango, round-trip, duplicados, lote |
| Parsing de voz | 5, 6, 33, 34 | Comandos de calificaciones y asistencia |
| OCR/Imagen | 7, 8, 9 | Flagging, validación de archivo, matching |
| Sincronización | 10, 11, 12 | Orden cronológico, conflictos, resiliencia |
| Cálculos de dominio | 13, 14, 15 | Clasificación, promedio simple, ponderado |
| Progreso | 16, 17 | Tendencia descendente, diferencia vs grupo |
| Dashboard | 18, 19, 20 | Distribución, áreas de oportunidad, filtro |
| Retroalimentación | 21, 22, 23 | Longitud, estructura, historial |
| Gestión datos | 24-30 | Validación CRUD, CSV, ponderaciones |
| Asistencia | 32, 35 | Storage, cálculo porcentaje |
| Calendario | 36, 37, 38, 39 | Colores, validación, auto-sync, duplicados |
| Accesibilidad | 31 | Contraste de colores |

### Unit Tests (Example-Based)

**Librería**: Vitest + React Testing Library

**Cobertura por ejemplo**:
- Interacciones de UI (focus management, confirmaciones visuales)
- Timeout behaviors (voz 5s, 30s inactividad)
- Estados vacíos (sin calificaciones, sin datos suficientes)
- Responsive breakpoints (menú colapsable <768px)
- Integración Web Speech API (mock)
- Exportación PDF

### Integration Tests

- OCR end-to-end con imágenes de muestra
- Service Worker caching (todas las rutas offline)
- Rendimiento del dashboard (<2s con datos representativos)
- Accessibility audit (axe-core)

### Estructura de Tests

```
tests/
├── properties/
│   ├── gradeValidation.property.test.js
│   ├── gradeStorage.property.test.js
│   ├── voiceParsing.property.test.js
│   ├── nameMatching.property.test.js
│   ├── domainCalculation.property.test.js
│   ├── trendDetection.property.test.js
│   ├── dashboardAggregation.property.test.js
│   ├── feedbackGeneration.property.test.js
│   ├── syncEngine.property.test.js
│   ├── crudValidation.property.test.js
│   ├── csvImport.property.test.js
│   ├── weightValidation.property.test.js
│   ├── attendanceCalc.property.test.js
│   ├── calendarEvents.property.test.js
│   └── colorContrast.property.test.js
├── unit/
│   ├── components/
│   ├── hooks/
│   └── services/
└── integration/
    ├── ocr.integration.test.js
    ├── offline.integration.test.js
    └── accessibility.integration.test.js
```

### Generadores fast-check Clave

```javascript
// Generador de calificaciones válidas
const validGradeArb = fc.integer({ min: 0, max: 10 });

// Generador de calificaciones inválidas
const invalidGradeArb = fc.oneof(
  fc.integer({ min: -100, max: -1 }),
  fc.integer({ min: 11, max: 100 }),
  fc.double({ min: 0.1, max: 9.9 }),
  fc.constant(NaN),
  fc.constant(undefined),
  fc.string()
);

// Generador de estudiantes
const studentArb = fc.record({
  id: fc.uuid(),
  nombreCompleto: fc.string({ minLength: 1, maxLength: 100 }),
  numeroDeLista: fc.integer({ min: 1, max: 50 }),
  activo: fc.constant(true)
});

// Generador de grupo con estudiantes
const groupWithStudentsArb = fc.integer({ min: 1, max: 60 }).chain(n =>
  fc.tuple(
    fc.record({ id: fc.uuid(), nombre: fc.string({ minLength: 1, maxLength: 50 }) }),
    fc.array(studentArb, { minLength: n, maxLength: n })
  )
);

// Generador de ponderaciones
const weightSetArb = fc.array(
  fc.integer({ min: 1, max: 100 }),
  { minLength: 1, maxLength: 20 }
);
```
