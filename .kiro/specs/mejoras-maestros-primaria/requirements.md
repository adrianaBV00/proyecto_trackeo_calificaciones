# Requirements Document

## Introduction

Conjunto de 10 mejoras para la PWA de Trackeo de Calificaciones orientadas a maestros de primaria en México. Estas funcionalidades optimizan el flujo de trabajo diario en el aula: registro rápido de conducta y participación, planeación semanal alineada al currículo SEP, reportes para padres de familia, rúbricas predefinidas por grado, listas de cotejo, pase de lista express, avisos y recordatorios, etiquetas de necesidades especiales (BAP), importación de listados oficiales SIIE/SIGE, y un modo "clase en vivo" que integra temporizador, selector aleatorio y registro de puntos en una sola pantalla. Todo funciona offline, con interfaz en español y diseño amigable con targets táctiles grandes.

## Glossary

- **Aplicacion**: La aplicación web progresiva (PWA) de trackeo de calificaciones
- **Maestro**: Usuario principal del sistema, docente de nivel primaria que registra y consulta información
- **Estudiante**: Alumno de primaria registrado en un Grupo
- **Grupo**: Conjunto de estudiantes asignados a un Maestro
- **Conducta**: Registro cualitativo del comportamiento de un Estudiante durante una sesión de clase
- **Participacion**: Registro de intervenciones activas de un Estudiante durante una sesión de clase
- **Sticker**: Elemento visual (estrella, carita, medalla) que representa un punto positivo o negativo de Conducta o Participacion
- **Planeacion_Semanal**: Vista de planificación que organiza las actividades del Maestro por semana vinculadas al currículo SEP
- **Aprendizaje_Esperado**: Objetivo de aprendizaje definido por la SEP para un grado y asignatura específicos
- **SEP**: Secretaría de Educación Pública de México, entidad que define el currículo oficial
- **Periodo**: Segmento temporal del ciclo escolar (trimestre) en el que se reportan calificaciones
- **Reporte_Padre**: Resumen generado por Estudiante que incluye calificaciones, asistencia, conducta y observaciones para comunicar a padres de familia
- **Rubrica**: Instrumento de evaluación con criterios y niveles de desempeño predefinidos alineados a la SEP
- **Nivel_Desempeno**: Clasificación SEP del logro del Estudiante: Nivel IV (Destacado), Nivel III (Satisfactorio), Nivel II (En desarrollo), Nivel I (Requiere apoyo)
- **Lista_Cotejo**: Lista de verificación con ítems que se marcan como cumplidos o no cumplidos por cada Estudiante
- **Pase_Lista**: Proceso de registro de asistencia diaria de un Grupo
- **Aviso**: Notificación programada o automática que recuerda al Maestro sobre fechas y tareas pendientes
- **CTE**: Consejo Técnico Escolar, reunión mensual de docentes establecida por la SEP
- **BAP**: Barreras para el Aprendizaje y la Participación, etiqueta de educación inclusiva para estudiantes que requieren seguimiento diferenciado
- **SIIE**: Sistema Integral de Información Educativa, plataforma de la SEP para gestión escolar
- **SIGE**: Sistema de Información y Gestión Educativa, sistema estatal de la SEP para listas oficiales
- **Modo_Clase_Vivo**: Pantalla integrada de clase en tiempo real que combina temporizador, selector aleatorio y registro rápido de puntos
- **Temporizador**: Cronómetro regresivo configurable para actividades dentro del Modo_Clase_Vivo
- **Selector_Aleatorio**: Componente que elige un Estudiante al azar del Grupo para participar

## Requirements

### Requirement 1: Registro rápido de conducta y participación

**User Story:** Como maestro, quiero registrar conducta y participación de mis estudiantes con un solo toque durante la clase, para no interrumpir el flujo de la sesión abriendo formularios.

#### Acceptance Criteria

1. WHEN el Maestro accede al registro de Conducta de un Grupo, THE Aplicacion SHALL mostrar la lista completa de Estudiantes del Grupo en una sola vista con botones de Sticker (estrella positiva, alerta negativa) visibles junto a cada nombre, con áreas táctiles mínimas de 44×44 píxeles
2. WHEN el Maestro toca un Sticker positivo o negativo junto a un Estudiante, THE Aplicacion SHALL registrar el evento de Conducta asociado al Estudiante, Grupo, fecha y hora actual del dispositivo en un tiempo máximo de 300 milisegundos sin abrir formularios ni diálogos de confirmación, y SHALL mostrar retroalimentación visual inmediata incrementando el contador del Estudiante y aplicando una animación breve al Sticker tocado
3. WHEN el Maestro toca un Sticker de Participacion junto a un Estudiante, THE Aplicacion SHALL registrar el evento de Participacion asociado al Estudiante, Grupo, fecha y hora actual del dispositivo en un tiempo máximo de 300 milisegundos sin requerir confirmación adicional, y SHALL mostrar retroalimentación visual inmediata incrementando el contador del Estudiante
4. THE Aplicacion SHALL mostrar un contador visible junto a cada Estudiante con el total de Stickers positivos y negativos acumulados en el día calendario actual (00:00 a 23:59 hora local del dispositivo)
5. WHEN el Maestro selecciona un Estudiante en la vista de Conducta, THE Aplicacion SHALL mostrar el historial de Conducta y Participacion de los últimos 30 días con fecha, tipo de Sticker y total por día
6. THE Aplicacion SHALL permitir al Maestro deshacer el último Sticker registrado dentro de los 5 segundos posteriores al toque, mostrando un botón flotante de "Deshacer" durante ese periodo
7. THE Aplicacion SHALL ofrecer al menos 4 tipos de Sticker: estrella (participación positiva), pulgar arriba (buena conducta), alerta (conducta negativa) y mano levantada (participación voluntaria), y SHALL permitir al Maestro agregar, renombrar o eliminar tipos de Sticker personalizados hasta un máximo de 8 tipos totales
8. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL almacenar todos los registros de Conducta y Participacion en IndexedDB con marca de tiempo para sincronización posterior
9. IF el registro de un Sticker falla al almacenarse en IndexedDB, THEN THE Aplicacion SHALL mostrar un mensaje de error indicando que el registro no se guardó, SHALL revertir el incremento del contador del Estudiante afectado y SHALL permitir al Maestro reintentar el registro

### Requirement 2: Planeación semanal integrada

**User Story:** Como maestro, quiero planificar mi semana vinculando los aprendizajes esperados de la SEP con mis evaluaciones y asistencia, para tener una vista unificada de mi trabajo pedagógico.

#### Acceptance Criteria

1. WHEN el Maestro accede a la Planeacion_Semanal, THE Aplicacion SHALL mostrar una vista de 5 días (lunes a viernes) con columnas por día y filas por asignatura del Grupo activo
2. WHEN el Maestro selecciona una celda de día y asignatura, THE Aplicacion SHALL permitir vincular entre 1 y 10 Aprendizajes_Esperados desde un catálogo filtrado por grado y asignatura del Grupo
3. THE Aplicacion SHALL incluir un catálogo de Aprendizajes_Esperados del currículo SEP vigente organizado por grado (1° a 6°), asignatura y bloque temático
4. WHEN el Maestro marca un Aprendizaje_Esperado como trabajado en un día, THE Aplicacion SHALL registrar la fecha de trabajo y mostrar un indicador visual de completado en la celda correspondiente
5. THE Aplicacion SHALL mostrar en la Planeacion_Semanal las evaluaciones programadas del Calendario como indicadores en la celda del día y asignatura correspondientes, y un resumen de Asistencia del Grupo (total presentes, ausentes, retardos) por día en el encabezado de cada columna
6. WHEN el Maestro navega entre semanas, THE Aplicacion SHALL cargar la planificación de la semana seleccionada en un máximo de 2 segundos conservando los vínculos previamente establecidos
7. WHEN el Maestro duplica la planificación de una semana anterior, THE Aplicacion SHALL copiar los Aprendizajes_Esperados vinculados a cada celda sin copiar el estado de "trabajado", permitiendo editar los contenidos copiados en la nueva semana
8. THE Aplicacion SHALL mostrar un resumen de cobertura curricular indicando el porcentaje de Aprendizajes_Esperados trabajados respecto al total del grado y asignatura en el ciclo escolar
9. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL permitir crear y editar la Planeacion_Semanal almacenando los datos en IndexedDB
10. IF el Maestro accede a la Planeacion_Semanal sin tener un Grupo activo seleccionado, THEN THE Aplicacion SHALL mostrar un mensaje indicando que debe seleccionar un Grupo antes de planificar y un enlace a la selección de Grupo

### Requirement 3: Reportes para padres de familia

**User Story:** Como maestro, quiero generar reportes automáticos por estudiante para entregar a los padres en reuniones o enviar por WhatsApp, para comunicar el desempeño de forma clara y profesional.

#### Acceptance Criteria

1. WHEN el Maestro solicita un Reporte_Padre para un Estudiante, THE Aplicacion SHALL generar un resumen que incluya: calificaciones promedio por asignatura del Periodo activo con Nivel_Desempeno correspondiente, porcentaje de asistencia (días presentes dividido entre días hábiles transcurridos del Periodo), resumen de Conducta (total de Stickers positivos y negativos), y una sección de áreas de mejora listando las asignaturas donde el Estudiante se encuentra en Nivel II (En desarrollo) o Nivel I (Requiere apoyo)
2. THE Aplicacion SHALL estructurar el Reporte_Padre con secciones separadas por encabezados visibles: encabezado con nombre del Estudiante y Grupo, tabla de calificaciones por asignatura con Nivel_Desempeno, representación visual del porcentaje de asistencia, sección de conducta con totales de Stickers, y sección de áreas de mejora con las asignaturas identificadas en el criterio 1
3. WHEN el Maestro genera el Reporte_Padre, THE Aplicacion SHALL ofrecer opciones de exportación: generar documento PDF descargable y compartir como texto formateado a través de la interfaz de compartir del dispositivo
4. THE Aplicacion SHALL generar el documento PDF del Reporte_Padre en tamaño carta con fuente de mínimo 11 puntos, incluyendo el nombre de la escuela, nombre del Maestro, fecha de generación y firma del docente como campo opcional, en un tiempo máximo de 10 segundos para un reporte individual
5. WHEN el Maestro selecciona compartir por WhatsApp, THE Aplicacion SHALL generar un texto formateado de máximo 2000 caracteres con el resumen del Reporte_Padre (nombre del Estudiante, calificaciones por asignatura con Nivel_Desempeno, porcentaje de asistencia y áreas de mejora) y abrir la interfaz de compartir del dispositivo con el contenido prellenado
6. THE Aplicacion SHALL permitir al Maestro generar Reportes_Padre en lote para todos los Estudiantes de un Grupo, creando un PDF individual por Estudiante o un PDF consolidado con un Estudiante por página, en un tiempo máximo de 60 segundos para un Grupo completo
7. WHEN el Maestro genera un Reporte_Padre, THE Aplicacion SHALL permitir agregar observaciones personalizadas de texto libre (máximo 500 caracteres) antes de exportar
8. IF un Estudiante no tiene calificaciones registradas en el Periodo activo, THEN THE Aplicacion SHALL indicar en la sección de calificaciones del Reporte_Padre un mensaje indicando que no hay datos disponibles para ese Periodo sin generar secciones vacías
9. IF un Estudiante no tiene registros de asistencia o de Conducta en el Periodo activo, THEN THE Aplicacion SHALL indicar en la sección correspondiente del Reporte_Padre que no hay datos disponibles para ese Periodo, generando las demás secciones con la información existente

### Requirement 4: Rúbricas predefinidas por grado y asignatura

**User Story:** Como maestro, quiero aplicar rúbricas predefinidas alineadas a los niveles de logro de la SEP con un solo toque, para evaluar de forma consistente sin crear instrumentos desde cero.

#### Acceptance Criteria

1. THE Aplicacion SHALL incluir un catálogo de Rubricas predefinidas organizadas por grado (1° a 6°) y asignatura, con al menos una Rubrica por combinación de grado y asignatura, y criterios de evaluación alineados a los cuatro Niveles_Desempeno de la SEP
2. WHEN el Maestro selecciona una Rubrica del catálogo, THE Aplicacion SHALL mostrar los criterios de evaluación con descriptores para cada Nivel_Desempeno: Nivel IV Destacado (10-9), Nivel III Satisfactorio (8-7), Nivel II En desarrollo (6-5), Nivel I Requiere apoyo (4 o menos)
3. WHEN el Maestro aplica una Rubrica a una Evaluacion, THE Aplicacion SHALL mostrar la lista de Estudiantes del Grupo con los criterios de la Rubrica y permitir seleccionar el Nivel_Desempeno de cada criterio por Estudiante con un solo toque en botones con área táctil mínima de 44×44 píxeles
4. WHEN el Maestro selecciona el Nivel_Desempeno para todos los criterios de un Estudiante, THE Aplicacion SHALL calcular automáticamente la calificación numérica resultante como promedio de los valores numéricos asignados a cada nivel seleccionado (Nivel IV = 10, Nivel III = 8, Nivel II = 6, Nivel I = 5), redondeando el resultado a un decimal
5. THE Aplicacion SHALL permitir al Maestro crear Rubricas personalizadas definiendo: nombre (máximo 100 caracteres), asignatura, entre 2 y 6 criterios de evaluación (nombre de criterio máximo 80 caracteres), y descriptores para cada Nivel_Desempeno por criterio (máximo 200 caracteres por descriptor)
6. THE Aplicacion SHALL permitir al Maestro duplicar una Rubrica del catálogo para editarla y guardarla como Rubrica personalizada
7. IF el Maestro aplica una Rubrica a un Estudiante que ya tiene calificación en la misma Evaluacion, THEN THE Aplicacion SHALL mostrar la calificación existente y solicitar confirmación antes de reemplazarla con el resultado de la Rubrica
8. WHILE el Maestro no ha seleccionado Nivel_Desempeno en todos los criterios de un Estudiante, THE Aplicacion SHALL mostrar la cantidad de criterios pendientes e inhabilitar el cálculo de calificación final para ese Estudiante
9. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL permitir consultar el catálogo de Rubricas, aplicar Rubricas a Evaluaciones y crear Rubricas personalizadas almacenando todos los datos en IndexedDB

### Requirement 5: Listas de cotejo rápidas

**User Story:** Como maestro, quiero usar listas de cotejo para verificar rápidamente si mis estudiantes cumplen con tareas, materiales o uniforme, para llevar control diario sin escribir notas largas.

#### Acceptance Criteria

1. THE Aplicacion SHALL permitir al Maestro crear Listas_Cotejo con nombre (máximo 100 caracteres), lista de ítems verificables (mínimo 1, máximo 20 ítems por lista, cada ítem de máximo 80 caracteres) y Grupo asociado, requiriendo al menos un nombre no vacío y un ítem para guardar
2. WHEN el Maestro activa una Lista_Cotejo para un Grupo, THE Aplicacion SHALL mostrar todos los Estudiantes del Grupo en filas con los ítems de la lista como columnas de checkboxes con áreas táctiles mínimas de 44×44 píxeles, permitiendo marcar o desmarcar con un solo toque
3. THE Aplicacion SHALL incluir plantillas predefinidas de Listas_Cotejo para: tarea entregada, materiales completos, uniforme, firma de padres en circulares, y libros del día
4. WHEN el Maestro toca el botón "Guardar" en una Lista_Cotejo activa, THE Aplicacion SHALL almacenar el registro con fecha actual, Grupo, Lista_Cotejo asociada y estado (marcado o no marcado) de cada ítem por cada Estudiante del Grupo
5. WHEN el Maestro consulta el historial de una Lista_Cotejo, THE Aplicacion SHALL mostrar una tabla con Estudiantes en filas y las últimas 30 fechas de aplicación en columnas, indicando el porcentaje de cumplimiento por Estudiante y por fecha
6. THE Aplicacion SHALL permitir al Maestro duplicar una plantilla predefinida para crear una Lista_Cotejo personalizada editando los ítems
7. THE Aplicacion SHALL calcular y mostrar el porcentaje de cumplimiento general del Grupo por cada aplicación de la Lista_Cotejo (total de ítems marcados dividido entre total de ítems posibles, multiplicado por 100)
8. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL almacenar todos los registros de Listas_Cotejo en IndexedDB con marca de tiempo para sincronización posterior
9. THE Aplicacion SHALL permitir al Maestro editar el nombre y los ítems de una Lista_Cotejo personalizada, y eliminarla si no tiene registros de historial asociados; si tiene registros asociados, THE Aplicacion SHALL solicitar confirmación antes de eliminar indicando que se perderá el historial
10. IF el Maestro intenta guardar una Lista_Cotejo con nombre vacío o sin ítems definidos, THEN THE Aplicacion SHALL mostrar un mensaje de error indicando los campos requeridos faltantes sin cerrar el formulario de edición

### Requirement 6: Vista "Pase de lista express"

**User Story:** Como maestro, quiero tomar lista de asistencia en menos de 30 segundos con botones grandes y sin scroll, para no perder tiempo de clase en procesos administrativos.

#### Acceptance Criteria

1. WHEN el Maestro activa el Pase_Lista express para un Grupo, THE Aplicacion SHALL mostrar todos los Estudiantes del Grupo (hasta 60) en una cuadrícula en una sola pantalla sin necesidad de scroll, con el nombre abreviado (primer nombre y primer apellido) y botones de estado visibles
2. THE Aplicacion SHALL mostrar tres botones de estado por Estudiante: Presente (color Éxito), Ausente (color Peligro) y Retardo (color Alerta), con áreas táctiles mínimas de 48×48 píxeles
3. WHEN el Maestro toca un botón de estado, THE Aplicacion SHALL registrar el estado del Estudiante sin requerir confirmación adicional y mostrar retroalimentación visual en un máximo de 300 milisegundos coloreando la celda del Estudiante con el color del estado seleccionado
4. WHEN el Maestro activa el Pase_Lista express para un Grupo, THE Aplicacion SHALL marcar automáticamente a todos los Estudiantes como "Presente" para que el Maestro solo necesite marcar ausencias y retardos
5. THE Aplicacion SHALL mostrar un botón de "Guardar asistencia" de forma permanente durante el Pase_Lista express que, al ser tocado por el Maestro, almacene el registro completo de estados asociado al Grupo y fecha actual
6. WHILE el Maestro se encuentra en el proceso de Pase_Lista express, THE Aplicacion SHALL mostrar un contador actualizado dentro de los 300 milisegundos posteriores a cada cambio de estado indicando: total de presentes, ausentes y retardos
7. IF el Grupo tiene más de 40 Estudiantes, THEN THE Aplicacion SHALL reducir el tamaño de las celdas proporcionalmente manteniendo la legibilidad y los targets táctiles mínimos de 44×44 píxeles, sin introducir scroll
8. IF el Maestro intenta registrar Pase_Lista para una fecha que ya tiene registro, THEN THE Aplicacion SHALL cargar el registro existente permitiendo modificar estados individuales y guardar los cambios
9. IF el almacenamiento del registro de asistencia falla, THEN THE Aplicacion SHALL mostrar un mensaje de error indicando que no se pudo guardar la asistencia, conservar los estados seleccionados en pantalla y permitir al Maestro reintentar la operación
10. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL permitir el uso completo del Pase_Lista express almacenando los registros de asistencia en IndexedDB con fecha y Grupo para sincronización posterior

### Requirement 7: Avisos y recordatorios

**User Story:** Como maestro, quiero recibir avisos automáticos sobre fechas de entrega de evaluaciones, reuniones de padres, CTE y cierres de periodo, para no olvidar compromisos importantes.

#### Acceptance Criteria

1. WHEN el Maestro abre la Aplicacion o cuando el reloj del dispositivo cruza el inicio de un nuevo día (00:00 hora local), THE Aplicacion SHALL generar Avisos automáticos 3 días antes y 1 día antes de: fechas de evaluaciones programadas en el Calendario, reuniones de padres de familia y fechas de cierre de Periodo, sin crear Avisos duplicados si el Aviso para el mismo evento y anticipación ya existe
2. WHEN el Maestro abre la Aplicacion o cuando el reloj del dispositivo cruza el inicio de un nuevo día (00:00 hora local), THE Aplicacion SHALL generar Avisos automáticos 7 días antes y 1 día antes de las fechas de CTE registradas en el Calendario, sin crear Avisos duplicados si el Aviso para el mismo evento y anticipación ya existe
3. WHEN existe al menos un Aviso no leído, THE Aplicacion SHALL mostrar un indicador numérico (badge) en el ícono de notificaciones de la navegación principal con la cantidad de Avisos no leídos, mostrando "99+" cuando la cantidad supere 99
4. WHEN el Maestro accede a la sección de Avisos, THE Aplicacion SHALL mostrar la lista de notificaciones ordenadas de más reciente a más antigua con: título del evento, fecha del evento, tipo (evaluación, reunión, CTE, cierre de periodo) y estado leído/no leído
5. THE Aplicacion SHALL permitir al Maestro crear Avisos personalizados con: título (máximo 100 caracteres), fecha y hora del recordatorio (únicamente fechas futuras respecto al momento de creación), y descripción opcional (máximo 200 caracteres)
6. IF el Maestro intenta crear un Aviso personalizado con una fecha y hora anterior al momento actual, THEN THE Aplicacion SHALL mostrar un mensaje de error indicando que la fecha debe ser futura e impedir el guardado
7. WHEN la fecha y hora de un Aviso llega mientras la Aplicacion está abierta, THE Aplicacion SHALL mostrar una notificación tipo toast visible durante 5 segundos con el título del Aviso y un enlace para ver el detalle
8. IF el navegador del dispositivo soporta notificaciones push y el Maestro ha otorgado permiso, THEN THE Aplicacion SHALL enviar notificaciones del sistema operativo para los Avisos incluso cuando la Aplicacion no está en primer plano
9. THE Aplicacion SHALL permitir al Maestro marcar un Aviso como leído o eliminarlo de la lista sin afectar el evento asociado en el Calendario
10. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL generar y mostrar los Avisos basándose en los datos almacenados localmente en IndexedDB

### Requirement 8: Etiquetas de necesidades especiales (BAP)

**User Story:** Como maestro, quiero marcar estudiantes con Barreras para el Aprendizaje y la Participación (BAP) para darles seguimiento diferenciado y generar reportes específicos, cumpliendo con los lineamientos de educación inclusiva.

#### Acceptance Criteria

1. THE Aplicacion SHALL permitir al Maestro asignar una o más etiquetas BAP a cualquier Estudiante de un Grupo, seleccionando el tipo de barrera de un catálogo que incluya: discapacidad, aptitudes sobresalientes, dificultades de aprendizaje, conducta y contexto social, permitiendo un máximo de 3 etiquetas BAP activas simultáneamente por Estudiante
2. WHEN el Maestro asigna una etiqueta BAP a un Estudiante, THE Aplicacion SHALL solicitar una descripción obligatoria de la adecuación curricular (entre 10 y 300 caracteres) y la fecha de inicio del seguimiento (predeterminada a la fecha actual, editable a cualquier fecha dentro del ciclo escolar vigente)
3. THE Aplicacion SHALL mostrar un indicador visual (ícono de tamaño no mayor a 16×16 píxeles) junto al nombre de Estudiantes con etiqueta BAP activa en todas las vistas donde aparezcan (lista de grupo, pase de lista, registro de calificaciones, conducta), sin mostrar el tipo de barrera hasta que el Maestro interactúe con el indicador
4. WHEN el Maestro selecciona un Estudiante con BAP, THE Aplicacion SHALL mostrar una sección dedicada de seguimiento con: tipo de barrera, descripción de adecuación, historial de observaciones ordenado de más reciente a más antiguo, y fecha de inicio del seguimiento
5. THE Aplicacion SHALL permitir al Maestro agregar observaciones de seguimiento (entre 10 y 500 caracteres cada una, máximo 200 observaciones por registro BAP) al registro BAP de un Estudiante con fecha automática de registro correspondiente a la fecha actual del dispositivo
6. WHEN el Maestro solicita un reporte BAP para un Grupo, THE Aplicacion SHALL generar un documento PDF en tamaño carta con la lista de Estudiantes con etiqueta BAP activa del Grupo, tipo de barrera, adecuaciones realizadas, observaciones de seguimiento del Periodo activo, y comparativa de Nivel_Desempeno por asignatura entre el primer y último registro del Periodo activo
7. WHEN el Maestro solicita retirar la etiqueta BAP de un Estudiante, THE Aplicacion SHALL mostrar un diálogo de confirmación indicando que el registro se cerrará, y al confirmar SHALL conservar el historial de seguimiento como registro cerrado con fecha de cierre igual a la fecha actual
8. IF el Maestro genera un Reporte_Padre para un Estudiante con BAP, THEN THE Aplicacion SHALL incluir una sección adicional con las adecuaciones curriculares aplicadas y las observaciones de seguimiento registradas dentro del rango de fechas del Periodo activo
9. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL permitir asignar, consultar y editar etiquetas BAP y observaciones de seguimiento almacenando todos los datos en IndexedDB con marca de tiempo para sincronización posterior

### Requirement 9: Importación del listado oficial

**User Story:** Como maestro, quiero importar la lista oficial de estudiantes desde los sistemas SIIE o SIGE de la SEP sin capturar nombres manualmente, para ahorrar tiempo al inicio del ciclo escolar.

#### Acceptance Criteria

1. THE Aplicacion SHALL permitir al Maestro importar Estudiantes desde archivos CSV exportados de SIIE o SIGE, aceptando las columnas: número de lista, nombre completo del Estudiante y CURP (opcional), identificadas por encabezado en la primera fila del archivo
2. WHEN el Maestro carga un archivo CSV de listado oficial, THE Aplicacion SHALL detectar automáticamente el delimitador (coma o punto y coma) y la codificación del archivo (UTF-8 o Latin-1), y presentar una vista previa de los primeros 5 registros para confirmación
3. THE Aplicacion SHALL permitir al Maestro importar Estudiantes desde un documento PDF escaneado (formato de lista oficial SEP) mediante OCR, extrayendo número de lista y nombre completo de cada Estudiante
4. WHEN la Aplicacion procesa un PDF de listado oficial mediante OCR, THE Aplicacion SHALL mostrar un indicador de progreso con porcentaje y presentar los resultados en una tabla editable en un tiempo máximo de 45 segundos
5. WHEN el Maestro confirma la importación, THE Aplicacion SHALL validar que los nombres no estén vacíos (máximo 100 caracteres), que los números de lista sean únicos dentro del Grupo (rango 1-60) y agregar los Estudiantes válidos al Grupo seleccionado
6. IF el archivo importado (CSV o PDF) contiene filas con datos inválidos (nombre vacío, número de lista duplicado o fuera de rango), THEN THE Aplicacion SHALL mostrar un resumen de errores por fila indicando la causa y permitir al Maestro corregir o descartar las filas inválidas antes de importar
7. IF el Maestro importa un listado que contiene nombres que ya existen en el Grupo (coincidencia exacta de nombre completo), THEN THE Aplicacion SHALL resaltar los duplicados y permitir al Maestro omitirlos o actualizar el número de lista y CURP del Estudiante existente con los datos del archivo importado
8. THE Aplicacion SHALL aceptar archivos CSV de hasta 2 MB y archivos PDF de hasta 10 MB con un máximo de 60 registros por importación
9. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL permitir la importación de archivos CSV y PDF almacenando los Estudiantes importados en IndexedDB
10. IF el Maestro carga un archivo con formato no soportado (distinto de CSV o PDF), o que excede el límite de tamaño permitido, THEN THE Aplicacion SHALL mostrar un mensaje de error indicando la causa del rechazo sin procesar el archivo
11. IF el procesamiento OCR de un PDF no logra extraer al menos 1 registro válido, THEN THE Aplicacion SHALL mostrar un mensaje de error indicando que no se pudieron reconocer datos del documento y sugerir al Maestro verificar la calidad del escaneo o utilizar la importación CSV

### Requirement 10: Modo "clase en vivo"

**User Story:** Como maestro, quiero una pantalla de clase en vivo que combine temporizador, selector aleatorio y registro rápido de puntos, para dinamizar mi clase sin cambiar entre pantallas.

#### Acceptance Criteria

1. WHEN el Maestro activa el Modo_Clase_Vivo para un Grupo, THE Aplicacion SHALL mostrar una pantalla integrada con tres zonas visibles simultáneamente: Temporizador, Selector_Aleatorio y panel de registro rápido de puntos
2. THE Aplicacion SHALL permitir al Maestro configurar el Temporizador con duración en minutos (1 a 60) e iniciar, pausar y reiniciar la cuenta regresiva con botones de área táctil mínima de 48×48 píxeles
3. WHEN el Temporizador llega a cero, THE Aplicacion SHALL reproducir una alerta sonora y mostrar una animación visual de finalización de máximo 3 segundos de duración, pausando automáticamente el conteo
4. WHEN el Maestro activa el Selector_Aleatorio, THE Aplicacion SHALL elegir un Estudiante al azar del Grupo activo con una animación de máximo 2 segundos y mostrar el nombre del Estudiante seleccionado en un tamaño de fuente mínimo de 24 píxeles
5. THE Aplicacion SHALL permitir al Maestro excluir automáticamente Estudiantes ya seleccionados del Selector_Aleatorio evitando repeticiones dentro de la misma ronda, y mostrar un botón de "Reiniciar ronda" que restaure a todos los Estudiantes del Grupo como elegibles
6. WHEN un Estudiante es seleccionado por el Selector_Aleatorio, THE Aplicacion SHALL mostrar botones de registro rápido (Sticker positivo y negativo) con área táctil mínima de 48×48 píxeles junto al nombre del Estudiante seleccionado para registrar Participacion con un solo toque
7. THE Aplicacion SHALL mostrar en el panel de registro rápido la lista de los últimos 10 registros de la sesión actual (nombre del Estudiante, tipo de Sticker y hora) como historial visible
8. WHEN el Maestro cierra el Modo_Clase_Vivo, THE Aplicacion SHALL almacenar todos los registros de Participacion y Conducta generados durante la sesión asociados al Grupo y fecha actual
9. THE Aplicacion SHALL adaptar la distribución de las tres zonas del Modo_Clase_Vivo entre vista horizontal (dispositivos con ancho mayor o igual a 768 píxeles: tres columnas) y vista vertical (dispositivos con ancho menor a 768 píxeles: Temporizador arriba, Selector_Aleatorio en medio, panel de puntos abajo)
10. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL permitir el uso completo del Modo_Clase_Vivo almacenando todos los datos en IndexedDB
11. IF todos los Estudiantes del Grupo han sido seleccionados en la ronda actual y el Maestro activa el Selector_Aleatorio, THEN THE Aplicacion SHALL mostrar un mensaje indicando que la ronda está completa y ofrecer la opción de reiniciar la ronda
