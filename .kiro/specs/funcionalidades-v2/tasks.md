# Implementation Plan: Funcionalidades V2

## Overview

Implementación incremental de las 6 funcionalidades V2 para Trackeo de Calificaciones: autenticación, mapa de calor de dominio, reportes visuales con PDF, configuración de ponderaciones, mejoras al registro de calificaciones (tarjetas, evidencia, vista móvil), y mejoras al panel de inicio. Se usa JavaScript (JSX), Dexie.js, CSS Modules, Recharts, jsPDF y fast-check para property-based tests.

## Tasks

- [x] 1. Migración de base de datos y servicios de validación
  - [x] 1.1 Actualizar esquema Dexie a v8 con nuevas tablas
    - Abrir `src/data/db.js` y agregar `db.version(8).stores({...})` con las tablas: `sesionUsuario`, `areasEvaluacion`, `ponderaciones`, `configuracion`, `evidencias`, `observacionesMapaCalor`, `observacionesReporte`
    - Definir índices compuestos: `[materiaId+bimestre]` en ponderaciones, `[estudianteId+bimestre]` en observacionesMapaCalor, `[grupoId+estudianteId+bimestre]` en observacionesReporte
    - _Requirements: 1.1, 4.7, 4.8, 8.2, 9.1, 10.1, 12.2_

  - [x] 1.2 Crear servicio de validación (`src/services/validationService.js`)
    - Implementar funciones: `validatePassword(str)`, `validateName(str)`, `validateEmail(str)`, `validateAreaName(str)`, `validateImageFile(file)`, `validateUmbrales({verde, amarillo})`, `validatePonderaciones(pesos[])`
    - Cada función retorna `{ valid: boolean, error?: string }` con mensajes en español
    - _Requirements: 1.4, 1.5, 1.7, 8.2, 8.4, 10.2, 10.3, 10.4, 12.1, 12.5_

  - [ ]* 1.3 Write property tests for validation service
    - **Property 1: Password length validation**
    - **Property 2: Name validation**
    - **Property 3: Email format validation**
    - **Property 8: Area de evaluación name validation**
    - **Property 12: Umbral validation**
    - **Property 16: Image file validation**
    - **Validates: Requirements 1.4, 1.5, 1.7, 8.2, 8.4, 10.2, 10.3, 10.4, 12.1, 12.5**
    - Crear archivo `src/services/__tests__/validationService.pbt.test.js`

- [x] 2. Checkpoint - Validar migración de DB y servicio de validación
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Sistema de Autenticación
  - [x] 3.1 Crear `src/services/authService.js`
    - Implementar funciones: `register({nombre, email, password})`, `login({email, password})`, `logout()`, `getActiveSession()`
    - Usar tabla `sesionUsuario` de Dexie para persistir sesión local
    - Implementar lógica de verificación contra credenciales almacenadas (modo offline)
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 3.2 Crear hook `src/hooks/useAuth.js`
    - Retorna: `{ user, isAuthenticated, loading, login, register, logout, error }`
    - Usar `getActiveSession()` al montar para restaurar sesión
    - Manejar estados de error con mensajes genéricos en español
    - _Requirements: 2.2, 2.3, 2.5_

  - [x] 3.3 Crear componentes de autenticación
    - `src/components/auth/LoginForm.jsx` + `LoginForm.module.css`
    - `src/components/auth/RegisterForm.jsx` + `RegisterForm.module.css`
    - `src/components/auth/ProtectedRoute.jsx` (wrapper que redirige a /login si no hay sesión)
    - `src/components/auth/index.js`
    - Validación inline con mensajes en español, bordes rojos en campos inválidos
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1, 2.3, 2.4_

  - [x] 3.4 Crear pantallas de login y registro
    - `src/screens/LoginScreen.jsx` — usa `LoginForm`, redirige a `/` si ya hay sesión
    - `src/screens/RegisterScreen.jsx` — usa `RegisterForm`, navega a login tras registro exitoso
    - _Requirements: 1.1, 2.1, 2.2_

  - [x] 3.5 Integrar rutas de autenticación en AppRouter
    - Agregar rutas `/login` y `/registro` con lazy loading
    - Envolver rutas protegidas con `ProtectedRoute`
    - Agregar opción de cerrar sesión en Navigation
    - _Requirements: 2.1, 2.5, 2.6_

  - [ ]* 3.6 Write unit tests for auth service and components
    - Test login con credenciales válidas/inválidas
    - Test registro con datos válidos/duplicados
    - Test sesión persistida tras reload
    - Test redirección de ProtectedRoute
    - _Requirements: 1.2, 1.3, 2.2, 2.3, 2.4, 2.5, 2.6_

- [x] 4. Checkpoint - Validar flujo de autenticación completo
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Configuración de Ponderaciones y Umbrales
  - [x] 5.1 Crear `src/services/ponderacionService.js`
    - Implementar: `getAreasEvaluacion()`, `createAreaEvaluacion(nombre)`, `deleteAreaEvaluacion(areaId)`, `getPonderaciones(materiaId, bimestre)`, `savePonderaciones(materiaId, bimestre, pesos[])`, `getUmbrales()`, `saveUmbrales({verde, amarillo})`
    - Validar suma = 100% antes de guardar ponderaciones
    - Validar amarillo < verde antes de guardar umbrales
    - Verificar que áreas con calificaciones asociadas no se puedan eliminar
    - Comparación case-insensitive para detectar duplicados de nombre
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 9.1, 9.2, 9.3, 9.4, 9.5, 10.1, 10.2, 10.3, 10.4, 10.5_

  - [ ]* 5.2 Write property tests for ponderación service
    - **Property 9: Duplicate area detection (case-insensitive)**
    - **Property 10: Area with associated grades cannot be deleted**
    - **Property 11: Ponderaciones sum validation**
    - **Validates: Requirements 8.3, 8.6, 9.2, 9.3**
    - Crear archivo `src/services/__tests__/ponderacionService.pbt.test.js`

  - [x] 5.3 Crear hook `src/hooks/usePonderaciones.js`
    - Retorna: `{ areas, pesos, umbrales, loading, createArea, deleteArea, savePesos, saveUmbrales, error }`
    - Manejar defaults de umbrales (verde=8, amarillo=6) si no están configurados
    - _Requirements: 9.1, 10.1_

  - [x] 5.4 Crear componentes de configuración
    - `src/components/configuracion/AreaEvaluacionList.jsx` + CSS Module — lista de áreas con botón agregar/eliminar
    - `src/components/configuracion/PonderacionEditor.jsx` + CSS Module — selector materia/bimestre + inputs de peso por área
    - `src/components/configuracion/UmbralSemaforoForm.jsx` + CSS Module — inputs verde/amarillo con preview de colores
    - `src/components/configuracion/index.js`
    - _Requirements: 8.1, 8.2, 8.5, 9.1, 9.2, 9.3, 10.1, 10.2, 10.3_

  - [x] 5.5 Crear pantalla `src/screens/ConfigPonderacionesScreen.jsx`
    - Integrar los 3 componentes de configuración en layout de tabs o secciones
    - Agregar ruta `/configuracion/ponderaciones` en AppRouter
    - _Requirements: 8.1, 9.1, 10.1_

  - [ ]* 5.6 Write unit tests for configuración components
    - Test crear área válida, duplicada, nombre vacío
    - Test guardar ponderaciones con suma 100% y suma ≠ 100%
    - Test guardar umbrales válidos e inválidos
    - Test confirmar antes de eliminar área
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 8.6, 9.2, 9.3, 10.2, 10.3, 10.4_

- [x] 6. Checkpoint - Validar configuración de ponderaciones y umbrales
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Mapa de Calor de Dominio
  - [x] 7.1 Crear `src/services/heatmapService.js`
    - Implementar: `getHeatmapData(grupoId, bimestre, materiaId)`, `getObservaciones(estudianteId, bimestre)`, `saveObservaciones(estudianteId, bimestre, data)`
    - `getHeatmapData` retorna `{ alumnos, conceptos, matriz }` con colores semáforo usando umbrales de configuracion table
    - Ordenar alumnos alfabéticamente por apellido
    - Implementar `clasificarSemaforo(promedio, umbrales)` para asignar colores
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_

  - [ ]* 7.2 Write property tests for heatmap service
    - **Property 4: Semáforo classification with configurable thresholds**
    - **Property 5: Students sorted alphabetically by apellido**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 10.2**
    - Crear archivo `src/services/__tests__/heatmapService.pbt.test.js`

  - [x] 7.3 Crear hook `src/hooks/useHeatmap.js`
    - Retorna: `{ data, loading, error, bimestre, setBimestre, materia, setMateria, selectedAlumno, setSelectedAlumno, observaciones, saveObservaciones }`
    - Implementar debounce de 2 segundos para auto-guardado de observaciones
    - Preseleccionar bimestre activo con `getBimestreActivo()`
    - _Requirements: 3.1, 4.7, 4.8_

  - [x] 7.4 Crear componentes del mapa de calor
    - `src/components/heatmap/HeatmapTable.jsx` + CSS Module — tabla matricial con scroll horizontal
    - `src/components/heatmap/HeatmapCell.jsx` + CSS Module — celda individual con color semáforo
    - `src/components/heatmap/HeatmapSidePanel.jsx` + CSS Module — panel lateral con observaciones y plan de acción (máx 500 chars)
    - `src/components/heatmap/BimestreSelector.jsx` + CSS Module — selector de bimestre 1-5
    - `src/components/heatmap/index.js`
    - _Requirements: 3.1, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [x] 7.5 Crear pantalla `src/screens/HeatmapScreen.jsx`
    - Integrar BimestreSelector + selector de materia + HeatmapTable + HeatmapSidePanel
    - Mostrar estado vacío si no hay datos o materia no seleccionada
    - Agregar ruta `/mapa-calor` en AppRouter con enlace en Navigation
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [ ]* 7.6 Write unit tests for heatmap components
    - Test render de tabla con datos conocidos
    - Test colores de celda según umbrales
    - Test debounce de auto-guardado
    - Test panel lateral abre/cierra al seleccionar alumno
    - Test estado vacío sin datos
    - _Requirements: 3.3, 3.4, 3.5, 4.6, 4.7, 4.8_

- [x] 8. Checkpoint - Validar mapa de calor completo
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Reportes Visuales con Exportación PDF
  - [x] 9.1 Crear `src/services/reportesService.js`
    - Implementar: `getReporteData({ grupoId, bimestre, estudianteId })`, `exportToPDF(reportContainer, metadata)`
    - `getReporteData` calcula promedio, materias evaluadas, distribución de asistencia, calificaciones por materia y por área
    - `exportToPDF` usa `jsPDF` + `html2canvas` con timeout de 30 segundos (AbortController)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5_

  - [ ]* 9.2 Write property tests for reportes service
    - **Property 6: Average calculation correctness**
    - **Property 7: Attendance distribution percentages sum to 100%**
    - **Property 13: Activities sorted by fecha descending**
    - **Validates: Requirements 5.2, 5.3, 6.1, 11.1, 14.1**
    - Crear archivo `src/services/__tests__/reportesService.pbt.test.js` y `src/services/__tests__/gradeService.pbt.test.js`

  - [x] 9.3 Crear hook `src/hooks/useReportes.js`
    - Retorna: `{ reporteData, loading, grupo, setGrupo, bimestre, setBimestre, alumno, setAlumno, observaciones, setObservaciones, exportPDF, exporting }`
    - Auto-guardar observaciones al perder foco del campo
    - _Requirements: 5.1, 6.5, 6.6_

  - [x] 9.4 Crear componentes de reportes
    - `src/components/reportes/ReporteCard.jsx` + CSS Module — tarjeta con nombre, bimestre, promedio, materias
    - `src/components/reportes/AsistenciaPieChart.jsx` — pie chart con Recharts (presente, ausente, retardo, justificado)
    - `src/components/reportes/CalificacionesRadarChart.jsx` — radar chart con promedio por materia (0-10)
    - `src/components/reportes/AreasBarChart.jsx` — bar chart de promedios por área de evaluación con filtro de materia
    - `src/components/reportes/ObservacionesPanel.jsx` + CSS Module — textarea máx 500 chars con auto-save on blur
    - `src/components/reportes/ExportPDFButton.jsx` — botón que invoca exportToPDF con spinner
    - `src/components/reportes/index.js`
    - _Requirements: 5.2, 5.3, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 7.1, 7.5_

  - [x] 9.5 Crear pantalla `src/screens/ReportesScreen.jsx`
    - Selectores de grupo, bimestre, alumno (con opción "Todos")
    - Integrar ReporteCard + gráficas + ObservacionesPanel + ExportPDFButton
    - Ocultar gráficas sin datos suficientes con mensaje descriptivo
    - Agregar ruta `/reportes` en AppRouter
    - _Requirements: 5.1, 5.4, 6.7, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 9.6 Write unit tests for reportes
    - Test generación de datos con/sin calificaciones
    - Test pie chart con distribución conocida
    - Test botón PDF deshabilitado sin reporte
    - Test timeout de PDF a 30 segundos
    - _Requirements: 5.4, 6.7, 7.4, 7.5_

- [x] 10. Checkpoint - Validar reportes y exportación PDF
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Mejoras al Registro de Calificaciones
  - [x] 11.1 Crear `src/services/evidenciaService.js`
    - Implementar: `compressImage(file)`, `validateImageFile(file)`, `saveEvidencia(calificacionId, imageBlob)`, `getEvidencia(calificacionId)`
    - Compresión iterativa con canvas: reducir quality de 0.8 en decrementos de 0.1, luego escalar dimensiones si sigue > 2MB
    - Aceptar solo JPEG, PNG, HEIC; máx 10MB original
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

  - [ ]* 11.2 Write property tests for evidencia service
    - **Property 16: Image file validation** (si no cubierto en 1.3)
    - **Property 17: Evidence storage round trip**
    - **Property 18: Image compression target**
    - **Validates: Requirements 12.1, 12.2, 12.4, 12.5**
    - Crear archivo `src/services/__tests__/evidenciaService.pbt.test.js`

  - [x] 11.3 Crear hook `src/hooks/useEvidencia.js`
    - Retorna: `{ uploadImage, getImage, compressing, error }`
    - Manejar estados de compresión y errores de archivo inválido
    - _Requirements: 12.1, 12.2, 12.4_

  - [x] 11.4 Crear componentes de tarjetas de actividad y evidencia
    - `src/components/grades/ActivityCard.jsx` + CSS Module — tarjeta con título (truncado 60 chars), fecha, grupo, materia, bimestre, tipo, progreso N/M, barra de progreso, semáforo verde/amarillo/rojo
    - `src/components/grades/EvidenciaUpload.jsx` + CSS Module — input file con preview miniatura 80x80, botón ampliar
    - Actualizar `src/components/grades/index.js`
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 12.1, 12.2, 12.3_

  - [ ]* 11.5 Write property tests for grade progress and semáforo count
    - **Property 14: Grade progress indicator correctness**
    - **Property 15: Semáforo count invariant**
    - **Validates: Requirements 11.2, 11.3, 14.4**
    - Crear archivo `src/services/__tests__/gradeService.pbt.test.js`

  - [x] 11.6 Crear componentes de vista móvil por alumno
    - `src/components/grades/MobileGradeCard.jsx` + CSS Module — tarjeta con nombre, número lista, calificación 0-10, color semáforo, retroalimentación (500 chars), evidencia
    - `src/components/grades/MobileGradeNav.jsx` + CSS Module — botones prev/next + indicador "X de N" + gestos swipe con touchstart/touchmove/touchend
    - _Requirements: 13.1, 13.2, 13.3, 13.4_

  - [x] 11.7 Crear hook `src/hooks/useMobileGrade.js`
    - Retorna: `{ currentIndex, totalStudents, student, grade, feedback, evidencia, next, prev, save, saving, error }`
    - Auto-guardar al navegar prev/next; mantener en tarjeta actual si falla
    - Deshabilitar prev en index 0, next en index N-1
    - _Requirements: 13.1, 13.3, 13.4, 13.5_

  - [ ]* 11.8 Write property test for mobile navigation bounds
    - **Property 19: Mobile navigation bounds**
    - **Validates: Requirements 13.1, 13.3, 13.4**
    - Crear archivo `src/services/__tests__/mobileGradeService.pbt.test.js`

  - [x] 11.9 Integrar mejoras en GradeRegistrationScreen
    - Reemplazar lista plana por ActivityCard layout
    - Agregar EvidenciaUpload al formulario de calificación
    - Agregar media query (< 768px) para cambiar a vista MobileGradeCard + MobileGradeNav
    - Edición de actividad con formulario (título obligatorio, máx 100 chars)
    - _Requirements: 11.1, 11.4, 11.5, 11.6, 12.1, 13.1_

  - [ ]* 11.10 Write unit tests for mobile grade and activity cards
    - Test navegación prev/next con límites
    - Test auto-guardado al cambiar de alumno
    - Test ActivityCard muestra datos correctos
    - Test EvidenciaUpload rechaza archivos inválidos
    - _Requirements: 11.1, 11.5, 12.5, 13.3, 13.4, 13.5_

- [x] 12. Checkpoint - Validar registro de calificaciones mejorado
  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Mejoras al Panel de Inicio
  - [x] 13.1 Crear funciones auxiliares en `src/services/homeService.js`
    - Implementar: `getBimestreActivo()`, `getProgresoCiclo()`, `getPendientesPorCalificar(grupoId)`, `getProximosEventos(grupoId)`
    - `getPendientesPorCalificar` retorna máx 8 evaluaciones ordenadas por fecha asc
    - `getProximosEventos` retorna máx 5 eventos en próximos 7 días ordenados por fecha asc
    - _Requirements: 14.1, 14.3, 15.1, 15.2, 15.3_

  - [ ]* 13.2 Write property tests for home service
    - **Property 20: Cycle progress calculation**
    - **Property 21: Pending evaluations capped at 8**
    - **Property 22: Upcoming events filtered, sorted, and capped at 5**
    - **Validates: Requirements 14.3, 15.1, 15.2, 15.3**
    - Crear archivo `src/services/__tests__/homeService.pbt.test.js`

  - [x] 13.3 Enriquecer componente `src/components/home/GroupCard.jsx`
    - Agregar: materia actual, bimestre activo, promedio general (1 decimal, 0-10), total alumnos activos
    - Agregar barra de progreso del ciclo escolar
    - Agregar indicador semáforo (verde/amarillo/rojo con conteo de alumnos)
    - Mostrar "Sin datos" si no hay calificaciones
    - Ocultar semáforo si no hay alumnos con calificaciones
    - Actualizar `GroupCard.module.css` con estilos responsive
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

  - [x] 13.4 Crear componente de panel lateral de pendientes
    - `src/components/home/PendientesPanel.jsx` + CSS Module — sección de pendientes (máx 8), mini-calendario semanal, próximos eventos (máx 5)
    - Cada pendiente muestra: nombre evaluación, tema, conteo alumnos pendientes/total
    - Click en pendiente navega a Registro_Calificaciones con evaluación preseleccionada
    - Mini-calendario: 7 días de la semana con indicador en días con eventos, día actual resaltado
    - Próximos eventos: fecha, nombre, tipo; solo próximos 7 días
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_

  - [x] 13.5 Integrar mejoras en HomeScreen
    - Actualizar `src/screens/HomeScreen.jsx` para usar GroupCard enriquecido
    - Agregar PendientesPanel como panel lateral derecho (desktop) o sección inferior (móvil)
    - Manejar estados vacíos (sin grupo activo, sin pendientes)
    - _Requirements: 14.1, 15.1, 15.5, 15.6_

  - [ ]* 13.6 Write unit tests for panel de inicio
    - Test GroupCard con/sin calificaciones
    - Test PendientesPanel con pendientes, sin pendientes, sin grupo
    - Test clic en pendiente navega correctamente
    - Test mini-calendario resalta día actual
    - _Requirements: 14.2, 14.5, 15.4, 15.5, 15.6_

- [x] 14. Integración final y navegación
  - [x] 14.1 Actualizar Navigation con nuevos enlaces
    - Agregar entradas de navegación para: Mapa de Calor, Reportes, Configuración
    - Usar iconos de Phosphor: `ChartBar` para reportes, `Squares Four` para mapa de calor, `Gear` para configuración
    - Agregar opción de cerrar sesión con icono `SignOut`
    - _Requirements: 2.6, 3.1, 5.1, 8.1_

  - [x] 14.2 Verificar lazy loading y ProtectedRoute en todas las rutas
    - Asegurar que todas las nuevas pantallas usan `React.lazy()` + `Suspense`
    - Verificar que todas las rutas excepto `/login` y `/registro` están protegidas
    - _Requirements: 2.1, 2.5_

  - [ ]* 14.3 Write integration tests
    - Test flujo registro → login → sesión persistida
    - Test configuración de ponderaciones → cálculo en mapa de calor
    - Test almacenamiento y recuperación de evidencia fotográfica
    - _Requirements: 1.2, 2.2, 9.2, 12.2_

- [x] 15. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document (22 properties total)
- Unit tests validate specific examples and edge cases
- El proyecto usa JavaScript (JSX) sin TypeScript, CSS Modules, Dexie.js v4, Recharts, jsPDF y fast-check
- Los mensajes de error y textos de UI deben estar en español
- Los nombres de tablas y campos en Dexie están en español

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3", "3.1", "5.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "5.2", "5.3"] },
    { "id": 3, "tasks": ["3.4", "3.5", "3.6", "5.4", "5.6"] },
    { "id": 4, "tasks": ["5.5", "7.1", "11.1"] },
    { "id": 5, "tasks": ["7.2", "7.3", "11.2", "11.3", "9.1"] },
    { "id": 6, "tasks": ["7.4", "7.5", "9.2", "9.3", "11.4", "11.6"] },
    { "id": 7, "tasks": ["7.6", "9.4", "9.5", "11.5", "11.7"] },
    { "id": 8, "tasks": ["9.6", "11.8", "11.9", "13.1"] },
    { "id": 9, "tasks": ["11.10", "13.2", "13.3", "13.4"] },
    { "id": 10, "tasks": ["13.5", "13.6"] },
    { "id": 11, "tasks": ["14.1", "14.2"] },
    { "id": 12, "tasks": ["14.3"] }
  ]
}
```
