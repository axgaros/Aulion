# Aulion R6 - correcciones posteriores a DS-04

**Auditoría de origen:** `audit/R6_QA.md`, SHA `c368db8`  
**Estado:** correcciones automatizadas implementadas; pendiente reauditoría DS-04 del SHA integrado.

## Resultado por hallazgo

| Hallazgo | Corrección | Evidencia |
|---|---|---|
| R6-QA-01 autodeclaración agente | `reviewStateFromAgent` sólo conserva `provisional` o `needs_review`; `reviewed`/`approved` exigen puerto humano. | `tests/unit/app.test.mjs` envía `approved` desde el agente y comprueba que persiste `provisional`. |
| R6-QA-02 exportación sin actividad | `renderLessonPlan` genera una planeación dedicada; la UI oculta actividad, ficha y clave, y muestra sólo “Guardar planeación”. | `tests/unit/core.test.mjs` y flujo aprobación/exportación en `app.test.mjs`. |
| R6-QA-03 corrección y aprobación | La tarjeta de resultado incluye edición por reactivo, recálculo determinista y acciones humanas separadas para revisar y aprobar. | `evaluation:human-review-controls`; prueba con corrección 2→3 y aprobación posterior. |
| R6-QA-04 borrado no atómico | Primero se persiste intención `error + pending` por archivo; después cada confirmación del host se guarda como `removed`; un fallo conserva referencias y permite reintento. | Prueba de fallo y reintento; ambos adjuntos pasan de `pending` a `removed`. |
| R6-QA-05 rúbricas/cotejo | Formulario de evaluación con modo clave, rúbrica o lista; `evaluationPlan`, validación de niveles y exportación dedicada. | `evaluationMode`, `renderEvaluationPlan`, pruebas unitarias y de aplicación. |
| R6-QA-06 migración inventada | Un perfil v2 no confirmado conserva `legacyGrade` y datos legacy, pero `levels=[]`, `grade=null`, `academicStructure=[]` y organización balanceada. | Prueba “no convierte un grado v2 no confirmado en contexto docente”. |
| R6-QA-07 workflow omitido | La UI envía `lesson_activity` y expresa la diferencia con `includeActivity`; contrato y skill conservan esa semántica. | Checker R6 y pruebas de clase sin actividad. |
| R6-QA-08 resultados incompletos | La tarjeta muestra procedimientos y criterios/puntuaciones parciales. | Checker estático y render de resultados. |
| R6-QA-09 referencia del catálogo | El inventario identifica el checkpoint de producto corregido `5f70ce0`. | `audit/R6_CAPABILITY_STATUS.md`. |

## Pruebas ejecutadas

- `node --test tests/unit/*.test.mjs`: **164/164 PASS**.
- `node tests/qa/r6-ui-browser.mjs`: **14/14 PASS**.
- `node tests/qa/check-r5-ui-browser.mjs`: PASS, sin overflow, excepciones ni red externa.
- `node scripts/check-panel-browser.mjs`: PASS.
- `node scripts/check-export-browser.mjs`: PASS.
- `node scripts/check-m2.mjs`: PASS.
- `node scripts/check-m3.mjs`: PASS estático.

## Límites que permanecen

- Runtime nativo de Deska, visión real y timeout posterior al fix de `storage.js`: **BLOCKED** sin evidencia del host.
- Eliminación física total y copias en historial de tarea: **BLOCKED** fuera de la confirmación de `files.remove`.
- La reauditoría independiente del SHA corregido debe repetirse antes de declarar R6 cerrado.
