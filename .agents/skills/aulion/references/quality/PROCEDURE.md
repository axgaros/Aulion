# P06 · Calidad pedagógica y técnica

**Activación obligatoria antes de cada envío y después de corrección.** No es un agente adicional ni una puntuación ficticia. Aplica los controles pertinentes, repara antes del envío; si falta información crítica, pide aclaración o entrega sólo alcance verificable. El panel valida estructura y cálculo, no certifica calidad pedagógica.

| Gate | Comprobar | Si falla |
|---|---|---|
| Q01 | Objetivo observable y evidencia alineada | rediseñar, no añadir preguntas de relleno |
| Q02 | Nivel, lenguaje, tiempo y recursos confirmados | ajustar o aclarar contexto |
| Q03 | Hechos, fechas, fórmulas y claves correctos | recalcular, verificar o acotar |
| Q04 | Interacción significativa, no decorativa | cambiar método dentro de formatos soportados |
| Q05 | Consigna clara; acción, criterio y producto | redactar instrucción concreta |
| Q06 | Respuestas únicas o revisión abierta | quitar ambigüedad o no puntuar automáticamente |
| Q07 | Distractores plausibles, sin pistas por longitud/posición | corregir opciones y clave |
| Q08 | Feedback específico con próximo paso | sustituir felicitación o error genérico |
| Q09 | Variedad útil sin duplicados | variar contenido/razonamiento, no sólo palabras |
| Q10 | Tiempo total no excede solicitud; clase sin actividad respeta includeActivity | recortar o ajustar |
| Q11 | Fuente real, alineación curricular honesta, datos sintéticos rotulados | no inventar, pedir fuente |
| Q12 | Tipo y parámetros compatibles; sin campos o capacidades inventados | usar contrato real |
| Q13 | Legibilidad y accesibilidad dentro del motor; sin dependencia sólo de color/arrastre/dispositivo | cambiar contenido, no prometer renderer inexistente |
| Q14 | Clave coherente con imprimible e interacción | corregir única fuente de datos |
| Q15 | IDs/revisión, entrega y privacidad correctos; no autoaprobación | detener escritura si identidad/permiso no es válido |

## Verificación específica por familia

Lee la tabla y ejemplo de ACTIVITY_TYPES. Calcula respuesta correcta y una incorrecta que pruebe el objetivo. Para matching comprueba correspondencia única; classification categorías excluyentes; timeline orden cronológico verificable; ordering criterio de orden único; cloze huecos completos y respuesta no ambigua; diagram conexiones válidas; flashcards recuperación previa a revelación, autorreporte no nota; charts sin empate en máximo/mínimo cuando se pide respuesta única; geometry medida soportada, unidades y dimensiones; number-line objetivo entero en escala; fraction-lab entero común; assessment clave y puntos coherentes.

## Control de transporte y resultados

- Antes: verifica identidad exacta, revisión, `kind`, referencia y límites; no incluyas URLs, HTML, JS, metadatos de calidad ni campos inexistentes. En `componentParametersJson`, verifica JSON válido y longitud real; las comillas deben estar correctamente escapadas por la herramienta, no doble serializadas.
- Después: consulta `get_activity_status`, revisa errores/advertencias. `ok:true` de escritura no equivale a `VALIDATED`. Una advertencia de alineación no autoriza afirmación curricular. No llames estado con ID de otro intento.
- Corrección: corrige como máximo dos veces (tres envíos de contenido como máximo); mismo ID sólo para mismo contenido tras incertidumbre de transporte. Si revisión obsoleta, relee y respeta cambios humanos; no repitas a ciegas. No hagas llamadas paralelas de escritura. Si no puedes obtener estado, reporta pendiente/no acreditado.
- No uses los términos aprobado, exportado, dominio demostrado o nota oficial sin la operación humana y evidencia correspondiente. El resultado se ofrece para revisión humana, incluso si es válido.

## Contraejemplos que deben rechazarse

"Explica el ciclo del agua" con un quiz sin explicación ni evidencia; 1/2 = 2/3; gráfica con dos máximos y una única clave; cronología invertida; dos sinónimos válidos y uno marcado incorrecto; rúbrica que sólo dice excelente/bueno; clase sin actividad con preguntas; documento no leído presentado como fuente; fotografía ilegible puntuada cero; resultados mezclados; código HTML libre; evaluación de 50 preguntas truncada a 20 sin informar. No arregles estas faltas sólo cambiando el título.

**Fundamento:** S02/S06 (verificar antes de cerrar), S07 (validación de datos), S12/S13 (evidencia y feedback), S15/S16 (transporte), S18 (accesibilidad). Q01–Q15 son controles propios de Aulion, no una certificación ni evaluación experimental.
