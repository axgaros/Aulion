# Aulion R5 - base de producto y diseño

## Producto

Espacio de trabajo docente profesional y local, no una consola de agente. La interfaz prioriza organizar, crear, reutilizar y revisar material educativo.

Entidades mínimas: `profile`, `subjects`, `groups`, `units`, `classes`, `activities`, `materials`, `revisions`.

- Una clase referencia materia, grupo, unidad y revisiones.
- Una actividad puede existir sin clase y vincularse a varias clases.
- Los materiales derivan de una actividad y revisión.
- Cada revisión conserva procedencia, cambios y estado.

Navegación: Inicio · Mis clases · Actividades · Materiales · Materias · Grupos · Preferencias.

Acciones docentes: Preparar · Adaptar · Reforzar · Evaluar.

## Motor tipado

Registro extensible:

`type`, `schema`, `pedagogicalGoal`, `instructions`, `content`, `interaction`, `validation`, `feedback`, `renderer`, `reset`, `printableEquivalent`.

Familias iniciales:

fraction-lab, number-line, geometry, charts, matching, classification, timeline, ordering, cloze, assessment, diagram, flashcards.

## Diseño

Principios adaptados de Notion/Linear: sidebar compacta, navegación jerárquica, contenido protagonista, búsqueda, filtros, listas, acciones contextuales y complejidad técnica plegada.

Paleta oscura de referencia:

- background `#191919`
- surface `#222222`
- border `#383838`
- text `#E8E8E8`
- text-secondary `#A3A3A3`
- accent `#B94B60`
- hover `#CE5C70`
- accent-text `#DF8596`
- selection `#38272D`

Paleta clara:

- background `#FAFAFA`
- surface `#FFFFFF`
- border `#DEDEDE`
- text `#242424`
- accent `#A53B50`

Los valores se adaptan a tokens del host y se validan por contraste. El rojo vino identifica acciones y selección; no sustituye colores semánticos.

## Licencias

OpenMAIC y H5P se estudian como arquitectura y patrones. No se reutiliza código hasta verificar licencia del archivo y necesidad. No se incorpora su infraestructura completa.
