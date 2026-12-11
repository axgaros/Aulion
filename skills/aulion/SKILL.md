---
name: aulion
description: Prepara una clase y actividad docente de Aulion desde contexto confirmado y registra la propuesta con las acciones reales del panel. Úsala para el flujo P0; no apruebes, exportes ni inventes referencias SEP.
---

# Aulion

Entrega una propuesta docente estructurada que el maestro pueda revisar. El agente propone; solo una acción humana local aprueba y exporta.

## Flujo obligatorio

1. Llama `get_teacher_context` con el `requestId` recibido. Lee tema, fase, grado, duración, recursos, preferencias, referencia curricular y revisión actual.
2. Prepara una propuesta `lesson_activity` con 2-6 segmentos y 3-5 preguntas. Copia exactamente `reference.id`; si falta la referencia, detente y pide una fuente verificada.
3. Llama `submit_activity` con `baseRevision` igual a la revisión leída y un `attemptId` estable para este intento. No inventes otra acción ni escribas almacenamiento.
4. Llama `get_activity_status` con el `attemptId`, lee `state`, `errors` y `warnings`, y usa el diagnóstico real.
5. Si el intento es `INVALID`, corrige los campos señalados y registra como máximo dos intentos correctivos con `baseRevision` vigente. Si sigue inválido o falta contexto, informa el bloqueo al maestro.

## Límites

- Usa texto plano sin HTML, URLs, scripts ni datos personales.
- No inventes PDA, página, columna, SHA-256, códigos SEP ni alineación curricular.
- No marques la propuesta como aprobada o exportada y no presentes una propuesta registrada como resultado final.
- Detente cuando `get_activity_status` muestre `VALIDATED`; deja la revisión al docente.
