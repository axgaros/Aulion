# Aulion R6 - contrato funcional mínimo

## Principio

Aulion es una plataforma docente estructurada. La navegación y las secciones deben hacer visible qué puede hacer el docente; el lenguaje natural vive dentro de cada tarea, no reemplaza la arquitectura de información.

## Perfil

El perfil persistido debe expresar:

- `levels[]`: `preschool`, `primary`, `secondary`, `high_school`.
- organización preferida: `groups_first`, `subjects_first` o `balanced`.
- duración y recursos habituales.
- preferencias pedagógicas y de salida.
- estado de confirmación y edición.

Cada nivel conserva la nomenclatura académica pertinente. No se admiten educación superior, universidad ni posgrado.

## Contexto y relaciones

- Ninguna solicitud se asocia silenciosamente con la primera clase, grupo o materia.
- Docente, grupo, materia, clase y actividad se muestran antes de preparar.
- `objective` forma parte de la solicitud.
- Una actividad puede existir sin clase y vincularse a varias clases.
- “Preparar desde actividad” reutiliza o versiona esa actividad; no crea una distinta de forma accidental.

## Clase con y sin actividad

Toda solicitud de clase declara `includeActivity`.

- `false`: planificación y evidencias sin preguntas ni componente interactivo.
- `true`: el docente describe la actividad con lenguaje natural y el agente selecciona la familia interna.

No se muestran familias técnicas en la entrada principal. `componentType` puede persistirse como detalle interno de una propuesta, nunca como selector obligatorio.

## Cobertura educativa

La generación no se bloquea por no tener una referencia oficial específica. Toda propuesta declara:

- `alignmentStatus: verified | unverified_requires_review`.
- `reference`: objeto verificado o `null`.
- explicación visible de la limitación.

No se inventan PDA, códigos, páginas ni marcos curriculares.

## Evaluación

Entidades locales:

- `evaluation`: contexto, propósito, estado, criterios, rúbrica, clave y vínculos.
- `evidence`: archivo y metadatos; el blob permanece fuera del snapshot.
- `evaluationResult`: resultado provisional, revisión docente y agregados.

Propósitos admitidos:

- transcribir;
- revisar procedimiento;
- evaluar con clave;
- digitalizar material;
- convertir material en actividad;
- generar refuerzo.

La evaluación puede existir sin una propuesta previa y no impone una clase si no se selecciona una.

## Resultado visual

El agente devuelve datos estructurados, no solo texto conversacional:

- evaluación, solicitud y evidencias;
- transcripción;
- elementos y respuestas interpretadas;
- procedimientos y operaciones;
- fragmentos ilegibles;
- criterios y puntuaciones parciales;
- total provisional;
- errores y feedback;
- estado de revisión;
- correcciones docentes;
- agregados y vínculos de reforzamiento.

Los cálculos deterministas se realizan localmente. Lo ilegible no se penaliza automáticamente. Ningún resultado es nota oficial.

## Archivos

Ciclo explícito:

`selected -> validated -> consented -> stored -> offered -> reviewed -> removed`

No se confunde retirar de la UI con eliminar un archivo. El snapshot no contiene blobs. Si `files.remove` no puede acreditarse en el host, se marca BLOCKED sin prometer borrado total.

## Persistencia

El siguiente snapshot debe versionarse y migrar v2 sin pérdida. Las evaluaciones, evidencias, adjuntos, resultados y estados docentes requieren persistencia y recuperación.
