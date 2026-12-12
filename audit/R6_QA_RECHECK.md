# Aulion R6 - reauditoria DS-04

**SHA auditado:** `1c9ef5adb965fca3815ec564e46e13d2e7740fe3`
**Auditoria de origen:** `audit/R6_QA.md`, SHA `c368db8`
**Fecha:** 2026-12-11
**Alcance:** revision de los hallazgos R6-QA-01 a R6-QA-09 mediante diffs y lectura estatica acotada.

## Regla de evidencia

Esta reauditoria no ejecuto navegadores ni suites largas.

- **DS-00 reportado:** resultado entregado por DS-00 y no repetido aqui.
- **DS-04 confirmado:** verificacion directa del SHA, diff o archivo.
- **BLOCKED:** requiere runtime real o evidencia que no esta disponible.

## SHA y write set

| Comprobacion | Resultado | Origen |
|---|---|---|
| `git rev-parse HEAD` | `1c9ef5adb965fca3815ec564e46e13d2e7740fe3` | DS-04 confirmado |
| Commit revisado | `fix:close-r6-audit-findings` | DS-04 confirmado |
| Delta funcional | 12 archivos, 675 inserciones y 46 eliminaciones | DS-04 confirmado |
| Catalogo | 45 IDs U y 14 IDs I | DS-04 confirmado |
| Estado inicial | Worktree limpio | DS-04 confirmado |
| Write set de esta auditoria | Solo `audit/R6_QA_RECHECK.md` | DS-04 confirmado |

## Evidencia reportada

| Evidencia | Resultado | Limite |
|---|---|---|
| Suite unitaria | PASS 164/164 | DS-00 reportado; no reproducido en esta revision |
| R6 UI | PASS 14/14 | DS-00 reportado; el checker es estatico |
| Panel browser | PASS | DS-00 reportado; usa SDK simulado |
| Export browser | PASS | DS-00 reportado; HTML offline en Edge |
| M2 | PASS | DS-00 reportado |
| M3 | PASS estatico | DS-00 reportado; runtime nativo separado |
| R5 UI | PASS | DS-00 reportado; no repetido |
| Deska nativo | BLOCKED | Sin operacion real para este SHA |
| Vision real | BLOCKED | Sin inferencia visual nativa acreditada |
| Borrado fisico | BLOCKED | Solo confirmacion simulada de `files.remove` |

## Resultado por hallazgo

| Hallazgo | Estado | Verificacion |
|---|---|---|
| R6-QA-01 agente solo provisional/needs_review | PASS | `reviewStateFromAgent` fuerza cualquier otro estado a `provisional`. |
| R6-QA-02 plan sin actividad | PASS | Exportador dedicado y UI que oculta actividad, ficha y clave. |
| R6-QA-03 correccion, recalculo y aprobacion humana | PASS local | La UI envia correcciones y el motor recalcula; aprobar es una accion local separada. |
| R6-QA-04 removal pending y retry | PASS local | La intencion se persiste antes del host y los fallos dejan adjuntos pendientes reintentables. |
| R6-QA-05 rubrica y lista de cotejo | PASS local | Flujo con modo, visualizacion estructurada y exportacion dedicada. |
| R6-QA-06 migracion no confirmada | PASS | Un perfil v2 no confirmado no recibe nivel, grado ni estructura inferidos. |
| R6-QA-07 workflow de clase | PASS | La UI usa `lesson_activity` y `includeActivity`; contrato y skill conservan esa semantica. |
| R6-QA-08 procedures y criteriaScores | PASS | Ambos se muestran en la tarjeta de resultado. |
| R6-QA-09 SHA del catalogo | FAIL | El catalogo no identifica exactamente `1c9ef5a`. |

## Detalle de verificacion

### R6-QA-01 - PASS con salvedad

`panel/app.js:339-347` solo devuelve `needs_review` o `provisional`. Cualquier `approved` o `reviewed` enviado por el agente termina como `provisional`. La prueba de `tests/unit/app.test.mjs` envia `reviewState: "approved"` y obtiene `resultState: "provisional"`.

**Salvedad:** `panel/app.js:609` aun copia `teacherCorrections` desde la entrada MCP a `createEvaluationResult`, y `panel/js/domain.js:1426` las persiste. El schema de `panel/panel.json` no declara ese campo, pero tampoco lo rechaza expresamente. No permite aprobar, pero si atribuir correcciones docentes al agente. Debe ignorarse en `submit_activity`; solo `onReviewEvaluationResult` debe escribir correcciones humanas.

### R6-QA-02 - PASS

`panel/js/ui.js:751-761` separa las capacidades:

- `includeActivity:false`: solo habilita `savePlan`.
- Plan con `evaluationPlan`: solo habilita `saveEvaluationPlan`.
- Actividad normal: habilita actividad, ficha y clave.

`panel/app.js:1164-1168` exige el material correcto antes de exportar. `panel/js/export.js:2360-2377` crea una planeacion sin actividad y rechaza usarla cuando `includeActivity` es verdadero. La prueba de aplicacion cubre aprobacion, guardado y ausencia de actividad.

### R6-QA-03 - PASS local

`panel/js/ui.js:3541-3602` permite editar puntuacion y feedback por reactivo y ofrece acciones humanas de revisar o aprobar. `panel/app.js:1585-1608` aplica `applyTeacherReview`, persiste items, correcciones, puntuacion recalculada y estado. La prueba reportada verifica 2 a 3 en la puntuacion y posterior aprobacion.

La aprobacion sigue siendo local y exige interaccion del panel; no proviene del agente.

### R6-QA-04 - PASS local / host BLOCKED

`panel/app.js:1274-1355`:

1. Persiste `status:error` y `hostRemovalStatus:pending`.
2. Intenta retirar cada archivo del host.
3. Persiste `removed` despues de cada confirmacion.
4. Devuelve `pendingAttachmentIds` ante fallo o falta de confirmacion.

La prueba reportada fuerza un `files.remove` fallido, comprueba que ambos adjuntos quedan pendientes y reintenta hasta confirmar su retiro. El mecanismo es recuperable a nivel local, pero el borrado fisico y las copias del historial de Deska continuan **BLOCKED**.

### R6-QA-05 - PASS local

`panel/js/ui.js:2841-2852` ofrece clave, rubrica o lista de cotejo. `panel/app.js:1042-1078` conserva el modo solicitado. `panel/js/export.js:2379-2415` genera un documento dedicado con criterios, niveles, puntos, obligatoriedad y aviso de revision docente.

La cobertura es local/offline; no acredita una evaluacion visual real de una rubrica manuscrita.

### R6-QA-06 - PASS

`panel/js/storage.js:1538-1607` comprueba `profile.confirmed === true` antes de inferir nivel o estructura. Para un perfil no confirmado conserva solo `legacyGrade` y `legacyLevels`, mientras deja:

- `grade:null`
- `levels:[]`
- `academicStructure:[]`
- `organizationMode:"balanced"`

La prueba especifica de migracion estatica coincide con ese comportamiento.

### R6-QA-07 - PASS

`panel/js/ui.js:4974-4980` envia `includeActivity` y `workflow:"lesson_activity"` para clases con o sin actividad. `panel/app.js:220-234` normaliza workflows historicos. `contracts/P0_INTERFACES.md` y `skills/aulion/SKILL.md` ya no exigen un `kind` distinto para clases sin actividad.

### R6-QA-08 - PASS

`panel/js/ui.js:3479-3504` muestra:

- Procedimientos interpretados.
- Criterios y puntuaciones parciales.

El render tolera objetos y valores simples dentro de los limites del modelo.

### R6-QA-09 - FAIL

`audit/R6_CAPABILITY_STATUS.md:3` dice "checkpoint R6 corregido posterior a `4362a7c`", pero no identifica el SHA de producto auditado `1c9ef5a`. La correccion del hallazgo original consistia en fijar el SHA vigente.

Ademas, `git diff --check c368db8..1c9ef5a` reporta espacios finales en:

- `audit/R6_CAPABILITY_STATUS.md:3`
- `audit/R6_QA_FIX.md:3`

No afecta la ejecucion, pero deja incompleta la trazabilidad reproducible del checkpoint.

## Regresiones y limites

- Se conservan los 59 IDs del catalogo.
- La regresion D0 permanece en core, exportacion tipada, almacenamiento y generacion.
- No se repitio la suite 164/164; ese resultado es DS-00 reportado.
- No hay evidencia nueva del timeout de `storage.js` en Deska.
- No hay evidencia nueva de persistencia o recuperacion nativa tras cerrar el panel.
- No hay evidencia de vision real, transcripcion manuscrita ni borrado fisico.

## Veredicto

**GO tecnico local para `1c9ef5a`: R6-QA-01 a R6-QA-08 quedaron cubiertos en implementacion y pruebas automatizadas reportadas.**

**NO-GO para cierre formal de R6:** permanece abierto R6-QA-09 y debe endurecerse R6-QA-01 para descartar `teacherCorrections` provenientes del agente. Tambien siguen **BLOCKED** runtime nativo, vision real y borrado fisico.

## Confirmacion de write set

Esta reauditoria agrega unicamente `audit/R6_QA_RECHECK.md`. No modifica produccion, contratos, skills, PLAN.md ni capturas.
