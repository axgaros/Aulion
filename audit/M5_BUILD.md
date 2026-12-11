# M5 - ampliaciones dirigidas

**Fecha:** 2026-12-11  
**Estado:** BUILD; automatización PASS, operación real pendiente

## Alcance habilitado

- W05: adaptación determinista de D0 de 30 a 20 minutos.
- W08: una imagen PNG/JPEG/WebP de hasta 10 MB, preview, retiro, consentimiento, `deska.files.put` y oferta al agente.
- Sin acciones MCP nuevas.
- Sin inicio automático de tareas; el docente debe pulsar **Send to task/Enviar a tarea**.

## Integración

| Área | Resultado |
|---|---|
| Contrato compatible | `contracts/M5_EXTENSIONS.md` PASS |
| Núcleo de adaptación | 6 pruebas PASS; original intacto, minutos exactos, objetivo/referencia/preguntas conservados |
| Puente agente/archivos | 5 pruebas PASS; un archivo máximo, `files.put`, sin `agent.start` |
| UI Community Panel | controles condicionados a callbacks reales, preview y consentimiento |
| Composición | `panel/app.js` conecta adaptación y visión a ofertas reales |

## Regresión automatizada

```text
node --test tests/unit/*.test.mjs
62 tests | pass 62 | fail 0

node scripts/check-panel-browser.mjs
mount PASS
adaptationOffer PASS
visionUploadAndOffer PASS
responsive 360/600/900 PASS
browserExceptions 0
externalRequests 0
```

## Límite de gate

Falta la prueba manual en Deska 2.10.0 de:

1. pulsar **Preparar adaptación a 20 min** y verificar la oferta;
2. seleccionar una imagen sintética, revisar preview y consentimiento;
3. confirmar que `deska.files.put` entrega un ID y la oferta contiene una imagen;
4. pulsar **Send to task/Enviar a tarea** y comprobar que no se inició automáticamente;
5. verificar que el agente interpreta la imagen sin inventar partes ilegibles.

M5 no se marca PASS hasta esa operación manual.
