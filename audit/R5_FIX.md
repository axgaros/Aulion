# R5 - correcciones de auditoría

**Referencia:** `audit/R5_QA.md`  
**Estado:** correcciones locales PASS; falta reauditoría del SHA corregido.

| Hallazgo | Corrección | Evidencia |
|---|---|---|
| Solicitud inactiva aceptada | `submit_activity` exige `activeRequestId` exacto antes de escribir. | `tests/qa/r5-audit.test.mjs` QA-R5-01 |
| Referencia con locator objeto y SHA ausente | Referencia enriquecida desde `curriculum.source.sha256`; wire usa locator string; exportadores formatean objeto legible. | QA-R5-02, QA-R5-07 |
| Repetición idéntica producía conflicto | Fingerprint canónico se comprueba antes del control de revisión y devuelve la revisión original. | QA-R5-04 |
| Actividad sin materia/clase | Actividad hereda `subjectId` de la clase y agrega su ID a `class.activityIds`. | QA-R5-03 |
| Búsqueda y filtros no alteraban listas | Vista R5 filtra colecciones por búsqueda y filtros; navegación limpia filtros anteriores. | `check-r5-ui-browser.mjs`: search 2→1, filter 2→1 |
| W04 ambiguo | Formulario declara práctica objetiva y ausencia de rúbricas, cotejo y notas oficiales. | `check-r5-ui-browser.mjs`: W04 scope disclosure |

## Regresión

```text
node --test tests/qa/r5-audit.test.mjs
7/7 PASS

node tests/qa/check-r5-ui-browser.mjs
failures: []

node tests/qa/check-r5-typed-browser.mjs
12/12 PASS
```

El runtime real de Deska sigue limitado por la prohibición de Computer Use y no se presenta como PASS.
