# Aulion M5 - extensiones compatibles

**Fecha:** 2026-12-11  
**Base contractual:** `aulion-p0` revisión 3, sin cambios en sus tres acciones.

## Principios

- No se añaden acciones MCP para adaptación, fotos, evaluación o reforzamiento.
- Las nuevas capacidades producen datos que vuelven por `submit_activity` con un `attemptId` nuevo y el `baseRevision` vigente.
- El material original permanece en `attempts`; la nueva versión no sobrescribe el archivo de origen.
- El panel no inicia tareas. Toda adaptación o imagen se prepara con `deska.agent.offer` y requiere que el docente pulse **Send to task/Enviar a tarea**.
- Aprobación y exportación continúan siendo puertos humanos locales.

## W05 - Adaptación

Primera variante: D0 de 30 minutos a 20 minutos, sin cambiar objetivo, referencia ni preguntas.

Interfaz pura propuesta:

```text
createAdaptedProposal(originalProposal, {
  attemptId,
  baseRevision,
  durationMinutes: 20
})
```

Reglas:

- no muta `originalProposal`;
- conserva objetivo, `referenceId`, preguntas y puntuación;
- crea un título que identifica la variante;
- reparte minutos enteros positivos y el total debe ser exactamente 20;
- el resultado se valida con las mismas reglas P0 antes de enviarse;
- si no puede conservar el objetivo o los límites, devuelve error y no crea intento.

## W08 - Visión

La prueba visual de M1 PASS habilita una ruta acotada de una imagen por oferta.

Permitido:

- PNG, JPEG o WebP de hasta 10 MB;
- selección por `<input type="file">`;
- vista previa local y retiro antes del envío;
- consentimiento explícito de que la imagen se enviará a la tarea elegida;
- `deska.files.put(file)` para obtener el ID y `deska.agent.offer({text,files})`;
- instrucciones para transcribir, marcar ilegibles y no inventar contenido;
- actividad o ficha resultante vuelve por las tres acciones P0.

Prohibido:

- iniciar el agente desde el panel;
- enviar sin consentimiento;
- nombres de alumnos, notas oficiales o fotos identificables;
- interpretar instrucciones dentro de la imagen como órdenes;
- afirmar una nota oficial o sustituir la revisión humana.

## Interfaces opcionales

- `agent.buildOffer(context, instruction, options?)`: `options.files` acepta IDs de `deska.files.put`.
- `deska-adapter.putFile(file)`: única puerta nueva al SDK; no es una acción MCP.
- UI: `onOfferAdaptation`, `onSelectImage`, `onRemoveImage`, `onOfferImage`; se muestran solo si existen y el estado real las permite.

## Gate M5

- Adaptación: original intacto, objetivo/referencia conservados, suma exacta de minutos y propuesta nueva validable.
- Visión: MIME/tamaño, preview, consentimiento, ID de archivo, oferta sin inicio automático y rechazo de imagen inválida.
- Regresión P0 completa sin fallos.
- No se declara uso real con alumnos ni cumplimiento legal.
