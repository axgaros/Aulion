# Aulion R8 - integridad operativa

## Frontera de esquema

El manifiesto Deska declara todos los campos de cada objeto. No usa
`{"type":"object"}` vacío ni supera cuatro niveles de anidamiento.

Los modelos ricos permanecen en `domain.js`, `activity-engine.js` y
`evaluation-engine.js`. `app.js` convierte en la frontera:

- `componentParametersJson`: string JSON de hasta 4,000 caracteres.
- `items[]`: objetos con propiedades escalares explícitas.
- `criteriaScores[]`: objetos con propiedades escalares explícitas.
- `deliveryResults[]`: propiedades escalares y los campos `itemsJson`,
  `proceduresJson`, `ambiguousSegmentsJson` y `criteriaScoresJson`.
- `evidenceIdsText`: lista de IDs separada por comas.

Cada campo JSON se parsea, se limita y se valida antes de persistir.

## Ofertas visuales

- Máximo seis IDs de imagen por oferta.
- Los IDs deben ser distintos.
- Una oferta reemplaza la anterior.
- El primer lote se prepara al registrar la evaluación.
- Los lotes siguientes requieren `Preparar siguiente lote`.
- El progreso se persiste en `evaluation.batchCursor` y
  `evaluation.batchTotal`.

## Puntuaciones

- Campo omitido sin cambio de puntuación conserva el valor y estado.
- Feedback solo modifica el feedback.
- `null` con estado pendiente deja el reactivo sin puntuar.
- Cero explícito es una puntuación válida.
- Valores no finitos, strings o fuera del máximo se rechazan.
- El panel calcula la puntuación; no confía en un total del agente.
- Aprobar exige cobertura completa de reactivos puntuables.

## Estados

Estados canónicos de resultado:

`provisional`, `needs_review`, `reviewed`, `approved`.

La lectura normaliza estados históricos en mayúscula. Los estados
desconocidos producen un error explícito.
