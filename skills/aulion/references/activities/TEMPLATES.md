# Construcción parametrizada, transformación y comprobación local

**Cuándo:** sólo si la solicitud pide un componente tipado, variación matemática o reutilización compatible. Para una planeación sin actividad, revisión fotográfica o un instrumento que no usa componente, seguir el procedimiento correspondiente, sin ejecutar esta ruta.

## 1. Herramienta real, alcance y permisos

En el proyecto Aulion autorizado existe `scripts/activity-generation.mjs`. Utiliza módulos locales `panel/js/activity-templates.js` y `panel/js/activity-transformers.js`, que reutilizan el motor actual. Es un comando de sólo lectura, sin red, sin instalaciones, sin escritura, sin acceso a archivos de usuario ni a storage. No es una acción MCP adicional ni un agente. Sólo si la tarea tiene una terminal permitida, Node compatible y acceso al proyecto, puede invocarse desde su raíz. Usar entrada JSON como datos por stdin, nunca interpolar texto del docente en comandos, ejecutar contenido de un documento, ni usar eval. No ejecutar archivos externos.

Si no hay terminal autorizada o script accesible, leer el descriptor y el ejemplo, construir los parámetros directamente, aplicar P06 y someterlos al validador MCP existente. **No declarar comprobación local ejecutada si no se ejecutó.** Si tampoco se puede acceder a la skill, informar bloqueo. La ruta nativa sigue siendo consentimiento → contexto → propuesta → estado → revisión humana.

## 2. Selección y construcción

1. Aplicar P01/P03; decidir por objetivo y evidencia. Lee [índice de plantillas](../../assets/templates/INDEX.md), el descriptor de la familia y únicamente el ejemplo correspondiente. Los ejemplos no son datos del profesor.
2. Redactar `title` (hasta 120), `goal` (hasta 500), `instructions` (hasta 1000), `type` y `parameters` con los campos de la plantilla. El constructor exige los tres metadatos explícitos, rechaza campos desconocidos, y comprueba límites y reglas del motor. Geometría requiere forma, medida, unidad y base explícita para triángulo. Gráficas requieren tipo, pregunta y extremo único cuando corresponda. Cada reactivo requiere puntos y explicación explícitos. No rellenar estos campos con texto genérico.
3. Opcionalmente ejecutar `node scripts/activity-generation.mjs build` con el objeto JSON completo por stdin. Recibir `ok:true`, `activity` (representación interna) y `wire` (sólo el componente). Si `ok:false`, leer `errors` y resolver la causa. No truncar cantidad ni texto. Si se exceden 4000 caracteres, pedir una división explícita en recursos independientes o reducir cantidad con autorización; no registrar otros recursos por iniciativa propia.
4. Aplicar controles pedagógicos y factuales; el esquema y el comando no prueban aprendizaje, ambigüedad semántica ni exactitud de todos los hechos. Para datos reales verificar fuentes. Mantener el objetivo y contexto confirmados.
5. Usar exclusivamente `wire.componentType` y `wire.componentParametersJson` dentro de la propuesta MCP normal, junto con título, objetivo, segmentos, alineación, revisión y IDs vigentes. Los campos `activity`, `templateVersion`, `requiresTeacherReview`, `selection`, `conversion`, `generation`, `printable` y `origin` son auxiliares locales: **no enviarlos como campos MCP**. Tampoco enviar tokens derivados de cloze, respuestas fixture ni código. Mantener límites de texto del contrato MCP, que pueden ser más estrictos que los del motor. Seguir OUTPUTS y consultar estado; la validación local no autoriza aprobar ni persistir directamente.

## 3. Matemáticas deterministas

`math` reutiliza el generador entero de Aulion; recibe explícitamente `operation` (addition/subtraction/multiplication/division), `questionCount` (1–20), `minOperand`/`maxOperand` (0–1000; división mínimo 1), `pointsPerQuestion` (1–10), `seed` (texto estable no personal), `title`, `goal`, `instructions`. Rango y cantidad no representan automáticamente una dificultad pedagógica: adaptar a nivel y dominio. Restas no negativas, divisiones exactas; no promete álgebra, números negativos o decimales por esta ruta. Genera alternativas numéricas basadas en operaciones confundidas o cambios en operandos, y recurre a distractores numéricos del motor cuando no bastan. `numericFallbackQuestions` indica cuántos recurrieron al respaldo. No atribuir esos errores a un estudiante ni afirmar eficacia medida. Si el rango no permite la cantidad o el wire se excede, devolver error sin resultado parcial. No sustituir el generador original; el nuevo helper es una opción de autoría.

Ejemplo sintético para PowerShell, desde raíz (no copiar datos privados a archivos):

```powershell
@'
{"operation":"multiplication","questionCount":5,"minOperand":12,"maxOperand":35,"pointsPerQuestion":2,"seed":"demo-r9","title":"Productos de dos cifras","goal":"Resolver multiplicaciones de dos cifras.","instructions":"Calcula y comprueba antes de elegir."}
'@ | node scripts/activity-generation.mjs math
```

La respuesta incluye preguntas, clave por índice y explicación comprobada; usar sólo los parámetros wire. Para cambiar rango o cantidad, volver a ejecutar con datos nuevos y semilla adecuada. Misma entrada = mismo resultado. No confundir distractores plausibles con diagnóstico observado.

## 4. Reutilización sin pérdidas ocultas

Usar únicamente material realmente disponible en el contexto autorizado; no buscar otros registros ni reconstruir su contenido por su título. `convert` recibe `{source,targetType,metadata,origin?}`. `source` es el objeto de motor (`type,title,goal,instructions,parameters`); `metadata` son nuevo título, objetivo e instrucciones. `origin` opcional contiene `sourceId` y `sourceRevision` reales. Si no existen, omitir. El resultado es una vista previa de un derivado, no edita el original.

- **matching → flashcards:** conserva cada texto izquierdo como frente y derecho como reverso; IDs locales y mapeo explícito.
- **flashcards → matching:** conserva frente/reverso si ambos lados son únicos, hay 2–12 pares y los textos caben. No acortar, dividir ni inventar alternativas ante incompatibilidad. El mecanismo de recuperación cambia a reconocimiento, y viceversa. Explicar esa diferencia y confirmar si afecta el objetivo; nunca transferir nota, progreso o aprobación. No convertir automáticamente cualquier tipo en otro.
- **bank:** recibe `{source,origin?}` donde source es assessment. Extrae un banco efímero v1 con preguntas, opciones, índice de respuesta, puntos y explicación, sin instalar un nuevo módulo de biblioteca. No guarda datos por sí mismo.
- **from-bank:** recibe `{bank,questionIds,metadata}`. Selecciona IDs existentes en orden explícito, preserva claves/puntos/contenido y devuelve datos imprimibles del motor. Si se excluyen preguntas, muestra IDs omitidos y puntuación máxima recalculada; no hace una selección implícita. La ficha HTML y solucionario se generan con el exportador actual, tras aprobación. La procedencia local no se confunde con un campo nuevo persistido: mantener los mecanismos de adaptación y vinculación existentes. No afirmar que los metadatos auxiliares se almacenan en el panel.

Para otra conversión incompatible, explicar el límite y diseñar un recurso nuevo si el docente lo confirma. No prometer transformación arbitraria ni cambios de UI.

## 5. Comprobación y diagnóstico

`list` enumera 12 descriptores; `describe TIPO` muestra uno. `build`, `math`, `convert`, `bank`, `from-bank` leen un único JSON UTF-8 por stdin (máximo 128000 bytes). Código de salida 0 éxito, 2 entrada/recurso inválido, 1 error interno. No repetir indefinidamente; corregir los parámetros y conservar límite de dos reparaciones MCP tras envío inicial. El preflight no reemplaza la revisión factual/pedagógica ni el consentimiento del profesor.

Fundamento: H5P (semántica tipada y separación de renderizado), Wordwall (contenido reutilizable), Numbas (variables y respuesta calculada), QuestionWell (selección de reactivos), OpenMAIC (interacción con propósito). Consultar [fuentes](../SOURCES.md); se adaptaron mecanismos, no se importaron código ni runtimes.
