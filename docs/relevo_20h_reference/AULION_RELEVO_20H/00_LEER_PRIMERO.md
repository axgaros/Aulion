# AULION · decisión de producto y relevo ejecutable
**11 de diciembre de 2026 · Deskathon · revisión propuesta R5 · NO es código implementado**

## Mandato para Codex / DS-00
No reiniciar. La copia aportada ya contiene un panel y M0–M4 registrados como PASS, M5 en BUILD. El primer problema es que funciona como una demostración de fracciones, no como un espacio de trabajo docente general. El segundo es que un motor de preguntas de opción múltiple no constituye por sí solo un método pedagógico. El tercero es que la evidencia de Desktop y el contrato publicado de MCP presentan un posible conflicto. La nueva decisión es consolidar el núcleo, generalizar la entrada, convertir el material del maestro en un paquete listo para enseñar, conservar su estilo confirmado y cerrar el ciclo con una adaptación de la misma clase.

**Producto:** Aulion, un taller de clase continua dentro de Deska. El maestro abre una solicitud o retoma una clase; el agente prepara el trabajo, el docente decide, el sistema verifica las invariantes y produce recursos que pueden usarse sin internet después de exportarlos. Una sola superficie; nueve procedimientos en el fondo, no nueve aplicaciones.

**Éxito mínimo nuevo:** una persona no técnica puede cambiar tema/grado/tiempo dentro del catálogo comprobado, confirmar su contexto, enviar una tarea real, revisar un paquete con fuente y obtener el HTML, ficha y clave. Puede volver al ejemplo probado y conservar el original. Si se queda sin tiempo puede acortar una clase. Una segunda referencia SEP comprobada es más valiosa que agregar diez generadores. Si se dispone de capacidad, mostrar un recurso interactivo de manipulación de fracciones y el cierre de la clase mediante observaciones agregadas.

**Nada de reconstruir OpenMAIC.** Se destilan sus contratos de escenas, generación por etapas, perfiles de estilo con evidencia, revisión de contenido y edición localizada. Deska es el host y OpenCode/DeepSeek el agente docente probado en los registros aportados. Codex orquesta el desarrollo con DS-00/01/02/03/04, Flash high, presupuesto ya autorizado, sin agente recursivo, sin Computer Use ni nuevo servicio de inferencia. No abrir cuentas de alumnos. No publicar en Marketplace para poder demostrar.

## Orden de lectura (fuente de verdad)
1. Este archivo y `01_AUDITORIA.md`: estado, precedencia y decisiones. Comparar con el HEAD real antes de cambiar nada.
2. `02_MATRIZ_NUEVA.md`: análisis del corpus y trazabilidad C/N/U/I. No ejecutar todas las filas.
3. `03_PRODUCTO_UX.md`: experiencia, onboarding, metodología y entregables.
4. `04_CONTRATOS_Y_METODOS.md`: invariantes, arquitectura, seguridad y fundamentos.
5. `05_PLAN_20H.md` y `06_TASKS.json`: orden ejecutable, dependencias, propietarios, gates y recortes.
6. `07_FUENTES.md`: fuentes verificadas y pendientes; `08_PRUEBAS.md`: aceptación y demo. `09_BASELINE_TESTS.txt` es resultado real de las pruebas unitarias sobre una copia aislada, no sobre el equipo del usuario.

7. `10_PROMPT_CODEX.md`: prompt inicial para DS-00, copiar después de incorporar el paquete en el repositorio.

Los archivos de Aulion `PLAN.md`, `AGENTS.md`, `contracts/p0.contract.json`, `contracts/P0_INTERFACES.md` y `contracts/M5_EXTENSIONS.md` siguen siendo autoridad sobre estado, restricciones y contratos en vigor hasta que se apruebe explícitamente un cambio compatible. El roadmap define catálogo U/I, la matriz original conserva N/C/F. Este paquete es una propuesta de delta, no una sustitución silenciosa. Incorporar como `docs/relevo-r5/`, enlazar desde PLAN.md y actualizar estado solo con evidencia. Si el propietario mantiene decisiones más restrictivas, prevalecen.

## Qué cambia respecto a Aulion actual
- De D0 fijo a contexto y solicitudes reales; el ejemplo sigue disponible de forma explícita.
- De validación estructural a revisión de procedencia, coherencia y trabajo cognitivo; ninguna puntuación artificial de calidad pedagógica.
- De opciones dispersas a tres trabajos principales: Preparar, Adaptar y Reforzar. Un catálogo de procedimientos accesible por búsqueda/intención, sin presentar las 59 capacidades como hechas.
- Tres caminos de entrada al mismo perfil: rápido, desde material, detallado. El maestro nunca necesita conocer qué es un MCP, una skill, un token o un modelo.
- De un quiz a una unidad mínima de recursos coherentes y versionados; una interacción visual basada en matemática exacta, si hay tiempo después de cerrar los gates.

**Bloqueos conocidos:** no se ejecutó Deska Desktop desde este análisis; no se reprodujeron las pruebas gráficas previas. Se inspeccionó la copia ZIP y se ejecutaron pruebas unitarias Node (63/63 PASS). La ejecución de un agente real con la versión nueva, la persistencia entre proyectos, la visión de M5 y el flujo de onboarding nuevo siguen pendientes. No se modificó GitHub. Las estimaciones de tiempo son topes de ingeniería, no garantías. Seewo se corroboró en prensa, WenShu se identificó provisionalmente como 文枢 AI, y NineClaw/Feixiang tienen documentación pública de producto, no auditoría independiente de sus resultados.
