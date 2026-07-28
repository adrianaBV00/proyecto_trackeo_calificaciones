# Implementation Plan

## Overview

This plan fixes 4 critical data integrity bugs in the calificaciones-spreadsheet, reportes, and heatmap modules. The approach follows the bug condition methodology: first write exploration tests to confirm bugs exist (expected to FAIL), then write preservation tests to capture correct existing behavior (expected to PASS), implement the fixes, and verify all tests pass.

## Tasks

- [x] 1. Write bug condition exploration tests
  - **Property 1: Bug Condition** - temaId undefined, filtro inoperativo, umbrales inconsistentes y periodos hardcodeados
  - **CRITICAL**: These tests MUST FAIL on unfixed code - failure confirms the bugs exist
  - **DO NOT attempt to fix the tests or the code when they fail**
  - **NOTE**: These tests encode the expected behavior - they will validate the fixes when they pass after implementation
  - **GOAL**: Surface counterexamples that demonstrate each bug exists
  - **Scoped PBT Approach**: Scope properties to concrete failing cases for each bug
  - Test 1a (Bug 1): Simulate `CalificacionesCell.handleSave()` callback — assert `onSave` is called with 4 arguments `(studentId, evaluationId, temaId, valor)` where `temaId` is a valid string ID and `valor` is the numeric grade. On unfixed code, `onSave` is called with only 3 args `(studentId, evaluationId, valor)` so `temaId` receives the numeric value and `valor` is undefined.
  - Test 1b (Bug 2): Create temas with `asignaturaId: 3` (number) in mock DB, filter with `filters.asignaturaId = "3"` (string) — assert filtered results contain matching temas. On unfixed code, strict `===` between number and string returns false → 0 results.
  - Test 1c (Bug 3): For any valor in [0, 10], assert `clasificarSemaforo(valor, umbrales)` from heatmapService produces equivalent color to `getColorForValue(valor, umbrales)` from spreadsheetService when using same umbrales source. On unfixed code, divergent sources could produce different results.
  - Test 1d (Bug 4): Insert 3 trimestre periods in `periodosGlobales` for active ciclo escolar — assert `getPeriodoActivo()` returns a periodo from the configured set. On unfixed code, `getBimestreActivo()` ignores `periodosGlobales` and returns hardcoded 1-5 mapping.
  - Run tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests FAIL (this is correct - it proves the bugs exist)
  - Document counterexamples: Bug1: `saveGrade` receives `(id, evalId, 8.5, undefined)`. Bug2: query returns `[]` for `asignaturaId === "3"` vs DB `3`. Bug4: `getBimestreActivo()` returns `2` ignoring trimestres.
  - Mark task complete when tests are written, run, and failures are documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Comportamiento existente sin condición de bug
  - **IMPORTANT**: Follow observation-first methodology
  - **IMPORTANT**: Write these property-based tests BEFORE implementing the fix
  - Observe on UNFIXED code: `saveGrade(studentId, evalId, temaId, valor)` with all 4 correct args stores record correctly and updates gradesMap
  - Observe on UNFIXED code: without asignatura filter, all temas for the grupo load correctly
  - Observe on UNFIXED code: color classification logic — null→neutro, valor>=umbral_verde→verde, valor>=umbral_amarillo→amarillo, else→rojo
  - Observe on UNFIXED code: with empty `periodosGlobales`, `getBimestreActivo()` returns valid bimestre 1-5 based on month mapping
  - Write property-based tests with fast-check:
    - Property 2a: For all `(studentId, evalId, temaId, valor)` with valid types, `saveOrUpdateGrade` stores correctly and returns the record
    - Property 2b: For all grupo filters without asignatura, `getFilteredSpreadsheetData` returns all temas of that grupo
    - Property 2c: For all `valor` in [0, 10] ∪ {null}, color classification produces: null→'neutro', val>=umbralVerde→'verde', val>=umbralAmarillo→'amarillo', else→'rojo'
    - Property 2d: With empty `periodosGlobales`, fallback returns bimestre in range [1, 5] based on current month
  - Run tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 3. Fix Bug 1: temaId undefined al guardar desde CalificacionesCell

  - [x] 3.1 Pass temaId prop from CalificacionesTable to CalificacionesCell
    - In `src/components/grades/CalificacionesTable.jsx`, pass `temaId={evaluation.temaId}` as prop to each `<CalificacionesCell>` instance
    - _Bug_Condition: isBugCondition_Bug1 — CalificacionesCell.onSave called with 3 args instead of 4_
    - _Expected_Behavior: Each CalificacionesCell receives the temaId of its evaluation_
    - _Preservation: Existing rendering and click behavior unchanged_
    - _Requirements: 2.1_

  - [x] 3.2 Update CalificacionesCell to include temaId in onSave callback
    - In `src/components/grades/CalificacionesCell.jsx`, change `onSave(studentId, evaluationId, parsed)` → `onSave(studentId, evaluationId, temaId, parsed)`
    - Add `temaId` to PropTypes as `PropTypes.string.isRequired`
    - Destructure `temaId` from props
    - _Bug_Condition: handleSave passes parsed value as third arg where temaId is expected_
    - _Expected_Behavior: onSave(studentId, evaluationId, temaId, valor) with correct types_
    - _Preservation: All other cell behavior (editing, display, click) unchanged_
    - _Requirements: 2.1, 2.2_

- [x] 4. Fix Bug 2: Filtro de asignatura inoperativo por type mismatch

  - [x] 4.1 Fix type coercion in useCalificacionesSpreadsheet hook
    - In `src/hooks/useCalificacionesSpreadsheet.js`, change `.and(t => t.asignaturaId === filters.asignaturaId)` → `.and(t => String(t.asignaturaId) === filters.asignaturaId)`
    - This ensures the numeric DB field is compared as string against the string filter value
    - _Bug_Condition: isBugCondition_Bug2 — typeof(filterValue) === 'string' AND typeof(tema.asignaturaId) === 'number'_
    - _Expected_Behavior: Filter matches temas whose asignaturaId equals the filter semantically_
    - _Preservation: Behavior without asignatura filter unchanged (all temas load)_
    - _Requirements: 2.3, 2.4_

  - [x] 4.2 Fix type coercion in calificacionesSpreadsheetService
    - In `src/services/calificacionesSpreadsheetService.js`, change `.and(t => t.asignaturaId === asignaturaId)` → `.and(t => String(t.asignaturaId) === asignaturaId)`
    - _Bug_Condition: Same type mismatch in service layer query_
    - _Expected_Behavior: getFilteredSpreadsheetData returns matching temas for string asignaturaId_
    - _Preservation: Queries without asignatura filter remain unchanged_
    - _Requirements: 2.3, 2.4_

- [x] 5. Fix Bug 3: Unificar fuente de umbrales entre heatmap y spreadsheet

  - [x] 5.1 Refactor heatmapService to use shared umbrales source
    - In `src/services/heatmapService.js`, replace `import { getUmbrales } from './ponderacionService.js'` with `import { getUmbralesColor } from './calificacionesSpreadsheetService.js'`
    - Update all calls from `getUmbrales()` → `getUmbralesColor()` to ensure single source of truth
    - Alternatively, extract a canonical `getUmbralesConfig()` to a shared utility if cleaner
    - _Bug_Condition: isBugCondition_Bug3 — two independent functions reading same keys could diverge_
    - _Expected_Behavior: clasificarSemaforo and getColorForValue produce identical results for same valor_
    - _Preservation: Color classification logic (verde >= umbral_verde, amarillo >= umbral_amarillo, rojo) unchanged_
    - _Requirements: 2.5, 2.6_

- [x] 6. Fix Bug 4: Periodos dinámicos en reportes y heatmap

  - [x] 6.1 Create shared utility for dynamic period loading
    - Create or update a shared utility (e.g., `src/hooks/usePeriodos.js` or `src/services/periodosService.js`) that:
      - Loads `periodosGlobales` filtered by active ciclo escolar
      - Determines active period by comparing current date with `fechaInicio`/`fechaFin` ranges
      - Falls back to 5-bimestre mapping when no periods are configured
    - _Bug_Condition: isBugCondition_Bug4 — periodosGlobales has entries but system ignores them_
    - _Expected_Behavior: Returns configured periods when available, fallback to 5 bimestres otherwise_
    - _Preservation: With empty periodosGlobales, behavior identical to current getBimestreActivo()_
    - _Requirements: 2.7, 2.8, 3.4_

  - [x] 6.2 Update useReportes to use dynamic periods
    - In `src/hooks/useReportes.js`, replace hardcoded `getBimestreActivo()` with the shared utility
    - Expose `periodosOptions` (dynamic list of period names/IDs) instead of hardcoded 5
    - Keep fallback to current behavior when `periodosGlobales` is empty
    - _Bug_Condition: useReportes uses fixed month→bimestre mapping ignoring periodosGlobales_
    - _Expected_Behavior: Reportes screen shows configured periods from DB_
    - _Preservation: Without configured periods, fallback to 5 bimestres_
    - _Requirements: 2.7, 3.4_

  - [x] 6.3 Update useHeatmap to use dynamic periods
    - In `src/hooks/useHeatmap.js`, replace hardcoded `getBimestreActivo()` with the shared utility
    - Expose `periodosOptions` and active period based on date ranges
    - Keep fallback to current behavior when `periodosGlobales` is empty
    - _Bug_Condition: useHeatmap uses fixed month→bimestre mapping ignoring periodosGlobales_
    - _Expected_Behavior: Heatmap screen shows configured periods from DB_
    - _Preservation: Without configured periods, fallback to 5 bimestres_
    - _Requirements: 2.8, 3.4_

  - [x] 6.4 Update UI components to render dynamic period selectors
    - Update reportes and heatmap screen components to use `periodosOptions` from their respective hooks
    - Replace hardcoded "Bimestre 1" through "Bimestre 5" selectors with dynamic options
    - _Bug_Condition: UI renders fixed 5 bimestres regardless of configuration_
    - _Expected_Behavior: UI renders period names and count matching periodosGlobales_
    - _Preservation: With no configured periods, UI still shows 5 bimestres (fallback)_
    - _Requirements: 2.7, 2.8, 3.4_

- [x] 7. Verify bug condition exploration tests now pass

  - [x] 7.1 Verify Bug 1 exploration test passes
    - **Property 1: Expected Behavior** - temaId se almacena correctamente
    - **IMPORTANT**: Re-run the SAME test from task 1 (test 1a) - do NOT write a new test
    - The test from task 1 encodes the expected behavior for Bug 1
    - Run bug condition exploration test for Bug 1
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.1, 2.2_

  - [x] 7.2 Verify Bug 2 exploration test passes
    - **Property 1: Expected Behavior** - Filtro de asignatura retorna temas correctos
    - **IMPORTANT**: Re-run the SAME test from task 1 (test 1b) - do NOT write a new test
    - Run bug condition exploration test for Bug 2
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.3, 2.4_

  - [x] 7.3 Verify Bug 3 exploration test passes
    - **Property 1: Expected Behavior** - Umbrales consistentes entre heatmap y spreadsheet
    - **IMPORTANT**: Re-run the SAME test from task 1 (test 1c) - do NOT write a new test
    - Run bug condition exploration test for Bug 3
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.5, 2.6_

  - [x] 7.4 Verify Bug 4 exploration test passes
    - **Property 1: Expected Behavior** - Periodos dinámicos se muestran correctamente
    - **IMPORTANT**: Re-run the SAME test from task 1 (test 1d) - do NOT write a new test
    - Run bug condition exploration test for Bug 4
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.7, 2.8_

- [x] 8. Verify preservation tests still pass

  - [x] 8.1 Verify all preservation property tests pass after fixes
    - **Property 2: Preservation** - Comportamiento existente sin condición de bug
    - **IMPORTANT**: Re-run the SAME tests from task 2 - do NOT write new tests
    - Run all preservation property tests (2a, 2b, 2c, 2d)
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - Confirm: saveGrade with correct args still works, filters without asignatura still load all temas, color classification logic unchanged, fallback to 5 bimestres with empty periodosGlobales still works
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 9. Checkpoint - Ensure all tests pass
  - Run full test suite with `npm test`
  - Ensure all exploration tests (Bug 1-4) pass after fixes
  - Ensure all preservation property tests pass (no regressions)
  - Ensure no lint errors with `npm run lint`
  - Ask the user if questions arise


## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3.1", "4.1", "4.2", "5.1", "6.1"] },
    { "id": 2, "tasks": ["3.2", "6.2", "6.3"] },
    { "id": 3, "tasks": ["6.4"] },
    { "id": 4, "tasks": ["7.1", "7.2", "7.3", "7.4", "8.1"] },
    { "id": 5, "tasks": ["9"] }
  ]
}
```

## Notes

- Tests use Vitest + fast-check (property-based testing) as per project stack
- Exploration tests (task 1) are expected to FAIL on unfixed code — this confirms bugs exist
- Preservation tests (task 2) are expected to PASS on unfixed code — this captures baseline behavior
- After all fixes (tasks 3-6), exploration tests should PASS and preservation tests should still PASS
- The fallback to 5 bimestres (Bug 4) is critical for existing installations without period configuration
- Type coercion fix (Bug 2) uses `String()` conversion to match how filter options are built with `String(a.id)`
