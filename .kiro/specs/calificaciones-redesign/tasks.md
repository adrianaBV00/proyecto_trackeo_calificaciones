# Implementation Plan: Calificaciones Redesign

## Overview

Rediseño de la pantalla de calificaciones como una vista tipo spreadsheet con filtros avanzados (grupo, asignatura, área de evaluación, tema), ordenamiento multi-criterio (fecha, nombre, tarea finalizada), codificación por colores según umbrales configurables, y edición inline con doble clic. Se descompone en: servicio de datos, hook de lógica de negocio, componentes de UI (filtros, controles de ordenamiento, tabla, celda editable) y pantalla principal.

## Tasks

- [x] 1. Crear servicio de datos y funciones de filtrado/ordenamiento
  - [x] 1.1 Crear `src/services/calificacionesSpreadsheetService.js` con las funciones `getFilteredSpreadsheetData`, `getUmbralesColor`, `saveOrUpdateGrade`, e `isEvaluationComplete`
    - Implementar `getFilteredSpreadsheetData(filters)` que consulta Dexie con filtros de grupoId, asignaturaId, areaId, temaId
    - Implementar `getUmbralesColor()` que lee de la tabla `configuracion` con defaults verde=8, amarillo=6
    - Implementar `saveOrUpdateGrade(data)` que crea o actualiza un registro en la tabla `calificaciones`
    - Implementar `isEvaluationComplete(evaluationId, totalStudents)` que determina si una evaluación tiene todas las calificaciones
    - Exportar funciones puras de ordenamiento: `sortEvaluationsByFecha`, `sortStudentsByNombre`, `sortEvaluationsByCompleteness`
    - Exportar función pura `getColorForValue(value, umbrales)` que retorna 'verde', 'amarillo', 'rojo' o 'neutro'
    - Exportar función pura `isValidGradeValue(value)` que valida rango [0, 10] con incrementos de 0.1
    - _Requirements: 1.2, 2.2, 3.2, 4.1, 4.2, 5.2, 5.3, 6.2, 6.3, 7.2, 7.3, 9.1, 9.2, 9.3, 9.5, 10.2, 10.5, 10.6, 10.7_

  - [ ]* 1.2 Escribir property test para filtro de grupo (Property 1)
    - **Property 1: Group filter returns only group students**
    - **Validates: Requirements 1.2**

  - [ ]* 1.3 Escribir property test para filtro de asignatura en evaluaciones (Property 2)
    - **Property 2: Asignatura filter on evaluations**
    - **Validates: Requirements 2.2**

  - [ ]* 1.4 Escribir property test para filtro de área en evaluaciones (Property 3)
    - **Property 3: Area filter on evaluations**
    - **Validates: Requirements 3.2**

  - [ ]* 1.5 Escribir property test para filtro de asignatura en temas (Property 4)
    - **Property 4: Asignatura filter on temas**
    - **Validates: Requirements 4.1**

  - [ ]* 1.6 Escribir property test para filtro de tema en evaluaciones (Property 5)
    - **Property 5: Tema filter on evaluations**
    - **Validates: Requirements 4.2**

  - [ ]* 1.7 Escribir property test para ordenamiento por fecha (Property 6)
    - **Property 6: Sort evaluations by fecha preserves order**
    - **Validates: Requirements 5.2, 5.3**

  - [ ]* 1.8 Escribir property test para ordenamiento por nombre (Property 7)
    - **Property 7: Sort students by nombre preserves alphabetical order**
    - **Validates: Requirements 6.2, 6.3**

  - [ ]* 1.9 Escribir property test para ordenamiento por completitud (Property 8)
    - **Property 8: Sort evaluations by completeness**
    - **Validates: Requirements 7.2, 7.3**

  - [ ]* 1.10 Escribir property test para codificación de color (Property 9)
    - **Property 9: Color coding by thresholds**
    - **Validates: Requirements 9.1, 9.2, 9.3, 12.1**

  - [ ]* 1.11 Escribir property test para validación de rango (Property 10)
    - **Property 10: Grade validation accepts only valid range**
    - **Validates: Requirements 10.2, 10.5**

  - [ ]* 1.12 Escribir property test para round-trip de persistencia (Property 11)
    - **Property 11: Grade save/update round-trip**
    - **Validates: Requirements 10.6, 10.7**

- [x] 2. Checkpoint - Verificar servicio y tests de propiedades
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Crear hook `useCalificacionesSpreadsheet`
  - [x] 3.1 Crear `src/hooks/useCalificacionesSpreadsheet.js` con la lógica de estado completa
    - Leer `activeGroupId` de `AppContext` para el filtro de grupo inicial
    - Mantener estado de filtros: `{ grupoId, asignaturaId, areaId, temaId }`
    - Mantener estado de ordenamiento: `{ field: 'fecha'|'nombre'|'tareaFinalizada', direction: 'asc'|'desc' }`
    - Cargar opciones de filtros: grupos, asignaturas, áreas de evaluación, temas (filtrados por asignaturaId)
    - Implementar `setFilter(filterName, value)` con lógica de encadenamiento (cambiar asignatura reinicia tema)
    - Implementar `clearFilter(filterName)` para limpiar un filtro específico
    - Invocar `getFilteredSpreadsheetData` cuando cambien los filtros
    - Aplicar ordenamiento usando las funciones puras del servicio
    - Cargar umbrales con `getUmbralesColor`
    - Implementar `saveGrade(studentId, evaluationId, temaId, valor)` con indicador de celda en guardado
    - Retornar: students, evaluations, gradesMap, loading, filters, setFilter, clearFilter, sortConfig, setSortConfig, umbrales, saveGrade, savingCellKey, gruposOptions, asignaturasOptions, areasOptions, temasOptions
    - _Requirements: 1.1, 1.2, 1.4, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 7.1, 7.2, 7.3, 9.4, 9.5, 10.6, 10.7_

  - [ ]* 3.2 Escribir unit tests para `useCalificacionesSpreadsheet`
    - Test de carga inicial con grupo activo
    - Test de encadenamiento de filtros (cambiar asignatura reinicia tema)
    - Test de filtro tema deshabilitado sin asignatura
    - Test de guardado de calificación individual
    - _Requirements: 4.3, 4.4, 10.6, 10.7_

- [x] 4. Crear componentes de UI
  - [x] 4.1 Crear `src/components/grades/CalificacionesFilters.jsx` y `CalificacionesFilters.module.css`
    - Renderizar 4 selectores: Grupo, Asignatura, Área de evaluación, Tema
    - El filtro Tema debe estar deshabilitado cuando no hay asignatura seleccionada
    - Cada selector muestra placeholder "Todos/as" cuando no hay selección
    - Emitir cambios via `onFilterChange(filterName, value)`
    - Diseño responsive: fila horizontal en desktop, stack en tablet
    - Usar variables CSS del proyecto, border-radius 12px, fuente Poppins
    - _Requirements: 1.1, 1.3, 2.1, 3.1, 4.1, 4.3, 4.4, 11.2, 11.3_

  - [x] 4.2 Crear `src/components/grades/CalificacionesSortControls.jsx` y `CalificacionesSortControls.module.css`
    - Renderizar controles de ordenamiento con opciones: Fecha, Nombre, Tarea finalizada
    - Cada opción permite toggle asc/desc
    - Indicar visualmente la opción activa y su dirección
    - Áreas de toque mínimas de 44px
    - _Requirements: 5.1, 6.1, 7.1, 11.4_

  - [x] 4.3 Crear `src/components/grades/CalificacionesCell.jsx` y `CalificacionesCell.module.css`
    - Modo lectura: mostrar valor numérico con fondo de color según umbrales
    - Modo edición: activar con doble clic, mostrar input numérico (0-10, step 0.1)
    - Guardar con Enter o blur, validar rango antes de guardar
    - Mostrar indicador de error para valores inválidos
    - Celda vacía: fondo neutro sin color de umbral
    - Celda en edición: borde de foco visible para accesibilidad
    - Aplicar color de umbral inmediatamente tras guardado exitoso
    - Indicador visual de guardado en progreso
    - _Requirements: 8.3, 8.4, 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.4, 10.5, 12.1, 12.2, 12.3_

  - [x] 4.4 Crear `src/components/grades/CalificacionesTable.jsx` y `CalificacionesTable.module.css`
    - Renderizar tabla tipo spreadsheet con estudiantes en filas y evaluaciones en columnas
    - Columna de nombres sticky con scroll horizontal
    - Integrar `CalificacionesCell` para cada celda de calificación
    - Headers de evaluaciones con nombre del tema y nombre de evaluación
    - Estado vacío: mensaje cuando no hay evaluaciones o no hay estudiantes
    - Semántica de tabla accesible con aria-label
    - _Requirements: 8.1, 8.2, 8.5, 11.1, 11.3_

  - [ ]* 4.5 Escribir unit tests para `CalificacionesCell`
    - Test de modo lectura con colores de umbral
    - Test de activación de edición con doble clic
    - Test de guardado con Enter y blur
    - Test de rechazo de valores inválidos
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 12.2_

  - [ ]* 4.6 Escribir unit tests para `CalificacionesFilters`
    - Test de render de opciones
    - Test de estado disabled del filtro tema
    - Test de reset de tema al cambiar asignatura
    - _Requirements: 4.3, 4.4_

- [x] 5. Checkpoint - Verificar componentes y tests unitarios
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Crear pantalla principal y actualizar index de exportaciones
  - [x] 6.1 Crear `src/screens/CalificacionesScreen.jsx` orquestando filtros, ordenamiento y tabla
    - Importar y usar `useCalificacionesSpreadsheet`
    - Renderizar `CalificacionesFilters` con las opciones y estado de filtros
    - Renderizar `CalificacionesSortControls` con sortConfig
    - Renderizar `CalificacionesTable` con students, evaluations, gradesMap, umbrales
    - Mostrar estado de carga con `LoadingSpinner`
    - Manejar estado vacío (sin grupo seleccionado)
    - Layout responsive: filtros en fila en desktop, stack en tablet
    - _Requirements: 1.4, 8.1, 8.2, 11.1, 11.2, 11.3, 11.4_

  - [x] 6.2 Actualizar `src/components/grades/index.js` para exportar los nuevos componentes
    - Agregar exports de CalificacionesFilters, CalificacionesSortControls, CalificacionesTable, CalificacionesCell
    - _Requirements: N/A (integración)_

  - [x] 6.3 Registrar la nueva pantalla en `src/navigation/AppRouter.jsx` con lazy loading
    - Agregar ruta para CalificacionesScreen con lazy import
    - _Requirements: N/A (integración)_

- [x] 7. Final checkpoint - Verificar integración completa
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties defined in design.md
- Unit tests validate specific examples and edge cases
- El componente `GradeSpreadsheet` existente no se elimina para mantener compatibilidad; la nueva pantalla `CalificacionesScreen` lo reemplaza funcionalmente
- Las funciones puras de ordenamiento y color-coding se exportan por separado del servicio para facilitar testing con fast-check

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9", "1.10", "1.11", "1.12", "3.1"] },
    { "id": 2, "tasks": ["3.2", "4.1", "4.2", "4.3"] },
    { "id": 3, "tasks": ["4.4", "4.5", "4.6"] },
    { "id": 4, "tasks": ["6.1", "6.2"] },
    { "id": 5, "tasks": ["6.3"] }
  ]
}
```
