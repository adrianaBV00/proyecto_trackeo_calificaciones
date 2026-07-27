# Implementation Plan: Mejoras para Maestros de Primaria

## Overview

Implementación de 10 mejoras modulares para la PWA de Trackeo de Calificaciones. Cada módulo sigue el patrón Screen → Service → Components con Dexie.js como capa de persistencia. Se inicia con la migración de base de datos y constantes compartidas, seguido de cada módulo funcional con sus tests correspondientes.

## Tasks

- [x] 1. Migración de base de datos y configuración compartida
  - [x] 1.1 Actualizar esquema Dexie.js a versión 3 con todas las tablas nuevas
    - Modificar `src/data/db.js` agregando `db.version(3).stores({...})` con las tablas: conductaRegistros, tiposSticker, planeacionCeldas, planeacionVinculos, aprendizajesEsperados, rubricas, rubricaCriterios, rubricaAplicaciones, listasCotejo, listasCotejoItems, registrosCotejo, registrosCotejoDetalle, avisos, bapRegistros, bapObservaciones, sesionesClaseVivo
    - Agregar upgrade para campo opcional `bapEtiquetas` en estudiantes
    - _Requirements: 1.8, 2.9, 5.8, 6.10, 7.10, 8.9, 9.9, 10.10_

  - [x] 1.2 Agregar constantes y enums nuevos en `src/data/constants.js`
    - Crear LIMITS_NUEVOS, CATEGORIA_STICKER, TIPO_BARRERA_BAP, NIVEL_DESEMPENO, TIPO_AVISO, DIAS_SEMANA
    - Exportar valores numéricos de nivel: { IV: 10, III: 8, II: 6, I: 5 }
    - _Requirements: 4.4, 7.1, 8.1_

  - [x] 1.3 Crear datos estáticos del catálogo SEP en `src/data/catalogoSEP.json`
    - Estructura: array de aprendizajes esperados con id, grado, asignatura, bloque, descripcion
    - Incluir al menos un aprendizaje por combinación grado (1°-6°) × asignatura principal
    - _Requirements: 2.3_

  - [x] 1.4 Crear catálogo de rúbricas predefinidas en `src/data/rubricasCatalogo.json`
    - Al menos una rúbrica por combinación grado × asignatura
    - Cada rúbrica con 2-6 criterios y descriptores por nivel de desempeño
    - _Requirements: 4.1, 4.2_

  - [x] 1.5 Crear plantillas predefinidas de listas de cotejo en `src/data/plantillasCotejo.json`
    - Plantillas: tarea entregada, materiales completos, uniforme, firma de padres, libros del día
    - Cada plantilla con nombre e ítems predefinidos
    - _Requirements: 5.3_

  - [x] 1.6 Registrar nuevas rutas en `src/navigation/AppRouter.jsx`
    - Agregar rutas lazy-loaded: /conducta, /planeacion, /reportes-padres, /rubricas, /listas-cotejo, /pase-lista-express, /avisos, /bap/:estudianteId, /importacion, /clase-vivo
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.4, 8.4, 9.1, 10.1_

- [x] 2. Registro rápido de conducta y participación
  - [x] 2.1 Crear `src/services/conductaService.js`
    - Implementar: registrarSticker, deshacerSticker, obtenerContadoresDia, obtenerHistorial
    - Registro en <300ms sin formularios, almacenamiento en IndexedDB con timestamp
    - Lógica de deshacer dentro de 5s (eliminar registro por ID)
    - _Requirements: 1.2, 1.3, 1.5, 1.6, 1.8, 1.9_

  - [x]* 2.2 Write property tests for conductaService (Properties 1-4)
    - **Property 1: Sticker registration stores correct associations**
    - **Property 2: Daily sticker counter accuracy**
    - **Property 3: Sticker history filters by 30-day window**
    - **Property 4: Sticker undo removes record (round-trip)**
    - **Validates: Requirements 1.2, 1.3, 1.4, 1.5, 1.6**

  - [x] 2.3 Crear componentes de conducta
    - StickerButton.jsx + StickerButton.module.css (botón con animación, área 44×44px)
    - StudentStickerRow.jsx + StudentStickerRow.module.css (fila con contadores)
    - StickerHistory.jsx + StickerHistory.module.css (historial 30 días)
    - UndoToast.jsx + UndoToast.module.css (toast flotante 5s)
    - index.js con re-exports
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 1.7_

  - [x] 2.4 Crear hook `src/hooks/useUndoAction.js`
    - Implementar lógica de undo con timeout configurable (default 5000ms)
    - Retornar: showUndo, triggerUndo, cancelUndo
    - _Requirements: 1.6_

  - [x] 2.5 Crear `src/screens/ConductaScreen.jsx` y su CSS Module
    - Vista completa de estudiantes del grupo con stickers visibles
    - Integrar StickerButton, StudentStickerRow, UndoToast
    - Permitir agregar/renombrar/eliminar tipos de sticker (max 8)
    - Mostrar historial al seleccionar estudiante
    - _Requirements: 1.1, 1.4, 1.5, 1.7, 1.9_

- [x] 3. Checkpoint - Verificar módulo conducta
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Planeación semanal integrada con currículo SEP
  - [x] 4.1 Crear `src/services/planeacionService.js`
    - Implementar: obtenerPlaneacionSemanal, vincularAprendizajes (1-10 por celda), marcarTrabajado, duplicarSemana, calcularCoberturaCurricular
    - Carga de semana en <2s, duplicación sin estado "trabajado"
    - _Requirements: 2.1, 2.2, 2.4, 2.6, 2.7, 2.8, 2.9_

  - [x]* 4.2 Write property tests for planeacionService (Properties 5-8)
    - **Property 5: Aprendizaje linking validation (1–10 per cell)**
    - **Property 6: Catalogue filtering by grado and asignatura**
    - **Property 7: Planning duplication strips worked state**
    - **Property 8: Curriculum coverage percentage calculation**
    - **Validates: Requirements 2.2, 2.3, 2.7, 2.8**

  - [x] 4.3 Crear componentes de planeación
    - WeekGrid.jsx + WeekGrid.module.css (cuadrícula 5 días × asignaturas)
    - AprendizajeSelector.jsx + AprendizajeSelector.module.css (filtrado por grado/asignatura)
    - CoberturaResumen.jsx + CoberturaResumen.module.css (porcentaje de cobertura)
    - index.js con re-exports
    - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.8_

  - [x] 4.4 Crear `src/screens/PlaneacionSemanalScreen.jsx` y su CSS Module
    - Vista semanal con navegación entre semanas
    - Integrar WeekGrid, AprendizajeSelector, CoberturaResumen
    - Mostrar evaluaciones del calendario e indicadores de asistencia por día
    - Botón duplicar semana, validación de grupo activo
    - _Requirements: 2.1, 2.4, 2.5, 2.6, 2.7, 2.10_

- [x] 5. Reportes para padres de familia
  - [x] 5.1 Crear `src/services/reportePadreService.js`
    - Implementar: generarDatosReporte, generarPDF (jsPDF + autotable), generarTextoWhatsApp (max 2000 chars), generarReportesLote
    - PDF tamaño carta, fuente 11pt, con nombre escuela/maestro/fecha
    - Individual <10s, lote <60s
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_

  - [x]* 5.2 Write property tests for reportePadreService (Properties 9-11)
    - **Property 9: Parent report contains all required sections**
    - **Property 10: WhatsApp text respects 2000 character limit**
    - **Property 11: Batch report generates one report per student**
    - **Validates: Requirements 3.1, 3.2, 3.5, 3.6**

  - [x] 5.3 Crear componentes de reportes
    - ReportePreview.jsx + ReportePreview.module.css (vista previa con secciones)
    - ReporteBatchList.jsx + ReporteBatchList.module.css (selección de estudiantes para lote)
    - index.js con re-exports
    - _Requirements: 3.2, 3.6, 3.7_

  - [x] 5.4 Crear `src/screens/ReportePadreScreen.jsx` y su CSS Module
    - Selección de estudiante y periodo, observaciones personalizadas (500 chars)
    - Botones de exportar PDF y compartir WhatsApp (Web Share API)
    - Generación en lote (PDF individual o consolidado)
    - Manejo de estudiantes sin datos
    - _Requirements: 3.1, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_

- [x] 6. Checkpoint - Verificar reportes y planeación
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Rúbricas predefinidas por grado y asignatura
  - [x] 7.1 Crear `src/services/rubricaService.js`
    - Implementar: obtenerRubricasCatalogo, calcularCalificacionRubrica, crearRubricaPersonalizada, duplicarRubrica, aplicarRubrica, detectarConflicto
    - Cálculo: promedio de valores [5,6,8,10] redondeado a 1 decimal
    - Validación: nombre ≤100, 2-6 criterios, nombre criterio ≤80, descriptor ≤200
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9_

  - [x]* 7.2 Write property tests for rubricaService (Properties 12-15)
    - **Property 12: Rubric grade calculation**
    - **Property 13: Rubric creation validation**
    - **Property 14: Existing grade conflict detection**
    - **Property 15: Pending criteria count disables calculation**
    - **Validates: Requirements 4.4, 4.5, 4.7, 4.8**

  - [x] 7.3 Crear componentes de rúbricas
    - RubricaViewer.jsx + RubricaViewer.module.css (vista de criterios y niveles)
    - RubricaApplicator.jsx + RubricaApplicator.module.css (aplicar a estudiantes, botones 44×44)
    - RubricaForm.jsx + RubricaForm.module.css (crear/editar personalizada)
    - index.js con re-exports
    - _Requirements: 4.2, 4.3, 4.5, 4.8_

  - [x] 7.4 Crear `src/screens/RubricaScreen.jsx` y su CSS Module
    - Catálogo filtrable por grado/asignatura, aplicar a evaluación
    - Crear rúbricas personalizadas, duplicar del catálogo
    - Confirmación al sobreescribir calificación existente
    - Indicador de criterios pendientes
    - _Requirements: 4.1, 4.3, 4.5, 4.6, 4.7, 4.8_

- [x] 8. Listas de cotejo rápidas
  - [x] 8.1 Crear `src/services/listaCotejoService.js`
    - Implementar: crearListaCotejo, guardarRegistroCotejo, obtenerHistorialCotejo, calcularPorcentajeCumplimiento, editarListaCotejo, eliminarListaCotejo
    - Validación: nombre ≤100 no vacío, 1-20 ítems ≤80 chars cada uno
    - Porcentaje: (totalMarcados / (estudiantes × items)) × 100
    - _Requirements: 5.1, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10_

  - [x]* 8.2 Write property tests for listaCotejoService (Properties 16-18)
    - **Property 16: Checklist creation validation**
    - **Property 17: Checklist record round-trip**
    - **Property 18: Checklist compliance percentage calculation**
    - **Validates: Requirements 5.1, 5.4, 5.5, 5.7, 5.10**

  - [x] 8.3 Crear componentes de listas de cotejo
    - ChecklistGrid.jsx + ChecklistGrid.module.css (estudiantes × ítems, checkboxes 44×44)
    - ChecklistForm.jsx + ChecklistForm.module.css (crear/editar lista)
    - ChecklistHistory.jsx + ChecklistHistory.module.css (historial con porcentajes)
    - index.js con re-exports
    - _Requirements: 5.2, 5.5, 5.9_

  - [x] 8.4 Crear `src/screens/ListaCotejoScreen.jsx` y su CSS Module
    - Crear listas desde plantillas o personalizadas
    - Grid interactivo de aplicación con guardado
    - Historial con tabla de últimas 30 fechas y porcentajes
    - Editar/eliminar con confirmación si tiene historial
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.9, 5.10_

- [x] 9. Pase de lista express
  - [x] 9.1 Crear componentes de pase de lista express
    - AttendanceGrid.jsx + AttendanceGrid.module.css (cuadrícula sin scroll, hasta 60 alumnos, celdas adaptables >40)
    - StatusCounter.jsx + StatusCounter.module.css (totales presentes/ausentes/retardos)
    - index.js con re-exports
    - Botones 48×48 con colores: Éxito, Peligro, Alerta
    - _Requirements: 6.1, 6.2, 6.3, 6.6, 6.7_

  - [x]* 9.2 Write property tests for attendance express (Properties 19-20)
    - **Property 19: Express attendance counter invariant**
    - **Property 20: Express attendance persistence round-trip**
    - **Validates: Requirements 6.4, 6.5, 6.6**

  - [x] 9.3 Crear `src/screens/PaseListaExpressScreen.jsx` y su CSS Module
    - Cuadrícula de todos los estudiantes en una pantalla (sin scroll)
    - Marcar todos como "Presente" al abrir, solo tocar ausentes/retardos
    - Botón "Guardar asistencia" siempre visible
    - Cargar registro existente si ya hay pase de lista para la fecha
    - Manejo de error al guardar con reintento
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.7, 6.8, 6.9, 6.10_

- [x] 10. Checkpoint - Verificar listas de cotejo y pase de lista
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Avisos y recordatorios
  - [x] 11.1 Crear `src/services/avisosService.js`
    - Implementar: generarAvisosAutomaticos (sin duplicados), crearAvisoPersonalizado (solo fecha futura), contarAvisosNoLeidos, marcarComoLeido, eliminarAviso
    - Anticipaciones: evaluación [3,1], reunión [3,1], CTE [7,1], cierre [3,1]
    - Badge: N o "99+" cuando N > 99
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.9, 7.10_

  - [x]* 11.2 Write property tests for avisosService (Properties 21-25)
    - **Property 21: Automatic aviso generation no-duplicate invariant**
    - **Property 22: Badge display logic**
    - **Property 23: Aviso list sorted by date descending**
    - **Property 24: Aviso creation validation**
    - **Property 25: Marking aviso as read preserves linked event**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.9**

  - [x] 11.3 Crear componentes de avisos
    - AvisosList.jsx + AvisosList.module.css (lista ordenada con estado leído/no leído)
    - AvisoForm.jsx + AvisoForm.module.css (crear aviso personalizado, validación fecha futura)
    - AvisoBadge.jsx + AvisoBadge.module.css (badge numérico en navegación)
    - index.js con re-exports
    - _Requirements: 7.3, 7.4, 7.5_

  - [x] 11.4 Crear hook `src/hooks/useAvisos.js`
    - Gestión reactiva de avisos: lista, conteo no leídos, marcar leído, eliminar
    - Generación automática al montar (al abrir app o cambio de día)
    - _Requirements: 7.1, 7.2, 7.7_

  - [x] 11.5 Crear `src/screens/AvisosScreen.jsx` y su CSS Module
    - Centro de notificaciones con lista, marcar leído, eliminar
    - Formulario para aviso personalizado
    - Toast de notificación cuando aviso llega (5s visible)
    - Integrar AvisoBadge en componente Navigation existente
    - _Requirements: 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_

  - [x] 11.6 Configurar notificaciones push en Service Worker
    - Solicitar permiso de Notification API al usuario
    - Enviar notificaciones del sistema cuando app no está en primer plano
    - Registrar handler en service worker para avisos programados
    - _Requirements: 7.8_

- [x] 12. Etiquetas BAP (necesidades especiales)
  - [x] 12.1 Crear `src/services/bapService.js`
    - Implementar: asignarEtiquetaBAP (max 3 activas), agregarObservacionBAP, retirarEtiquetaBAP (cierre con fecha), generarReporteBAP (PDF), obtenerBAPEstudiante
    - Validaciones: descripción 10-300 chars, observación 10-500 chars, max 200 observaciones
    - _Requirements: 8.1, 8.2, 8.4, 8.5, 8.6, 8.7, 8.9_

  - [x]* 12.2 Write property tests for bapService (Properties 26-29)
    - **Property 26: BAP tag limit per student (max 3)**
    - **Property 27: BAP text field validations**
    - **Property 28: BAP retirement preserves history**
    - **Property 29: Parent report includes BAP section for BAP students**
    - **Validates: Requirements 8.1, 8.2, 8.5, 8.7, 8.8**

  - [x] 12.3 Crear componentes BAP
    - BAPIndicator.jsx + BAPIndicator.module.css (ícono 16×16 junto a nombre)
    - BAPForm.jsx + BAPForm.module.css (asignar etiqueta con tipo y adecuación)
    - BAPSeguimiento.jsx + BAPSeguimiento.module.css (historial de observaciones)
    - index.js con re-exports
    - _Requirements: 8.3, 8.4, 8.5_

  - [x] 12.4 Crear `src/screens/BAPScreen.jsx` y su CSS Module
    - Vista de seguimiento por estudiante (ruta /bap/:estudianteId)
    - Asignar/retirar etiquetas con confirmación
    - Agregar observaciones, ver historial
    - Generar reporte BAP del grupo
    - _Requirements: 8.1, 8.2, 8.4, 8.5, 8.6, 8.7_

  - [x] 12.5 Integrar BAPIndicator en vistas existentes
    - Agregar indicador visual en: lista de grupo, pase de lista, registro de calificaciones, conducta
    - El indicador no muestra tipo de barrera hasta interacción del maestro
    - _Requirements: 8.3_

  - [x] 12.6 Integrar sección BAP en reportePadreService
    - Modificar generarDatosReporte para incluir adecuaciones y observaciones del periodo si estudiante tiene BAP activo
    - _Requirements: 8.8_

- [x] 13. Checkpoint - Verificar avisos y BAP
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Importación del listado oficial (SIIE/SIGE)
  - [x] 14.1 Crear `src/services/importacionOficialService.js`
    - Implementar: procesarArchivo, detectarFormatoCSV, procesarCSV, procesarPDFconOCR, validarRegistrosImportacion, importarEstudiantes
    - CSV: detectar delimitador (coma/punto y coma) y codificación (UTF-8/Latin-1)
    - PDF/OCR: Tesseract.js con progreso, max 45s
    - Validaciones: nombre ≤100, número 1-60, detección duplicados, max 2MB CSV / 10MB PDF / 60 registros
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11_

  - [x]* 14.2 Write property tests for importacionService (Properties 30-31)
    - **Property 30: CSV delimiter detection**
    - **Property 31: Import validation with error details**
    - **Validates: Requirements 9.2, 9.5, 9.6, 9.7**

  - [x] 14.3 Crear componentes de importación
    - FileUploader.jsx + FileUploader.module.css (carga CSV/PDF con validación de tipo y tamaño)
    - ImportPreview.jsx + ImportPreview.module.css (vista previa editable de primeros 5 registros)
    - ImportErrors.jsx + ImportErrors.module.css (resumen de errores por fila, duplicados resaltados)
    - index.js con re-exports
    - _Requirements: 9.2, 9.4, 9.6, 9.7_

  - [x] 14.4 Crear `src/screens/ImportacionScreen.jsx` y su CSS Module
    - Flujo: subir archivo → preview → corregir errores → confirmar importación
    - Progreso OCR con porcentaje para PDF
    - Tabla editable de resultados con errores resaltados
    - Detección y manejo de duplicados (omitir o actualizar)
    - Mensajes de error para formato no soportado, tamaño excedido, OCR fallido
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.10, 9.11_

- [x] 15. Modo "clase en vivo"
  - [x] 15.1 Crear `src/services/modoClaseVivoService.js`
    - Implementar: seleccionarAleatorio (Fisher-Yates sin repetición), guardarSesionClaseVivo
    - Historial de sesión limitado a últimos 10 registros
    - _Requirements: 10.4, 10.5, 10.7, 10.8, 10.10_

  - [x]* 15.2 Write property tests for modoClaseVivoService (Properties 32-34)
    - **Property 32: Selector aleatorio exclusion and reset**
    - **Property 33: Session history limited to last 10 records**
    - **Property 34: Session persistence on close**
    - **Validates: Requirements 10.4, 10.5, 10.7, 10.8, 10.11**

  - [x] 15.3 Crear hook `src/hooks/useTemporizador.js`
    - Cronómetro regresivo con useRef + requestAnimationFrame
    - Retornar: segundosRestantes, isRunning, iniciar, pausar, reiniciar, onFinalizar
    - Rango 1-60 minutos
    - _Requirements: 10.2, 10.3_

  - [x] 15.4 Crear hook `src/hooks/useSelectorAleatorio.js`
    - Selección sin repetición, reinicio de ronda
    - Retornar: seleccionado, excluidos, seleccionar, reiniciarRonda, rondaCompleta
    - _Requirements: 10.4, 10.5, 10.11_

  - [x] 15.5 Crear componentes de clase en vivo
    - Temporizador.jsx + Temporizador.module.css (cronómetro con botones 48×48, alerta sonora y animación al llegar a 0)
    - SelectorAleatorio.jsx + SelectorAleatorio.module.css (animación 2s, nombre en font 24px+, botón reiniciar ronda)
    - PanelPuntos.jsx + PanelPuntos.module.css (stickers positivo/negativo 48×48, historial últimos 10)
    - index.js con re-exports
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.11_

  - [x] 15.6 Crear `src/screens/ModoClaseVivoScreen.jsx` y su CSS Module
    - Pantalla integrada con tres zonas: Temporizador, Selector, Panel de puntos
    - Layout responsive: 3 columnas (≥768px) o vertical (móvil)
    - Al cerrar, guardar todos los registros de la sesión en IndexedDB
    - _Requirements: 10.1, 10.6, 10.8, 10.9, 10.10_

- [x] 16. Integración final y navegación
  - [x] 16.1 Actualizar componente Navigation con acceso a nuevas pantallas
    - Agregar enlaces a las 10 nuevas funcionalidades en la navegación principal
    - Integrar AvisoBadge visible en todo momento
    - _Requirements: 7.3_

  - [x] 16.2 Agregar acceso rápido a nuevas funcionalidades desde HomeScreen
    - Cards de acceso directo a: Conducta, Planeación, Pase de Lista Express, Clase en Vivo
    - Sección de herramientas: Reportes, Rúbricas, Listas de Cotejo, Importación, BAP
    - _Requirements: 1.1, 6.1, 10.1_

  - [x]* 16.3 Write integration tests for cross-module interactions
    - Test: BAP section appears in parent report for BAP students
    - Test: Stickers from clase en vivo persist in conducta history
    - Test: Attendance from express mode reflects in planeación semanal summary
    - _Requirements: 8.8, 10.8, 2.5_

- [x] 17. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation after major modules
- Property tests validate universal correctness properties defined in the design document (34 total)
- Unit tests validate specific examples and edge cases
- All services follow the try/catch pattern with Spanish error messages
- All components use CSS Modules, PropTypes, and Phosphor Icons
- All data persists offline via Dexie.js/IndexedDB
- The project uses JavaScript (JSX) — no TypeScript

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["1.6", "2.1", "4.1", "8.1", "11.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "4.2", "4.3", "5.1", "7.1", "8.2", "9.1", "11.2", "11.3", "11.4"] },
    { "id": 3, "tasks": ["2.5", "4.4", "5.2", "5.3", "7.2", "7.3", "8.3", "8.4", "9.2", "9.3", "11.5", "11.6", "12.1"] },
    { "id": 4, "tasks": ["5.4", "7.4", "12.2", "12.3", "14.1", "15.1"] },
    { "id": 5, "tasks": ["12.4", "12.5", "14.2", "14.3", "15.2", "15.3", "15.4"] },
    { "id": 6, "tasks": ["12.6", "14.4", "15.5"] },
    { "id": 7, "tasks": ["15.6", "16.1", "16.2"] },
    { "id": 8, "tasks": ["16.3"] }
  ]
}
```
