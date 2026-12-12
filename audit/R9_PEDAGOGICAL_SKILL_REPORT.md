# R9 — entrega de especialización pedagógica de producción

**Base inspeccionada:** `Aulion (2).zip`, HEAD histórico `c909667` (`docs:clean-r8-audit`), contrato aulion-p0 revisión 8. El ZIP, no un checkout de GitHub ni un supuesto R9 posterior, es la autoridad de esta entrega. La inspección de Git sobre una copia extraída mostró diferencias de trabajo; no se revirtió ni normalizó ningún archivo original. El índice Git original se conserva en el ZIP final. No se hizo commit, push ni publicación.

## Cambios

- Modificados únicamente cuatro archivos canónicos preexistentes: `skills/aulion/SKILL.md`, `references/ACTIVITY_TYPES.md`, `references/OUTPUTS.md`, `references/PEDAGOGY.md` (rutas relativas a la skill en los tres últimos casos). `PRIVACY.md` original queda intacto y obligatorio.
- Añadidos seis procedimientos especializados, dos referencias pedagógicas (niveles y disciplinas), registro de 18 fuentes/grupos, índice y 12 ejemplos originales de motores. 27 archivos en la skill canónica y 27 en su copia de distribución `.agents/skills/aulion/`; copia exacta, no una segunda fuente de verdad.
- Añadidos `scripts/check-aulion-skill.mjs`, `tests/unit/r9-pedagogical-skill.test.mjs`, `docs/R9_PEDAGOGICAL_SKILL_INTEGRATION.md`, este informe, hashes y casos nativos pendientes. Se conserva PLAN.md como tablero original; no se crea otro roadmap.
- Todos los archivos originales de `panel/`, `.codex/`, `skills/roles/`, contratos, diseño, ejemplos y pruebas históricas quedan byte a byte intactos. Sin dependencias nuevas, backend, nuevos agentes, motores, UI o permisos.

## Evidencia ejecutada localmente

| Comprobación | Resultado |
|---|---|
| Baseline `node --test tests/unit/*.test.mjs` antes de cambios | PASS 179/179 |
| `node --test tests/unit/r9-pedagogical-skill.test.mjs` | PASS 15/15 |
| Regresión total después de cambios | PASS 194/194 |
| Ejemplos didácticos nuevos | PASS 12/12 en motores locales, respuesta positiva/negativa, render, reset, imprimible y propuesta local |
| `node scripts/check-aulion-skill.mjs --sync` y verificación sin sync | PASS, 27 archivos y hashes coincidentes |
| `node scripts/check-m1.mjs` | PASS, chequeo documental/estático; referencia a evidencia histórica M1 no equivale a nuevo runtime |
| `node scripts/check-m2.mjs` | PASS, gate de contrato |
| `node scripts/check-m3.mjs` | PASS, gate estático, `desktopRuntime: MANUAL_OPERATION_REQUIRED` |
| Deska nativo, carga/invocación real de skill y referencias, generación con modelo | BLOCKED / NO EJECUTADO en este entorno |
| Evaluación pedagógica por docentes/alumnos reales | NO EJECUTADA |
| Eficacia educativa, ahorro de tokens y coste medido | NO MEDIDOS |
| Validación externa oficial Agent Skills | NO EJECUTADA; comprobación estructural local de frontmatter y enlaces |

## Hallazgos y límites

1. `evaluationPlan` existe en validación y flujo local, pero no en el input MCP de `panel/panel.json`; `app.js` contiene una oferta que lo solicita. El contrato escrito y la implementación de frontera discrepan. La prueba nueva acredita la diferencia, no la corrige. La skill informa el bloqueo y evita campos no declarados. Se requiere intervención posterior de DS-01/DS-02 con coordinación de DS-00, no incluida en esta modificación de skills.
2. `referenceId` es string opcional en wire; no se envía null a un esquema que no lo declara. El validador local admite ausencia con alineación pendiente, probado en los 12 casos y clase sin actividad.
3. Las reglas pedagógicas no sustituyen validación técnica ni criterio humano. Los nuevos tests son deterministas sobre datos sintéticos de autoría propia, no actividades generadas por un modelo. No se presume uso efectivo por haber colocado archivos en `.agents/skills`.
4. Las fuentes son documentación y repositorios públicos consultados. No se importó código ni instrucciones literales de terceros. No se probaron versiones comerciales ni se verificó una métrica de adopción de cada plataforma. Los repos upstream se referencian por rama visible, no por commit fijado. Se distingue evidencia técnica de investigación pedagógica (IES/EEF).
5. El catálogo U/I y los bloqueos de R8/R9 se mantienen. Este paquete no es aprobación del freeze R9.

**Siguiente aceptación:** verificar carga real y ejecutar los casos sintéticos de `R9_PEDAGOGICAL_SKILL_NATIVE_CASES.md` en una tarea de Deska. Conservar todos los controles y no modificar interfaz sin autorización.
