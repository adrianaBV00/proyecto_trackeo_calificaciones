// Grados escolares válidos
export const GRADOS = ['1°', '2°', '3°', '4°', '5°', '6°'];

// Niveles de dominio
export const DOMAIN_LEVELS = {
  DESTACADO: 'destacado',
  EN_DESARROLLO: 'en_desarrollo',
  REQUIERE_APOYO: 'requiere_apoyo'
};

// Umbrales de dominio
export const DOMAIN_THRESHOLDS = {
  DESTACADO: 9,
  EN_DESARROLLO: 6
};

// Estados de asistencia
export const ATTENDANCE_STATUS = {
  PRESENTE: 'presente',
  AUSENTE: 'ausente',
  RETARDO: 'retardo'
};

// Tipos de evento de calendario
export const EVENT_TYPES = {
  EVALUACION: 'evaluacion',
  ENTREGA: 'entrega',
  EXAMEN: 'examen',
  PROYECTO: 'proyecto',
  PARTICIPACION: 'participacion',
  TAREA: 'tarea',
  NO_CLASES: 'no_clases',
  INICIO_CLASES: 'inicio_clases',
  FIN_CLASES: 'fin_clases'
};

// Métodos de compartición
export const SHARE_METHODS = {
  CLIPBOARD: 'clipboard',
  WHATSAPP: 'whatsapp',
  PDF: 'pdf'
};

// Estados de sincronización
export const SYNC_STATUS = {
  PENDING: 0,
  SYNCED: 1,
  CONFLICT: 2
};

// Límites del sistema
export const LIMITS = {
  MAX_STUDENTS_PER_GROUP: 60,
  MAX_TOPICS_PER_GROUP: 50,
  MAX_LIST_NUMBER: 50,
  MIN_LIST_NUMBER: 1,
  MAX_GROUP_NAME_LENGTH: 50,
  MAX_STUDENT_NAME_LENGTH: 100,
  MAX_TOPIC_NAME_LENGTH: 100,
  MAX_EVALUATION_NAME_LENGTH: 100,
  MAX_EVENT_NAME_LENGTH: 100,
  MAX_GRADE: 10,
  MIN_GRADE: 0,
  MAX_WEIGHT: 100,
  MIN_WEIGHT: 1,
  MAX_CSV_ROWS: 50,
  MAX_IMAGE_SIZE_MB: 10,
  MAX_PDF_PAGES: 5,
  MAX_FEEDBACK_LENGTH: 1000,
  MIN_FEEDBACK_LENGTH: 100,
  MAX_FEEDBACK_GENERATED_LENGTH: 500,
  MAX_FEEDBACK_HISTORY: 20,
  VOICE_SILENCE_TIMEOUT_MS: 5000,
  VOICE_INACTIVITY_TIMEOUT_MS: 30000,
  OCR_TIMEOUT_MS: 30000,
  MAX_VOICE_SUGGESTIONS: 3,
  MIN_SIMILARITY_THRESHOLD: 0.4,
  STORAGE_WARNING_PERCENT: 90,
  SYNC_RECONNECT_TIMEOUT_MS: 30000,
  CONFIRMATION_DISPLAY_MS: 2000,
  TOAST_AUTO_DISMISS_MS: 3000,
  DASHBOARD_LOAD_TIME_MS: 2000,
  MAX_OPPORTUNITY_TOPICS: 3,
  MAX_PERIODOS: 3,
};

// Periodos/Trimestres del ciclo escolar SEP
export const PERIODOS = {
  TRIMESTRE_1: { id: 'trimestre_1', nombre: 'Trimestre 1', orden: 1 },
  TRIMESTRE_2: { id: 'trimestre_2', nombre: 'Trimestre 2', orden: 2 },
  TRIMESTRE_3: { id: 'trimestre_3', nombre: 'Trimestre 3', orden: 3 },
};

export const PERIODOS_LIST = Object.values(PERIODOS);

// Colores del sistema (para uso programático)
export const COLORS = {
  FONDO: '#F8F9FC',
  PRIMARIO: '#1B3A5C',
  ACENTO: '#F5A623',
  EXITO: '#16A34A',
  ALERTA: '#E99A1E',
  PELIGRO: '#DC2626',
  TEXTO: '#1A2332',
  // Variantes accesibles (WCAG AA - 4.5:1 sobre fondo claro)
  EXITO_ACCESIBLE: '#166534',
  ALERTA_ACCESIBLE: '#854D0E',
  PELIGRO_ACCESIBLE: '#991B1B',
};

// === NUEVAS CONSTANTES - Mejoras Maestros Primaria ===

// Categorías de sticker
export const CATEGORIA_STICKER = ['conducta', 'participacion'];

// Tipos de barrera BAP
export const TIPO_BARRERA_BAP = ['discapacidad', 'aptitudes_sobresalientes', 'dificultades_aprendizaje', 'conducta', 'contexto_social'];

// Niveles de desempeño SEP con valores numéricos
export const NIVEL_DESEMPENO = { IV: 10, III: 8, II: 6, I: 5 };

// Tipos de aviso
export const TIPO_AVISO = ['evaluacion', 'reunion_padres', 'cte', 'cierre_periodo', 'personalizado'];

// Días de la semana (lunes a viernes)
export const DIAS_SEMANA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];

// Límites nuevos para las mejoras
export const LIMITS_NUEVOS = {
  MAX_STICKER_TYPES: 8,
  UNDO_TIMEOUT_MS: 5000,
  STICKER_REGISTER_MAX_MS: 300,
  MAX_HISTORIAL_CONDUCTA_DIAS: 30,
  MAX_APRENDIZAJES_POR_CELDA: 10,
  PLANEACION_LOAD_MAX_MS: 2000,
  REPORTE_INDIVIDUAL_MAX_MS: 10000,
  REPORTE_LOTE_MAX_MS: 60000,
  MAX_OBSERVACIONES_REPORTE: 500,
  MAX_TEXTO_WHATSAPP: 2000,
  MAX_CRITERIOS_RUBRICA: 6,
  MIN_CRITERIOS_RUBRICA: 2,
  MAX_NOMBRE_RUBRICA: 100,
  MAX_NOMBRE_CRITERIO: 80,
  MAX_DESCRIPTOR: 200,
  MAX_ITEMS_COTEJO: 20,
  MAX_NOMBRE_COTEJO: 100,
  MAX_ITEM_CHARS: 80,
  MAX_HISTORIAL_COTEJO_FECHAS: 30,
  MAX_ESTUDIANTES_GRID: 60,
  TARGET_TACTIL_MIN: 44,
  TARGET_TACTIL_EXPRESS: 48,
  MAX_AVISOS_BADGE: 99,
  AVISO_TOAST_MS: 5000,
  MAX_TITULO_AVISO: 100,
  MAX_DESCRIPCION_AVISO: 200,
  MAX_BAP_ETIQUETAS: 3,
  MIN_ADECUACION_CHARS: 10,
  MAX_ADECUACION_CHARS: 300,
  MIN_OBSERVACION_BAP: 10,
  MAX_OBSERVACION_BAP: 500,
  MAX_OBSERVACIONES_BAP: 200,
  MAX_CSV_SIZE_MB: 2,
  MAX_PDF_IMPORT_SIZE_MB: 10,
  MAX_REGISTROS_IMPORTACION: 60,
  OCR_IMPORT_MAX_MS: 45000,
  TEMPORIZADOR_MIN_MINUTOS: 1,
  TEMPORIZADOR_MAX_MINUTOS: 60,
  ANIMACION_SELECTOR_MS: 2000,
  ANIMACION_FIN_TEMPORIZADOR_MS: 3000,
  MIN_FONT_SELECTOR: 24,
  MAX_HISTORIAL_SESION: 10
};
