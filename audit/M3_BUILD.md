# M3 - trayectoria vertical P0

**Fecha:** 2026-12-11  
**Estado:** PASS / runtime Deska completado
**Integracion:** DS-00 sobre commits de DS-01, DS-02 y DS-03.

## Frentes integrados

| Frente | Commit | Entregables |
|---|---|---|
| DS-01 Deska | `3d4f75a` | `panel/panel.json`, adaptador SDK, storage y oferta de agente. |
| DS-02 núcleo | `7591262` | Validación, estados, exportadores offline, skill y pruebas. |
| DS-03 UI | `b401f0b` | Community Panel, estados reales, accesibilidad y responsive base. |
| DS-00 composición | `a8175d5` | `panel/app.js`, prueba de integración y verificador M3. |

## Flujo comprobado localmente

Con un cliente Deska simulado y una superficie de montaje inyectada:

1. Se registró `agent.action` antes de `deska.ready()`.
2. `get_teacher_context` devolvió la referencia SEP congelada y la revisión `r0`.
3. `submit_activity` registró la propuesta D0 como `VALIDATED`, revisión `r1`, sin aprobarla.
4. `get_activity_status` devolvió los diagnósticos del intento.
5. La aprobación solo se habilitó después de `VALIDATED`.
6. El guardado HTML pasó por `deska.files.save`; una cancelación no marca `EXPORTED`.
7. Un intento con título vacío quedó `INVALID`, sin borrar el último material válido.
8. El HTML incluye autocorrección, reinicio, impresión y `connect-src 'none'`.

## Comandos y resultados

```text
node --test tests/unit/*.test.mjs
43 tests, 43 pass, 0 fail

node scripts/check-m3.mjs
m3StaticGate: PASS
desktopRuntime: MANUAL_OPERATION_REQUIRED
```

## Límite de gate

En el corte BUILD no se ejecutó Deska Desktop ni una tarea docente real porque Computer Use está prohibido. Ese corte Node no se presentó como runtime de Deska; la prueba manual posterior se registra abajo.

La auditoría independiente está en `audit/M3_QA.md`; sus correcciones se registran en el siguiente commit de integración.

El propietario completó la trayectoria real en Deska Desktop 2.10.0. Las tres acciones MCP, `VALIDATED`, aprobación humana y persistencia quedan acreditadas en `audit/M3_M4_MANUAL.md`. El hallazgo `panel_timeout` se corrigió mediante confirmación de escritura por lectura de vuelta.
