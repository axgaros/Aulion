# M1 — preparación y matriz de evidencia

**Fecha:** 2026-12-10  
**Resultado:** preparación documental y fixtures PASS; ejecución Desktop BLOCKED.

## Evidencia disponible

| Área | Estado | Evidencia |
|---|---|---|
| Contrato MCP oficial | PASS documental | `https://deska.dev/docs/panel-mcp`, Desktop 2.9.0, SDK 8, SHA-256 del HTML `C081B2E92A3E6A3B693E758F26EEDB3C3ED1C731CCA204F04958CB2C30EC022D`. |
| Spike aislado | PASS estático | `spikes/desk-checklist/` contiene manifiesto, listener antes de `ready`, write y read. No ejecutado. |
| Referencia SEP | PASS documental | Fase 5, p. 49, columna quinto grado, hash `EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90`. |
| Fixture sintético | PASS estático | `examples/syn-f5-frac-001.json`, cuatro reactivos sin datos personales. No exportado ni probado en panel. |
| Patrón visual Community Panel | PASS documental | `design/COMMUNITY_PANEL_BASELINE.md`, repo oficial MIT commit `7a6e7c744536160aae17d63c9d1521d4f169ea10`. |
| Deska Desktop | BLOCKED | La aplicación no estaba instalada ni abierta. Instalador oficial descargado y firmado en `%TEMP%\aulion-deska-installer-20261210\Deska-Setup.exe`. |

## Operación humana exacta

1. Ejecutar `C:\Users\axelg\AppData\Local\Temp\aulion-deska-installer-20261210\Deska-Setup.exe`.
2. Completar instalación y abrir Deska Desktop.
3. Informar la versión visible; debe ser 2.9.0 o posterior.
4. En **Build a panel → Load a folder**, cargar `C:\Users\axelg\Documents\Aulion\spikes\desk-checklist`.
5. Mantener la cuenta/agente ya configurado; no pegar credenciales en el proyecto.
6. Abrir una tarea local supervisada con `deepseek-flash`, razonamiento `high`.
7. Ejecutar los pasos de `spikes/desk-checklist/README.md` y conservar capturas del resultado y del registro de acciones.

## Matriz de pruebas

| ID | Prueba | Estado | Evidencia requerida |
|---|---|---|---|
| M1-C01 | Carga de manifiesto y dos acciones | BLOCKED | Versión + captura sin errores. |
| M1-P01 | `read_items` con storage vacío | BLOCKED | Respuesta real `{"items":[]}`. |
| M1-P02 | `add_item` visible | BLOCKED | Respuesta real y elemento renderizado. |
| M1-P03 | `read_items` devuelve write | BLOCKED | Salida real de la acción. |
| M1-P04 | Cambio humano a `done:true` | BLOCKED | Interacción y lectura posterior. |
| M1-P05 | Panel cerrado responde | BLOCKED | Evidencia de instancia oculta. |
| M1-P06 | Persistencia tras reabrir | BLOCKED | Capturas antes/después. |
| M1-P07 | Tarea real usa herramientas | BLOCKED | Registro `panels_connected`/`panel_action`. |
| M1-N01 | Falta `text` | BLOCKED | Rechazo sin mutación. |
| M1-N02 | Texto mayor a 200 | BLOCKED | Rechazo sin mutación. |
| M1-N03 | Acción inexistente | BLOCKED | Rechazo nativo. |
| M1-N04 | MCP desactivado | BLOCKED | Permiso denegado, sin ejecución. |
| M1-N05 | Manifiesto con red | BLOCKED | Paquete rechazado en copia de prueba. |

No se marca ninguna prueba de interacción como PASS hasta obtener evidencia desde Deska real.
