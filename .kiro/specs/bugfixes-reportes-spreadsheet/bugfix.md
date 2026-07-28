# Bugfix Requirements Document

## Introduction

Este documento cubre 4 bugs críticos de integridad de datos que afectan los módulos de calificaciones-spreadsheet, reportes y mapa de calor. Los bugs causan: (1) corrupción de datos por `temaId: undefined` al guardar calificaciones, (2) filtro de asignatura inoperativo por comparación de tipos incompatibles, (3) umbrales de color inconsistentes entre heatmap y spreadsheet, y (4) sistema de periodos hardcodeado a 5 bimestres ignorando la configuración dinámica del Centro de Configuración.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a grade is saved from CalificacionesCell THEN the system calls `onSave(studentId, evaluationId, valor)` with only 3 arguments, resulting in `temaId: undefined` being stored in the `calificaciones` table

1.2 WHEN `reportePadreService.generarDatosReporte` queries calificaciones by tema THEN the system returns incorrect/missing averages because records have `temaId: undefined` instead of the actual tema ID

1.3 WHEN the asignatura filter is applied in useCalificacionesSpreadsheet THEN the system compares `temas.asignaturaId` (number, from autoincrement FK) against `filters.asignaturaId` (string, from `String(a.id)` in options mapping) using strict equality (`===`), which always evaluates to false

1.4 WHEN temas are loaded for the tema filter dropdown with a selected asignaturaId THEN the system applies the same type-mismatched comparison (`.and(t => t.asignaturaId === filters.asignaturaId)`), returning zero temas regardless of selection

1.5 WHEN heatmapService calculates color classification THEN the system reads umbrales from `ponderacionService.getUmbrales()` which reads from the `configuracion` table with keys `umbral_verde` and `umbral_amarillo`

1.6 WHEN calificacionesSpreadsheetService calculates color classification THEN the system reads umbrales from `getUmbralesColor()` which also reads from the `configuracion` table — however, the import path in heatmapService creates a separate dependency that could diverge if ponderacionService is ever changed

1.7 WHEN a teacher has configured trimestres (3 periods) or semestres (2 periods) in Centro de Configuración THEN the reports screen still displays a hardcoded selector with "Bimestre 1" through "Bimestre 5"

1.8 WHEN a teacher has configured trimestres in Centro de Configuración THEN the heatmap screen still uses `getBimestreActivo()` with a fixed month-to-bimestre mapping and shows 5 period options regardless of the actual configuration

### Expected Behavior (Correct)

2.1 WHEN a grade is saved from CalificacionesCell THEN the system SHALL pass `temaId` as the third argument to `onSave(studentId, evaluationId, temaId, valor)`, ensuring the calificaciones record stores the correct tema reference

2.2 WHEN `reportePadreService.generarDatosReporte` queries calificaciones by tema THEN the system SHALL return correct averages because all records have the proper `temaId` value

2.3 WHEN the asignatura filter is applied in useCalificacionesSpreadsheet THEN the system SHALL convert types consistently before comparison (e.g., compare `Number(filters.asignaturaId)` against the numeric `temas.asignaturaId`) so the filter correctly matches temas belonging to the selected asignatura

2.4 WHEN temas are loaded for the tema filter dropdown with a selected asignaturaId THEN the system SHALL apply the same type-consistent comparison, returning the correct temas for the selected asignatura

2.5 WHEN heatmapService calculates color classification THEN the system SHALL read umbrales from the same source as the spreadsheet (`configuracion` table via a shared utility or direct query), ensuring consistent color coding

2.6 WHEN calificacionesSpreadsheetService and heatmapService both calculate color classification THEN the system SHALL produce identical color results for the same grade value, using a single canonical source for umbrales

2.7 WHEN a teacher has configured any period type (trimestres, semestres, bimestres, etc.) in Centro de Configuración THEN the reports screen SHALL read the periods from `periodosGlobales` table (filtered by the active ciclo escolar) and display period selectors matching the configured period names and count

2.8 WHEN a teacher has configured any period type in Centro de Configuración THEN the heatmap screen SHALL read the periods from `periodosGlobales` table and display period selectors matching the configured period names and count, and SHALL determine the active period based on the current date relative to the configured `fechaInicio`/`fechaFin` ranges

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a grade is saved with all 4 correct arguments (studentId, evaluationId, temaId, valor) THEN the system SHALL CONTINUE TO store the calificación record correctly and update the gradesMap optimistically

3.2 WHEN the grupo filter is applied without an asignatura filter THEN the system SHALL CONTINUE TO load all temas for the grupo and display all evaluations

3.3 WHEN a calificación value is classified by color THEN the system SHALL CONTINUE TO apply the logic: verde if value >= umbral_verde, amarillo if value >= umbral_amarillo, rojo otherwise, neutro if null

3.4 WHEN no periods are configured in `periodosGlobales` (empty table or no matching ciclo escolar) THEN the system SHALL CONTINUE TO fall back to the default 5-bimestre system to avoid breaking existing installations that haven't configured periods yet

3.5 WHEN the heatmap loads data for a selected period and materia THEN the system SHALL CONTINUE TO display the correct matriz of alumnos × conceptos with color classification

3.6 WHEN observaciones are saved in reportes or heatmap THEN the system SHALL CONTINUE TO persist them by the selected period identifier and retrieve them correctly when the same period is selected again

3.7 WHEN evaluations are filtered by periodo in reportesService THEN the system SHALL CONTINUE TO match evaluations using the periodo identifier (whether numeric or string comparison with periodoId)
