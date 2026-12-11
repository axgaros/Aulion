# M1 — evidencia de Deska Desktop

**Fecha:** 2026-12-11  
**Host:** Deska Desktop `2.10.0`  
**Proyecto:** `C:\Users\axelg\Documents\Aulion`  
**Resultado:** PASS

La autorización temporal de Computer Use se limitó a estas pruebas. Al concluir, quedó revocada y la restricción permanente se registró en `AGENTS.md`, `PLAN.md` y los cinco perfiles de `.codex/agents/`.

## Integración local

| Prueba | Estado | Evidencia real |
|---|---|---|
| DSK01 Carga local | PASS | Deska 2.10.0 cargó `spikes/desk-checklist` desde carpeta; aceptó `panel.json` SDK 8 y mostró las acciones `add_item` y `read_items`. |
| SDK y listener | PASS | La página ejecutó el SDK del host y atendió `agent.action`; no se copió ni sustituyó `/__deska/sdk.js`. |
| DSK02 Escritura | PASS | `add_item` con `PRUEBA-AULION-001` devolvió `{"ok":true,"revision":"r1"}`. |
| DSK02 Lectura | PASS | `read_items` devolvió los elementos y `done`; el contenido llegó cercado como `trust="untrusted"`. |
| Parámetro inválido | PASS | Texto de 201 caracteres devolvió `invalid_input` y límite explícito de 200; no mutó la lista. |
| Permiso apagado | PASS | Con MCP desactivado, `add_item` devolvió `permission_denied`; el permiso se restauró después. |
| DSK03 Instancia oculta | PASS | El panel fue cerrado antes de iniciar la tarea real; el agente pudo enumerar y ejecutar acciones sin interacción gráfica con el panel. |
| DSK05 Persistencia | PASS | Al reabrir el panel aparecieron `PRUEBA-AULION-001`, una fila vacía aceptada por el esquema y `PRUEBA-AGENTE-DEEPSEEK-001`. |
| Interacción humana | PASS | Se marcó el primer checkbox desde la UI; el cambio permaneció visible. |

## Agente real

- **Cliente:** OpenCode `2.5.1`.
- **Modelo:** `OpenCode / DeepSeek V4.1 Flash Free`.
- **Razonamiento:** Alto.
- **Modo:** Construir.

El agente leyó `AGENTS.md` y `PLAN.md`, usó `panels_connected()` y `panel_action()`:

1. Lectura inicial: dos elementos, incluido el texto vacío.
2. Escritura: `PRUEBA-AGENTE-DEEPSEEK-001`, respuesta `{"ok":true,"revision":"r1"}`.
3. Lectura final: el nuevo elemento apareció con `done=false`.

No editó archivos del repositorio.

## Visión

Se adjuntó localmente `tests/fixtures/vision-fractions-synthetic.png`. El agente:

- Transcribió correctamente `Trabajo de fracciones`, `1/2 = 4/8`, `3/5 ___ 2/3`, `6/8 = ___ /4` y la cuarta fila ilegible.
- Identificó el hueco de comparación y la equivalencia `6/8 = 3/4` como interpretaciones, distinguiéndolas del texto impreso.
- Marcó explícitamente la cuarta fila como ilegible y no la inventó.

## Hallazgo no bloqueante

El manifiesto oficial usa `required` y `maxLength`, pero no `minLength`. En consecuencia, una cadena vacía es válida para el esquema. Aulion debe añadir una validación semántica propia para rechazar contenido vacío antes de aprobar una propuesta; no es un defecto del host.
