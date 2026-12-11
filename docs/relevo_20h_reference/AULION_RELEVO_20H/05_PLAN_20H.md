# Plan de construcción R5 — 20 horas transcurridas, no 20 horas por agente

## Qué se conserva y qué se entrega
R5 es un delta sobre M0–M7, no una nueva implementación. `PLAN.md` histórico es el único tablero vivo: añadir enlace a este paquete y registrar R5-M0..M5 como puertas de continuación de M5/M6/M7. M0–M4 históricos permanecen registrados, no reetiquetar PASS automáticamente para nuevos cambios. El propietario autoriza el delta; no alterar contrato P0 ni ampliar permisos sin motivo y revisión. Presupuesto heredado USD 10 total / 8 construcción / 2 reserva; saldo real por confirmar. No Computer Use ni automatizar interacción gráfica del equipo; las operaciones gráficas de Deska las hace el propietario. No nuevos proveedores, no Pro, no Max.

## Camino crítico y recortes
| Ventana desde T0 | Gate | Resultado obligatorio | Si falla |
|---|---|---|---|
| 0–2 h | R5-M0 | Estado real, D0 y compatibilidad MCP/ACK, coste disponible | Parar ampliación; preservar versión estable y localizar defecto. |
| 2–7 h | R5-M1 | 3 onboardings, contexto editable, 2 referencias SEP, nuevo request, prueba real | Simplificar historial, no cubrir otros grados con referencias inventadas. |
| 7–11 h | R5-M2 | Paquete coherente, revisión, guardado correcto, artefactos offline | Mantener tres archivos, plan dentro de clave; retirar formatos no probados. |
| 11–14 h | R5-M3 | Adaptación real y nota colectiva/refuerzo, original intacto | Priorizar adaptación; refuerzo textual solo si se prueba. |
| 14–16 h | R5-M4 | Opcional: laboratorio y foto sintética con consentimiento | Ventana para correcciones si cualquier gate pendiente. |
| 16–20 h | R5-M5 | Freeze, pruebas, instalación, documentación y video | Último estado realmente estable, no features nuevas. |

Son topes de planificación y estimaciones heurísticas, no tiempos medidos. Las tareas internas pueden solaparse si sus escrituras no colisionan. DS-00 es el dueño de app.js y de integración. La reserva de M5 es de 4 h; si el reloj se desvía, congelar antes, no compensar reduciendo pruebas. La fecha oficial de agenda es 12 dic 2026 12:00 Guadalajara; confirmar hora local y ventana real. No confundir el reloj del hackatón con las 20 horas solicitadas.

## Orquestación de construcción: Codex, no un framework dentro de Aulion
Usar configuración local que ya pasó en Aulion: cinco perfiles, `deepseek-flash` y `high`, máximo 3 subagentes simultáneos además de DS-00. Documentación de Codex actual describe delegación, límites y perfiles; la sintaxis de una versión puede diferir de la CLI 0.175.0 registrada. Primero `node scripts/check-codex-config.mjs`, comprobar modelo/proveedor resuelto y hacer una tarea corta real de DS-04. No sobrescribir `.codex/config.toml` por un ejemplo actual ni mostrar claves. Si no se puede delegar, DS-00 procesa paquetes secuenciales o el propietario inicia sesiones Flash separadas; no simular un subagente.

La coordinación se basa en **DAG de tareas + propiedad exclusiva de archivos + integración por gates**. No usar LangGraph, CrewAI, AutoGen, Redis, colas nuevas, SDK de agentes ni un proceso que genere código automáticamente sin revisión: ya existe Codex y su control de sesiones. El DAG expresa precedencia; el camino crítico es la cadena de puertas. Cada tarea del JSON define límites, aceptación y recorte. En M1, núcleo, UI y SDK son tres ramas en paralelo a partir de contrato congelado; integración solo cuando las tres pasan. En M2 y M3, dos ramas. En M4, extras independientes; M5 comienza con versión congelada, y el QA final se repite si se integró un opcional. No paralelizar dos tareas que escriban el mismo archivo. DS-04 audita y propone cambios, no arregla silenciosamente lo que evalúa.

### Reglas de ejecución
- Preflight: `git status --short`, `git branch --show-current`, `git rev-parse HEAD`, `git log -5 --oneline`, revisar `PLAN.md`, `AGENTS.md`, contratos y scripts. No hacer reset/clean ni tocar configuración global. Leer HEAD real y comparar con copia ZIP. No asumir rama remota actual. Comprobar saldo y proveedor con mecanismo ya autorizado sin volcar secretos.
- Para paralelizar, crear worktrees limpios desde el SHA congelado por tarea: `git worktree add -b r5/<id> <ruta-nueva> <sha-base>` (adaptar rutas al SO y confirmar que no existen). Cada agente recibe su ruta, ID, alcance y prueba. No reusar worktrees históricos con rutas de otra máquina. No introducir `.git` de ZIP en el repo activo. Si no hay sesiones independientes verificables, ejecutar en serie.
- Antes de integrar: diff restringido al file_scope, test del worker, revisión de DS-00, test conjunto y commit pequeño. No merge masivo a main. Si cherry-pick o merge falla, abortar esa operación y resolver explícitamente; no borrar trabajo ajeno. No push sin autorización del propietario conforme al flujo de repo. Cada gate tiene commit, comandos, resultado, prueba manual cuando aplique y limitación. No hacer commits de claves, capturas privadas ni materiales reales de menores.
- Cada paquete de delegación contiene: objetivo, contexto mínimo y archivo exacto de contrato, paths autorizados/prohibidos, fixture, prueba de salida, límite de intentos y tiempo/coste, formato de respuesta. Leer solo documentos pertinentes; no enviar 100 KB de matriz a cada modelo cada turno. Enviar resumen + localizador y pedir lectura de sección si cambia algo. Usar máximo 2 intentos ante el mismo error y escalación a DS-00; no repetir ciclos sin hipótesis. Una tarea vencida devuelve diff parcial, fallo y fallback; no declara éxito.
- DS-00 controla el presupuesto por consumo que realmente reporta el proveedor. Antes de cada gate registrar total gastado y saldo si visible. No asumir que un alias local tiene tarifa oficial idéntica. Al alcanzar USD 8 de desarrollo, detener ampliaciones y proteger USD 2; cualquier exceso requiere permiso. No forzar más modelos ni claves para el maestro. Si no se puede verificar coste, detener delegaciones amplias y pedir confirmación concreta al propietario.

### Rutas de intervención manual
Propietario abre el proyecto y carga panel desde carpeta, autoriza MCP, usa tarea local OpenCode/DeepSeek, lee skill, confirma oferta, revisa y guarda. Capturas/evidencia bajo consentimiento: panel instalado, llamada read/write/read, resultado revisable, guardado real, adaptación. DS-00 proporciona comandos no gráficos y guía de clics; no dirige el mouse ni la ventana. Nunca equiparar pruebas Node/headless con prueba real en Deska. No depende de aprobación Marketplace. Si se verifica un problema de host sin solución, mantener versión anterior y declarar qué no se pudo mostrar.

## Paquetes de trabajo
`06_TASKS.json` es índice operativo, no sistema de ejecución. Las estimaciones son esfuerzo de cada tarea, los gates son tiempo transcurrido. Las dependencias de R5-42 son condicionales: SKIP válido para un extra y no bloquea R5-50. El orquestador registra SKIP con motivo. Si un gate falla, las tareas dependientes no se lanzan, excepto trabajo explícito de reparación. El QA final debe comprobar HEAD de freeze y no una rama anterior.

| Tarea | Dueño | Min orientativos | Dependencias | Aceptación |
|---|---|---:|---|---|
| R5-00 | DS-00 | 20 | — | HEAD real, git status, saldo, configuración comprobada; baseline etiquetado en PLAN; ejecutar node --test tests/unit/*.test.mjs. |
| R5-01 | DS-01 | 45 | R5-00 | Contrastar wire real con SDK, mapear errores, probar persistencia y ACK; conservar D0. |
| R5-02 | DS-00 + propietario | 40 | R5-01 | D0 completo en Deska; tres acciones reales, error/reintento, lectura durable y persistencia; registrar evidencia manual. |
| R5-10 | DS-00 | 25 | R5-02 | Congelar delta local, IDs, revisiones, límites y callbacks; sin cambio de wire P0 no aprobado. |
| R5-11 | DS-02 | 65 | R5-10 | Perfil/solicitud normalizados, referencia de decimales quinto p49 comprobada; parser de texto etiquetado, ambigüedad y validación; D0 sin regresión. |
| R5-12 | DS-03 | 90 | R5-10 | Onboarding rápido/automático/detallado, ejemplo, contexto editable, navegación compacta y teclado. |
| R5-13 | DS-01 | 65 | R5-10 | Snapshot v2/migración segura, oferta fiel al request, cancelar no cambia estado; límite y limpieza documentados. |
| R5-14 | DS-00 | 80 | R5-11, R5-12, R5-13 | Unir core/SDK/UI, dos temas distintos, cambiar tiempo/recursos, persistir y recuperar; nueva solicitud no acepta resultado anterior. |
| R5-15 | DS-04 + propietario | 45 | R5-14 | E2E onboarding de tres modos, D0 y segundo tema con tarea real; errores de perfil claros. |
| R5-20 | DS-02 | 75 | R5-15 | Objetivo→evidencia→actividad, fuente rastreable, clave revisable, plan/ficha/HTML coherentes, HTML seguro y autónomo. |
| R5-21 | DS-03 | 60 | R5-15 | Resultado jerarquizado, controles claros, fuente y límites visibles, checklist docente sin fricción, estados individuales de guardado. |
| R5-22 | DS-00 | 65 | R5-20, R5-21 | Export ledger por revisión/tipo; cancelar/éxito parcial correcto; aprobación humana y nueva generación no heredan exportación. |
| R5-23 | DS-04 + propietario | 55 | R5-22 | Abrir HTML offline, probar acierto/error/reinicio, ficha sin clave, imprimir, coherencia de referencia y plan; segundo tema probado. |
| R5-30 | DS-02 | 50 | R5-23 | Adaptación conserva original, nueva duración real y objetivos; observación colectiva genera solicitud de refuerzo no diagnóstica. |
| R5-31 | DS-03 | 45 | R5-23 | Retomar, adaptar y reforzar con texto colectivo, vista de cambios y restaurar original; no botones ficticios. |
| R5-32 | DS-00 | 45 | R5-30, R5-31 | Solicitud hija con contexto propio; probar que 21 min se rechaza en adaptación de 20; original intacto. |
| R5-33 | DS-04 + propietario | 40 | R5-32 | Adaptación y refuerzo reales, retorno a original, persistencia y regresión; registrar evidencia. |
| R5-40 | DS-02 | 60 | R5-33 | Laboratorio de fracciones tipado, matemáticas exactas y prueba de dominio; papel y teclado; sin scripts libres. |
| R5-41 | DS-01 | 45 | R5-33 | Una foto sintética, consentimiento antes de put, remove y errores; no afirmar borrado en conversación/proveedor. |
| R5-42 | DS-00 + DS-04 | 40 | R5-40, R5-41 | Solo integrar extensiones con evidencia; probar offline y/o foto real sintética; registrar SKIP si no se incluyen. |
| R5-50 | DS-04 | 70 | R5-33 | Regresión de todos los gates y pruebas de seguridad, responsive, usabilidad; estado PASS/FAIL/BLOCKED y evidencia; repetir si se integra R5-42. |
| R5-51 | DS-00 + propietario | 100 | R5-50 | Freeze, instalación limpia, grabación reproducible ≤2 min si reglas confirman, evidencia de acciones y salida, entregar antes de fecha oficial. |

## Qué no implementar
LMS, chatbot propio, RAG nacional, base escolar, seguimiento individual, OCR masivo, creación libre de JS por agente, backend, SSO, scraping, integraciones cloud, agenda sincronizada, 3D/TTS, clonación de estilo de personas, evaluación automatizada de respuestas abiertas, multigrado combinatorio, habilidades sin evidencia. Los U/I/C permanecen en matriz con su prioridad y límites; no son commits pendientes automáticamente. Mantener los tres accesos solo si producen resultado real; ocultar el que no tenga salida en freeze. Aulion debe seguir siendo una extensión nativa, no una plataforma alternativa a Deska.
