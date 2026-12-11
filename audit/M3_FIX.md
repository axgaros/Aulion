# M3 - correcciones de auditoria

**Fecha:** 2026-12-11  
**Responsable:** DS-00  
**Referencia:** `audit/M3_QA.md`  
**Estado:** correcciones locales PASS; M3 Desktop sigue pendiente.

## Correcciones

| Hallazgo | Corrección | Evidencia |
|---|---|---|
| QA-M3-01 | El snapshot separa `proposalRevision` (material visible) de `revision` (intento actual); UI rotula el último material válido y muestra el intento inválido por separado. | `panel/app.js`, `panel/js/ui.js`, prueba `an invalid attempt displays...` |
| QA-M3-02 | El adaptador reserva `callId` antes de ejecutar el handler y descarta reentregas en vuelo o ya respondidas. | `panel/js/deska-adapter.js`, prueba `duplicate in-flight callId...` |
| QA-M3-03 | El estado persistido exige `stateVersion: 1` y estructura mínima; un estado incompatible se copia a `aulion.p0.recovery` y se inicia una solicitud segura con advertencia visible. | `panel/js/storage.js`, `panel/app.js`, prueba `incomplete persisted state...` |
| QA-M3-04 | La evidencia M3 identifica el commit de composición y deja el runtime Desktop como bloqueo manual. | `audit/M3_BUILD.md`, `PLAN.md` |
| QA-M3-R01 | La recuperación valida cada intento persistido y no acepta elementos nulos o incompletos. | `panel/app.js`, prueba `persisted attempts are validated element by element` |

## Verificación

```text
node --test tests/unit/*.test.mjs
tests 47 | pass 47 | fail 0

node scripts/check-m3.mjs
m3StaticGate: PASS
desktopRuntime: MANUAL_OPERATION_REQUIRED
```

Las correcciones no convierten la simulación Node en una carga real de Deska. La autorización manual pendiente está descrita en `PLAN.md`; Computer Use permanece prohibido.
