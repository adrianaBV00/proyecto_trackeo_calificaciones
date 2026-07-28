# Requirements Document

## Introduction

Mejoras de integración UX entre los módulos de Configuración, Calificaciones Spreadsheet y Reportes. Actualmente estos 3 módulos operan como pantallas desconectadas. Este spec agrega flujos de navegación cruzada, mejoras de productividad para captura masiva de calificaciones, indicadores de progreso visual, accesibilidad para daltonismo y exportación de concentrado PDF, con el objetivo de multiplicar la velocidad de captura del docente y ofrecer una experiencia cohesiva entre módulos.

## Glossary

- **Spreadsheet**: Pantalla CalificacionesScreen que muestra una tabla de estudiantes × evaluaciones con celdas editables para capturar calificaciones
- **CalificacionesCell**: Componente de celda individual del spreadsheet que permite edición de valor numérico (0-10)
- **Centro_Configuración**: Pantalla unificada de configuración del sistema con secciones colapsables
- **SeccionUmbral**: Sección del Centro_Configuración que configura los umbrales verde y amarillo del mapa de calor
- **Reportes**: Pantalla ReportesScreen que genera reportes visuales de rendimiento con gráficas y exportación PDF
- **Periodo**: Subdivisión temporal del ciclo escolar almacenada en tabla periodosGlobales con campos id, cicloEscolarId, nombre, fechaInicio, fechaFin
- **Filtros_Spreadsheet**: Conjunto de selectores del spreadsheet que actualmente incluye grupoId, asignaturaId, areaId y temaId
- **Modo_Captura_Rápida**: Estado toggle del spreadsheet que habilita edición con un solo clic y avance automático al guardar
- **Indicador_Progreso**: Elemento visual en el header de cada columna de evaluación que muestra la proporción de calificaciones capturadas vs total de alumnos
- **Deep_Link**: URL con query parameters que permite navegar directamente al spreadsheet con filtros pre-aplicados
- **Número_Lista**: Campo numérico del estudiante que representa su posición en la lista oficial del grupo, usado como ordenamiento default en primaria México
- **getColorForValue**: Función del servicio calificacionesSpreadsheetService que determina el color (verde, amarillo, rojo, neutro) de una celda según umbrales
- **Concentrado_PDF**: Documento PDF generado con jsPDF+autotable que contiene la tabla completa del spreadsheet actual con promedios

## Requirements

### Requirement 1: Filtro de Periodo en el Spreadsheet

**User Story:** Como docente, quiero filtrar las evaluaciones del spreadsheet por periodo/trimestre, para enfocarme en las calificaciones del periodo activo sin ver datos de todo el ciclo.

#### Acceptance Criteria

1. THE Spreadsheet SHALL incluir un selector de periodo en los Filtros_Spreadsheet, posicionado después del selector de grupo
2. WHEN el docente selecciona un periodo en el filtro, THE Spreadsheet SHALL mostrar únicamente las evaluaciones cuyo campo periodoId coincida con el periodo seleccionado
3. WHEN el filtro de periodo tiene el valor "Todos", THE Spreadsheet SHALL mostrar las evaluaciones de todos los periodos
4. THE Spreadsheet SHALL obtener las opciones de periodo desde la tabla periodosGlobales filtrando por el cicloEscolarId del ciclo activo
5. WHEN el docente cambia el grupo seleccionado, THE Spreadsheet SHALL mantener el periodo seleccionado si existe en el mismo ciclo escolar

### Requirement 2: Navegación con Teclado entre Celdas

**User Story:** Como docente, quiero que al guardar una calificación con Enter el foco avance a la siguiente celda vacía, para capturar calificaciones sin usar el ratón.

#### Acceptance Criteria

1. WHEN el docente presiona Enter en una CalificacionesCell y la calificación se guarda exitosamente, THE Spreadsheet SHALL mover el foco a la siguiente celda vacía en la misma columna (siguiente estudiante sin calificación)
2. WHEN el docente presiona Tab en una CalificacionesCell, THE Spreadsheet SHALL mover el foco a la siguiente celda en la misma fila (siguiente evaluación del mismo estudiante)
3. WHEN el docente presiona Shift+Tab en una CalificacionesCell, THE Spreadsheet SHALL mover el foco a la celda anterior en la misma fila
4. IF no existe una siguiente celda vacía en la columna al presionar Enter, THEN THE Spreadsheet SHALL mantener el foco en la celda actual y mostrar un indicador visual de columna completa
5. IF no existe una siguiente celda en la fila al presionar Tab, THEN THE Spreadsheet SHALL mantener el foco en la celda actual

### Requirement 3: Modo Captura Rápida

**User Story:** Como docente, quiero activar un modo de captura rápida que permita editar celdas con un solo clic y avance automático, para multiplicar la velocidad de ingreso de calificaciones.

#### Acceptance Criteria

1. THE Spreadsheet SHALL mostrar un toggle de Modo_Captura_Rápida en la barra de controles, entre los filtros y la tabla
2. WHILE el Modo_Captura_Rápida está activo, THE CalificacionesCell SHALL activar edición con un solo clic en lugar de doble clic
3. WHILE el Modo_Captura_Rápida está activo, WHEN el docente presiona Enter y la calificación se guarda, THE Spreadsheet SHALL mover el foco automáticamente a la siguiente celda vacía en la misma columna
4. WHILE el Modo_Captura_Rápida está inactivo, THE CalificacionesCell SHALL mantener el comportamiento actual de doble clic para editar
5. THE Spreadsheet SHALL persistir el estado del Modo_Captura_Rápida en la sesión del navegador usando localStorage

### Requirement 4: Indicador de Progreso por Columna de Evaluación

**User Story:** Como docente, quiero ver cuántas calificaciones he capturado de cada evaluación, para saber mi avance de captura de un vistazo.

#### Acceptance Criteria

1. THE Spreadsheet SHALL mostrar un Indicador_Progreso en el header de cada columna de evaluación con el formato "N/M" donde N es la cantidad de calificaciones registradas y M es el total de estudiantes visibles
2. WHEN el docente captura una calificación, THE Indicador_Progreso SHALL actualizar el conteo inmediatamente sin recargar la tabla
3. WHEN el Indicador_Progreso muestra que N es igual a M (columna completa), THE Spreadsheet SHALL aplicar un estilo visual diferenciado al indicador para señalar completitud
4. THE Indicador_Progreso SHALL recalcularse al cambiar los filtros del spreadsheet

### Requirement 5: Ordenamiento por Número de Lista

**User Story:** Como docente de primaria, quiero ordenar los estudiantes por número de lista, para trabajar con el mismo orden que mi lista oficial impresa.

#### Acceptance Criteria

1. THE Spreadsheet SHALL incluir "N° Lista" como opción de ordenamiento en CalificacionesSortControls
2. THE Spreadsheet SHALL usar "N° Lista" como criterio de ordenamiento predeterminado al cargar la pantalla
3. WHEN el docente selecciona ordenamiento por N° Lista, THE Spreadsheet SHALL ordenar los estudiantes por su campo numLista de forma ascendente como dirección predeterminada
4. IF un estudiante no tiene numLista asignado, THEN THE Spreadsheet SHALL colocarlo al final de la lista ordenada

### Requirement 6: Preview de Umbrales en Configuración

**User Story:** Como docente, quiero ver una simulación de cómo se verán las celdas del spreadsheet al ajustar los umbrales, para entender el efecto de mis cambios antes de guardar.

#### Acceptance Criteria

1. THE SeccionUmbral SHALL mostrar una mini-preview de 5 celdas simuladas con valores fijos de ejemplo (2, 5, 6, 8, 10) debajo de la vista previa de bandas existente
2. WHEN el docente modifica el valor del umbral verde o amarillo, THE SeccionUmbral SHALL actualizar el color de fondo de cada celda simulada en tiempo real usando la función getColorForValue con los nuevos umbrales
3. THE SeccionUmbral SHALL mostrar en cada celda simulada el valor numérico y aplicar el mismo estilo visual que CalificacionesCell (fondo verde, amarillo o rojo según umbrales)
4. WHEN los valores de umbral son inválidos, THE SeccionUmbral SHALL mostrar las celdas simuladas con color neutro

### Requirement 7: Exportar Concentrado PDF desde Spreadsheet

**User Story:** Como docente, quiero exportar la tabla de calificaciones actual como PDF, para imprimir o compartir el concentrado con dirección escolar.

#### Acceptance Criteria

1. THE Spreadsheet SHALL mostrar un botón "Exportar PDF" en la barra de acciones de la pantalla
2. WHEN el docente presiona el botón "Exportar PDF", THE Spreadsheet SHALL generar un Concentrado_PDF con la tabla de estudiantes × evaluaciones incluyendo los valores de calificación actuales
3. THE Concentrado_PDF SHALL incluir como encabezado: nombre del grupo, periodo seleccionado (si aplica), asignatura seleccionada (si aplica) y fecha de generación
4. THE Concentrado_PDF SHALL incluir una columna de promedio por estudiante calculada con las evaluaciones visibles
5. THE Concentrado_PDF SHALL aplicar colores de celda según los umbrales configurados usando getColorForValue
6. IF no hay calificaciones capturadas en la vista actual, THEN THE Spreadsheet SHALL deshabilitar el botón "Exportar PDF"
7. THE Spreadsheet SHALL generar el PDF usando las librerías jsPDF y jspdf-autotable

### Requirement 8: Layout 2×2 de Filtros en Tablet

**User Story:** Como docente que usa tablet, quiero que los filtros del spreadsheet se organicen en una cuadrícula 2×2 en lugar de apilarse verticalmente, para aprovechar mejor el espacio de pantalla.

#### Acceptance Criteria

1. WHILE el ancho de pantalla está entre 768px y 1279px, THE Filtros_Spreadsheet SHALL organizar los selectores de filtro en un grid de 2 columnas × 2 filas
2. WHILE el ancho de pantalla es menor a 768px, THE Filtros_Spreadsheet SHALL apilar los filtros verticalmente (una columna)
3. WHILE el ancho de pantalla es igual o mayor a 1280px, THE Filtros_Spreadsheet SHALL mostrar todos los filtros en una sola fila horizontal

### Requirement 9: Indicador de Accesibilidad para Daltonismo

**User Story:** Como docente con daltonismo, quiero que las celdas de color incluyan iconos diferenciadores, para distinguir los niveles de desempeño sin depender del color.

#### Acceptance Criteria

1. THE CalificacionesCell SHALL mostrar un icono sutil junto al valor numérico según el color de la celda: "✓" para verde, "—" para amarillo y "▼" para rojo
2. THE CalificacionesCell SHALL renderizar el icono con un tamaño reducido y opacidad de 0.6 para que sea sutil pero visible
3. WHEN la celda no tiene calificación (color neutro), THE CalificacionesCell SHALL omitir el icono de accesibilidad
4. THE CalificacionesCell SHALL incluir el significado del icono en el atributo aria-label (ejemplo: "Calificación 9, dominio")

### Requirement 10: Deep-Link entre Reportes y Spreadsheet

**User Story:** Como docente, quiero navegar desde la pantalla de reportes al spreadsheet con los mismos filtros aplicados, para revisar los datos fuente de un reporte con un solo clic.

#### Acceptance Criteria

1. THE Reportes SHALL mostrar un enlace "Ver calificaciones" cuando tenga grupo y periodo seleccionados
2. WHEN el docente presiona "Ver calificaciones" en Reportes, THE Sistema SHALL navegar a la ruta /calificaciones-spreadsheet con query parameters que codifiquen grupoId, asignaturaId (si aplica) y periodoId (si aplica)
3. WHEN el Spreadsheet se carga con query parameters de filtros en la URL, THE Spreadsheet SHALL aplicar esos valores como filtros iniciales en lugar de los valores por defecto
4. WHEN el Spreadsheet aplica filtros desde query parameters, THE Spreadsheet SHALL mostrar los datos filtrados correspondientes de forma inmediata
5. IF un query parameter referencia un ID que no existe en la base de datos, THEN THE Spreadsheet SHALL ignorar ese parámetro y usar el valor por defecto para ese filtro
