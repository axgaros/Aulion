# Aulion — tablero operativo y bitácora

**Actualizado:** 2026-12-10  
**Rama:** `main`  
**Límite oficial:** 2026-12-12 12:00 p. m., Guadalajara  
**Presupuesto:** USD 10 total; USD 8 desarrollo; USD 2 reserva para contingencias y demo.  
**Modelo:** todos los roles usan `deepseek-flash` / `high`; Pro solo con autorización expresa; Max no autorizado.

## Estado de milestones

| ID | Estado | Gate y evidencia |
|---|---|---|
| M0 | PASS | Repo, decisiones, modelos, roles, límite de concurrencia y delegación real comprobados. |
| M1 | BLOCKED | Preparación documental, spike, referencia SEP, fixture y UX completados; falta la prueba Desktop con agente/modelo real. |
| M2 | PENDING | Solo después del resultado de M1. |
| M3 | PENDING | Depende de contratos congelados M2. |
| M4 | PENDING | Depende de trayectoria vertical estable M3. |
| M5 | PENDING | Depende del commit estable D0 y spikes aplicables. |
| M6 | PENDING | DS-04 audita por hitos; regresión final obligatoria. |
| M7 | PENDING | Freeze, video, README y verificación de subida. |

## Roles

| Rol | Modelo | Autoridad | Archivos principales |
|---|---|---|---|
| DS-00 | Flash high | Orquestación, contratos, integración y release | `PLAN.md`, `AGENTS.md`, `panel/app.js`, `README.md` |
| DS-01 | Flash high | Deska SDK/MCP/storage/agent | manifiesto, `deska-adapter.js`, `storage.js`, `agent.js` |
| DS-02 | Flash high | Núcleo docente, validación, plantillas, currículo | `core.js`, `export.js`, `skills/`, `knowledge/`, tests unitarios |
| DS-03 | Flash high | UI/UX Community Panel | `index.html`, `app.css`, `ui.js`, assets locales |
| DS-04 | Flash high | Auditoría independiente por hitos | `tests/e2e`, `audit/` |

## Tablero de tareas

| Tarea | Responsable | Estado | Criterio de aceptación |
|---|---|---|---|
| M0-CONFIG | DS-00 | PASS | `node scripts\check-codex-config.mjs` resuelve modelo `deepseek-flash`, proveedor `deepseek`, cinco perfiles y catálogo Flash/Pro esperado. |
| M0-DELEGATE | DS-00 | PASS | Sesión real DS-04 con `deepseek-flash`/`high` ejecutada; devolvió auditoría y detectó una contradicción corregida. |
| M1-SPIKE-PREP | DS-01 | PASS | Paquete aislado Desk Checklist creado desde el contrato oficial; falta la prueba de runtime. |
| M1-DESKTOP | Propietario + DS-01 | BLOCKED | Deska real: versión, agente/modelo, lectura/escritura, panel oculto, permisos y persistencia. |
| M1-SEP | DS-02 | PASS | Fase 5 p. 49, columna quinto grado y hash oficial verificados; fixture `SYN-F5-FRAC-001` creado. |
| M1-UX | DS-03 | PASS | Patrón Community Panel y pantalla D0 documentados desde repo oficial. |
| M1-QA | DS-04 | PASS | Matriz positiva/negativa en `audit/M1_PREP.md`; runtime permanece BLOCKED. |

## Contratos P0 propuestos

- `get_teacher_context` (`read`): perfil docente mínimo y contexto de la solicitud activa.
- `submit_activity` (`write`): guarda una propuesta versionada, valida y devuelve errores; no aprueba.
- `get_activity_status` (`read`): devuelve revisión, estado, errores y advertencias.
- Aprobación, exportación y estados visibles son acciones humanas locales.
- La propuesta usa objetos planos y límites compatibles con Deska; el schema oficial se confirma en M1/M2.

## Bloqueos y operaciones humanas

| Bloqueo | Operación exacta | Evidencia esperada |
|---|---|---|
| Deska Desktop no comprobado | Ejecutar `%TEMP%\aulion-deska-installer-20261210\Deska-Setup.exe`, abrir Deska e informar versión visible. Cargar `spikes\desk-checklist`. | Captura, versión y resultados de la matriz M1. |
| Agente Deska no comprobado | Configurar/usar una tarea local supervisada con proveedor DeepSeek y modelo `deepseek-flash`. | Nombre del agente, modelo visible y resultado de una lectura/escritura real. |
| Saldo DeepSeek no comprobado | Consultar el saldo en el proveedor sin compartir la clave ni copiarla al repo. | Saldo disponible o confirmación de que se mantiene la asignación de USD 10. |

## Bitácora

| Fecha/hora | Evento | Evidencia |
|---|---|---|
| 2026-12-10 | Documentos de arranque leídos; decisiones del propietario consolidadas y publicadas. | Commit `3129c22` en `origin/main`. |
| 2026-12-10 | Catálogo de modelos inspeccionado. | `node scripts\check-codex-config.mjs`: Codex CLI `0.175.0`; `deepseek-flash` acepta texto/imagen y `high`; Pro solo texto. |
| 2026-12-10 | Configuración local y roles creados y cargados. | El diagnóstico resuelve `model=deepseek-flash`, `provider=deepseek`; cinco perfiles en `.codex/agents/`. |
| 2026-12-10 | Delegación real comprobada. | DS-04 real respondió con auditoría PASS/FAIL; detectó una contradicción de `max`, ya corregida. |
| 2026-12-10 | Tres especialistas reales completaron M1 documental. | DS-01 contrato MCP; DS-02 fuente SEP/Fase 5; DS-03 patrón Community Panels. |
| 2026-12-10 | Referencia SEP verificada directamente. | Fase 5 p. 49, quinto grado, SHA-256 `EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90`. |
| 2026-12-10 | Instalador oficial de Deska preparado. | `%TEMP%\aulion-deska-installer-20261210\Deska-Setup.exe`; firma Authenticode válida. No ejecutado. |
