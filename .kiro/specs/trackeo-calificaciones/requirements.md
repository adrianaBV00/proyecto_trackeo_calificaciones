# Requirements Document

## Introduction

Sistema de trackeo de calificaciones para maestros de primaria implementado como aplicación web progresiva (PWA) con React. La aplicación permite registrar calificaciones mediante voz, imagen/documento o teclado, visualizar el dominio de estudiantes por tema, dar seguimiento al progreso y generar retroalimentación personalizada. Opera completamente offline y transforma los datos en reportes visuales accionables para facilitar la comunicación entre maestro, alumno y padre de familia.

## Glossary

- **Aplicacion**: La aplicación web progresiva (PWA) de trackeo de calificaciones
- **Maestro**: Usuario principal del sistema, docente de nivel primaria que registra y consulta calificaciones
- **Estudiante**: Alumno de primaria cuyas calificaciones son registradas y monitoreadas
- **Calificacion**: Valor numérico o cualitativo asignado a un estudiante por una evaluación específica
- **Tema**: Unidad temática o contenido curricular sobre el cual se evalúa al estudiante
- **Grupo**: Conjunto de estudiantes asignados a un maestro
- **Evaluacion**: Actividad o instrumento utilizado para medir el desempeño del estudiante en un tema
- **Modulo_Voz**: Componente del sistema que procesa comandos de voz para registrar calificaciones
- **Modulo_Imagen**: Componente del sistema que procesa imágenes o documentos para extraer calificaciones
- **Reporte**: Visualización gráfica generada a partir de las calificaciones registradas
- **Retroalimentacion**: Mensaje personalizado generado para comunicar el desempeño del estudiante
- **Service_Worker**: Componente que habilita la funcionalidad offline de la aplicación
- **IndexedDB**: Base de datos local del navegador utilizada para almacenamiento offline
- **Asistencia**: Registro diario del estado de presencia de cada Estudiante en el Grupo
- **Calendario**: Vista temporal que muestra evaluaciones programadas y actividades del Grupo

## Requirements

### Requirement 1: Registro de calificaciones por teclado

**User Story:** Como maestro, quiero registrar calificaciones manualmente por teclado, para tener un método confiable y directo de captura de datos.

#### Acceptance Criteria

1. WHEN el Maestro selecciona un Grupo, un Tema y una Evaluacion, THE Aplicacion SHALL mostrar un formulario de captura con campo numérico para la Calificacion que acepta valores enteros de 0 a 10 para cada Estudiante del Grupo
2. WHEN el Maestro ingresa una Calificacion válida (valor numerico de 0 a 10) y confirma, THE Aplicacion SHALL almacenar la Calificacion asociada al Estudiante, Tema, Evaluacion y la fecha actual del dispositivo como fecha de registro
3. IF el Maestro ingresa un valor fuera del rango 0-10, un valor no numérico o deja el campo vacío al confirmar, THEN THE Aplicacion SHALL mostrar un mensaje de error en español indicando que se requiere un número entre 0 y 10, sin borrar el valor ingresado
4. WHEN el Maestro completa el registro de una Calificacion, THE Aplicacion SHALL mostrar una confirmación visual durante al menos 2 segundos y avanzar el foco al campo de Calificacion del siguiente Estudiante del Grupo
5. THE Aplicacion SHALL permitir el registro en lote de calificaciones para todos los Estudiantes de un Grupo (hasta 60 Estudiantes) en un mismo Tema y Evaluacion, mostrando la lista completa en una sola vista desplazable
6. IF el Maestro registra una Calificacion para un Estudiante que ya tiene una Calificacion en la misma Evaluacion y Tema, THEN THE Aplicacion SHALL mostrar la calificación existente y solicitar confirmación antes de reemplazarla

### Requirement 2: Registro de calificaciones por comando de voz

**User Story:** Como maestro, quiero dictar calificaciones por voz, para agilizar el registro sin necesidad de usar el teclado.

#### Acceptance Criteria

1. WHEN el Maestro activa el Modulo_Voz, THE Aplicacion SHALL iniciar la captura de audio mediante Web Speech API en idioma español y mostrar un indicador visual de escucha activa
2. WHEN el Modulo_Voz recibe un comando con formato "[nombre del estudiante] [calificación]", THE Aplicacion SHALL interpretar el nombre comparándolo con la lista de Estudiantes del Grupo activo y validar que la calificación sea un valor numérico dentro del rango 0-10
3. WHEN el Modulo_Voz interpreta un comando exitosamente, THE Aplicacion SHALL mostrar el nombre del Estudiante identificado y la Calificacion interpretada al Maestro y solicitar confirmación antes de guardar en el Tema activo
4. IF el Modulo_Voz no logra interpretar el audio después de 5 segundos de silencio o recibe audio no reconocible, THEN THE Aplicacion SHALL notificar al Maestro con un mensaje indicando la causa del fallo y solicitar repetir el comando
5. IF el nombre dictado no coincide con ningún Estudiante del Grupo activo, THEN THE Aplicacion SHALL mostrar un máximo de 3 sugerencias de nombres fonéticamente similares para que el Maestro seleccione el correcto
6. WHILE el Modulo_Voz está activo, THE Aplicacion SHALL procesar comandos consecutivos sin requerir reactivación manual entre cada registro
7. IF la calificación dictada es un valor fuera del rango 0-10, THEN THE Aplicacion SHALL informar al Maestro que el valor no es válido, indicar el rango permitido (0-10) y solicitar repetir el comando
8. IF el Modulo_Voz no detecta entrada de audio durante 30 segundos, THEN THE Aplicacion SHALL desactivar automáticamente la captura de audio y ocultar el indicador de escucha activa

### Requirement 3: Registro de calificaciones por imagen o documento

**User Story:** Como maestro, quiero capturar calificaciones desde una foto de mi lista o un documento escaneado, para digitalizar registros físicos existentes.

#### Acceptance Criteria

1. WHEN el Maestro carga una imagen o documento, THE Modulo_Imagen SHALL mostrar un indicador de progreso durante el procesamiento y extraer los nombres y calificaciones detectados presentándolos en una tabla editable en un tiempo máximo de 30 segundos
2. WHEN el Modulo_Imagen presenta los resultados extraídos, THE Aplicacion SHALL permitir al Maestro editar, corregir o eliminar cualquier valor antes de confirmar el guardado, y SHALL resaltar en color Alerta los valores de calificación que estén fuera del rango válido 0-10
3. IF el Modulo_Imagen no puede extraer datos de la imagen o no detecta al menos un par nombre-calificación, THEN THE Aplicacion SHALL informar al Maestro con un mensaje descriptivo indicando la causa probable y sugerir mejorar la calidad de la imagen o recortar la zona relevante
4. THE Modulo_Imagen SHALL aceptar imágenes en formato PNG y JPG de hasta 10 MB, y documentos PDF de hasta 5 páginas y 10 MB de tamaño
5. WHEN el Maestro confirma los datos extraídos, THE Aplicacion SHALL validar que todas las calificaciones estén en el rango 0-10, asociar cada calificación al Estudiante correspondiente del Grupo activo según coincidencia de nombre, y almacenar los registros vinculados al Tema y Evaluacion seleccionados
6. IF un nombre extraído no coincide con ningún Estudiante registrado en el Grupo activo, THEN THE Aplicacion SHALL resaltar la fila y permitir al Maestro asignar manualmente el Estudiante correspondiente de una lista desplegable o descartar la entrada
7. IF el Modulo_Imagen detecta datos parciales donde algunos nombres o calificaciones no son legibles, THEN THE Aplicacion SHALL mostrar las entradas legibles en la tabla y marcar las celdas ilegibles como vacías para que el Maestro las complete manualmente

### Requirement 4: Funcionamiento offline (PWA)

**User Story:** Como maestro, quiero usar la aplicación sin conexión a internet, para registrar calificaciones en cualquier momento y lugar sin depender de la red.

#### Acceptance Criteria

1. THE Service_Worker SHALL cachear todos los recursos estáticos de la Aplicacion (HTML, CSS, JavaScript, fuentes e íconos) para permitir la carga y navegación de todas las pantallas sin conexión a internet
2. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL almacenar todas las calificaciones en IndexedDB de forma local, incluyendo una marca de tiempo de creación para cada registro
3. WHEN la conexión a internet se restablece, THE Aplicacion SHALL iniciar la sincronización de los datos locales pendientes con el almacenamiento remoto dentro de los siguientes 30 segundos, procesando los registros en orden cronológico de creación
4. IF ocurre un conflicto durante la sincronización (un mismo registro de Calificacion fue modificado tanto en el dispositivo local como en el almacenamiento remoto desde la última sincronización exitosa), THEN THE Aplicacion SHALL notificar al Maestro y presentar ambas versiones (local y remota) con sus marcas de tiempo para resolución manual
5. IF la sincronización falla por pérdida de conexión durante el proceso, THEN THE Aplicacion SHALL conservar los datos pendientes en IndexedDB sin modificación y reintentar la sincronización cuando la conexión se restablezca nuevamente
6. WHILE la Aplicacion opera sin conexión, THE Aplicacion SHALL mostrar un indicador visual persistente del estado offline en la interfaz utilizando el color Alerta del sistema
7. IF el almacenamiento local de IndexedDB alcanza el 90% de la cuota disponible del navegador, THEN THE Aplicacion SHALL notificar al Maestro con un mensaje indicando el espacio restante aproximado y recomendar conectarse para sincronizar datos pendientes
8. THE Aplicacion SHALL permitir la instalación como aplicación nativa en dispositivos móviles y de escritorio mediante el manifiesto PWA

### Requirement 5: Visualización de dominio por tema

**User Story:** Como maestro, quiero ver el nivel de dominio de cada estudiante por tema, para identificar quiénes necesitan apoyo adicional.

#### Acceptance Criteria

1. WHEN el Maestro selecciona un Tema, THE Aplicacion SHALL mostrar un gráfico de barras con el nivel de dominio de cada Estudiante del Grupo, donde el nivel de dominio se calcula como el promedio aritmético de todas las Calificaciones del Estudiante en ese Tema
2. THE Aplicacion SHALL clasificar el dominio de cada Estudiante en niveles: Destacado (9-10), En desarrollo (>=6 y <9), Requiere apoyo (<6)
3. WHEN el Maestro selecciona un Estudiante en la visualización, THE Aplicacion SHALL mostrar una lista con cada Evaluacion del Tema seleccionado incluyendo nombre de la Evaluacion, fecha y Calificacion obtenida
4. THE Aplicacion SHALL codificar visualmente los niveles de dominio usando los colores del sistema: Éxito para Destacado, Alerta para En desarrollo, Peligro para Requiere apoyo
5. IF un Estudiante no tiene Calificaciones registradas en el Tema seleccionado, THEN THE Aplicacion SHALL mostrar al Estudiante en la visualización con indicación de "Sin evaluaciones" sin asignarle un nivel de dominio

### Requirement 6: Seguimiento de progreso del estudiante

**User Story:** Como maestro, quiero ver la evolución de cada estudiante a lo largo del tiempo, para identificar tendencias de mejora o retroceso.

#### Acceptance Criteria

1. WHEN el Maestro selecciona un Estudiante, THE Aplicacion SHALL mostrar un gráfico de línea donde el eje X representa cada Evaluacion en orden cronológico y el eje Y representa la Calificacion (0-10), mostrando un punto por cada Calificacion registrada
2. THE Aplicacion SHALL permitir filtrar el progreso por Tema específico o visualizar todos los Temas simultáneamente, diferenciando cada Tema con un color distinto cuando se muestran múltiples
3. WHEN un Estudiante tiene Calificaciones estrictamente descendentes en tres Evaluaciones consecutivas dentro del mismo Tema, THE Aplicacion SHALL resaltar el segmento descendente usando el color Peligro del sistema y mostrar una notificación indicando el Tema afectado y recomendando revisión del Estudiante
4. WHEN el Maestro accede a la vista de progreso de un Estudiante, THE Aplicacion SHALL mostrar el promedio general del Estudiante, el promedio por Tema y la diferencia numérica respecto al promedio del Grupo para cada valor
5. IF el Estudiante seleccionado tiene menos de 2 Calificaciones registradas en el filtro activo, THEN THE Aplicacion SHALL mostrar un mensaje indicando que no hay datos suficientes para generar el gráfico de progreso y mostrar las calificaciones disponibles en formato de lista

### Requirement 7: Reportes visuales accionables

**User Story:** Como maestro, quiero generar reportes visuales del rendimiento del grupo, para identificar áreas de oportunidad por tema rápidamente.

#### Acceptance Criteria

1. THE Aplicacion SHALL generar un dashboard con resumen del Grupo que incluya: promedio general del Grupo (0-10), distribución de Estudiantes por nivel de dominio (Destacado 9-10, En desarrollo >=6 y <9, Requiere apoyo <6) y los Temas con menor promedio
2. WHEN el Maestro accede al dashboard, THE Aplicacion SHALL mostrar los datos actualizados en menos de 2 segundos
3. THE Aplicacion SHALL identificar y destacar visualmente con el color Peligro los Temas con menor promedio del Grupo como áreas de oportunidad prioritarias, mostrando un máximo de tres o todos los Temas disponibles si el Grupo tiene menos de tres
4. WHEN el Maestro selecciona un área de oportunidad, THE Aplicacion SHALL mostrar la lista de Estudiantes cuyo promedio en ese Tema es igual o inferior a 6 (nivel Requiere apoyo), incluyendo el nombre y promedio de cada uno
5. THE Aplicacion SHALL permitir exportar el dashboard completo del Grupo en formato PDF, incluyendo el resumen general, las áreas de oportunidad y la distribución de niveles de dominio
6. IF el Grupo no tiene Calificaciones registradas al acceder al dashboard, THEN THE Aplicacion SHALL mostrar un estado vacío con un mensaje indicando que no hay datos disponibles y una acción para iniciar el registro de calificaciones

### Requirement 8: Retroalimentación personalizada

**User Story:** Como maestro, quiero generar retroalimentación personalizada para cada estudiante, para comunicar de forma positiva su desempeño a padres y alumnos.

#### Acceptance Criteria

1. WHEN el Maestro solicita retroalimentación para un Estudiante, THE Aplicacion SHALL generar un mensaje personalizado de entre 100 y 500 caracteres basado en las calificaciones, nivel de dominio y tendencia de progreso del Estudiante
2. THE Retroalimentacion SHALL estructurarse mencionando primero las fortalezas del Estudiante (Temas con nivel Destacado o En desarrollo alto) y después las áreas de mejora (Temas con nivel Requiere apoyo), utilizando lenguaje orientado al progreso
3. THE Aplicacion SHALL permitir al Maestro editar la Retroalimentacion generada antes de compartirla, con un límite máximo de 1000 caracteres
4. WHEN el Maestro aprueba la Retroalimentacion, THE Aplicacion SHALL ofrecer opciones para compartirla: copiar al portapapeles, enviar por WhatsApp o generar documento PDF
5. THE Aplicacion SHALL almacenar un historial de Retroalimentacion enviada por cada Estudiante, conservando al menos las últimas 20 entradas con fecha de envío y método de compartición utilizado
6. IF el Estudiante no cuenta con al menos una Calificacion registrada, THEN THE Aplicacion SHALL mostrar un mensaje indicando que no hay datos suficientes para generar retroalimentación y no permitir la generación

### Requirement 9: Gestión de grupos y estudiantes

**User Story:** Como maestro, quiero administrar mis grupos y listas de estudiantes, para organizar la información de forma estructurada.

#### Acceptance Criteria

1. THE Aplicacion SHALL permitir al Maestro crear, editar y eliminar Grupos con nombre (máximo 50 caracteres) y grado escolar (valores válidos: 1° a 6°)
2. THE Aplicacion SHALL permitir al Maestro agregar, editar y eliminar Estudiantes dentro de un Grupo con nombre completo (máximo 100 caracteres) y número de lista (valor único dentro del Grupo, rango 1-50)
3. WHEN el Maestro elimina un Estudiante, THE Aplicacion SHALL solicitar confirmación explícita y conservar el historial de Calificaciones del Estudiante en IndexedDB para consulta futura
4. WHEN el Maestro elimina un Grupo que contiene Estudiantes, THE Aplicacion SHALL solicitar confirmación explícita indicando la cantidad de Estudiantes afectados y conservar el historial de Calificaciones de todos los Estudiantes del Grupo
5. THE Aplicacion SHALL permitir importar listas de Estudiantes desde un archivo CSV con columnas de nombre completo y número de lista, con un máximo de 50 filas por archivo
6. IF el archivo CSV contiene filas con datos inválidos (nombre vacío, número de lista fuera de rango o duplicado), THEN THE Aplicacion SHALL mostrar un resumen de errores por fila e importar únicamente las filas válidas

### Requirement 10: Gestión de temas y evaluaciones

**User Story:** Como maestro, quiero configurar los temas y tipos de evaluación, para estructurar el registro de calificaciones según mi plan de estudios.

#### Acceptance Criteria

1. THE Aplicacion SHALL permitir al Maestro crear, editar y eliminar Temas asociados a un Grupo, con un nombre de hasta 100 caracteres y un máximo de 50 Temas por Grupo
2. THE Aplicacion SHALL permitir al Maestro crear, editar y eliminar Evaluaciones dentro de un Tema con nombre (hasta 100 caracteres), fecha y ponderación opcional expresada como porcentaje entre 1% y 100%
3. WHEN el Maestro configura ponderaciones para todas las Evaluaciones de un Tema, THE Aplicacion SHALL calcular el promedio ponderado del Tema sin requerir acción adicional del Maestro
4. IF ninguna Evaluacion de un Tema tiene ponderación asignada, THEN THE Aplicacion SHALL calcular el promedio del Tema como promedio simple (aritmético) de todas las Calificaciones
5. IF la suma de ponderaciones de las Evaluaciones de un Tema supera el 100%, THEN THE Aplicacion SHALL mostrar un mensaje de advertencia indicando el excedente e impedir guardar la configuración hasta que se corrija
6. IF la suma de ponderaciones de las Evaluaciones de un Tema es menor al 100%, THEN THE Aplicacion SHALL mostrar un mensaje informativo indicando el porcentaje restante sin asignar y permitir guardar la configuración
7. WHEN el Maestro elimina un Tema o una Evaluacion que tiene Calificaciones registradas, THE Aplicacion SHALL solicitar confirmación explícita informando que se eliminarán las Calificaciones asociadas

### Requirement 11: Diseño responsive y accesible

**User Story:** Como maestro, quiero que la aplicación se adapte a cualquier dispositivo y sea fácil de usar, para poder operarla desde mi celular, tablet o computadora sin dificultad.

#### Acceptance Criteria

1. THE Aplicacion SHALL adaptar su interfaz entre los breakpoints móvil (390px), tablet (768px) y escritorio (1280px) sin contenido cortado, superpuesto ni scroll horizontal en ningún ancho de viewport dentro de ese rango
2. THE Aplicacion SHALL mantener áreas táctiles de mínimo 44×44 píxeles CSS en todos los elementos interactivos
3. THE Aplicacion SHALL utilizar la fuente Poppins con tamaños de 18px bold para títulos y 15px regular para texto de cuerpo
4. THE Aplicacion SHALL aplicar border radius de 12px, la paleta de colores definida y sombras de 0 2px 8px rgba(0,0,0,0.06) en todos los componentes visuales
5. THE Aplicacion SHALL presentar toda la interfaz y mensajes del sistema en idioma español
6. THE Aplicacion SHALL mantener un ratio de contraste mínimo de 4.5:1 entre texto y fondo, y de 3:1 entre componentes interactivos y su fondo adyacente
7. WHILE la Aplicacion se muestra en viewport móvil (menor a 768px), THE Aplicacion SHALL presentar la navegación principal en un menú colapsable accesible mediante un botón persistente visible en pantalla


### Requirement 12: Toma de asistencia

**User Story:** Como maestro, quiero tomar lista de asistencia de mis estudiantes por voz o teclado, para llevar un registro diario de presencia sin depender de listas en papel.

#### Acceptance Criteria

1. WHEN el Maestro selecciona un Grupo y activa la toma de Asistencia, THE Aplicacion SHALL mostrar la lista de Estudiantes del Grupo con opciones de estado: Presente, Ausente y Retardo para cada Estudiante, registrando automáticamente la fecha actual del dispositivo
2. WHEN el Maestro marca el estado de un Estudiante mediante teclado (seleccionando Presente, Ausente o Retardo), THE Aplicacion SHALL almacenar el registro de Asistencia asociado al Estudiante, Grupo y fecha actual
3. WHEN el Maestro activa el registro de Asistencia por voz, THE Aplicacion SHALL iniciar la captura de audio mediante Web Speech API en idioma español y mostrar un indicador visual de escucha activa
4. WHEN el Modulo_Voz recibe un comando con formato "[nombre del estudiante] [presente/ausente/retardo]", THE Aplicacion SHALL interpretar el nombre comparándolo con la lista de Estudiantes del Grupo activo, validar el estado dictado y mostrar el resultado para confirmación antes de guardar
5. WHEN el Modulo_Voz recibe un comando con formato "TODOS [presente/ausente/retardo]", THE Aplicacion SHALL interpretara que se refiere a toda la lista de Estudiantes del Grupo activo, validar el estado dictado y mostrar el resultado para confirmación antes de guardar
6. IF el nombre dictado no coincide con ningún Estudiante del Grupo activo durante la toma de Asistencia por voz, THEN THE Aplicacion SHALL mostrar un máximo de 3 sugerencias de nombres fonéticamente similares para que el Maestro seleccione el correcto
7. IF el estado dictado no corresponde a Presente, Ausente o Retardo, THEN THE Aplicacion SHALL informar al Maestro que el estado no es válido e indicar las opciones permitidas
8. WHEN el Maestro selecciona un Grupo y un rango de fechas, THE Aplicacion SHALL mostrar el historial de Asistencia en formato de tabla con Estudiantes en filas y fechas en columnas, indicando el estado de cada día con codificación visual: Éxito para Presente, Peligro para Ausente y Alerta para Retardo
9. THE Aplicacion SHALL calcular y mostrar el porcentaje de asistencia de cada Estudiante (días Presente dividido entre total de días con registro) en el historial de Asistencia
10. IF el Maestro intenta registrar Asistencia para un Grupo en una fecha que ya tiene registro completo, THEN THE Aplicacion SHALL mostrar el registro existente y permitir al Maestro modificar estados individuales solicitando confirmación antes de guardar los cambios

### Requirement 13: Calendario de actividades

**User Story:** Como maestro, quiero ver un calendario con las evaluaciones y actividades programadas, para planificar y organizar el trabajo del grupo de forma visual.

#### Acceptance Criteria

1. WHEN el Maestro accede al Calendario, THE Aplicacion SHALL mostrar una vista mensual con los eventos programados del Grupo activo, permitiendo navegar entre meses anteriores y posteriores
2. THE Aplicacion SHALL codificar visualmente los eventos del Calendario por tipo usando los colores del sistema: Primario para Evaluacion, Alerta para fecha de entrega y Acento para actividad general
3. WHEN el Maestro selecciona una fecha en el Calendario, THE Aplicacion SHALL mostrar el detalle de todos los eventos programados para esa fecha incluyendo nombre, tipo, Tema asociado (si aplica) y hora
4. WHEN el Maestro crea un evento en el Calendario, THE Aplicacion SHALL solicitar nombre (máximo 100 caracteres), tipo (Evaluación, Entrega, Examen, Proyecto, Participación, Tarea), fecha, hora opcional, Descripcion opcional y Tema asociado, y almacenar el evento vinculado al Grupo activo
5. THE Aplicacion SHALL permitir al Maestro editar el nombre, tipo, fecha, hora y Tema asociado de un evento existente en el Calendario
6. WHEN el Maestro elimina un evento del Calendario, THE Aplicacion SHALL solicitar confirmación explícita antes de eliminar el evento
7. IF el Maestro crea una Evaluacion desde el módulo de Temas y Evaluaciones con fecha asignada, THEN THE Aplicacion SHALL crear automáticamente un evento correspondiente en el Calendario del Grupo vinculado a esa Evaluacion
8. WHEN el Maestro accede al Calendario en viewport móvil (menor a 768px), THE Aplicacion SHALL mostrar una vista de lista semanal como alternativa a la vista mensual de cuadrícula

### Requirement 14: Importación de grupo por imagen

**User Story:** Como maestro, quiero importar una lista de estudiantes tomando una foto de una lista impresa o escrita a mano, para digitalizar mis listas físicas sin necesidad de transcribir manualmente.

#### Acceptance Criteria

1. WHEN el Maestro selecciona la opción de importar Estudiantes por imagen, THE Aplicacion SHALL permitir capturar una foto con la cámara del dispositivo o seleccionar una imagen existente de la galería
2. WHEN el Maestro proporciona una imagen de lista, THE Modulo_Imagen SHALL mostrar un indicador de progreso durante el procesamiento y extraer los nombres y números de lista detectados mediante OCR en un tiempo máximo de 30 segundos
3. WHEN el Modulo_Imagen completa la extracción, THE Aplicacion SHALL presentar los resultados en una tabla editable con columnas de número de lista y nombre completo, permitiendo al Maestro corregir, agregar o eliminar filas antes de confirmar la importación
4. THE Modulo_Imagen SHALL aceptar imágenes en formato PNG y JPG de hasta 10 MB para la importación de listas de Estudiantes
5. IF el Modulo_Imagen no puede extraer datos de la imagen o no detecta al menos un nombre, THEN THE Aplicacion SHALL informar al Maestro con un mensaje descriptivo indicando la causa probable y sugerir mejorar la calidad de la imagen, aumentar la iluminación o recortar la zona con los nombres
6. IF el Modulo_Imagen detecta texto parcialmente legible, THEN THE Aplicacion SHALL mostrar las entradas legibles en la tabla y marcar las celdas ilegibles con indicador visual para que el Maestro las complete manualmente
7. WHEN el Maestro confirma la importación, THE Aplicacion SHALL validar que los nombres no estén vacíos (máximo 100 caracteres cada uno) y que los números de lista sean únicos dentro del Grupo (rango 1-50), y agregar los Estudiantes válidos al Grupo activo
8. IF la importación por imagen contiene números de lista duplicados con Estudiantes ya existentes en el Grupo, THEN THE Aplicacion SHALL resaltar los conflictos y permitir al Maestro reasignar números de lista o descartar las entradas duplicadas antes de confirmar
