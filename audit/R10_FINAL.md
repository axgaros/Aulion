# Aulion R10 — Folio Contraste integrado

**Resultado: GO para revisión local y prueba del panel; validación de producción en Deska pendiente.**

## Base, alcance y decisiones

- Fuente: `Aulion_R9_Integracion_Corregida.zip`, SHA-256 `07bb5f89c43a0f2d0dcd10640d8e419d95ea8faa7d460e5640e22061283ecaa4`.
- Referencia estética: `AULION_FOLIO_CONTRASTE.html`, SHA-256 `e4165ec89b3b122fe967a115af963b0f2b94d557f72765622f53f7f90c3a64c5`. No es la fuente del controlador ni de los contratos.
- Mandato: `AULION_R10_FRONTEND_FOLIO_MILESTONES.md`, M0–M7. El trabajo se realizó sobre una copia aislada; no se modificó ni publicó ningún repo remoto. No se ejecutaron subagentes externos.
- Se mantiene el ID `aulion`, manifest 0.1.1, SDK 8, permisos y tres acciones MCP byte por byte. El motor educativo, los dos módulos de autoría R9, evaluación, adaptador, agente y skills originales permanecen sin cambios. No se incorpora backend, proveedor, red externa ni biblioteca comercial.
- La paleta aprobada se congela: #3545D4, #EDF1F8, #FFFFFF, #17233D, #FFD35A, #007765, #C14C34. Se trasladaron los componentes Folio; el CSS conserva capas históricas, no se presenta como refactor completo. Los detalles nuevos usan los mismos tokens. El tema claro aprobado es el predeterminado; no se certificó variante oscura nativa.

## Implementación por milestone

| Hito | Resultado implementado | Evidencia / reserva |
|---|---|---|
| M0 | Verificación de R9; baseline 255 tests; mapa de cambios y contrato congelado. | Logs en `audit/r10/`. |
| M1 | Shell Folio, ocho destinos, cuaderno, accesos directos, ejemplos compactos, jerarquía, continuidad y navegación. | 56 pruebas 8×7, capturas de tres tamaños. No prueba de usuarios ni zoom integral. |
| M2 | Inicio rápido, configuración completa, desde materiales; registro de rutas relativas en perfil v4, lectura local de TXT/MD, handoff explícito a la tarea. | Tres guardados y reapertura, lectura y ruta comprobadas. No lectura nativa PDF/DOCX/PPTX ni inferencia de perfil: usuario confirma los campos manualmente. |
| M3 | Doce ejemplos sincronizados con R9, vista del recurso guardado, creación parecida, generador aritmético parametrizado. | 12 correctos/incorrectos/reinicio en Chromium, 12 recorridos controlador/aprobación/exportación en Node; autoría local de matemática visible. Otros tipos se generan mediante solicitud al agente, no existe editor libre de todos los parámetros. |
| M4 | Correspondencias ↔ tarjetas, selección y orden de reactivos, preservación de origen y nueva revisión; se mantienen adaptación y refuerzo existentes. | Conversión y selección en Chromium; pruebas R9 de conversión inversa y negativos; prueba de conflicto de origen. No se transfiere aprobación. Adaptación agéntica real pendiente. |
| M5 | Biblioteca con miniaturas derivadas de parámetros, lista/cuadrícula, vista de fuentes, copia exacta de artefacto por requestId/revision/kind; secuencia de clase. | Copias byte por byte de 36 artefactos tipados en tests; dos r1 de distintas solicitudes, cancelación y reapertura. No se acreditó una prueba completa de historial r2 concurrente en navegador ni impresión física. |
| M6 | Bandeja de evaluaciones, fotografía vía SDK, filtros por entrega, estados y cobertura, pendiente vs cero, guardar corrección y aprobar separado; se conservan instrumentos, lotes y CSV R9. | Chromium verifica imagen sintética, corrección a pendiente, resolución explícita a cero, aprobación y CSV. Tests R9 preservados. No se ejecutaron visión real ni carga de 70 páginas en el host. |
| M7 | Demo generada desde el panel actualizado; pruebas reproducibles, paquete y registro de cambios. | GO local en recorridos comprobados. Gate nativo, usuarios reales, accesibilidad integral y los restantes recorridos exhaustivos siguen abiertos. |

## Pruebas ejecutadas

| Comprobación | Resultado observado |
|---|---|
| `node --test tests/unit/*.test.mjs` baseline | 255 PASS, 0 FAIL |
| Suite final, mismas pruebas + 15 nuevas | 270 PASS, 0 FAIL, 0 SKIP |
| `check-m1`, `check-m2`, `check-m3`, `check-aulion-skill` | 4 códigos de salida 0; los informes de runtime histórico no son nueva prueba nativa |
| Chromium 144 + Playwright 1.57, contexto offline, HTML en about:blank | 80 casos PASS, 0 FAIL |
| Matriz de navegación | 8 destinos × 7 viewports: 1440×900, 1200×720, 960×900, 700×1000, 1440×480, 390×844, 320×700; sin desbordamiento del documento en los casos observados |
| Actividades | 12 formatos: respuesta de prueba incorrecta, reinicio y correcta; tarjetas como autorreporte |
| Errores de JS y peticiones HTTP(S) | 0 en esa ejecución de navegador |

Las 80 comprobaciones incluyen navegación, no son 80 workflows distintos. Las pruebas de Node no son inferencias del modelo. Las pruebas de exportación comparan el contenido generado; no equivalen a abrir cada exportación en todos los navegadores. Capturas y JSON de resultados están en `audit/r10/browser/`.

### Defectos abordados durante la integración

1. No sobrescribir `ui.js`, `app.js` ni almacenamiento de R9 con módulos del prototipo. Se realizó port selectivo.
2. Ejemplos Folio desincronizados: catálogo generado de los doce JSON de skill R9, con prueba de paridad. No cargar fuera de la carpeta instalable.
3. Autoría nueva sin persistencia: se añade puerto de controlador que construye una solicitud y propuesta válida, y pasa por validación canónica. No inserta actividad aprobada ni prepara oferta ficticia. La revisión docente permanece obligatoria.
4. Referencias documentales antes efímeras: nuevo campo opcional `referencePaths` en perfil v4, límites y validación; sin almacenamiento de texto privado por defecto. No se interpreta una ruta como archivo accesible. Las rutas se validan sintácticamente, no se comprueba existencia en el host.
5. Identidad de material histórica: resolver por solicitud y revisión, no por `r1` global. Guardar copia de la revisión correspondiente; bloquear ante ausencia de identidad. El guardado normal captura la solicitud inicial antes del diálogo del host y comprueba la revisión posterior.
6. Geometría: unidad cuadrada en área tanto en actividad, ficha como en clave; unidad lineal en perímetro.
7. Evaluación: presentación de puntos evaluados y cobertura con cálculo R9; no se confunde vacío con cero. Se mantiene protección del controlador contra aprobación incompleta.
8. Grado de grupos como 5A: se reconoce prefijo explícito; no se toma primer grado/semestre arbitrariamente cuando no hay grado único. Nombres ambiguos se conservan en perfil y se configuran explícitamente en Grupos; no se crea entidad de grado inventado. Falta una UX específica para asignación masiva multinivel.
9. Corrección N13: campo válido `evaluationPlanJson`, campo antiguo rechazado. Aclaración snapshot v4 en contrato.

## Compatibilidad Deska

Documentación consultada: https://www.deska.dev/docs/build-panels y https://www.deska.dev/docs/panel-sandbox; https://www.deska.dev/docs/panel-mcp. El panel nativo utiliza los módulos locales y `/__deska/sdk.js`, `deska.storage`, `deska.files` y `deska.agent`; no usa el SDK simulado, no usa data URL de JavaScript ni import map del demo. `panel.json` no cambia. No se requiere instalar backend ni añadir permisos. No se añade ejecución de HTML/JS arbitrario generado por el agente. El mock de navegador sólo se incluye como fixture de pruebas, no dentro de `panel/`.

**Bloqueo real:** Chromium y Playwright están disponibles localmente. Las navegaciones `file://` y a una URL de pruebas interceptada fueron denegadas por la política del navegador (`net::ERR_BLOCKED_BY_ADMINISTRATOR`). Se probó la aplicación autónoma mediante `page.set_content` en about:blank, con el contexto offline. Esto sí ejecuta los módulos, DOM, eventos, diálogos y controlador; no acredita la navegación directa del archivo ni el frame CSP/SDK real. No se evadió la política. Deska Desktop no está disponible aquí. No se afirma compatibilidad nativa comprobada.

## Cómo reproducir y probar en su equipo

1. Extraer `AULION_R10_INTEGRADO.zip` en carpeta separada. Conservar R9 como respaldo; revisar `audit/r10/changes.json` y hacer diff antes de integrar en una rama con cambios posteriores.
2. Desde la raíz `Aulion/`, ejecutar `node --test tests/unit/*.test.mjs` y los cuatro check scripts anteriores. Requiere Node 22+; se usó 22.16.0. `check-m3` sigue requiriendo operación manual para runtime.
3. Generar demo: `python scripts/build-r10-demo.py AULION_FOLIO_R10.html`. Prueba offline con Playwright instalado y Chromium local: `CHROMIUM=/usr/bin/chromium python tests/browser/check-r10.py AULION_FOLIO_R10.html` (ajustar ruta a ejecutable). En Windows ajustar variable de entorno. La demo contiene datos sintéticos; cambia entre onboarding y panel de ejemplo, con memoria temporal y exportaciones de ejemplo. El producto real no inicia con esos datos ni esas funciones demo.
4. En Deska: Marketplace → Yours → My panels → Create a panel → Build a panel → Load a folder. Seleccionar **`Aulion/panel/`**, no el HTML autónomo ni toda la raíz. Abrir tarea autorizada en el proyecto `Aulion/` para que pueda acceder a `skills/aulion/` y, si corresponde, `.agents/skills/aulion/`. No copiar la demo sobre `index.html`. No publicar hasta acreditar el host.
5. Ejecutar `audit/R9_PEDAGOGICAL_SKILL_NATIVE_CASES.md` N01–N20. Primero generación desde tema nuevo, apertura del contexto, `submit_activity`, `get_activity_status`, aprobación humana, exportación y reapertura; después documentos, instrumentos, lote de 7/13 fotografías sintéticas, retry, lote completo, cobertura, CSV. Comprobar descubrimiento con otros paneles, carga de skill y permisos. Usar N13 actualizado. Validar diálogos, selector de archivos, foco, CSP y layout de dock. Probar conservación de snapshot previo, sin borrar datos; realizar backup con mecanismo autorizado del host. Si falla, conservar evidencia, no marcar PASS y volver a cargar carpeta R9 (no degradar snapshot sin verificar).

## Pendientes y límites deliberados

No se declara cerrado el gate integral de R10: falta validación nativa, prueba con maestros, auditoría WCAG completa (zoom y todas las rutas por teclado), r2/concurrencia de save exhaustiva, revisión de archivos de impresión y escenarios extremos adicionales. Se conserva el catálogo histórico sin prometer las funciones pendientes. No se crean agentes, nuevos motores ni backend. La carga automática de PDF/Word y la inferencia de perfil quedan condicionadas a rutas autorizadas del anfitrión. El editor completo de parámetros de todas las familias no se implementó; la generación natural sigue usando R9 y sus plantillas. Cuotas internas heredadas no se ampliaron ni se borran registros para demostrar continuidad. La autoría local consume las solicitudes normales del snapshot y está sujeta a sus límites.

La suite final y los logs son reproducibles y están incluidos. No se ofrecen porcentajes ficticios de intuitividad ni garantía de ausencia absoluta de defectos. Los casos que aquí pasan se distinguen de las capacidades nativas aún pendientes.
