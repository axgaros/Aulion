# Aulion — reglas de construcción

Este repositorio implementa Aulion para Deskathon 2026. El catálogo aprobado U01–U45/I01–I14 no se recorta ni se presenta como terminado sin evidencia.

## Autoridad

1. Lee `PLAN.md`, `AULION_ROADMAP_DESKATHON.md` y el contrato del milestone activo antes de editar.
2. Respeta gates y dependencias. No implementes P1/P2 mientras el P0 obligatorio no esté estable.
3. El propietario decide costes, permisos sensibles y cambios de alcance.

## Evolución R5

- Aulion es un espacio de trabajo docente local con perfil, materias, grupos, unidades, clases, actividades, materiales y revisiones.
- Navegación principal: Inicio, Mis clases, Actividades, Materiales, Materias, Grupos y Preferencias.
- Materia es una entidad organizativa propia; no sustituye el campo formativo oficial SEP.
- Una actividad puede existir sola, originarse en una clase y reutilizarse en varias clases sin duplicar el material.
- El motor educativo usa componentes tipados y un registro extensible. El agente produce datos estructurados; el código local valida, calcula, adapta y renderiza.
- Diseño sobrio inspirado en principios de Notion y Linear adaptados a Community Panels: sidebar compacta, jerarquía, contenido protagonista, búsqueda local, filtros y acciones contextuales.
- Paleta histórica R5: grises neutros y rojo vino, sustituida expresamente por Folio Contraste en R10 (ver última sección).
- R5 integra Fases A-F en `PLAN.md`; `AULION_ROADMAP_DESKATHON.md` sigue siendo el roadmap histórico y el catálogo U/I no se recorta.

## Carga de especialización

Las reglas base permanecen breves. Cada rol consulta bajo demanda su referencia en `skills/roles/` y el contrato o diseño correspondiente. No cargar bibliografía extensa salvo para la tarea activa.

## Evolución R6: estructura docente

- Aulion conserva una plataforma estructurada y predecible; no se convierte en un chatbot de intención primero.
- La navegación añade Evaluaciones a Inicio, Mis clases, Actividades, Materiales, Materias, Grupos y Preferencias.
- Preescolar y primaria priorizan grupos; media superior prioriza materias; secundaria y perfiles multinivel usan organización adaptable.
- El onboarding configura perfil, niveles, grados/semestres, materias/campos, grupos, duración, recursos y preferencias. No genera una clase de ejemplo.
- Toda solicitud usa contexto explícito y objetivo visible; nunca se asocia silenciosamente a la primera clase, materia o grupo.
- Las clases declaran `includeActivity`; una clase sin actividad no genera preguntas, cuestionarios ni componentes.
- La generación usa lenguaje natural dentro de Actividades, sin selector visible de familias técnicas.
- Sin referencia oficial verificada se permite generar con `alignmentStatus: unverified_requires_review`; no se inventan datos curriculares.
- Evaluación, evidencia, archivo y resultado son entidades distintas. El snapshot v3 no guarda blobs y ningún resultado es nota oficial.
- Retirar de la UI, borrar la referencia y eliminar en el host son estados distintos. `files.remove` sólo se acredita con confirmación real.
- El estado del catálogo se mantiene en `audit/R6_CAPABILITY_STATUS.md`; parcial, pendiente y bloqueado no equivalen a terminado.

## Evolución R7: coherencia estructural

- El onboarding sustituye el workspace cuando no existe un perfil listo; no es una tarjeta secundaria.
- `academicLinks` es la única relación materia↔grupo y conserva vínculos archivados cuando se desvincula.
- La barra lateral cambia su jerarquía real: Grupo→Materia o Materia→Grupo.
- Seleccionar una hoja conserva materia y grupo entre secciones; los formularios heredan ese contexto.
- La evaluación principal sólo pide nombre, materia, grupo, clase opcional y criterios. No expone finalidad ni nivel.
- Criterios y trabajos tienen roles de archivo distintos. Cada página es una evidencia y se agrupa en una entrega mediante `deliveryId`.
- Una evaluación admite varios lotes y conserva todos sus resultados por entrega.
- La aprobación local exige `provisional/needs_review -> reviewed -> approved`; el agente no puede autoaprobar.
- Snapshot v4 migra v2/v3. Visión real, persistencia nativa y borrado físico siguen sujetos al runtime de Deska.

## Evolución R8: integridad operativa

- Los esquemas MCP son cerrados: no se usan objetos vacíos como comodines ni se superan cuatro niveles.
- Los modelos internos ricos se convierten en una frontera wire explícita.
- Las ofertas visuales admiten seis imágenes distintas; una nueva sustituye la anterior.
- Los lotes siguientes de una evaluación se preparan de forma explícita y se persiste su progreso.
- Una puntuación omitida no es cero; `null` sólo deja pendiente mediante una operación intencional.
- Los estados de revisión usan minúsculas y la agregación conserva las cuatro categorías.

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
- No conviertas un runtime de Deska no automatizable en bloqueo global: acredita unitarias, integración, navegador headless, contratos y documenta el límite real.

## Restricción permanente de Computer Use

DS-00 y todos los subagentes tienen prohibido usar Computer Use o controlar el mouse, teclado, escritorio, ventanas o aplicaciones de la computadora. Esta prohibición sigue vigente salvo una autorización expresa posterior del propietario. Toda operación gráfica indispensable debe entregarse al propietario como instrucciones manuales. Las tareas autorizadas se ejecutan con terminal, scripts, SDK, APIs y herramientas de desarrollo convencionales.

## Entrega

- Commits pequeños y temáticos. Sube `main` solo cuando el gate estable tenga pruebas reales.
- `PLAN.md` es el único tablero y bitácora operativa.
- Las pruebas se automatizan con Node, Edge headless, SDK, CLI y APIs compatibles. Computer Use sigue prohibido.

## Evolución R10: Folio Contraste

- Identidad aprobada: índigo #3545D4, lienzo #EDF1F8, blanco #FFFFFF, tinta #17233D, amarillo #FFD35A; turquesa #007765 y coral #C14C34 como categorías. No cambiar paleta sin aprobación.
- R9 es autoridad de lógica, contratos y skills. No restaurar módulos del HTML histórico.
- Autoría local: helpers R9, nueva solicitud validada, revisión humana, origen inmutable y exportación por identidad de revisión.
- Demostración autónoma y panel nativo se construyen desde el mismo árbol; el SDK simulado vive sólo en tests/browser. No publicar ni afirmar inferencia nativa a partir del mock.
