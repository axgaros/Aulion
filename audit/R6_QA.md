# Aulion R6 / UX-02 - auditoria documental DS-04

**SHA auditado:** `c368db8b64c03ad374d39ad942fd8946adeb479d`
**Checkpoint de partida:** `56f64b0`
**Fecha:** 2026-12-11
**Alcance:** revision documental y estatica acotada del producto R6 integrado.

## Regla de evidencia

Esta auditoria no ejecuto navegadores ni suites largas. La columna **origen** separa:

- **DS-00 reportado:** resultado entregado por DS-00 y no repetido en esta revision.
- **DS-04 confirmado:** comprobacion estatica directa de archivos, rutas o valores del SHA.

Un PASS automatizado no acredita el runtime nativo de Deska, la vision real ni el borrado fisico.

## Verificacion del alcance

| Comprobacion | Resultado | Origen |
|---|---|---|
| `git rev-parse HEAD` | `c368db8b64c03ad374d39ad942fd8946adeb479d` | DS-04 confirmado |
| Delta desde R5 | 13 commits; integracion R6 sobre `56f64b0` | DS-04 confirmado |
| Estado inicial | Solo `audit/R6_QA.md` sin seguimiento; este es el unico write set | DS-04 confirmado |
| Catalogo | 45 IDs U y 14 IDs I conservados en el inventario R6 | DS-04 confirmado |
| Alcance funcional | Perfil, organizacion, generacion, clases, evaluaciones, evidencias y archivos | DS-04 confirmado |

## Matriz de evidencia

| Evidencia | Resultado | Origen y limite |
|---|---|---|
| Suite unitaria | PASS 161/161 | DS-00 reportado; no reproducido aqui |
| Gate M1 | PASS | DS-00 reportado; incluye evidencia historica de runtime |
| Gate M2 | PASS | DS-00 reportado; contrato de tres acciones |
| Gate M3 | PASS estatico | DS-00 reportado; runtime nativo sigue separado |
| R6 UI | PASS 13/13 | DS-00 reportado; el checker lee fuentes y no monta un navegador |
| R5 UI Edge | PASS, 0 excepciones, 0 red, 0 overflow | DS-00 reportado; Edge con estado/SDK simulados |
| Panel browser | PASS | DS-00 reportado; SDK de `agent`, `storage` y `files` simulado |
| Export browser | PASS 4/4 y 0/4 | DS-00 reportado; HTML offline en Edge |
| Capturas R6 | Presentes en `audit/r6-visual/` | DS-04 confirmado por inventario; apariencia no reauditada visualmente |
| Regresion D0 | PASS local | DS-00 reportado; fixtures y casos estaticos confirmados abajo |
| Deska nativo | BLOCKED | No hay operacion del host en el SHA |
| Vision fotografica real | BLOCKED | No hay inferencia visual nativa acreditada |
| Timeout de `storage.js` posterior al fix | BLOCKED | No hay una llamada real nueva de Deska que lo acredite |
| Borrado fisico | BLOCKED | `files.remove` solo tiene cobertura simulada/local |

## Regresion D0

Se confirma estaticamente que permanecen casos de compatibilidad D0:

- `tests/unit/core.test.mjs`: fixture D0 y validacion sin alterar entradas.
- `tests/unit/r6-generation.test.mjs`: D0 con fracciones conserva compatibilidad.
- `tests/unit/typed-export.test.mjs`: D0 legacy conserva el quiz P0 y sus tres salidas.
- `tests/unit/r5-storage.test.mjs`: fixture historico `D0-SYN-F5-FRAC-001`.

DS-00 reporta que estos casos forman parte de las 161 pruebas PASS. No se repitio la suite. La regresion de D0 en el runtime nativo del SHA sigue sin evidencia nueva.

## Hallazgos

### R6-QA-01 - Critico - El agente puede autodeclarar revision o aprobacion

**Archivos:** `panel/app.js:336-345`, `panel/app.js:581-600`, `panel/js/ui.js:3425-3427`.

`reviewStateFromAgent` acepta `approved` y `reviewed` enviados por el agente. El resultado los persiste y la UI oculta el boton de revision cuando ya aparecen en ese estado. Esto permite saltar la revision humana sin un gesto del docente.

**Correccion requerida:** el agente solo puede producir `provisional` o `needs_review`; aprobacion y correcciones deben entrar exclusivamente por un puerto humano.

### R6-QA-02 - Alto - Una clase sin actividad exporta artefactos de actividad

**Archivos:** `panel/app.js:47`, `panel/app.js:1172-1174`, `panel/js/export.js:2360-2511`.

Los tres exportadores se conectan siempre. `renderActivityHtml`, `renderPrintableSheet` y `renderAnswerKey` no ramifican por `includeActivity: false`; por tanto una planeacion sin actividad puede producir actividad interactiva, ficha y clave vacia o irrelevante.

**Correccion requerida:** un exportador especifico de planeacion sin actividad, sin botones ni artefactos de actividad, y una prueba completa de aprobacion, persistencia, recarga y exportacion.

### R6-QA-03 - Alto - La revision docente no permite corregir ni aprobar

**Archivos:** `panel/js/ui.js:5198-5206`, `panel/app.js:1501-1512`, `panel/js/evaluation-engine.js:381`.

La UI envia siempre `[]` y `reviewed`; no permite corregir reactivos, recalcular la puntuacion ni aprobar formalmente. `applyTeacherReview` existe en el motor, pero no esta conectado al recorrido del panel.

**Correccion requerida:** editor por reactivo, recalculo determinista, aprobacion humana explicita y prueba de ida y vuelta.

### R6-QA-04 - Alto - El borrado del host no es atomico

**Archivos:** `panel/app.js:1239-1291`.

Se eliminan primero todos los archivos del host y solo despues se persiste el cambio de estado. Un fallo intermedio puede dejar blobs borrados mientras las referencias locales siguen vigentes, produciendo estado parcial e inseguro de reintentar.

**Correccion requerida:** intencion persistida, estado por archivo, confirmaciones individuales y reconciliacion al recargar. No declarar borrado total hasta confirmar host y snapshot.

### R6-QA-05 - Alto - Rubricas y listas de cotejo siguen incompletas

**Archivos:** `panel/js/ui.js:3169-3173`, `panel/app.js:1337-1347`, `audit/R6_CAPABILITY_STATUS.md`.

La interfaz ofrece un solo campo de texto para clave, rubrica o lista de cotejo. El catalogo reconoce que faltan editor y exportacion dedicados. La validacion estructural no equivale a un recorrido funcional completo de U18/U19.

**Correccion requerida:** editor, aplicacion y salida dedicada, o mantener estas capacidades explicitamente parciales y fuera del cierre.

### R6-QA-06 - Medio - La migracion puede inventar contexto de Grado 5

**Archivos:** `panel/js/storage.js:1520-1598`.

Si un snapshot v2 no confirmado trae `grade: 5`, la migracion infiere `primary`, crea `Grado 5` y aplica `groups_first`. Aunque conserva `confirmed: false`, otros consumidores reciben un contexto educativo que el docente nunca confirmo.

**Correccion requerida:** no inferir niveles ni etapas cuando `confirmed !== true`; conservar el dato legacy solo como no confirmado.

### R6-QA-07 - Medio - Contrato y skill omiten el workflow `lesson_plan`

**Archivos:** `contracts/P0_INTERFACES.md:38`, `skills/aulion/SKILL.md:16`.

La UI usa `workflow: "lesson_plan"` para clases sin actividad, pero el contrato y la skill no enumeran un `kind` coherente para ese workflow. El agente puede producir `workflow_kind_mismatch`.

**Correccion requerida:** definir `lesson_plan` y su `kind` en contrato, skill y casos negativos.

### R6-QA-08 - Medio - El panel oculta procedimientos y criterios del resultado

**Archivos:** `panel/js/ui.js:3349-3424`.

La tarjeta de resultado muestra transcripcion, puntuacion, ambiguedades, errores, feedback y elementos, pero no presenta `procedures` ni `criteriaScores`, aunque ambos forman parte del contrato y del estado.

**Correccion requerida:** mostrar la evidencia interpretada y los criterios parciales que justifican la puntuacion provisional.

### R6-QA-09 - Bajo - Referencia documental del catalogo desactualizada

**Archivo:** `audit/R6_CAPABILITY_STATUS.md:3`.

El catalogo identifica `c0e333c`, no el SHA integrado `c368db8`. La matriz funcional sigue siendo util, pero su referencia ya no corresponde al checkpoint auditado.

**Correccion requerida:** actualizar el SHA al publicar el siguiente checkpoint.

## PASS, FAIL y BLOCKED

### PASS local o reportado

- Perfil multinivel, organizacion grupos/materias y evaluaciones con lugar propio: PASS reportado.
- Contexto explicito, objetivo y ausencia de asociacion silenciosa a la primera clase: PASS reportado y coherente con lectura estatica.
- Generacion flexible, `includeActivity` y referencias no verificadas: PASS local reportado.
- Motor de evaluacion, aislamiento por evaluacion, patrones y CSV provisional: PASS local reportado.
- Multiples evidencias, consentimiento, estados y `files.remove` simulado: PASS local reportado.
- Exportaciones offline y doce renderers tipados: PASS reportado en Edge.
- Catalogo de 59 IDs conservado: PASS documental confirmado.

### FAIL funcional

- Revision y aprobacion humanas del resultado fotografico.
- Exportacion de clases sin actividad.
- Correccion y recalculo desde la UI.
- Rubricas y listas de cotejo como recorridos completos.
- Atomicidad del borrado.

### BLOCKED por runtime o evidencia insuficiente

- Persistencia nativa de este SHA en Deska posterior al fix de `storage.js`.
- Recuperacion nativa tras cerrar y reabrir el panel.
- Confirmacion fisica de `files.remove`.
- Copias que puedan permanecer en historial o adjuntos de una tarea.
- Interpretacion real de fotografias sinteticas o autorizadas.
- Transcripcion manuscrita real.
- Uso real de vision para operaciones, ilegibles y conversion a actividad.

## Veredicto

**NO-GO para declarar R6 cerrado o listo para aceptacion final.**

El checkpoint es estable bajo la matriz automatizada reportada y conserva la regresion local D0. No es defendible declararlo completo mientras existan un bypass de revision humana, exportaciones incorrectas para clases sin actividad y un lifecycle de borrado no atomico. Vision real, persistencia nativa posterior al fix y borrado fisico deben permanecer BLOCKED hasta contar con evidencia de runtime.

## Write set

Esta auditoria modifica unicamente `audit/R6_QA.md`. No modifica produccion, contratos, skills, PLAN.md, capturas ni configuracion.
