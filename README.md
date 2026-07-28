# Tracky360

Sistema de seguimiento escolar para maestros de educación básica en México. PWA offline-first que permite registrar calificaciones, asistencia y progreso de estudiantes organizados por grupos y campos formativos.

## Funcionalidades

- **Calificaciones** — spreadsheet con captura por teclado, voz, OCR e ingreso masivo
- **Asistencia** — registro diario con swipe cards y captura por voz
- **Planeación Semanal** — cuadrícula de actividades por día y asignatura con bridge a evaluaciones
- **Calendario** — vista mensual con eventos vinculados a actividades y planeación
- **Mis Actividades** — gestión de evaluaciones con auto-creación de temas por asignatura
- **Análisis** — dashboard del grupo, reporte individual por alumno y boleta
- **Configuración** — ciclo escolar, grupos, campos formativos, áreas de evaluación y ponderaciones por materia
- **PDF** — exportación de reportes, boletas y calificaciones
- **Offline** — funciona sin conexión con sincronización automática al reconectar

## Stack Técnico

| Capa | Tecnología |
|------|-----------|
| Framework | React 19 (componentes funcionales + hooks) |
| Bundler | Vite 8 |
| Lenguaje | JavaScript (JSX) |
| Enrutamiento | React Router DOM 7 |
| Base de datos local | Dexie.js 4 (IndexedDB) |
| PWA/Offline | Service Worker con Workbox (vite-plugin-pwa) |
| Estado global | React Context API |
| Estilos | CSS Modules + variables CSS globales |
| Iconos | @phosphor-icons/react |
| Gráficas | Recharts 3 |
| PDF | jsPDF + jspdf-autotable |
| OCR | Tesseract.js 7 |
| Backend | AWS (Cognito + API Gateway + Lambda + DynamoDB) |
| Testing | Vitest 4 + Testing Library |

## Requisitos

- Node.js 20+
- npm 9+

## Instalación

```bash
git clone https://github.com/adrianaBV00/proyecto_trackeo_calificaciones.git
cd proyecto_trackeo_calificaciones
npm install
```

## Variables de entorno

Crea un archivo `.env.local` en la raíz:

```env
VITE_AWS_REGION=us-east-1
VITE_COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
VITE_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxx
VITE_API_GATEWAY_URL=https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/prod
VITE_S3_BUCKET=tracky360-uploads-xxxx
```

La app funciona sin estas variables (modo 100% offline local).

## Comandos

```bash
npm run dev        # Servidor de desarrollo (http://localhost:5173)
npm run build      # Build de producción
npm run preview    # Preview del build
npm run lint       # Ejecutar ESLint
npm test           # Ejecutar tests (vitest --run)
npm run test:watch # Tests en modo watch
```

## Estructura del proyecto

```
src/
├── assets/           # Imágenes y fuentes
├── components/       # Componentes reutilizables por dominio
│   ├── attendance/   # Asistencia
│   ├── auth/         # Login, registro, ruta protegida
│   ├── calendar/     # Calendario y eventos
│   ├── charts/       # Gráficas (Recharts)
│   ├── common/       # Button, Modal, Toast, Logo, OfflineIndicator
│   ├── configuracion/# Secciones del centro de configuración
│   ├── grades/       # Calificaciones (tabla, celdas, filtros)
│   ├── heatmap/      # Mapa de calor de dominio
│   ├── planeacion/   # Planeación semanal
│   ├── students/     # Gestión de estudiantes
│   └── topics/       # EvaluationForm
├── context/          # AppContext, GroupContext, SyncContext
├── data/             # Dexie DB (db.js), constantes
├── hooks/            # Custom hooks (useAuth, useSync, useCreateEvaluation, etc.)
├── navigation/       # AppRouter, Navigation
├── screens/          # Pantallas principales (una por ruta)
├── services/         # Lógica de negocio y acceso a datos
├── styles/           # Variables CSS globales
├── test/             # Setup de Vitest
└── workers/          # Service Worker para PWA
infra/
├── template.yaml     # AWS SAM template (Cognito, API GW, Lambda, DynamoDB)
├── README.md         # Instrucciones de deploy del backend
└── src/handlers/     # Lambda functions (syncPush, syncPull)
```

## Arquitectura de sincronización

```
┌─────────────────────────────────────────────────────┐
│  Maestro usa la app (siempre funciona offline)      │
│  ┌─────────────┐                                    │
│  │  Dexie.js   │  ← Fuente de verdad local         │
│  │  IndexedDB  │  ← syncStatus: 0=pending, 1=synced│
│  └──────┬──────┘                                    │
│         │                                           │
│  ┌──────▼──────┐    Cuando hay conexión + token:    │
│  │ syncService │    • Push: PENDING → API Gateway   │
│  │             │    • Pull: cloud → local (merge)   │
│  └──────┬──────┘    • Cada 5 min + al reconectar   │
└─────────┼───────────────────────────────────────────┘
          │ HTTPS + JWT (Cognito)
┌─────────▼───────────────────────────────────────────┐
│  AWS Cloud                                          │
│  ┌────────────┐  ┌────────────┐  ┌───────────────┐ │
│  │  Cognito   │  │ API Gateway│  │   DynamoDB    │ │
│  │  (auth)    │──│  + Lambda  │──│ (single-table)│ │
│  └────────────┘  └────────────┘  └───────────────┘ │
└─────────────────────────────────────────────────────┘
```

## Flujo de datos entre pantallas

```
Mis Actividades (evaluaciones)
    │
    ├── Crea evaluación → auto-crea tema + evento calendario
    │
    ├── Editar nombre/fecha → sincroniza a eventosCalendario
    │
    └── Eliminar → elimina calificaciones + evento calendario

Planeación Semanal (eventosCalendario)
    │
    ├── Crear con bridge → crea evaluación + vincula con evaluacionId
    │
    ├── Editar → sincroniza a evaluación vinculada
    │
    └── Eliminar → elimina evaluación vinculada + calificaciones

Calendario (eventosCalendario — solo lectura para eventos vinculados)
    │
    ├── Click en evento vinculado → navega a /calificaciones o /planeacion
    │
    └── Eventos propios → editar/eliminar normalmente
```

## Seguridad

- Passwords hasheados con PBKDF2 (100,000 iteraciones + salt aleatorio)
- Migración automática de hashes legacy (SHA-256) a PBKDF2 en login
- Sin credenciales IAM en el frontend
- Autenticación vía Cognito JWT
- API Gateway valida tokens en cada request
- Datos aislados por usuario (PK = USER#{sub} en DynamoDB)
- Limpieza automática de datos locales al cambiar de cuenta

## Deploy del backend

```bash
cd infra
cd src && npm install && cd ..
sam build
sam deploy --guided
```

O configurar manualmente desde la consola AWS (ver `infra/README.md`).

## Diseño

- Fuente: Poppins
- Paleta: azul profundo (#1B3A5C) + dorado (#F5A623) + fondo claro (#F8F9FC)
- Border radius: 12px
- Touch targets: 44px mínimo
- Responsive: mobile (390px), tablet (768px), desktop (1280px)
- Inspiración: Duolingo + Google Classroom

## Licencia

Privado — todos los derechos reservados.

## Authors
 AdrianaBV
 DanielaBV


