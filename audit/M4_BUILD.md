# M4 - completitud D0 y prueba de exportacion

**Fecha:** 2026-12-11  
**Estado:** PASS; exportacion offline y operacion manual en Deska completadas.

## Implementacion revisada

- Referencia SEP Fase 5, p. 49, incluida en contexto y en los tres documentos.
- Plan de 30 minutos, cuatro preguntas, puntaje consistente y clave separada.
- Estados reales de borrador, solicitud, intento invalido, validado, aprobado y exportado.
- Rechazo semantico de texto vacio, referencias desconocidas, exceso de minutos, opciones repetidas y claves invalidas.
- Aprobacion y guardado solo mediante puertos humanos; el agente no puede aprobar ni exportar.
- HTML autocontenido con autocorreccion, reinicio, impresion, ficha sin clave y clave docente.

## Prueba real en navegador

Comando ejecutado fuera del sandbox con Edge headless 158.0.4370.61:

```text
node scripts/check-export-browser.mjs
```

Resultado:

```text
activity: PASS
correctAnswers: "Resultado: 4 de 4 respuestas correctas. Contestadas: 4."
wrongAnswers: "Resultado: 0 de 4 respuestas correctas. Contestadas: 4."
reset: PASS
worksheetWithoutKey: PASS
answerKey: PASS
offlineNetworkRequests: 0
exportBrowserGate: PASS
```

La prueba abrio los archivos locales con navegador headless, selecciono respuestas correctas e incorrectas, pulso comprobar y reiniciar, verifica que la ficha no contiene clave y que la clave contiene cuatro respuestas. No hubo peticiones HTTP/HTTPS desde los documentos.

## Prueba del panel compuesto

Tambien se ejecuto `node scripts/check-panel-browser.mjs` con un servidor local y el SDK simulado del host. Resultado:

```text
mount: PASS
listenerBeforeReady: PASS
contextAction: PASS
submitAction: PASS
humanApprovalBoundary: PASS
sdkFileSave: PASS
responsive 360/600/900: 0 px de desbordamiento
browserExceptions: 0
externalRequests: 0
panelBrowserGate: PASS
```

Esto valida DOM real, listener, tres acciones, aprobacion humana, guardado por SDK simulado y responsive. No sustituye la carga del paquete en Deska Desktop ni el dialogo de archivos real.

## Limite de gate

En el corte BUILD, la prueba con usuario no técnico, los estados visuales en Deska y la carga real seguían pendientes de operación manual.

La operacion manual posterior en Deska Desktop 2.10.0 quedó registrada en `audit/M3_M4_MANUAL.md`: HTML autocorregible, ficha, clave, impresión y persistencia PASS. M4 queda cerrado.
