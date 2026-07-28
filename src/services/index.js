// Servicios de dominio y lógica de negocio
// Barrel file para exportar todos los servicios

export {
  createGroup,
  updateGroup,
  deleteGroup,
  getGroups,
  getGroupById,
  getStudentCount
} from './groupService.js';

export {
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentsByGroup,
  getStudentById,
  getAllStudentsByGroup
} from './studentService.js';

export {
  createTopic,
  updateTopic,
  deleteTopic,
  getTopicsByGroup,
  getTopicById,
  getTopicCount
} from './topicService.js';

export {
  createEvaluation,
  updateEvaluation,
  updateEvaluationConfirmed,
  deleteEvaluation,
  getEvaluationsByTopic,
  getEvaluationById,
  getWeightSum,
  checkEvaluationHasGrades
} from './evaluationService.js';

export {
  addGrade,
  updateGrade,
  deleteGrade,
  saveBatchGrades,
  getGradesByStudentAndTopic,
  getGradesByEvaluation,
  getBatchGrades,
  getGradesSpreadsheet,
  checkDuplicateGrade,
  calculateSimpleAverage,
  calculateWeightedAverage,
  calculateDomainLevel,
  getGroupAverage,
  getStudentsRequiringSupport,
  detectDescendingTrend,
  calculateStudentVsGroupDifference,
  getLowestAverageTopics,
  getDashboardDistribution
} from './gradeService.js';

export {
  parseCSV,
  validateCSVRows,
  importStudentsFromCSV
} from './csvImportService.js';

export {
  parseGradeCommand,
  parseAttendanceCommand,
  findSimilarNames,
  levenshteinDistance,
  normalizeName
} from './voiceService.js';

export {
  recordAttendance,
  updateAttendance,
  getAttendanceByDate,
  getAttendanceHistory,
  calculateAttendancePercentage,
  calculateBulkAttendancePercentages,
  bulkUpdateAttendance,
  checkExistingAttendance
} from './attendanceService.js';

export {
  generateFeedback,
  saveFeedback,
  shareFeedback,
  getHistory
} from './feedbackService.js';

export {
  processImage,
  extractGradeTable,
  extractStudentList,
  matchStudents
} from './ocrService.js';

export {
  runSync,
  getPendingCount,
  getPendingSyncDetails,
  getSyncStatus,
  isOnline,
  enableAutoSync,
  disableAutoSync,
  onSyncEvent,
} from './syncService.js';

export {
  generateDashboardPDF,
  generateFeedbackPDF,
  downloadPDF
} from './pdfService.js';

export {
  createEvent,
  updateEvent,
  deleteEvent,
  getEventsByMonth,
  getEventsByWeek,
  getEventsByDate,
  createEventFromEvaluation,
  cleanupOrphanedEvents,
  getSchoolPeriod,
  setSchoolPeriod,
  isDateInSchoolPeriod
} from './calendarService.js';

// Los siguientes servicios se importan directamente por las screens que los usan.
// Se re-exportan aquí para mantener consistencia del barrel.
export {
  registrarSticker,
  deshacerSticker,
  obtenerContadoresDia,
  obtenerHistorial,
} from './conductaService.js';

export {
  obtenerPeriodosGrupo,
  guardarPeriodosGrupo,
  validarPeriodos,
} from './periodoService.js';

export {
  generarAvisosAutomaticos,
  obtenerAvisos,
  contarAvisosNoLeidos,
  marcarComoLeido,
  eliminarAviso,
  crearAvisoPersonalizado,
} from './avisosService.js';

export {
  enviarNotificacionPush,
  programarNotificacionAviso,
  verificarSoporteNotificaciones,
} from './notificacionesService.js';

export {
  obtenerRubricaPorId,
  obtenerRubricasCatalogo,
  calcularCalificacionRubrica,
  crearRubricaPersonalizada,
  duplicarRubrica,
  aplicarRubrica,
  detectarConflicto,
} from './rubricaService.js';

export {
  crearListaCotejo,
  guardarRegistroCotejo,
  obtenerHistorialCotejo,
  calcularPorcentajeCumplimiento,
  editarListaCotejo,
  eliminarListaCotejo,
} from './listaCotejoService.js';

export {
  obtenerPlaneacionSemanal,
  vincularAprendizajes,
  marcarTrabajado,
  duplicarSemana,
  calcularCoberturaCurricular,
} from './planeacionService.js';

export {
  procesarArchivo,
  detectarFormatoCSV,
  procesarCSV,
  procesarPDFconOCR,
  validarRegistrosImportacion,
  importarEstudiantes,
} from './importacionOficialService.js';

export {
  seleccionarAleatorio,
  guardarSesionClaseVivo,
} from './modoClaseVivoService.js';

export {
  generarDatosReporte,
  generarPDF,
  generarTextoWhatsApp,
  generarReportesLote,
} from './reportePadreService.js';

export {
  crearNota,
  actualizarNota,
  eliminarNota,
  obtenerNotasPorEstudiante,
  obtenerNotasPorFecha,
  obtenerNotasPorTema,
  obtenerNotaPorId,
  obtenerNotasPorGrupo,
} from './notasService.js';

export {
  getAsignaturas,
  createAsignatura,
  updateAsignatura,
  deleteAsignatura,
  getAgrupaciones,
  createAgrupacion,
  updateAgrupacion,
  deleteAgrupacion,
  calcularPromedioAgrupacion,
} from './asignaturaService.js';
