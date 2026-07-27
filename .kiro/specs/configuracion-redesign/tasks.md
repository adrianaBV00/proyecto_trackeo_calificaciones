# Implementation Plan: Centro de Configuración (Rediseño)

## Overview

Consolidar todas las pantallas de configuración dispersas en un único Centro de Configuración con secciones colapsables. Se implementa de forma incremental: primero la estructura base y componentes compartidos, luego cada sección individual con sus servicios, y finalmente la integración completa con rutas y deprecación de pantallas antiguas.

## Tasks

- [x] 1. Estructura base y componentes compartidos
  - [x] 1.1 Crear componente CollapsibleSection reutilizable
    - Crear `src/components/common/CollapsibleSection.jsx` y `CollapsibleSection.module.css`
    - Implementar toggle expand/collapse con `useState`, animación CSS en `max-height` o `grid-template-rows`
    - Agregar atributos de accesibilidad: `aria-expanded`, `role="region"`, `aria-labelledby`
    - Props: `title`, `icon`, `children`, `defaultExpanded`
    - Exportar desde `src/components/common/index.js`
    - _Requirements: 1.2, 1.3, 1.4, 1.5_

  - [x] 1.2 Crear pantalla CentroConfiguracionScreen con layout de secciones
    - Crear `src/screens/CentroConfiguracionScreen.jsx` y `CentroConfiguracionScreen.module.css`
    - Renderizar 8 instancias de `CollapsibleSection` en el orden definido: Mi Cuenta, Ciclo Escolar, Grupos, Asignaturas, Temas/Conceptos, Ponderaciones, Áreas de Evaluación, Umbral para el Mapa de Calor
    - Todas las secciones inician colapsadas (`defaultExpanded={false}`)
    - Cada sección muestra su título e ícono Phosphor correspondiente
    - _Requirements: 1.1, 1.2_

  - [x] 1.3 Actualizar enrutamiento para la nueva pantalla
    - En `src/navigation/AppRouter.jsx`, agregar lazy import de `CentroConfiguracionScreen` en la ruta `/configuracion`
    - Agregar redirecciones de rutas antiguas (`/config-ponderaciones`, `/periodo-config`, `/wizard-ciclo`) hacia `/configuracion`
    - _Requirements: 1.1_

  - [ ]* 1.4 Write property tests for CollapsibleSection
    - Crear `src/components/configuracion/CollapsibleSection.test.js`
    - **Property 1: Toggle round-trip (expand/collapse)**
    - **Property 2: Multiple sections remain independently expanded**
    - **Validates: Requirements 1.3, 1.4, 1.5**

- [x] 2. Actualizar esquema de base de datos (Dexie v9)
  - [x] 2.1 Agregar tablas nuevas al schema de Dexie
    - En `src/data/db.js`, crear version 9 con tablas: `asignaturas`, `agrupacionAsignaturas`, `ciclosEscolares`, `periodosGlobales`
    - Definir índices: `asignaturas: '++id, nombre'`, `agrupacionAsignaturas: '++id, nombre'`, `ciclosEscolares: '++id, fechaInicio, fechaFin, tipoDivision'`, `periodosGlobales: '++id, cicloEscolarId, nombre, fechaInicio, fechaFin, [cicloEscolarId+nombre]'`
    - Agregar campo `asignaturaId` a tabla `temas`, campo `foto` a tabla `sesionUsuario`, campos `cicloEscolarId` y `ponderacionConfigId` a tabla `grupos`
    - _Requirements: 11.4, 14.6, 12.3_

- [x] 3. Sección Mi Cuenta
  - [x] 3.1 Crear componente SeccionMiCuenta con vista de solo lectura
    - Crear `src/components/configuracion/SeccionMiCuenta.jsx` y `SeccionMiCuenta.module.css`
    - Mostrar imagen de perfil (o avatar circular con iniciales si no hay foto), nombre, email y contraseña enmascarada
    - Obtener datos desde `authService` usando la sesión activa
    - Implementar función `getInitials(nombre)` que retorna 1-2 caracteres en mayúscula
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 3.2 Implementar formulario de edición de perfil
    - Agregar modo edición con campos: nombre (2-100 chars), email (formato válido), selector de foto (JPG/PNG, max 2MB)
    - Agregar funciones `updateProfile` y validación al `authService`
    - Mostrar error "El correo ya tiene una cuenta asociada" si email duplicado
    - Botón Cancelar descarta cambios y vuelve a vista lectura
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 3.3 Implementar formulario de cambio de contraseña
    - Formulario con: contraseña actual, nueva contraseña, confirmación
    - Verificar contraseña actual contra hash almacenado
    - Validar nueva contraseña con `validationService`
    - Verificar que nueva contraseña y confirmación coincidan
    - Almacenar hash SHA-256 de nueva contraseña
    - Agregar función `changePassword` al `authService`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 3.4 Write property tests for Mi Cuenta utilities
    - Crear `src/services/configuracionUtils.test.js`
    - **Property 3: Initials generation from name**
    - **Property 4: Profile photo file validation**
    - **Property 5: Password hash round-trip**
    - **Property 6: Password strength validation**
    - **Validates: Requirements 2.3, 3.2, 4.2, 4.4, 4.6**

- [x] 4. Checkpoint - Verificar estructura base
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Sección Ciclo Escolar
  - [x] 5.1 Crear servicio cicloEscolarService extendido
    - Implementar `crearCicloEscolarGlobal(data)`: validar fechas, generar periodos automáticamente según tipo de división, registrar en tabla `ciclosEscolares` y `periodosGlobales`
    - Implementar `getCiclosEscolares()`: retornar todos los ciclos con sus periodos
    - Implementar `eliminarCicloEscolar(cicloId)`: verificar que no tiene calificaciones antes de eliminar
    - Implementar generación de nombres secuenciales: "[Tipo] [N]" (ej. "Bimestre 1")
    - Distribuir fechas proporcionalmente dentro del rango del ciclo
    - _Requirements: 6.3, 6.5, 6.7, 7.3, 7.4_

  - [x] 5.2 Crear componente SeccionCicloEscolar
    - Crear `src/components/configuracion/SeccionCicloEscolar.jsx` y `SeccionCicloEscolar.module.css`
    - Mostrar ciclo activo destacado (fechaFin > fecha actual)
    - Al tocar ciclo activo, expandir lista de todos los ciclos
    - Mostrar para cada ciclo: fechaInicio, fechaFin, tipoDivision, cantidad de periodos
    - Formulario de creación con: fecha inicio, fecha fin, selector de tipo de división (bimestre/trimestre/semestre/cuatrimestre)
    - Validaciones: fecha fin > fecha inicio, periodos no solapados, fechas dentro del rango
    - Al guardar exitosamente, registrar periodos como eventos en `eventosCalendario`
    - Edición con formulario pre-llenado, eliminación con diálogo de confirmación
    - _Requirements: 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 5.3 Write property tests for ciclo escolar
    - Crear `src/services/cicloEscolarService.test.js`
    - **Property 7: Active cycle identification**
    - **Property 8: Period auto-generation**
    - **Property 9: Cycle date validation**
    - **Property 10: Period non-overlap validation**
    - **Validates: Requirements 5.1, 6.3, 6.5, 6.7**

- [x] 6. Sección Grupos
  - [x] 6.1 Crear componente SeccionGrupos
    - Crear `src/components/configuracion/SeccionGrupos.jsx` y `SeccionGrupos.module.css`
    - Mostrar lista de grupos activos con: grado, nombre, cantidad de estudiantes, ciclo escolar
    - Formulario de creación: grado (1-6), nombre (max 50 chars), selector de ciclo escolar
    - Validar grupo duplicado (mismo grado + nombre + ciclo)
    - Permitir asignar configuración de ponderación desde detalle del grupo
    - _Requirements: 8.1, 8.2, 9.1, 9.9, 10.1, 10.2_

  - [x] 6.2 Implementar importación de estudiantes
    - Implementar parser de CSV (columnas: número de lista, nombre completo, max 50 filas)
    - Implementar parser de PDF (max 5 páginas) usando Tesseract.js/OCR existente
    - Vista previa en lista con número y nombre de cada estudiante
    - Detección de duplicados (mismo nombre case-insensitive o mismo número de lista) con resaltado visual
    - Permitir editar nombre (1-100 chars) y número (1-50) en preview
    - Validar límite máximo de 60 estudiantes por grupo
    - Guardar estudiantes en tabla `estudiantes` vinculados al grupo
    - _Requirements: 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8_

  - [ ]* 6.3 Write property tests for importación de estudiantes
    - Crear `src/services/importacionService.test.js`
    - **Property 11: CSV student parsing**
    - **Property 12: Duplicate student detection**
    - **Property 13: Student import limit validation**
    - **Validates: Requirements 9.3, 9.4, 9.8**

- [x] 7. Sección Asignaturas
  - [x] 7.1 Crear servicio asignaturaService
    - Crear `src/services/asignaturaService.js`
    - Implementar CRUD: `getAsignaturas`, `createAsignatura`, `updateAsignatura`, `deleteAsignatura`
    - Validar nombre 2-80 caracteres, unicidad case-insensitive
    - Bloquear eliminación si tiene temas o ponderaciones asociadas
    - Implementar CRUD de agrupaciones: `getAgrupaciones`, `createAgrupacion`, `updateAgrupacion`, `deleteAgrupacion`
    - Implementar `calcularPromedioAgrupacion(agrupacionId, estudianteId, periodoId)`
    - Validar miembros 2-10, asignatura exclusiva (no puede pertenecer a más de una agrupación)
    - _Requirements: 11.2, 11.3, 11.4, 11.6, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7_

  - [x] 7.2 Crear componente SeccionAsignaturas
    - Crear `src/components/configuracion/SeccionAsignaturas.jsx` y `SeccionAsignaturas.module.css`
    - Lista de asignaturas con opciones editar/eliminar
    - Formulario de creación con campo nombre
    - Subsección de agrupaciones: crear agrupación con nombre y selector de asignaturas miembro
    - Asignaturas ya agrupadas aparecen deshabilitadas con indicación de su agrupación
    - _Requirements: 11.1, 11.5, 14.1, 14.2, 14.5, 14.6_

  - [ ]* 7.3 Write property tests for asignaturaService
    - Crear `src/services/asignaturaService.test.js`
    - **Property 14: Entity name validation (2-80 characters)**
    - **Property 15: Case-insensitive uniqueness check**
    - **Property 18: Agrupación member count validation**
    - **Property 19: Agrupación average calculation**
    - **Property 20: Asignatura exclusive membership**
    - **Validates: Requirements 11.2, 11.3, 14.1, 14.2, 14.3, 14.4, 14.5, 14.7**

- [x] 8. Checkpoint - Verificar secciones principales
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Sección Temas/Conceptos
  - [x] 9.1 Crear componente SeccionTemas
    - Crear `src/components/configuracion/SeccionTemas.jsx` y `SeccionTemas.module.css`
    - Formulario con: nombre del tema (2-100 chars) y selector de asignatura
    - Extender `topicService` para almacenar `asignaturaId` en tabla `temas`
    - Mostrar temas agrupados por asignatura
    - _Requirements: 12.1, 12.2, 12.3, 12.4_

  - [ ]* 9.2 Write property test for tema-asignatura grouping
    - Agregar a `src/services/configuracionUtils.test.js`
    - **Property 16: Tema-asignatura grouping**
    - **Validates: Requirements 12.4**

- [x] 10. Sección Ponderaciones
  - [x] 10.1 Crear componente SeccionPonderaciones
    - Crear `src/components/configuracion/SeccionPonderaciones.jsx` y `SeccionPonderaciones.module.css`
    - Selector de asignatura y selector de periodo
    - Mostrar áreas de evaluación con pesos editables
    - Validar suma = 100% antes de guardar
    - Persistir en tabla `ponderaciones` con campos: asignaturaId, periodoId, areaId, peso
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

  - [ ]* 10.2 Write property test for ponderaciones
    - Crear `src/services/ponderacionService.test.js`
    - **Property 17: Ponderaciones sum validation**
    - **Validates: Requirements 13.3**

- [x] 11. Sección Áreas de Evaluación
  - [x] 11.1 Crear componente SeccionAreasEvaluacion
    - Crear `src/components/configuracion/SeccionAreasEvaluacion.jsx` y `SeccionAreasEvaluacion.module.css`
    - Lista de áreas existentes
    - Formulario: nombre del área (1-50 chars)
    - Validar unicidad case-insensitive
    - Bloquear eliminación si tiene calificaciones asociadas
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

- [x] 12. Sección Umbral para el Mapa de Calor
  - [x] 12.1 Crear componente SeccionUmbral
    - Crear `src/components/configuracion/SeccionUmbral.jsx` y `SeccionUmbral.module.css`
    - Mostrar valores actuales de umbral verde y amarillo
    - Campos editables con validación: rango [0, 10], verde > amarillo
    - Persistir en tabla `configuracion` con claves `umbral_verde` y `umbral_amarillo`
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5_

  - [ ]* 12.2 Write property test for umbral validation
    - Agregar a `src/services/ponderacionService.test.js`
    - **Property 21: Umbral validation**
    - **Validates: Requirements 16.2, 16.3**

- [x] 13. Integración final y wiring
  - [x] 13.1 Conectar todas las secciones en CentroConfiguracionScreen
    - Importar todos los componentes de sección en `CentroConfiguracionScreen`
    - Pasar props necesarios y verificar que cada sección se renderiza dentro de su `CollapsibleSection`
    - Verificar lazy loading y que la ruta `/configuracion` carga correctamente
    - _Requirements: 1.1, 1.2_

  - [x] 13.2 Crear archivo index.js para componentes de configuración
    - Crear `src/components/configuracion/index.js` con re-exports de todos los componentes de sección
    - _Requirements: 1.1_

  - [ ]* 13.3 Write unit tests for CentroConfiguracionScreen
    - Verificar orden de secciones renderizadas (Req 1.1)
    - Verificar estado inicial colapsado (Req 1.2)
    - Verificar flujo de edición de perfil: abrir, editar, cancelar (Req 3.1, 3.5)
    - Verificar cambio de contraseña con contraseña incorrecta (Req 4.3)
    - _Requirements: 1.1, 1.2, 3.1, 3.5, 4.3_

- [x] 14. Final checkpoint - Verificar integración completa
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- El proyecto usa JavaScript (JSX) con React 19, Vite 8, Dexie.js 4 y fast-check 4 para PBT
- Los servicios existentes (authService, cicloEscolarService, groupService, topicService, ponderacionService) se extienden en lugar de reescribir

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "5.1", "7.1"] },
    { "id": 2, "tasks": ["1.4", "3.1", "5.2", "6.1", "7.2", "9.1", "10.1", "11.1", "12.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "5.3", "6.2", "7.3", "9.2", "10.2", "12.2"] },
    { "id": 4, "tasks": ["3.4", "6.3"] },
    { "id": 5, "tasks": ["13.1", "13.2"] },
    { "id": 6, "tasks": ["13.3"] }
  ]
}
```
