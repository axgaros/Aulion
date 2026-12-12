# Aulion — corrección final R11

**Resultado:** corrección local completa de los hallazgos funcionales R10. GO para revisión local y prueba en Deska; la integración nativa de visión, persistencia tras reapertura y eliminación física continúa sin certificación independiente.

## Base

- Candidata de partida: `Aulion.zip`, SHA-256 `871d53ecbdd0e3d561e00e6f7b507f341242e9455983a2dc38460a754f98a2e5`.
- Base histórica R9: SHA-256 `07bb5f89c43a0f2d0dcd10640d8e419d95ea8faa7d460e5640e22061283ecaa4`.
- Se trabajó sobre una copia temporal aislada. El ZIP original y el repositorio no se modificaron.
- Se conservan el manifiesto, SDK 8, permisos, tres acciones MCP, doce familias y 59 IDs del catálogo.

## Hallazgos corregidos

| ID | Corrección | Evidencia local |
|---|---|---|
| H01 | El callback de lotes ya no referencia `selectedBatchEvaluation` fuera de ámbito. Obtiene el estado vigente antes de invocar el controlador. | Prueba browser de reintento sin `ReferenceError`. |
| H02 | Evaluaciones conserva borrador en memoria para título, materia, grupo, clase y criterios entre renders. La selección de archivos usa `evidenceSelections` como fuente de verdad y el input recreado ya no bloquea el envío. | Formulario vacío completo, confirmación, archivo sintético, consentimiento, envío, nueva evaluación y oferta PASS. |
| H03 | Editar criterios invalida la confirmación mediante `options.criteriaConfirmed`; se eliminó la referencia léxica inválida. | Cambio de texto sin excepción; confirmación vuelve a pendiente. |
| H04 | Actividades y autoría local heredan contexto académico, filtran grupos vinculados y rechazan en controlador parejas materia–grupo inactivas. | Browser: Matemáticas/5A heredado y sólo 5A disponible. Node: pareja inactiva rechazada sin mutación. |
| H05 | El panel responde a `prefers-color-scheme` con tokens oscuros y conserva la paleta clara aprobada. | Browser: luz `rgb(237,241,248)`, oscuro `rgb(17,24,39)`; captura `r11-dark-900.png`. |
| H06 | El verificador acepta tanto el alias del demo (`aulion/app`) como el entrypoint nativo (`./app.js`) sin debilitar las demás comprobaciones. | Panel nativo: 18/18 PASS. |
| H07 | La acción ambigua «Guardar copia de esta versión» pasa a «Regenerar y guardar esta versión», coherente con el renderizador actual. | Prueba browser de material actualizada. |
| H08 | El árbol lateral conserva la expansión elegida por el docente al navegar; la navegación sigue siendo usable y legible desde 320 px. | Prueba browser de apertura, selección de contexto y navegación; capturas de 600 px. |

También se restableció el enlace **Saltar al contenido** después de cada render. La prueba automática comprueba que llega al espacio principal, que los controles visibles tienen nombre accesible y que la entrada básica por teclado funciona.

## Pruebas

- `node --test tests/unit/*.test.mjs`: **272/272 PASS**.
- `node --test tests/qa/r5-audit.test.mjs`: **7/7 PASS**. Los fixtures históricos se actualizaron a contexto explícito y objetivo obligatorio; no se debilitó la regla contra asociaciones silenciosas.
- `tests/browser/check-r10.py` sobre panel construido desde código: **94/94 PASS**, incluyendo 64 combinaciones de ocho destinos por ocho viewports, con 600×900 explícito.
- `check-m1`, `check-m2`, `check-m3` y `check-aulion-skill`: PASS.
- Verificador estático ejecutado contra `panel/index.html`: **18/18 PASS**.
- Cero errores JavaScript y cero solicitudes de red en el runner offline.
- No quedan pruebas locales rojas en las suites incluidas.

## Límites

- No se acredita inferencia real ni lectura documental nativa.
- El propietario confirmó manualmente que el onboarding y el perfil sobreviven al cierre y reapertura del panel. No se extiende esa confirmación a todos los estados de evaluación ni a la eliminación física.
- No se acredita visión manuscrita, transcripción real, eliminación física ni lectura de documentos con evidencia del host.
- Las pruebas de navegador usan datos sintéticos y un SDK simulado local; no sustituyen un PASS nativo de Desktop.
- La matriz histórica de 59 capacidades conserva sus estados previos. Esta corrección cierra los recorridos R11 indicados, no convierte por sí sola todas las capacidades en certificadas.

## Evidencias

Las capturas y el resultado JSON están en `audit/r11/browser/`.
