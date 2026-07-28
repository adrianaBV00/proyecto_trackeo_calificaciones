# Implementation Plan: Mejoras UX Periodos

## Overview

Implementación de 5 mejoras interrelacionadas: configuración de periodos por ciclo escolar, selector global de periodo activo en TopBar, integración rúbricas↔calificaciones desde la tabla, selección de tipo de evaluación, y auto-guardado al aplicar rúbricas. Se trabaja sobre la infraestructura existente (Dexie.js 4, React Context, CSS Modules) sin dependencias nuevas.

## Tasks

- [x] 1. Migración de base de datos y servicio de periodos
  - [x] 1.1 Crear migración DB version 4 en `src/data/db.js`
    - Agregar índice compuesto `[grupoId+periodoId]` a tabla `cicloEscolar`
    - Agregar upgrade para asignar `tipoEvaluacion='numerica'` y `rubricaId=null` a evaluaciones existentes
    - _Requirements: 1.2, 4.4_

  - [x] 1.2 Crear servicio `src/services/periodoService.js`
    - Implementar `obtenerPeriodosGrupo(grupoId)` para leer periodos de IndexedDB
    - Implementar `guardarPeriodosGrupo(grupoId, periodos)` con validaciones
    - Implementar `validarPeriodos(periodos)` — validar fechaFin > fechaInicio y sin solapamientos
    - Implementar `detectarPeriodoPorFecha(grupoId, fecha)` para resolver periodo de una fecha dada
    - Exportar funciones con JSDoc documentado
    - _Requirements: 1.2, 1.3, 1.4, 1.5_

  - [ ]* 1.3 Write property test for period validation (Property 2: Invalid date range detection)
    - **Property 2: Invalid date range detection**
    - **Validates: Requirements 1.3**
    - Crear `src/services/periodoService.test.js` con fast-check
    - Generar periodos con fechaFin <= fechaInicio y verificar que `validarPeriodos` retorna `{ valido: false }`

  - [ ]* 1.4 Write property test for overlap detection (Property 3: Overlap detection between trimesters)
    - **Property 3: Overlap detection between trimesters**
    - **Validates: Requirements 1.4**
    - Generar combinaciones de 3 rangos con solapamiento y verificar detección
    - Generar combinaciones sin solapamiento y verificar `{ valido: true }`

  - [ ]* 1.5 Write property test for round-trip consistency (Property 1: Period configuration round-trip)
    - **Property 1: Period configuration round-trip**
    - **Validates: Requirements 1.2**
    - Guardar configuración válida y leer de vuelta, verificar igualdad de valores

- [x] 2. Agregar estado de periodo activo a AppContext
  - [x] 2.1 Modificar `src/context/AppContext.jsx` para agregar `activePeriodoId`
    - Agregar state `activePeriodoId` con valor inicial `''` (equivale a "Todos")
    - Persistir en localStorage con clave `trackeo_activePeriodoId`
    - Restaurar valor de localStorage al montar el contexto
    - Exponer `activePeriodoId` y `setActivePeriodoId` en el value del provider
    - _Requirements: 2.1, 2.6_

  - [ ]* 2.2 Write unit tests for AppContext periodo state
    - Verificar que `activePeriodoId` se inicializa correctamente
    - Verificar persistencia en localStorage al cambiar valor
    - Verificar que se mantiene al cambiar de grupo
    - _Requirements: 2.6_

- [x] 3. Checkpoint - Verificar base de datos y contexto
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Componente PeriodoSelector en TopBar
  - [x] 4.1 Crear componente `src/components/common/PeriodoSelector.jsx` y `PeriodoSelector.module.css`
    - Renderizar chips/pills para "Todos", "Trimestre 1", "Trimestre 2", "Trimestre 3"
    - Resaltar periodo activo con `var(--color-acento)`
    - Usar áreas táctiles mínimas de 44×44px
    - Recibir props `activePeriodoId` y `onChange`
    - Agregar PropTypes
    - _Requirements: 2.1, 2.2, 2.7, 2.8_

  - [x] 4.2 Integrar PeriodoSelector en `src/components/common/TopBar.jsx`
    - Importar PeriodoSelector y conectar con AppContext (`activePeriodoId`, `setActivePeriodoId`)
    - Posicionar junto al selector de grupo existente
    - Actualizar `src/components/common/index.js` para exportar PeriodoSelector
    - _Requirements: 2.1_

  - [ ]* 4.3 Write unit tests for PeriodoSelector
    - Verificar render de las 4 opciones
    - Verificar indicador visual del periodo activo
    - Verificar que `onChange` se llama con el valor correcto al hacer clic
    - _Requirements: 2.2, 2.8_

- [x] 5. Pantalla de Configuración de Periodos
  - [x] 5.1 Crear `src/screens/PeriodoConfigScreen.jsx` y `PeriodoConfigScreen.module.css`
    - Mostrar formulario con 3 secciones (Trimestre 1, 2, 3) con campos fechaInicio y fechaFin
    - Leer grupo activo de AppContext y cargar datos existentes de `periodoService`
    - Validar fechas con `validarPeriodos` antes de guardar
    - Mostrar errores inline junto a campos inválidos (Req 1.3, 1.4)
    - Pre-cargar fechas existentes al montar (Req 1.6)
    - Botón de guardar con estado de loading
    - Áreas táctiles mínimas de 44×44px en todos los controles
    - Usar CSS Modules con variables globales del proyecto
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

  - [x] 5.2 Registrar ruta `/configuracion/periodos` en AppRouter
    - Agregar lazy import de PeriodoConfigScreen en `src/navigation/AppRouter.jsx`
    - Agregar enlace de acceso desde SettingsScreen o menú de navegación
    - _Requirements: 1.1_

  - [ ]* 5.3 Write unit tests for PeriodoConfigScreen
    - Verificar render de los 3 trimestres con campos de fecha
    - Verificar mensajes de error en validación de fechas
    - Verificar pre-carga de datos existentes
    - _Requirements: 1.1, 1.3, 1.4, 1.6_

- [x] 6. Filtrado de evaluaciones por periodo activo
  - [x] 6.1 Modificar `src/services/gradeService.js` para filtrar evaluaciones por periodoId
    - Actualizar funciones de consulta para aceptar parámetro `periodoId` opcional
    - Cuando `periodoId` es vacío o "Todos", retornar todas las evaluaciones sin filtrar
    - Cuando `periodoId` tiene valor, filtrar evaluaciones que coincidan
    - _Requirements: 2.3, 2.5_

  - [x] 6.2 Modificar `src/components/grades/GradeSpreadsheet.jsx` para usar `activePeriodoId`
    - Consumir `activePeriodoId` de AppContext
    - Pasar `activePeriodoId` al servicio de grades para filtrar evaluaciones mostradas
    - Re-renderizar cuando cambie el periodo activo
    - _Requirements: 2.3, 2.5_

  - [x] 6.3 Modificar DashboardScreen para filtrar datos por periodo activo
    - Consumir `activePeriodoId` de AppContext en `src/screens/DashboardScreen.jsx`
    - Filtrar cálculos de niveles de dominio según periodo seleccionado
    - _Requirements: 2.4_

  - [ ]* 6.4 Write property test for period filtering (Property 4: Period filter returns only matching evaluations)
    - **Property 4: Period filter returns only matching evaluations**
    - **Validates: Requirements 2.3, 2.5**
    - Generar listas de evaluaciones con periodoId variado y verificar que el filtro retorna solo las correspondientes
    - Verificar que filtro vacío retorna todas

- [x] 7. Checkpoint - Verificar periodos y filtrado
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Selección de tipo de evaluación en formulario
  - [x] 8.1 Modificar formulario de evaluación en `src/screens/TopicManagementScreen.jsx`
    - Agregar campo "Tipo de evaluación" con opciones "Numérica directa" y "Con rúbrica"
    - Cuando se selecciona "Con rúbrica", mostrar selector de rúbricas filtradas por grado y asignatura del grupo
    - Almacenar `tipoEvaluacion` y `rubricaId` en el registro de evaluación
    - Áreas táctiles mínimas de 44×44px en botones de selección
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.8_

  - [x] 8.2 Modificar `src/services/evaluationService.js` para manejar nuevos campos
    - Actualizar función de creación para incluir `tipoEvaluacion` y `rubricaId`
    - Actualizar función de edición para permitir cambio de tipo
    - Implementar lógica de confirmación cuando se cambia de "rubrica" a "numerica" con calificaciones existentes
    - _Requirements: 4.4, 4.5, 4.6, 4.7_

  - [ ]* 8.3 Write unit tests for tipo de evaluación
    - Verificar que el selector muestra las dos opciones
    - Verificar que al elegir "Con rúbrica" aparece el selector de rúbricas
    - Verificar diálogo de confirmación al cambiar tipo con calificaciones existentes
    - _Requirements: 4.1, 4.3, 4.7_

- [x] 9. Integración rúbricas desde tabla de calificaciones
  - [x] 9.1 Agregar menú contextual al encabezado de evaluación en `src/components/grades/GradeSpreadsheet.jsx`
    - Detectar clic en encabezado de columna de evaluación (`<th>`)
    - Mostrar menú contextual posicionado absolutamente con opción "Aplicar rúbrica"
    - Áreas táctiles mínimas de 44×44px en opciones del menú
    - Cerrar menú al hacer clic fuera
    - _Requirements: 3.1, 3.6_

  - [x] 9.2 Implementar panel de RubricaApplicator integrado en GradeSpreadsheet
    - Al seleccionar "Aplicar rúbrica", abrir panel inline o modal con RubricaApplicator
    - Si la evaluación tiene `tipoEvaluacion === 'rubrica'` y `rubricaId`, cargar rúbrica automáticamente
    - Si la evaluación no tiene rúbrica vinculada, mostrar selector del catálogo filtrado por grado/asignatura
    - Pasar `evaluacionId` como prop al RubricaApplicator
    - _Requirements: 3.2, 3.3, 3.4_

  - [ ]* 9.3 Write unit tests for menú contextual y panel de rúbricas
    - Verificar que clic en header muestra menú con "Aplicar rúbrica"
    - Verificar carga automática de rúbrica vinculada
    - Verificar selector de catálogo cuando no hay rúbrica vinculada
    - _Requirements: 3.1, 3.3, 3.4_

- [x] 10. Auto-guardado de calificación al aplicar rúbrica
  - [x] 10.1 Implementar función `calcularCalificacionRubrica` en `src/services/rubricaService.js`
    - Calcular promedio aritmético de niveles seleccionados (IV=10, III=8, II=6, I=5)
    - Redondear a un decimal: `Math.round((sum / count) * 10) / 10`
    - _Requirements: 5.6_

  - [x] 10.2 Implementar función `aplicarRubrica` con auto-guardado en `src/services/rubricaService.js`
    - Calcular calificación con `calcularCalificacionRubrica`
    - Guardar/actualizar registro en tabla `calificaciones` (upsert por evaluacionId+estudianteId)
    - Guardar registros de aplicación en tabla `rubricaAplicaciones` (uno por criterio)
    - Manejar errores con try/catch y propagar para UI
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 10.3 Modificar componente RubricaApplicator para auto-guardado
    - Agregar props `evaluacionId`, `onCalificacionGuardada`, `onError`
    - Al completar aplicación, llamar `aplicarRubrica` automáticamente
    - Mostrar toast de confirmación "Calificación guardada: [valor]" con componente Toast existente
    - Mostrar toast de error "Error al guardar la calificación. Intenta de nuevo." en caso de fallo
    - Mantener selecciones de rúbrica en caso de error para reintento
    - _Requirements: 5.1, 5.4, 5.5_

  - [ ]* 10.4 Write property test for rubric grade calculation (Property 5: Rubric grade calculation is arithmetic mean)
    - **Property 5: Rubric grade calculation is arithmetic mean**
    - **Validates: Requirements 5.6**
    - Generar arrays de niveles válidos (5, 6, 8, 10) y verificar que el resultado es el promedio redondeado a 1 decimal

  - [ ]* 10.5 Write property test for rubric application persistence (Property 6: Rubric application persists grade and detail records)
    - **Property 6: Rubric application persists grade and detail records**
    - **Validates: Requirements 5.1, 5.2**
    - Verificar que tras `aplicarRubrica` existe exactamente 1 calificación y N registros de rubricaAplicaciones

  - [ ]* 10.6 Write property test for rubric re-application idempotency (Property 7: Rubric re-application is idempotent on grade count)
    - **Property 7: Rubric re-application is idempotent on grade count**
    - **Validates: Requirements 5.3**
    - Aplicar rúbrica múltiples veces al mismo par (estudiante, evaluación) y verificar exactamente 1 registro de calificación

- [x] 11. Integración final y GradeRegistrationScreen
  - [x] 11.1 Modificar `src/screens/GradeRegistrationScreen.jsx` para respetar tipo de evaluación
    - Cuando la evaluación tiene `tipoEvaluacion === 'rubrica'`, abrir RubricaApplicator en lugar de input numérico
    - Mantener comportamiento existente para `tipoEvaluacion === 'numerica'`
    - _Requirements: 4.5_

  - [x] 11.2 Conectar todos los componentes y verificar flujo completo
    - Asegurar que PeriodoSelector filtra correctamente GradeSpreadsheet y Dashboard
    - Asegurar que menú contextual abre RubricaApplicator con la rúbrica correcta
    - Asegurar que auto-guardado actualiza la tabla de calificaciones en tiempo real
    - _Requirements: 2.3, 3.2, 5.1_

- [x] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- La migración DB (task 1.1) debe ejecutarse primero ya que todas las demás tareas dependen del nuevo schema
- Se reutilizan componentes existentes: Toast, Modal, Button, Card, Input
- Se sigue la convención de CSS Modules + variables globales del proyecto

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "4.1"] },
    { "id": 2, "tasks": ["1.3", "1.4", "1.5", "4.2", "4.3", "5.1"] },
    { "id": 3, "tasks": ["5.2", "5.3", "6.1"] },
    { "id": 4, "tasks": ["6.2", "6.3", "8.1"] },
    { "id": 5, "tasks": ["6.4", "8.2"] },
    { "id": 6, "tasks": ["8.3", "9.1", "10.1"] },
    { "id": 7, "tasks": ["9.2", "10.2"] },
    { "id": 8, "tasks": ["9.3", "10.3", "10.4"] },
    { "id": 9, "tasks": ["10.5", "10.6", "11.1"] },
    { "id": 10, "tasks": ["11.2"] }
  ]
}
```
