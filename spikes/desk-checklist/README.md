# Spike oficial: Desk Checklist

Este paquete reproduce el ejemplo aislado de la documentación oficial de MCP para paneles de Deska, verificada el 2026-12-10 contra `https://deska.dev/docs/panel-mcp` y el contrato de Desktop 2.9.0 / SDK 8.

No es parte del producto Aulion. Sirve para demostrar un puente real antes del contrato M2.

## Carga y prueba reproducibles

1. Abrir Deska Desktop 2.9.0 o posterior.
2. Entrar en **Build a panel** y elegir **Load a folder**.
3. Cargar esta carpeta; debe aceptar `panel.json` y listar `add_item` y `read_items`.
4. En **Try an action**, ejecutar `add_item` con `{"text":"PRUEBA-AULION-001"}`.
5. Ejecutar `read_items` con `{}` y comprobar `{"items":[{"text":"PRUEBA-AULION-001","done":false}]}`.
6. Marcar el elemento, leer de nuevo y comprobar `"done": true`.
7. Cerrar el panel, repetir lectura y escritura, y verificar que responde la instancia oculta.
8. Reabrir y comprobar persistencia.
9. Abrir una tarea local supervisada con `deepseek-flash` y enviar:

   > Add PRUEBA-AULION-002 to Desk Checklist, then read the checklist back.

10. Verificar en el registro nativo que el agente usó `panels_connected` y `panel_action`, que el elemento cambió en la interfaz y que una lectura pausó el turno para aprobación.
11. Repetir con MCP desactivado y con entradas inválidas; registrar rechazos sin mutación.

La ejecución de referencia terminó el 2026-12-11 con Deska 2.10.0. Los resultados, versión, agente, modelo, respuestas reales y limitaciones están en `audit/M1_DESKTOP.md`. Este README conserva el procedimiento para repetir el spike mediante operación convencional o manual; no autoriza Computer Use.
