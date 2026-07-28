# Bugfixes Reportes & Spreadsheet — Diseño

## Overview

Este documento formaliza los 4 bugs críticos de integridad de datos que afectan los módulos de calificaciones-spreadsheet, reportes y mapa de calor. Los bugs causan corrupción de datos (`temaId: undefined`), filtro inoperativo (type mismatch number vs string), inconsistencia visual potencial (umbrales divergentes) y sistema de periodos hardcodeado (5 bimestres fijos ignorando configuración dinámica). El enfoque de corrección es quirúrgico: cada fix aborda exactamente la condición de fallo sin alterar comportamientos existentes que funcionan correctamente.

## Glossary

- **Bug_Condition (C)**: Condición que desencadena cada bug — el conjunto de inputs que producen comportamiento incorrecto
- **Property (P)**: Comportamiento correcto esperado cuando se cumple la condición de bug
- **Preservation**: Comportamientos existentes que NO deben cambiar tras aplicar el fix
- **CalificacionesCell**: Componente en `src/components/grades/CalificacionesCell.jsx` que renderiza y edita una celda del spreadsheet
- **useCalificacionesSpreadsheet**: Hook en `src/hooks/useCalificacionesSpreadsheet.js` que encapsula filtros, datos y guardado
- **heatmapService**: Servicio en `src/services/heatmapService.js` que genera la matriz del mapa de calor
- **calificacionesSpreadsheetService**: Servicio en `src/services/calificacionesSpreadsheetService.js` que provee queries, umbrales y guardado
- **ponderacionService**: Servicio en `src/services/ponderacionService.js` que gestiona áreas, ponderaciones y umbrales del semáforo
- **periodosGlobales**: Tabla Dexie que almacena periodos configurados dinámicamente (cicloEscolarId, nombre, fechaInicio, fechaFin)
- **getBimestreActivo()**: Función duplicada en `useReportes.js` y `useHeatmap.js` que calcula bimestre con mapeo fijo de mes→bimestre

## Bug Details

### Bug 1: temaId undefined al guardar calificaciones

El bug se manifiesta cuando un maestro edita una celda en el spreadsheet de calificaciones y guarda un valor. `CalificacionesCell.handleSave()` invoca `onSave(studentId, evaluationId, parsed)` con 3 argumentos, pero `saveGrade` en el hook espera `(studentId, evaluationId, temaId, valor)` — 4 argumentos. El tercer argumento (`parsed`, el valor numérico) se asigna a `temaId`, y `valor` queda como `undefined`.

**Formal Specification:**
```
FUNCTION isBugCondition_Bug1(input)
  INPUT: input of type { action: 'saveGrade', source: 'CalificacionesCell' }
  OUTPUT: boolean
  
  RETURN input.source === 'CalificacionesCell'
         AND CalificacionesCell.onSave IS CALLED WITH (studentId, evaluationId, valor)
         AND CalificacionesCell DOES NOT HAVE temaId prop
         AND saveGrade EXPECTS (studentId, evaluationId, temaId, valor)
END FUNCTION
```

### Bug 2: Filtro de asignatura inoperativo por type mismatch

El bug se manifiesta cuando el maestro selecciona una asignatura en el filtro del spreadsheet. Las opciones se construyen con `String(a.id)` (string), pero la query Dexie compara `t.asignaturaId === filters.asignaturaId` donde `t.asignaturaId` es un número (autoincrement FK). La comparación estricta `===` entre number y string siempre retorna false.

**Formal Specification:**
```
FUNCTION isBugCondition_Bug2(input)
  INPUT: input of type { filterName: string, filterValue: string }
  OUTPUT: boolean
  
  RETURN input.filterName === 'asignaturaId'
         AND input.filterValue !== ''
         AND typeof(input.filterValue) === 'string'
         AND typeof(tema.asignaturaId) === 'number'
         AND (input.filterValue === String(tema.asignaturaId)) // semantically equal
         AND (input.filterValue !== tema.asignaturaId)          // but strict !== fails
END FUNCTION
```

### Bug 3: Umbrales potencialmente inconsistentes entre heatmap y spreadsheet

El heatmapService importa `getUmbrales` desde `ponderacionService.js`, mientras que el spreadsheet usa `getUmbralesColor` desde `calificacionesSpreadsheetService.js`. Ambas leen de la misma tabla (`configuracion`) con las mismas claves (`umbral_verde`, `umbral_amarillo`) y los mismos defaults (8, 6). Actualmente son equivalentes, pero la duplicación crea un riesgo de divergencia si cualquiera de las dos fuentes se modifica independientemente.

**Formal Specification:**
```
FUNCTION isBugCondition_Bug3(input)
  INPUT: input of type { valor: number, context: 'heatmap' | 'spreadsheet' }
  OUTPUT: boolean
  
  LET umbralesHeatmap = ponderacionService.getUmbrales()
  LET umbralesSpreadsheet = calificacionesSpreadsheetService.getUmbralesColor()
  
  RETURN clasificarSemaforo(input.valor, umbralesHeatmap)
         !== getColorForValue(input.valor, umbralesSpreadsheet)
END FUNCTION
```

### Bug 4: Sistema de periodos hardcodeado a 5 bimestres

Los hooks `useReportes` y `useHeatmap` definen cada uno su propia función `getBimestreActivo()` con un mapeo fijo de mes→bimestre (1-5) y los componentes de UI muestran siempre "Bimestre 1" a "Bimestre 5". Esto ignora completamente los periodos configurados en `periodosGlobales` (trimestres, semestres, etc.) que el maestro define en Centro de Configuración.

**Formal Specification:**
```
FUNCTION isBugCondition_Bug4(input)
  INPUT: input of type { screen: 'reportes' | 'heatmap', cicloEscolarActivo: string }
  OUTPUT: boolean
  
  LET periodos = db.periodosGlobales.where('cicloEscolarId').equals(input.cicloEscolarActivo)
  
  RETURN periodos.length > 0
         AND (periodos.length !== 5
              OR periodos.some(p => !p.nombre.startsWith('Bimestre')))
         AND screen SHOWS hardcoded ['Bimestre 1', ..., 'Bimestre 5']
END FUNCTION
```

### Examples

- **Bug 1**: Maestro edita celda con valor 8.5 → se almacena `{ estudianteId: "abc", evaluacionId: "xyz", temaId: 8.5, valor: undefined }` en lugar de `{ ..., temaId: "tema1", valor: 8.5 }`
- **Bug 2**: Maestro selecciona "Matemáticas" (id: "3" como string) → query busca `t.asignaturaId === "3"` pero la DB tiene `t.asignaturaId = 3` (number) → 0 resultados
- **Bug 3**: Mismo valor 7.5 podría mostrar "amarillo" en spreadsheet pero "verde" en heatmap si alguien modifica una de las dos funciones de lectura de umbrales
- **Bug 4**: Maestro configura 3 trimestres en Centro de Configuración → pantalla de reportes sigue mostrando selector "Bimestre 1" a "Bimestre 5"

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- El guardado de calificaciones con los 4 argumentos correctos (post-fix) debe seguir almacenando registros correctamente y actualizar `gradesMap` optimísticamente
- El filtro de grupo (sin filtro de asignatura) debe seguir cargando todos los temas del grupo
- La clasificación de color debe seguir aplicando la lógica: verde si `valor >= umbral_verde`, amarillo si `valor >= umbral_amarillo`, rojo en caso contrario, neutro/gris si null
- Cuando no hay periodos configurados en `periodosGlobales` (tabla vacía o sin ciclo activo), el sistema debe mantener el fallback a 5 bimestres para no romper instalaciones existentes
- La carga de datos del heatmap para un periodo y materia seleccionados debe seguir mostrando la matriz correcta
- Las observaciones guardadas por periodo deben seguir persistiéndose y recuperándose correctamente
- El filtrado de evaluaciones por periodo en reportesService debe seguir funcionando con el identificador de periodo

**Scope:**
Todas las operaciones que NO involucran las condiciones de bug deben permanecer completamente inalteradas:
- Operaciones de mouse click en celdas del spreadsheet
- Navegación entre pantallas
- Exportación a PDF
- Registro de asistencia y conducta
- Funcionalidad del calendario

## Hypothesized Root Cause

### Bug 1: Argumento faltante en onSave

1. **CalificacionesCell no recibe temaId como prop**: El componente no tiene la información del tema, por lo que no puede pasarlo en el callback
2. **Signature mismatch**: `CalificacionesCell.handleSave()` llama `onSave(studentId, evaluationId, parsed)` pero el handler real espera `(studentId, evaluationId, temaId, valor)`
3. **CalificacionesTable no pasa temaId**: El componente padre renderiza `CalificacionesCell` sin prop `temaId` — cada celda está asociada a una evaluación que ya tiene un `temaId` implícito en la relación `evaluaciones.temaId`

### Bug 2: Coerción de tipos en filtro

1. **Origen del string**: En `loadFilterOptions`, las asignaturas se mapean con `{ id: String(a.id), ... }`, convirtiendo el autoincrement numérico a string
2. **Query sin coerción**: En la query Dexie `.and(t => t.asignaturaId === filters.asignaturaId)`, se compara el campo numérico de la DB contra el string del filtro con `===`
3. **Mismo patrón en getFilteredSpreadsheetData**: La función del servicio repite `t.asignaturaId === asignaturaId` sin convertir tipos

### Bug 3: Duplicación de fuente de umbrales

1. **Dos funciones equivalentes pero independientes**: `ponderacionService.getUmbrales()` y `calificacionesSpreadsheetService.getUmbralesColor()` leen las mismas claves
2. **Sin single source of truth**: No hay una función canónica compartida — cada servicio define su propia lectura
3. **Riesgo latente**: Si alguien modifica defaults o claves en un servicio sin actualizar el otro, los colores divergen

### Bug 4: Función getBimestreActivo hardcodeada

1. **Lógica duplicada y fija**: `getBimestreActivo()` existe en 3 lugares con mapeo estático de mes→bimestre (1-5)
2. **No consulta periodosGlobales**: Ignora por completo la tabla de periodos dinámicos
3. **UI hardcodeada**: Los componentes de reportes y heatmap renderizan siempre 5 opciones fijas de "Bimestre N"

## Correctness Properties

Property 1: Bug Condition — temaId se almacena correctamente al guardar desde CalificacionesCell

_For any_ input donde un maestro guarda una calificación desde CalificacionesCell (doble clic → editar → Enter/blur), la función `saveGrade` SHALL recibir los 4 argumentos correctos `(studentId, evaluationId, temaId, valor)` y el registro en la tabla `calificaciones` SHALL tener `temaId` apuntando al tema real de la evaluación, y `valor` conteniendo el número ingresado.

**Validates: Requirements 2.1, 2.2**

Property 2: Bug Condition — Filtro de asignatura retorna temas correctos

_For any_ input donde `filters.asignaturaId` es un string no vacío y existen temas cuyo `asignaturaId` numérico coincide semánticamente (`Number(filters.asignaturaId) === tema.asignaturaId`), la query de filtrado SHALL retornar todos esos temas (no un array vacío).

**Validates: Requirements 2.3, 2.4**

Property 3: Bug Condition — Clasificación de color es consistente entre heatmap y spreadsheet

_For any_ valor numérico en [0, 10], la clasificación de color producida por `heatmapService.clasificarSemaforo(valor, umbrales)` SHALL ser equivalente a la producida por `calificacionesSpreadsheetService.getColorForValue(valor, umbrales)` cuando ambos usan los mismos umbrales.

**Validates: Requirements 2.5, 2.6**

Property 4: Bug Condition — Periodos dinámicos se muestran cuando están configurados

_For any_ pantalla de reportes o heatmap, cuando existen periodos en `periodosGlobales` para el ciclo escolar activo, la UI SHALL mostrar esos periodos (con sus nombres y cantidad real) en lugar del selector hardcodeado de 5 bimestres, y SHALL determinar el periodo activo basándose en las fechas configuradas.

**Validates: Requirements 2.7, 2.8**

Property 5: Preservation — Comportamiento sin periodos configurados

_For any_ input donde la tabla `periodosGlobales` está vacía o no tiene registros para el ciclo activo, el sistema SHALL mantener el fallback a 5 bimestres con el mapeo fijo de mes→bimestre, preservando el comportamiento actual para instalaciones que no han configurado periodos.

**Validates: Requirements 3.4**

Property 6: Preservation — Guardado correcto post-fix y filtros sin asignatura

_For any_ operación de guardado con los 4 argumentos correctos, el sistema SHALL almacenar el registro correctamente y actualizar gradesMap optimísticamente. Para filtros sin asignatura seleccionada, todos los temas del grupo deben cargarse.

**Validates: Requirements 3.1, 3.2, 3.3**

## Fix Implementation

### Changes Required

#### Bug 1: Fix temaId en CalificacionesCell

**File**: `src/components/grades/CalificacionesCell.jsx`

**Specific Changes**:
1. **Agregar prop `temaId`**: El componente debe recibir `temaId` como prop requerida
2. **Pasar `temaId` en onSave**: Cambiar `onSave(studentId, evaluationId, parsed)` → `onSave(studentId, evaluationId, temaId, parsed)`
3. **Actualizar PropTypes**: Agregar `temaId: PropTypes.string.isRequired`

**File**: `src/components/grades/CalificacionesTable.jsx`

**Specific Changes**:
1. **Pasar `temaId` a CalificacionesCell**: Cada evaluación tiene `evaluation.temaId`, pasarlo como prop `temaId={evaluation.temaId}`

#### Bug 2: Fix type mismatch en filtro de asignatura

**File**: `src/hooks/useCalificacionesSpreadsheet.js`

**Specific Changes**:
1. **Coerción en query de temas**: Cambiar `.and(t => t.asignaturaId === filters.asignaturaId)` → `.and(t => String(t.asignaturaId) === filters.asignaturaId)` (o alternativamente `Number(filters.asignaturaId)` en el lado del filtro)

**File**: `src/services/calificacionesSpreadsheetService.js`

**Specific Changes**:
1. **Coerción en getFilteredSpreadsheetData**: Cambiar `.and(t => t.asignaturaId === asignaturaId)` → `.and(t => String(t.asignaturaId) === asignaturaId)`

#### Bug 3: Unificar fuente de umbrales

**File**: `src/services/heatmapService.js`

**Specific Changes**:
1. **Reemplazar import**: Cambiar `import { getUmbrales } from './ponderacionService.js'` → `import { getUmbralesColor } from './calificacionesSpreadsheetService.js'`
2. **Actualizar llamada**: Cambiar `const umbrales = await getUmbrales()` → `const umbrales = await getUmbralesColor()`
3. **Alternativa**: Crear una función canónica `getUmbralesConfig()` en un módulo compartido y hacer que ambos servicios la importen

#### Bug 4: Periodos dinámicos en reportes y heatmap

**File**: `src/hooks/useReportes.js`

**Specific Changes**:
1. **Cargar periodos desde DB**: Agregar efecto que cargue `db.periodosGlobales` filtrado por ciclo escolar activo
2. **Reemplazar getBimestreActivo**: Si hay periodos configurados, determinar el activo por comparación de fecha actual con rangos `fechaInicio`/`fechaFin`; si no hay periodos, mantener fallback a `getBimestreActivo()`
3. **Exponer opciones de periodo**: Retornar `periodosOptions` en lugar de asumir 5 bimestres fijos
4. **Renombrar estado**: Considerar renombrar `bimestre` → `periodoId` para reflejar la naturaleza genérica

**File**: `src/hooks/useHeatmap.js`

**Specific Changes**:
1. **Mismos cambios que useReportes**: Cargar periodos dinámicos, fallback, exponer opciones
2. **Eliminar getBimestreActivo duplicada**: Mover la lógica de fallback a un util compartido

**Files UI** (componentes de reportes y heatmap que renderizan el selector de periodo):

**Specific Changes**:
1. **Selector dinámico**: Usar `periodosOptions` del hook para renderizar las opciones en lugar de hardcodear "Bimestre 1-5"

## Testing Strategy

### Validation Approach

La estrategia de testing sigue un enfoque de dos fases: primero, evidenciar contraejemplos que demuestren los bugs sobre código sin corregir, luego verificar que el fix funciona y preserva el comportamiento existente.

### Exploratory Bug Condition Checking

**Goal**: Demostrar los bugs ANTES de implementar el fix. Confirmar o refutar el análisis de root cause.

**Test Plan**: Escribir tests que simulen las condiciones de cada bug y verificar que efectivamente fallan en el código actual.

**Test Cases**:
1. **Bug 1 — Guardado sin temaId**: Simular el flujo de `CalificacionesCell.handleSave()` → verificar que `onSave` se llama con solo 3 args (falla en código sin fix)
2. **Bug 2 — Filtro retorna vacío**: Crear temas con `asignaturaId: 3` (number) y filtrar con `asignaturaId: "3"` (string) → verificar que retorna 0 resultados
3. **Bug 3 — Umbrales divergentes**: Modificar uno de los servicios mock y verificar que producen clasificaciones diferentes para el mismo valor
4. **Bug 4 — Periodos ignorados**: Insertar periodos de trimestre en `periodosGlobales` y verificar que `getBimestreActivo()` sigue retornando 1-5

**Expected Counterexamples**:
- Bug 1: `saveGrade` recibe `(studentId, evaluationId, 8.5, undefined)` — temaId=8.5, valor=undefined
- Bug 2: Query con `.and(t => t.asignaturaId === "3")` retorna `[]` cuando DB tiene `asignaturaId: 3`
- Bug 4: `getBimestreActivo()` retorna `2` en octubre sin importar que hay trimestres configurados

### Fix Checking

**Goal**: Verificar que para todos los inputs donde la condición de bug se cumple, la función corregida produce el comportamiento esperado.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition_Bug1(input) DO
  result := CalificacionesCell_fixed.handleSave(input)
  ASSERT onSave WAS CALLED WITH (studentId, evaluationId, temaId, valor)
  ASSERT temaId IS valid string (not a number, not undefined)
  ASSERT valor IS number in [0, 10]
END FOR

FOR ALL input WHERE isBugCondition_Bug2(input) DO
  result := getFilteredSpreadsheetData_fixed({ asignaturaId: String(numericId) })
  ASSERT result.length > 0 WHEN temas with that asignaturaId exist
END FOR

FOR ALL input WHERE isBugCondition_Bug3(input) DO
  result_heatmap := clasificarSemaforo_fixed(input.valor, umbrales)
  result_spreadsheet := getColorForValue(input.valor, umbrales)
  ASSERT equivalentColor(result_heatmap, result_spreadsheet)
END FOR

FOR ALL input WHERE isBugCondition_Bug4(input) DO
  periodos := loadPeriodos_fixed(input.cicloEscolarId)
  ASSERT periodos.length === periodosGlobales.count
  ASSERT periodos.names === periodosGlobales.nombres
  ASSERT activePeriodo IS determined by current date within fecha ranges
END FOR
```

### Preservation Checking

**Goal**: Verificar que para todos los inputs donde la condición de bug NO se cumple, la función corregida produce el mismo resultado que la original.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition_Bug1(input) DO
  // Guardado con argumentos correctos desde otro origen
  ASSERT saveOrUpdateGrade_original(input) = saveOrUpdateGrade_fixed(input)
END FOR

FOR ALL input WHERE NOT isBugCondition_Bug2(input) DO
  // Filtro sin asignatura seleccionada o con grupo solamente
  ASSERT getFilteredSpreadsheetData_original(input) = getFilteredSpreadsheetData_fixed(input)
END FOR

FOR ALL input WHERE NOT isBugCondition_Bug4(input) DO
  // Sin periodos configurados → fallback a 5 bimestres
  ASSERT getBimestreActivo_original() = getPeriodoActivo_fixed(emptyPeriodos)
END FOR
```

**Testing Approach**: Property-based testing con fast-check es recomendado para preservation checking porque:
- Genera automáticamente muchas combinaciones de inputs (valores numéricos, IDs, fechas)
- Detecta edge cases que tests manuales podrían omitir (e.g., `asignaturaId: 0`, valor exactamente en el umbral)
- Proporciona garantías fuertes de que el comportamiento no cambia para inputs que no están en la condición de bug

**Test Plan**: Observar comportamiento en código sin fix para operaciones que no son afectadas por los bugs, luego escribir property-based tests que capturen ese comportamiento.

**Test Cases**:
1. **Preservation — saveOrUpdateGrade con temaId correcto**: Verificar que guardar con 4 args correctos sigue funcionando idénticamente
2. **Preservation — filtro sin asignatura**: Verificar que sin filtro de asignatura se cargan todos los temas del grupo
3. **Preservation — clasificación de color para valores extremos**: Verificar que null→neutro, 10→verde, 0→rojo sigue siendo correcto
4. **Preservation — fallback a bimestres sin configuración**: Verificar que con periodosGlobales vacío el mapeo mes→bimestre se mantiene

### Unit Tests

- Test que `CalificacionesCell` pase `temaId` correcto en `onSave` callback
- Test que la coerción de tipos en el filtro de asignatura funcione para IDs numéricos convertidos a string
- Test que `getUmbralesColor()` y `getUmbrales()` retornen los mismos valores dados los mismos datos en configuracion
- Test que `getPeriodoActivo()` retorne el periodo correcto basado en fecha actual y rangos configurados
- Test que el fallback funcione cuando `periodosGlobales` está vacío

### Property-Based Tests

- Generar valores aleatorios en [0, 10] y verificar que `clasificarSemaforo` y `getColorForValue` producen resultado equivalente con mismos umbrales
- Generar IDs numéricos aleatorios y verificar que `String(id)` comparado con coerción siempre matchea
- Generar fechas aleatorias dentro de un ciclo escolar y verificar que `getPeriodoActivo` retorna el periodo cuyo rango contiene esa fecha
- Generar estados de `periodosGlobales` (vacío, 1 periodo, 3 trimestres, 5 bimestres, 2 semestres) y verificar que la UI muestra la cantidad correcta de opciones

### Integration Tests

- Test de flujo completo: editar celda → guardar → verificar registro en DB con temaId correcto
- Test de filtro: seleccionar asignatura → verificar que temas y evaluaciones se filtran correctamente
- Test de consistencia visual: verificar que la misma calificación muestra el mismo color en heatmap y spreadsheet
- Test de periodos dinámicos: configurar trimestres → verificar que reportes y heatmap muestran 3 opciones con nombres correctos
