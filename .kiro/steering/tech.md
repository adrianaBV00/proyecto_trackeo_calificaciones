---
inclusion: always
---

# Stack Técnico

## Core

- **Framework**: React 19 (componentes funcionales con hooks)
- **Bundler**: Vite 8
- **Lenguaje**: JavaScript (JSX), sin TypeScript
- **Enrutamiento**: React Router DOM 7 (BrowserRouter, lazy loading de pantallas)

## Datos y persistencia

- **Base de datos local**: Dexie.js 4 (wrapper de IndexedDB)
- **Integración React**: dexie-react-hooks
- **Offline**: Service Worker con Workbox (vite-plugin-pwa)
- **Estado global**: React Context API (AppContext, GroupContext, SyncContext)

## UI y estilos

- **CSS**: CSS Modules (*.module.css) + variables CSS globales
- **Iconos**: @phosphor-icons/react (estilo rounded, peso regular)
- **Gráficas**: Recharts 3
- **Validación de props**: PropTypes

## Utilidades

- **PDF**: jsPDF + jspdf-autotable
- **OCR**: Tesseract.js 7
- **Linting**: ESLint 10

## Testing

- **Runner**: Vitest 4
- **DOM**: jsdom
- **Utilidades**: @testing-library/react, @testing-library/jest-dom
- **Property-based testing**: fast-check 4

## Comandos principales

```bash
npm run dev        # Servidor de desarrollo (Vite)
npm run build      # Build de producción
npm run preview    # Preview del build
npm run lint       # Ejecutar ESLint
npm test           # Ejecutar tests (vitest --run)
npm run test:watch # Tests en modo watch
```
