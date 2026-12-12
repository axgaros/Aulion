# Familias internas de actividad — contrato real R8

Autoridad: `panel/js/activity-engine.js`, `panel/js/core.js`, `panel/panel.json`, `contracts/P0_INTERFACES.md`. La galería, si existe, es exploratoria; nunca obligues al profesor a elegir tipo técnico. El agente sólo aporta datos; no crea renderizadores. Cada ejemplo JSON enlazado en [INDEX](../assets/examples/INDEX.md) usa un mecanismo real. Los límites son los del ZIP suministrado; si cambia el motor, relee manifiesto/validadores antes de prometer capacidad.

| Familia | Parámetros reales | Uso y guardas pedagógicas |
|---|---|---|
| `fraction-lab` | `left`, `right`: `{numerator,denominator}`; numerador 0–denominador, denominador 1–12; `prompt` opcional | comparar con entero común y producto cruzado; respuesta `<`, `=`, `>`; no simular arrastre libre o aritmética no soportada |
| `number-line` | `min,max,step,target` enteros; intervalo -1000..1000, paso positivo, máximo 31 marcas, intervalo/objetivo alineados; `prompt` opcional | ubicar valores enteros, interpretar escala; no decimales/fracciones directas |
| `geometry` | `shape`: rectangle/square/triangle; `question`: area/perimeter; `width,height,base` según figura, enteros 1–1000; `unit` | triángulo sólo área; cuadrado lados iguales; área en unidad cuadrada; no perímetro triangular ni geometría dinámica |
| `charts` | `chartType` bar/table; `question` max/min/value; `categories` 2–12 `{label,value}` no negativos enteros hasta 1000000; `target` si value | datos sintéticos rotulados o fuente verificada; máximo/mínimo único para clave inequívoca; no gráficas de líneas ni decimales directos |
| `matching` | `pairs` 2–12 `{left,right}` | correspondencia uno-a-uno, términos distintos y no polisémicos sin contexto; no pares múltiples válidos |
| `classification` | `categories` 2–6; `items` 2–20 `{text,category}` | categorías excluyentes para los elementos; criterio explícito, no estereotipos |
| `timeline` | `events` 2–12 `{label,date?}` en orden correcto | fechas verificadas, orden inequívoco; si simultáneos no exigir un orden arbitrario; el motor no verifica cronología factual |
| `ordering` | `items` 2–12 textos en orden correcto | un criterio único y elementos distintos; no secuencias con múltiples órdenes válidos |
| `cloze` | `template` hasta 3000 caracteres con `{{1}}…{{12}}`, `answers` 1–12 textos (una respuesta por hueco), `caseSensitive` opcional | cada índice una vez, significado claro; no prometas lista de sinónimos aceptados por hueco; reescribe si hay varias respuestas legítimas |
| `assessment` | `questions` 1–20 `{id,prompt,options,answer,points,explanation?}`; 2–6 opciones, índice base cero; puntos 1–10 | una clave inequívoca; explicación conceptual; no respuestas abiertas automáticas; comprobar el límite 4000 de transporte, que puede ser más restrictivo que 20 reactivos |
| `diagram` | `nodes` 1–20 `{id,prompt,answer}`, `links` 0–30 `{from,to,label?}` | IDs únicos, conexiones existentes y relaciones ciertas; no dibujo libre ni mapas interactivos; evitar que el prompt revele etiqueta |
| `flashcards` | `cards` 1–30 `{id,front,back}` | recuperación antes de revelar; reverso breve y explicativo; marcar conocidas es autorreporte, no nota ni aprendizaje demostrado |

El motor define límites de longitud individuales; consulta su esquema o el ejemplo y no acerques datos al límite sin necesidad. Si no hay familia adecuada, deja componente ausente y entrega actividad abierta/planeación compatible; si el formato solicitado es indispensable pero no existe, informa y confirma alternativa. No añadas crucigrama, sopa de letras, 3D, simulación libre, memoria, juegos online o formatos no presentes.

## Matemáticas parametrizadas

`buildParameterizedMathActivity` en el motor local admite `operation` addition/subtraction/multiplication/division, `questionCount` 1–20, `minOperand/maxOperand` enteros 0–1000 (división mínimo 1), `pointsPerQuestion` 1–10, `seed` estable. Genera divisiones exactas y restas no negativas. No existe acción MCP de este nombre: sólo úsala si el flujo local la invoca o si se ejecuta una prueba autorizada. Si el agente produce la propuesta, envía parámetros assessment ya resueltos y valida cada clave. No envíes `operation` como sustituto de `questions` al contrato assessment sin verificar soporte. El generador actual usa distractores por diferencias; no garantiza distractores conceptuales.

## Distinción de datos

Ejemplo de motor: `{type,title,goal,instructions,parameters}`. Para MCP usa `componentType` y `componentParametersJson` (sólo `parameters` serializado), con `title`, `objective`, `segments`, `questions` y demás campos de propuesta. No envíes el ejemplo entero al MCP ni sus respuestas de prueba. El límite de 4000 caracteres aplica incluso si el motor local acepta más.

## Capa R9 de autoría

Los [descriptores de plantilla](../assets/templates/INDEX.md) se derivan del registro del motor. El [procedimiento parametrizado](activities/TEMPLATES.md) utiliza el helper local de sólo lectura cuando la tarea dispone de acceso autorizado. No modifica los renderizadores ni agrega acciones MCP; para envío sólo usar su par `componentType` / `componentParametersJson`.
