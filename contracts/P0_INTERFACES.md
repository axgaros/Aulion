# Aulion P0 - contrato congelado

**Contrato:** `aulion-p0`, revision 8
**Fecha:** 2026-12-11  
**Autoridad externa:** Deska Desktop 2.10.0, manifiesto schema 1 y SDK 8.  
**Contrato legible por maquina:** `contracts/p0.contract.json`.

Este contrato no crea servidor MCP ni acciones generales. Expone unicamente las tres acciones P0 que el agente necesita para leer contexto, registrar una propuesta y recuperar su diagnostico.

## Reglas comunes

- El panel usa `/__deska/sdk.js` y registra `agent.action` antes de `await deska.ready()`.
- La persistencia usa `deska.storage` bajo `aulion.p0`; no usa red, localStorage, IndexedDB ni archivos arbitrarios.
- Las escrituras se serializan dentro de la instancia. Una instancia y una escritura P0 por MVP; no se promete atomicidad entre instancias.
- Todo texto de agente se valida como dato no confiable. Los strings deben tener contenido despues de `trim()`, aunque el schema externo acepte cadena vacia.
- Una propuesta registrada no esta validada, aprobada ni exportada. Solo una accion humana local puede aprobarla.
- Los errores de transporte o schema se responden con `ok:false` y el vocabulario externo `invalid_input`, `conflict`, `not_found` o `failed`. La invalidez educativa se guarda como intento `INVALID` y se lee por `get_activity_status`.
- Los objetos del manifiesto son cerrados: cada propiedad enviada o devuelta debe estar declarada. No se usan objetos vacíos como comodines.
- Una oferta visual contiene como máximo seis imágenes distintas; una nueva oferta sustituye la anterior. Los lotes siguientes se preparan mediante una acción explícita del docente.
- Las puntuaciones de evaluación usan estados canónicos en minúscula. Una puntuación ausente no equivale a cero.

## Estados

`DRAFT -> REQUESTED -> PROPOSED -> VALIDATED -> APPROVED -> EXPORTED`

`INVALID` permite un nuevo intento. `CANCELLED` y `ERROR` conservan el ultimo material validado. No se permiten transiciones a `APPROVED` o `EXPORTED` desde una accion MCP.

## Acciones

### `get_teacher_context`

Entrada: `{requestId}`.  
Salida: identidad local de contexto y solicitud, objetivo, nivel, `includeActivity`, tema, fase, grado, materia organizativa, grupos, campo oficial, duracion, recursos, preferencias, referencia curricular o `null`, estado de alineacion, evaluacion/evidencias cuando aplique y revision actual. En evaluaciones incluye `criteriaText`, `criteriaAttachmentIds` y `deliveries` con `{id,label,pageEvidenceIdsText,state}`.

La salida no incluye nombres de alumnos, notas oficiales, credenciales ni rutas privadas. Para D0 devuelve la referencia `aulion-sep-f5-q5-fracciones-equivalentes`; otras solicitudes pueden devolver `reference:null` con `alignmentStatus:"unverified_requires_review"`.

### `submit_activity`

Entrada base: `{requestId, attemptId, baseRevision, kind}`. Para una propuesta educativa se añaden titulo, objetivo, alineacion, segmentos, preguntas, componente y plan de evaluacion. Para una devolucion fotografica se añaden evaluacion, evidencias y resultado estructurado.

- `kind` vale `lesson_activity`, `reinforcement`, `evaluation` o `photo_evaluation` segun el workflow.
- `componentType` y `componentParametersJson` son opcionales. El segundo es un string JSON de hasta 4,000 caracteres, parseado y validado contra el registro de actividades. No habilitan acciones MCP nuevas.
- Se aceptan 1-6 segmentos y 0-5 preguntas. `includeActivity:false` exige cero preguntas y ningun componente interactivo.
- Para devoluciones con varias entregas se admite `deliveryResults[]`; cada elemento usa `deliveryId`, `evidenceIdsText`, `itemsJson`, `proceduresJson`, `ambiguousSegmentsJson` y `criteriaScoresJson`. Los campos `*Text/Json` son strings acotados que el panel valida antes de persistir. No se permite mezclar paginas de entregas distintas.
- `referenceId:null` es valido solo con `alignmentStatus:"unverified_requires_review"`.
- Cada segmento usa `{label, minutes, instruction, resource}` y la suma de minutos no excede la duracion solicitada.
- Cada pregunta usa `{question, optionA, optionB, optionC, optionD, correctOption, explanation, points}`; las cuatro opciones son no vacias y distintas; `correctOption` pertenece a `A`-`D`.
- Un `attemptId` repetido con el mismo contenido devuelve la misma revision. El mismo ID con contenido distinto devuelve `attempt_conflict`.
- Un `baseRevision` obsoleto devuelve `stale_revision` sin pisar otro intento.
- La respuesta exitosa del handler expuesta al host es `{ok:true, revision}`. `attemptId` permanece interno y el agente lo conserva desde la entrada para consultar `get_activity_status`.

### `get_activity_status`

Entrada: `{requestId, attemptId}`.  
Salida base: `{requestId, attemptId, revision, state, errors, warnings}`. Cada diagnostico usa `{field, code, message}` y esta acotado a 20 entradas. Para resultados de evidencia incluye ademas evaluacion, evidencias, transcripcion, elementos, procedimientos, ambiguedades, criterios, puntuacion provisional, feedback, `deliveryResults[]` e `isOfficialGrade:false`.

## Interfaces de modulos

| Modulo | Dueno | Interfaz publica |
|---|---|---|
| `panel/js/core.js` | DS-02 | `createInitialState(context)`, `validateProposal(proposal, context)`, `validateEvaluationPlan(plan)`, `submitProposal`, `approveProposal`, `transitionToExported` |
| `panel/js/domain.js` | DS-01 | entidades docentes, perfil multinivel, evaluacion, evidencia, archivo y resultado |
| `panel/js/evaluation-engine.js` | DS-00 | puntuacion provisional, revision, patrones, refuerzo, digitalizacion y CSV |
| `panel/js/file-lifecycle.js` | DS-00 | seleccion, consentimiento, almacenamiento, oferta, retiro y eliminacion confirmada |
| `panel/js/export.js` | DS-02 | `renderActivityHtml(approvedState)`, `renderPrintableSheet(approvedState)`, `renderAnswerKey(approvedState)`; funciones puras y texto escapado |
| `panel/js/deska-adapter.js` | DS-01 | `registerAgentActions(handlers)`, `respond(callId, payload)`, `saveBlob(blob, name)` sobre SDK 8 |
| `panel/js/storage.js` | DS-01 | `loadState()`, `saveState(state)`, `withWriteQueue(task)` sobre `deska.storage` |
| `panel/js/agent.js` | DS-01 | `buildOffer(context, instruction)`; prepara `deska.agent.offer`, nunca inicia una tarea |
| `panel/js/ui.js` | DS-03 | `mount(root, ports)`; onboarding-gate, arbol adaptativo, contexto compartido y formulario de evaluacion por criterios/entregas |
| `panel/app.js` | DS-00 | composicion, listener antes de `ready`, arranque y manejo de errores |

Las firmas son limites de integracion. Los objetos completos y sus limites estan en el contrato JSON; ningun modulo puede anadir acciones MCP o usar APIs no documentadas.

## Validacion semantica cerrada

- `trim()` vacio: error `required_nonempty`.
- Referencia distinta del contexto: error `reference_unknown`.
- Referencia ausente con alineacion solicitada como verificada: error `reference_required`.
- Mas de 6 segmentos o 5 preguntas: error `limit_exceeded`.
- `includeActivity:false` con preguntas o componente: error de contrato.
- Suma de minutos mayor que la duracion: error `minutes_exceeded`.
- Opciones repetidas: error `options_not_distinct`.
- Clave fuera de `A`-`D`: error `correct_option_invalid`.
- Puntos no enteros o fuera de 1-10: error `points_invalid`.
- URLs, esquemas de script o contenido HTML generado por el agente: error `unsafe_content`.
- Resultado con evidencias de varias entregas sin `deliveryResults`: error `delivery_mismatch`.
- Archivo de criterios usado como pagina o pagina usada como criterio: error `role_mismatch`.

## D0 congelado

Solicitud: "Manana tengo 30 minutos para reforzar fracciones en quinto, papel y proyector. Haz una clase y una actividad interactiva e imprimible con clave".

Referencia: SEP Fase 5, PDF e impresa p. 49, columna Quinto grado, SHA-256 `EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90`.

Fixture aprobado: `examples/syn-f5-frac-001.json`, cuatro preguntas sinteticas. La propuesta D0 completa esta en `examples/proposal-syn-f5-frac-001.json`; no contiene datos personales ni notas oficiales.

## Gate M2

`node scripts\check-m2.mjs` debe comprobar el contrato, sus tres acciones, estados, interfaces, limites y propuesta D0. M2 pasa solo cuando ese verificador no falla y no existe otro manifiesto o contrato P0 contradictorio.
