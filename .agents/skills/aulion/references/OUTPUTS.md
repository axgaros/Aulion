# Salidas y contrato operativo R9

Consulta `contracts/P0_INTERFACES.md`, `contracts/R9_MCP.md`, `panel/panel.json` y código real si están accesibles. Si la versión difiere de esta referencia, el esquema anunciado por host manda; no inventes campos para suplir una incompatibilidad.

## Acciones y estados

`get_teacher_context({requestId})` → identidad, `workflow`, objetivo, `includeActivity`, nivel/grado/fase/campo, duración, recursos, preferencias, referencia, `revision`, relaciones y, cuando aplica, evaluación/entregas/criterios. Si el host usa nombres calificados, utiliza los nombres descubiertos. Si lectura diferida, espera la respuesta real. No leas otras solicitudes. Las lecturas fallidas devuelven `{error: invalid|conflict|not_found|failed}` (una sola propiedad); no es un contexto vacío exitoso.

`submit_activity` → `{ok:true,revision}` o error. No significa aprobado ni validado. `get_activity_status({requestId,attemptId})` → `state`, `errors`, `warnings`, `revision` y resumen cuando aplica; el panel conserva el resultado completo. Estados de propuesta: DRAFT/REQUESTED/PROPOSED/VALIDATED/INVALID/APPROVED/EXPORTED/CANCELLED/ERROR; no transicionar humanamente desde MCP. Corrección: hasta dos reparaciones; nuevo ID para contenido modificado, mismo ID para reenvío idéntico ante fallo incierto; revisión vigente.

## Propuesta educativa

Campos base: `requestId`, `attemptId`, `baseRevision`, `kind` (`lesson_activity`, `reinforcement`, `evaluation`, `photo_evaluation` según workflow). Propuesta no fotográfica: `title`, `objective`, `referenceId`, `alignmentStatus`, `segments`, `questions`; componente opcional `componentType`, `componentParametersJson` string JSON <=4000; Para instrumentos estructurados usa `evaluationPlanJson`, string JSON de hasta 4000 caracteres con el plan completo. No envíes un objeto `evaluationPlan` directamente. Referencia exacta y verificada sólo si contexto la confirma; sin ella, omite `referenceId` en el wire R9 (el esquema declara string y el validador interno normaliza ausencia a null) y usa `unverified_requires_review`. No inventes una cadena vacía. Sin actividad: `questions: []`, omitir componente. 1–6 segmentos `{label,minutes,instruction,resource}` (minutos enteros, suma <= duración). 0–5 preguntas superiores `{question,optionA,optionB,optionC,optionD,correctOption,explanation,points}`: cuatro opciones distintas, clave A–D, puntos enteros 1–10. No añadir preguntas para alcanzar un mínimo. Los campos deben ser texto plano sin HTML, URLs ni código.

Ejemplo conceptual no para enviar directamente: objetivo comparar dos fracciones, dos segmentos 5 + 10 min, cero preguntas superiores, `componentType: fraction-lab`, `componentParametersJson: "{\"left\":{\"numerator\":1,\"denominator\":2},\"right\":{\"numerator\":2,\"denominator\":4}}"`. Sustituye IDs y revisión sólo por los obtenidos del contexto.

`evaluationPlanJson` codifica un objeto `{mode,criteria}` con los siguientes modos internos:
- `answer_key`: `criteria` con `{id,label,expected,points}`; 1–20 criterios, puntos enteros 1–100.
- `rubric`: `criteria` con `{id,label,levels:[{label,points},...]}`; 2–6 niveles por criterio con puntos enteros 0–100, crecientes, etiquetas descriptivas. No inventes propiedades adicionales sin manifest.
- `checklist`: `criteria` con `{id,label,required}` (`required` booleano opcional). Cada criterio es presencia verificable; no tiene puntos en el validador local.

## Evidencia fotográfica (frontera R9)

Usa `kind: photo_evaluation`, `evaluationId`, `deliveryResults[]` obligatorio incluso para una entrega: un elemento por cada entrega completa del lote vigente. Usa los IDs de contexto, no envíes resultados fotográficos en campos de primer nivel. Cada resultado: `deliveryId`, `evidenceIdsText` (IDs separados por comas), `transcribedText`, `itemsJson`, `proceduresJson`, `ambiguousSegmentsJson`, `criteriaScoresJson`, `feedback`, `reviewState`, `isOfficialGrade:false` y sólo puntuaciones verificadas permitidas. Campos JSON son strings de hasta 4000; no objetos arbitrarios. `itemsJson` contiene lista de objetos compatibles con el resultado local, p. ej. `id,prompt,response,expected,status,maxScore,awardedScore,feedback`; no uses puntuación ausente como cero. `proceduresJson` y `ambiguousSegmentsJson` son listas de strings; `criteriaScoresJson` lista de objetos `criterionId,score,maxScore,evidence,feedback,status`. Omite puntuaciones no evaluadas; no envíes null donde manifest declara número. No confundir ID de archivo con ID de evidencia. Si faltan criterios, páginas, consentimiento o lectura real, no puntúes por suposición.

## Derivados

El motor local deriva plan, actividad interactiva offline, ficha sin clave, solucionario y registro de exportación por revisión cuando aplica; una clase sin actividad exporta planeación dedicada. La revisión y exportación son acciones humanas. No prometas formatos no acreditados, ni que el panel leyó PDF sólo por recibir una ruta. Usa una única fuente de datos para clave y contenido.

## Lotes, criterios y estado
Una oferta admite hasta seis imágenes distintas incluyendo criterios; `true` sólo confirma preparación, no envío. El contador avanza al persistir todos los resultados del lote. El mapa de la oferta indica qué imágenes son criterios y qué imágenes son páginas; no intercambies sus roles. Los criterios de texto autorizados se incorporan al contexto; PDF/Word no se transportan por `agent.offer`: pega texto revisado. Las imágenes de criterios requieren texto confirmado y consumen cupo del lote. Una entrega que excede el cupo no se divide para inventar una nota. `get_activity_status` es un resumen por intento, con identificadores de resultados; abre el panel para revisar el contenido completo. Nunca afirmes borrado físico a partir de una confirmación lógica.
