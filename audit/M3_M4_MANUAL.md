# M3-M4 - evidencia manual en Deska Desktop

**Fecha:** 2026-12-11  
**Host:** Deska Desktop 2.10.0  
**Agente:** OpenCode 2.5.1, DeepSeek V4.1 Flash Free, razonamiento alto  
**Panel:** Aulion, `dev-0d4612749bf5`  
**Resultado:** M3 PASS y M4 PASS

La interacción gráfica fue realizada exclusivamente por el propietario. DS-00 y los subagentes no usaron Computer Use ni controlaron mouse, teclado o escritorio.

## Matriz del caso D0

| ID | Comprobación | Estado | Evidencia real |
|---|---|---|---|
| M34-01 | Carga local del panel Aulion | PASS | Deska 2.10.0 aceptó `C:\Users\axelg\Documents\Aulion\panel` y mostró contexto Fase 5, quinto grado, 30 minutos, recursos, preferencias y referencia SEP. |
| M34-02 | `get_teacher_context` MCP | PASS | `tools.deska.panels_connected` y `tools.deska.panel_action` reales; respuesta `revision:r0` y `reference.id:aulion-sep-f5-q5-fracciones-equivalentes`. |
| M34-03 | `submit_activity` MCP | PASS | El intento `SYN-F5-FRAC-001-A1` quedó persistido y la revisión avanzó de `r0` a `r1`. |
| M34-04 | `get_activity_status` MCP | PASS | La lectura real devolvió `state:VALIDATED`, `errors:[]`, `warnings:[]` para `attemptId:SYN-F5-FRAC-001-A1`. |
| M34-05 | Estado `VALIDATED` | PASS | El panel mostró la propuesta validada con cuatro segmentos de 30 minutos y cuatro preguntas. |
| M34-06 | Aprobación humana | PASS | El propietario pulsó **Aprobar propuesta**; aparecieron **Guardar HTML**, **Guardar ficha** y **Guardar clave**. |
| M34-07 | HTML interactivo | PASS | Las cuatro respuestas correctas dieron `4 de 4`; las incorrectas dieron `0 de 4`; reinicio limpió selecciones, feedback y puntaje. |
| M34-08 | Ficha imprimible | PASS | La ficha abrió con cuatro preguntas, campos Nombre/Fecha, sin clave ni explicaciones y con impresión funcional. |
| M34-09 | Solucionario | PASS | La clave abrió con respuestas B, C, A, A, explicaciones, cuatro puntos y controles de impresión. |
| M34-10 | Persistencia | PASS | Después de cerrar y reabrir Aulion, se conservaron la propuesta, revisión `r1` y estado de exportación confirmada. |

## Archivos exportados desde Deska

Deska guardó inicialmente los archivos en `panel/`. Se copiaron de forma no destructiva a `.salidas-local/` y se compararon sus SHA-256:

| Archivo | Bytes originales | Copia |
|---|---:|---|
| `aulion-r1-actividad.html` | 12,914 | SHA-256 idéntico |
| `aulion-r1-ficha.html` | 7,993 | SHA-256 idéntico |
| `aulion-r1-clave.html` | 7,241 | SHA-256 idéntico |

## Hallazgo de transporte y corrección

La primera y la segunda llamada `submit_activity` devolvieron `panel_timeout` después de 30 segundos, aunque la escritura sí quedó persistida y `get_activity_status` confirmó `r1/VALIDATED`.

El historial local de Deska muestra:

- primer `panel_action`: inicio `2026-12-11T07:06:23.440Z`, timeout a las `07:06:53.452Z`;
- reintento: inicio `07:07:03.234Z`, timeout a las `07:07:33.254Z`;
- la lectura posterior sí recibió el estado validado.

La causa reproducible en la frontera del adaptador es una escritura que llega al storage pero cuya promesa `storage.set` no resuelve antes del límite del host. `storage.js` ahora:

1. espera la escritura hasta 2 segundos;
2. si no resuelve, lee `aulion.p0` para confirmar el valor durable;
3. responde al handler en cuanto la lectura coincide;
4. devuelve `internal_error` en menos de 5 segundos si tampoco puede confirmar.

Regresión agregada: escritura cuyo `set` no resuelve pero `get` confirma el estado PASS; set/get sin resolución falla acotadamente. `tests/unit/*.test.mjs`: **49/49 PASS**.

## Gate

- **M3 PASS:** carga, tres acciones MCP, validación, aprobación humana y persistencia comprobados en Deska real.
- **M4 PASS:** HTML, ficha, clave e impresión comprobados; exportaciones reales coinciden por hash.
- La anomalía de transporte queda corregida en código y cubierta por regresión, sin cambiar contratos, permisos ni arquitectura.
