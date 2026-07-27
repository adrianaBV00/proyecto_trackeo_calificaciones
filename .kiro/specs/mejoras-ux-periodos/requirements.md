# Requirements Document

## Introduction

Este documento define los requerimientos para las mejoras de UX relacionadas con periodos/trimestres y la integración rúbricas-calificaciones en la PWA de Trackeo de Calificaciones. El alcance cubre 5 mejoras: configuración de periodos por ciclo escolar, selector global de periodo activo, integración calificaciones↔rúbricas desde la tabla, selección de tipo de evaluación (numérica/rúbrica), y auto-guardado de calificaciones al aplicar rúbricas.

## Glossary

- **Sistema**: La aplicación PWA de Trackeo de Calificaciones
- **Maestro**: El usuario profesor que interactúa con la aplicación
- **Periodo**: Un trimestre del ciclo escolar SEP (Trimestre 1, 2 o 3)
- **Ciclo_Escolar**: Registro en IndexedDB que almacena las fechas de inicio y fin de cada periodo para un grupo
- **Selector_De_Periodo**: Elemento de interfaz persistente que permite cambiar el periodo activo de visualización
- **Tabla_De_Calificaciones**: Componente GradeSpreadsheet que muestra evaluaciones como columnas y estudiantes como filas
- **Evaluación**: Actividad evaluada asociada a un tema, con nombre, fecha, ponderación opcional y periodo
- **Rúbrica**: Instrumento de evaluación con criterios y niveles de desempeño SEP (IV=10, III=8, II=6, I=5)
- **Aplicador_De_Rúbrica**: Componente RubricaApplicator que permite seleccionar niveles por criterio para cada estudiante
- **Calificación**: Valor numérico (0-10) almacenado en la tabla calificaciones de IndexedDB
- **Tipo_De_Evaluación**: Clasificación de una evaluación como "numérica directa" o "con rúbrica"
- **TopBar**: Barra superior de navegación que contiene el selector de grupo activo

## Requirements

### Requirement 1: Configuración de Periodos del Ciclo Escolar

**User Story:** Como maestro, quiero definir las fechas de inicio y fin de cada trimestre para mi grupo activo, para que el sistema conozca los límites temporales de cada periodo.

#### Acceptance Criteria

1. WHEN el Maestro accede a la pantalla de configuración de periodos, THE Sistema SHALL mostrar los 3 trimestres con campos de fecha de inicio y fecha de fin para cada uno
2. WHEN el Maestro ingresa fechas válidas y guarda la configuración, THE Sistema SHALL almacenar las fechas en la tabla cicloEscolar de IndexedDB asociadas al grupo activo
3. IF el Maestro ingresa una fecha de fin anterior a la fecha de inicio de un trimestre, THEN THE Sistema SHALL mostrar un mensaje de error "La fecha de fin debe ser posterior a la fecha de inicio"
4. IF el Maestro ingresa fechas de un trimestre que se solapan con otro trimestre del mismo grupo, THEN THE Sistema SHALL mostrar un mensaje de error "Las fechas no pueden solaparse con otro trimestre"
5. WHEN el Maestro guarda la configuración de periodos sin conexión a internet, THE Sistema SHALL almacenar los datos localmente en IndexedDB con estado de sincronización pendiente
6. WHEN el Maestro accede a la pantalla de configuración de periodos con datos previamente guardados, THE Sistema SHALL pre-cargar las fechas existentes en los campos correspondientes
7. THE Sistema SHALL proporcionar áreas táctiles de mínimo 44×44 píxeles para todos los elementos interactivos de la pantalla de configuración de periodos

### Requirement 2: Selector Global de Periodo Activo

**User Story:** Como maestro, quiero seleccionar el trimestre activo desde cualquier pantalla, para que toda la información mostrada se filtre por el periodo seleccionado.

#### Acceptance Criteria

1. THE Sistema SHALL mostrar el Selector_De_Periodo de forma persistente en la TopBar junto al selector de grupo existente
2. THE Sistema SHALL mostrar las opciones "Trimestre 1", "Trimestre 2", "Trimestre 3" y "Todos" en el Selector_De_Periodo
3. WHEN el Maestro selecciona un periodo en el Selector_De_Periodo, THE Sistema SHALL filtrar las evaluaciones mostradas en la Tabla_De_Calificaciones para mostrar únicamente las evaluaciones cuyo periodoId corresponda al periodo seleccionado
4. WHEN el Maestro selecciona un periodo en el Selector_De_Periodo, THE Sistema SHALL filtrar los datos del Dashboard para mostrar únicamente los niveles de dominio calculados con las calificaciones del periodo seleccionado
5. WHEN el Maestro selecciona la opción "Todos" en el Selector_De_Periodo, THE Sistema SHALL mostrar las evaluaciones y calificaciones de todos los periodos sin filtrar
6. WHEN el Maestro cambia de grupo en el selector de grupo, THE Sistema SHALL mantener el periodo seleccionado previamente en el Selector_De_Periodo
7. THE Sistema SHALL proporcionar un área táctil de mínimo 44×44 píxeles para el Selector_De_Periodo
8. WHILE el periodo activo está seleccionado, THE Sistema SHALL indicar visualmente cuál periodo está activo mediante un estilo diferenciado (color de acento o indicador visual)

### Requirement 3: Integración Calificaciones y Rúbricas desde la Tabla

**User Story:** Como maestro, quiero aplicar una rúbrica directamente desde la tabla de calificaciones al hacer clic en el encabezado de una evaluación, para agilizar el proceso de calificación con rúbricas.

#### Acceptance Criteria

1. WHEN el Maestro hace clic en el encabezado de una columna de evaluación en la Tabla_De_Calificaciones, THE Sistema SHALL mostrar un menú contextual con la opción "Aplicar rúbrica"
2. WHEN el Maestro selecciona "Aplicar rúbrica" del menú contextual, THE Sistema SHALL abrir el Aplicador_De_Rúbrica en un panel inline debajo de la tabla o en un modal
3. IF la evaluación seleccionada tiene una rúbrica vinculada (tipo "con rúbrica"), THEN THE Sistema SHALL cargar automáticamente la rúbrica vinculada en el Aplicador_De_Rúbrica
4. IF la evaluación seleccionada no tiene una rúbrica vinculada (tipo "numérica directa"), THEN THE Sistema SHALL mostrar un selector para elegir una rúbrica del catálogo disponible para el grado y asignatura del grupo
5. WHEN el Aplicador_De_Rúbrica calcula la calificación de un estudiante, THE Sistema SHALL almacenar el valor numérico resultante en la tabla calificaciones de IndexedDB vinculado a la evaluación correspondiente
6. THE Sistema SHALL proporcionar áreas táctiles de mínimo 44×44 píxeles para las opciones del menú contextual y los botones de nivel del Aplicador_De_Rúbrica

### Requirement 4: Selección de Tipo de Evaluación

**User Story:** Como maestro, quiero elegir el tipo de evaluación al crear una nueva (numérica directa o con rúbrica), para definir cómo se registrarán las calificaciones de esa evaluación.

#### Acceptance Criteria

1. WHEN el Maestro crea una nueva evaluación en TopicManagementScreen, THE Sistema SHALL mostrar un campo "Tipo de evaluación" con las opciones "Numérica directa" y "Con rúbrica"
2. WHEN el Maestro selecciona "Numérica directa" como tipo de evaluación, THE Sistema SHALL mantener el comportamiento actual de registro con input numérico 0-10
3. WHEN el Maestro selecciona "Con rúbrica" como tipo de evaluación, THE Sistema SHALL mostrar un selector para vincular una rúbrica del catálogo o crear una nueva rúbrica personalizada
4. WHEN el Maestro vincula una rúbrica a la evaluación, THE Sistema SHALL almacenar el rubricaId en el registro de la evaluación en IndexedDB
5. WHILE una evaluación tiene tipo "Con rúbrica" y una rúbrica vinculada, THE Sistema SHALL abrir el Aplicador_De_Rúbrica en lugar de un input numérico cuando el Maestro registra calificaciones desde la pantalla de calificaciones
6. WHEN el Maestro edita una evaluación existente, THE Sistema SHALL mostrar el tipo de evaluación actual y la rúbrica vinculada si existe
7. IF el Maestro cambia el tipo de evaluación de "Con rúbrica" a "Numérica directa" y ya existen calificaciones registradas, THEN THE Sistema SHALL mostrar un diálogo de confirmación informando que las calificaciones existentes se mantendrán pero el método de registro cambiará
8. THE Sistema SHALL proporcionar áreas táctiles de mínimo 44×44 píxeles para los botones de selección de tipo de evaluación

### Requirement 5: Auto-guardado de Calificación al Aplicar Rúbrica

**User Story:** Como maestro, quiero que al aplicar una rúbrica a un estudiante, la calificación numérica resultante se guarde automáticamente, para no tener que registrarla manualmente.

#### Acceptance Criteria

1. WHEN el Aplicador_De_Rúbrica calcula la calificación de un estudiante (promedio de los niveles seleccionados), THE Sistema SHALL almacenar automáticamente el valor numérico en la tabla calificaciones de IndexedDB con el estudianteId, evaluacionId y temaId correspondientes
2. WHEN el Sistema guarda automáticamente una calificación desde el Aplicador_De_Rúbrica, THE Sistema SHALL almacenar también los registros de aplicación de rúbrica en la tabla rubricaAplicaciones con el rubricaId, evaluacionId, estudianteId y criterioId de cada criterio evaluado
3. IF ya existe una calificación para el mismo estudiante y evaluación, THEN THE Sistema SHALL actualizar el valor existente en lugar de crear un duplicado
4. WHEN el auto-guardado se completa exitosamente, THE Sistema SHALL mostrar una confirmación visual breve (toast o indicador) con el mensaje "Calificación guardada: [valor]"
5. IF ocurre un error al guardar la calificación automáticamente, THEN THE Sistema SHALL mostrar un mensaje de error "Error al guardar la calificación. Intenta de nuevo." y mantener los datos de la rúbrica aplicada para reintento
6. THE Sistema SHALL calcular la calificación numérica como el promedio aritmético de los valores numéricos de los niveles seleccionados (IV=10, III=8, II=6, I=5), redondeado a un decimal
