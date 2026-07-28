# Requirements Document

## Introduction

Rediseño completo de la pantalla de Configuración (SettingsScreen) para consolidar todas las funcionalidades de administración del sistema en un Centro de Configuración unificado. Actualmente la configuración está dispersa en múltiples pantallas (ConfigPonderacionesScreen, PeriodoConfigScreen, WizardCicloScreen, GroupManagementScreen). Este rediseño centraliza la gestión de: cuenta del usuario, ciclo escolar, grupos, asignaturas, temas/conceptos, ponderaciones, áreas de evaluación y umbrales del mapa de calor en una sola pantalla con secciones colapsables.

## Glossary

- **Centro_Configuración**: Pantalla principal unificada que contiene todas las secciones de configuración del sistema
- **Sesión_Usuario**: Registro en la tabla sesionUsuario que almacena id, nombre, email, passwordHash, token, activa y foto de perfil
- **Ciclo_Escolar**: Entidad global que representa un año lectivo con fecha de inicio, fecha de fin y división en periodos
- **Periodo**: Subdivisión temporal del ciclo escolar (bimestre, trimestre, semestre o cuatrimestre) con fechas de inicio y fin
- **Grupo**: Conjunto de estudiantes asignados a un grado y grupo específico, vinculado a un ciclo escolar
- **Asignatura**: Entidad nueva que representa una materia curricular (ej. Español, Matemáticas, Inglés)
- **Tema_Concepto**: Unidad temática dentro de una asignatura que se evalúa
- **Ponderación**: Configuración de pesos porcentuales por área de evaluación para una asignatura en un periodo
- **Área_Evaluación**: Categoría de evaluación (ej. Examen, Tarea, Participación) con peso asignado
- **Umbral_Semáforo**: Configuración de límites para el mapa de calor: verde (dominio) y amarillo (en desarrollo)
- **Importación_Estudiantes**: Proceso de carga masiva de alumnos desde archivo PDF o CSV
- **Agrupación_Asignaturas**: Funcionalidad que permite promediar múltiples asignaturas como una sola calificación

## Requirements

### Requirement 1: Estructura del Centro de Configuración

**User Story:** Como docente, quiero acceder a todas las configuraciones desde una sola pantalla organizada en secciones, para no tener que navegar entre múltiples pantallas.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL presentar las secciones en el siguiente orden: Mi Cuenta, Ciclo Escolar, Grupos, Asignaturas, Temas/Conceptos, Ponderaciones, Áreas de Evaluación, Umbral para el Mapa de Calor
2. WHEN el docente accede a la ruta de configuración, THE Centro_Configuración SHALL mostrar todas las secciones en estado colapsado, mostrando únicamente los títulos de cada sección
3. WHEN el docente toca el título de una sección colapsada, THE Centro_Configuración SHALL expandir la sección seleccionada mostrando su contenido
4. WHEN el docente toca el título de una sección expandida, THE Centro_Configuración SHALL colapsar la sección ocultando su contenido
5. THE Centro_Configuración SHALL permitir tener múltiples secciones expandidas simultáneamente

### Requirement 2: Mi Cuenta — Visualización del Perfil

**User Story:** Como docente, quiero ver mi información de cuenta en la sección de configuración, para verificar que mis datos estén correctos.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL mostrar en la sección Mi Cuenta: imagen de perfil (o avatar con iniciales si no hay foto), nombre completo, correo electrónico y contraseña enmascarada con asteriscos
2. THE Centro_Configuración SHALL obtener los datos del perfil desde la sesión activa almacenada en la tabla sesionUsuario mediante el servicio authService
3. WHEN no existe foto de perfil almacenada, THE Centro_Configuración SHALL mostrar un avatar circular con las iniciales del nombre del docente

### Requirement 3: Mi Cuenta — Edición del Perfil

**User Story:** Como docente, quiero editar mi nombre, correo y foto de perfil, para mantener mi información actualizada.

#### Acceptance Criteria

1. WHEN el docente presiona el botón "Editar" en la sección Mi Cuenta, THE Centro_Configuración SHALL mostrar un formulario editable con los campos: nombre completo, correo electrónico y selector de foto de perfil
2. WHEN el docente selecciona una nueva foto de perfil, THE Centro_Configuración SHALL aceptar archivos de imagen en formato JPG o PNG con un tamaño máximo de 2 MB
3. WHEN el docente guarda los cambios del perfil, THE Centro_Configuración SHALL validar que el nombre tenga entre 2 y 100 caracteres y que el correo tenga formato válido
4. IF el docente proporciona un correo que ya está registrado por otro usuario, THEN THE Centro_Configuración SHALL mostrar el mensaje "El correo ya tiene una cuenta asociada"
5. WHEN el docente presiona "Cancelar" en el formulario de edición, THE Centro_Configuración SHALL descartar los cambios y volver a la vista de solo lectura

### Requirement 4: Mi Cuenta — Cambio de Contraseña

**User Story:** Como docente, quiero cambiar mi contraseña desde la configuración, para mantener la seguridad de mi cuenta.

#### Acceptance Criteria

1. WHEN el docente presiona "Cambiar contraseña", THE Centro_Configuración SHALL mostrar un formulario con: contraseña actual, nueva contraseña y confirmación de nueva contraseña
2. WHEN el docente envía el formulario de cambio de contraseña, THE Centro_Configuración SHALL verificar que la contraseña actual coincida con el hash almacenado en sesionUsuario
3. IF la contraseña actual proporcionada es incorrecta, THEN THE Centro_Configuración SHALL mostrar el mensaje "La contraseña actual es incorrecta"
4. WHEN el docente envía el formulario de cambio de contraseña, THE Centro_Configuración SHALL validar que la nueva contraseña cumpla con los requisitos de seguridad definidos en validationService
5. IF la nueva contraseña y la confirmación no coinciden, THEN THE Centro_Configuración SHALL mostrar el mensaje "Las contraseñas no coinciden"
6. WHEN la validación es exitosa, THE Centro_Configuración SHALL almacenar el hash SHA-256 de la nueva contraseña en la tabla sesionUsuario

### Requirement 5: Ciclo Escolar — Visualización

**User Story:** Como docente, quiero ver el ciclo escolar activo y poder consultar los anteriores, para tener visibilidad de mi historial académico.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL mostrar el ciclo escolar activo (cuya fecha de fin sea mayor a la fecha actual) de forma destacada al expandir la sección Ciclo Escolar
2. WHEN el docente toca el ciclo escolar activo, THE Centro_Configuración SHALL expandir y mostrar la lista completa de todos los ciclos escolares creados
3. THE Centro_Configuración SHALL mostrar para cada ciclo escolar: fecha de inicio, fecha de fin, tipo de periodo (bimestre/trimestre/semestre/cuatrimestre) y cantidad de periodos

### Requirement 6: Ciclo Escolar — Creación

**User Story:** Como docente, quiero crear un nuevo ciclo escolar con sus periodos configurados, para preparar el año lectivo.

#### Acceptance Criteria

1. WHEN el docente presiona "Agregar nuevo ciclo escolar", THE Centro_Configuración SHALL mostrar un formulario con: fecha de inicio, fecha de fin y selector de tipo de división de periodos
2. THE Centro_Configuración SHALL ofrecer las opciones de división: bimestre (5 periodos), trimestre (3 periodos), semestre (2 periodos) y cuatrimestre (3 periodos)
3. WHEN el docente selecciona un tipo de división, THE Centro_Configuración SHALL generar automáticamente los periodos con nombres secuenciales usando el formato "[Tipo] [N]" (ej. "Bimestre 1", "Bimestre 2", "Trimestre 1") y distribuir las fechas de cada periodo proporcionalmente dentro del rango del ciclo
4. THE Centro_Configuración SHALL permitir configurar fecha de inicio y fecha de fin para cada periodo generado, donde la fecha de inicio de cada periodo sea igual o posterior a la fecha de inicio del ciclo y la fecha de fin de cada periodo sea igual o anterior a la fecha de fin del ciclo
5. WHEN el docente guarda el ciclo escolar, THE Centro_Configuración SHALL validar que la fecha de fin sea al menos 1 día posterior a la fecha de inicio del ciclo
6. IF la fecha de fin del ciclo no es posterior a la fecha de inicio, THEN THE Centro_Configuración SHALL mostrar un mensaje de error indicando que la fecha de fin debe ser posterior a la fecha de inicio y mantener el formulario abierto sin guardar
7. WHEN el docente guarda el ciclo escolar, THE Centro_Configuración SHALL validar que las fechas de los periodos no se solapen entre sí (la fecha de inicio de un periodo debe ser posterior a la fecha de fin del periodo anterior) y que todas estén dentro del rango del ciclo
8. IF las fechas de los periodos se solapan o están fuera del rango del ciclo, THEN THE Centro_Configuración SHALL mostrar un mensaje de error indicando el conflicto de fechas detectado y mantener el formulario abierto sin guardar
9. WHEN el ciclo escolar se guarda exitosamente, THE Centro_Configuración SHALL registrar las fechas de inicio y fin de cada periodo como eventos de tipo "periodo" en la tabla eventosCalendario
10. WHEN el docente presiona "Cancelar", THE Centro_Configuración SHALL descartar el formulario sin guardar cambios y regresar a la vista de la sección Ciclo Escolar

### Requirement 7: Ciclo Escolar — Edición y Eliminación

**User Story:** Como docente, quiero editar o eliminar ciclos escolares existentes, para corregir errores o limpiar datos obsoletos.

#### Acceptance Criteria

1. WHEN el docente presiona "Editar" en un ciclo escolar, THE Centro_Configuración SHALL mostrar el formulario pre-llenado con los datos del ciclo seleccionado
2. WHEN el docente presiona "Eliminar" en un ciclo escolar, THE Centro_Configuración SHALL mostrar un diálogo de confirmación con el mensaje "¿Está seguro de eliminar este ciclo escolar? Esta acción no se puede deshacer."
3. WHEN el docente confirma la eliminación, THE Centro_Configuración SHALL eliminar el ciclo escolar y sus periodos asociados de la base de datos
4. IF el ciclo escolar tiene grupos con calificaciones registradas, THEN THE Centro_Configuración SHALL mostrar el mensaje "No se puede eliminar un ciclo escolar con calificaciones registradas"

### Requirement 8: Grupos — Visualización

**User Story:** Como docente, quiero ver mis grupos activos en la sección de configuración, para administrarlos de forma centralizada.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL mostrar la lista de grupos activos al expandir la sección Grupos
2. THE Centro_Configuración SHALL mostrar para cada grupo: grado, nombre del grupo, cantidad de estudiantes y ciclo escolar al que pertenece

### Requirement 9: Grupos — Creación

**User Story:** Como docente, quiero crear nuevos grupos asignados a un ciclo escolar con importación de estudiantes, para preparar mis clases.

#### Acceptance Criteria

1. WHEN el docente presiona "Crear nuevo grupo", THE Centro_Configuración SHALL mostrar un formulario con: grado (valor entre 1 y 6), nombre del grupo (máximo 50 caracteres) y selector de ciclo escolar con los ciclos existentes
2. THE Centro_Configuración SHALL permitir importar estudiantes desde archivo PDF (máximo 5 páginas) o CSV (máximo 50 filas de datos) con columnas de número de lista y nombre completo
3. WHEN el docente sube un archivo de importación válido, THE Centro_Configuración SHALL parsear el archivo y mostrar una vista previa en forma de lista con el número de lista y nombre completo de cada estudiante detectado
4. WHEN se detectan estudiantes duplicados (mismo nombre o número de lista ya existente en el grupo), THE Centro_Configuración SHALL resaltar visualmente las filas duplicadas y permitir al docente decidir si fusionar con la lista actual o descartar cada duplicado
5. THE Centro_Configuración SHALL permitir editar nombre (entre 1 y 100 caracteres) y número de lista (entre 1 y 50) de cada estudiante en la vista previa antes de confirmar
6. WHEN el docente confirma la importación, THE Centro_Configuración SHALL guardar los estudiantes en la tabla estudiantes vinculados al nuevo grupo
7. IF el archivo de importación tiene un formato no soportado o está vacío, THEN THE Centro_Configuración SHALL mostrar el mensaje "El archivo no tiene un formato válido. Use PDF o CSV con columnas de número y nombre."
8. IF la importación resultaría en más de 60 estudiantes en el grupo, THEN THE Centro_Configuración SHALL mostrar un mensaje de error indicando que se excede el límite máximo de 60 estudiantes por grupo y no permitir confirmar la importación
9. IF ya existe un grupo con el mismo grado, nombre y ciclo escolar, THEN THE Centro_Configuración SHALL mostrar un mensaje de error indicando que ya existe un grupo con esa combinación

### Requirement 10: Grupos — Asignación de Ponderación

**User Story:** Como docente, quiero asignar una configuración de ponderación a cada grupo, para definir cómo se calculan las calificaciones.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL permitir asignar una configuración de ponderación a cada grupo desde la vista de detalle del grupo
2. WHEN el docente selecciona una ponderación para el grupo, THE Centro_Configuración SHALL vincular la configuración de pesos al grupo para todos sus periodos

### Requirement 11: Asignaturas — CRUD

**User Story:** Como docente, quiero crear y administrar asignaturas (materias), para organizar mi contenido curricular.

#### Acceptance Criteria

1. WHEN el docente presiona "Crear asignatura", THE Centro_Configuración SHALL mostrar un formulario con el campo nombre de la asignatura
2. WHEN el docente guarda una asignatura, THE Centro_Configuración SHALL validar que el nombre tenga entre 2 y 80 caracteres
3. IF ya existe una asignatura con el mismo nombre (sin distinguir mayúsculas), THEN THE Centro_Configuración SHALL mostrar el mensaje "Ya existe una asignatura con ese nombre"
4. THE Centro_Configuración SHALL almacenar las asignaturas en una nueva tabla asignaturas en la base de datos Dexie
5. THE Centro_Configuración SHALL mostrar la lista de asignaturas creadas con opciones de editar y eliminar
6. IF una asignatura tiene temas o ponderaciones asociadas, THEN THE Centro_Configuración SHALL impedir la eliminación mostrando el mensaje "No se puede eliminar una asignatura que tiene temas o ponderaciones asociadas"

### Requirement 12: Temas/Conceptos — Gestión

**User Story:** Como docente, quiero agregar temas o conceptos y vincularlos a una asignatura, para estructurar mis evaluaciones.

#### Acceptance Criteria

1. WHEN el docente presiona "Agregar tema/concepto", THE Centro_Configuración SHALL mostrar un formulario con: nombre del tema y selector de asignatura
2. WHEN el docente guarda un tema, THE Centro_Configuración SHALL validar que el nombre tenga entre 2 y 100 caracteres y que se haya seleccionado una asignatura
3. THE Centro_Configuración SHALL almacenar la relación tema-asignatura mediante un campo asignaturaId en la tabla temas
4. THE Centro_Configuración SHALL mostrar los temas agrupados por asignatura en la sección Temas/Conceptos

### Requirement 13: Ponderaciones — Configuración

**User Story:** Como docente, quiero configurar los pesos de evaluación por asignatura y periodo, para que las calificaciones se calculen correctamente.

#### Acceptance Criteria

1. WHEN el docente accede a la sección Ponderaciones, THE Centro_Configuración SHALL mostrar un selector de asignatura y un selector de periodo
2. WHEN el docente selecciona asignatura y periodo, THE Centro_Configuración SHALL mostrar las áreas de evaluación con sus pesos editables
3. WHEN el docente guarda las ponderaciones, THE Centro_Configuración SHALL validar que la suma de los pesos sea exactamente 100%
4. IF la suma de pesos no es 100%, THEN THE Centro_Configuración SHALL mostrar el mensaje "La suma de ponderaciones debe ser exactamente 100%"
5. THE Centro_Configuración SHALL persistir las ponderaciones en la tabla ponderaciones con los campos: asignaturaId, periodoId, areaId y peso

### Requirement 14: Ponderaciones — Agrupación de Asignaturas

**User Story:** Como docente, quiero agrupar asignaturas para que se promedien juntas (ej. "Lenguaje" promedia "Español" + "Inglés"), para simplificar la evaluación en áreas integradas.

#### Acceptance Criteria

1. WHEN el docente presiona "Crear agrupación", THE Centro_Configuración SHALL mostrar un formulario con el campo nombre de la agrupación y validar que el nombre tenga entre 2 y 80 caracteres
2. WHEN el docente crea una agrupación, THE Centro_Configuración SHALL permitir seleccionar entre 2 y 10 asignaturas existentes como miembros de la agrupación
3. IF ya existe una agrupación con el mismo nombre (sin distinguir mayúsculas), THEN THE Centro_Configuración SHALL mostrar el mensaje "Ya existe una agrupación con ese nombre"
4. THE Centro_Configuración SHALL calcular la calificación de la agrupación como el promedio aritmético de las calificaciones de las asignaturas miembro, excluyendo del cálculo aquellas asignaturas que no tengan calificación registrada para el estudiante y periodo evaluado
5. IF una asignatura ya pertenece a otra agrupación, THEN THE Centro_Configuración SHALL impedir su selección mostrando la asignatura deshabilitada con indicación de la agrupación a la que pertenece
6. THE Centro_Configuración SHALL mostrar la lista de agrupaciones creadas con opciones de editar y eliminar, y SHALL almacenar las agrupaciones en la tabla agrupacionAsignaturas con campos: id, nombre y asignaturasIds (arreglo de IDs)
7. IF todas las asignaturas miembro de una agrupación carecen de calificación para un estudiante y periodo, THEN THE Centro_Configuración SHALL mostrar la calificación de la agrupación como "Sin calificación"

### Requirement 15: Áreas de Evaluación — CRUD

**User Story:** Como docente, quiero administrar las áreas de evaluación (Examen, Tarea, Participación, etc.), para definir mis criterios de calificación.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL mostrar la lista de áreas de evaluación existentes en la sección Áreas de Evaluación
2. WHEN el docente presiona "Crear área", THE Centro_Configuración SHALL mostrar un campo para ingresar el nombre del área (entre 1 y 50 caracteres)
3. IF ya existe un área con el mismo nombre (sin distinguir mayúsculas), THEN THE Centro_Configuración SHALL mostrar el mensaje "El nombre del área ya está en uso"
4. THE Centro_Configuración SHALL permitir eliminar un área de evaluación que no tenga calificaciones registradas
5. IF se intenta eliminar un área con calificaciones asociadas, THEN THE Centro_Configuración SHALL mostrar el mensaje "No se puede eliminar un área con calificaciones registradas"

### Requirement 16: Umbral para el Mapa de Calor

**User Story:** Como docente, quiero configurar los umbrales del semáforo (verde y amarillo) para el mapa de calor, para personalizar los indicadores de desempeño.

#### Acceptance Criteria

1. THE Centro_Configuración SHALL mostrar en la sección de Umbral los valores actuales del límite verde y el límite amarillo
2. WHEN el docente edita los umbrales, THE Centro_Configuración SHALL validar que el valor verde sea mayor que el valor amarillo
3. WHEN el docente edita los umbrales, THE Centro_Configuración SHALL validar que ambos valores estén en el rango de 0 a 10
4. IF el valor verde es menor o igual al valor amarillo, THEN THE Centro_Configuración SHALL mostrar el mensaje "El umbral verde debe ser mayor que el umbral amarillo"
5. WHEN los umbrales son válidos y el docente guarda, THE Centro_Configuración SHALL persistir los valores en la tabla configuracion con claves umbral_verde y umbral_amarillo
