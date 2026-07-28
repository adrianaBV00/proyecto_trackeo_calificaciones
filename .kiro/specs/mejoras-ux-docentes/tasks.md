# Implementation Plan

## Overview

Mejoras UX/UI y funcionalidades de producto para docentes de primaria. Incluye responsive, usabilidad, funcionalidades de alto impacto, comunicación con padres, gestión de ciclo escolar y extras de valor.

## Tasks

- [x] 1. Tipografía fluida con clamp()
  - [x] 1.1 Modificar `src/styles/variables.css`: cambiar `--font-size-titulo` y `--font-size-cuerpo` a usar `clamp()`
  - [x] 1.2 Verificar que no hay overrides con valores fijos en componentes individuales
  - [x] 1.3 Test visual en 390px, 768px y 1280px

- [x] 2. Sidebar con secciones agrupadas y colapsables
  - [x] 2.1 Definir constante `NAV_SECTIONS` con agrupación lógica en `src/navigation/Navigation.jsx`
  - [x] 2.2 Crear componente `NavSection` con chevron colapsable
  - [x] 2.3 Persistir estado colapsado en localStorage
  - [x] 2.4 Adaptar estilos en Navigation.module.css (padding sección, animación collapse)
  - [x] 2.5 Adaptar menú mobile para mostrar las mismas secciones
  - [x] 2.6 Verificar touch targets ≥44px en el nuevo layout

- [x] 3. Tabla de calificaciones con sticky column
  - [x] 3.1 Crear componente `GradeSpreadsheet.jsx` en `src/components/grades/`
  - [x] 3.2 Implementar CSS sticky para columna de nombres
  - [x] 3.3 Implementar scroll horizontal nativo con `-webkit-overflow-scrolling: touch`
  - [x] 3.4 Sombra lateral en columna sticky para indicar scroll
  - [x] 3.5 Integrar en GradeRegistrationScreen como vista alternativa
  - [x] 3.6 Test en tablet (768px-1280px)

- [x] 4. Swipe gestures en asistencia mobile
  - [x] 4.1 Crear componente `AttendanceSwipeCard.jsx` en `src/components/attendance/`
  - [x] 4.2 Implementar touch event handlers (touchstart, touchmove, touchend)
  - [x] 4.3 Feedback visual: transform rotate + background gradient durante swipe
  - [x] 4.4 Threshold de 80px para confirmar acción
  - [x] 4.5 Spring back animation si no alcanza threshold
  - [x] 4.6 Integrar en AttendanceScreen modo mobile (reemplazar card estática)
  - [x] 4.7 Haptic feedback con navigator.vibrate() si disponible

- [x] 5. Banner contextual "¿Qué necesitas ahora?"
  - [x] 5.1 Crear hook `src/hooks/useContextualSuggestions.js`
  - [x] 5.2 Lógica: determinar hora del día + estado de pase de lista + pendientes
  - [x] 5.3 Crear componente `src/components/home/ContextualBanner.jsx` + CSS module
  - [x] 5.4 Integrar en HomeScreen como primer elemento después del header
  - [x] 5.5 Implementar dismiss (localStorage con fecha)
  - [x] 5.6 Máximo 3 sugerencias con íconos y navegación directa

- [x] 6. Registro masivo de calificaciones (modo spreadsheet)
  - [x] 6.1 Crear componente `src/components/grades/BulkGradeInput.jsx` + CSS module
  - [x] 6.2 Crear componente `GradeInputCell.jsx` (input numérico individual con auto-advance)
  - [x] 6.3 Implementar navegación por teclado: Enter/Tab → siguiente alumno
  - [x] 6.4 Validación inline (0-10, max 1 decimal, feedback visual)
  - [x] 6.5 Indicador de progreso "15/30 capturados"
  - [x] 6.6 Botón "Guardar todo" que llama a `saveBatchGrades()`
  - [x] 6.7 Pre-llenar con calificaciones existentes si las hay
  - [x] 6.8 Toast de confirmación con undo (5 segundos para deshacer)
  - [x] 6.9 Integrar como nuevo tab "Masivo" en GradeRegistrationScreen
  - [x] 6.10 Teclado numérico en mobile (inputMode="decimal")

- [x] 7. Alertas proactivas de alumnos en riesgo
  - [x] 7.1 Crear hook `src/hooks/useStudentAlerts.js`
  - [x] 7.2 Implementar lógica de detección: >3 faltas/mes + promedio <6, tendencia descendente en 2+ temas, 100% inasistencia última semana
  - [x] 7.3 Crear componente `src/components/home/RiskAlertsBanner.jsx` + CSS module
  - [x] 7.4 Badge en el tab de Análisis si hay alertas activas
  - [x] 7.5 Acción "Marcar como revisada" por alerta
  - [x] 7.6 Almacenar alertas revisadas en Dexie para no re-mostrar
  - [x] 7.7 Limitar a máximo 5 alertas visibles (ordenadas por urgencia)
  - [x] 7.8 Integrar en HomeScreen debajo del banner contextual

- [x] 8. Boleta rápida por alumno
  - [x] 8.1 Crear componente `src/components/students/BoletaRapida.jsx` + CSS module
  - [x] 8.2 Crear hook `src/hooks/useBoletaData.js` para cargar todos los promedios del trimestre
  - [x] 8.3 Layout: avatar, nombre, grado, lista de temas con promedio + color semáforo
  - [x] 8.4 Porcentaje de asistencia del trimestre
  - [x] 8.5 Botones: "Compartir WhatsApp", "Descargar PDF"
  - [x] 8.6 Accesible desde perfil del alumno y tab Análisis
  - [x] 8.7 Funciona offline (usa datos locales de Dexie)

- [x] 9. Vista "Mi día" consolidada
  - [x] 9.1 Crear hook `src/hooks/useMiDia.js` que combina eventos, asistencia, pendientes
  - [x] 9.2 Crear componente `src/components/home/MiDiaTimeline.jsx` + CSS module
  - [x] 9.3 Timeline vertical con hora + evento + estado (completado/pendiente/atrasado)
  - [x] 9.4 Sección "Pendientes" al final del timeline
  - [x] 9.5 Actualización reactiva cuando se completan acciones
  - [x] 9.6 Integrar en HomeScreen como card en panel lateral (desktop) o tab/sección (mobile)

- [x] 10. Compartir reporte por WhatsApp formateado
  - [x] 10.1 Agregar función `generarMensajeWhatsApp(datosAlumno)` en `src/services/reportePadreService.js`
  - [x] 10.2 Formato con emojis: 📊 título, 📚/📖/🔬 por materia, ✅/⚠️/🔴 por nivel
  - [x] 10.3 Limitar a 500 caracteres (resumir si hay muchos temas)
  - [x] 10.4 Botón "Copiar" con feedback visual (ícono check temporal)
  - [x] 10.5 Botón "Abrir WhatsApp" con deep link `https://wa.me/?text=...`
  - [x] 10.6 Integrar en BoletaRapida y ReportePadreScreen

- [x] 11. Plantillas de retroalimentación predefinidas
  - [x] 11.1 Crear `src/data/plantillasRetroalimentacion.json` con 5 plantillas base
  - [x] 11.2 Crear componente `src/components/feedback/PlantillaSelector.jsx` + CSS module
  - [x] 11.3 Implementar reemplazo de variables: {nombre}, {tema}, {promedio}, {asistencia}
  - [x] 11.4 UI: grid de plantillas seleccionables, preview del texto resultante
  - [x] 11.5 Integrar en FeedbackScreen como opción "Usar plantilla"
  - [x] 11.6 Tabla Dexie `plantillasPersonalizadas` para guardar plantillas del profesor
  - [x] 11.7 Botón "Guardar como plantilla" en el editor de retroalimentación

- [x] 12. Wizard de inicio de ciclo escolar
  - [x] 12.1 Crear `src/screens/WizardCicloScreen.jsx` + CSS module
  - [x] 12.2 Step 1: `PeriodoStep.jsx` — formulario de fechas de trimestres
  - [x] 12.3 Step 2: `GruposStep.jsx` — crear nuevos o clonar del ciclo anterior
  - [x] 12.4 Step 3: `AlumnosStep.jsx` — importar CSV/clonar alumnos existentes
  - [x] 12.5 Step 4: `TemasStep.jsx` — crear o clonar temas por grupo
  - [x] 12.6 Step 5: `ConfirmStep.jsx` — resumen con botón "Crear ciclo"
  - [x] 12.7 Crear servicio `src/services/cicloEscolarService.js` con funciones de clonación
  - [x] 12.8 Agregar ruta `/nuevo-ciclo` en AppRouter
  - [x] 12.9 Acceso desde SettingsScreen con botón "Iniciar nuevo ciclo"

- [x] 13. Notas rápidas por alumno
  - [x] 13.1 Agregar tabla `notasAlumno` en `src/data/db.js`
  - [x] 13.2 Crear servicio `src/services/notasService.js` (CRUD)
  - [x] 13.3 Crear componente `src/components/students/NotaRapida.jsx` + CSS module
  - [x] 13.4 Integrar ícono de nota en la fila de asistencia
  - [x] 13.5 Modal/popover al tocar: textarea 200 chars + guardar
  - [x] 13.6 Vista en perfil del alumno como timeline de notas
  - [x] 13.7 Incluir notas en exportación de reporte a padres (opcional)

- [x] 14. Indicador permanente de sync offline
  - [x] 14.1 Modificar `src/components/common/OfflineIndicator.jsx`
  - [x] 14.2 Mostrar siempre: "✓ Guardado" / "⏳ Pendientes" / "⚠ Sin conexión"
  - [x] 14.3 Query `getPendingSyncCount()` para mostrar conteo
  - [x] 14.4 Transición suave entre estados
  - [x] 14.5 Tappable: al tocar, muestra detalles de lo pendiente

- [x] 15. Exportar datos en formato SEP
  - [x] 15.1 Crear `src/services/exportSEPService.js`
  - [x] 15.2 Crear `src/data/mapeoSEP.json` con estructura de asignaturas oficiales
  - [x] 15.3 UI en SettingsScreen: sección "Formatos SEP" con mapeo tema→asignatura
  - [x] 15.4 Función `generarBoletaSEP(grupoId, trimestre)` → datos tabulares
  - [x] 15.5 Exportar como CSV descargable
  - [x] 15.6 Formato SISAT opcional (indicadores predefinidos)

- [x] 16. Gamificación (logros y rachas)
  - [x] 16.1 Crear hook `src/hooks/useLogros.js`
  - [x] 16.2 Tabla Dexie: `logros: '++id, tipo, fecha, completado'`
  - [x] 16.3 Definir logros en `src/data/definicionLogros.json`
  - [x] 16.4 Lógica de detección: racha de pase de lista, evaluaciones completas, etc.
  - [x] 16.5 Crear widget `src/components/home/LogrosWidget.jsx` + CSS module
  - [x] 16.6 Toggle en configuración para mostrar/ocultar
  - [x] 16.7 Sin notificaciones push (solo visual)

## Task Dependency Graph

```
1 -> 3
1 -> 6
3 -> 6
7 -> 5
8 -> 10
2 []
4 []
9 []
11 []
12 []
13 []
14 []
15 []
16 []
```

## Notes

- Tasks 2, 4, 9, 11, 12, 13, 14, 15, 16 son independientes y pueden ejecutarse en paralelo.
- Task 5 y 7 tienen dependencia circular en el diseño (el banner usa datos de alertas), se resuelve: Task 7 (alertas) se ejecuta primero, luego Task 5 (banner contextual) puede consumir esos datos.
- Task 10 (WhatsApp) depende de Task 8 (Boleta rápida) porque se integra en ese componente.
- Task 6 (registro masivo) depende de Task 3 (sticky table) porque comparten patrones de UI en grades.
- Esfuerzo total estimado: ~61 horas.
