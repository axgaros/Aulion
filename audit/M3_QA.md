# Aulion - auditoria independiente M3

**Fecha:** 2026-12-11

**Auditor:** DS-04, QA independiente

**Worktree:** `C:\Users\axelg\.codex\worktrees\e591\Aulion`

**Commit auditado:** `a8175d5c3127e7116707bea8982c7a82f402736c` (`feat:compose-m3-vertical-slice`)

**Entorno:** Node.js `v24.11.1`, Windows, sin Computer Use ni ejecucion de Deska Desktop.

## Resultado ejecutivo

| Corte | Estado | Base |
|---|---|---|
| M3 Node/estatico | **PASS** | 43/43 unitarias, checkers M1-M3 y sintaxis de 11 modulos/scripts. |
| Integracion limpia del HEAD | **FAIL** | Hallazgos QA-M3-01 a QA-M3-03; ninguno autoriza aprobacion o exportacion por el agente. |
| M3 en Deska Desktop | **BLOCKED** | La operacion grafica esta prohibida para DS-04 y no se ejecuto ni se simulo como runtime real. |
| Gate final M3 | **FAIL/BLOCKED** | Requiere resolver o aceptar formalmente los hallazgos y completar la operacion manual del propietario. |

La evidencia historica M1 demuestra que Deska Desktop 2.10.0 puede ejecutar el spike, pero no demuestra que este paquete M3 cargue, atienda las tres acciones ni persista al reabrir. Esas filas permanecen BLOCKED.

## Autoridad revisada

Se leyeron completos `AGENTS.md`, `PLAN.md`, `AULION_ROADMAP_DESKATHON.md`, `contracts/P0_INTERFACES.md`, `contracts/p0.contract.json`, `audit/M1_DESKTOP.md` y `audit/M3_BUILD.md`, antes de editar esta auditoria.

## Comandos y salida real

| Comando | Estado | Evidencia resumida |
|---|---|---|
| `node --test tests/unit/*.test.mjs` | PASS | `tests 43`, `pass 43`, `fail 0`, `duration_ms 124.0059`. |
| `node scripts/check-m1.mjs` | PASS | Manifiesto, sintaxis del spike, curriculo y fixture PASS; runtime se reporta desde la evidencia documental M1. |
| `node scripts/check-m2.mjs` | PASS | Contrato, tres acciones, nueve estados, D0, 4 preguntas, 4 puntos y `m2Gate: PASS`. |
| `node scripts/check-m3.mjs` | PASS | `m3StaticGate: PASS`; `desktopRuntime: MANUAL_OPERATION_REQUIRED`. |
| `node --check` sobre 7 modulos de `panel/` | PASS | `node --check: PASS (7 files)`. |
| `node --check` sobre 7 `panel/*.js` y 4 `scripts/*.mjs` | PASS | `node --check panel+scripts: PASS (11 files)`. |
| Comparacion independiente manifiesto/contrato | PASS | `exact: true`; IDs, version, SDK, nombres, kind, descripcion, input y output coinciden. |

No hay una segunda definicion P0 en el repositorio. El unico otro `panel.json` es el spike de M1 en `spikes/desk-checklist/` y declara solamente `add_item` y `read_items`; no es otro contrato P0.

## Matriz de auditoria

| ID | Verificacion | Estado | Evidencia |
|---|---|---|---|
| QA-M3-C01 | Contrato/manifest exacto | PASS | `panel.json`: schema 1, `aulion`, `0.1.0`, SDK 8, permisos `["agent"]`, `network: []`, entrada `index.html`; acciones y esquemas iguales a `contracts/p0.contract.json`. |
| QA-M3-C02 | Listener antes de `ready` | PASS | `panel/app.js:221-222` registra las acciones antes de `await deska.ready()`; el cliente simulado observa el listener disponible en `ready()`. |
| QA-M3-C03 | Respuesta unica en llamadas normales | PASS | Un `callId` normal produce una sola llamada a `deska.agent.respond`. |
| QA-M3-C04 | Entrega duplicada del mismo evento | **FAIL (baja)** | QA-M3-02: el handler corre dos veces; solo la segunda respuesta se rechaza. |
| QA-M3-C05 | Storage exacto | PASS | `STORAGE_KEY` y todas las lecturas/escrituras usan `aulion.p0`; no se observaron claves alternativas. |
| QA-M3-C06 | Persistencia simulada al recrear la app | PASS | Con el mismo storage falso, el segundo montaje recupero `VALIDATED`, `r1`, 1 intento. |
| QA-M3-C07 | Estado persistido malformado | **FAIL (baja)** | QA-M3-03: un objeto con el `requestId` correcto pero sin estructura se acepta; `get_activity_status` responde `internal_error`. |
| QA-M3-C08 | Agente no inicia tarea | PASS | `panel/app.js`, `index.html` y `ui.js` no llaman `agent.offer` ni `agent.start`; el agente solo cuenta con las tres acciones congeladas. |
| QA-M3-C09 | Oferta de agente compuesta en la app | **NO DEMOSTRADO** | `agent.js` prueba `agent.offer` de forma aislada, pero `prepareAgentOffer` no se importa ni llama desde la app/UI. No puede reportarse como flujo ejecutable M3. |
| QA-M3-C10 | Aprobacion solo humana | PASS | Los handlers MCP no exponen aprobacion ni exportacion; `onApprove` y los tres guardados son puertos de UI. Core y exportador rechazan revisiones no aprobadas. |
| QA-M3-C11 | Intento valido no aprueba | PASS | `submit_activity` termina en `VALIDATED`, revision `r1`, con `approvedRevision: null`; la UI habilita aprobacion solo en `VALIDATED`. |
| QA-M3-C12 | Invalidez educativa | PASS | Un titulo `trim()` vacio responde `ok:true` como intento registrado, queda `INVALID`, produce `required_nonempty` y conserva el ultimo valido. |
| QA-M3-C13 | Idempotencia y conflicto | PASS | Mismo `attemptId` y contenido devuelve la misma revision sin mutar; contenido distinto devuelve `attempt_conflict`; revision obsoleta devuelve `stale_revision`. |
| QA-M3-C14 | Presentacion de intento invalido posterior | **FAIL (media)** | QA-M3-01: la UI muestra la propuesta valida anterior como si fuera la revision invalida actual. |
| QA-M3-C15 | Exportadores offline | PASS | Los tres HTML son deterministas, autocontenidos, incluyen `connect-src 'none'`, impresion y una plantilla fija; la ficha excluye la clave. |
| QA-M3-C16 | Escapado de contenido no confiable | PASS | HTML, atributos y textos manipulados se insertan escapados; no se genera codigo a partir del agente. |
| QA-M3-C17 | UI sin `innerHTML` ni red | PASS | `ui.js` usa creacion de nodos, `textContent`, `append` y `replaceChildren`; no aparece `innerHTML`, fetch, XHR, WebSocket, EventSource, localStorage ni IndexedDB. |
| QA-M3-C18 | Composicion y guardado | PASS (Node) / BLOCKED (runtime) | La composicion simulada recorre contexto, submit, status, aprobacion, guardado y estado `EXPORTED`; no se ejecuto Deska ni el dialogo real de archivos. |
| QA-M3-C19 | Errores de integracion | **FAIL (baja)** | Duplicacion de evento y storage incompleto carecen de defensa suficiente; ver hallazgos. |

## Hallazgos

### QA-M3-01 - MEDIA - La UI etiqueta material valido anterior con la revision invalida actual

**Reproduccion:** crear la app con el cliente simulado, enviar `examples/proposal-syn-f5-frac-001.json`, enviar despues un intento con `attemptId=QA-A2`, `baseRevision=r1` y `title="   "`, y leer el snapshot.

Salida observada:

```json
{
  "state": "INVALID",
  "revision": "r2",
  "shownTitle": "Fracciones equivalentes: comparar para decidir",
  "shownProposalRevision": "r1",
  "lastValidRevision": "r1",
  "invalidTitle": "   "
}
```

La app conserva correctamente el ultimo material valido `r1`, pero el snapshot expone como revision actual `r2`. `panel/js/ui.js:545-547` y `panel/js/ui.js:685-687` etiquetan la propuesta visible con `view.revision`, por lo que el docente ve contenido `r1` junto a diagnosticos y etiqueta `r2`. La aprobacion permanece deshabilitada, por lo que este defecto no permite aprobar material equivocado; afecta la integridad de la revision y la correccion dirigida.

**Dueno:** DS-03 para la presentacion; DS-00 para decidir el campo de composicion que distingue revision actual, propuesta mostrada e intento invalido.

**Correccion esperada:** rotular explicitamente "ultimo material valido `r1`" y separar o identificar el intento invalido `r2`; no reutilizar una sola revision para ambos.

### QA-M3-02 - BAJA - Un evento duplicado ejecuta el handler antes de detectar la respuesta repetida

**Reproduccion:** registrar un handler que incrementa un contador y emitir dos veces el mismo evento `{callId:"dup",action:"get_teacher_context",input:{}}`.

Salida observada:

```json
{
  "handlerRuns": 2,
  "responses": 1,
  "second": "call dup has already been answered"
}
```

`panel/js/deska-adapter.js:103-130` ejecuta primero el handler y llama a `respond` al final; la proteccion de `callId` esta en `respond` (`panel/js/deska-adapter.js:89-93`). Se cumple "una respuesta", pero una reentrega del host puede duplicar efectos del handler y generar un rechazo de promesa no controlado. La idempotencia de `submit_activity` reduce el dano en el flujo D0, pero no protege cualquier handler futuro.

**Dueno:** DS-01.

**Correccion esperada:** reservar el `callId` antes de ejecutar el handler o mantener un conjunto de llamadas en vuelo, sin cambiar el contrato de respuesta.

### QA-M3-03 - BAJA - Storage incompleto se acepta como estado valido

**Reproduccion:** iniciar la app con storage que devuelve `{ "requestId": "D0-SYN-F5-FRAC-001", "state": "VALIDATED" }` y llamar `get_activity_status` para un intento.

Salida observada:

```json
{
  "portsState": "VALIDATED",
  "response": {
    "id": "bad-storage",
    "payload": {
      "ok": false,
      "error": "internal_error"
    }
  }
}
```

`panel/app.js:128-139` valida solamente que `requestId` coincida y reutiliza el objeto entero. `attemptFor` luego asume que `state.attempts` es una lista. Un dato local obsoleto o truncado deja la app en un estado aparentemente valido pero no operable y no existe recuperacion/migracion visible.

**Dueno:** DS-01 para storage/adaptador; DS-00 para la politica de migracion o reinicio seguro.

**Correccion esperada:** versionar y validar la estructura minima del estado persistido; ante estado incompatible, iniciar un estado nuevo de forma explicita y observable. No borrar datos del usuario en silencio.

### QA-M3-04 - BAJA - Evidencia M3 desactualizada

`audit/M3_BUILD.md` aun indica que la composicion DS-00 esta "Pendiente de commit", aunque el HEAD auditado `a8175d5` ya contiene `panel/app.js`, `tests/unit/app.test.mjs` y `scripts/check-m3.mjs`.

**Dueno:** DS-00.

## Limites de M1 frente a M3

| Prueba de aceptacion | Estado M3 | Razon |
|---|---|---|
| DSK01 carga de `panel/` en Deska real | BLOCKED | No autorizado ejecutar Desktop; el checker solo valida el manifiesto. |
| DSK02 agente real ejecuta las tres acciones | BLOCKED | No se ejecuto una tarea real ni se simulo como tal. |
| DSK03 panel cerrado e instancia oculta | BLOCKED | Sin runtime M3. La evidencia M1 pertenece al spike distinto. |
| DSK04 permisos/parametros en Deska real | BLOCKED | Validacion semantica local PASS; rechazo/permiso del host no reverificado. |
| DSK05 cierre, reapertura y persistencia real | BLOCKED | Recarga simulada PASS; storage host real no verificada. |
| EDU04 bucle real con agente | BLOCKED | Core de invalido/status PASS; agente real no ejecutado. |
| EXP01 archivo real de revision aprobada | BLOCKED | `deska.files.save` simulado PASS; escritura/cancelacion real no probada. |
| EXP02 abrir HTML sin red, responder y reiniciar | BLOCKED | Contenido Node PASS; interaccion en navegador real no probada. |
| EXP03 clave separada y coincidente | PASS educativo / BLOCKED visual | Unitarias y fixtures PASS; visualizacion/impresion real no probada. |
| UX01/UX02 usuario no tecnico | BLOCKED | Requiere operacion manual. |

## Siguiente accion

1. DS-03 y DS-00 corrigen QA-M3-01; DS-01 corrige QA-M3-02 y QA-M3-03; DS-00 actualiza QA-M3-04.
2. DS-04 repite unitarias, checkers y los casos de reproduccion sobre el commit corregido.
3. El propietario ejecuta manualmente la trayectoria M3 en Deska Desktop 2.10.0, sin delegarla a Computer Use, y aporta evidencia de acciones, persistencia y archivos.
4. Solo entonces puede reevaluarse el gate final M3.
