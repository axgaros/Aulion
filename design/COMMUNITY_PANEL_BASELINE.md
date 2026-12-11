# Base visual: Community Panels de Deska

Verificado documentalmente el 2026-12-10 con el repositorio oficial MIT `0xPasho/deska-panels-examples`, commit `7a6e7c744536160aae17d63c9d1521d4f169ea10`.

Los paneles Starter, Daily Standup, JSON Formatter y Theme Inspector se inspeccionaron de forma estática. No se ejecutaron sus scripts ni se sustituye con ello una prueba en Deska Desktop.

## Reglas

- Usar tokens `--deska-*` para superficie, texto, borde, acento, foco, error, éxito, fuente y radios. No fijar un tema propio.
- Presentar una tarea principal y un estado real; evitar hero, dashboard, sidebar grande, métricas inventadas o tarjetas decorativas.
- Densidad funcional: espaciado de 4/8/12/16 px, controles de aproximadamente 28–32 px, texto base de 13 px y ayudas de 12 px.
- Una columna en panel estrecho; dos columnas desde 600 px solo si mejoran la tarea. Todo contenido usa scroll interno y `min-width: 0`.
- Una sola acción primaria acentuada. Acciones secundarias discretas. Foco visible de 2 px con `--deska-focus`.
- Estados explícitos con palabras y `role="status"`: vacío, guardando, guardado, inválido, validado, aprobado y exportado.
- Renderizar contenido del agente con `textContent`/`replaceChildren`, nunca con HTML no confiable.
- Respetar teclado, etiquetas, `aria-invalid`, `aria-busy`, `prefers-reduced-motion` y contraste en claro/oscuro.

## D0 mínimo propuesto

La primera vista muestra contexto docente (grado, materia/campo, duración, tema y recursos), la solicitud y un panel de estado. La acción principal solo aparece cuando el SDK confirma que puede preparar una oferta; aprobación y guardado se muestran únicamente cuando existen en el estado real.

No se implementan aún botones de generación, envío automático, sincronización, visión o adaptación. Imprimir y la clave pertenecen al HTML exportado.

## Verificación futura

Las pruebas de carga, teclado, responsive, estados, seguridad, contraste y capturas se ejecutarán cuando exista `panel/`, usando el preview oficial y luego Deska Desktop real. Hasta entonces se registran como pendientes.
