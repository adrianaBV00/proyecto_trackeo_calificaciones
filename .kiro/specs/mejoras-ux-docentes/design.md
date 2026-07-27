# Design: Mejoras UX/UI y Producto para Docentes de Primaria

## Arquitectura General

Las mejoras se integran en la arquitectura existente (React 19, Dexie.js, CSS Modules, Context API) sin introducir nuevas dependencias pesadas.

---

## Fase 1: Responsive y UX Base

### D-1: Tipografía fluida
**Archivos afectados**: `src/styles/variables.css`

```css
--font-size-titulo: clamp(16px, 1.5vw + 12px, 22px);
--font-size-cuerpo: clamp(14px, 0.5vw + 13px, 16px);
```

No requiere cambios en componentes — las variables se propagan automáticamente.

### D-2: Sidebar con secciones
**Archivos afectados**: `src/navigation/Navigation.jsx`, `Navigation.module.css`

Estructura de datos:
```js
const NAV_SECTIONS = [
  { id: 'diario', label: 'Día a día', items: [...] },
  { id: 'planificacion', label: 'Planificación', items: [...] },
  { id: 'reportes', label: 'Reportes', items: [...] },
  { id: 'gestion', label: 'Gestión', items: [...] },
];
```

Estado colapsado almacenado en localStorage: `nav_collapsed_sections: ['gestion']`

### D-3: Tabla sticky de calificaciones
**Archivos afectados**: `src/components/grades/GradeSpreadsheet.jsx` (nuevo), `GradeSpreadsheet.module.css`

CSS pattern:
```css
.stickyColumn { position: sticky; left: 0; z-index: 2; background: white; box-shadow: 2px 0 4px rgba(0,0,0,0.05); }
.scrollContainer { overflow-x: auto; -webkit-overflow-scrolling: touch; }
```

### D-4: Swipe gestures
**Archivos afectados**: `src/components/attendance/AttendanceCard.jsx` (nuevo)

Implementación con touch events nativos (no librería):
- `touchstart` → registrar posición inicial
- `touchmove` → calcular delta X, aplicar transform + opacity
- `touchend` → si delta > 80px, confirmar acción; si no, spring back

---

## Fase 2: Funcionalidades de Alto Impacto

### D-5: Banner contextual
**Archivos nuevos**: `src/components/home/ContextualBanner.jsx`, `ContextualBanner.module.css`
**Lógica**: `src/hooks/useContextualSuggestions.js`

```js
function useContextualSuggestions(activeGroupId) {
  const hour = new Date().getHours();
  const hasTakenAttendance = ... // query asistencias del día
  const pendingEvaluations = ... // query evaluaciones sin calificar

  if (hour < 9 && !hasTakenAttendance) return [{ action: 'attendance', label: 'Pasar lista' }];
  if (pendingEvaluations > 0) return [{ action: 'grades', label: `${pendingEvaluations} pendientes` }];
  // etc.
}
```

### D-6: Registro masivo (spreadsheet)
**Archivos nuevos**: `src/components/grades/BulkGradeInput.jsx`, `BulkGradeInput.module.css`
**Servicio**: Usa `saveBatchGrades()` existente en `gradeService.js`

Flujo:
1. Seleccionar tema → evaluación
2. Mostrar lista de alumnos con input numérico
3. Auto-focus siguiente campo al presionar Enter
4. Guardar todo al final con `saveBatchGrades()`

Nuevo componente `GradeInputCell`:
- Input type="number" con step="0.1", min="0", max="10"
- onKeyDown: Enter/Tab → focus next
- Validación inline (rojo si inválido)

### D-7: Alertas de alumnos en riesgo
**Archivos nuevos**: `src/hooks/useStudentAlerts.js`, `src/components/home/RiskAlertsBanner.jsx`
**Datos**: Usa tablas existentes (asistencias, calificaciones)

Tabla nueva en Dexie (opcional, para cache):
```js
alertasRiesgo: '++id, estudianteId, grupoId, tipo, fechaDeteccion, revisada'
```

Lógica de detección:
```js
// Ejecutar al montar HomeScreen
async function detectarAlumnasEnRiesgo(grupoId) {
  const students = await getStudentsByGroup(grupoId);
  const alerts = [];
  for (const student of students) {
    const attendance = await getAttendanceStats(student.id, currentMonth);
    const grades = await getRecentGrades(student.id);
    if (attendance.faltas > 3 && grades.promedio < 6) {
      alerts.push({ student, tipo: 'riesgo_academico', ... });
    }
  }
  return alerts;
}
```

### D-8: Boleta rápida
**Archivos nuevos**: `src/components/students/BoletaRapida.jsx`, `BoletaRapida.module.css`
**Acceso**: Desde perfil del alumno, desde Análisis tab, desde resultado de búsqueda

Layout:
```
┌──────────────────────────────┐
│ [Avatar] Juan Pérez — 3°A    │
│ Trimestre 2 | Asist: 92%     │
├──────────────────────────────┤
│ 📚 Matemáticas      8.5  🟢 │
│ 📖 Español          6.8  🟡 │
│ 🔬 Ciencias         9.0  🟢 │
│ 📜 Historia         5.5  🔴 │
├──────────────────────────────┤
│ [Compartir WhatsApp] [PDF]   │
└──────────────────────────────┘
```

### D-9: Vista "Mi día"
**Archivos nuevos**: `src/components/home/MiDiaTimeline.jsx`, `MiDiaTimeline.module.css`
**Hook**: `src/hooks/useMiDia.js`

Combina:
- Eventos del calendario del día
- Estado del pase de lista
- Evaluaciones programadas
- Pendientes por calificar

---

## Fase 3: Comunicación con Padres

### D-10: WhatsApp formateado
**Archivos afectados**: `src/services/reportePadreService.js` (agregar función)

```js
export function generarMensajeWhatsApp(datosAlumno) {
  const emojis = { destacado: '✅', en_desarrollo: '⚠️', requiere_apoyo: '🔴' };
  let msg = `📊 *Reporte de ${datosAlumno.nombre}*\n`;
  msg += `📅 ${formatDate(new Date())}\n\n`;
  for (const tema of datosAlumno.temas) {
    msg += `${tema.emoji} ${tema.nombre}: ${tema.promedio} ${emojis[tema.nivel]}\n`;
  }
  msg += `\n📋 Asistencia: ${datosAlumno.asistencia}%`;
  return msg;
}
```

Deep link WhatsApp: `https://wa.me/?text=${encodeURIComponent(msg)}`

### D-11: Plantillas de retroalimentación
**Archivos nuevos**: `src/data/plantillasRetroalimentacion.json`, `src/components/feedback/PlantillaSelector.jsx`
**Tabla Dexie**: `plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion'`

---

## Fase 4: Gestión de Ciclo

### D-12: Wizard inicio de ciclo
**Archivos nuevos**: `src/screens/WizardCicloScreen.jsx`, componentes en `src/components/wizard/`

Pasos:
1. `PeriodoStep` — definir fechas trimestres
2. `GruposStep` — crear/clonar grupos
3. `AlumnosStep` — importar CSV o clonar del anterior
4. `TemasStep` — crear/clonar temas
5. `ConfirmStep` — resumen y confirmar

### D-13: Notas rápidas
**Tabla Dexie**: `notasAlumno: '++id, estudianteId, grupoId, fecha, texto, temaId'`
**Componente**: `src/components/students/NotaRapida.jsx`

---

## Fase 5: Extras

### D-14: Indicador de sync
**Componente**: Modificar `src/components/common/OfflineIndicator.jsx` para mostrar estado de sync siempre (no solo cuando offline).

### D-15: Exportar formato SEP
**Servicio nuevo**: `src/services/exportSEPService.js`
**Configuración**: Mapeo temas→asignaturas en `src/data/mapeoSEP.json`

### D-16: Gamificación
**Hook**: `src/hooks/useLogros.js`
**Tabla Dexie**: `logros: '++id, tipo, fecha, meta'`
**Componente**: `src/components/home/LogrosWidget.jsx`

---

## Dependencias entre features

```
REQ-1 (tipografía) → independiente
REQ-2 (sidebar) → independiente
REQ-3 (sticky table) → base para REQ-6
REQ-5 (banner contextual) → usa datos de REQ-7 (alertas)
REQ-6 (registro masivo) → usa saveBatchGrades existente
REQ-7 (alertas) → independiente
REQ-8 (boleta) → base para REQ-10 (WhatsApp)
REQ-10 (WhatsApp) → depende de REQ-8
REQ-12 (wizard ciclo) → independiente
```
