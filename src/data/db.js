import Dexie from 'dexie';

export const db = new Dexie('TrackeoCalificacionesDB');

db.version(1).stores({
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp'
});

// Version 2: Agrega fechaFin para eventos con rango de fechas y tabla cicloEscolar
db.version(2).stores({
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, fechaInicio, fechaFin'
});

// Version 3: Nuevas tablas para conducta, planeación, rúbricas, listas de cotejo, avisos, BAP y sesiones clase vivo
db.version(3).stores({
  // Tablas existentes (evaluaciones ahora incluye periodoId)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, fechaInicio, fechaFin',

  // Nuevas tablas - Conducta y Participación
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',

  // Nuevas tablas - Planeación Semanal
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',

  // Nuevas tablas - Rúbricas
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',

  // Nuevas tablas - Listas de Cotejo
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',

  // Nuevas tablas - Avisos
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',

  // Nuevas tablas - BAP
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',

  // Nuevas tablas - Sesiones Clase Vivo
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]'
}).upgrade(tx => {
  return tx.table('estudiantes').toCollection().modify(estudiante => {
    if (!estudiante.bapEtiquetas) {
      estudiante.bapEtiquetas = [];
    }
  });
});

// Version 4: Índice compuesto [grupoId+periodoId] en cicloEscolar y migración de evaluaciones existentes
db.version(4).stores({
  // Tablas existentes (sin cambios)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',

  // cicloEscolar: nuevo índice compuesto [grupoId+periodoId]
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',

  // Conducta y Participación
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',

  // Planeación Semanal
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',

  // Rúbricas
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',

  // Listas de Cotejo
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',

  // Avisos
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',

  // BAP
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',

  // Sesiones Clase Vivo
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]'
}).upgrade(tx => {
  // Migrar evaluaciones existentes: asignar tipoEvaluacion='numerica' por defecto
  return tx.table('evaluaciones').toCollection().modify(evaluacion => {
    if (!evaluacion.tipoEvaluacion) {
      evaluacion.tipoEvaluacion = 'numerica';
    }
    if (evaluacion.rubricaId === undefined) {
      evaluacion.rubricaId = null;
    }
  });
});

// Version 5: Agregar tabla plantillasPersonalizadas para plantillas de retroalimentación del profesor
db.version(5).stores({
  // Tablas existentes (sin cambios)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]',

  // Nueva tabla - Plantillas personalizadas de retroalimentación
  plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion'
});

// Version 5: Tabla alertasRiesgo para cache de alertas y registro de revisadas
db.version(5).stores({
  // Tablas existentes (sin cambios)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',

  // Conducta y Participación
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',

  // Planeación Semanal
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',

  // Rúbricas
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',

  // Listas de Cotejo
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',

  // Avisos
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',

  // BAP
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',

  // Sesiones Clase Vivo
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]',

  // Alertas de alumnos en riesgo (Task 7.6)
  alertasRiesgo: '++id, estudianteId, grupoId, tipo, fechaDeteccion, revisada',

  // Plantillas personalizadas (from v4 — must persist)
  plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion'
});

// Version 6: Tabla notasAlumno para notas rápidas por alumno
db.version(6).stores({
  // Tablas existentes (sin cambios)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]',
  alertasRiesgo: '++id, estudianteId, grupoId, tipo, fechaDeteccion, revisada',
  plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion',

  // Nueva tabla - Notas rápidas por alumno (Task 13)
  notasAlumno: '++id, estudianteId, grupoId, fecha, texto, temaId'
});

// Version 7: Tabla logros para gamificación (rachas y logros del docente)
db.version(7).stores({
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]',
  alertasRiesgo: '++id, estudianteId, grupoId, tipo, fechaDeteccion, revisada',
  plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion',
  notasAlumno: '++id, estudianteId, grupoId, fecha, texto, temaId',

  // Nueva tabla - Logros y rachas del docente (Task 16)
  logros: '++id, tipo, fecha, meta'
});

// Version 8: Nuevas tablas para autenticación, ponderaciones, evidencias, mapa de calor y reportes
db.version(8).stores({
  // Tablas existentes (sin cambios)
  grupos: 'id, nombre, grado, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]',
  alertasRiesgo: '++id, estudianteId, grupoId, tipo, fechaDeteccion, revisada',
  plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion',
  notasAlumno: '++id, estudianteId, grupoId, fecha, texto, temaId',
  logros: '++id, tipo, fecha, meta',

  // Sesión de usuario (almacenamiento local del token y datos)
  sesionUsuario: 'id, email, token, nombre, activa',

  // Áreas de evaluación personalizadas del maestro
  areasEvaluacion: '++id, nombre, createdAt',

  // Ponderaciones por materia y bimestre
  ponderaciones: '++id, materiaId, bimestre, areaId, peso, [materiaId+bimestre]',

  // Configuración general (umbrales, preferencias)
  configuracion: 'clave, valor',

  // Evidencia fotográfica asociada a calificaciones
  evidencias: '++id, calificacionId, blob, createdAt',

  // Observaciones y plan de acción del mapa de calor
  observacionesMapaCalor: '++id, estudianteId, bimestre, observaciones, planAccion, updatedAt, [estudianteId+bimestre]',

  // Observaciones de reportes
  observacionesReporte: '++id, grupoId, estudianteId, bimestre, texto, updatedAt, [grupoId+estudianteId+bimestre]'
});

// Version 9: Centro de Configuración — nuevas tablas para asignaturas, agrupaciones, ciclos escolares globales y periodos globales
db.version(9).stores({
  // Tablas existentes (con modificaciones)
  grupos: 'id, nombre, grado, cicloEscolarId, ponderacionConfigId, syncStatus',
  estudiantes: 'id, grupoId, nombreCompleto, numeroDeLista, activo, syncStatus, [grupoId+numeroDeLista]',
  temas: 'id, grupoId, asignaturaId, nombre, syncStatus',
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, syncStatus',
  calificaciones: 'id, estudianteId, evaluacionId, temaId, valor, fechaRegistro, syncStatus, [estudianteId+temaId], [evaluacionId+estudianteId]',
  asistencias: 'id, estudianteId, grupoId, fecha, estado, syncStatus, [grupoId+fecha], [estudianteId+fecha]',
  eventosCalendario: 'id, grupoId, temaId, evaluacionId, fecha, fechaFin, tipo, syncStatus, [grupoId+fecha]',
  retroalimentaciones: 'id, estudianteId, fechaEnvio, syncStatus',
  syncQueue: 'id, tabla, operacion, timestamp',
  cicloEscolar: 'id, grupoId, periodoId, [grupoId+periodoId]',
  conductaRegistros: 'id, estudianteId, grupoId, tipoStickerId, categoria, fechaHora, syncStatus, [grupoId+fechaHora], [estudianteId+fechaHora]',
  tiposSticker: 'id, nombre, esPositivo, esPredefinido, orden',
  planeacionCeldas: 'id, grupoId, fechaSemana, dia, asignatura, [grupoId+fechaSemana]',
  planeacionVinculos: 'id, celdaId, aprendizajeId, trabajado',
  aprendizajesEsperados: 'id, grado, asignatura, bloque, descripcion, [grado+asignatura]',
  rubricas: 'id, nombre, grado, asignatura, esPredefinida, [grado+asignatura]',
  rubricaCriterios: 'id, rubricaId',
  rubricaAplicaciones: 'id, rubricaId, evaluacionId, estudianteId, criterioId, [evaluacionId+estudianteId]',
  listasCotejo: 'id, nombre, grupoId, esPlantilla',
  listasCotejoItems: 'id, listaCotejoId, orden',
  registrosCotejo: 'id, listaCotejoId, grupoId, fecha, [listaCotejoId+fecha]',
  registrosCotejoDetalle: 'id, registroCotejoId, estudianteId, itemId, cumplido',
  avisos: 'id, tipo, eventoId, fechaHora, leido, esPersonalizado, [leido], [fechaHora]',
  bapRegistros: 'id, estudianteId, tipoBarrera, activo, [estudianteId+activo]',
  bapObservaciones: 'id, bapRegistroId, fecha',
  sesionesClaseVivo: 'id, grupoId, fecha, [grupoId+fecha]',
  alertasRiesgo: '++id, estudianteId, grupoId, tipo, fechaDeteccion, revisada',
  plantillasPersonalizadas: '++id, titulo, contenido, fechaCreacion',
  notasAlumno: '++id, estudianteId, grupoId, fecha, texto, temaId',
  logros: '++id, tipo, fecha, meta',
  sesionUsuario: 'id, email, token, nombre, foto, activa',
  areasEvaluacion: '++id, nombre, createdAt',
  ponderaciones: '++id, materiaId, bimestre, areaId, peso, [materiaId+bimestre]',
  configuracion: 'clave, valor',
  evidencias: '++id, calificacionId, blob, createdAt',
  observacionesMapaCalor: '++id, estudianteId, bimestre, observaciones, planAccion, updatedAt, [estudianteId+bimestre]',
  observacionesReporte: '++id, grupoId, estudianteId, bimestre, texto, updatedAt, [grupoId+estudianteId+bimestre]',

  // Nuevas tablas - Asignaturas independientes del grupo
  asignaturas: '++id, nombre',

  // Nuevas tablas - Agrupaciones de asignaturas (promedio conjunto)
  agrupacionAsignaturas: '++id, nombre',

  // Nuevas tablas - Ciclos escolares globales (no por grupo)
  ciclosEscolares: '++id, fechaInicio, fechaFin, tipoDivision',

  // Nuevas tablas - Periodos del ciclo escolar global
  periodosGlobales: '++id, cicloEscolarId, nombre, fechaInicio, fechaFin, [cicloEscolarId+nombre]'
});

// Version 10: Agregar areaEvaluacionId a evaluaciones para vincular con ponderaciones
db.version(10).stores({
  // Solo cambia evaluaciones: se agrega índice areaEvaluacionId
  evaluaciones: 'id, temaId, nombre, fecha, periodoId, areaEvaluacionId, syncStatus',
}).upgrade(tx => {
  // Migrar evaluaciones existentes: asignar areaEvaluacionId = null
  return tx.table('evaluaciones').toCollection().modify(evaluacion => {
    if (evaluacion.areaEvaluacionId === undefined) {
      evaluacion.areaEvaluacionId = null;
    }
  });
});
