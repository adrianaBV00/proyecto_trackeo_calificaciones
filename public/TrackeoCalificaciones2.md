# Documentación Técnica \-Traqueo de Calificaciones

**Versión:** 1.0  
**Fecha:** Julio 2026  
**Autor:** Adriana Basurto Vázquez & Daniela Basurto Vázquez  
**Stack:** React \+ AWS  
**Estado:** MVP

# Resumen Ejecutivo

Plataforma web de traqueo de calificaciones para maestros de primaria que agiliza el proceso de registro de calificaciones por medio de comando de voz, imagen o documento y por teclado. El maestro podrá visualizar el dominio de los estudiantes respecto al tema, ver su progreso y dar retroalimentación personalizada

# Objetivo

Optimizar el registro de calificaciones y transformarlo en reportes visuales accionables que permitan al maestro identificar áreas de oportunidad por tema en cuestión de segundos, y faciliten una comunicación positiva y continua entre maestro, alumno y padre de familia.

# Especificaciones del Proyecto

Antes de Ingresar a la Aplicación se mostrará lo siguiente en la ventana

* Login del usuario: El usuario (maestro) deberá poner su correo y contraseña para poder ingresar a la aplicación si ya se ha registrado con anterioridad, si no, deberá hacer su clic en Registro de cuenta y lo mandará a la ventana siguiente  
* Registro de Cuenta: el usuario deberá poner los siguientes datos para registrarse.  
  * Nombre  
  * Correo  
  * Contraseña

Una vez registrada la cuenta se le enviará un mensaje de confirmación de cuenta y podrá ingresar por medio de la ventana Login del usuario  
    
En la Aplicación, el usuario podrá visualizar lo siguiente

* Header: se muestra la pestaña actual pendientes y bimestre actual, fecha  
* Inicio: La ventana muestra las siguientes secciones  
  * Saludo al profesor, periodo activo, fecha  
  * Mis grupos: Tarjetas con el nombre del grupo, materia, bimestre, promedio actual, proceso de avance del curso en tiempo, semáforo de calificación de alumnos, alumnos totales  
    * Grupos activos  
  * Panel derecho con Pendientes por calificar, mini calendario de la semana y próximos eventos  
* Asistencia: Ventana de Asistencia del alumno  
  * Selección de Grupo  
  * Fecha  
  * Tarjeta de total de alumnos clasificado por tipo de asistencia (presente, falta, retraso, justificado) e indicador de progreso de toma de asistencia  
  * Botón para opción de asistencia por voz  
  * Tabla de asistencia con los nombres de los alumnos, botones de selección de tipo de asistencia, % de asistencia global e impacto o resumen de su asistencia en el transcurso del curso  
  * Para mobile se muestra  una tarjeta grande con el nombre del alumno, número de lista, registro del día de hoy, con botones para falta, presente, retardo, justificado y saltar. Además de % de asistencia e impacto  
* Mapa de calor: Ventana que muestra el dominio de los conceptos de cada materia por medio de colores (Verde, Amarillo y Rojo) que tiene cada estudiante  
  * Selección de bimestre  
  * Selección de materia  
  * Tabla donde se muestra en la primera columna el nombre del alumno y en las columnas posteriores cada concepto visto en el bimestre. Se rellena con un semáforo de colores, predeterminado en la sección de configuración/Ponderaciones  
  * Panel del lado derecho con observaciones y plan de acción  
* Reporte: Visualización de las calificaciones que tiene el grupo y cada estudiante por bimestre, materia y área de evaluación. Además de consejos para la mejora de estudio del alumno  
  * Selección de grupo  
  * Selección de bimestre  
  * Selección de alumno o grupo  
  * Tarjeta con promedio general  
  * Gráfica circular de asistencia  
  * Gráfica de radar de calificación por materia  
  * Gráfica de barras por área de evaluación con filtrado por materia  
  * Panel lado derecho de observaciones  
  * Imprimir en formato pdf  
* Calendario: Ventana en la que se muestran las actividades o eventos del curso. El maestro puede agregar las actividades por materia  
  * Muestra el mes con interactivo, al presionar el dia, muestra los eventos del día, en mobile no se muestra el calendario  
  * En un panel a la derecha se muestran los eventos del día de HOY, el día siguiente, en la semana. Próximos eventos (siguiente semana)  
  * Editar evento  
  * Agregar evento  
    * Título  
    * Fecha  
    * Grupo y materia  
    * Bimestre  
    * Conceptos  
    * Tipo de evento: Entrega Calificaciones, Reunión, Proyecto, Tarea, Examen, Participación  
    * Guardar y Cancelar  
* Registro Calificaciones: Ventana donde aparecen las actividades que el maestro evalúa por área  
  * Tarjeta de la Actividad  
    * Título  
    * Fecha de entrega  
    * Grupo y Materia  
    * Bimestre  
    * Tipo Actividad (Proyecto, Participación. Tarea, Examen)  
    * Lado derecho indicador de personas que se han calificado con una gráfica de barras y número sobre total alumnos  
    * Lado inferior derecho indicador de semáforo de conceptos (Verde, Amarillo y Rojo)  
    * Opción de editar datos de tarjeta  
  * Filtrado por alumno  
  * Al hacer click en la actividad se muestra una tabla de registro de calificación, la cual contiene: Alumno, Calificación (indicando el color del semáforo), Retroalimentación, opcional evidencia (sube foto)  
  * Registro por voz, teclado o imagen  
  * En mobile aparece alumno por alumno en lugar de una tabla  
  * Botón  de agregar nueva Actividad  
* Configuración  
  * Ponderaciones  
    * Agregar áreas de evaluación.   
    * Seleccionar la materia y el bimestre o lapso de evaluación  
    * Colocar ponderación por materia, área de evaluación y bimestre  
    * Asignación de intervalos de calificaciones en el semáforo de conceptos  
  * Grupos  
    * Mostrar grupos existentes  
    * Agregar nuevo grupo  
      * Grado y grupo  
      * Agregar alumnos (por alumno /  por tabla pdf)  
      * Materias  
      * Seleccionar bimestre, semestre o cuatrimestre  
      * Ciclo escolar  
      * Turno  
      * Escuela  
    * Editar grupo existente  
  * Mi cuenta  
    * Visualizar Nombre completo, correo, password (cifrado), foto de perfil  
    * Editar perfil  
    * Cerrar sesión

