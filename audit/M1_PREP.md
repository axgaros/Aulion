# M1 — preparación y matriz de evidencia

**Fecha:** 2026-12-10  
**Resultado:** preparación documental y fixtures PASS; ejecución Desktop completada y PASS el 2026-12-11.

## Evidencia disponible

| Área | Estado | Evidencia |
|---|---|---|
| Contrato MCP oficial | PASS documental | `https://deska.dev/docs/panel-mcp`, Desktop 2.9.0, SDK 8, SHA-256 del HTML `C081B2E92A3E6A3B693E758F26EEDB3C3ED1C731CCA204F04958CB2C30EC022D`. |
| Spike aislado | PASS estático | `spikes/desk-checklist/` contiene manifiesto, listener antes de `ready`, write y read. No ejecutado. |
| Referencia SEP | PASS documental | Fase 5, p. 49, columna quinto grado, hash `EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90`. |
| Fixture sintético | PASS estático | `examples/syn-f5-frac-001.json`, cuatro reactivos sin datos personales. No exportado ni probado en panel. |
| Patrón visual Community Panel | PASS documental | `design/COMMUNITY_PANEL_BASELINE.md`, repo oficial MIT commit `7a6e7c744536160aae17d63c9d1521d4f169ea10`. |
| Deska Desktop | PASS | Deska 2.10.0 cargó el spike local; pruebas reales y limitaciones en `audit/M1_DESKTOP.md`. |

## Operación humana ejecutada

La operación fue completada bajo autorización temporal. Computer Use quedó revocado y no se usará en milestones posteriores.

1. Deska 2.10.0 se instaló y abrió.
2. **Build a panel -> Load a folder** cargó `spikes/desk-checklist`.
3. La tarea local usó OpenCode 2.5.1 con DeepSeek V4.1 Flash Free y razonamiento alto.
4. Se probaron acciones, permisos, límites, instancia oculta, persistencia y visión. La evidencia está en `audit/M1_DESKTOP.md`.

## Matriz de pruebas

| ID | Prueba | Estado | Evidencia requerida |
|---|---|---|---|
| M1-C01 | Carga de manifiesto y dos acciones | PASS | Deska 2.10.0 mostró `add_item` y `read_items`; ver `audit/M1_DESKTOP.md`. |
| M1-P01 | `read_items` con storage vacío | PASS | La lectura real devolvió la lista persistida y su estado. |
| M1-P02 | `add_item` visible | PASS | `add_item` devolvió `{"ok":true,"revision":"r1"}` y el elemento se renderizó. |
| M1-P03 | `read_items` devuelve write | PASS | El agente real leyó el elemento escrito y `done`. |
| M1-P04 | Cambio humano a `done:true` | PASS | Se marcó el checkbox y el cambio se conservó visible. |
| M1-P05 | Panel cerrado responde | PASS | El agente ejecutó acciones con el panel cerrado. |
| M1-P06 | Persistencia tras reabrir | PASS | Los elementos reaparecieron al reabrir. |
| M1-P07 | Tarea real usa herramientas | PASS | El agente usó `panels_connected` y `panel_action`. |
| M1-N01 | Falta `text` | NO EJECUTADO | No forma parte del gate M1; se cubrirá con validación P0. |
| M1-N02 | Texto mayor a 200 | PASS | Deska devolvió `invalid_input` sin mutación. |
| M1-N03 | Acción inexistente | NO EJECUTADO | No forma parte del gate M1; no se declara soporte propio. |
| M1-N04 | MCP desactivado | PASS | Deska devolvió `permission_denied`; el permiso se restauró. |
| M1-N05 | Manifiesto con red | PASS estático | El verificador confirma `network: []`; el host no se usó con una copia maliciosa. |

No se marca ninguna prueba de interacción como PASS hasta obtener evidencia desde Deska real.
