# Aulion R5 - reauditoria final DS-04

**Fecha:** 2026-12-11 14:27, America/Mexico_City

**Auditor:** DS-04

**SHA auditado:** `1ec0d5d7d643c5837415dd3e5c5d7569ea628944`

**Worktree exclusivo:** `C:\Users\axelg\.codex\worktrees\16e6\Aulion`

**Entorno:** Windows, Node `v24.11.1`, Microsoft Edge headless `158.0.4370.61`.

**Commits de referencia:** correccion `2612b55`; documentacion de entrega `1ec0d5d`.

## Veredicto

**R5 automatizado: PASS.**

**M6: GO con limites.**

Los seis bloqueos de `audit/R5_QA.md` quedaron corregidos y reproducidos en verde. La regresion completa suma 126/126 pruebas Node, y los checkers, panel con SDK mock, navegador headless, doce componentes, exportacion, seguridad, ledger y adaptacion pasan.

Esto autoriza iniciar o continuar M6 sobre el alcance automatizable. No autoriza declarar PASS el runtime real de Deska R5, una entrega final M7 ni funciones del catalogo U01-U45/I01-I14 que no esten implementadas y probadas.

## Los seis bloqueos previos

| ID | Resultado | Reproduccion y evidencia |
|---|---|---|
| QA-R5-01, solicitud inactiva | PASS | `QA-R5-01` envia `submit_activity` para una solicitud confirmada que no es `activeRequestId`; recibe `conflict` y sus intentos permanecen en 0. La comprobacion de solicitud activa ocurre antes de escribir. |
| QA-R5-02, referencia wire/export | PASS | `QA-R5-02` obtiene una referencia real generada desde `curriculum.json`: `typeof locator === "string"` y `sha256` coincide con 64 hex. `QA-R5-07` exporta `PDF p. 49` y no contiene `[object Object]`. |
| QA-R5-04, idempotencia | PASS | El mismo `attemptId` y contenido devuelve `{ok:true,revision:"r1"}` dos veces; persiste una revision, un intento y una entrada en `revisionIds`. `core.test.mjs` tambien cubre `attempt_conflict` y `stale_revision` sin mutacion. |
| QA-R5-03, subjectId y clase | PASS | Una actividad generada desde la clase hereda `subjectId: "subject-1"` y el ID de la actividad se agrega a `class.activityIds`; no se duplica la entidad. |
| QA-R5-05, search/filter | PASS | Edge headless cambia actividades de 2 a 1 con la busqueda `fracciones`; materiales cambia de 2 a 1 con filtro `kind=key`. El resultado del checker es `failures: []`. |
| QA-R5-06, disclosure W04 | PASS | El formulario declara: evaluacion de practica, reactivos objetivos y clave; no genera rubricas, listas de cotejo ni notas oficiales. W06 conserva la advertencia de operar sin diagnosticos ni datos de alumnos. |

## Matriz ejecutada

| Gate | Resultado | Evidencia |
|---|---|---|
| Unitarias Node | PASS 119/119 | `node --test tests/unit/*.test.mjs` |
| QA R5 Node | PASS 7/7 | `node --test tests/qa/r5-audit.test.mjs` |
| Unitarias + QA consolidadas | PASS 126/126 | `node --test --test-reporter=tap tests/unit/*.test.mjs tests/qa/r5-audit.test.mjs`: 126 pass, 0 fail, 0 skipped |
| M1 checker | PASS | `node scripts/check-m1.mjs`: manifiesto, sintaxis del spike, curricula y fixture validos |
| M2 contrato | PASS | `node scripts/check-m2.mjs`: revision 5, 3 acciones, 9 estados, D0 valido |
| M3 checker | PASS estatico | `node scripts/check-m3.mjs`: SDK/orden, listener, validacion, exportacion y seguridad PASS; Desktop marca operacion manual requerida |
| Sintaxis | PASS 28/28 | `node --check` sobre todos los `.js` y `.mjs` de `panel`, `scripts` y `tests` |
| Panel browser | PASS | `scripts/check-panel-browser.mjs`: montaje, listener antes de `ready`, contexto, submit, aprobacion humana, guardado, adaptacion y vision; excepciones 0, red externa observada 0 |
| UI R5 browser | PASS | `tests/qa/check-r5-ui-browser.mjs`: 7/7 rutas, seleccion dinamica, busqueda, filtro, W04/W06, teclado, etiquetas, contraste, 360/600/900; `failures: []` |
| Componentes tipados | PASS 12/12 | `tests/qa/check-r5-typed-browser.mjs`: feedback correcto, resultado por elemento, reinicio y cero red; excepciones 0 |
| Export browser | PASS | `scripts/check-export-browser.mjs`: 4/4, 0/4, reinicio, ficha sin clave, clave y cero solicitudes de red |
| Seguridad focalizada | PASS 20/20 | Texto escapado, rechazo de HTML/URL/script, renderers sin red/scripts libres, fuentes productivas sin persistencia de navegador ni clientes de red |
| Ledger y adaptacion | PASS | `QA-R5-05` confirma que solo actividad, ficha y clave de la misma revision producen `EXPORTED`; `QA-R5-06` conserva el original, produce una hija de 20 minutos y rechaza 21 minutos como `INVALID` |

## Seguridad y offline

- `panel/panel.json` conserva schema 1, SDK 8, unico permiso `agent`, tres acciones P0 y `network: []`.
- No se encontro `localStorage`, `sessionStorage`, IndexedDB, `fetch`, `XMLHttpRequest`, WebSocket, EventSource, `sendBeacon`, `eval`, `new Function`, `innerHTML`, `insertAdjacentHTML` ni `document.write` en fuentes productivas del panel.
- Solo aparecen URLs externas como metadata curricular local y el namespace XML del icono. Los gates de navegador observaron 0 solicitudes externas.
- Los fixtures son sinteticos y no contienen credenciales, nombres de alumnos, notas oficiales, CURP ni correos personales.
- La exportacion se ejecuto como `file://` en Edge headless y no solicito red. La plantilla es autocontenida y mantiene texto escapado.
- `check-codex-config.mjs` resolvio `deepseek-flash`/`high` y cinco perfiles. No se invoco Pro ni Max; su sonda de alcanzabilidad del proveedor no se usa como evidencia de red del panel.

## Ledger, persistencia y adaptacion

- Un guardado cancelado no crea archivo ni completa el paquete.
- Actividad y clave sin ficha mantienen `APPROVED`; la ficha reintentada completa `EXPORTED`.
- El ledger `r1` registra `activity`, `key` y `worksheet` como `saved`.
- Las pruebas de storage cubren snapshot v2, migracion, recovery, limites, rechazo previo, serializacion, revision obsoleta y escritura durable con `set` no resuelto.
- La adaptacion conserva propuesta original, objetivo, referencia, preguntas y puntuacion; 20 minutos suman exactamente 20 y 21 minutos producen `INVALID` con `minutes_exceeded`.

## Clasificacion de evidencia

| Tipo | Alcance demostrado | Limite |
|---|---|---|
| Node unitario y QA | Core, dominio, storage, manifiesto, contrato, adaptacion, ledger y salidas puras | No demuestra DOM real ni host Deska |
| Panel Edge con SDK mock | Composicion, eventos MCP simulados, callbacks, UI y guardado con API fake | No demuestra permisos, almacenamiento o archivos nativos de Deska |
| UI Edge con SDK fake | Rutas, interacciones, accesibilidad, responsive, busqueda, filtro y disclosures | No demuestra la aplicacion instalada en Deska |
| Edge headless `file://` | HTML autocontenido, feedback local, reinicio, impresion y cero red observada | No demuestra una maquina fisicamente desconectada ni aprobacion del host |
| Runtime real Deska R5 | No ejecutado | Computer Use esta prohibido y no hubo una API/CLI oficial autorizada para sustituirlo |

## Limitaciones que permanecen

- Falta repetir en Deska Desktop 2.10.0 real la carga de R5, las tres acciones MCP, permisos nativos, persistencia, archivos y una tarea visual. Esta evidencia es historica para M1/M3/M4, no equivalente a R5.
- El panel y sus checkers usan mock/fake SDK; no acreditan el runtime del host.
- La comprobacion offline es por ausencia observable de solicitudes, no por un entorno de red fisicamente aislado.
- W04 ofrece practica objetiva; rubricas, listas de cotejo, examenes formales y notas oficiales siguen fuera de este corte.
- W06 acepta observacion colectiva y no implementa diagnostico automatico ni inferencia desde fotos.
- El catalogo U01-U45/I01-I14 no se declara terminado. Solo se acredita lo cubierto por los gates anteriores.
- `PLAN.md` conserva referencias operativas anteriores a este SHA; DS-00 debe registrar esta reauditoria y actualizar el tablero al abrir M6. La discrepancia documental no modifica el resultado tecnico.

## Decision M6

**M6 puede iniciar o continuar** para regresion, preparacion de demo y cierre del alcance automatizado. No existen bloqueos criticos abiertos en los seis hallazgos R5 ni regresiones en los gates repetidos.

La declaracion maxima permitida por esta reauditoria es:

```text
R5 automatizado PASS
M6 GO con runtime Deska limitado
R5 runtime real no acreditado
M7/final release no autorizado por esta evidencia
```

No se modifico produccion durante la auditoria. El unico archivo nuevo es este registro; no fue necesario ajustar pruebas QA.
