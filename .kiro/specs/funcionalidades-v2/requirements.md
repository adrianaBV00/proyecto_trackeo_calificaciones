# Requirements Document

## Introduction

Este documento especifica los requerimientos para las nuevas funcionalidades de la plataforma Trackeo de Calificaciones V2. Incluye: sistema de autenticación (login/registro), mapa de calor de dominio de conceptos, reportes visuales con exportación PDF, configuración de ponderaciones y umbrales, mejoras significativas al registro de calificaciones (tarjetas de actividad, evidencia fotográfica, vista móvil por alumno), y mejoras al panel de inicio (tarjetas de grupo enriquecidas con materia y promedio por bimestre).

## Glossary

- **Sistema_Auth**: Módulo de autenticación que gestiona login, registro y sesiones de usuario
- **Mapa_Calor**: Pantalla de visualización matricial que muestra el dominio de conceptos por alumno mediante código de colores semáforo
- **Sistema_Reportes**: Módulo de generación de reportes visuales con gráficas y exportación PDF
- **Configurador_Ponderaciones**: Módulo de configuración de áreas de evaluación, pesos por materia/bimestre y umbrales de semáforo
- **Registro_Calificaciones**: Pantalla existente de registro de calificaciones con las nuevas mejoras de tarjetas, evidencia y vista móvil
- **Panel_Inicio**: Pantalla principal con tarjetas de grupo enriquecidas y panel lateral de pendientes
- **Semaforo_Conceptos**: Sistema de clasificación por colores donde Verde indica dominio, Amarillo indica en desarrollo, y Rojo indica requiere apoyo
- **Bimestre**: Periodo de evaluación dentro del ciclo escolar mexicano (5 bimestres por ciclo)
- **Area_Evaluacion**: Categoría de evaluación configurable (Proyecto, Participación, Tarea, Examen, etc.)
- **Ponderacion**: Peso porcentual asignado a un área de evaluación para una materia y bimestre específicos
- **Umbral_Semaforo**: Valores numéricos configurables que definen los límites entre Verde, Amarillo y Rojo
- **Evidencia**: Fotografía capturada como prueba del trabajo del alumno en una actividad

## Requirements

### Requerimiento 1: Registro de Cuenta

**User Story:** Como maestro, quiero crear una cuenta con mi nombre, correo y contraseña, para poder acceder a la plataforma desde cualquier dispositivo.

#### Criterios de Aceptación

1. WHEN el maestro accede a la pantalla de registro, THE Sistema_Auth SHALL presentar un formulario con campos para nombre completo (entre 2 y 100 caracteres), correo electrónico y contraseña
2. WHEN el maestro envía el formulario con datos válidos, THE Sistema_Auth SHALL crear la cuenta y enviar un correo de confirmación a la dirección proporcionada
3. IF el maestro envía el formulario con un correo ya registrado, THEN THE Sistema_Auth SHALL mostrar un mensaje indicando que el correo ya tiene una cuenta asociada
4. IF el maestro envía el formulario con una contraseña menor a 8 caracteres o mayor a 128 caracteres, THEN THE Sistema_Auth SHALL mostrar un mensaje indicando que la contraseña debe tener entre 8 y 128 caracteres
5. IF el maestro envía el formulario con un correo en formato inválido, THEN THE Sistema_Auth SHALL mostrar un mensaje indicando que el formato de correo es incorrecto
6. IF el envío del correo de confirmación falla, THEN THE Sistema_Auth SHALL mostrar un mensaje de error y permitir reenviar la confirmación hasta un máximo de 3 intentos
7. IF el maestro envía el formulario con el campo de nombre completo vacío o con menos de 2 caracteres, THEN THE Sistema_Auth SHALL mostrar un mensaje indicando que el nombre completo es obligatorio y debe tener al menos 2 caracteres

---

### Requerimiento 2: Login de Usuario

**User Story:** Como maestro registrado, quiero iniciar sesión con mi correo y contraseña, para acceder a mis datos y grupos.

#### Criterios de Aceptación

1. WHEN el maestro accede a la aplicación sin una sesión activa, THE Sistema_Auth SHALL mostrar la pantalla de login con campos de correo y contraseña
2. WHEN el maestro ingresa credenciales válidas y confirmadas, THE Sistema_Auth SHALL iniciar la sesión y redirigir al Panel_Inicio
3. WHEN el maestro ingresa credenciales inválidas, THE Sistema_Auth SHALL mostrar un mensaje de error genérico sin revelar si el correo existe
4. WHEN el maestro intenta iniciar sesión con una cuenta no confirmada, THE Sistema_Auth SHALL mostrar un mensaje indicando que debe confirmar su correo primero
5. WHILE una sesión está activa, THE Sistema_Auth SHALL mantener al maestro autenticado sin requerir login repetido
6. WHEN el maestro selecciona la opción de cerrar sesión, THE Sistema_Auth SHALL terminar la sesión y redirigir a la pantalla de login

---

### Requerimiento 3: Mapa de Calor — Selección y Navegación

**User Story:** Como maestro, quiero seleccionar un bimestre y materia para visualizar el dominio de conceptos de mis alumnos, para identificar áreas de oportunidad rápidamente.

#### Criterios de Aceptación

1. WHEN el maestro accede a la pantalla de Mapa_Calor, THE Mapa_Calor SHALL mostrar un selector de bimestre con las opciones del 1 al 5 (con el bimestre actual preseleccionado según el ciclo escolar) y un selector de materia que liste únicamente las materias (temas) asociadas al grupo activo
2. WHEN el maestro selecciona un bimestre y una materia, THE Mapa_Calor SHALL cargar y mostrar la tabla matricial con los alumnos y conceptos correspondientes a esa combinación en un tiempo máximo de 3 segundos
3. IF no existen calificaciones registradas para la combinación de bimestre y materia seleccionada, THEN THE Mapa_Calor SHALL mostrar un estado vacío indicando que no hay datos disponibles para esa selección
4. WHILE el maestro no ha seleccionado una materia, THE Mapa_Calor SHALL mostrar un mensaje indicando que debe seleccionar una materia para visualizar el mapa de calor, sin mostrar la tabla matricial
5. IF la carga de datos falla por error de lectura en la base de datos local, THEN THE Mapa_Calor SHALL mostrar un mensaje de error indicando que no se pudieron obtener los datos y ofrecer la opción de reintentar

---

### Requerimiento 4: Mapa de Calor — Visualización Matricial

**User Story:** Como maestro, quiero ver una tabla con alumnos en filas y conceptos en columnas con colores de semáforo, para evaluar visualmente el dominio grupal.

#### Criterios de Aceptación

1. THE Mapa_Calor SHALL mostrar una tabla donde la primera columna contiene el nombre de cada alumno del grupo seleccionado ordenados alfabéticamente por apellido, y las columnas siguientes representan cada concepto evaluado en el bimestre
2. THE Mapa_Calor SHALL rellenar cada celda con un color del Semaforo_Conceptos basado en la calificación promedio del alumno en ese concepto
3. IF la calificación promedio del alumno en un concepto es mayor o igual al umbral verde configurado, THEN THE Mapa_Calor SHALL mostrar la celda en color verde
4. IF la calificación promedio del alumno en un concepto es menor al umbral verde pero mayor o igual al umbral amarillo configurado, THEN THE Mapa_Calor SHALL mostrar la celda en color amarillo
5. IF la calificación promedio del alumno en un concepto es menor al umbral amarillo configurado, THEN THE Mapa_Calor SHALL mostrar la celda en color rojo
6. IF un alumno no tiene calificaciones registradas en un concepto, THEN THE Mapa_Calor SHALL mostrar la celda en color gris neutro sin asignar nivel de semáforo
7. WHEN el maestro selecciona una celda o fila de alumno en la tabla, THE Mapa_Calor SHALL mostrar un panel lateral derecho con secciones de observaciones (máximo 500 caracteres) y plan de acción (máximo 500 caracteres) editables, asociadas al alumno seleccionado en el bimestre actual
8. WHEN el maestro modifica el contenido de observaciones o plan de acción en el panel lateral, THE Mapa_Calor SHALL guardar automáticamente los cambios tras 2 segundos de inactividad en el campo

---

### Requerimiento 5: Reportes — Selección y Tarjeta de Promedio

**User Story:** Como maestro, quiero seleccionar grupo, bimestre y alumno para ver reportes de rendimiento, para comunicar avances a padres de familia.

#### Criterios de Aceptación

1. WHEN el maestro accede a la pantalla de Sistema_Reportes, THE Sistema_Reportes SHALL mostrar un selector de grupo, un selector de bimestre con el bimestre actual preseleccionado, y un selector de alumno que incluya la opción "Todos" para generar un reporte grupal
2. WHEN el maestro selecciona un grupo, un bimestre y un alumno específico, THE Sistema_Reportes SHALL calcular y mostrar una tarjeta con el nombre del alumno, el bimestre seleccionado, el promedio general (escala 0.0 a 10.0 con un decimal) y el número de materias evaluadas
3. WHEN el maestro selecciona un grupo, un bimestre y la opción "Todos" en el selector de alumno, THE Sistema_Reportes SHALL calcular y mostrar una tarjeta con el nombre del grupo, el bimestre seleccionado, el promedio general del grupo (escala 0.0 a 10.0 con un decimal) y el número de alumnos incluidos en el cálculo
4. IF no existen calificaciones registradas para la combinación de grupo, bimestre y alumno seleccionada, THEN THE Sistema_Reportes SHALL mostrar un estado vacío indicando que no hay datos suficientes para generar el reporte y ocultar la tarjeta de promedio

---

### Requerimiento 6: Reportes — Gráficas de Asistencia y Calificaciones

**User Story:** Como maestro, quiero visualizar gráficas de asistencia, calificaciones por materia y por área de evaluación, para tener una vista integral del rendimiento.

#### Criterios de Aceptación

1. WHEN se genera un reporte con al menos un registro de asistencia en el periodo seleccionado, THE Sistema_Reportes SHALL mostrar una gráfica circular (pie chart) con la distribución porcentual de asistencias, faltas, retardos y justificados
2. WHEN se genera un reporte con calificaciones en 2 o más materias, THE Sistema_Reportes SHALL mostrar una gráfica de radar con la calificación promedio por materia en una escala de 0 a 10
3. WHEN se genera un reporte con calificaciones registradas, THE Sistema_Reportes SHALL mostrar una gráfica de barras donde cada barra representa la calificación promedio del alumno o grupo en cada Area_Evaluacion
4. WHEN el maestro aplica un filtro de materia en la gráfica de barras, THE Sistema_Reportes SHALL actualizar la gráfica mostrando solo las áreas de evaluación de la materia seleccionada
5. THE Sistema_Reportes SHALL mostrar un panel lateral de observaciones con un campo de texto de máximo 500 caracteres donde el maestro puede escribir comentarios sobre el rendimiento
6. WHEN el maestro escribe o modifica texto en el panel de observaciones y el campo pierde el foco, THE Sistema_Reportes SHALL guardar automáticamente el contenido de las observaciones asociado al reporte actual
7. IF no existen datos suficientes para generar una gráfica específica (sin registros de asistencia para el pie chart, calificaciones en menos de 2 materias para el radar, o sin calificaciones para la gráfica de barras), THEN THE Sistema_Reportes SHALL ocultar dicha gráfica y mostrar un mensaje indicando que no hay datos disponibles para esa visualización

---

### Requerimiento 7: Reportes — Exportación PDF

**User Story:** Como maestro, quiero exportar el reporte en formato PDF, para compartirlo con padres de familia o directivos.

#### Criterios de Aceptación

1. WHEN el maestro presiona el botón de exportar PDF con un reporte generado, THE Sistema_Reportes SHALL mostrar un indicador de progreso y generar un archivo PDF que contenga las gráficas, el promedio y las observaciones del reporte actualmente visible en pantalla
2. WHEN la generación del PDF se completa exitosamente, THE Sistema_Reportes SHALL ofrecer al maestro la descarga o diálogo de compartir del archivo generado
3. THE Sistema_Reportes SHALL incluir en el PDF el nombre del alumno o grupo, bimestre, fecha de generación y nombre del maestro como encabezado del documento
4. IF la generación del PDF no se completa dentro de 30 segundos o falla por recursos insuficientes del dispositivo, THEN THE Sistema_Reportes SHALL cancelar la operación y mostrar un mensaje de error indicando que no se pudo generar el documento
5. IF no existe un reporte generado en pantalla, THEN THE Sistema_Reportes SHALL mantener el botón de exportar PDF deshabilitado

---

### Requerimiento 8: Configuración de Ponderaciones — Áreas de Evaluación

**User Story:** Como maestro, quiero agregar y administrar áreas de evaluación personalizadas, para adaptar el sistema a mi forma de calificar.

#### Criterios de Aceptación

1. WHEN el maestro accede a la sección de ponderaciones en Configurador_Ponderaciones, THE Configurador_Ponderaciones SHALL mostrar la lista de áreas de evaluación existentes con opción de agregar nuevas
2. WHEN el maestro agrega una nueva área de evaluación con un nombre de entre 1 y 50 caracteres que no consista únicamente en espacios en blanco, THE Configurador_Ponderaciones SHALL crear el área y mostrarla en la lista
3. IF el maestro intenta agregar un área de evaluación con un nombre que ya existe (comparación sin distinguir mayúsculas de minúsculas), THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje indicando que el nombre ya está en uso sin crear el área
4. IF el maestro intenta agregar un área de evaluación con un nombre vacío o que exceda 50 caracteres, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje indicando que el nombre debe tener entre 1 y 50 caracteres
5. WHEN el maestro elimina un área de evaluación que no tiene calificaciones asociadas, THE Configurador_Ponderaciones SHALL solicitar confirmación y, al confirmarla, eliminar el área de la lista
6. IF el maestro intenta eliminar un área de evaluación que tiene calificaciones asociadas, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje indicando que no se puede eliminar un área con calificaciones registradas

---

### Requerimiento 9: Configuración de Ponderaciones — Pesos por Materia y Bimestre

**User Story:** Como maestro, quiero asignar pesos porcentuales a cada área de evaluación por materia y bimestre, para que el sistema calcule promedios ponderados correctamente.

#### Criterios de Aceptación

1. WHEN el maestro selecciona una materia y un bimestre, THE Configurador_Ponderaciones SHALL mostrar las áreas de evaluación con sus pesos actuales en formato numérico editable, mostrando 0% en las áreas sin peso configurado
2. WHEN el maestro asigna pesos como valores enteros entre 1% y 100% a las áreas de evaluación cuya suma es igual a 100%, THE Configurador_Ponderaciones SHALL guardar la configuración de ponderaciones y mostrar una confirmación visual de guardado exitoso
3. IF el maestro intenta guardar pesos cuya suma difiere de 100%, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje indicando que la suma de ponderaciones debe ser exactamente 100% y mostrar la suma actual calculada
4. THE Configurador_Ponderaciones SHALL permitir configurar ponderaciones diferentes para cada combinación de materia y bimestre
5. IF el guardado de la configuración de ponderaciones falla por un error de persistencia, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje de error indicando que no se pudo guardar la configuración y preservar los valores ingresados por el maestro en el formulario

---

### Requerimiento 10: Configuración de Umbrales del Semáforo de Conceptos

**User Story:** Como maestro, quiero configurar los intervalos numéricos del semáforo de conceptos, para adaptar los criterios de dominio a mis necesidades.

#### Criterios de Aceptación

1. WHEN el maestro accede a la configuración de umbrales, THE Configurador_Ponderaciones SHALL mostrar los valores actuales de los umbrales del Semaforo_Conceptos (límite verde y límite amarillo) dentro de la escala de calificaciones de 0 a 10, con valores predeterminados de 8 para verde y 6 para amarillo si no se han configurado previamente
2. WHEN el maestro define un umbral verde de valor X y un umbral amarillo de valor Y donde Y es menor que X y ambos valores están dentro del rango de 0 a 10, THE Configurador_Ponderaciones SHALL guardar los umbrales donde calificaciones mayores o iguales a X son verdes, entre Y (inclusive) y X (exclusive) son amarillas, y menores a Y son rojas, y mostrar una confirmación de que los umbrales se guardaron exitosamente
3. IF el maestro define umbrales donde el valor amarillo es mayor o igual al verde, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje indicando que el umbral amarillo debe ser menor al verde y mantener los valores anteriores sin guardar cambios
4. IF el maestro ingresa un valor de umbral fuera del rango de 0 a 10, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje indicando que los umbrales deben estar entre 0 y 10
5. IF ocurre un error al guardar los umbrales en el almacenamiento local, THEN THE Configurador_Ponderaciones SHALL mostrar un mensaje de error indicando que no se pudieron guardar los cambios y mantener los valores anteriores visibles en el formulario

---

### Requerimiento 11: Mejoras al Registro de Calificaciones — Tarjetas de Actividad

**User Story:** Como maestro, quiero ver mis actividades como tarjetas con información detallada y progreso de calificación, para tener una vista clara del estado de cada evaluación.

#### Criterios de Aceptación

1. THE Registro_Calificaciones SHALL mostrar cada actividad como una tarjeta que incluye: título (truncado a 60 caracteres con indicador de texto recortado si excede), fecha de entrega, grupo y materia, bimestre y tipo de actividad (Proyecto, Participación, Tarea, Examen), ordenadas por fecha de entrega descendente (más reciente primero)
2. THE Registro_Calificaciones SHALL mostrar en el lado derecho de cada tarjeta un indicador de progreso con el formato "N/M" donde N es el número de alumnos calificados y M es el total de alumnos del grupo, acompañado de una barra de progreso proporcional
3. THE Registro_Calificaciones SHALL mostrar en la parte inferior derecha de cada tarjeta un indicador del Semaforo_Conceptos con la cantidad de alumnos en cada color (verde, amarillo, rojo) basado en las calificaciones registradas para esa actividad
4. WHEN el maestro selecciona la opción de editar en una tarjeta de actividad, THE Registro_Calificaciones SHALL mostrar un formulario que permite modificar el título (máximo 100 caracteres, obligatorio), fecha de entrega, tipo de actividad y bimestre de la evaluación
5. IF el maestro intenta guardar la edición de una actividad con el título vacío o con una fecha de entrega no válida, THEN THE Registro_Calificaciones SHALL mostrar un mensaje de error indicando el campo inválido y no guardar los cambios
6. IF no existen actividades registradas para el grupo y materia seleccionados, THEN THE Registro_Calificaciones SHALL mostrar un estado vacío indicando que no hay actividades creadas

---

### Requerimiento 12: Mejoras al Registro de Calificaciones — Evidencia Fotográfica

**User Story:** Como maestro, quiero subir una foto como evidencia del trabajo del alumno al registrar su calificación, para tener un respaldo visual.

#### Criterios de Aceptación

1. WHEN el maestro está registrando la calificación de un alumno, THE Registro_Calificaciones SHALL mostrar un campo opcional para subir una Evidencia fotográfica que acepte archivos en formato JPEG, PNG o HEIC con un tamaño máximo de 10 MB
2. WHEN el maestro selecciona una imagen válida como evidencia, THE Registro_Calificaciones SHALL almacenar la imagen asociada al registro de calificación del alumno en la evaluación
3. WHEN el maestro visualiza una calificación ya registrada que tiene evidencia, THE Registro_Calificaciones SHALL mostrar una miniatura de la imagen de 80x80 píxeles con opción de ampliarla a tamaño completo
4. IF la imagen seleccionada excede 5 MB de tamaño, THEN THE Registro_Calificaciones SHALL comprimir la imagen a un tamaño igual o menor a 2 MB antes de almacenarla
5. IF el maestro selecciona un archivo que no es una imagen válida o está corrupto, THEN THE Registro_Calificaciones SHALL mostrar un mensaje de error indicando que solo se aceptan imágenes en formato JPEG, PNG o HEIC y no almacenar ningún archivo

---

### Requerimiento 13: Mejoras al Registro de Calificaciones — Vista Móvil por Alumno

**User Story:** Como maestro usando un dispositivo móvil, quiero registrar calificaciones alumno por alumno en formato de tarjeta, para una experiencia táctil más cómoda.

#### Criterios de Aceptación

1. WHILE el ancho de pantalla es menor a 768px, THE Registro_Calificaciones SHALL mostrar la interfaz de registro en formato de tarjeta individual por alumno en lugar de tabla, incluyendo un indicador de posición que muestre el número del alumno actual sobre el total (por ejemplo "3 de 28")
2. THE Registro_Calificaciones SHALL mostrar en cada tarjeta móvil: nombre del alumno, número de lista, campo de calificación numérica (rango de 0 a 10), indicador de color del Semaforo_Conceptos, campo de retroalimentación de texto (máximo 500 caracteres) y campo de evidencia fotográfica
3. WHEN el maestro navega al siguiente o anterior alumno mediante gesto de deslizamiento lateral o botón de anterior/siguiente, THE Registro_Calificaciones SHALL guardar automáticamente los datos ingresados en la tarjeta actual, mostrar una confirmación visual breve del guardado y presentar la tarjeta del alumno destino
4. WHILE se muestra la tarjeta del primer alumno de la lista, THE Registro_Calificaciones SHALL deshabilitar el botón y gesto de navegación hacia el alumno anterior, y WHILE se muestra la tarjeta del último alumno, SHALL deshabilitar el botón y gesto de navegación hacia el siguiente
5. IF el guardado automático falla al navegar entre tarjetas, THEN THE Registro_Calificaciones SHALL mostrar un mensaje de error indicando que no se pudo guardar la calificación, mantener al maestro en la tarjeta actual con los datos ingresados preservados y ofrecer la opción de reintentar

---

### Requerimiento 14: Panel de Inicio — Tarjetas de Grupo Enriquecidas

**User Story:** Como maestro, quiero que las tarjetas de mis grupos muestren materia, bimestre, promedio actual y progreso visual, para tener un resumen ejecutivo de cada grupo.

#### Criterios de Aceptación

1. THE Panel_Inicio SHALL mostrar en cada tarjeta de grupo: nombre del grupo, grado, bimestre activo (calculado según el mes actual dentro del ciclo escolar agosto-julio), promedio general del grupo redondeado a 1 decimal en escala 0-10, y número total de alumnos activos
2. IF un grupo no tiene calificaciones registradas, THEN THE Panel_Inicio SHALL mostrar un indicador de "sin datos" en lugar del promedio numérico en la tarjeta correspondiente
3. THE Panel_Inicio SHALL mostrar en cada tarjeta de grupo una barra de progreso que representa el porcentaje del ciclo escolar transcurrido, calculado como la proporción de meses completados desde agosto hasta el mes actual sobre los 12 meses del ciclo (agosto a julio)
4. THE Panel_Inicio SHALL mostrar en cada tarjeta de grupo un indicador del Semaforo_Conceptos con la cantidad de alumnos clasificados en verde, amarillo y rojo según los valores de Umbral_Semaforo configurados por el maestro
5. IF un grupo no tiene alumnos con calificaciones registradas, THEN THE Panel_Inicio SHALL ocultar el indicador del Semaforo_Conceptos en la tarjeta de ese grupo

---

### Requerimiento 15: Panel de Inicio — Panel Lateral de Pendientes y Calendario

**User Story:** Como maestro, quiero ver en un panel lateral mis pendientes por calificar, un mini-calendario semanal y los próximos eventos, para organizar mi trabajo diario.

#### Criterios de Aceptación

1. THE Panel_Inicio SHALL mostrar un panel lateral derecho con una sección de pendientes por calificar que lista hasta 8 evaluaciones con alumnos sin calificar, mostrando por cada una: nombre de la evaluación, nombre del tema asociado y el conteo de alumnos pendientes sobre el total de alumnos del grupo
2. THE Panel_Inicio SHALL mostrar en el panel lateral un mini-calendario de la semana actual con los 7 días visibles, resaltando el día actual y mostrando un indicador visual en cada día que tiene eventos programados
3. THE Panel_Inicio SHALL mostrar en el panel lateral una sección de próximos eventos con un máximo de 5 eventos de los siguientes 7 días ordenados por fecha, mostrando por cada evento: fecha, nombre y tipo de evento
4. WHEN el maestro hace clic en un pendiente por calificar, THE Panel_Inicio SHALL navegar a la pantalla de Registro_Calificaciones con el tema y evaluación preseleccionados
5. IF no hay un grupo activo seleccionado, THEN THE Panel_Inicio SHALL mostrar en la sección de pendientes un mensaje indicando que se debe seleccionar un grupo para ver los pendientes
6. IF no existen evaluaciones con alumnos sin calificar para el grupo activo, THEN THE Panel_Inicio SHALL mostrar en la sección de pendientes un mensaje indicando que no hay pendientes
