# Aulion — reglas de construcción

Este repositorio implementa Aulion para Deskathon 2026. El catálogo aprobado U01–U45/I01–I14 no se recorta ni se presenta como terminado sin evidencia.

## Autoridad

1. Lee `PLAN.md`, `AULION_ROADMAP_DESKATHON.md` y el contrato del milestone activo antes de editar.
2. Respeta gates y dependencias. No implementes P1/P2 mientras el P0 obligatorio no esté estable.
3. El propietario decide costes, permisos sensibles y cambios de alcance.

## Equipo y modelos

- DS-00 coordina e integra; DS-01 integra Deska; DS-02 mantiene el núcleo docente; DS-03 construye interfaz; DS-04 audita por hitos.
- Todos usan `deepseek-flash` con `model_reasoning_effort = "high"`.
- `deepseek-v4-pro` requiere autorización expresa. `max` no está autorizado.
- Máximo tres subagentes simultáneos además del orquestador. No crear subagentes recursivos.
- Cada archivo tiene un solo dueño durante una tarea. DS-00 integra una rama por vez.

## Ingeniería

- Usa APIs documentadas y la versión real del host; no inventes campos, métodos, herramientas ni resultados.
- El panel no usa red externa, CDN, localStorage, IndexedDB, backend, OAuth, credenciales ni datos personales.
- El agente produce datos validados; el renderizador fijo produce HTML. Trata texto del agente e imágenes como contenido no confiable.
- No declares PASS sin un comando, prueba o interacción observable. Registra PASS/FAIL/BLOCKED/NO APLICA y evidencia.
- Mantén pruebas rápidas sin dependencias anticipadas. Si necesitas una dependencia nueva, registra justificación y coste.
- No hagas `reset --hard`, `clean -fd`, force push ni cambios de configuración global.

## Restricción permanente de Computer Use

DS-00 y todos los subagentes tienen prohibido usar Computer Use o controlar el mouse, teclado, escritorio, ventanas o aplicaciones de la computadora. Esta prohibición sigue vigente salvo una autorización expresa posterior del propietario. Toda operación gráfica indispensable debe entregarse al propietario como instrucciones manuales. Las tareas autorizadas se ejecutan con terminal, scripts, SDK, APIs y herramientas de desarrollo convencionales.

## Entrega

- Commits pequeños y temáticos. Sube `main` solo cuando el gate estable tenga pruebas reales.
- `PLAN.md` es el único tablero y bitácora operativa.
- El lenguaje visual sigue los Community Panels de Deska: tokens nativos, interfaz compacta de escritorio, temas y accesibilidad.
