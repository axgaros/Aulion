# Fuentes y decisiones de destilación — 2026-12-11 (hora local del proyecto)

Se consultaron páginas públicas y código visible en los repositorios; las ramas main/master son referencias móviles, no SHAs fijados. No se ejecutaron ni instalaron productos externos, ni se copiaron instrucciones, código o activos de terceros. Las decisiones y ejemplos son redacción propia adaptada al contrato R8 del ZIP. Documentación de un producto acredita lo que describe, no su eficacia educativa, adopción cuantificada o implementación privada. La evidencia pedagógica se distingue de la técnica.

| ID | Fuente pública consultada | Evidencia y decisión aplicada |
|---|---|---|
| S01 | [OpenMAIC / understanding-by-design](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/understanding-by-design/SKILL.md) (main) | Diseño inverso: objetivo, evidencia y experiencia. P01 lo usa sin escenas, roster ni herramientas ajenas. |
| S02 | [OpenMAIC / stage-design](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/stage-design/SKILL.md) (main) | Orden de creación, comprobación del resultado persistido y edición diferenciada. SKILL y P06 exigen registro y estado real. |
| S03 | [OpenMAIC / deep-interactive](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/deep-interactive/SKILL.md) (main) | Interacción elegida por acción del alumno. P03 limita elección al registro Aulion, sin widgets externos. |
| S04 | [OpenMAIC / predict-observe-explain](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/predict-observe-explain/SKILL.md) (main) | Predecir, observar y explicar; se aplica a fracciones/datos cuando aporta evidencia. No promete simulaciones nuevas. |
| S05 | [OpenMAIC / deep-research](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/deep-research/SKILL.md) (main) | Prioridad del material, búsqueda acotada, comprobación y detener investigación innecesaria. P02 usa límites propios y herramientas disponibles. |
| S06 | [OpenMAIC / fact-check](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/fact-check/SKILL.md) (main) | Revisión de afirmaciones y correcciones. P02/P06 distinguen hechos de validación JSON. |
| S07 | [H5P Multi Choice / semantics.json](https://github.com/h5p/h5p-multi-choice/blob/master/semantics.json), [H5P Single Choice Set](https://github.com/h5p/h5p-single-choice-set/blob/master/semantics.json) (master) | Contratos de opciones y feedback; P03/P05 conservan separación contenido/renderizado y respuesta. Sin importar runtime. |
| S08 | [Wordwall / Features](https://wordwall.net/en/features) (DOC_ONLY) | Reutilización de contenido y cambio de plantilla; P03 restringe conversiones a equivalencia semántica y soporte real. |
| S09 | [Wayground / generación de evaluaciones](https://help.wayground.com/support/solutions/articles/158000405091-wayground-ai-generate-assessments-from-prompts-documents-videos-more) (DOC_ONLY) | Entradas desde documentos o prompts y edición posterior. P02/P05 separan extracción y generación. No importan su API ni sus formatos de carga. |
| S10 | [QuestionWell / Features](https://questionwell.org/features) (DOC_ONLY) | Preguntas, objetivos y material fuente; P02/P05 comprueban relación reactivo–fuente. No se promete exportación a servicios externos. |
| S11 | [Diffit / FAQ](https://web.diffit.me/faq) (DOC_ONLY) | Materiales diferenciados; P04 conserva significado y ajusta complejidad sin afirmar nivel lector medido. |
| S12 | [IES/WWC / Organizing Instruction and Study to Improve Student Learning](https://ies.ed.gov/ncee/WWC/PracticeGuide/1) (guía de práctica educativa, 2007) | Ejemplos resueltos y práctica, recuperación, representaciones y explicación. P01/P03/P04 los aplican como métodos según objetivo, no garantía individual. |
| S13 | [EEF / Feedback](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/feedback) (síntesis de investigación educativa) | Retroalimentación orientada al aprendizaje; P04/P05 exige error, estrategia y comprobación. No se trasladan tamaños de efecto a Aulion. |
| S14 | [Gradescope / AI-assisted grading and answer groups](https://guides.gradescope.com/hc/en-us/articles/24838908062093-AI-assisted-grading-and-answer-groups) (DOC_ONLY) | Rúbrica y revisión por entrega; P05 no agrupa automáticamente ni copia su mecanismo comercial. |
| S15 | [Deska / MCP for panels](https://www.deska.dev/docs/panel-mcp), [SDK](https://www.deska.dev/docs/panel-sdk) | Consentimiento en Send to task, tres acciones locales, lecturas diferidas según agente, seis imágenes. Se aplica el contrato del ZIP y se exige acreditación nativa. |
| S16 | [Agent Skills specification](https://agentskills.io/specification), [OpenCode / skills](https://opencode.ai/docs/skills/), [Deska / Marketplace](https://www.deska.dev/docs/store), [OpenAI skill-creator](https://github.com/openai/skills/blob/main/skills/.system/skill-creator/SKILL.md) | Skill con frontmatter, recursos relativos, carga selectiva y descubrimiento de proyecto. Una fuente canónica, copia distribuida verificable, sin instalación global ni publicación. |
| S17 | [OpenMAIC / pro-editing](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/pro-editing/SKILL.md) (main) | Edición localizada de recurso existente, no regeneración indiscriminada. P04 protege identidad y revisiones. |
| S18 | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Legibilidad y alternativas de interacción; P06 exige no prometer accesibilidad no demostrada. |

## Descartes deliberados

- No se importan llamadas `create_stage`, `generate_scene`, `ask_user`, escenas, roster, voz, runtimes H5P ni HTML generado por modelos: no pertenecen al contrato de Aulion.
- No se importan repositorios completos, prompts privados, scripts de terceros, contenido comercial o licencias sin revisar. Se adaptan conceptos, no código ni texto de terceros.
- No se añaden motores, UI, navegación, backend, nuevos agentes de producción ni permisos. No se mide eficacia en alumnos ni se prueba una cuenta comercial.
- No se promete que una fuente pueda abrirse en el host por el mero hecho de estar citada aquí. Las URLs se usan como referencias de mantenimiento, no instrucciones de envío MCP.

## Ampliación R9 de generación parametrizada (segunda entrega)

| ID | Fuente consultada | Mecanismo aplicado y descarte |
|---|---|---|
| G01 | [H5P semantics](https://h5p.org/semantics), [Multi Choice](https://github.com/h5p/h5p-multi-choice/blob/master/semantics.json), [Question Set](https://github.com/h5p/h5p-question-set/blob/master/semantics.json), [Drag Question](https://github.com/h5p/h5p-drag-question/blob/master/semantics.json) | Esquemas declarativos, tipos, opciones, claves, feedback y contenido independiente del runtime. Descriptores generados desde el registro Aulion, validación por allowlist, no importar H5P ni su editor. |
| G02 | [Wordwall Features](https://wordwall.net/en/features) (DOC_ONLY) | Reutilización de contenido y plantillas; convertir exclusivamente pares ↔ tarjetas sin pérdidas. No copiar su UI ni afirmar equivalencia de todas las actividades. |
| G03 | [Numbas](https://github.com/numbas/Numbas), [question variables](https://docs.numbas.org.uk/en/latest/question/reference.html), [tutorial](https://docs.numbas.org.uk/en/latest/tutorials/write-question.html) | Valores variables y clave derivada del cálculo; helper de operaciones enteras, semilla, validación y fallos explícitos. No importar JME, evaluadores libres ni motor de exámenes. |
| G04 | [QuestionWell](https://questionwell.org/features) (DOC_ONLY) | Selección de preguntas y formatos derivados; banco efímero con IDs, selección y puntuación, sin copiar bancos externos ni crear servicio. |
| G05 | [Educaplay](https://www.educaplay.com/support-center/create-educaplay-games-from-chatgpt-gemini-or-claude/) (DOC_ONLY) | Solicitud natural que termina en recurso estructurado; no añadir formatos, gamificación, cuentas, API o integración comercial. |
| G06 | [OpenMAIC stage-design](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/stage-design/SKILL.md), [deep-interactive](https://github.com/THU-MAIC/OpenMAIC/blob/main/skills/agent-runtime/deep-interactive/SKILL.md) | Crear, comprobar y separar edición; conservar propósito de interacción. No importar su runtime ni escenas. |
| G07 | [Deska MCP](https://www.deska.dev/docs/panel-mcp) | Conservar acción y esquema real; preflight por script sólo con terminal autorizada, fallback por datos. No añadir acciones/permisos. |

Ramas públicas móviles, consultadas el 11 de diciembre de 2026 local; no se fijaron SHAs externos ni se ejecutaron productos comerciales. Los patrones anteriores son evidencia de mecanismos existentes, no de eficacia pedagógica de Aulion. Implementación original sin incorporar código, assets ni instrucciones copiadas de terceros.
