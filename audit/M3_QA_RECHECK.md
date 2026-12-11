# Aulion - segunda pasada QA de M3

**Fecha:** 2026-12-11

**Auditor:** DS-04, QA independiente

**Worktree:** `C:\Users\axelg\.codex\worktrees\0e6e\Aulion`

**Commit auditado:** `5f2eb119f4aae459a2562c53400d9a5686350488` (`fix:address-m3-qa-findings`)

**Entorno:** Node.js `v24.11.1`, Windows, sin Computer Use, sin ejecutar Deska Desktop y sin presentar clientes simulados como runtime real.

## Resultado ejecutivo

| Corte | Estado | Base |
|---|---|---|
| QA-M3-01 | **PASS** | El intento invalido actual `r2` se muestra separado del ultimo material valido `r1`; la aprobacion permanece deshabilitada en `INVALID`. |
| QA-M3-02 | **PASS** | Una reentrega en vuelo del mismo `callId` ejecuta el handler una vez y produce una respuesta. |
| QA-M3-03 | **PASS para el caso reportado** | Un estado persistido sin `stateVersion` ni estructura se copia a recovery, se reemplaza por una solicitud segura y muestra advertencia. |
| QA-M3-04 | **PASS** | La evidencia identifica el commit de composicion `a8175d5` y mantiene el runtime Desktop como operacion manual. |
| Regresion Node solicitada | **PASS** | 46/46 unitarias, checkers M1-M3, sintaxis de 14 archivos y pruebas dirigidas. |
| Gate Node | **PASS** | El gate automatizado solicitado queda PASS; permanece un riesgo residual bajo de validacion profunda de storage, sin bloqueo para este corte. |
| Gate Desktop M3 | **BLOCKED** | Requiere carga, acciones, persistencia, archivos y UI en Deska Desktop 2.10.0 por el propietario. |

No se declara PASS de runtime Desktop. Los clientes usados por las pruebas Node verifican composicion, contratos y efectos locales simulados; no demuestran que Deska cargue este paquete ni que una tarea real ejecute las acciones.

## Autoridad y alcance

Se leyeron completos, antes de editar la auditoria:

- `AGENTS.md`
- `PLAN.md`
- `AULION_ROADMAP_DESKATHON.md`
- `contracts/p0.contract.json`
- `contracts/P0_INTERFACES.md`
- `audit/M3_QA.md`
- `audit/M3_FIX.md`
- `audit/M3_BUILD.md`, como evidencia complementaria de M3

La revision fue de solo lectura sobre produccion. No se uso Computer Use, no se controlo ninguna aplicacion grafica y no se ejecuto Deska.

## Comandos y salida real

### Suite obligatoria

```text
PS> node --test tests/unit/*.test.mjs

tests 46
suites 0
pass 46
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 138.259
```

### Reproduccion dirigida de los casos corregidos

```text
PS> node --test --test-name-pattern="an invalid attempt displays|duplicate in-flight|incomplete persisted state" tests/unit/app.test.mjs tests/unit/deska-adapter.test.mjs

PASS incomplete persisted state is recovered without silent loss
PASS an invalid attempt displays the last valid proposal revision separately
PASS duplicate in-flight callId does not run a handler twice
tests 3
pass 3
fail 0
duration_ms 92.392
```

### Checkers M1-M3

```text
PS> node scripts/check-m1.mjs

{
  "manifest": "PASS",
  "spikeSyntax": "PASS",
  "curriculum": "PASS",
  "fixture": "PASS",
  "questions": 4,
  "totalPoints": 4,
  "runtimeEvidence": "PASS in audit/M1_DESKTOP.md (Deska Desktop 2.10.0)"
}
```

La referencia a runtime de M1 es evidencia historica del spike; no sustituye la prueba Desktop de M3.

```text
PS> node scripts/check-m2.mjs

{
  "contract": "PASS",
  "actions": [
    "get_activity_status",
    "get_teacher_context",
    "submit_activity"
  ],
  "states": 9,
  "d0Reference": "aulion-sep-f5-q5-fracciones-equivalentes",
  "segments": 4,
  "segmentMinutes": 30,
  "questions": 4,
  "totalPoints": 4,
  "negativeContractCases": 3,
  "m2Gate": "PASS"
}
```

```text
PS> node scripts/check-m3.mjs

{
  "manifest": "PASS",
  "sdkOrder": "PASS",
  "actions": [
    "get_teacher_context",
    "submit_activity",
    "get_activity_status"
  ],
  "handlerBeforeReady": "PASS",
  "semanticValidation": "PASS",
  "offlineExports": "PASS",
  "uiSafety": "PASS",
  "m3StaticGate": "PASS",
  "desktopRuntime": "MANUAL_OPERATION_REQUIRED"
}
```

### Sintaxis y manifiestos

Se ejecuto `node --check` sobre todos los JS de `panel/`, `panel/js/`, los scripts `.mjs` y las pruebas unitarias:

```text
node --check: PASS (14 files)
```

```text
PS> <parsear panel/panel.json y contracts/p0.contract.json con ConvertFrom-Json>

JSON parse: PASS (panel.json, p0.contract.json)
```

### Persistencia, cancelacion y reapertura simulada

Sonda Node sobre `createAulionApp` con storage y files fake compartidos, sin ejecutar Deska:

```text
{"cancelled":true,"afterCancelState":"APPROVED","exported":true,"afterExportState":"EXPORTED","reloadedState":"EXPORTED","reloadedRevision":"r1","reloadedTitle":"Fracciones equivalentes: comparar para decidir"}
```

Interpretacion: una cancelacion no marca `EXPORTED`; un guardado confirmado si lo hace; una nueva composicion recupera la revision exportada desde el mismo storage. Esto es una prueba de persistencia del adaptador, no de persistencia del host real.

### Sonda adversarial adicional de storage

Entrada persistida:

```json
{
  "stateVersion": 1,
  "requestId": "D0-SYN-F5-FRAC-001",
  "context": { "reference": {} },
  "attempts": [null],
  "revision": "r1",
  "state": "PROPOSED",
  "proposal": {}
}
```

Salida:

```text
{"loadedState":"PROPOSED","recoveryWrites":0,"response":{"ok":false,"error":"internal_error"}}
```

Esta sonda motiva el hallazgo residual QA-M3-R01, separado del caso original QA-M3-03.

## Verificacion de QA-M3-01 a QA-M3-04

| ID | Resultado | Evidencia |
|---|---|---|
| QA-M3-01 | **PASS** | `panel/app.js:83-99` separa `proposalRevision` del `revision` actual; `panel/js/ui.js:553-568` rotula el ultimo material valido y el intento actual; la prueba dirigida observa `state=INVALID`, `revision=r2`, `proposalRevision=r1`. |
| QA-M3-02 | **PASS** | `panel/js/deska-adapter.js:76-77,113-142` mantiene conjuntos de llamadas respondidas y en vuelo antes de invocar el handler; la prueba dirigida observa `handlerRuns=1` y una respuesta. |
| QA-M3-03 | **PASS en el caso reportado** | `panel/app.js:144-171` exige `stateVersion`, solicitud, contexto/referencia, lista de intentos, revision, estado y presencia de `proposal`; un estado incompatible se copia a `aulion.p0.recovery` y genera `state_recovered`. La prueba dirigida recupera `REQUESTED` y conserva una copia. |
| QA-M3-04 | **PASS** | `audit/M3_BUILD.md:14` registra DS-00 composicion con `a8175d5`; ya no aparece `Pendiente de commit`. `PLAN.md:48` registra M3-FIX y `audit/M3_FIX.md` registra las correcciones. El bloqueo Desktop continua visible. |

## Matriz de regresion

| ID | Verificacion | Estado | Evidencia |
|---|---|---|---|
| R01 | Manifiesto P0 exacto | PASS | `panel/panel.json`: schema 1, `aulion`, version `0.1.0`, SDK 8, permisos `["agent"]`, red vacia y entrada `index.html`. |
| R02 | Tres acciones exactas | PASS | El manifiesto expone solo `get_teacher_context`, `submit_activity` y `get_activity_status`; la prueba compara kind, descripcion, input y output con el contrato. |
| R03 | Una sola definicion P0 | PASS | Solo existen `panel/panel.json` y el spike aislado `spikes/desk-checklist/panel.json`; no hay un segundo manifiesto P0 contradictorio. |
| R04 | Listener antes de `ready` | PASS | `panel/app.js:256-257` registra acciones antes de `await deska.ready()`; la prueba comprueba que el listener existe durante `ready` y que solo hay una suscripcion. |
| R05 | Respuesta unica e idempotencia del evento | PASS | Un `callId` normal produce una respuesta; una reentrega en vuelo no ejecuta otra vez el handler. |
| R06 | Storage y recovery | PASS con residual bajo | Lecturas/escrituras usan `aulion.p0`; recovery usa `aulion.p0.recovery`; el caso QA-M3-03 pasa. Ver QA-M3-R01 para validacion profunda. |
| R07 | Cola de escrituras | PASS | La prueba unitaria mantiene `maxActive=1` y orden `first-start`, `first-end`, `second-start`, `second-end`. |
| R08 | Aprobacion solo humana | PASS | Ningun handler MCP expone aprobacion/exportacion; core solo aprueba `VALIDATED` de la revision actual; UI habilita aprobacion solo en `VALIDATED`. |
| R09 | Intento valido no aprobado | PASS | El flujo responde `ok:true`, revision `r1`, y conserva `approvedRevision=null` hasta llamar al puerto humano `onApprove`. |
| R10 | Estado invalido posterior | PASS | Un titulo con espacios queda `INVALID`, revision `r2`; `r1` permanece como ultimo material valido y el snapshot no lo etiqueta como `r2`. |
| R11 | Idempotencia y conflictos | PASS | Las pruebas cubren mismo contenido/misma revision, `attempt_conflict` para contenido distinto y `stale_revision` sin mutar el estado. |
| R12 | Exportadores offline | PASS | Los tres documentos son deterministas, autocontenidos, declaran `connect-src 'none'`, incluyen impresion y no contienen URL, hoja o script externo. |
| R13 | Separacion ficha/clave | PASS | La ficha no contiene respuestas ni explicaciones; la clave separada coincide con las cuatro respuestas del fixture. |
| R14 | Escapado de contenido no confiable | PASS | Texto con HTML, atributos y scripts manipulados se escapa; el renderizador fijo no interpreta HTML del agente. |
| R15 | UI segura | PASS estatico/Node | `ui.js` usa creacion de nodos, `textContent`, `append` y `replaceChildren`; no contiene `innerHTML` ni clientes de red. |
| R16 | Cancelacion de archivo | PASS Node | El puerto devuelve cancelacion, no llama a `transitionToExported` y mantiene `APPROVED`. |
| R17 | Reapertura del estado | PASS Node | La nueva composicion con el mismo storage recupera `EXPORTED`, `r1` y el titulo esperado. |
| R18 | Oferta de agente aislada | PASS | `buildOffer` produce texto sin iniciar tarea y `prepareAgentOffer` solo llama `agent.offer`; el acceso a `agent.start` no ocurre. |
| R19 | UI visual, temas y responsive | BLOCKED | Requiere operacion manual en Deska o navegador real; no se uso Computer Use ni navegador. |
| R20 | Runtime Desktop M3 | BLOCKED | No se demuestra carga del panel, tarea real, panel oculto, permisos del host ni dialogo real de archivos. |

## Hallazgo residual

### QA-M3-R01 - BAJA - La validacion de storage sigue siendo superficial para elementos de `attempts`

**Estado:** **FAIL (baja, no bloqueante para el gate Node solicitado)**

`panel/app.js:144-152` valida que `attempts` sea un arreglo y que los campos principales tengan el tipo esperado, pero no valida los elementos del arreglo ni la coherencia entre `state`, `proposal`, `proposalRevision`, `lastValidRevision`, `approvedRevision` y `exportedRevision`.

Por ello, un objeto que declare `stateVersion: 1` y los campos principales, pero contenga `attempts: [null]`, se considera recuperable. `attemptFor` intenta leer `item.attemptId`, el adaptador captura la excepcion y el agente recibe `internal_error`; no se escribe recovery.

**Impacto:** bajo. El flujo normal de la version actual no escribe ese valor y los estados anteriores sin `stateVersion` ya se recuperan. El caso requiere storage local previamente truncado, alterado o incoherente que aun conserve los campos principales.

**Correccion futura sugerida:** validar cada intento y las invariantes de revision/propuesta antes de aceptar el estado; ante cualquier incoherencia, usar la misma ruta observable de recovery. No se modifico produccion durante esta auditoria.

## Limites del gate Desktop

| Prueba | Estado | Razon |
|---|---|---|
| DSK01 carga de `panel/` en Deska real | BLOCKED | No autorizado Computer Use y no se ejecuto Desktop. |
| DSK02 agente real ejecuta las tres acciones | BLOCKED | No se ejecuto una tarea real ni se simulo como runtime. |
| DSK03 panel cerrado e instancia oculta | BLOCKED | La composicion Node no demuestra el ciclo del host. |
| DSK04 permisos y errores de schema del host | BLOCKED | Solo se verifico la validacion local. |
| DSK05 persistencia real al cerrar y reabrir | BLOCKED | Solo existe recuperacion con storage fake. |
| EXP01 dialogos reales de archivo y cancelacion | BLOCKED | `deska.files.save` solo se probo con fake. |
| EXP02 HTML offline en navegador real | BLOCKED | Se verifico el contenido, no la interaccion visual. |
| UX01/UX02 usuario no tecnico, temas y responsive | BLOCKED | Requieren operacion manual. |

## Conclusion

- Los cuatro hallazgos corregidos QA-M3-01 a QA-M3-04 quedan cerrados en sus reproducciones solicitadas.
- El gate Node de regresion solicitado queda **PASS**.
- Queda un riesgo residual bajo de validacion profunda de storage, QA-M3-R01.
- El gate Desktop M3 permanece **BLOCKED** hasta la operacion manual del propietario en Deska Desktop 2.10.0.
