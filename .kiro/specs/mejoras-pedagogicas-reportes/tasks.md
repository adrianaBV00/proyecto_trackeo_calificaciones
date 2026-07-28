# Implementation Plan: Mejoras Pedagógicas para Reportes

## Overview

Implementación incremental de 10 mejoras pedagógicas al módulo de reportes. Se comienza con los servicios de cálculo (funciones puras), luego los componentes de UI, y finalmente la integración en pantallas existentes. Se prioriza la lógica testeable antes de la presentación visual.

## Tasks

- [x] 1. Crear servicios de cálculo base
  - [x] 1.1 Implementar promedioService.js con funciones puras de cálculo
    - Crear `src/services/promedioService.js`
    - Implementar `calcularPromedio(calificaciones)` — promedio aritmético redondeado a 1 decimal, null si array vacío
    - Implementar `calcularPromedioPonderado(items)` — promedio ponderado excluyendo pares con valor null
    - Implementar `calcularPromediosFila(gradesMap, evaluacionIds)` — promedios por estudiante para spreadsheet
    - Implementar `calcularPromediosColumna(gradesMap, estudianteIds)` — promedios por evaluación para fila de grupo
    - Implementar `calcularPromediosPorPeriodo(datosPorPeriodo)` — promedios por periodo para gráfica de evolución
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 5.2_

  - [ ]* 1.2 Write property tests for promedioService (Properties 1, 2, 4)
    - Crear `src/services/__tests__/promedioService.property.test.js`
    - **Property 1: Promedio aritmético** — Para cualquier array no vacío de calificaciones 0-10, el resultado es sum/count redondeado a 1 decimal. Array vacío retorna null.
    - **Validates: Requirements 1.1, 1.2**
    - **Property 2: Promedio ponderado** — Para pesos sumando 100 y valores 0-10 o null, resultado es sum(valor×peso)/100 excluyendo nulls. Todos null retorna null.
    - **Validates: Requirements 3.1**
    - **Property 4: Promedios por periodo** — Cada periodo produce promedio correcto de sus calificaciones, periodos vacíos tienen promedio null.
    - **Validates: Requirements 5.2**

  - [x] 1.3 Implementar correlacionService.js
    - Crear `src/services/correlacionService.js`
    - Implementar `calcularCorrelacion(datos, umbralAsistencia=80)` — función pura que analiza relación asistencia/calificaciones
    - Implementar `getCorrelacionGrupo(grupoId, periodoId)` — consulta DB y delega a función pura
    - Retornar `{hayAlerta, diferencia, mensaje, estudiantesEnRiesgo, totalEstudiantes}`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 1.4 Write property test for correlacionService (Property 5)
    - Crear `src/services/__tests__/correlacionService.property.test.js`
    - **Property 5: Cálculo de correlación asistencia-calificaciones** — Con al menos un estudiante con asistencia <80%, hayAlerta=true y diferencia = promedio(≥80%) - promedio(<80%). Si todos ≥80%, hayAlerta=false.
    - **Validates: Requirements 6.2**

  - [x] 1.5 Implementar templateRecomendacionesService.js
    - Crear `src/services/templateRecomendacionesService.js`
    - Definir constante `TEMPLATES_SEP` con templates por nivel (IV, III, II, I)
    - Implementar `generarRecomendacion(nivelSEP, nombreAlumno, areasMejora)` — genera texto ≤500 chars
    - Implementar `obtenerSugerenciaTemplate(promedio, nombreAlumno, areasMejora)` — clasifica nivel SEP y genera recomendación
    - Clasificación: IV (10), III (8-9), II (6-7), I (≤5)
    - _Requirements: 7.1, 7.2, 7.4, 7.5_

  - [ ]* 1.6 Write property tests for templateRecomendacionesService (Properties 6, 7, 8)
    - Crear `src/services/__tests__/templateRecomendaciones.property.test.js`
    - **Property 6: Clasificación SEP y selección de template** — Para cualquier promedio 0-10, clasifica nivel correctamente y retorna texto no vacío del template correspondiente.
    - **Validates: Requirements 7.1**
    - **Property 7: Template no excede 500 caracteres** — Para cualquier combinación de nombre (1-100 chars) y áreas de mejora (0-10 asignaturas), el resultado tiene longitud ≤500.
    - **Validates: Requirements 7.4**
    - **Property 8: Template incluye áreas de mejora** — Para nivel II o I con lista no vacía de áreas, el texto contiene al menos la primera asignatura.
    - **Validates: Requirements 7.5**

- [x] 2. Checkpoint - Servicios de cálculo base
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Crear servicios auxiliares
  - [x] 3.1 Implementar agrupacionReportesService.js
    - Crear `src/services/agrupacionReportesService.js`
    - Implementar `aplicarAgrupaciones(calificaciones, agrupaciones)` — función pura que transforma asignaturas agrupadas en una sola entrada con promedio
    - Implementar `getAgrupacionesConAsignaturas()` — consulta DB agrupacionAsignaturas
    - Resultado: asignaturas no agrupadas + una entrada por agrupación con promedio calculado
    - _Requirements: 8.2, 8.3, 8.5_

  - [ ]* 3.2 Write property test for agrupacionReportesService (Property 9)
    - Crear `src/services/__tests__/agrupacionReportes.property.test.js`
    - **Property 9: Transformación de agrupaciones preserva datos** — La cantidad de filas resultantes es asignaturas_no_agrupadas + cantidad_agrupaciones, cada agrupación tiene promedio correcto, asignaturas no agrupadas mantienen su promedio original.
    - **Validates: Requirements 8.2, 8.3**

  - [x] 3.3 Implementar escuelaConfigService.js
    - Crear `src/services/escuelaConfigService.js`
    - Implementar `getDatosEscuela()` — obtiene nombre_escuela, cct_escuela, nombre_maestro de tabla configuracion
    - Implementar `saveDatosEscuela(datos)` — guarda datos con validación
    - Implementar `validarCCT(cct)` — función pura, regex `/^[A-Za-z0-9]{10}$/`
    - _Requirements: 9.1, 9.2, 9.3_

  - [ ]* 3.4 Write property test for escuelaConfigService (Property 10)
    - Crear `src/services/__tests__/escuelaConfigService.property.test.js`
    - **Property 10: Validación de CCT** — Para string de exactamente 10 chars alfanuméricos retorna true. Para cualquier otro string retorna false.
    - **Validates: Requirements 9.3**

  - [x] 3.5 Implementar función generarPresetSEP en cicloEscolarService.js
    - Extender `src/services/cicloEscolarService.js`
    - Implementar `generarPresetSEP(mes, anio)` — función pura que calcula fechas de 3 trimestres SEP
    - Lógica: si mes ∈ [8,12] cicloAnioInicio=anio, si mes ∈ [1,7] cicloAnioInicio=anio-1
    - Fechas: T1 (1sep-30nov), T2 (1dic-31mar+1), T3 (1abr+1-15jul+1)
    - _Requirements: 10.2, 10.3, 10.5_

  - [ ]* 3.6 Write property test for generarPresetSEP (Property 11)
    - Crear `src/services/__tests__/cicloEscolarService.property.test.js`
    - **Property 11: Preset SEP genera fechas correctas** — Para cualquier mes (1-12) y año (2020-2100), genera exactamente 3 periodos con fechas correctas y cicloAnioInicio calculado según regla mes≥8.
    - **Validates: Requirements 10.2, 10.3, 10.5**

- [x] 4. Checkpoint - Todos los servicios implementados
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implementar componentes de UI nuevos
  - [x] 5.1 Crear componente EscalaSEPBlock
    - Crear `src/components/reportes/EscalaSEPBlock.jsx` y `EscalaSEPBlock.module.css`
    - Tabla estática con 4 niveles SEP: IV (10) Dominio sobresaliente, III (8-9) Satisfactorio, II (6-7) Básico, I (≤5) Insuficiente
    - Sin props — contenido estático informativo
    - Exportar desde `src/components/reportes/index.js`
    - _Requirements: 4.1, 4.3_

  - [x] 5.2 Crear componente EvolucionLineChart
    - Crear `src/components/reportes/EvolucionLineChart.jsx` y `EvolucionLineChart.module.css`
    - Usar Recharts `LineChart` con eje X (periodos) e Y (0-10)
    - Props: `data` (array con periodo/promedioAlumno/promedioGrupo), `mostrarAlumno` (boolean)
    - Mostrar leyenda con colores diferenciados ("Alumno" y "Grupo")
    - Omitir puntos con valor null sin interrumpir línea (connectNulls)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

  - [x] 5.3 Crear componente CorrelacionAlertPanel
    - Crear `src/components/reportes/CorrelacionAlertPanel.jsx` y `CorrelacionAlertPanel.module.css`
    - Props: `mensaje`, `diferencia`, `hayAlerta`, `sinDatos`
    - Mostrar mensaje descriptivo según estado (alerta, sin datos, todo bien)
    - Estilo visual tipo alert/card con icono según tipo
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 5.4 Crear componente TemplateSuggestion
    - Crear `src/components/reportes/TemplateSuggestion.jsx` y `TemplateSuggestion.module.css`
    - Props: `textoSugerido`, `onAceptar`, `onEditar`, `onIgnorar`
    - Mostrar texto sugerido con 3 botones de acción: "Aceptar", "Editar", "Ignorar"
    - _Requirements: 7.3_

  - [x] 5.5 Crear componente AgrupacionToggle
    - Crear `src/components/reportes/AgrupacionToggle.jsx` y `AgrupacionToggle.module.css`
    - Props: `activo`, `onChange`, `disabled`, `tooltip`
    - Toggle switch con tooltip cuando disabled ("Configure agrupaciones en el Centro de Configuración")
    - _Requirements: 8.1, 8.4_

  - [x] 5.6 Crear componente PresetSEPButton
    - Crear `src/components/configuracion/PresetSEPButton.jsx` y `PresetSEPButton.module.css`
    - Props: `onApplyPreset`
    - Botón "Usar distribución SEP oficial" que invoca `generarPresetSEP` con fecha actual y llama onApplyPreset con resultado
    - _Requirements: 10.1, 10.2_

- [x] 6. Checkpoint - Componentes de UI creados
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Integrar promedios en SpreadsheetTable
  - [x] 7.1 Extender SpreadsheetTable con columna y fila de promedios
    - Modificar componente SpreadsheetTable existente
    - Agregar columna final "Promedio" por estudiante usando `calcularPromediosFila`
    - Agregar fila final "Promedio del grupo" usando `calcularPromediosColumna`
    - Mostrar "—" cuando no hay calificaciones (null)
    - Estilo `promedioCell` con fondo sutil y font-weight 600
    - Recalcular automáticamente al modificar calificaciones (reactivo)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [x] 8. Integrar mejoras en ReportePreview y generación de PDF/WhatsApp
  - [x] 8.1 Extender reportePadreService para incluir comparativo y ponderaciones
    - Modificar `generarDatosReporte` para incluir `comparativo: {alumno, grupo}` usando promedioService
    - Incluir `desglosePonderaciones` con áreas, pesos y calificaciones por asignatura
    - Omitir comparativo si estudiante no tiene calificaciones en el periodo
    - _Requirements: 2.1, 2.5, 3.1, 3.4_

  - [ ]* 8.2 Write property test for WhatsApp comparativo (Property 3)
    - Crear `src/services/__tests__/reportePadreService.property.test.js`
    - **Property 3: Formato WhatsApp del comparativo** — Para cualquier par de promedios válidos, el texto WhatsApp contiene "📊 Promedio de su hijo: X | Promedio del grupo: Y".
    - **Validates: Requirements 2.3**

  - [x] 8.3 Extender ReportePreview con secciones nuevas
    - Agregar sección de comparativo alumno vs grupo debajo de tabla de calificaciones
    - Agregar sección de desglose de ponderaciones (colapsable por asignatura)
    - Integrar componente EscalaSEPBlock después de calificaciones, antes de asistencia
    - Integrar TemplateSuggestion en sección de observaciones cuando campo está vacío
    - Mostrar "Sin dato" en áreas sin calificaciones en desglose
    - _Requirements: 2.4, 3.2, 3.3, 3.5, 4.3, 7.1, 7.3_

  - [x] 8.4 Extender generación de PDF con escala SEP y datos de escuela
    - Modificar `generarPDF` en reportePadreService para incluir header institucional (nombre escuela, CCT, nombre maestro)
    - Incluir bloque Escala SEP después de calificaciones y antes de asistencia
    - Incluir línea de comparativo alumno vs grupo en sección de calificaciones
    - Incluir desglose de ponderaciones
    - Si datos de escuela no configurados, omitir header y mostrar warning toast
    - Aplicar en PDF individual y en lote (cada página)
    - _Requirements: 2.2, 3.2, 4.1, 4.2, 4.4, 9.1, 9.2, 9.4_

  - [x] 8.5 Extender generarTextoWhatsApp con comparativo
    - Agregar línea "📊 Promedio de su hijo: X | Promedio del grupo: Y" al texto WhatsApp
    - Omitir si no hay calificaciones
    - _Requirements: 2.3_

- [x] 9. Integrar gráfica de evolución y correlación en ReportesScreen
  - [x] 9.1 Integrar EvolucionLineChart en ReportesScreen
    - Obtener datos de promedios por periodo usando `calcularPromediosPorPeriodo`
    - Mostrar dos líneas cuando hay alumno seleccionado (alumno + grupo)
    - Mostrar una línea cuando es reporte grupal ("Todos")
    - Pasar datos al componente EvolucionLineChart
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 9.2 Integrar CorrelacionAlertPanel en ReportesScreen
    - Obtener datos de correlación usando `getCorrelacionGrupo(grupoId, periodoId)`
    - Mostrar panel de alertas con mensajes según resultado
    - Usar periodo seleccionado en filtros de ReportesScreen
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 9.3 Integrar AgrupacionToggle en ReportesScreen
    - Agregar toggle "Vista por agrupación" en ReportesScreen
    - Cuando activo: aplicar `aplicarAgrupaciones` a datos del RadarChart y tabla de calificaciones
    - Deshabilitar si no hay agrupaciones configuradas con tooltip
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 10. Integrar templates de recomendaciones y agrupaciones en flujo de reporte
  - [x] 10.1 Integrar TemplateSuggestion en flujo de ReportePadreScreen
    - Cuando el campo de observaciones está vacío, invocar `obtenerSugerenciaTemplate`
    - Mostrar componente TemplateSuggestion con texto sugerido
    - Manejar acciones: Aceptar (insertar tal cual), Editar (modo editable), Ignorar (descartar)
    - Limitar texto insertado a 500 caracteres
    - Incluir asignaturas con nivel bajo en recomendaciones si las hay
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

  - [x] 10.2 Integrar agrupaciones en Reporte_Padres
    - Cuando toggle de agrupación activo, reemplazar asignaturas miembro por agrupación en tabla del reporte
    - Mostrar "Sin calificación" para agrupaciones sin datos
    - _Requirements: 8.3, 8.5_

- [x] 11. Implementar configuración de datos de escuela y preset SEP
  - [x] 11.1 Agregar formulario de datos de escuela en ConfiguracionScreen
    - Agregar sección en Centro de Configuración para nombre escuela (max 100), CCT (10 alfanuméricos) y nombre maestro (max 100)
    - Validación inline de CCT usando `validarCCT`
    - Guardar usando `saveDatosEscuela`
    - _Requirements: 9.3_

  - [x] 11.2 Integrar PresetSEPButton en sección de Ciclo Escolar
    - Agregar botón "Usar distribución SEP oficial" en formulario de creación de ciclo escolar
    - Al presionar: pre-llenar tipo de división como "trimestre" y fechas de 3 periodos
    - Permitir edición de fechas antes de guardar
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

- [x] 12. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties using fast-check 4
- Unit tests validate specific examples and edge cases
- Los servicios con funciones puras se implementan primero para permitir testing independiente
- Se usa Recharts (ya instalado) para la gráfica de evolución trimestral
- No se requieren cambios de schema en Dexie — se reutiliza tabla `configuracion`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3", "1.5"] },
    { "id": 1, "tasks": ["1.2", "1.4", "1.6", "3.1", "3.3", "3.5"] },
    { "id": 2, "tasks": ["3.2", "3.4", "3.6", "5.1", "5.3", "5.4", "5.5", "5.6"] },
    { "id": 3, "tasks": ["5.2", "7.1", "8.1"] },
    { "id": 4, "tasks": ["8.2", "8.3", "8.5", "9.1", "9.2", "9.3"] },
    { "id": 5, "tasks": ["8.4", "10.1", "10.2"] },
    { "id": 6, "tasks": ["11.1", "11.2"] }
  ]
}
```
