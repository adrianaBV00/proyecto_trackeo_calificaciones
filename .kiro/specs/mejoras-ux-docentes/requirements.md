# Requirements: Mejoras UX/UI y Producto para Docentes de Primaria

## Contexto
Mejoras orientadas a hacer la app realmente útil para una maestra de primaria en México que usa la herramienta en su celular/tablet durante la jornada escolar. Incluye mejoras responsive, de usabilidad y funcionalidades que resuelven dolores reales del día a día docente.

---

## Fase 1: Responsive y UX Base

### REQ-1: Tipografía fluida con clamp()
**Prioridad**: Alta
**Descripción**: Los tamaños de fuente deben escalar fluidamente entre mobile (390px) y desktop (1280px) usando `clamp()` en las variables CSS globales.
**Criterios de aceptación**:
- Los títulos escalan de 16px (mobile) a 22px (desktop) fluidamente
- El cuerpo escala de 14px (mobile) a 16px (desktop)
- No hay saltos bruscos de tamaño entre breakpoints
- La legibilidad se mantiene en todos los tamaños

### REQ-2: Sidebar con secciones agrupadas y colapsables
**Prioridad**: Media
**Descripción**: La sidebar de desktop agrupa los 17 items de navegación en secciones lógicas que el profesor puede colapsar/expandir.
**Criterios de aceptación**:
- Secciones: "Día a día", "Planificación", "Reportes", "Gestión"
- Cada sección es colapsable con un chevron indicator
- El estado colapsado persiste en localStorage
- En mobile el menú expandido mantiene las mismas agrupaciones
- Touch targets siguen siendo ≥44px

### REQ-3: Tabla de calificaciones con scroll horizontal sticky
**Prioridad**: Media
**Descripción**: En la tabla de registro de calificaciones, la columna de nombres de alumnos debe quedarse fija mientras las columnas de calificaciones scrollean horizontalmente.
**Criterios de aceptación**:
- Columna "Alumno" sticky a la izquierda con sombra lateral
- Las columnas de evaluaciones scrollean horizontalmente
- Funciona en tablet (768px+) donde la tabla es visible
- El scroll es suave y nativo (no custom JS)
- Los encabezados de evaluación también son sticky en scroll vertical

### REQ-4: Swipe gestures en asistencia mobile
**Prioridad**: Baja
**Descripción**: En el modo card de asistencia mobile, soportar gestos de swipe para registrar asistencia rápidamente.
**Criterios de aceptación**:
- Swipe derecha = Presente (verde)
- Swipe izquierda = Falta (rojo)
- Feedback visual durante el swipe (inclinación + color de fondo)
- Tap en botones sigue funcionando como alternativa
- Animación de transición al siguiente alumno

---

## Fase 2: Funcionalidades de Alto Impacto

### REQ-5: Banner contextual "¿Qué necesitas ahora?"
**Prioridad**: Alta
**Descripción**: Un banner inteligente en el HomeScreen que sugiere la acción más probable según la hora del día y el contexto del profesor.
**Criterios de aceptación**:
- 7:00-9:00am → Botón prominente "Pasar lista" + "Ver avisos"
- 9:00am-1:00pm → "Registrar calificación" + "Conducta"
- 1:00-5:00pm → "Ver pendientes" + "Planear mañana"
- Si hay evaluaciones sin calificar, mostrar "X evaluaciones pendientes"
- Si no ha pasado lista hoy, mostrar "Pase de lista pendiente"
- El banner es dismissable pero vuelve al día siguiente
- Máximo 2-3 acciones sugeridas (no abrumar)

### REQ-6: Registro masivo de calificaciones (modo spreadsheet)
**Prioridad**: Alta
**Descripción**: Una vista tipo hoja de cálculo simplificada para capturar calificaciones de todos los alumnos de una evaluación de forma rápida y continua.
**Criterios de aceptación**:
- Vista de lista: nombre del alumno a la izquierda, campo numérico a la derecha
- Al presionar Enter o Tab, se mueve automáticamente al siguiente alumno
- Teclado numérico se abre automáticamente en mobile
- Validación inmediata (0-10, máximo 1 decimal)
- Indicador de progreso: "15/30 capturados"
- Botón "Guardar todo" al final con resumen
- Si ya hay calificaciones previas, se muestran pre-llenadas
- Undo del último guardado (por si se equivocó)
- Feedback sonoro/háptico opcional al capturar cada calificación

### REQ-7: Alertas proactivas de alumnos en riesgo
**Prioridad**: Alta
**Descripción**: El sistema cruza datos de calificaciones y asistencia para detectar alumnos que necesitan atención y alerta al profesor automáticamente.
**Criterios de aceptación**:
- Alerta si un alumno tiene >3 faltas en el mes Y promedio <6
- Alerta si un alumno tiene tendencia descendente en 2+ materias
- Alerta si un alumno tiene 100% inasistencia en la última semana
- Las alertas aparecen como badge en el Home y como sección en Análisis
- Cada alerta incluye: nombre del alumno, razón, acción sugerida
- El profesor puede marcar una alerta como "revisada" (dismiss)
- Las alertas se recalculan diariamente al abrir la app
- Máximo 5 alertas visibles (las más urgentes primero)

### REQ-8: Boleta rápida por alumno
**Prioridad**: Alta
**Descripción**: Vista consolidada tipo boleta que muestra todos los promedios de un alumno en el trimestre actual, útil para juntas con padres.
**Criterios de aceptación**:
- Accesible desde el perfil del alumno o desde Análisis
- Muestra: foto/iniciales, nombre, grupo, grado
- Lista de todos los temas con promedio del trimestre actual
- Código de color por nivel (verde/amarillo/rojo)
- Porcentaje de asistencia del trimestre
- Indicador de conducta (si aplica)
- Botón "Compartir" (WhatsApp o PDF)
- Funciona offline
- Carga en <1 segundo

### REQ-9: Vista "Mi día" consolidada
**Prioridad**: Media
**Descripción**: Una pantalla timeline que muestra todo lo relevante del día actual del profesor en un solo lugar.
**Criterios de aceptación**:
- Timeline vertical con hora a la izquierda
- Muestra: pase de lista (pendiente/completado), evaluaciones programadas, eventos del calendario
- Indicadores de estado: ✓ completado, ⏳ pendiente, ⚠ atrasado
- Sección "Pendientes" al final: evaluaciones sin calificar, reportes por enviar
- Accesible desde el Home como tab o card prominente
- Actualización en tiempo real del estado de completado

---

## Fase 3: Comunicación con Padres

### REQ-10: Compartir reporte por WhatsApp formateado
**Prioridad**: Media
**Descripción**: Al compartir un reporte o boleta, generar un mensaje de texto plano formateado con emojis listo para pegar en WhatsApp, sin requerir descarga de PDF.
**Criterios de aceptación**:
- Formato tipo: "📊 Reporte de [Alumno] — [Fecha]\n\n📚 Matemáticas: 8.5 ✅\n📖 Español: 7.2 ⚠️\n..."
- Incluir promedio general y % asistencia
- Mensaje corto (max 500 caracteres) para no abrumar
- Botón "Copiar al portapapeles" con feedback visual
- Opción de abrir WhatsApp directamente (deep link)
- Si el profesor quiere más detalle, ofrecer también el PDF

### REQ-11: Plantillas de retroalimentación predefinidas
**Prioridad**: Media
**Descripción**: Ofrecer plantillas editables de mensajes de retroalimentación para padres, con variables que se rellenan automáticamente con los datos del alumno.
**Criterios de aceptación**:
- Al menos 5 plantillas predefinidas:
  - "Va muy bien, sigan así"
  - "Necesita practicar más [tema]"
  - "Su conducta ha mejorado"
  - "Requiere apoyo urgente en [tema]"
  - "Felicitaciones por su esfuerzo"
- Variables auto-rellenadas: {nombre}, {tema}, {promedio}, {asistencia}
- El profesor puede editar antes de enviar
- Puede guardar plantillas personalizadas
- Tono amigable y profesional (no robótico)

---

## Fase 4: Gestión de Ciclo Escolar

### REQ-12: Wizard de inicio de ciclo escolar
**Prioridad**: Media
**Descripción**: Un flujo guiado para configurar el nuevo ciclo escolar, con opción de clonar estructura del ciclo anterior.
**Criterios de aceptación**:
- Pasos: 1) Definir periodos/trimestres, 2) Crear o clonar grupos, 3) Importar/agregar alumnos, 4) Crear o clonar temas
- Opción de "Copiar del ciclo anterior" para grupos y temas
- Preview antes de confirmar la clonación
- Los datos del ciclo anterior se mantienen en historial (no se borran)
- Funciona con 0 datos previos (primer uso) o con datos existentes

### REQ-13: Notas rápidas por alumno
**Prioridad**: Baja
**Descripción**: Campo de texto libre para anotar observaciones del día sobre un alumno, accesible desde la lista de asistencia o el perfil.
**Criterios de aceptación**:
- Máximo 200 caracteres por nota
- Se asocia a: alumno + fecha + (opcional) tema
- Visible en el historial del alumno como timeline
- Accesible desde: asistencia (ícono de nota junto al nombre), perfil del alumno
- Puede filtrarse por fecha o tema
- Exportable como parte del reporte a padres

---

## Fase 5: Extras de Valor

### REQ-14: Indicador permanente de sync offline
**Prioridad**: Baja
**Descripción**: Un indicador visual siempre visible que muestra el estado de sincronización de datos, dando confianza al profesor de que nada se perderá.
**Criterios de aceptación**:
- "✓ Todo guardado" cuando no hay pendientes
- "⏳ 3 cambios pendientes" cuando hay datos sin sincronizar
- "⚠ Sin conexión — datos seguros localmente" cuando está offline
- Ubicado en la TopBar o footer, siempre visible
- No intrusivo (pequeño, discreto, solo color cambia)
- Al tocar, muestra detalle de qué está pendiente

### REQ-15: Exportar datos en formato SEP
**Prioridad**: Baja
**Descripción**: Permitir exportar las calificaciones del grupo en el formato que solicita la SEP para las boletas oficiales y el SISAT.
**Criterios de aceptación**:
- Formato de boleta oficial: asignaturas con promedio por trimestre
- Formato SISAT: indicadores de lectura, escritura, cálculo mental
- Exportación como Excel (.xlsx) o CSV
- Mapeo de temas del profesor → asignaturas oficiales de la SEP
- Configuración de este mapeo en "Ajustes > Formatos SEP"

### REQ-16: Gamificación para el profesor
**Prioridad**: Baja
**Descripción**: Sistema de logros y rachas que motiva al profesor a usar la app consistentemente.
**Criterios de aceptación**:
- Racha de días: "5 días seguidos pasando lista"
- Logros: "Todas las evaluaciones calificadas esta semana", "Primer reporte enviado"
- Indicador discreto en el Home (no obligatorio, no invasivo)
- Los logros se acumulan pero NO generan notificaciones push
- Pueden ocultarse desde configuración
