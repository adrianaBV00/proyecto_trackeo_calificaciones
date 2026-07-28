---
inclusion: always
---

# Estructura del Proyecto

```
src/
├── components/       # Componentes reutilizables agrupados por dominio
│   ├── common/       # Button, Card, Modal, EmptyState, LoadingSpinner, etc.
│   ├── attendance/   # Componentes de asistencia
│   ├── calendar/     # Calendario y eventos
│   ├── charts/       # Gráficas (Recharts): barras, líneas, pie
│   ├── feedback/     # Retroalimentación
│   ├── grades/       # Registro y visualización de calificaciones
│   ├── groups/       # Gestión de grupos
│   ├── students/     # Gestión de estudiantes
│   └── topics/       # Gestión de temas/materias
├── screens/          # Pantallas principales (una por ruta)
├── context/          # React Context providers (AppContext, GroupContext, SyncContext)
├── services/         # Lógica de negocio y acceso a datos (CRUD sobre Dexie)
├── hooks/            # Custom hooks (useVoiceRecognition, useImageOCR, useSync, etc.)
├── navigation/       # AppRouter y componente Navigation
├── data/             # Base de datos Dexie (db.js), constantes y mocks
├── styles/           # Variables CSS globales, responsive y estilos base
├── assets/           # Imágenes y fuentes
├── workers/          # Service Worker para offline/PWA
└── test/             # Setup de Vitest
```

## Convenciones de archivos

- Cada componente tiene su archivo `.jsx` y su `.module.css` correspondiente.
- Cada carpeta de dominio tiene un `index.js` que re-exporta sus componentes.
- Screens usan default export y se cargan con `lazy()` en AppRouter.
- Services exportan funciones async con JSDoc documentando parámetros y retorno.
- Los nombres de tablas y campos en Dexie están en español (grupos, estudiantes, temas, calificaciones, asistencias, etc.).
