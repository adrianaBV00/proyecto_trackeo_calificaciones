# Requirements Document

## Introduction

Rediseño de la pantalla de Calificaciones para ofrecer una vista tipo hoja de cálculo (spreadsheet) con filtros avanzados, ordenamiento, codificación por colores según umbrales configurados y edición inline rápida. El objetivo es maximizar la velocidad de captura de calificaciones para maestros de primaria que evalúan muchos alumnos en poco tiempo.

## Glossary

- **Pantalla_Calificaciones**: Vista principal rediseñada que muestra calificaciones en formato de tabla tipo spreadsheet
- **Filtro_Grupo**: Control de selección que permite elegir un grupo activo de la tabla `grupos`
- **Filtro_Asignatura**: Control de selección que permite elegir una asignatura de la tabla `asignaturas`
- **Filtro_Area**: Control de selección que permite elegir un área de evaluación de la tabla `areasEvaluacion`
- **Filtro_Tema**: Control de selección que permite elegir un tema/concepto de la tabla `temas`, filtrado por asignaturaId
- **Tabla_Calificaciones**: Componente tipo spreadsheet que muestra estudiantes en filas y evaluaciones en columnas
- **Celda_Calificacion**: Celda individual de la tabla que contiene el valor numérico de la calificación de un estudiante para una evaluación específica
- **Umbral_Verde**: Valor numérico (0-10) almacenado en la tabla `configuracion` con clave `umbral_verde` que define el límite inferior para color verde
- **Umbral_Amarillo**: Valor numérico (0-10) almacenado en la tabla `configuracion` con clave `umbral_amarillo` que define el límite inferior para color amarillo
- **Evaluacion**: Registro de la tabla `evaluaciones` que representa una actividad o examen asociado a un tema
- **Estudiante**: Registro de la tabla `estudiantes` perteneciente a un grupo
- **Ordenamiento**: Función que permite reordenar las filas o columnas de la tabla según criterios específicos

## Requirements

### Requirement 1: Filtro por grupo activo

**User Story:** Como maestro, quiero filtrar las calificaciones por grupo activo, para que pueda enfocarme en un solo grupo a la vez.

#### Acceptance Criteria

1. WHEN la Pantalla_Calificaciones se carga, THE Filtro_Grupo SHALL mostrar todos los grupos activos de la tabla `grupos`
2. WHEN el maestro selecciona un grupo en el Filtro_Grupo, THE Tabla_Calificaciones SHALL mostrar los estudiantes del grupo seleccionado en la primera columna
3. THE Filtro_Grupo SHALL mostrar el nombre del grupo como texto de cada opción
4. WHEN ningún grupo está seleccionado, THE Tabla_Calificaciones SHALL mostrar un estado vacío indicando que se debe seleccionar un grupo

### Requirement 2: Filtro por asignatura

**User Story:** Como maestro, quiero filtrar por asignatura, para que pueda ver solo las evaluaciones de una materia específica.

#### Acceptance Criteria

1. WHEN un grupo está seleccionado, THE Filtro_Asignatura SHALL mostrar todas las asignaturas de la tabla `asignaturas`
2. WHEN el maestro selecciona una asignatura en el Filtro_Asignatura, THE Tabla_Calificaciones SHALL mostrar solo las evaluaciones cuyos temas tengan el asignaturaId correspondiente
3. WHEN el Filtro_Asignatura se limpia, THE Tabla_Calificaciones SHALL mostrar evaluaciones de todas las asignaturas

### Requirement 3: Filtro por área de evaluación

**User Story:** Como maestro, quiero filtrar por área de evaluación, para que pueda consultar calificaciones de un tipo específico de evaluación.

#### Acceptance Criteria

1. WHEN un grupo está seleccionado, THE Filtro_Area SHALL mostrar todas las áreas de evaluación de la tabla `areasEvaluacion`
2. WHEN el maestro selecciona un área en el Filtro_Area, THE Tabla_Calificaciones SHALL mostrar solo las evaluaciones asociadas al área seleccionada
3. WHEN el Filtro_Area se limpia, THE Tabla_Calificaciones SHALL mostrar evaluaciones de todas las áreas

### Requirement 4: Filtro por tema/concepto

**User Story:** Como maestro, quiero filtrar por tema o concepto, para que pueda ver calificaciones de un tema específico dentro de una asignatura.

#### Acceptance Criteria

1. WHEN una asignatura está seleccionada en el Filtro_Asignatura, THE Filtro_Tema SHALL mostrar los temas de la tabla `temas` filtrados por el asignaturaId seleccionado
2. WHEN el maestro selecciona un tema en el Filtro_Tema, THE Tabla_Calificaciones SHALL mostrar solo las evaluaciones asociadas al temaId seleccionado
3. WHEN el Filtro_Asignatura cambia de valor, THE Filtro_Tema SHALL reiniciar su selección y actualizar las opciones disponibles
4. WHEN ninguna asignatura está seleccionada, THE Filtro_Tema SHALL estar deshabilitado

### Requirement 5: Ordenamiento por fecha

**User Story:** Como maestro, quiero ordenar las columnas de evaluaciones por fecha, para que pueda ver las más recientes o las más antiguas primero.

#### Acceptance Criteria

1. THE Pantalla_Calificaciones SHALL ofrecer un control de ordenamiento por fecha de evaluación
2. WHEN el maestro selecciona orden por fecha ascendente, THE Tabla_Calificaciones SHALL ordenar las columnas de evaluaciones de la más antigua a la más reciente según el campo `fecha`
3. WHEN el maestro selecciona orden por fecha descendente, THE Tabla_Calificaciones SHALL ordenar las columnas de evaluaciones de la más reciente a la más antigua según el campo `fecha`

### Requirement 6: Ordenamiento por nombre de estudiante

**User Story:** Como maestro, quiero ordenar los alumnos por nombre, para que pueda localizar rápidamente a un estudiante específico.

#### Acceptance Criteria

1. THE Pantalla_Calificaciones SHALL ofrecer un control de ordenamiento por nombre de estudiante
2. WHEN el maestro selecciona orden por nombre ascendente, THE Tabla_Calificaciones SHALL ordenar las filas de estudiantes alfabéticamente de A a Z según el campo `nombreCompleto`
3. WHEN el maestro selecciona orden por nombre descendente, THE Tabla_Calificaciones SHALL ordenar las filas de estudiantes de Z a A según el campo `nombreCompleto`

### Requirement 7: Ordenamiento por tarea finalizada

**User Story:** Como maestro, quiero ordenar por tareas finalizadas o pendientes, para que pueda identificar rápidamente qué evaluaciones tienen calificaciones completas.

#### Acceptance Criteria

1. THE Pantalla_Calificaciones SHALL ofrecer un control de ordenamiento por estado de tarea (finalizada/pendiente)
2. WHEN el maestro selecciona orden por tarea finalizada, THE Tabla_Calificaciones SHALL ordenar las columnas de evaluaciones colocando primero aquellas con todas las calificaciones registradas para el grupo seleccionado
3. WHEN el maestro selecciona orden por tarea pendiente, THE Tabla_Calificaciones SHALL ordenar las columnas colocando primero aquellas que tienen calificaciones faltantes

### Requirement 8: Tabla tipo spreadsheet con estudiantes y evaluaciones

**User Story:** Como maestro, quiero ver una tabla tipo hoja de cálculo con alumnos en filas y evaluaciones en columnas, para que pueda tener una vista panorámica de todas las calificaciones.

#### Acceptance Criteria

1. THE Tabla_Calificaciones SHALL mostrar los nombres de los estudiantes del grupo seleccionado en la primera columna
2. THE Tabla_Calificaciones SHALL mostrar las evaluaciones que coincidan con los filtros activos como columnas posteriores a la columna de nombres
3. WHEN existen calificaciones registradas, THE Celda_Calificacion SHALL mostrar el valor numérico de la calificación del estudiante correspondiente para la evaluación correspondiente
4. WHEN no existe una calificación para un par estudiante-evaluación, THE Celda_Calificacion SHALL mostrar la celda vacía
5. THE Tabla_Calificaciones SHALL mantener la columna de nombres fija (sticky) al hacer scroll horizontal

### Requirement 9: Codificación de color por umbrales

**User Story:** Como maestro, quiero que las celdas se coloreen automáticamente según los umbrales configurados, para que pueda identificar de un vistazo qué alumnos van bien y cuáles necesitan atención.

#### Acceptance Criteria

1. WHEN una Celda_Calificacion contiene un valor mayor o igual al Umbral_Verde, THE Celda_Calificacion SHALL mostrar un fondo de color verde
2. WHEN una Celda_Calificacion contiene un valor mayor o igual al Umbral_Amarillo y menor al Umbral_Verde, THE Celda_Calificacion SHALL mostrar un fondo de color amarillo
3. WHEN una Celda_Calificacion contiene un valor menor al Umbral_Amarillo, THE Celda_Calificacion SHALL mostrar un fondo de color rojo
4. WHEN los valores de umbral cambian en la tabla `configuracion`, THE Tabla_Calificaciones SHALL actualizar los colores de las celdas en la próxima carga de datos
5. IF los valores de Umbral_Verde o Umbral_Amarillo no están configurados en la tabla `configuracion`, THEN THE Tabla_Calificaciones SHALL usar los valores por defecto: Umbral_Verde = 8, Umbral_Amarillo = 6

### Requirement 10: Edición inline con doble clic

**User Story:** Como maestro, quiero editar una calificación haciendo doble clic en la celda, para que pueda capturar datos de forma rápida sin navegar a otra pantalla.

#### Acceptance Criteria

1. WHEN el maestro hace doble clic en una Celda_Calificacion, THE Celda_Calificacion SHALL entrar en modo de edición mostrando un campo de entrada numérica
2. WHILE una Celda_Calificacion está en modo de edición, THE Celda_Calificacion SHALL aceptar valores numéricos de 0 a 10 con decimales (incrementos de 0.1)
3. WHEN el maestro presiona la tecla Enter en una celda en edición, THE Tabla_Calificaciones SHALL guardar el valor en la tabla `calificaciones` y salir del modo de edición
4. WHEN el campo de edición pierde el foco (blur), THE Tabla_Calificaciones SHALL guardar el valor en la tabla `calificaciones` y salir del modo de edición
5. IF el maestro ingresa un valor fuera del rango 0-10, THEN THE Celda_Calificacion SHALL mostrar un indicador de error y no guardar el valor
6. WHEN se guarda una calificación nueva, THE Tabla_Calificaciones SHALL crear un registro en la tabla `calificaciones` con el estudianteId, evaluacionId, temaId, valor y fechaRegistro actuales
7. WHEN se modifica una calificación existente, THE Tabla_Calificaciones SHALL actualizar el registro existente en la tabla `calificaciones`

### Requirement 11: Diseño responsivo

**User Story:** Como maestro, quiero que la pantalla de calificaciones funcione correctamente en tablet y escritorio, para que pueda registrar calificaciones desde cualquier dispositivo.

#### Acceptance Criteria

1. WHILE el ancho de pantalla es mayor o igual a 768px (tablet), THE Pantalla_Calificaciones SHALL mostrar la tabla completa con scroll horizontal si es necesario
2. WHILE el ancho de pantalla es mayor o igual a 1280px (desktop), THE Pantalla_Calificaciones SHALL mostrar los filtros en una sola fila horizontal y la tabla con mayor espacio visible
3. THE Pantalla_Calificaciones SHALL usar la fuente Poppins, border-radius de 12px y las variables de color del sistema de diseño del proyecto
4. THE Pantalla_Calificaciones SHALL tener áreas de toque mínimas de 44px para controles interactivos en dispositivos táctiles

### Requirement 12: Celda vacía y estados visuales

**User Story:** Como maestro, quiero distinguir visualmente celdas vacías de celdas con valor, para que pueda identificar rápidamente calificaciones pendientes.

#### Acceptance Criteria

1. WHEN una Celda_Calificacion no tiene calificación registrada, THE Celda_Calificacion SHALL mostrar un fondo neutro sin color de umbral
2. WHEN una Celda_Calificacion está en modo de edición, THE Celda_Calificacion SHALL mostrar un borde de foco visible para accesibilidad
3. WHEN una calificación se guarda exitosamente, THE Tabla_Calificaciones SHALL aplicar inmediatamente el color de umbral correspondiente al nuevo valor
