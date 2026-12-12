# Aulion R8 - integridad operativa

**Base:** `68a5f21`  
**Fecha:** 2026-12-11  
**Alcance:** correcciones locales P0; runtime Deska nativo pendiente.

**Reauditoría DS-04:** GO para el alcance local automatizado. El runtime
nativo y la visión fotográfica real permanecen BLOCKED.

## E01 - contrato cerrado

Deska documenta objetos cerrados, máximo cuatro niveles, 32 propiedades por
objeto, strings con `maxLength` y arrays con `maxItems`.

Antes había ocho objetos sin propiedades. Ahora:

- `panel.json` y `contracts/p0.contract.json` no contienen objetos vacíos.
- No hay esquemas de más de cuatro niveles.
- `componentParametersJson` reemplaza el objeto abierto.
- Los ítems y criterios tienen esquemas escalares explícitos.
- Las entregas usan `evidenceIdsText` y campos JSON acotados.
- La prueba de manifiesto falla si aparece un objeto sin propiedades.

## E02 - ofertas visuales

La documentación oficial limita `agent.offer` a seis imágenes distintas y
reemplaza la oferta anterior.

Ahora:

- `MAX_OFFER_FILES` es 6.
- Los IDs repetidos se rechazan.
- Se prepara una sola oferta inicial.
- `evaluation.batchCursor` y `batchTotal` conservan el progreso.
- El botón **Preparar siguiente lote** avanza explícitamente.
- No se preparan ofertas sucesivas automáticamente.

## E03 - puntuaciones

Ahora:

- Omitir `awardedScore` conserva la puntuación.
- Feedback sin puntuación no modifica el puntaje.
- `null` exige una transición explícita a pendiente.
- Cero explícito sigue siendo cero.
- Valores fuera de rango o no numéricos se rechazan.
- El panel no acepta el total calculado por el agente.
- La aprobación exige cobertura total de reactivos puntuables.

La reauditoría encontró que el resultado inicial todavía aceptaba `6/5`.
Ahora `createEvaluationResult()` rechaza cualquier puntuación no finita,
negativa o superior al máximo antes de persistir.

## E04 - estados

El resultado usa estados canónicos:

`provisional`, `needs_review`, `reviewed`, `approved`.

La lectura acepta legado en mayúscula, pero persiste y agrega en minúscula.
Los estados desconocidos producen error explícito. El concentrado conserva
conteos separados para las cuatro categorías.

Un agente que intente devolver `reviewed` o `approved` se degrada a
`provisional`; un estado realmente desconocido se rechaza.

## Evidencia local

- `node --test tests/unit/*.test.mjs`: 179/179 PASS.
- M2: PASS.
- M3 estático: PASS.
- Panel y exportación Edge headless: PASS.
- Esquema: 0 objetos vacíos y 0 nodos de más de cuatro niveles.
- Oferta de 7 imágenes: rechazada.
- Feedback sobre `3/5`: conserva `3/5`.
- Cuatro estados mixtos: `2` pendientes y `2` revisados/aprobados.
- Puntuación inicial `6/5`: rechazada.
- `itemsJson: "{}"`: rechazado como transporte inválido.

## BLOCKED

- Confirmación de lectura/escritura real con agente Deska.
- Recepción visual real de imágenes.
- Persistencia nativa tras cerrar y reabrir.
- Eliminación física y copias del historial.
