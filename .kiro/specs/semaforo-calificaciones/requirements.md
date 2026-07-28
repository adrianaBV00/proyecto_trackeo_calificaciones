# Requirements Document

## Introduction

El sistema de semáforo de calificaciones aplica coloreo visual a las celdas de la tabla de calificaciones (GradeSpreadsheet) según los umbrales configurados por el docente en el Centro de Configuración (SeccionUmbral). Esto proporciona retroalimentación visual inmediata sobre el desempeño de los estudiantes: verde para dominio, amarillo para en desarrollo, y rojo para requiere apoyo. El coloreo utiliza tintes suaves de fondo para mantener legibilidad y cumplir con estándares WCAG de accesibilidad.

## Glossary

- **GradeSpreadsheet**: Componente de tabla tipo hoja de cálculo que muestra calificaciones de todos los estudiantes por evaluación
- **SeccionUmbral**: Componente dentro del Centro de Configuración donde el docente establece los valores numéricos de los umbrales verde y amarillo
- **Umbral_Verde**: Valor numérico (0–10) configurado por el docente; calificaciones iguales o superiores a este valor se clasifican como "dominio" (verde)
- **Umbral_Amarillo**: Valor numérico (0–10) configurado por el docente; calificaciones iguales o superiores a este valor pero inferiores al Umbral_Verde se clasifican como "en desarrollo" (amarillo)
- **Color_Semáforo**: Color de fondo aplicado a una celda de calificación según su valor en relación a los umbrales; puede ser verde (#16A34A tinte), amarillo (#E99A1E tinte), rojo (#DC2626 tinte), o neutro (sin color)
- **Tinte_De_Fondo**: Versión de baja opacidad de un color de semáforo aplicada como background de la celda para no interferir con la legibilidad del texto
- **Indicador_Accesibilidad**: Icono visual complementario al color que permite distinguir el nivel de desempeño sin depender exclusivamente del color (✓ para verde, — para amarillo, ▼ para rojo)
- **Tabla_Configuracion**: Tabla en Dexie (IndexedDB) con clave primaria `clave` donde se almacenan los valores de los umbrales con claves `umbral_verde` y `umbral_amarillo`
- **Celda_Calificacion**: Elemento `<td>` individual dentro del GradeSpreadsheet que contiene el input numérico de una calificación específica

## Requirements

### Requirement 1: Carga de Umbrales desde Configuración

**User Story:** Como docente, quiero que la tabla de calificaciones cargue automáticamente mis umbrales configurados, para que las celdas se coloreen según mis preferencias sin requerir acción adicional.

#### Acceptance Criteria

1. WHEN the GradeSpreadsheet component mounts, THE GradeSpreadsheet SHALL load the Umbral_Verde and Umbral_Amarillo values from the Tabla_Configuracion
2. IF the Tabla_Configuracion does not contain umbral entries, THEN THE GradeSpreadsheet SHALL use default values of 8 for Umbral_Verde and 6 for Umbral_Amarillo
3. WHEN the Umbral_Verde or Umbral_Amarillo values change in the Tabla_Configuracion while the GradeSpreadsheet is mounted, THE GradeSpreadsheet SHALL reflect the updated thresholds on the next data reload

### Requirement 2: Aplicación de Color de Fondo a Celdas

**User Story:** Como docente, quiero ver las celdas de calificación coloreadas según los umbrales del semáforo, para identificar rápidamente qué estudiantes necesitan atención.

#### Acceptance Criteria

1. WHEN a Celda_Calificacion contains a numeric value greater than or equal to Umbral_Verde, THE GradeSpreadsheet SHALL apply a green Tinte_De_Fondo (#16A34A at 15% opacity) to that cell
2. WHEN a Celda_Calificacion contains a numeric value greater than or equal to Umbral_Amarillo and less than Umbral_Verde, THE GradeSpreadsheet SHALL apply a yellow Tinte_De_Fondo (#E99A1E at 15% opacity) to that cell
3. WHEN a Celda_Calificacion contains a numeric value less than Umbral_Amarillo, THE GradeSpreadsheet SHALL apply a red Tinte_De_Fondo (#DC2626 at 15% opacity) to that cell
4. WHEN a Celda_Calificacion is empty or contains a non-numeric value, THE GradeSpreadsheet SHALL apply no Tinte_De_Fondo (neutro) to that cell
5. THE GradeSpreadsheet SHALL apply Color_Semáforo to both saved grades and unsaved edited values in real time as the teacher types

### Requirement 3: Legibilidad del Texto sobre Fondos Coloreados

**User Story:** Como docente, quiero que los números de calificación sean claramente legibles sobre los fondos coloreados, para no tener dificultad leyendo las calificaciones.

#### Acceptance Criteria

1. THE GradeSpreadsheet SHALL use Tinte_De_Fondo with a maximum opacity of 15% to ensure text remains readable on all colored backgrounds
2. THE GradeSpreadsheet SHALL maintain a minimum contrast ratio of 4.5:1 between the grade text color and the combined Tinte_De_Fondo with its underlying background
3. WHEN a Celda_Calificacion receives focus for editing, THE GradeSpreadsheet SHALL maintain the Tinte_De_Fondo visible while also showing the focus indicator border

### Requirement 4: Indicadores de Accesibilidad Independientes del Color

**User Story:** Como docente con dificultad para distinguir colores, quiero indicadores adicionales al color, para poder identificar el nivel de desempeño de cada estudiante sin depender únicamente del color.

#### Acceptance Criteria

1. WHEN a Celda_Calificacion has a Color_Semáforo applied, THE GradeSpreadsheet SHALL include an Indicador_Accesibilidad icon within the cell: "✓" for verde, "—" for amarillo, "▼" for rojo
2. THE GradeSpreadsheet SHALL include an aria-label on each Celda_Calificacion that describes both the numeric value and the performance level (dominio, en desarrollo, requiere apoyo)
3. WHEN a Celda_Calificacion has no value, THE GradeSpreadsheet SHALL not display any Indicador_Accesibilidad icon

### Requirement 5: Coloreo de Celdas de Promedio

**User Story:** Como docente, quiero que las celdas de promedio por estudiante también muestren color del semáforo, para tener una vista global del desempeño de cada alumno en un vistazo.

#### Acceptance Criteria

1. WHEN the row-average cell (promedio por estudiante) contains a numeric value, THE GradeSpreadsheet SHALL apply the corresponding Color_Semáforo Tinte_De_Fondo according to the same threshold rules
2. WHEN the column-average cell (promedio del grupo por evaluación) contains a numeric value, THE GradeSpreadsheet SHALL apply the corresponding Color_Semáforo Tinte_De_Fondo according to the same threshold rules
3. WHEN the general group average cell contains a numeric value, THE GradeSpreadsheet SHALL apply the corresponding Color_Semáforo Tinte_De_Fondo according to the same threshold rules

### Requirement 6: Responsividad del Coloreo en Dispositivos Móviles

**User Story:** Como docente que usa la aplicación en mi celular, quiero que el coloreo se mantenga visible y funcional en pantallas pequeñas, para poder revisar calificaciones en cualquier dispositivo.

#### Acceptance Criteria

1. WHILE the viewport width is 768px or less, THE GradeSpreadsheet SHALL maintain the Tinte_De_Fondo colors on all grade cells without reducing opacity below 12%
2. WHILE the viewport width is 768px or less, THE GradeSpreadsheet SHALL display the Indicador_Accesibilidad icon at a minimum size of 10px to remain visible in smaller cells
3. THE GradeSpreadsheet SHALL not clip or hide the Tinte_De_Fondo when cells are reduced in size for mobile viewports

### Requirement 7: Función Pura de Determinación de Color

**User Story:** Como desarrollador, quiero que la lógica de determinación de color sea una función pura testeable, para asegurar que los colores se asignan correctamente bajo cualquier combinación de valores y umbrales.

#### Acceptance Criteria

1. THE getColorForValue function SHALL return "verde" when the input value is greater than or equal to Umbral_Verde
2. THE getColorForValue function SHALL return "amarillo" when the input value is greater than or equal to Umbral_Amarillo and less than Umbral_Verde
3. THE getColorForValue function SHALL return "rojo" when the input value is less than Umbral_Amarillo
4. THE getColorForValue function SHALL return "neutro" when the input value is null or undefined
5. FOR ALL valid numeric values (0–10) and valid threshold pairs where Umbral_Verde is greater than Umbral_Amarillo, parsing getColorForValue output and then re-evaluating with the same inputs SHALL produce the same result (idempotence property)
