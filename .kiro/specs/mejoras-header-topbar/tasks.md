# Implementation Plan: Mejoras Header/TopBar

## Overview

Transformar el componente TopBar monolítico en un hub de productividad compuesto por sub-componentes especializados. Se crean custom hooks por dominio, se implementa layout responsive por composición (mobile vs desktop), y se integran: saludo personalizado, selector de grupo, búsqueda global, centro de notificaciones, breadcrumbs, progreso diario y avatar del docente.

## Tasks

- [ ] 1. Crear hooks base y utilidades del TopBar
  - [ ] 1.1 Crear hook useViewport para detección de viewport
    - Crear `src/hooks/useViewport.js` que use `window.matchMedia('(max-width: 768px)')` con listener de cambios
    - Retornar `{ isMobile: boolean }`
    - _Requirements: 1.1, 5.1, 5.5_

  - [ ] 1.2 Crear hook useGreeting con lógica de saludo
    - Crear `src/hooks/useGreeting.js` con funciones puras `getGreetingPrefix(hour)` y `truncarNombre(nombre, max)`
    - Implementar franjas horarias: 5–11 → "Buenos días", 12–18 → "Buenas tardes", 19–4 → "Buenas noches"
    - Leer nombre del docente desde localStorage (`trackeo_teacherProfile`)
    - Implementar timer para actualizar saludo al cruzar franja horaria (max 60s)
    - Exportar funciones puras para testing
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6_

  - [ ]* 1.3 Write property tests for useGreeting (Properties 1 & 2)
    - **Property 1: Time-based greeting mapping** — Para cualquier hora [0–23], verificar que la función retorna el saludo correcto sin gaps ni overlaps
    - **Property 2: Name truncation preserves meaning** — Para cualquier string, verificar truncamiento a 15 chars con "…" o fallback "Profe"
    - **Validates: Requirements 1.2, 1.3, 1.4, 1.5**

  - [ ] 1.4 Crear hook useTeacherProfile
    - Crear `src/hooks/useTeacherProfile.js` que lea de localStorage
    - Implementar función `extractInitials(name)`: primer letra de las dos primeras palabras, uppercase; fallback "DC"
    - Retornar `{ name, photoUrl, initials }`
    - Exportar `extractInitials` para testing
    - _Requirements: 7.1, 7.2, 7.3_

  - [ ]* 1.5 Write property test for useTeacherProfile (Property 12)
    - **Property 12: Avatar initials extraction** — Para cualquier nombre, verificar extracción correcta de iniciales; fallback "DC" para null/vacío
    - **Validates: Requirements 7.2, 7.3**

  - [ ] 1.6 Crear hook useBreadcrumbs
    - Crear `src/hooks/useBreadcrumbs.js` usando `useLocation()` de React Router
    - Implementar `ROUTE_MAP` con las rutas del diseño y función `buildBreadcrumbs(path)`
    - Retornar `{ segments: Array<{label, path, isLast}> }`
    - Exportar `buildBreadcrumbs` para testing
    - _Requirements: 5.2, 5.3, 5.4_

  - [ ]* 1.7 Write property test for useBreadcrumbs (Property 11)
    - **Property 11: Breadcrumb hierarchy construction** — Para cualquier ruta válida, verificar que la cadena empieza en "Inicio", el último es no-interactivo, y todos los padres son correctos
    - **Validates: Requirements 5.2, 5.4**

- [ ] 2. Checkpoint - Verificar hooks base
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 3. Crear hooks de datos complejos
  - [ ] 3.1 Crear hook useDailyProgress
    - Crear `src/hooks/useDailyProgress.js` que reciba `groupId`
    - Consultar Dexie: asistencias del día para el grupo, evaluaciones con fecha=hoy y sus calificaciones
    - Implementar `calcDailyProgress(asistenciaRegistrada, evalsPendientes, evalsCalificadas)`
    - Retornar `{ percentage, completed, total, tasks }`
    - Exportar `calcDailyProgress` para testing
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 8.6_

  - [ ]* 3.2 Write property test for useDailyProgress (Property 13)
    - **Property 13: Daily progress percentage calculation** — Para cualquier combinación de estados de tareas, verificar cálculo correcto con Math.round
    - **Validates: Requirements 8.2, 8.3, 8.4**

  - [ ] 3.3 Crear hook useNotifications
    - Crear `src/hooks/useNotifications.js` que reciba `groupId`
    - Consultar Dexie: alertasRiesgo no revisadas (`revisada === false`) y evaluaciones pendientes (evaluaciones con fecha ≤ hoy sin calificaciones completas)
    - Implementar agrupación en 2 categorías (alertas_riesgo, evaluacion_pendiente), ordenamiento por fecha desc, máximo 20 por categoría
    - Implementar `formatBadgeCount(count)`: 0 → oculto, 1–99 → número, >99 → "99+"
    - Implementar `markRead(id)` y `markAllRead()`
    - Exportar funciones puras `formatBadgeCount` y `groupNotifications` para testing
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [ ]* 3.4 Write property tests for useNotifications (Properties 8, 9, 10)
    - **Property 8: Notification badge display rules** — Para cualquier count, verificar reglas de visualización del badge
    - **Property 9: Notifications are grouped and sorted by recency** — Para cualquier set, verificar 2 categorías (alertas_riesgo, evaluacion_pendiente), orden desc, max 20
    - **Property 10: Mark-all-read zeroes the count** — Para cualquier set no vacío, verificar que markAllRead → count=0
    - **Validates: Requirements 4.2, 4.3, 4.4, 4.7**

  - [ ] 3.5 Crear hook useGlobalSearch
    - Crear `src/hooks/useGlobalSearch.js` que reciba `query` y `groupId`
    - Implementar búsqueda en Dexie: estudiantes, temas, evaluaciones con coincidencia parcial case-insensitive
    - Filtrar por grupo activo cuando existe; incluir `grupoNombre` cuando no hay grupo activo
    - Máximo 5 resultados por categoría, ordenados alfabéticamente
    - Implementar debounce de 300ms
    - Exportar función pura `searchFilter(query, items, field)` para testing
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.8, 3.9_

  - [ ]* 3.6 Write property tests for useGlobalSearch (Properties 5, 6, 7)
    - **Property 5: Search results are filtered, limited, and ordered** — Para cualquier query ≥2 chars, verificar coincidencia, max 5, orden alfabético
    - **Property 6: Search with active group scopes to that group** — Con groupId, todos los resultados pertenecen al grupo
    - **Property 7: Search without active group spans all groups with context** — Sin groupId, resultados incluyen grupoNombre
    - **Validates: Requirements 3.3, 3.4, 3.8, 3.9**

- [ ] 4. Checkpoint - Verificar hooks de datos
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implementar sub-componentes del TopBar
  - [ ] 5.1 Crear componente GreetingBar
    - Crear `src/components/common/topbar/GreetingBar.jsx` y `GreetingBar.module.css`
    - Recibir prop `greeting` y renderizar como texto estilizado
    - _Requirements: 1.1, 1.2_

  - [ ] 5.2 Crear componente GroupSelector
    - Crear `src/components/common/topbar/GroupSelector.jsx` y `GroupSelector.module.css`
    - Implementar dropdown con lista de grupos, grupo activo resaltado, ícono de flecha
    - Cerrar al seleccionar, al presionar fuera, o al presionar Escape
    - Mostrar "Sin grupos" deshabilitado cuando no hay grupos
    - Área de toque mínima 44×44px
    - Al seleccionar grupo: actualizar `activeGroupId` en contexto y resetear `activeTopicId` a null
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [ ]* 5.3 Write property test for GroupSelector (Property 4)
    - **Property 4: Group selection resets topic context** — Para cualquier groupId seleccionado, verificar que activeGroupId se actualiza y activeTopicId = null
    - **Validates: Requirements 2.3**

  - [ ] 5.4 Crear componente GlobalSearchTrigger y GlobalSearchModal
    - Crear `src/components/common/topbar/GlobalSearchTrigger.jsx` — botón con ícono de lupa (MagnifyingGlass de Phosphor)
    - Crear `src/components/common/topbar/GlobalSearchModal.jsx` y `GlobalSearchModal.module.css`
    - Modal con campo de texto autofocus, resultados agrupados por categoría
    - Cerrar con Escape o botón de cerrar, limpiar texto
    - Navegación al seleccionar resultado
    - Mensaje "Sin resultados" cuando no hay coincidencias
    - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6, 3.7_

  - [ ] 5.5 Crear componente NotificationCenter
    - Crear `src/components/common/topbar/NotificationCenter.jsx` y `NotificationCenter.module.css`
    - Ícono de campana (Bell de Phosphor) con badge numérico
    - Panel desplegable con notificaciones agrupadas en 2 categorías: alertas de riesgo y evaluaciones pendientes
    - Botón "Marcar todas como leídas"
    - Mensaje "Todo al día" cuando count=0
    - Navegación al presionar notificación individual
    - Área táctil mínima 44×44px
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [ ] 5.6 Crear componente Breadcrumbs
    - Crear `src/components/common/topbar/Breadcrumbs.jsx` y `Breadcrumbs.module.css`
    - Renderizar segmentos separados por ">" con links excepto el último
    - Último segmento como texto no interactivo con estilo diferenciado
    - _Requirements: 5.2, 5.3, 5.4_

  - [ ] 5.7 Crear componente DailyProgress
    - Crear `src/components/common/topbar/DailyProgress.jsx` y `DailyProgress.module.css`
    - Círculo miniatura con porcentaje visual (SVG circle con stroke-dasharray)
    - Color de éxito al 100%
    - Oculto si no hay grupo activo (prop `visible`)
    - _Requirements: 8.1, 8.5, 8.6_

  - [ ] 5.8 Crear componente TeacherAvatar
    - Crear `src/components/common/topbar/TeacherAvatar.jsx` y `TeacherAvatar.module.css`
    - Circular, 36px diámetro, foto o iniciales como fallback
    - onClick navega a `/configuracion`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

  - [ ] 5.9 Crear archivo index.js para topbar
    - Crear `src/components/common/topbar/index.js` que re-exporte todos los componentes del directorio
    - _Requirements: N/A (convención del proyecto)_

- [ ] 6. Checkpoint - Verificar sub-componentes
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Refactorizar TopBar container e integrar todo
  - [ ] 7.1 Refactorizar TopBar.jsx como orquestador
    - Modificar `src/components/common/TopBar.jsx` y `TopBar.module.css`
    - Usar `useViewport()` para decidir layout mobile vs desktop
    - Mobile: GreetingBar + GroupSelector + GlobalSearchTrigger + NotificationCenter + DailyProgress + TeacherAvatar
    - Desktop: Breadcrumbs + GroupSelector + GlobalSearchTrigger + NotificationCenter + DailyProgress + TeacherAvatar
    - Eliminar lógica monolítica actual (badge bimestre, avatar genérico, fecha)
    - Conectar hooks a sub-componentes pasando props
    - _Requirements: 1.1, 5.1, 5.5, 9.1, 9.2, 9.3_

  - [ ]* 7.2 Write unit tests for TopBar viewport layout (Property 3)
    - **Property 3: Viewport determines layout composition** — Verificar que mobile muestra GreetingBar sin Breadcrumbs, desktop muestra Breadcrumbs sin GreetingBar
    - **Validates: Requirements 1.1, 5.1, 5.5**

  - [ ] 7.3 Eliminar header redundante de HomeScreen
    - Modificar `src/screens/HomeScreen.jsx` para remover el header interno (título "Inicio" y subtítulo)
    - El TopBar asume la responsabilidad de cabecera en todas las pantallas
    - _Requirements: 6.1, 6.2, 6.3_

  - [ ] 7.4 Eliminar badge de bimestre del TopBar
    - Remover del TopBar actual: badge "Bimestre N" en desktop y texto "B[N]" en avatar mobile
    - El PeriodoSelector existente queda como único indicador del periodo
    - _Requirements: 9.1, 9.2, 9.3_

- [ ] 8. Final checkpoint - Verificar integración completa
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- All hooks export pure functions separately to enable property-based testing with fast-check
- CSS Modules are used throughout following project conventions
- Phosphor Icons (rounded style) are used for all icon needs
- The existing AppContext provides `activeGroupId` and `setActiveGroupId` used by GroupSelector and other hooks
- NotificationCenter only queries TWO sources: alertasRiesgo (tabla Dexie) y evaluaciones pendientes (derivado de evaluaciones + calificaciones). No se consulta la tabla `avisos`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.4", "1.6"] },
    { "id": 1, "tasks": ["1.3", "1.5", "1.7", "3.1", "3.3", "3.5"] },
    { "id": 2, "tasks": ["3.2", "3.4", "3.6"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.4", "5.5", "5.6", "5.7", "5.8", "5.9"] },
    { "id": 4, "tasks": ["5.3"] },
    { "id": 5, "tasks": ["7.1", "7.3", "7.4"] },
    { "id": 6, "tasks": ["7.2"] }
  ]
}
```
