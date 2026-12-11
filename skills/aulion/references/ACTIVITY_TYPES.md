# Familias internas de actividad

Usa el identificador y los parámetros del registro `panel/js/activity-engine.js`. Estas familias son mecanismos internos: no las presentes como botones, chips, tarjetas ni un selector obligatorio en la entrada principal.

- `fraction-lab`: fracciones exactas, barras, predicción y comparación.
- `number-line`: puntos, intervalos y posición.
- `geometry`: figuras, medidas y relaciones.
- `charts`: datos tabulares y representación.
- `matching`: pares concepto-definición o problema-resultado.
- `classification`: categorías y elementos.
- `timeline`: hechos ordenados.
- `ordering`: secuencia de pasos o elementos.
- `cloze`: texto con huecos y respuestas.
- `assessment`: reactivos objetivos con clave; también recibe matemáticas parametrizadas.
- `diagram`: nodos y relaciones simples.
- `flashcards`: frente, reverso y estudio.

Si la solicitud no requiere una familia, deja el componente abierto o vacío. Si el tipo no está implementado, no lo presentes como disponible. No escribas renderers libres: aporta parámetros validables.

Para multiplicaciones u otras operaciones, `buildParameterizedMathActivity` de `panel/js/activity-engine.js` genera opciones, respuestas y explicaciones mediante una semilla determinista. La clave se valida localmente y nunca es una nota oficial.
