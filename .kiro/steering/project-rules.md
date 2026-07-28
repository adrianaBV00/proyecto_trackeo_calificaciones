---
inclusion: always
---

# Reglas del Proyecto - Trackeo de Calificaciones

## Idioma

- Todos los mensajes de error deben estar en español.
- Los textos de la interfaz de usuario deben estar en español.

## Buenas Prácticas de React

- Usar componentes funcionales con hooks.
- Separar lógica de negocio de la presentación.
- Usar PropTypes o TypeScript para tipado de props.
- Evitar prop drilling excesivo; usar Context API cuando sea necesario.
- Nombrar componentes con PascalCase y archivos con el mismo nombre del componente.
- Crear componentes reutilizables y modulares.
- Mantener los componentes pequeños y con una sola responsabilidad.

## Estructura de Carpetas

```
src/
├── components/    # Componentes reutilizables (botones, inputs, cards, modals)
├── assets/        # Imágenes, fuentes y recursos estáticos
├── screens/       # Pantallas/vistas principales de la app
├── navigation/    # Configuración de rutas y navegación
├── styles/        # Estilos globales, variables y temas
├── data/          # Datos estáticos, mocks y constantes
```

## Diseño Responsive

- Diseño responsive para computadora y móvil.
- Amigable para personas mayores y dedos gruesos (targets mínimos de 44px).
- Usar Auto Layout en todo, Constraints y Variables para responsive real (no 3 diseños separados).
- Un solo diseño que se adapta fluidamente entre breakpoints.

### Breakpoints (Variables)

| Variable  | Valor  |
|-----------|--------|
| mobile    | 390px  |
| tablet    | 768px  |
| desktop   | 1280px |

## Paleta de Colores

| Nombre   | Valor     | Uso                        |
|----------|-----------|----------------------------|
| Fondo    | `#F8F9FC` | Gris azulado claro, fondo general |
| Primario | `#1B3A5C` | Azul profundo académico, elementos principales |
| Acento   | `#F5A623` | Dorado cálido, highlights y CTAs |
| Éxito    | `#16A34A` | Confirmaciones y estados positivos |
| Alerta   | `#E99A1E` | Advertencias y estados intermedios |
| Peligro  | `#DC2626` | Errores y estados críticos |
| Texto    | `#1A2332` | Color principal de texto |
| Texto 2º | `#5A6A7E` | Texto secundario y subtítulos |
| Borde    | `#E2E8F0` | Bordes y separadores |

## Tipografía

- Fuente: **Poppins**
- Títulos: 18px bold
- Cuerpo: 15px regular

## Estilo Visual

- Border radius: **12px** en todos los elementos.
- Sombras suaves: `0 2px 8px rgba(0, 0, 0, 0.06)`
- Iconos: **Phosphor** estilo rounded, línea de 2px.
- Estilo general: Amigable, no corporativo. Inspirado en Duolingo + Google Classroom.
- Bordes redondeados, mucho espacio en blanco.
- Priorizar claridad y legibilidad sobre densidad de información.
