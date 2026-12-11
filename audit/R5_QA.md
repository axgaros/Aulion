# Aulion R5 - auditoria independiente DS-04

**Fecha:** 2026-12-11 14:20, America/Mexico_City

**Auditor:** DS-04

**SHA auditado:** `cecd7fd6235f5840ce491e12b1d7cf44adb635ae`

**Worktree:** `C:\Users\axelg\.codex\worktrees\dd49\Aulion`

**Base funcional:** `a274487`; `cecd7fd` solo cambia `PLAN.md` y `audit/R5_BUILD.md`.

**Entorno:** Windows, Node `v24.11.1`, Microsoft Edge `158.0.4370.61`.

## Veredicto

**R5-F: FAIL. M6: NO GO.**

Los gates automatizados existentes pasan, pero la auditoria negativa encontro regresiones reales de contrato, aislamiento, idempotencia y relacion de dominio que esos gates no cubren. No hay evidencia suficiente para declarar R5 cerrado ni iniciar M6 como regresion final.

Antes de M6 deben corregirse y reintentarse:

1. `submit_activity` debe rechazar una solicitud confirmada que no sea la activa.
2. El contexto MCP y las exportaciones deben normalizar `reference.locator` como texto y conservar `sha256`; hoy entregan `object`/`undefined` y exportan `[object Object]`.
3. Un `attemptId` identico debe devolver su revision original, no `conflict`, y no debe crear registros duplicados.
4. Una actividad generada desde una clase debe heredar `subjectId` y quedar vinculada mediante `class.activityIds`.
5. La busqueda y los filtros deben cambiar realmente la lista visible.
6. W04 debe rotularse como evaluacion de practica y declarar que no genera rubricas, listas de cotejo ni notas oficiales.

Despues de esas correcciones se debe repetir toda la matriz, incluido el runtime real de Deska cuando exista una operacion autorizada que no use Computer Use.

## Clasificacion por gate

| Gate | Resultado | Evidencia | Limite o hallazgo |
|---|---|---|---|
| Unitarias | PASS | `node --test tests/unit/*.test.mjs`: 119/119 | Node puro, fixtures sinteticos y SDK simulado. |
| M1 checker | PASS | `node scripts/check-m1.mjs` | Comprueba manifiesto, fixture y evidencia historica; no repite Desktop. |
| M1 runtime actual | BLOCKED | Computer Use prohibido | Solo existe evidencia historica en `audit/M1_DESKTOP.md`. |
| M2 contrato estatico | PASS | `node scripts/check-m2.mjs`; revision 5; exactamente 3 acciones | No valida la salida real de `get_teacher_context` contra el schema. |
| P0 wire real | FAIL | `QA-R5-02` | `locator` sale como `object`; `sha256` sale `undefined`. |
| M3 checker | PASS | `node scripts/check-m3.mjs` | Gate estatico. |
| Sintaxis | PASS | `node --check` sobre todo `panel`, `scripts`, `tests` | Incluye los nuevos QA. |
| Panel Edge con SDK mock | PASS | `node scripts/check-panel-browser.mjs` | Montaje, acciones, aprobacion, guardado, vision, 360/600/900; 0 red y 0 excepciones. |
| UI extendida | FAIL | `tests/qa/check-r5-ui-browser.mjs` | Busqueda y filtros no filtran; W04 no declara su alcance. |
| Export legacy Edge | PASS | `node scripts/check-export-browser.mjs` | Actividad 4/4, 0/4, reinicio, ficha sin clave, clave y 0 red. |
| 12 componentes Edge | PASS | `tests/qa/check-r5-typed-browser.mjs` | 12/12 responden correctamente, reinician y no hacen red. |
| Snapshot v2/migracion | PASS | 8 pruebas seleccionadas de `tests/unit/r5-storage.test.mjs` | Inicio vacio, migracion, recovery, limites, rechazo previo y cola. |
| Ledger por archivo | PASS | `QA-R5-05` | Cancelacion no completa paquete; EXPORTED solo con actividad, ficha y clave de la misma revision. |
| Adaptacion 20/21 | PASS | `QA-R5-06` y pruebas M5 | 20 min suma exacta; 21 min queda INVALID; original intacto. |
| Contexto activo/aislamiento | FAIL | `QA-R5-01` | Se acepta `submit_activity` para una solicitud inactiva. |
| Idempotencia wire | FAIL | `QA-R5-04` | Repetir el mismo contenido devuelve `conflict`. |
| Relacion actividad-clase | FAIL | `QA-R5-03` | `subjectId` queda `null` y `class.activityIds` queda vacio. |
| W04/W06 honestidad | FAIL | UI Edge + `PLAN.md`/`R5_BUILD.md` | W06 declara observacion sin diagnosticos; W04 es solo practica pero la UI dice “Evaluar” sin limite. |
| Responsive | PASS | 360/600/900 en UI extendida | Overflow 0 en los tres anchos. |
| Teclado | PASS | Tab real + foco programatico | Primer foco “Inicio”; `outline` solido de 2 px. |
| Contraste | PASS | Tokens claro/oscuro | Minimos: 4.6075 claro y 4.9549 oscuro; todos >= 4.5. |
| Rutas dinamicas | PASS | UI Edge | 7/7 rutas y seleccion de clase/actividad correctas. |
| Red externa del panel | PASS | Checks Edge y `manifest.network=[]` | 0 solicitudes externas en los escenarios ejecutados. |
| Secretos/datos personales | PASS | Scan de fuentes, manifiesto y fixtures | Sin credenciales, nombres de alumnos ni datos oficiales. |
| Deska R5 real | BLOCKED | Prohibicion permanente de Computer Use | El mock y Edge headless no sustituyen una tarea Deska real. |

## Defectos

| ID | Severidad | Dueño | Hallazgo | Evidencia |
|---|---|---|---|---|
| QA-R5-01 | ALTA | DS-00 / `panel/app.js` | `submit_activity` acepta una solicitud confirmada distinta de `activeRequestId` y modifica su intento. Rompe el aislamiento de contexto entre tareas. | `node --test tests/qa/r5-audit.test.mjs`: `ok:true`; se esperaba `conflict`. |
| QA-R5-02 | CRITICA | DS-00 / `panel/app.js` + DS-02 / `panel/js/export.js` | El contexto real usa el objeto de `curriculum.json` sin adaptarlo al wire contract. `locator` es objeto y falta `sha256`; la exportacion imprime `[object Object]`. | `QA-R5-02` y `QA-R5-07`; manifiesto exige `locator:string` y `sha256` obligatorio. |
| QA-R5-03 | ALTA | DS-00 / `panel/app.js` | Una actividad creada desde una clase no hereda la materia ni se agrega a `class.activityIds`; `linkActivityToClass` esta importado pero no se usa. | `QA-R5-03`: `subjectId:null`, `activityIds:[]`. |
| QA-R5-04 | ALTA | DS-00 / `panel/app.js` | El control de revision se aplica antes de resolver la idempotencia. El agente repite un `attemptId` y recibe `conflict` en vez de la revision original. | `QA-R5-04`: esperado `{ok:true,revision:"r1"}`, recibido `{ok:false,error:"conflict"}`. |
| QA-R5-05 | MEDIA | DS-03 / `panel/js/ui.js` + DS-00 / `panel/app.js` | Busqueda y filtros actualizan el envelope, pero las listas no usan `search`/`filters`; la vista no cambia. | UI Edge: actividades 2 -> 2 con busqueda “fracciones”; materiales 2 -> 2 con filtro `key`. Esperado 1 en ambos. |
| QA-R5-06 | MEDIA | DS-03 / `panel/js/ui.js` | W04 presenta “Evaluar” y “motor de evaluacion” aunque el corte solo ofrece practica objetiva. No declara ausencia de rubricas, cotejos, examenes formales ni notas oficiales. | Texto observado: “Criterios ... motor de evaluación”; no contiene “práctica” ni “rúbrica”. |

### Diagnostico de QA-R5-02

`findReference()` entrega el objeto completo de `curriculum.json`. Ese objeto tiene:

```text
locator: { pdfPage, printedPage, column, heading, content }
sha256: ausente en la referencia (el hash vive en source.sha256)
```

El contrato P0 exige `reference.locator` como string y `reference.sha256` obligatorio. La UI sabe expandir el objeto, pero el agente recibe un valor incompatible y el exportador lo convierte a `[object Object]`. Debe existir una representacion de wire estable y una representacion interna solo si se necesita.

### Diagnostico de QA-R5-04

El core puro reconoce correctamente el mismo intento, pero `app.js` pasa `input.baseRevision` como revision esperada al commit. Despues de la primera escritura la solicitud ya esta en `r1`; el segundo envio con `baseRevision:"r0"` falla antes de que el core pueda devolver la idempotencia. La correccion debe consultar el intento existente y distinguir:

- mismo `attemptId` + mismo contenido: exito idempotente;
- mismo `attemptId` + contenido distinto: `attempt_conflict`;
- revision obsoleta real: `stale_revision`.

## Evidencia de pruebas

### Comandos base

```text
node --test tests/unit/*.test.mjs
tests 119 | pass 119 | fail 0

node scripts/check-m1.mjs
PASS

node scripts/check-m2.mjs
PASS; 3 acciones; 9 estados

node scripts/check-m3.mjs
PASS estatico; Desktop sigue no ejecutado en este SHA

node --check [panel/scripts/tests]
PASS

node scripts/check-panel-browser.mjs
PASS; external requests 0; exceptions 0

node scripts/check-export-browser.mjs
PASS; activity/ficha/key/reset; external HTTP 0
```

### QA negativa reproducible

```text
node --test tests/qa/r5-audit.test.mjs
tests 7 | pass 2 | fail 5
```

Los fallos 01, 02, 03, 04 y 07 son deliberados y reproducen los defectos. Los casos 05 y 06 pasan. Este archivo sirve como regresion para el propietario de cada correccion.

### Migracion y almacenamiento

```text
node --test --test-name-pattern="R5 (inicializa|migra|archiva|no reemplaza|valida|rechaza|serializa|conserva)"
  tests/unit/r5-storage.test.mjs
tests 8 | pass 8 | fail 0
```

Cubre snapshot vacio v2, migracion v1 con original preservado, recovery acumulado, fallo de lectura sin reemplazo, limites, rechazo antes de storage, serializacion por revision y escritura durable con `set` no resuelto.

### Ledger

`QA-R5-05` confirma:

- actividad guardada: sigue `APPROVED`;
- ficha cancelada: no agrega archivo ni completa el paquete;
- clave guardada: sigue `APPROVED`;
- ficha reintentada: recien entonces `EXPORTED`;
- ledger de `r1`: `activity`, `key`, `worksheet`, todos `saved`.

### Adaptacion

`QA-R5-06` confirma:

- solicitud hija de 20 min con padre y actividad original;
- oferta con `durationMinutes: 20`;
- propuesta de 21 min registrada como `INVALID` con `minutes_exceeded`;
- propuesta original y revision original sin cambios;
- el intento invalido no reemplaza el ultimo valido.

Las pruebas M5 existentes tambien pasan: el reparto usa enteros positivos y conserva objetivo, referencia, preguntas y puntuacion.

### Doce familias tipadas

```text
node tests/qa/check-r5-typed-browser.mjs
count 12 | browserExceptions 0 | externalRequests 0 | PASS
```

Familias ejecutadas en Edge sobre HTML exportado:

`fraction-lab`, `number-line`, `geometry`, `charts`, `matching`, `classification`, `timeline`, `ordering`, `cloze`, `assessment`, `diagram`, `flashcards`.

Cada una mostro feedback local correcto, resultado por elemento, reinicio y control de impresion. Flashcards se etiqueta como autoevaluacion, no como calificacion.

### UI extendida

El checker usa un SDK mock local, no Deska real. Resultados:

- 7/7 rutas principales;
- seleccion dinamica de clase y actividad;
- Tab mueve a “Inicio” con foco visible;
- todos los controles visibles tienen etiqueta accesible;
- contraste claro minimo `4.6075`; oscuro minimo `4.9549`;
- 360/600/900 sin overflow horizontal;
- excepciones del navegador `0`;
- solicitudes externas `0`;
- FAIL: busqueda, filtro por tipo de material y divulgacion W04.

W06 si muestra “sin diagnosticos ni datos de alumnos” y no ofrece diagnostico automatico.

## Seguridad, offline y aislamiento

PASS:

- `panel.json`: schema 1, SDK 8, permiso unico `agent`, `network: []`.
- Exactamente tres acciones P0, con una escritura.
- No hay `localStorage`, `IndexedDB`, `sessionStorage`, `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `eval`, `new Function`, `innerHTML`, `insertAdjacentHTML` ni `document.write` en el panel.
- No se encontraron secretos, API keys, contrasenas, CURP, correos ni nombres de alumnos en fuentes y fixtures.
- Las URLs SEP son metadata local; el panel no las solicita.
- HTML exportado tiene CSP sin red (`connect-src 'none'`, `form-action 'none'`), texto escapado y plantilla fija.
- La cola de escritura y la lectura de vuelta evitan aceptar una escritura no durable.

FAIL:

- La accion de escritura no comprueba la solicitud activa. Un agente con un ID valido del snapshot puede registrar un intento en otro contexto.
- El contrato de salida no se respeta para referencias reales, por lo que la frontera host/agente no es estable.

## Distincion de evidencia

| Tipo | Que se ejecuto | No demuestra |
|---|---|---|
| Unitario Node | Core, dominio, storage, motor, manifiesto y adaptacion | Host Deska real ni DOM real. |
| SDK mock Edge | Panel completo con UI y eventos `agent.action` simulados | Permisos nativos, tareas reales ni persistencia del host. |
| Export Edge `file://` | HTML autocontenido, interaccion, reset, impresion y red cero | Aprobacion/exportacion reales de Deska. |
| UI Edge headless | Rutas, teclado, contraste, responsive y negativos DOM | Aplicacion instalada en Deska. |
| Runtime Deska R5 | No ejecutado | No se declara PASS. |

`check-codex-config.mjs` resolvio `deepseek-flash/high`, proveedor `deepseek` y cinco perfiles. Tambien informo endpoints de proveedor no alcanzables desde este entorno. No se uso red externa para el panel ni se probo Pro/Max.

## Criterio de salida para M6

M6 puede iniciar cuando:

1. los cinco QA rojos de contrato/dominio pasen;
2. el checker UI pase busqueda, filtro y divulgacion W04;
3. unitarias, M1-M3, sintaxis, panel y exports sigan verdes;
4. las 12 familias y los casos de ledger/adaptacion se repitan;
5. DS-00 registre las correcciones en `PLAN.md` y solicite reauditoria DS-04.

Los riesgos no sustituidos por los tests son: tarea Deska real en este SHA, permisos nativos del host, persistencia real de imagenes y comportamiento de red/entorno del proveedor.

## Archivos QA creados

- `tests/qa/r5-audit.test.mjs`
- `tests/qa/check-r5-ui-browser.mjs`
- `tests/qa/check-r5-typed-browser.mjs`

No se modifico produccion durante la auditoria.
