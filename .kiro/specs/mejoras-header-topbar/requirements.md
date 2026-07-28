# Requirements Document

## Introduction

Este documento define los requisitos para rediseñar y mejorar el componente TopBar/Header de AVANCE360. El objetivo es transformar la barra superior de una simple indicadora de ruta en un hub de productividad contextual que ofrezca saludo personalizado, acceso rápido a búsqueda y notificaciones, selector de grupo, breadcrumbs en desktop, y un indicador de progreso diario. Adicionalmente se eliminan redundancias visuales existentes (header duplicado en HomeScreen, badge de bimestre obsoleto, avatar genérico).

## Glossary

- **TopBar**: Componente de cabecera global renderizado en todas las pantallas de la aplicación por encima del contenido principal.
- **Saludo_Personalizado**: Texto de bienvenida que incluye el nombre del docente y un saludo basado en la hora del día (Buenos días / Buenas tardes / Buenas noches).
- **Selector_Grupo**: Dropdown desplegable que permite al docente cambiar el grupo activo sin navegar a la pantalla de grupos.
- **Buscador_Global**: Modal de búsqueda accesible desde un ícono en el TopBar que permite localizar estudiantes, temas o evaluaciones.
- **Centro_Notificaciones**: Ícono de campana con badge numérico que agrupa alertas de riesgo y evaluaciones pendientes.
- **Breadcrumbs**: Navegación jerárquica en formato de ruta (Inicio > Sección > Subsección) visible solo en viewport desktop.
- **Progreso_Diario**: Indicador circular miniatura que muestra el porcentaje de tareas diarias completadas (asistencia, calificaciones pendientes).
- **Avatar_Docente**: Representación visual del docente en el TopBar mediante foto de perfil o iniciales reales de su nombre.
- **Viewport_Mobile**: Pantalla con ancho menor o igual a 768px.
- **Viewport_Desktop**: Pantalla con ancho mayor a 768px.

## Requirements

### Requisito 1: Saludo personalizado en mobile

**Historia de Usuario:** Como docente, quiero ver un saludo personalizado con mi nombre al abrir la app en móvil, para sentir una experiencia más cálida y personal.

#### Criterios de Aceptación

1. WHILE el viewport es Viewport_Mobile, THE TopBar SHALL mostrar el Saludo_Personalizado en lugar del logotipo AVANCE360.
2. WHEN la hora local del dispositivo es entre 05:00 y 11:59, THE Saludo_Personalizado SHALL mostrar "Buenos días, [nombre]" donde [nombre] es el primer nombre del docente almacenado en la base de datos, truncado a un máximo de 15 caracteres con puntos suspensivos si excede ese límite.
3. WHEN la hora local del dispositivo es entre 12:00 y 18:59, THE Saludo_Personalizado SHALL mostrar "Buenas tardes, [nombre]" donde [nombre] sigue la misma regla de truncamiento del criterio 2.
4. WHEN la hora local del dispositivo es entre 19:00 y 04:59, THE Saludo_Personalizado SHALL mostrar "Buenas noches, [nombre]" donde [nombre] sigue la misma regla de truncamiento del criterio 2.
5. IF el nombre del docente es nulo, vacío o no existe registro del docente en la base de datos, THEN THE Saludo_Personalizado SHALL mostrar "Hola, Profe" como texto por defecto.
6. WHEN la hora local del dispositivo cruza un límite de franja horaria (05:00, 12:00 o 19:00) mientras la aplicación está abierta, THE Saludo_Personalizado SHALL actualizar el texto del saludo dentro de un máximo de 60 segundos sin requerir recarga manual.

### Requisito 2: Selector de grupo activo

**Historia de Usuario:** Como docente, quiero cambiar el grupo activo directamente desde el header, para no tener que navegar a la pantalla de grupos cada vez que necesito alternar entre ellos.

#### Criterios de Aceptación

1. THE TopBar SHALL mostrar el nombre del grupo activo como un elemento interactivo con un icono de flecha que indique la posibilidad de desplegar opciones.
2. WHEN el docente presiona el Selector_Grupo, THE TopBar SHALL desplegar una lista con todos los grupos registrados del docente, resaltando visualmente el grupo activo actual.
3. WHEN el docente selecciona un grupo diferente de la lista, THE Selector_Grupo SHALL actualizar el grupo activo en el contexto global de la aplicación y reiniciar el tema activo a ninguno.
4. WHEN el docente selecciona un grupo de la lista, THE Selector_Grupo SHALL cerrar el dropdown.
5. WHEN el docente presiona fuera del dropdown o presiona la tecla Escape, THE Selector_Grupo SHALL cerrar el dropdown sin cambiar el grupo activo.
6. IF el docente no tiene grupos registrados, THEN THE Selector_Grupo SHALL mostrar el texto "Sin grupos" en estado deshabilitado y no responder a interacciones de presión.
7. THE Selector_Grupo SHALL tener un área de toque mínima de 44px de alto y 44px de ancho.

### Requisito 3: Buscador global

**Historia de Usuario:** Como docente, quiero buscar estudiantes, temas o evaluaciones desde cualquier pantalla, para encontrar información rápidamente sin navegar manualmente entre secciones.

#### Criterios de Aceptación

1. THE TopBar SHALL mostrar un ícono de búsqueda (lupa) en la zona de acciones, tanto en la vista desktop como en la vista mobile.
2. WHEN el docente presiona el ícono de búsqueda, THE Buscador_Global SHALL abrir un modal centrado con un campo de texto enfocado automáticamente en un tiempo máximo de 300ms.
3. WHEN el docente escribe al menos 2 caracteres en el campo de búsqueda, THE Buscador_Global SHALL mostrar resultados agrupados por categoría (Estudiantes, Temas, Evaluaciones) tras un debounce de 300ms, mostrando un máximo de 5 resultados por categoría, ordenados alfabéticamente.
4. THE Buscador_Global SHALL buscar coincidencias parciales sin distinguir mayúsculas/minúsculas en los campos nombreCompleto (Estudiantes), nombre (Temas) y nombre (Evaluaciones).
5. WHEN el docente selecciona un resultado de búsqueda, THE Buscador_Global SHALL navegar a la pantalla correspondiente al tipo de resultado y cerrar el modal.
6. IF la búsqueda no produce resultados, THEN THE Buscador_Global SHALL mostrar un mensaje indicando que no se encontraron coincidencias para el término ingresado.
7. WHEN el docente presiona la tecla Escape o el botón de cerrar, THE Buscador_Global SHALL cerrar el modal sin realizar navegación y limpiar el texto ingresado.
8. WHILE existe un grupo seleccionado como activo, THE Buscador_Global SHALL buscar únicamente dentro de los estudiantes, temas y evaluaciones pertenecientes a ese grupo.
9. IF no existe un grupo activo seleccionado, THEN THE Buscador_Global SHALL buscar en todos los grupos del docente y mostrar el nombre del grupo como contexto junto a cada resultado.

### Requisito 4: Centro de notificaciones

**Historia de Usuario:** Como docente, quiero ver en un solo lugar las alertas de riesgo y evaluaciones pendientes, para no perder información importante durante la jornada.

#### Criterios de Aceptación

1. THE TopBar SHALL mostrar un ícono de campana en la zona de acciones con área táctil mínima de 44×44 píxeles.
2. THE Centro_Notificaciones SHALL mostrar un badge numérico sobre el ícono de campana con la suma total de notificaciones no leídas, mostrando "99+" cuando la cantidad supere 99.
3. IF el conteo total de notificaciones no leídas es cero, THEN THE Centro_Notificaciones SHALL ocultar el badge numérico.
4. WHEN el docente presiona el ícono de campana, THE Centro_Notificaciones SHALL mostrar un panel desplegable con las notificaciones agrupadas en dos categorías: alertas de riesgo y evaluaciones pendientes, ordenadas de más reciente a más antigua, mostrando un máximo de 20 notificaciones por categoría.
5. WHEN el docente presiona una notificación individual, THE Centro_Notificaciones SHALL navegar a la pantalla correspondiente según el tipo y marcar la notificación como leída.
6. IF no existen notificaciones no leídas en ninguna de las dos categorías, THEN THE Centro_Notificaciones SHALL mostrar el mensaje "Todo al día" dentro del panel.
7. WHEN el docente presiona el botón "Marcar todas como leídas" en el panel del Centro_Notificaciones, THE Centro_Notificaciones SHALL cambiar el estado de todas las notificaciones visibles a leídas y ocultar el badge numérico.

### Requisito 5: Breadcrumbs en desktop

**Historia de Usuario:** Como docente usando la app en escritorio, quiero ver la ruta de navegación completa en el header, para orientarme dentro de la aplicación y poder regresar a secciones anteriores.

#### Criterios de Aceptación

1. WHILE el viewport es Viewport_Desktop, THE TopBar SHALL mostrar Breadcrumbs en lugar del título de página simple.
2. THE Breadcrumbs SHALL mostrar la ruta jerárquica completa separada por el carácter ">" (ejemplo: Inicio > Calificaciones > Tema).
3. WHEN el docente presiona un segmento del Breadcrumbs que no sea el último, THE TopBar SHALL navegar a la ruta correspondiente a ese segmento.
4. THE Breadcrumbs SHALL mostrar el último segmento como texto no interactivo con estilo diferenciado.
5. WHILE el viewport es Viewport_Mobile, THE TopBar SHALL ocultar los Breadcrumbs.

### Requisito 6: Eliminación de header redundante en HomeScreen

**Historia de Usuario:** Como docente, quiero una interfaz limpia sin elementos duplicados, para no ver dos veces la misma información de encabezado al entrar a la app.

#### Criterios de Aceptación

1. WHEN la ruta activa es la pantalla de inicio ("/"), THE HomeScreen SHALL omitir su header interno propio (título "Inicio" y subtítulo).
2. WHILE la ruta activa es la pantalla de inicio, THE TopBar SHALL integrar el contenido contextual necesario (saludo en mobile, breadcrumbs en desktop) sin duplicación.
3. THE TopBar SHALL ser el único componente de cabecera visible en todas las pantallas de la aplicación.

### Requisito 7: Avatar real del docente

**Historia de Usuario:** Como docente, quiero ver mi foto o mis iniciales reales en el header, para identificarme visualmente en la app y no ver un código genérico.

#### Criterios de Aceptación

1. THE Avatar_Docente SHALL mostrar la foto de perfil del docente cuando existe una imagen almacenada en la base de datos.
2. IF no existe foto de perfil almacenada, THEN THE Avatar_Docente SHALL mostrar las dos primeras iniciales del nombre completo del docente.
3. IF no existe nombre de docente en la base de datos, THEN THE Avatar_Docente SHALL mostrar las iniciales "DC" (Docente) como valor por defecto.
4. THE Avatar_Docente SHALL tener forma circular con un diámetro mínimo de 36px.
5. WHEN el docente presiona el Avatar_Docente, THE TopBar SHALL navegar a la pantalla de configuración del perfil.

### Requisito 8: Indicador de progreso diario

**Historia de Usuario:** Como docente, quiero ver de un vistazo cuántas de mis tareas diarias he completado, para mantener el ritmo de trabajo durante la jornada escolar.

#### Criterios de Aceptación

1. THE TopBar SHALL mostrar el indicador Progreso_Diario como un círculo con porcentaje visual.
2. THE Progreso_Diario SHALL calcular el porcentaje basándose en la cantidad de tareas diarias completadas dividida entre el total de tareas diarias esperadas.
3. WHEN el docente ha registrado asistencia del grupo activo para el día actual, THE Progreso_Diario SHALL contabilizar la tarea de asistencia como completada.
4. WHEN el docente ha calificado todas las evaluaciones con fecha igual al día actual para el grupo activo, THE Progreso_Diario SHALL contabilizar las calificaciones del día como completadas.
5. WHEN el porcentaje de Progreso_Diario alcanza el 100%, THE Progreso_Diario SHALL mostrar un indicador visual de completado (color de éxito).
6. IF no existe un grupo activo seleccionado, THEN THE Progreso_Diario SHALL ocultarse del TopBar.

### Requisito 9: Eliminación del badge de bimestre

**Historia de Usuario:** Como docente, quiero que el header no muestre información redundante sobre el periodo actual, dado que ya existe un PeriodoSelector que cumple esa función.

#### Criterios de Aceptación

1. THE TopBar SHALL omitir el badge "Bimestre N" de la zona de badges en desktop.
2. THE TopBar SHALL omitir el texto "B[N]" del avatar en mobile.
3. THE TopBar SHALL mantener el PeriodoSelector como único indicador del periodo académico activo.
