# Aulion — tablero operativo y bitácora

**Actualizado:** 2026-12-11
**Rama:** `main`  
**Límite oficial:** 2026-12-12 12:00 p. m., Guadalajara  
**Presupuesto:** USD 10 total; USD 8 desarrollo; USD 2 reserva para contingencias y demo.  
**Modelo:** todos los roles usan `deepseek-flash` / `high`; Pro solo con autorización expresa; Max no autorizado.

## R5 — evolución dirigida

**Checkpoint:** `2f3ce28`, publicado en `origin/main`.
**Estado:** FASE A — reconciliación, contratos, skills y arquitectura.

R5 conserva el catálogo U01–U45/I01–I14, Codex, Deska local, los cinco agentes y el presupuesto total USD 10 con reserva USD 2. No autoriza Pro, Max, Computer Use, Marketplace ni backend.

| Fase | Objetivo | Estado |
|---|---|---|
| A | Estado, decisiones, auditoría, contratos, skills y responsabilidades | PASS |
| B | Estabilidad técnica, contexto dinámico y sistema visual | PASS automatizado |
| C | Perfil, materias, grupos, unidades, clases, actividades, materiales, revisiones y navegación | PASS automatizado |
| D | Motor tipado, generación estructurada y exportaciones | PASS automatizado |
| E | Doce familias educativas mediante motores compartidos | PASS automatizado |
| F | Integración, auditoría DS-04, optimización y M6/M7 | PASS automatizado; M7 limitado |

La validación manual M5 queda reemplazada por automatización autorizada. Las pruebas reales exclusivas de Deska se registran como limitadas cuando no exista automatización oficial.

## R6 — UX-02, estructura docente y completitud funcional

**Checkpoint de partida:** `56f64b0`.  
**Decisión del propietario:** se rechaza la arquitectura “trabajo-first / intención primero, contexto después”. Aulion conserva una arquitectura docente estructurada, predictible y navegable.

| Bloque | Objetivo | Estado |
|---|---|---|
| R6-A | Perfil multinivel, onboarding y navegación adaptativa por grupos o materias | PASS automatizado |
| R6-B | Generación educativa general, clases con/sin actividad y contratos | PASS automatizado |
| R6-C | Evaluaciones, prácticas, claves, rúbricas, cotejo y resultados revisables | PASS local automatizado |
| R6-D | Fotografías, evidencias, visión, devolución estructurada y lifecycle de archivos | PASS automatizado / host BLOCKED |
| R6-E | Completitud del catálogo, recuperación, exportaciones y accesibilidad | PASS documental / parcial explícito |
| R6-F | Auditoría DS-04 y checkpoint integrado | PASS automatizado / GO con host BLOCKED |

| Tarea | Responsable | Estado | Criterio |
|---|---|---|---|
| R6-CONTRACT | DS-00 + DS-01 + DS-02 | PASS | `contracts/R6_REQUIREMENTS.md`, contrato P0 rev. 6 y manifiesto sincronizados; tres acciones. |
| R6-PROFILE | DS-00 + DS-03 | PASS automatizado | Cuatro niveles, multisnivel, estructura académica, nombres iniciales y edición persistente. |
| R6-NAV | DS-03 | PASS automatizado | Grupos primero, materias primero o combinado; Evaluaciones con lugar propio. |
| R6-GENERAL | DS-02 | PASS automatizado | Multiplicaciones y temas generales sin referencia literal; alineación pendiente explícita. |
| R6-CLASS | DS-02 + DS-00 | PASS automatizado | `includeActivity=false`, cero preguntas, sin componente y sin inferencia de relleno. |
| R6-EVALUATION | DS-02 + DS-00 | PASS local automatizado | Claves, rúbrica/cotejo estructural, revisión y CSV; sin notas oficiales. |
| R6-PHOTO | DS-01 + DS-02 + DS-00 | PASS automatizado / host BLOCKED | Múltiples fotos y resultado estructurado; visión real no acreditada. |
| R6-FILES | DS-01 + DS-00 | PASS simulado / host BLOCKED | Consentimiento, entrega y `files.remove`; falta confirmación física en Deska. |
| R6-RECOVERY | DS-00 + DS-03 | PASS automatizado | Migración v2→v3, evaluación, evidencia y resultado recuperables. |
| R6-QA | DS-04 | PASS automatizado / GO | Reauditoría cerró hallazgos 01–09; host, visión y borrado físico siguen BLOCKED. |

No se añaden proveedores, backend, Computer Use ni Marketplace. La reserva de USD 2 permanece protegida.

### Evidencia R6 integrada

| Área | Cambio | Responsable | Evidencia |
|---|---|---|---|
| Persistencia | Snapshot v3 y migración v2 sin pérdida | DS-01 | `tests/unit/r6-storage.test.mjs`; v2→v3 idempotente. |
| Perfil y navegación | Cuatro niveles, estructura académica, onboarding editable y ejes grupos/materias | DS-03 | `tests/unit/ui-r6.test.mjs`; `tests/qa/r6-ui-browser.mjs` 13/13. |
| Generación y clases | Referencias no verificadas, 1–6 segmentos, 0–5 preguntas y `includeActivity` | DS-02 | `tests/unit/r6-generation.test.mjs`; D0 conservado. |
| Evaluación | Resultados, criterios, rúbrica/cotejo, revisión, agregados y CSV | DS-00 + DS-02 | `tests/unit/evaluation-engine.test.mjs`; flujo de aplicación R6. |
| Archivos | Múltiples evidencias, consentimiento, estados y eliminación confirmada | DS-01 + DS-00 | `tests/unit/file-lifecycle.test.mjs`; `files.remove` simulado. |
| Integración | Contexto explícito sin asociación silenciosa y devolución al panel | DS-00 | `tests/unit/app.test.mjs`; suite 164/164. |
| UI/regresión | 360/600/900, foco, contraste, filtros y exportaciones offline | DS-03 + DS-04 | Edge headless R6/R5 y checker de panel sin red ni overflow. |
| Catálogo | Estado completo, parcial, pendiente o bloqueado para U01–U45/I01–I14 | DS-00 | `audit/R6_CAPABILITY_STATUS.md`. |
| Auditoría | NO-GO inicial, corrección y reauditoría final | DS-04 | `audit/R6_QA.md`, `audit/R6_QA_FIX.md`, `audit/R6_QA_RECHECK.md`, `audit/R6_QA_RECHECK_FINAL.md`. |

**Límites que no se convierten en PASS:** visión real, inferencia fotográfica nativa, timeout de `storage.js` en Deska posterior al fix y eliminación física confirmada en el host requieren una operación real autorizada. La UI y el SDK simulado no se presentan como esa evidencia.

## R7 — coherencia estructural y evaluaciones

**Baseline:** `0bc097b` sobre R6 (`df864e4` / producto `5f70ce0`).
**Objetivo:** corregir los fallos descubiertos en uso real: onboarding real, árbol lateral adaptativo, relaciones materia-grupo bidireccionales, contexto compartido y evaluación organizada por criterios/entregas.

| Bloque | Cambio | Estado | Evidencia |
|---|---|---|---|
| R7-A | Onboarding autoritativo de primera apertura y migración sin pérdida | PASS automatizado | `tests/unit/r7-domain.test.mjs`, Edge headless con `#aulion-onboarding`, capturas 360/600/900 |
| R7-B | Relación única `academicLinks` activa/archivada y edición desde Materias y Grupos | PASS automatizado | Relación idempotente, niveles incompatibles y historial probados |
| R7-C | Árbol lateral Grupo→Materia / Materia→Grupo | PASS headless | Capturas R7 y comprobación de `data-hierarchy`, ramas y hojas |
| R7-D | Contexto compartido entre hojas laterales y secciones | PASS headless | Hoja seleccionada abre Mis clases y prefija evaluación |
| R7-E | Formulario de evaluación simplificado | PASS headless | Sin finalidad ni nivel; materia/grupo obligatorios; clase filtrada |
| R7-F | Criterios en texto/archivos y páginas agrupadas por entrega | PASS local automatizado | Roles `criteria/evidence`, `deliveries`, varios lotes y resultados por entrega |
| R7-G | Migración v2/v3→v4 | PASS automatizado | v3 incompleto conserva solicitudes, clases y relaciones |
| R7-H | Revisión y aprobación humana secuencial | PASS automatizado | `provisional → reviewed → approved`; el agente no puede autoaprobar |
| R7-I | Visión real, persistencia nativa y borrado físico | BLOCKED host | Requieren runtime Deska autorizado; no se declaran PASS |

R7 añade `contracts/R7_REQUIREMENTS.md` y eleva `p0.contract.json` a revisión 7 sin crear acciones MCP nuevas. Las capturas se conservan en `audit/r7-visual/`.

## R8 — integridad operativa

**Base:** `68a5f21`.
**Estado:** correcciones locales implementadas; runtime nativo pendiente.

| Hallazgo | Corrección | Estado |
|---|---|---|
| E01 esquemas cerrados | Wire explícito, sin objetos vacíos; JSON acotado y validado | PASS local |
| E02 ofertas reemplazadas | Máximo 6 imágenes distintas y siguiente lote manual | PASS local |
| E03 puntuación ausente = cero | Omitido conserva; nulo deja pendiente; cero explícito se respeta | PASS local |
| E04 estados incompatibles | Canon minúscula, lectura de legado y agregación por categorías | PASS local |

Contrato documento en `contracts/R8_MCP.md`; contrato máquina en
`contracts/p0.contract.json`, revisión 8.

## Estado de milestones

| ID | Estado | Gate y evidencia |
|---|---|---|
| M0 | PASS | Repo, decisiones, modelos, roles, límite de concurrencia y delegación real comprobados. |
| M1 | PASS | Deska 2.10.0; SDK/acciones, agente Flash, permisos, instancia oculta, persistencia y visión comprobados. Evidencia en `audit/M1_DESKTOP.md`. |
| M2 | PASS | Contrato `aulion-p0` revisión 3, tres acciones, estados, límites, interfaces y D0 congelados; ver `audit/M2_CONTRACT.md`. |
| M3 | PASS | Deska real: carga, tres acciones MCP, `VALIDATED`, aprobación humana y persistencia. Evidencia en `audit/M3_M4_MANUAL.md`. |
| M4 | PASS | HTML 4/4 y 0/4, reinicio, ficha, clave, impresión y persistencia reales PASS. |
| M5 | PASS automatizado / R5 | Adaptación y visión conservadas; R5 sustituye la validación manual intermedia sin borrar evidencia previa. |
| M6 | PASS automatizado | DS-04 reauditó correcciones; `audit/R5_QA_RECHECK.md`. Runtime R5 Deska limitado. |
| M7 | IN PROGRESS | README y checkpoint reproducible listos; video/aceptación final dependen del propietario. |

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
| M1-SPIKE-PREP | DS-01 | PASS | Paquete aislado Desk Checklist y prueba de runtime completados; evidencia en `audit/M1_DESKTOP.md`. |
| M1-DESKTOP | Propietario + DS-01 | PASS | Deska 2.10.0; agente OpenCode/DeepSeek Flash high; lectura/escritura, permisos, instancia oculta, persistencia y visión reales. |
| M1-SEP | DS-02 | PASS | Fase 5 p. 49, columna quinto grado y hash oficial verificados; fixture `SYN-F5-FRAC-001` creado. |
| M1-UX | DS-03 | PASS | Patrón Community Panel y pantalla D0 documentados desde repo oficial. |
| M1-QA | DS-04 | PASS | Matriz en `audit/M1_PREP.md` y evidencia runtime en `audit/M1_DESKTOP.md`. |
| M2-CONTRACT | DS-00 | PASS | Contrato legible por máquina, interfaces, fixture/propuesta D0 y verificador reproducible. |
| M3-DESK | DS-01 | PASS | Manifiesto, adaptador, storage y oferta; prueba con cliente simulado 9/9. Runtime Desktop pendiente de M3. |
| M3-CORE | DS-02 | BUILD/PASS | Validación, estados, exportadores offline y skill; pruebas 32/32. |
| M3-UI | DS-03 | BUILD/PASS | Community Panel y estados reales; auditoría estática y montaje Node PASS. |
| M3-INTEGRATION | DS-00 | BUILD | `app.js` compone los tres frentes; prueba vertical Node 2/2 y verificador estático M3 PASS. |
| M3-FIX | DS-00 | PASS | Hallazgos QA-M3-01 a QA-M3-04 y R01 corregidos; `tests/unit/*.test.mjs` 47/47. Runtime Desktop sigue manual. |
| M3-QA-RECHECK | DS-04 | PASS | Segunda auditoría: Node gate PASS, Desktop BLOCKED; evidencia `audit/M3_QA_RECHECK.md`. |
| M4-EXPORT | DS-02 + DS-00 | PASS | Edge headless: 4/4 correctas, 0/4 incorrectas, reinicio, ficha sin clave, clave y cero red. |
| M4-PANEL | DS-00 | PASS | Panel compuesto en Edge headless: mount, acciones, aprobación, guardado SDK y responsive 360/600/900 PASS. |
| M3-MANUAL | Propietario + DS-00 | PASS | Tres acciones MCP reales, `VALIDATED`, aprobación humana y persistencia en Deska 2.10.0. |
| M4-MANUAL | Propietario + DS-00 | PASS | HTML, ficha, clave, impresión y reapertura reales; exportaciones coincidentes por SHA-256. |
| DSK-TIMEOUT-FIX | DS-01 + DS-00 | PASS | Escritura durable confirmada por lectura de vuelta; 49/49 pruebas Node. |
| M5-CONTRACT | DS-00 | PASS | Extensiones compatibles sin MCP nuevos; `contracts/M5_EXTENSIONS.md`. |
| M5-CORE | DS-02 | PASS | Adaptación 20 min con original intacto y 6 pruebas propias. |
| M5-AGENT | DS-01 | PASS | `files.put` y oferta de una imagen, sin inicio automático; 5 pruebas propias. |
| M5-UI | DS-03 | PASS automatizado | Controles reales, preview/consentimiento y responsive; prueba específica en Edge headless. |
| M5-INTEGRATION | DS-00 | PASS automatizado | `app.js` conecta adaptación y visión; regresión total 62/62 y panel gate PASS. |
| M5-MANUAL | Propietario + DS-00 | PENDING | Falta operación real de oferta/adaptación y visión en Deska 2.10.0. |
| R5-A-ZIP | DS-00 | PASS | 11 documentos extraídos y leídos; copia de referencia en `docs/relevo_20h_reference/`. |
| R5-A-DECISIONS | DS-00 | PASS | Decisiones R5, checkpoint, diseño base y skills por rol registrados. |
| R5-A-AUDIT | DS-00 + DS-01 | PASS | Contexto dinámico, wire, persistencia, aislamiento, export ledger y visión revisados. |
| R5-B-CONTEXT | DS-00 | PASS | D0 ya no controla el estado; solicitudes y perfil son datos editables. |
| R5-B-TECH | DS-01 | PASS | Snapshot v2, migración, recovery, cola y revisión. |
| R5-B-VISUAL | DS-03 | PASS | Workspace neutro/rojo vino y capturas reales. |
| R5-C-DOMAIN | DS-00 | PASS | Entidades, relaciones, reutilización y navegación. |
| R5-D-ENGINE | DS-02 | PASS | Registro tipado, generación estructurada, exportaciones y ledger. |
| R5-E-COMPONENTS | DS-02 + DS-03 | PASS automatizado | Doce familias con renderer offline y pruebas. |
| R5-F-QA | DS-04 | PASS automatizado | Seis bloqueos cerrados; 126/126, UI/filtros y 12/12 componentes PASS. |
| R5-W04-W06 | DS-02 | PARTIAL | Práctica/refuerzo asistidos; rúbricas y diagnóstico automático aplazados. |
| R5-QA-FIX | DS-00 | PASS | Hallazgos de aislamiento, referencia, idempotencia, vínculos, filtros y W04 corregidos; QA R5 7/7 y UI browser sin fallos. |
| R5-M6 | DS-04 | PASS automatizado | Auditoría del SHA corregido; runtime Deska real limitado, no simulado. |
| R5-M7-README | DS-00 | PASS | `README.md` con instalación, pruebas, privacidad y límites. |
| R5-M7-FREEZE | DS-00 | PASS con límites | Copia limpia 126/126; workspace original resuelve Flash/high. Sin tag final ni video. |

## Contratos P0 congelados

- `get_teacher_context` (`read`): perfil docente mínimo y contexto de la solicitud activa.
- `submit_activity` (`write`): guarda una propuesta versionada, valida y devuelve errores; no aprueba.
- `get_activity_status` (`read`): devuelve revisión, estado, errores y advertencias.
- Aprobación, exportación y estados visibles son acciones humanas locales.
- Contrato: `contracts/P0_INTERFACES.md` y `contracts/p0.contract.json`; verificación `node scripts\check-m2.mjs`.

## Bloqueos y operaciones humanas

| Bloqueo | Operación exacta | Evidencia esperada |
|---|---|---|
| Operaciones gráficas futuras | No usar Computer Use. Entregar al propietario instrucciones manuales exactas solo si son indispensables. | Confirmación de ejecución manual. |
| Saldo DeepSeek no comprobado | Consultar el saldo en el proveedor sin compartir la clave ni copiarla al repo. | Saldo disponible o confirmación de que se mantiene la asignación de USD 10. |

## Restricción permanente de Computer Use

La autorización temporal otorgada para finalizar M1 quedó revocada al completar `audit/M1_DESKTOP.md`. DS-00 y todos los subagentes no pueden usar Computer Use ni controlar mouse, teclado, escritorio, ventanas o aplicaciones, salvo una nueva autorización expresa del propietario. Las operaciones gráficas indispensables se documentarán como instrucciones manuales.

Prueba manual pendiente de M3: en Deska Desktop 2.10.0, cargar `<ruta-local-del-proyecto>\panel`, abrir una tarea local con una cuenta DeepSeek Flash y pedirle que lea `skills/aulion/SKILL.md`, use `get_teacher_context`, `submit_activity` y `get_activity_status`, y verificar que la propuesta queda validada en la UI y que los archivos HTML/ficha/clave se guardan localmente. No publicar en Marketplace.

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
| 2026-12-11 | M1 PASS en Deska Desktop. | Versión 2.10.0; acciones MCP reales, agente DeepSeek Flash high, instancia oculta, persistencia, inválidos, permisos y visión en `audit/M1_DESKTOP.md`. |
| 2026-12-11 | Computer Use revocado. | Prohibición permanente registrada en `AGENTS.md`, `PLAN.md` y perfiles DS-00 a DS-04. |
| 2026-12-11 | M2 PASS. | Contrato `aulion-p0` revisión 3, tres acciones, nueve estados, propuesta D0 y `node scripts\check-m2.mjs` en `audit/M2_CONTRACT.md`. |
| 2026-12-11 | M3 BUILD. | Trayectoria vertical integrada en Node; `tests/unit/*.test.mjs` 43/43 y `scripts/check-m3.mjs` PASS; runtime Deska pendiente de operación manual. |
| 2026-12-11 | M3 FIX. | QA independiente DS-04 y correcciones locales: 47/47 pruebas Node; ver `audit/M3_QA.md`, `audit/M3_QA_RECHECK.md` y `audit/M3_FIX.md`. |
| 2026-12-11 | M4 BUILD. | Prueba real de exportación offline en Edge headless PASS; evidencia en `audit/M4_BUILD.md`. |
| 2026-12-11 | M3/M4 PASS manual. | Deska 2.10.0: carga, acciones MCP, validación, aprobación, tres exportaciones, interacción y persistencia; ver `audit/M3_M4_MANUAL.md`. |
| 2026-12-11 | Timeout de escritura corregido. | `storage.set` no resuelto se confirma mediante lectura de `aulion.p0`; regresión total 49/49. |
| 2026-12-11 | M5 BUILD. | Adaptación y visión integradas sin MCP nuevos; 62/62 pruebas y panel headless PASS; gate manual pendiente. |
| 2026-12-11 | R5 A-E. | Contexto dinámico, workspace, motor tipado, 12 componentes, export ledger, README y auditoría; 126/126 pruebas. |
| 2026-12-11 | M6 PASS automatizado. | DS-04 cerró seis bloqueos y habilitó M6 con límites explícitos. |

## R10 — Folio Contraste integrado (revisión local)

Base R9 corregida + port selectivo del Folio Contraste aprobado. M0–M7 implementados en los alcances de `audit/R10_FINAL.md`; gate de release nativo sigue abierto. Suite local 270/270, runner offline Chromium 80/80 (incluye 56 verificaciones de navegación/tamaño), checks M1/M2/M3/skill exit 0. No se han acreditado inferencia, SDK nativo ni usuarios reales. No sobrescribir R9 posterior con HTML de demo. `audit/r10/changes.json` identifica delta; `scripts/build-r10-demo.py` genera la referencia navegable desde panel. Próxima prueba obligatoria: cargar carpeta panel en Deska y ejecutar casos nativos N01–N20, preservar snapshots y comprobar exportación/reapertura.

## R11 — corrección funcional final

Sobre la misma candidata final se corrigieron H01–H08 de `audit/R11_FINAL.md`: lotes, borrador y envío de evaluaciones, criterios, contexto académico, modo oscuro, verificador nativo, semántica de regeneración de materiales, expansión estable del árbol lateral y salto al contenido. Suite local 272/272; QA R5 7/7 con fixtures de contexto explícito actualizados; runner browser 94/94 con 600×900, formulario de evaluación completo, reintento de lote, tema oscuro, árbol persistente y humo de accesibilidad; verificador nativo 18/18. El propietario confirmó manualmente la persistencia del onboarding y perfil al cerrar y reabrir. Visión, lectura documental y eliminación física continúan sin certificación nativa.
