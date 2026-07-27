# Implementation Plan: Trackeo de Calificaciones

## Overview

Implementación incremental de una PWA offline-first con React para el trackeo de calificaciones de primaria. El plan sigue un orden de dependencias: primero infraestructura y datos, luego lógica de negocio, después módulos especializados (voz, OCR, PDF), y finalmente integración y wiring.

## Tasks

- [x] 1. Configurar estructura del proyecto y dependencias base
  - [x] 1.1 Inicializar proyecto React con Vite, instalar dependencias core (Dexie.js, React Router v6, Recharts, Phosphor Icons, Workbox, Tesseract.js, jsPDF, fast-check, Vitest)
    - Crear `package.json` con versiones exactas
    - Configurar Vite con PWA plugin
    - _Requirements: 4.1, 4.8_

  - [x] 1.2 Crear estructura de carpetas y archivos base del proyecto
    - Crear directorios: `src/components/common`, `src/components/grades`, `src/components/students`, `src/components/groups`, `src/components/topics`, `src/components/charts`, `src/components/feedback`, `src/components/attendance`, `src/components/calendar`, `src/screens`, `src/hooks`, `src/services`, `src/data`, `src/navigation`, `src/styles`, `src/context`, `src/workers`, `tests/properties`, `tests/unit`, `tests/integration`
    - _Requirements: 11.1_

  - [x] 1.3 Configurar design tokens CSS (variables.css, global.css, responsive.css)
    - Definir variables CSS: colores (Fondo #FFFBF0, Primario #1E3A5F, Acento #FFD93D, Éxito #22C55E, Alerta #F59E0B, Peligro #EF4444, Texto #1F2937)
    - Configurar tipografía Poppins (18px bold títulos, 15px regular cuerpo)
    - Border radius 12px, sombras 0 2px 8px rgba(0,0,0,0.06)
    - Media queries para breakpoints: mobile 390px, tablet 768px, desktop 1280px
    - _Requirements: 11.1, 11.3, 11.4_

  - [x] 1.4 Crear componentes UI base reutilizables (Button, Input, Modal, Card, Toast, EmptyState, LoadingSpinner, ConfirmDialog)
    - Implementar con CSS Modules, accesibilidad (min 44x44px targets), Phosphor Icons
    - Incluir variantes de estado (éxito, alerta, peligro)
    - _Requirements: 11.2, 11.4, 11.5, 11.6_

- [x] 2. Implementar capa de datos (Dexie.js / IndexedDB)
  - [x] 2.1 Crear esquema de base de datos Dexie.js con todas las tablas e índices
    - Implementar `src/data/db.js` con esquema: grupos, estudiantes, temas, evaluaciones, calificaciones, asistencias, eventosCalendario, retroalimentaciones, syncQueue
    - Definir índices compuestos para queries eficientes
    - Implementar `src/data/constants.js` con enums y constantes del sistema
    - _Requirements: 4.2, 9.1, 9.2, 10.1, 10.2, 12.2, 13.4_

  - [x] 2.2 Implementar servicio de validación (`validationService.js`)
    - Validar calificaciones (float 0-10), nombres (max 100 chars), grupos (nombre max 50 chars, grado 1°-6°), números de lista (1-50, únicos en grupo), ponderaciones (1-100%), archivos (PNG/JPG ≤10MB, PDF ≤5 páginas ≤10MB)
    - Clase `ValidationError` con campo, mensaje y valor preservado
    - _Requirements: 1.3, 9.1, 9.2, 10.1, 10.2, 10.5, 3.4, 14.4_

  - [ ]* 2.3 Write property tests for grade validation (Properties 1, 8, 24)
    - **Property 1: Grade validation accepts only integers 0-10**
    - **Property 8: File validation by format and size**
    - **Property 24: Group and student validation**
    - **Validates: Requirements 1.3, 2.7, 3.4, 14.4, 9.1, 9.2, 14.7**

  - [x] 2.4 Implementar servicios CRUD para grupos, estudiantes, temas y evaluaciones
    - `src/services/gradeService.js` — addGrade, updateGrade, getGradesByStudentAndTopic, getGradesByEvaluation, getBatchGrades
    - CRUD para grupos, estudiantes (activar/desactivar), temas (max 50 por grupo), evaluaciones (con ponderación opcional)
    - Validación de duplicados de calificación (mismo estudiante + evaluación + tema)
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 10.1, 10.2, 10.7, 1.2, 1.6_

  - [ ]* 2.5 Write property tests for grade storage and CRUD (Properties 2, 3, 4, 25, 26, 28, 30)
    - **Property 2: Grade storage round-trip preserves all associations**
    - **Property 3: Duplicate grade detection**
    - **Property 4: Batch grade registration handles up to 60 students**
    - **Property 25: Deleted student grades preserved**
    - **Property 26: Group deletion reports correct affected count**
    - **Property 28: Topic count limit per group**
    - **Property 30: Deletion with associated grades requires confirmation**
    - **Validates: Requirements 1.2, 1.5, 1.6, 4.2, 9.3, 9.4, 10.1, 10.7**

  - [x] 2.6 Implementar servicio de importación CSV (`csvImportService.js`)
    - Parsear CSV con columnas nombre completo y número de lista (max 50 filas)
    - Validar filas individuales: nombre no vacío (max 100 chars), número de lista único en rango 1-50
    - Importar filas válidas, generar resumen de errores por fila para inválidas
    - _Requirements: 9.5, 9.6_

  - [ ]* 2.7 Write property tests for CSV import (Property 27)
    - **Property 27: CSV partial import — valid rows imported, invalid reported**
    - **Validates: Requirements 9.5, 9.6**

- [x] 3. Checkpoint - Verificar infraestructura y capa de datos
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implementar lógica de cálculos de dominio y progreso
  - [x] 4.1 Implementar cálculos de dominio por tema en `gradeService.js`
    - calculateDomainLevel: promedio aritmético o ponderado según configuración de evaluaciones
    - Clasificación: Destacado (≥9), En desarrollo (≥6 y <9), Requiere apoyo (<6)
    - calculateWeightedAverage: suma(calificación × ponderación) / suma(ponderaciones)
    - Validación de suma de ponderaciones (>100% bloquea, <100% informa)
    - _Requirements: 5.1, 5.2, 10.3, 10.4, 10.5, 10.6_

  - [ ]* 4.2 Write property tests for domain calculation (Properties 13, 14, 15, 29)
    - **Property 13: Domain level classification**
    - **Property 14: Simple arithmetic average calculation**
    - **Property 15: Weighted average calculation**
    - **Property 29: Evaluation weight sum validation**
    - **Validates: Requirements 5.1, 5.2, 5.4, 10.3, 10.4, 10.5, 10.6**

  - [x] 4.3 Implementar detección de tendencia descendente y cálculos de progreso
    - detectDescendingTrend: tres calificaciones consecutivas estrictamente descendentes
    - calculateStudentVsGroupDifference: promedio estudiante - promedio grupo por tema
    - getGroupAverage, getStudentsRequiringSupport (promedio ≤6)
    - _Requirements: 6.3, 6.4, 7.3, 7.4_

  - [ ]* 4.4 Write property tests for progress and dashboard logic (Properties 16, 17, 18, 19, 20)
    - **Property 16: Descending trend detection**
    - **Property 17: Student average difference vs group**
    - **Property 18: Dashboard distribution counts sum to total students**
    - **Property 19: Lowest-average topics identification (max 3)**
    - **Property 20: Students requiring support filter**
    - **Validates: Requirements 6.3, 6.4, 7.1, 7.3, 7.4**

- [x] 5. Implementar módulo de voz (Web Speech API)
  - [x] 5.1 Implementar `voiceService.js` — parseCommand y findSimilarNames
    - Parsear formato "[nombre] [calificación 0-10]" para calificaciones
    - Parsear formato "[nombre] [presente|ausente|retardo]" para asistencia
    - Parsear comando "TODOS [presente|ausente|retardo]" para asistencia grupal
    - Implementar Levenshtein distance para coincidencia fonética
    - Normalización de acentos (NFD + strip diacritics)
    - Máximo 3 sugerencias con similarity > 0.4, ordenadas por similitud descendente
    - _Requirements: 2.2, 2.5, 12.4, 12.5, 12.6_

  - [ ]* 5.2 Write property tests for voice parsing (Properties 5, 6, 33, 34)
    - **Property 5: Voice command parsing extracts student and grade correctly**
    - **Property 6: Phonetic name matching returns at most 3 sorted suggestions**
    - **Property 33: Attendance voice command parsing**
    - **Property 34: Bulk attendance command "TODOS"**
    - **Validates: Requirements 2.2, 2.5, 12.4, 12.5, 12.6**

  - [x] 5.3 Implementar hook `useVoiceRecognition.js`
    - Wrapper sobre Web Speech API con `SpeechRecognition` en idioma `es-MX`
    - Manejo de estados: isListening, transcript, error, lastCommand, suggestions
    - Auto-timeout a 5 segundos de silencio (notificar)
    - Auto-desactivar a 30 segundos sin input de audio
    - Modo continuo (no reactivación manual entre comandos)
    - _Requirements: 2.1, 2.4, 2.6, 2.8, 12.3_

- [x] 6. Implementar módulo de imagen/OCR (Tesseract.js)
  - [x] 6.1 Implementar `ocrService.js` — processImage, extractGradeTable, extractStudentList, matchStudents
    - Configurar Tesseract.js worker con idioma español
    - Extraer pares nombre-calificación de imagen
    - Extraer lista de nombres y números de lista
    - Matching de nombres extraídos con estudiantes registrados (case-insensitive, accent-normalized)
    - Flagear valores fuera de rango 0-10
    - Tiempo máximo de procesamiento: 30 segundos
    - _Requirements: 3.1, 3.2, 3.5, 14.2, 14.5_

  - [ ]* 6.2 Write property tests for OCR validation (Properties 7, 9)
    - **Property 7: OCR extracted values flagged correctly by range**
    - **Property 9: Student name matching from extracted data**
    - **Validates: Requirements 3.2, 3.5**

  - [x] 6.3 Implementar hook `useImageOCR.js`
    - Estados: isProcessing, progress, results, error
    - Validación de archivo (formato PNG/JPG ≤10MB, PDF ≤5 páginas ≤10MB)
    - Progreso visual durante procesamiento
    - _Requirements: 3.1, 3.4, 14.1, 14.4_

- [x] 7. Implementar módulo de retroalimentación y PDF
  - [x] 7.1 Implementar `feedbackService.js` — generateFeedback, saveFeedback, shareFeedback, getHistory
    - Generar mensaje 100-500 caracteres basado en dominio y tendencia
    - Estructura: fortalezas primero (Destacado o En desarrollo ≥7.5), luego mejoras (Requiere apoyo)
    - Historial max 20 entradas por estudiante, ordenado por fecha descendente
    - Compartir: clipboard, WhatsApp (URL scheme), PDF
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

  - [ ]* 7.2 Write property tests for feedback generation (Properties 21, 22, 23)
    - **Property 21: Feedback length constraint**
    - **Property 22: Feedback structure — strengths before improvements**
    - **Property 23: Feedback history limit**
    - **Validates: Requirements 8.1, 8.2, 8.5**

  - [x] 7.3 Implementar `pdfService.js` — generación de reportes PDF
    - Exportar dashboard completo del grupo en PDF (jsPDF + jspdf-autotable)
    - Incluir resumen general, áreas de oportunidad, distribución de niveles
    - Generar PDF de retroalimentación individual
    - _Requirements: 7.5, 8.4_

- [x] 8. Implementar módulo de asistencia
  - [x] 8.1 Implementar `attendanceService.js` — recordAttendance, getAttendanceByDate, getAttendanceHistory, calculateAttendancePercentage, bulkUpdateAttendance
    - Registrar asistencia por estudiante (presente, ausente, retardo) con fecha
    - Calcular porcentaje de asistencia: (días presente / total días con registro) × 100
    - Historial por rango de fechas en formato tabla
    - Detección de registro existente para fecha (permitir modificación con confirmación)
    - _Requirements: 12.1, 12.2, 12.8, 12.9, 12.10_

  - [ ]* 8.2 Write property tests for attendance (Properties 32, 35)
    - **Property 32: Attendance storage round-trip**
    - **Property 35: Attendance percentage calculation**
    - **Validates: Requirements 12.2, 12.9**

- [x] 9. Implementar módulo de calendario
  - [x] 9.1 Implementar `calendarService.js` — createEvent, updateEvent, deleteEvent, getEventsByMonth, getEventsByWeek, getEventsByDate
    - CRUD de eventos: nombre (max 100 chars), tipo (evaluación, entrega, examen, proyecto, participación, tarea), fecha, hora opcional, descripción opcional, tema asociado
    - Auto-crear evento cuando se crea evaluación con fecha
    - Consulta por mes, semana y día
    - _Requirements: 13.1, 13.3, 13.4, 13.5, 13.6, 13.7_

  - [ ]* 9.2 Write property tests for calendar (Properties 36, 37, 38, 39)
    - **Property 36: Calendar event color mapping by type**
    - **Property 37: Calendar event validation**
    - **Property 38: Evaluation-to-calendar auto-sync**
    - **Property 39: Import by image — duplicate list number detection**
    - **Validates: Requirements 13.2, 13.4, 13.7, 14.8**

- [x] 10. Checkpoint - Verificar servicios y lógica de negocio
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implementar sincronización y PWA offline
  - [x] 11.1 Implementar `syncService.js` — syncPending, getConflicts, resolveConflict, getSyncStatus
    - Cola de sincronización con orden cronológico estricto
    - Detección de conflictos (modificado local y remoto desde última sync)
    - Presentar ambas versiones con timestamps para resolución manual
    - Resiliencia: fallo de sync no modifica datos locales
    - Reintento automático al reconectar
    - _Requirements: 4.3, 4.4, 4.5_

  - [ ]* 11.2 Write property tests for sync engine (Properties 10, 11, 12)
    - **Property 10: Sync processes records in chronological order**
    - **Property 11: Sync conflict detection**
    - **Property 12: Failed sync preserves local data unchanged**
    - **Validates: Requirements 4.3, 4.4, 4.5**

  - [x] 11.3 Configurar Service Worker con Workbox (precaching y runtime caching)
    - Precachear assets estáticos (HTML, CSS, JS, fuentes Poppins, íconos)
    - Precachear Tesseract.js worker para OCR offline
    - Configurar manifiesto PWA para instalación nativa
    - _Requirements: 4.1, 4.8_

  - [x] 11.4 Implementar hooks `useOfflineStatus.js`, `useSync.js`, `useStorageQuota.js`
    - useOfflineStatus: isOnline, pendingSyncCount, lastSyncDate, storageUsagePercent
    - useSync: triggerSync al reconectar (dentro de 30s), estado de sincronización
    - useStorageQuota: detectar 90% de cuota y notificar
    - _Requirements: 4.3, 4.6, 4.7_

  - [x] 11.5 Implementar componente `OfflineIndicator.jsx`
    - Indicador visual persistente del estado offline en color Alerta
    - Banner de almacenamiento al 90% con recomendación de sincronizar
    - _Requirements: 4.6, 4.7_

- [x] 12. Implementar navegación y Context Providers
  - [x] 12.1 Configurar React Router v6 (`AppRouter.jsx`) con todas las rutas
    - Rutas: Home, GradeRegistration, DomainVisualization, StudentProgress, Dashboard, Feedback, GroupManagement, TopicManagement, Attendance, Calendar
    - Navegación bottom tab (mobile) / sidebar (desktop)
    - Menú colapsable en viewport < 768px
    - _Requirements: 11.1, 11.7_

  - [x] 12.2 Implementar Context Providers (AppContext, GroupContext, SyncContext)
    - AppContext: grupo activo, tema activo
    - GroupContext: datos del grupo seleccionado con useLiveQuery
    - SyncContext: estado de sincronización global
    - _Requirements: 4.6, 9.1_

- [x] 13. Implementar pantallas de gestión (Grupos, Estudiantes, Temas)
  - [x] 13.1 Implementar `GroupManagementScreen.jsx` con componentes de grupo
    - GroupList, GroupForm, GroupSelector
    - CRUD de grupos (nombre max 50 chars, grado 1°-6°)
    - Confirmación al eliminar grupo con conteo de estudiantes afectados
    - _Requirements: 9.1, 9.4_

  - [x] 13.2 Implementar gestión de estudiantes (StudentList, StudentCard, StudentImportTable)
    - CRUD de estudiantes (nombre max 100 chars, número de lista 1-50 único en grupo)
    - Importación CSV con tabla de resultados y resumen de errores
    - Importación por imagen (OCR) con tabla editable
    - Soft-delete preservando historial de calificaciones
    - _Requirements: 9.2, 9.3, 9.5, 9.6, 14.1, 14.2, 14.3, 14.7, 14.8_

  - [x] 13.3 Implementar `TopicManagementScreen.jsx` con componentes de temas y evaluaciones
    - TopicList, TopicForm, EvaluationForm, WeightingIndicator
    - CRUD de temas (max 50 por grupo) y evaluaciones (con ponderación opcional 1-100%)
    - Indicador visual de suma de ponderaciones (excedente en Peligro, restante informativo)
    - Confirmación al eliminar tema/evaluación con calificaciones asociadas
    - _Requirements: 10.1, 10.2, 10.5, 10.6, 10.7_

- [x] 14. Implementar pantalla de registro de calificaciones
  - [x] 14.1 Implementar `GradeRegistrationScreen.jsx` — registro por teclado
    - Selección de grupo, tema y evaluación
    - Formulario batch: lista completa de estudiantes (hasta 60) en vista desplazable
    - Campo numérico 0-10 por estudiante, validación inline
    - Confirmación visual 2s + avance de foco al siguiente estudiante
    - Detección de calificación existente (mostrar valor y pedir confirmación para reemplazar)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

  - [x] 14.2 Implementar `GradeVoiceRecorder.jsx` — registro por voz
    - Indicador visual de escucha activa
    - Mostrar nombre identificado + calificación para confirmación antes de guardar
    - Sugerencias fonéticas (max 3) cuando nombre no coincide
    - Mensajes de error en español para valor fuera de rango
    - Modo continuo sin reactivación manual
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [x] 14.3 Implementar `GradeImageProcessor.jsx` — registro por imagen/OCR
    - Captura foto o selección de archivo (PNG/JPG ≤10MB, PDF ≤5 páginas ≤10MB)
    - Indicador de progreso durante procesamiento OCR
    - Tabla editable con resultados: valores fuera de rango en color Alerta
    - Asignación manual de estudiante no coincidente con dropdown
    - Celdas ilegibles marcadas vacías para completar manualmente
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 15. Implementar pantallas de visualización y reportes
  - [x] 15.1 Implementar `DomainVisualizationScreen.jsx` con gráfico de barras (Recharts)
    - Gráfico de barras por tema: dominio de cada estudiante
    - Codificación de colores: Éxito (Destacado), Alerta (En desarrollo), Peligro (Requiere apoyo)
    - Clic en estudiante muestra lista de evaluaciones con calificación y fecha
    - Estado "Sin evaluaciones" para estudiantes sin calificaciones en tema
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x] 15.2 Implementar `StudentProgressScreen.jsx` con gráfico de línea (Recharts)
    - Eje X: evaluaciones en orden cronológico, Eje Y: calificación 0-10
    - Filtro por tema específico o todos los temas (diferenciados por color)
    - Resaltar segmento descendente (3 evaluaciones consecutivas) en color Peligro
    - Mostrar promedio general, promedio por tema, diferencia vs grupo
    - Estado "datos insuficientes" si < 2 calificaciones en filtro activo
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 15.3 Implementar `DashboardScreen.jsx` con resumen del grupo
    - Promedio general del grupo, distribución por nivel de dominio (pie chart)
    - Temas con menor promedio como áreas de oportunidad (max 3, color Peligro)
    - Clic en área de oportunidad muestra lista de estudiantes con promedio ≤6
    - Carga de datos < 2 segundos
    - Estado vacío con acción para iniciar registro
    - Botón exportar PDF del dashboard completo
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [x] 16. Implementar pantalla de retroalimentación
  - [x] 16.1 Implementar `FeedbackScreen.jsx` con componentes de retroalimentación
    - FeedbackGenerator: botón generar para estudiante con al menos 1 calificación
    - FeedbackEditor: edición libre (max 1000 chars) antes de compartir
    - Opciones de compartir: portapapeles, WhatsApp, PDF
    - FeedbackHistory: últimas 20 entradas con fecha y método de compartición
    - Estado "sin datos" si estudiante no tiene calificaciones
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [x] 17. Implementar pantalla de asistencia
  - [x] 17.1 Implementar `AttendanceScreen.jsx` con componentes de asistencia
    - AttendanceForm: lista de estudiantes con botones Presente/Ausente/Retardo por cada uno
    - AttendanceVoice: registro por voz con formato "[nombre] [estado]" y "TODOS [estado]"
    - Indicador de escucha activa, sugerencias fonéticas (max 3), validación de estado
    - Detección de registro existente para fecha con opción de modificar
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.10_

  - [x] 17.2 Implementar `AttendanceHistory.jsx` — historial de asistencia
    - Tabla: estudiantes en filas, fechas en columnas
    - Codificación visual: Éxito (Presente), Peligro (Ausente), Alerta (Retardo)
    - Porcentaje de asistencia por estudiante
    - Filtro por rango de fechas
    - _Requirements: 12.8, 12.9_

- [x] 18. Implementar pantalla de calendario
  - [x] 18.1 Implementar `CalendarScreen.jsx` con componentes de calendario
    - CalendarMonthView: vista mensual con navegación entre meses
    - CalendarWeekList: vista semanal (alternativa mobile < 768px)
    - CalendarDayDetail: detalle de eventos por fecha (nombre, tipo, tema, hora)
    - CalendarEventForm: crear/editar evento (nombre, tipo, fecha, hora, descripción, tema)
    - Codificación de colores por tipo: Primario (evaluación), Alerta (entrega), Acento (otros)
    - Confirmación al eliminar evento
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.8_

- [x] 19. Checkpoint - Verificar todas las pantallas e interacciones
  - Ensure all tests pass, ask the user if questions arise.

- [x] 20. Implementar accesibilidad y contraste de colores
  - [x] 20.1 Verificar y ajustar contraste WCAG AA en toda la aplicación
    - Validar ratio 4.5:1 para texto normal y 3:1 para componentes interactivos y texto grande
    - Verificar paleta definida contra fondos usados
    - Asegurar todos los mensajes en español
    - _Requirements: 11.5, 11.6_

  - [ ]* 20.2 Write property test for color contrast (Property 31)
    - **Property 31: Color contrast meets WCAG AA**
    - **Validates: Requirements 11.6**

- [x] 21. Integración final y wiring
  - [x] 21.1 Conectar todos los screens con servicios, hooks y contextos
    - Verificar flujo completo: grupo → tema → evaluación → calificación
    - Verificar flujo: grupo → asistencia → historial
    - Verificar flujo: grupo → calendario → eventos
    - Verificar auto-creación de evento al crear evaluación con fecha
    - _Requirements: 1.1, 13.7_

  - [x] 21.2 Implementar `HomeScreen.jsx` como punto de entrada
    - Selector de grupo activo
    - Navegación rápida a las funcionalidades principales
    - Indicador offline persistente
    - _Requirements: 4.6, 9.1_

  - [ ]* 21.3 Write integration tests
    - Test offline: todas las pantallas cargan sin conexión
    - Test accesibilidad: axe-core audit
    - Test rendimiento: dashboard carga en < 2 segundos con datos representativos
    - _Requirements: 4.1, 7.2, 11.6_

- [x] 22. Final checkpoint - Verificación completa
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties (39 properties from design)
- Unit tests validate specific examples and edge cases
- La aplicación usa JavaScript (JSX) con React como se define en el design document
- fast-check es la librería PBT seleccionada; Vitest + React Testing Library para unit tests
- Todos los textos de interfaz y mensajes de error deben estar en español

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4", "2.1"] },
    { "id": 3, "tasks": ["2.2", "2.4"] },
    { "id": 4, "tasks": ["2.3", "2.5", "2.6"] },
    { "id": 5, "tasks": ["2.7", "4.1"] },
    { "id": 6, "tasks": ["4.2", "4.3", "5.1"] },
    { "id": 7, "tasks": ["4.4", "5.2", "5.3", "6.1"] },
    { "id": 8, "tasks": ["6.2", "6.3", "7.1", "8.1", "9.1"] },
    { "id": 9, "tasks": ["7.2", "7.3", "8.2", "9.2", "11.1"] },
    { "id": 10, "tasks": ["11.2", "11.3", "11.4", "11.5", "12.1", "12.2"] },
    { "id": 11, "tasks": ["13.1", "13.2", "13.3"] },
    { "id": 12, "tasks": ["14.1", "14.2", "14.3"] },
    { "id": 13, "tasks": ["15.1", "15.2", "15.3", "16.1"] },
    { "id": 14, "tasks": ["17.1", "17.2", "18.1"] },
    { "id": 15, "tasks": ["20.1", "20.2"] },
    { "id": 16, "tasks": ["21.1", "21.2"] },
    { "id": 17, "tasks": ["21.3"] }
  ]
}
```
