# Implementation Plan: Integración Módulos UX

## Overview

Implementación de mejoras de integración UX entre los módulos de Configuración, Calificaciones Spreadsheet y Reportes. Se extienden servicios existentes, se crean servicios nuevos de navegación/PDF/deep-link, se agregan componentes de UI (toggle captura rápida, progreso de columna, accesibilidad, preview de umbrales) y se conectan los módulos con navegación cruzada via deep-links.

## Tasks

- [x] 1. Crear servicios de lógica pura nuevos y extender el existente
  - [x] 1.1 Crear `src/services/spreadsheetNavigationService.js` con funciones `findNextEmptyInColumn`, `moveWithinRow` y `calculateColumnProgress`
    - Implementar `findNextEmptyInColumn(gradesMap, studentIds, evaluationId, currentRow)` que retorna el índice de la siguiente celda vacía en la columna o null si está completa
    - Implementar `moveWithinRow(currentCol, totalCols, direction)` que retorna la nueva columna o null si está en el borde
    - Implementar `calculateColumnProgress(gradesMap, studentIds, evaluationId)` que retorna `{ captured, total, isComplete }`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 4.1, 4.3_

  - [x] 1.2 Crear `src/services/deepLinkService.js` con funciones `buildSpreadsheetLink` y `parseSpreadsheetParams`
    - `buildSpreadsheetLink(filters)` genera path con query parameters (solo incluye params con valor no vacío)
    - `parseSpreadsheetParams(searchParams)` parsea URLSearchParams a objeto de filtros
    - _Requirements: 10.2, 10.3_

  - [x] 1.3 Crear `src/services/spreadsheetPDFService.js` con funciones `generateSpreadsheetPDF` y `calculateStudentAverage`
    - `generateSpreadsheetPDF(data)` genera un PDF con jsPDF + jspdf-autotable incluyendo encabezado, tabla con colores de umbrales y columna de promedio
    - `calculateStudentAverage(gradesMap, studentId, evaluationIds)` calcula el promedio ignorando celdas sin calificación
    - _Requirements: 7.2, 7.3, 7.4, 7.5_

  - [x] 1.4 Extender `src/services/calificacionesSpreadsheetService.js` con funciones `filterEvaluationsByPeriodo`, `sortStudentsByNumLista` y `getAccessibilityIndicator`
    - `filterEvaluationsByPeriodo(evaluations, periodoId)` filtra evaluaciones por periodo o retorna todas si periodoId es vacío/null
    - `sortStudentsByNumLista(students, direction)` ordena por numLista ascendente con null al final
    - `getAccessibilityIndicator(color)` retorna icono ('✓', '—', '▼') y label según color de celda
    - _Requirements: 1.2, 1.3, 5.3, 5.4, 9.1, 9.4_

- [x] 2. Checkpoint - Verificar servicios de lógica pura
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Implementar navegación por teclado y modo captura rápida
  - [x] 3.1 Crear `src/hooks/useKeyboardNavigation.js` que gestiona foco entre celdas del grid
    - Recibe `{ students, evaluations, gradesMap, quickCapture }` como gridState
    - Expone `focusedCell`, `setFocusedCell`, `handleCellKeyDown`, `handleCellSaved`, `columnComplete`
    - Usa `findNextEmptyInColumn` y `moveWithinRow` del servicio de navegación
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.3_

  - [x] 3.2 Crear `src/components/grades/QuickCaptureToggle.jsx` y `QuickCaptureToggle.module.css`
    - Toggle visual que activa/desactiva modo captura rápida
    - Lee y persiste estado en localStorage bajo clave `trackeo_quickCapture`
    - Props: `isActive`, `onToggle`
    - _Requirements: 3.1, 3.5_

  - [x] 3.3 Modificar `src/components/grades/CalificacionesCell.jsx` para soportar modo captura rápida y eventos de teclado
    - Aceptar prop `quickCapture`: si true, activar edición con single-click; si false, mantener double-click
    - Emitir eventos de teclado Enter, Tab, Shift+Tab al handler proporcionado por prop `onKeyDown`
    - Aceptar prop `cellRef` para recibir ref del DOM (usado por navegación)
    - _Requirements: 2.1, 2.2, 2.3, 3.2, 3.3, 3.4_

  - [ ]* 3.4 Escribir property tests para navegación por teclado en `src/services/spreadsheetNavigationService.test.js`
    - **Property 2: Find next empty cell in column** — Verificar que `findNextEmptyInColumn` retorna el índice correcto de la siguiente celda vacía o null si todas están llenas
    - **Property 3: Tab navigation within row** — Verificar que `moveWithinRow` retorna columna adyacente o null en los bordes
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

  - [ ]* 3.5 Escribir property test para progreso de columna en `src/services/spreadsheetNavigationService.test.js`
    - **Property 4: Column progress calculation** — Verificar que `calculateColumnProgress` retorna conteos correctos de captured/total/isComplete
    - **Validates: Requirements 4.1, 4.3**

- [x] 4. Implementar filtro de periodo y ordenamiento por número de lista
  - [x] 4.1 Modificar `src/components/grades/CalificacionesFilters.jsx` para agregar selector de periodo
    - Agregar un quinto selector posicionado después del selector de grupo
    - Poblar opciones desde periodosGlobales filtrado por cicloEscolarId del ciclo activo
    - Incluir opción "Todos" como valor por defecto
    - Mantener periodo seleccionado al cambiar grupo si está en el mismo ciclo
    - _Requirements: 1.1, 1.4, 1.5_

  - [x] 4.2 Modificar `src/components/grades/CalificacionesSortControls.jsx` para agregar opción "N° Lista"
    - Agregar "N° Lista" como opción de ordenamiento
    - Cambiar el criterio de ordenamiento predeterminado a "numLista"
    - _Requirements: 5.1, 5.2_

  - [x] 4.3 Extender `src/hooks/useCalificacionesSpreadsheet.js` para integrar filtro de periodo y sort por numLista
    - Agregar `periodoId` al objeto de filtros del hook
    - Usar `filterEvaluationsByPeriodo` al computar evaluaciones visibles
    - Usar `sortStudentsByNumLista` cuando el campo de sort es 'numLista'
    - Leer deep-link params con `useSearchParams` al montar y aplicar como filtros iniciales
    - _Requirements: 1.2, 1.3, 1.5, 5.3, 5.4, 10.3, 10.4_

  - [x] 4.4 Actualizar `src/components/grades/CalificacionesFilters.module.css` con layout responsive 2×2
    - Entre 768px y 1279px: grid de 2 columnas × 2 filas
    - Menor a 768px: una columna (stack vertical)
    - 1280px o más: todos los filtros en una fila horizontal
    - _Requirements: 8.1, 8.2, 8.3_

  - [ ]* 4.5 Escribir property test para filtro de periodo en `src/services/calificacionesSpreadsheetService.test.js`
    - **Property 1: Period filter correctness** — Verificar que `filterEvaluationsByPeriodo` retorna solo evaluaciones del periodo seleccionado o todas cuando periodoId es vacío/null
    - **Validates: Requirements 1.2, 1.3**

  - [ ]* 4.6 Escribir property test para ordenamiento numLista en `src/services/calificacionesSpreadsheetService.test.js`
    - **Property 5: Sort by numLista with nulls-last** — Verificar que `sortStudentsByNumLista` ordena ascendente con null al final
    - **Validates: Requirements 5.3, 5.4**

- [x] 5. Checkpoint - Verificar filtros, ordenamiento y navegación
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implementar indicadores visuales y accesibilidad
  - [x] 6.1 Crear `src/components/grades/ColumnProgressIndicator.jsx` y `ColumnProgressIndicator.module.css`
    - Muestra "N/M" en el header de cada columna de evaluación
    - Recibe props `captured` y `total`
    - Aplica estilo diferenciado cuando `captured === total` (columna completa)
    - Se actualiza inmediatamente al capturar una calificación
    - _Requirements: 4.1, 4.2, 4.3_

  - [x] 6.2 Crear `src/components/grades/CellAccessibilityIcon.jsx`
    - Renderiza icono sutil ('✓', '—', '▼') con tamaño reducido y opacidad 0.6
    - Props: `color` (verde/amarillo/rojo/neutro)
    - Omite icono para color neutro
    - Usa `getAccessibilityIndicator` del servicio
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 6.3 Integrar `CellAccessibilityIcon` en `src/components/grades/CalificacionesCell.jsx`
    - Renderizar icono junto al valor numérico dentro de la celda
    - Agregar atributo `aria-label` descriptivo al contenedor (ejemplo: "Calificación 9, dominio")
    - `aria-hidden="true"` en el span del icono
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [x] 6.4 Integrar `ColumnProgressIndicator` en `src/components/grades/CalificacionesTable.jsx`
    - Agregar componente en los headers de cada columna de evaluación
    - Computar progreso usando `calculateColumnProgress` del servicio de navegación
    - Recalcular al cambiar filtros del spreadsheet
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [ ]* 6.5 Escribir property test para accesibilidad en `src/services/calificacionesSpreadsheetService.test.js`
    - **Property 8: Accessibility icon and aria-label consistency** — Verificar que `getAccessibilityIndicator(getColorForValue(value, umbrales))` retorna icono y label consistentes con el color
    - **Validates: Requirements 9.1, 9.3, 9.4**

- [x] 7. Implementar preview de umbrales en Configuración
  - [x] 7.1 Crear `src/components/configuracion/UmbralCellPreview.jsx` y `UmbralCellPreview.module.css`
    - Renderiza 5 celdas simuladas con valores fijos [2, 5, 6, 8, 10]
    - Recibe props `umbralVerde` y `umbralAmarillo`
    - Aplica color de fondo usando `getColorForValue` con los umbrales actuales
    - Muestra valor numérico con mismo estilo visual que CalificacionesCell
    - Muestra color neutro cuando umbrales son inválidos (verde <= amarillo)
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 7.2 Integrar `UmbralCellPreview` en `src/components/configuracion/SeccionUmbral.jsx`
    - Posicionar debajo de la vista previa de bandas existente
    - Pasar los valores actuales de umbral verde y amarillo como props
    - Actualizar en tiempo real al modificar los inputs de umbral
    - _Requirements: 6.1, 6.2_

  - [ ]* 7.3 Escribir property test para colores de preview en `src/services/calificacionesSpreadsheetService.test.js`
    - **Property 6: Preview cells color mapping with dynamic thresholds** — Verificar que `getColorForValue` mapea correctamente valores a colores según umbrales, y retorna 'neutro' cuando umbrales son inválidos
    - **Validates: Requirements 6.2, 6.4**

- [x] 8. Implementar exportación PDF y deep-link
  - [x] 8.1 Crear `src/components/grades/ExportPDFButton.jsx` y `ExportPDFButton.module.css`
    - Botón "Exportar PDF" en la barra de acciones del spreadsheet
    - Deshabilitado cuando no hay calificaciones capturadas en la vista actual
    - Al presionar, llama a `generateSpreadsheetPDF` con los datos actuales del spreadsheet
    - Genera descarga del blob PDF resultante
    - Maneja errores mostrando toast "No se pudo generar el PDF. Intenta de nuevo."
    - _Requirements: 7.1, 7.2, 7.6_

  - [x] 8.2 Integrar `ExportPDFButton` en `src/screens/CalificacionesScreen.jsx`
    - Posicionar en la barra de controles junto al toggle de captura rápida
    - Pasar datos del spreadsheet (students, evaluations, gradesMap, umbrales, metadata) como props
    - Incluir encabezado con grupo, periodo, asignatura y fecha de generación
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

  - [x] 8.3 Agregar enlace "Ver calificaciones" con deep-link en `src/screens/ReportesScreen.jsx`
    - Mostrar enlace solo cuando hay grupo y periodo seleccionados
    - Usar `buildSpreadsheetLink` del servicio deepLinkService para construir la URL
    - Navegar con React Router al presionar el enlace
    - _Requirements: 10.1, 10.2_

  - [x] 8.4 Integrar lectura de deep-link en `src/screens/CalificacionesScreen.jsx`
    - Usar `useSearchParams()` para leer query parameters al montar
    - Usar `parseSpreadsheetParams` para extraer filtros de la URL
    - Aplicar filtros extraídos como valores iniciales en el hook
    - Ignorar IDs que no existen en la base de datos (fallback a valor por defecto)
    - _Requirements: 10.3, 10.4, 10.5_

  - [ ]* 8.5 Escribir property test para deep-link round-trip en `src/services/deepLinkService.test.js`
    - **Property 9: Deep-link URL round-trip** — Verificar que `parseSpreadsheetParams(new URLSearchParams(buildSpreadsheetLink(filters).split('?')[1]))` produce un filtro equivalente al original
    - **Validates: Requirements 10.2, 10.3**

  - [ ]* 8.6 Escribir property test para promedio de estudiante en `src/services/spreadsheetPDFService.test.js`
    - **Property 7: Student average calculation** — Verificar que `calculateStudentAverage` retorna la media aritmética de calificaciones no-null, o null si no hay calificaciones
    - **Validates: Requirements 7.4**

- [x] 9. Integración final y wiring en CalificacionesScreen
  - [x] 9.1 Orquestar todos los componentes nuevos en `src/screens/CalificacionesScreen.jsx`
    - Integrar `QuickCaptureToggle` en la barra de controles
    - Conectar `useKeyboardNavigation` con `CalificacionesTable` y `CalificacionesCell`
    - Pasar prop `quickCapture` a las celdas
    - Gestionar refs de celdas para foco programático
    - Conectar indicador visual de columna completa (`columnComplete`)
    - _Requirements: 2.1, 3.1, 3.2, 3.3, 3.4, 4.2_

  - [x] 9.2 Actualizar `src/components/grades/index.js` para re-exportar componentes nuevos
    - Agregar exports de `QuickCaptureToggle`, `ColumnProgressIndicator`, `CellAccessibilityIcon`, `ExportPDFButton`
    - _Requirements: Todas_

  - [x] 9.3 Actualizar `src/components/configuracion/index.js` para re-exportar `UmbralCellPreview`
    - _Requirements: 6.1_

- [x] 10. Checkpoint final - Verificar integración completa
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties defined in the design
- Unit tests validate specific examples and edge cases
- El proyecto usa JavaScript (JSX) sin TypeScript, CSS Modules, y Vitest + fast-check para testing
- Los servicios nuevos siguen el patrón de funciones puras exportables con JSDoc
- No se requieren migraciones de base de datos — se reutilizan tablas existentes de Dexie

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["3.1", "3.2", "3.4", "3.5", "4.1", "4.2", "4.4", "4.5", "4.6"] },
    { "id": 2, "tasks": ["3.3", "4.3", "6.1", "6.2", "7.1"] },
    { "id": 3, "tasks": ["6.3", "6.4", "6.5", "7.2", "7.3", "8.1", "8.5", "8.6"] },
    { "id": 4, "tasks": ["8.2", "8.3", "8.4"] },
    { "id": 5, "tasks": ["9.1", "9.2", "9.3"] }
  ]
}
```
