# Requirements Document

## Introduction

Mejoras pedagógicas para la sección de reportes del sistema de Trackeo de Calificaciones, orientadas a docentes de educación primaria en México. Las mejoras alinean el sistema con los requerimientos oficiales de la SEP (Secretaría de Educación Pública), facilitan la comunicación con padres de familia mediante reportes más informativos, y proveen análisis útiles para juntas del Consejo Técnico Escolar (CTE). Incluyen: promedios en el spreadsheet, comparativo alumno vs grupo, desglose de ponderaciones, escala de desempeño oficial SEP, gráfica de evolución trimestral, correlación asistencia-calificaciones, templates de recomendaciones, agrupaciones en reportes, datos institucionales en PDFs y presets SEP para periodos.

## Glossary

- **Sistema_Reportes**: Conjunto de pantallas y servicios que generan y presentan reportes de calificaciones del sistema (ReportesScreen, ReportePadreScreen, reportePadreService, reportesService)
- **Spreadsheet**: Vista tabular de calificaciones en la pantalla de calificaciones donde las filas son estudiantes y las columnas son evaluaciones
- **Reporte_Padres**: Documento generado para comunicar a los padres de familia el desempeño de un estudiante en un periodo, disponible como PDF y texto WhatsApp
- **Escala_SEP**: Escala oficial de niveles de desempeño de la Secretaría de Educación Pública de México con 4 niveles: I (5), II (6-7), III (8-9), IV (10)
- **CTE**: Consejo Técnico Escolar, espacio de reunión de los docentes para analizar el rendimiento académico del plantel
- **Ponderación**: Peso porcentual asignado a un área de evaluación (Examen, Tarea, Participación) para calcular la calificación final de una asignatura
- **Agrupación_Asignaturas**: Configuración que permite promediar múltiples asignaturas como una sola calificación (ej. Español + Inglés = Lenguaje), almacenada en tabla agrupacionAsignaturas
- **Promedio_Grupo**: Calificación promedio de todos los estudiantes activos de un grupo en un periodo, calculada por la función getGroupAverage de gradeService
- **Trimestre**: Periodo académico oficial SEP que divide el ciclo escolar en 3 partes (Sept-Nov, Dic-Mar, Abr-Jul)
- **CCT**: Clave del Centro de Trabajo, identificador único oficial de cada escuela en México asignado por la SEP
- **Datos_Escuela**: Información institucional almacenada en la tabla configuracion que incluye nombre de la escuela, CCT y nombre del maestro
- **Template_Recomendación**: Texto sugerido de observaciones para padres, generado según el nivel de desempeño SEP del alumno

## Requirements

### Requirement 1: Promedios Visibles en el Spreadsheet

**User Story:** Como docente, quiero ver el promedio de cada alumno y el promedio del grupo directamente en la tabla de calificaciones, para facilitar el llenado de boletas SEP sin necesidad de calcular manualmente.

#### Acceptance Criteria

1. WHEN el Spreadsheet se renderiza con calificaciones visibles, THE Sistema_Reportes SHALL mostrar una columna "Promedio" al final de cada fila de estudiante con el promedio aritmético de las calificaciones visibles en esa fila, redondeado a 1 decimal
2. WHEN el Spreadsheet se renderiza con calificaciones visibles, THE Sistema_Reportes SHALL mostrar una fila "Promedio del grupo" al final de la tabla con el promedio de cada columna de evaluación, redondeado a 1 decimal
3. WHEN un estudiante no tiene calificaciones registradas en ninguna evaluación visible, THE Sistema_Reportes SHALL mostrar "—" en la celda de promedio de ese estudiante
4. WHEN una columna de evaluación no tiene calificaciones registradas para ningún estudiante, THE Sistema_Reportes SHALL mostrar "—" en la celda de promedio del grupo para esa columna
5. WHEN el docente modifica una calificación en el Spreadsheet, THE Sistema_Reportes SHALL recalcular automáticamente el promedio del estudiante afectado y el promedio del grupo para la columna modificada

### Requirement 2: Comparativo Alumno vs Grupo en Reporte para Padres

**User Story:** Como docente, quiero que el reporte para padres incluya el promedio del alumno junto al promedio del grupo, para que los padres tengan un marco de referencia sobre el desempeño de su hijo.

#### Acceptance Criteria

1. WHEN se genera un Reporte_Padres individual, THE Sistema_Reportes SHALL incluir una línea "Promedio de su hijo: X | Promedio del grupo: Y" donde X es el promedio general del estudiante y Y es el promedio general del grupo para el mismo periodo
2. WHEN se genera el PDF del Reporte_Padres, THE Sistema_Reportes SHALL incluir la línea de comparativo alumno vs grupo en la sección de calificaciones
3. WHEN se genera el texto WhatsApp del Reporte_Padres, THE Sistema_Reportes SHALL incluir el comparativo con formato "📊 Promedio de su hijo: X | Promedio del grupo: Y"
4. WHEN el ReportePreview se renderiza, THE Sistema_Reportes SHALL mostrar visualmente el comparativo alumno vs grupo debajo de la tabla de calificaciones
5. IF el estudiante no tiene calificaciones en el periodo seleccionado, THEN THE Sistema_Reportes SHALL omitir la línea de comparativo en el reporte

### Requirement 3: Ponderaciones Visibles en Reporte para Padres

**User Story:** Como docente, quiero que el reporte para padres muestre el desglose de ponderaciones por asignatura, para que los padres entiendan qué áreas de evaluación afectaron el promedio de su hijo.

#### Acceptance Criteria

1. WHEN se genera un Reporte_Padres y existen ponderaciones configuradas para las asignaturas del periodo, THE Sistema_Reportes SHALL incluir una mini-tabla por asignatura con el formato "Área (Peso%): Calificación" y el resultado ponderado final
2. WHEN se genera el PDF del Reporte_Padres, THE Sistema_Reportes SHALL incluir la sección de desglose de ponderaciones después de la tabla de calificaciones principales
3. WHEN se genera el ReportePreview, THE Sistema_Reportes SHALL mostrar el desglose de ponderaciones en un formato colapsable por asignatura
4. IF una asignatura no tiene ponderaciones configuradas para el periodo, THEN THE Sistema_Reportes SHALL mostrar únicamente el promedio simple sin desglose para esa asignatura
5. IF un área de evaluación no tiene calificaciones registradas para el estudiante, THEN THE Sistema_Reportes SHALL mostrar "Sin dato" en la celda correspondiente del desglose

### Requirement 4: Escala de Desempeño Oficial SEP en PDF

**User Story:** Como docente, quiero que el PDF del reporte incluya la escala de referencia oficial de la SEP con los 4 niveles y sus descriptores, para que los padres comprendan el significado de cada nivel de desempeño.

#### Acceptance Criteria

1. WHEN se genera el PDF del Reporte_Padres, THE Sistema_Reportes SHALL incluir un bloque "Escala de Referencia SEP" con los 4 niveles: Nivel IV (10) - Dominio sobresaliente, Nivel III (8-9) - Dominio satisfactorio, Nivel II (6-7) - Dominio básico, Nivel I (5 o menos) - Dominio insuficiente
2. THE Sistema_Reportes SHALL posicionar el bloque de Escala de Referencia SEP después de la sección de calificaciones y antes de la sección de asistencia en el PDF
3. WHEN se genera el ReportePreview, THE Sistema_Reportes SHALL mostrar la escala de referencia SEP como una tabla informativa con los 4 niveles y sus descriptores
4. WHEN se genera el PDF en lote para todo el grupo, THE Sistema_Reportes SHALL incluir el bloque de Escala de Referencia SEP en cada página de estudiante

### Requirement 5: Gráfica de Evolución Trimestral

**User Story:** Como docente, quiero visualizar una gráfica de líneas que muestre la evolución del promedio del alumno y del grupo a lo largo de los trimestres, para presentar tendencias en juntas de CTE.

#### Acceptance Criteria

1. WHEN el docente accede a ReportesScreen con un grupo seleccionado, THE Sistema_Reportes SHALL mostrar una gráfica de líneas (LineChart) con el eje X representando los periodos configurados y el eje Y representando el promedio (escala 0-10)
2. WHEN el docente selecciona un alumno específico, THE Sistema_Reportes SHALL mostrar dos líneas en la gráfica: una para el promedio del alumno por periodo y otra para el promedio del grupo por periodo
3. WHEN el docente selecciona "Todos" (reporte grupal), THE Sistema_Reportes SHALL mostrar una sola línea con el promedio del grupo por periodo
4. IF un periodo no tiene calificaciones registradas, THEN THE Sistema_Reportes SHALL omitir ese punto en la línea correspondiente sin interrumpir la conexión entre puntos adyacentes con datos
5. THE Sistema_Reportes SHALL utilizar el componente LineChart de la librería Recharts para renderizar la gráfica de evolución trimestral
6. THE Sistema_Reportes SHALL mostrar una leyenda que identifique cada línea ("Alumno" y "Grupo") con colores diferenciados

### Requirement 6: Correlación Asistencia-Calificaciones

**User Story:** Como docente, quiero ver un análisis de correlación entre asistencia y calificaciones en la pantalla de reportes, para justificar intervenciones pedagógicas ante el CTE con datos objetivos.

#### Acceptance Criteria

1. WHEN el docente accede a ReportesScreen con un grupo seleccionado, THE Sistema_Reportes SHALL mostrar una sección "Alertas de Correlación" que analice la relación entre asistencia y calificaciones del grupo
2. WHEN existen estudiantes con asistencia menor al 80%, THE Sistema_Reportes SHALL calcular la diferencia de promedio entre estudiantes con asistencia menor al 80% y el resto del grupo, mostrando el mensaje "Los alumnos con asistencia <80% tienen promedio X puntos menor que el resto"
3. IF todos los estudiantes del grupo tienen asistencia de 80% o superior, THEN THE Sistema_Reportes SHALL mostrar el mensaje "Todos los alumnos mantienen asistencia adecuada (≥80%)"
4. IF no hay registros de asistencia para el periodo seleccionado, THEN THE Sistema_Reportes SHALL mostrar el mensaje "Sin datos de asistencia para calcular correlación"
5. THE Sistema_Reportes SHALL calcular la correlación usando los datos de asistencia y calificaciones del periodo (bimestre) seleccionado en los filtros de ReportesScreen

### Requirement 7: Templates de Recomendaciones para Padres

**User Story:** Como docente, quiero que el sistema auto-sugiera textos de observaciones según el nivel de desempeño del alumno, para agilizar la generación de reportes sin tener que redactar desde cero cada vez.

#### Acceptance Criteria

1. WHEN se genera un Reporte_Padres y el campo de observaciones está vacío, THE Sistema_Reportes SHALL mostrar una sugerencia de texto basada en el nivel de desempeño general del alumno
2. THE Sistema_Reportes SHALL proveer templates diferenciados para cada nivel SEP: Nivel IV (felicitación y motivación para mantener el nivel), Nivel III (reconocimiento con sugerencias de mejora), Nivel II (áreas de oportunidad y recomendaciones de apoyo en casa), Nivel I (alerta con plan de acción y solicitud de reunión)
3. WHEN el docente visualiza la sugerencia de template, THE Sistema_Reportes SHALL ofrecer tres opciones: "Aceptar" (inserta el texto tal cual), "Editar" (inserta el texto en modo editable) e "Ignorar" (deja el campo vacío)
4. WHEN el docente acepta o edita un template, THE Sistema_Reportes SHALL insertar el texto en el campo de observaciones del Reporte_Padres con un máximo de 500 caracteres
5. IF el alumno tiene áreas de mejora identificadas, THEN THE Sistema_Reportes SHALL incluir en el template las asignaturas con nivel bajo como parte de las recomendaciones específicas

### Requirement 8: Agrupaciones Reflejadas en Reportes

**User Story:** Como docente, quiero que las agrupaciones de asignaturas configuradas se reflejen en los reportes, para que la información sea coherente con la estructura curricular que manejo.

#### Acceptance Criteria

1. WHEN el docente accede a ReportesScreen, THE Sistema_Reportes SHALL mostrar un toggle "Vista por agrupación" que permita alternar entre vista individual de asignaturas y vista agrupada
2. WHEN el toggle "Vista por agrupación" está activado y existen agrupaciones configuradas, THE Sistema_Reportes SHALL mostrar en el RadarChart las asignaturas agrupadas como un solo eje con el promedio de la agrupación calculado por calcularPromedioAgrupacion
3. WHEN el toggle "Vista por agrupación" está activado, THE Sistema_Reportes SHALL reemplazar en la tabla de calificaciones del Reporte_Padres las asignaturas miembro de una agrupación por una sola fila con el nombre de la agrupación y su promedio calculado
4. IF no existen agrupaciones configuradas, THEN THE Sistema_Reportes SHALL deshabilitar el toggle "Vista por agrupación" y mostrar un tooltip indicando "Configure agrupaciones en el Centro de Configuración"
5. WHEN la vista por agrupación está activada y una agrupación no tiene calificaciones para el periodo, THE Sistema_Reportes SHALL mostrar "Sin calificación" para esa agrupación

### Requirement 9: Datos de Escuela en PDFs

**User Story:** Como docente, quiero que los PDFs generados incluyan los datos de mi escuela (nombre, CCT y nombre del maestro), para que los documentos tengan validez institucional.

#### Acceptance Criteria

1. THE Sistema_Reportes SHALL incluir en el encabezado de todos los PDFs generados: nombre de la escuela, CCT y nombre del maestro, obtenidos de la tabla configuracion con las claves "nombre_escuela", "cct_escuela" y "nombre_maestro"
2. WHEN los datos de escuela no están configurados, THE Sistema_Reportes SHALL generar el PDF sin el bloque de datos institucionales y mostrar una advertencia al docente indicando "Configure los datos de su escuela en el Centro de Configuración para incluirlos en los PDFs"
3. WHEN el docente accede al Centro de Configuración, THE Sistema_Reportes SHALL permitir configurar los campos: nombre de la escuela (máximo 100 caracteres), CCT (formato alfanumérico de 10 caracteres) y nombre del maestro (máximo 100 caracteres)
4. WHEN se genera un PDF en lote, THE Sistema_Reportes SHALL incluir los datos de escuela en el encabezado de cada página

### Requirement 10: Presets SEP para Periodos

**User Story:** Como docente, quiero un botón que pre-llene las fechas de los 3 trimestres SEP del ciclo escolar actual, para no tener que calcular manualmente las fechas de cada periodo.

#### Acceptance Criteria

1. WHEN el docente accede a la sección de Ciclo Escolar en el Centro de Configuración, THE Sistema_Reportes SHALL mostrar un botón "Usar distribución SEP oficial" en el formulario de creación de ciclo escolar
2. WHEN el docente presiona "Usar distribución SEP oficial", THE Sistema_Reportes SHALL pre-llenar automáticamente el tipo de división como "trimestre" y las fechas de los 3 periodos según el calendario oficial SEP: Trimestre 1 (septiembre-noviembre), Trimestre 2 (diciembre-marzo), Trimestre 3 (abril-julio)
3. WHEN el docente presiona "Usar distribución SEP oficial", THE Sistema_Reportes SHALL calcular el año del ciclo escolar basándose en la fecha actual: si el mes actual es entre agosto y diciembre, el ciclo inicia en el año actual; si es entre enero y julio, el ciclo inició el año anterior
4. WHEN las fechas del preset SEP se pre-llenan, THE Sistema_Reportes SHALL permitir al docente editar las fechas antes de guardar el ciclo escolar
5. THE Sistema_Reportes SHALL pre-llenar las fechas específicas del preset SEP con: Trimestre 1 (1 septiembre - 30 noviembre), Trimestre 2 (1 diciembre - 31 marzo), Trimestre 3 (1 abril - 15 julio)
