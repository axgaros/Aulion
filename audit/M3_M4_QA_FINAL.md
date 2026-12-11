# Aulion - QA final de cierre M3/M4

**Fecha:** 2026-12-11

**Auditor:** DS-04, QA independiente

**Worktree:** `C:\Users\axelg\.codex\worktrees\7b44\Aulion`

**Commit auditado:** `d58219f88043dab48532216986b4f9df4805255b` (`feat:close-m3-m4-and-harden-storage`)

**Entorno:** Node.js `v24.11.1`, Windows, Microsoft Edge headless `158.0.4370.61`

**Restricciones respetadas:** no se uso Computer Use, no se abrio ni controlo Deska, no se simulo una tarea docente como runtime real y no se hizo push. La auditoria no modifico produccion; solo agrega este informe.

## Resultado ejecutivo

| Gate | Estado | Base observable |
|---|---|---|
| M1 automatizado | **PASS** | `node scripts/check-m1.mjs`: manifiesto, sintaxis del spike, curriculo, fixture y evidencia historica PASS. |
| M2 contrato congelado | **PASS** | `node scripts/check-m2.mjs`: contrato revision 3, tres acciones, nueve estados, D0 y casos negativos PASS. |
| M3 | **PASS con riesgo residual bajo** | 49/49 unitarias, checker M3, panel headless, frontera humana y evidencia manual del propietario coherentes. |
| M4 | **PASS** | Exportadores headless 4/4 y 0/4, reinicio, ficha sin clave, clave, cero red y tres artefactos manuales byte-identicos al renderizador actual. |
| Regresion Node | **PASS** | 49/49 unitarias, checkers M1-M3, 16 archivos con `node --check`, manifiestos parseables y contratos sin cambios posteriores al congelamiento. |
| Inicio de M5 | **PASS** | El P0 tiene pruebas automatizadas y evidencia manual suficiente para iniciar ampliaciones dirigidas sin cambiar el contrato congelado. |

No se declara una nueva ejecucion real de Deska posterior al fix de timeout. Esa limitacion queda registrada como riesgo residual y no invalida la trayectoria real ya observada ni la correccion cubierta por regresion.

## Autoridad y alcance revisado

Se leyeron completos antes de escribir este informe:

- `AGENTS.md`
- `PLAN.md`
- `AULION_ROADMAP_DESKATHON.md`
- `contracts/P0_INTERFACES.md`
- `contracts/p0.contract.json`
- `audit/M3_M4_MANUAL.md`
- `audit/M3_QA_RECHECK.md`
- `audit/M4_BUILD.md`
- `audit/M3_BUILD.md`, como evidencia complementaria

El arbol del worktree estaba limpio al comenzar. `HEAD` resolvio exactamente a `d58219f88043dab48532216986b4f9df4805255b`, en detached HEAD.

## Comandos y salidas reales

### Suite unitaria obligatoria

```text
PS> node --test tests/unit/*.test.mjs

tests 49
suites 0
pass 49
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 197.9338
```

La salida incluye las pruebas nuevas:

```text
PASS persisted attempts are validated element by element
PASS storage confirms a durable write when set does not settle
PASS storage fails quickly when neither write nor confirmation settles
```

### Checkers M1-M3

```text
PS> node scripts/check-m1.mjs

manifest: PASS
spikeSyntax: PASS
curriculum: PASS
fixture: PASS
questions: 4
totalPoints: 4
runtimeEvidence: PASS in audit/M1_DESKTOP.md (Deska Desktop 2.10.0)
```

```text
PS> node scripts/check-m2.mjs

contract: PASS
actions: get_activity_status, get_teacher_context, submit_activity
states: 9
d0Reference: aulion-sep-f5-q5-fracciones-equivalentes
segments: 4
segmentMinutes: 30
questions: 4
totalPoints: 4
negativeContractCases: 3
m2Gate: PASS
```

```text
PS> node scripts/check-m3.mjs

manifest: PASS
sdkOrder: PASS
actions: get_teacher_context, submit_activity, get_activity_status
handlerBeforeReady: PASS
semanticValidation: PASS
offlineExports: PASS
uiSafety: PASS
m3StaticGate: PASS
desktopRuntime: MANUAL_OPERATION_REQUIRED
```

`desktopRuntime: MANUAL_OPERATION_REQUIRED` es intencional: esta auditoria no ejecuta Deska. La interaccion Desktop se contrasta con la evidencia manual del propietario.

### Sintaxis, manifiestos y contratos

```text
node_check_files=16
node_check_failed=0

json_parse=PASS
panel_actions=3
contract_revision=3
```

La comparacion del contrato congelado contra el commit de congelamiento no encontro cambios:

```text
PS> git diff --exit-code d74034b..HEAD -- contracts/P0_INTERFACES.md contracts/p0.contract.json

exit 0
```

El unico commit que toca los dos contratos P0 sigue siendo:

```text
d74034b feat:freeze-m2-p0-contract
```

### Panel compuesto en navegador headless

```text
PS> node scripts/check-panel-browser.mjs

mount: PASS
listenerBeforeReady: PASS
contextAction: PASS
submitAction: PASS
humanApprovalBoundary: PASS
sdkFileSave: PASS
responsive 360: overflow 0
responsive 600: overflow 0
responsive 900: overflow 0
browserExceptions: 0
externalRequests: 0
panelBrowserGate: PASS
```

Esto aporta evidencia DOM real del panel con un SDK simulado. No se presenta como carga o tarea real de Deska.

### Exportadores en navegador headless

```text
PS> node scripts/check-export-browser.mjs

activity: PASS
correctAnswers: Resultado: 4 de 4 respuestas correctas. Contestadas: 4.
wrongAnswers: Resultado: 0 de 4 respuestas correctas. Contestadas: 4.
reset: PASS
worksheetWithoutKey: PASS
answerKey: PASS
offlineNetworkRequests: 0
browser: Microsoft Edge headless 158.0.4370.61
exportBrowserGate: PASS
```

## Revision del timeout de storage

`panel/js/storage.js` define:

```text
DEFAULT_WRITE_TIMEOUT_MS = 2000
DEFAULT_CONFIRM_TIMEOUT_MS = 3000
```

`saveState` espera `storage.set`. Si esa promesa no termina en 2 segundos, ejecuta una lectura de vuelta de `aulion.p0`, compara el valor observado con el valor enviado mediante serializacion JSON y solo resuelve si coinciden. Si la lectura tampoco termina en 3 segundos, rechaza el guardado. El camino por defecto queda acotado a 5 segundos mas el costo local de comparacion, por debajo del limite de 30 segundos del host.

Las pruebas unitarias cubren el caso con timeouts reducidos. Para comprobar los valores por defecto se ejecuto una sonda Node independiente:

```json
{"confirmedMs":2010,"confirmed":{"revision":"r1","state":"VALIDATED"},"confirmedUnder30s":true,"failedMs":5021,"failedUnder30s":true,"error":"storage.get confirmation did not settle within 3000 ms"}
```

Interpretacion:

- El `set` no resuelto fue confirmado mediante `get` y el handler puede responder.
- Sin escritura ni lectura resolubles, el fallo se produce alrededor de 5 segundos.
- La lectura de vuelta confirma el objeto completo enviado, no solo que exista una clave.
- La cola de escritura sigue serializando tareas dentro de una instancia.

## Contratos, acciones y aprobacion humana

| Verificacion | Estado | Evidencia |
|---|---|---|
| Contrato inmutable | **PASS** | `diff --exit-code d74034b..HEAD -- contracts/*` termino en 0. |
| Acciones MCP | **PASS** | Manifiesto y contrato exponen solo `get_teacher_context`, `submit_activity` y `get_activity_status`. |
| Listener antes de `ready` | **PASS** | Checker M3 y panel headless. |
| Aprobacion exclusivamente humana | **PASS** | Ningun handler MCP aprueba; el puerto `onApprove` y el control humano aplican la transicion. |
| Exportacion solo tras aprobacion | **PASS** | `transitionToExported` exige `APPROVED`, revision actual y coincidencias de revision aprobada/propuesta. |
| Cancelacion de guardado | **PASS** | Una cancelacion no invoca la transicion a `EXPORTED`. |
| Estados | **PASS** | Contrato mantiene nueve estados; pruebas cubren `INVALID`, `VALIDATED`, `APPROVED`, `EXPORTED`, idempotencia y revisiones obsoletas. |
| Persistencia | **PASS** | Reapertura con storage fake recupera revision y estado; la evidencia manual registra cierre y reapertura reales en Deska. |

## Coherencia de la evidencia manual

`audit/M3_M4_MANUAL.md` registra:

- Deska Desktop 2.10.0 y OpenCode 2.5.1 con DeepSeek Flash;
- llamadas reales a las tres acciones;
- persistencia de `SYN-F5-FRAC-001-A1` en `r1/VALIDATED`;
- aprobacion humana y tres guardados;
- HTML 4/4 y 0/4, reinicio, ficha, clave, impresion y reapertura;
- timeouts previos al fix con lecturas posteriores que confirmaron el estado durable.

El repo principal referenciado por la evidencia (`C:\Users\axelg\Documents\Aulion`) estaba limpio y en el mismo `HEAD` auditado. Su historial contiene checkpoints de Deska entre `01:04:43` y `01:08:54`, coherentes con la ventana de acciones descrita. Los tres archivos exportados se escribieron a las `01:13` y el commit de cierre se creo a las `01:28:39`.

Los archivos conservados en `.salidas-local` coinciden byte a byte con la salida determinista de los renderizadores actuales para el fixture D0 aprobado:

| Archivo | Bytes | SHA-256 | Comparacion |
|---|---:|---|---|
| `aulion-r1-actividad.html` | 12,914 | `25BF952D547214393AB1211037B0B6D9FEAA8EF3770231377B55D5DCDE87A624` | Identico |
| `aulion-r1-ficha.html` | 7,993 | `E8E5398712BD1AE5767FC61D0BADC013ABE32D0EDEAD3891C8FD6735906FB728` | Identico |
| `aulion-r1-clave.html` | 7,241 | `95F465AB03E04D4B86BEE0C9BC818705B3F158E4F615A3BBEB36E933D36CD26E` | Identico |

Esto verifica que los artefactos conservados no son contenido ajeno ni una salida desactualizada. No sustituye una nueva interaccion visual en Deska.

## Hallazgos y riesgos residuales

### QA-M34-R01 - BAJA - El fix de timeout no se reprodujo de nuevo en Deska despues del commit

**Estado:** riesgo residual no bloqueante.

La evidencia manual demuestra que el timeout ocurrio en Deska antes del fix y que la escritura era durable. El commit posterior agrega la confirmacion por lectura de vuelta. Su comportamiento esta cubierto por pruebas unitarias y una sonda con los timeouts por defecto, pero no existe una nueva llamada `submit_activity` real posterior a `d58219f`.

**Impacto:** bajo. El fallo original no perdio datos, el estado fue recuperable, el fix respeta el limite del host y la logica de confirmacion esta probada. Antes de una entrega con mas margen conviene repetir una sola llamada real en Deska y conservar la respuesta exitosa.

### QA-M34-R02 - BAJA - La evidencia manual conserva copias, no los originales escritos inicialmente por Deska

**Estado:** cerrado para esta auditoria.

Los archivos en `.salidas-local` coinciden byte a byte con el renderizador actual y sus tamanos coinciden con el informe. No quedan los originales de `panel/` para repetir la comparacion original; la igualdad con la salida actual es una comprobacion mas fuerte de contenido.

### Observacion documental

`git diff --check HEAD^ HEAD` reporta espacios finales deliberados en las lineas de metadata Markdown de `audit/M3_M4_MANUAL.md`. No afecta codigo, runtime ni gates y no se modifica produccion durante esta auditoria.

## Decision por gate

| Gate | Decision | Justificacion |
|---|---|---|
| M1 | **PASS** | Checker reproducible sin fallos. |
| M2 | **PASS** | Contrato congelado, sin cambios y verificado por checker. |
| M3 | **PASS** | Acciones, validacion, aprobacion humana y persistencia tienen evidencia manual; regresion y panel headless PASS. Riesgo residual bajo por no repetir el fix en Deska. |
| M4 | **PASS** | Exportadores headless PASS y artefactos reales coinciden byte a byte con el renderizador actual. |
| M5 | **PASS para iniciar** | D0 esta estable y el contrato P0 congelado permanece intacto. Cada ampliacion debe pasar pruebas propias y conservar esta regresion. |

## Conclusion

No se encontraron hallazgos bloqueantes. M3 y M4 quedan cerrados en el corte auditado con el riesgo residual documentado. M5 puede iniciar sobre el contrato P0 actual, sin presentar U01-U45/I01-I14 como terminados y sin reducir el catalogo aprobado.
