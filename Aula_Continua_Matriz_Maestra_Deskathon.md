# Aulion — Matriz maestra de capacidades docentes

**Deskathon 2026 · México / Jalisco · 10 de diciembre de 2026**  
**Revisión 4 — corrección de identidad y equipo; conserva la revisión 3 y sus IDs.**  
**Estado:** especificación vigente; no implementación.  
**Nombre definitivo:** Aulion.
**Ruta de trabajo:** `C:\Users\axelg\Documents\Aulion`.

> **DECISIONES DEFINITIVAS DEL PROPIETARIO (10 dic 2026).** Presupuesto DeepSeek total USD 10: USD 8 para desarrollo y USD 2 de reserva para contingencias/demo. DS-00, DS-01, DS-02, DS-03 y DS-04 usarán `deepseek-flash` con razonamiento `high`, incluido frontend; Pro requiere autorización expresa y Max no está autorizado. El cliente de desarrollo es Codex. El repositorio GitHub ya existe y es público. Máximo tres subagentes simultáneos además del orquestador. DS-04 interviene por hitos. El catálogo funcional U01–U45/I01–I14 permanece aprobado e intacto. El frontend seguirá el lenguaje visual de los Community Panels de Deska. Estas decisiones prevalecen sobre menciones históricas contradictorias.

> MANDATO VIGENTE (10 dic 2026, 22:42 Guadalajara): exclusivamente DeepSeek con el saldo ya adquirido. No usar Neon, Antigravity/AGY ni otros proveedores de pago. DS-00 coordina e integra; DS-01, DS-02, DS-03 y DS-04 son roles DeepSeek. `AULION_ROADMAP_DESKATHON.md` manda sobre las prioridades, orquestación y ejecución históricas de este archivo. Conserva el catálogo aprobado U01–U45/I01–I14 allí registrado, sin confundirlo con funcionalidades ya implementadas. Las restricciones de privacidad y el alcance técnico sin backend siguen vigentes. Los IDs N/C/F no se modifican. No solicitar aprobación por cada tarea reversible; sí detener operaciones destructivas, exposición pública, nuevos costes o permisos que requieran consentimiento. Las menciones históricas a Neon/AGY no autorizan su uso.

## 0. Mandato vigente y control de cambios

Este archivo es el documento maestro. Mantener el mismo nombre y los IDs N01–N12, C01–C38 y F01–F16 (las fuentes históricas se rotulan F1–F16). Actualizarlo en el repositorio cuando DS-00 inicie el desarrollo; no crear planes contradictorios. Los descartes se conservan para no repetir investigación, **pero no son backlog de implementación automática**. Las decisiones de esta revisión sustituyen las estimaciones y prioridades anteriores.

| Revisión | Cambio |
|---|---|
| 1 | Inventario de 38 capacidades, ecosistema docente, contexto, panel y MVP inicial. |
| 2 | Elimina integraciones con cuentas y datos sensibles; prioriza skills, HTML autónomo y un panel pequeño; evaluación con fotos pasa a opcional sintético; añade matriz problema–solución–viabilidad, casos de Deska y relevo histórico Neon/DeepSeek. |
| 3 | Añade contrato operativo de Deska, separación panel/skill/tarea, procedimiento exacto de carga local y prueba MCP, estructura mínima de entrega y puerta de salida antes de implementar. No amplía el alcance. |
| 4 | Aulion; equipo exclusivamente DeepSeek; DS-00 orquesta, Git con worktrees, frontend nativo y autonomía por gates. El roadmap conserva las 45+14 capacidades aprobadas. |
| 5 | Consolida decisiones del propietario: presupuesto USD 10 (8 desarrollo, 2 reserva), todos los roles con Flash high, Codex como cliente, repositorio público ya creado, máximo tres subagentes simultáneos, DS-04 por hitos y Community Panels como lenguaje visual. El catálogo no cambia. |

## 0.1. LEER PRIMERO — qué entregar y cómo funciona en Deska (revisión 3)

Esta sección manda sobre las descripciones históricas si hay conflicto. No comenzar por construir un SaaS. Tampoco comenzar por redactar decenas de skills. El equipo aún no ha probado Deska en una computadora real; resolver primero esa incertidumbre.

**Deska no es un segundo sistema operativo.** Es una aplicación de escritorio que abre una carpeta como proyecto, muestra un lienzo con paneles y administra agentes. El panel es una pequeña aplicación visual; una skill es un archivo de instrucciones del agente; una tarea supervisada es la ejecución real del agente. Son tres cosas distintas. [F20–F22]

### Entrega de producto, no infraestructura

| Pieza | Archivo / lugar | Qué ocurre realmente |
|---|---|---|
| Panel | `panel/panel.json`, `index.html`, `app.css`, `app.js` e icono local | Deska ejecuta estos archivos dentro de su sandbox. Perfil docente, validación y propuesta revisable. |
| Skill | `skills/aulion/SKILL.md` | Una sola guía con preparar/adaptar clase y crear actividad. La tarea la lee explícitamente en el proyecto para el MVP; instalación formal de skill es opcional, no una condición del panel. |
| Referencia | `knowledge/` | Extracto oficial comprobado; si lo necesita el panel, empaquetar una copia pequeña dentro de `panel/`. El panel no puede cargar archivos arbitrarios fuera de su carpeta. |
| Herramientas | Funciones JS dentro de `panel/` | Comprueban tiempos, estructura, referencia y opciones de respuesta. No ejecutan código libre del agente. |
| Salida | `salidas/` en carpeta autorizada del proyecto | La tarea escribe HTML autónomo y, si corresponde, hoja imprimible y clave. El panel conserva una propuesta estructurada, no importa ni sincroniza la carpeta. |
| README | Raíz del repo | Cómo cargar panel, abrir tarea supervisada, leer skill, reproducir ejemplo y revisar resultados. |

No hay conexión automática panel → skill, ni el panel instala una skill por declarar `agent` en su manifiesto. No hay servidor MCP independiente. No Vercel, Supabase, API keys adicionales, OAuth, backend, base de datos ni página web independiente.

### Prueba cero: una computadora, un agente, una lectura y una escritura

1. Descargar Deska desde https://deska.dev/download (o botón Download de https://deska.dev/). Abrir una carpeta de prueba. Completar configuración y cuenta de Deska; verificar versión desktop 2.9.0 o posterior para el contrato SDK 8, y un agente compatible ya configurado. No instalar modelos nuevos por defecto. OpenCode en modo Build con el proveedor DeepSeek ya pagado es el candidato para lecturas en el mismo turno. Usar OpenCode con DeepSeek como candidato de runtime; comprobar modelo, cuenta y MCP reales. DeepSeek es proveedor, no un panel o agente nativo por sí mismo.
2. Revisar el repositorio oficial https://github.com/0xPasho/deska-panels-examples y el ejemplo Desk Checklist de https://deska.dev/docs/panel-mcp. Crear una carpeta de prueba a partir del ejemplo o reproducir sus dos acciones. No ejecutar scripts de terceros sin revisarlos.
3. Desktop → Marketplace → Yours → My panels → Create a panel (Build a panel) → Load a folder. Elegir la carpeta que contiene `panel.json`. Corregir avisos de Deska. No se requiere publicar para cargar una carpeta de desarrollo.
4. En la carpeta cargada, Try an action: ejecutar escritura y lectura. Ver que cambia la interfaz y que la respuesta cumple el esquema. Cerrar el panel y repetir para probar la instancia oculta.
5. Abrir una **tarea supervisada local**, no una CLI suelta: Ctrl/Cmd+I, elegir agente y modo Build, Start. Pedir que enumere los paneles, escriba un dato y lo lea. Aprobar cuando corresponda. En desarrollo el agente usa `panels_connected` y `panel_action`; los nombres individuales aparecen en la modalidad instalada con MCP autorizado. Verificar el registro de acciones, el dato visible y la persistencia. Una prueba con Try an action no sustituye una llamada real del agente.
6. Si esto funciona, DS-00 puede planificar el resto y DeepSeek implementarlo. Si falla, registrar versión, agente, paso, error y captura. Tope de 45–60 min: si no se resuelve, reducir alcance o replantear el bonus, no construir un conector alternativo.

### Cómo trabaja el maestro (flujo objetivo, aún no probado)

Abre un proyecto docente autorizado y Aulion. Selecciona grado, materia, tiempo y recursos; puede usar un ejemplo. Abre una tarea supervisada desde Deska y dicta o escribe su petición. En la demo, se le indica expresamente a la tarea que lea `skills/aulion/SKILL.md`. Opcionalmente el panel ofrece texto por `deska.agent.offer`, pero el usuario debe usar Send to task; no puede iniciarlo automáticamente. La tarea consulta el contexto del panel, prepara contenido, guarda una propuesta y consulta la validación. Corrige si hace falta, escribe el HTML en la carpeta del proyecto y entrega su ruta. El docente abre el archivo y revisa la propuesta; el panel no tiene acceso indiscriminado al disco. No exigir importaciones manuales al panel.

### Contrato del panel con el agente

- `panel.json`: permiso `agent`, SDK 8 para `agent.summary`, `network: []`, `contributes.panel.entry`; cada acción define nombre, descripción, `kind` y esquema de entrada; las lecturas también esquema `output`. Copiar el manifiesto completo válido del ejemplo oficial y adaptarlo, no inventar campos.
- `index.html`: cargar `/__deska/sdk.js` antes de `app.js`. No es un archivo que debamos implementar; lo sirve Deska.
- `app.js`: registrar `agent.action` antes de `await deska.ready()`; persistir mediante `deska.storage`, nunca `localStorage`/IndexedDB; contestar con `deska.agent.respond(callId, resultado)` en menos de 30 segundos. Lectura devuelve estructura declarada; escritura devuelve `ok` y revisión/error permitidos, no contenido arbitrario. Una lectura de validación es necesaria si el agente debe corregir con detalle. [F6, F21]
- Mínimo recomendado para el flujo completo: `get_teacher_context` (read), `submit_activity` (write, guarda propuesta y diagnóstico de validación estructurado, sin aprobarla), `get_activity_status` (read, devuelve estado y errores accionables). Si hay fallo estructural, responder con error permitido; no confundir propuesta guardada con propuesta válida. La aprobación humana se hace en la interfaz.
- Dex solo puede invocar escrituras; no es el ejecutor principal del flujo con lecturas. El usuario elige una tarea local supervisada. Codex/Cursor pueden diferir lecturas al turno siguiente; probar el agente disponible. Los panels con MCP no pueden acceder a sitios externos, embeds, `account` ni `open-url`. No sortear esas restricciones.

### Qué significa instalar / publicar la skill y el panel

Para la entrega local, el agente puede leer el `SKILL.md` directamente desde el repo: no hay requisito de subirlo al Marketplace. Si luego interesa instalarlo como skill, Deska permite seleccionar equipo, proyecto y agentes; el instalador usa las carpetas de skills propias de cada agente (por ejemplo `.agents/skills`). No asumir que una carpeta `skills/` genérica se descubre sola. El Marketplace lista repositorios GitHub, no aloja el contenido de la skill. [F22]

Un panel cargado localmente es un paquete de desarrollo. Publicarlo en Marketplace requiere enviar versión y capturas para revisión. No depender de aprobación antes del cierre. La rúbrica pide mostrar el panel y sus acciones en el video y documentar instalación en README; no dice que deba estar publicado. La aceptación de puntos la decide el jurado. [F16, F21]

### Referencia visual y documentación indispensable

- [Captura oficial del escritorio](https://deska.dev/docs/shots/window-overview-dark.webp) y [ejemplos con capturas](https://deska.dev/docs/panel-examples).
- [Inicio rápido](https://deska.dev/docs/getting-started), [primera tarea](https://deska.dev/docs/tutorial-first-task), [primer panel](https://deska.dev/docs/tutorial-first-panel), [acciones MCP](https://deska.dev/docs/panel-mcp), [Marketplace y skills](https://deska.dev/docs/store).

**Relevo:** DS-00 planifica a partir de la prueba cero, mantiene este documento como referencia y define contratos antes de pedir código a DeepSeek. No ejecutar las 38 características como backlog. El equipo debe demostrar una trayectoria de punta a punta, no una colección de promesas. La configuración real de Deska y las capacidades de los modelos siguen pendientes de prueba.

## 1. Decisión de producto

**Una extensión educativa para Deska, no una plataforma web independiente.** Un maestro indica qué quiere conseguir; un agente autorizado utiliza las capacidades de Aulion y produce materiales que el docente puede abrir o reutilizar en sus herramientas habituales. El panel proporciona contexto, acciones útiles y revisión de resultados. No sustituye Word, Excel, Moodle, Canvas, Classroom ni H5P.

El producto mínimo consta de **un panel local, 2–3 procedimientos educativos reutilizables y verificadores pequeños**. No hace falta inventar un orquestador, un chat, un importador de archivos, una base escolar, un editor de documentos o una infraestructura cloud. Un HTML educativo generado es un entregable, no un segundo producto web.

### Filtro obligatorio de alcance

| Pregunta | Decisión si falla |
|---|---|
| ¿Un maestro puede usarlo sin configurar claves API, OAuth, servidores, terminales ni cuentas adicionales de Aulion? | Descartar la integración o convertirla en un archivo listo para usar. |
| ¿El agente ya resuelve la tarea con instrucciones y archivos autorizados? | Reutilizarlo mediante una skill; no programar un motor nuevo. |
| ¿Requiere información identificable de menores, salud, conducta, cuentas privadas o notas oficiales? | Descartar ese flujo; no intentar resolver el cumplimiento normativo durante el hackatón. Solo ejemplos sintéticos o materiales sin datos personales. |
| ¿Hay un resultado utilizable, editable y comprobable en pocos minutos? | No incluir en el MVP. |
| ¿Se puede ejecutar con las capacidades documentadas de Deska sin evadir su sandbox? | Si no, descartar; si no se sabe, prueba breve y alternativa inmediata. |

**Distinción importante:** sin APIs adicionales para el maestro no significa sin modelo de IA, sin cuenta de Deska ni sin coste. El agente anfitrión debe estar configurado previamente mediante el mecanismo que Deska permita. No conocemos todavía su proveedor, coste o capacidades. Si su instalación exige conocimientos técnicos que el usuario final no tiene, no afirmar que la experiencia es universal. El prototipo se demuestra en una instancia preparada.

## 2. Evidencia y contexto de trabajo

| ID  | Necesidad o condición                                           | Evidencia / alcance                                                                                                                                | Consecuencia de diseño                                                                                              |
| --- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| N01 | Carga administrativa, formatos y captura repetida               | Mexicanos Primero Jalisco e IIEG (2021, 412 docentes y directivos de 79 municipios; muestra no representativa); Voces desde el aula (2025) [F1–F2] | Reutilizar registros y conservar formatos de trabajo existentes.                                                    |
| N02 | Dificultad para interpretar y articular la NEM                  | Estudio cualitativo de 2025 y documentación SEP [F2–F3]                                                                                            | Referencias curriculares trazables, selección y comprobación de PDA; no inventarlos.                                |
| N03 | Tiempo dedicado a planeaciones y materiales                     | Investigación previa, oferta de plantillas y plataformas; testimonios [F2, F5, F15]                                                                | Producir entregables editables, no respuestas que el maestro deba volver a transcribir.                             |
| N04 | Grupos numerosos, diversidad de conocimientos y rezagos         | Relatos de docentes en Reddit; evidencia anecdótica [F15]                                                                                          | Analizar errores, preparar variantes y apoyar la atención diferenciada.                                             |
| N05 | Evaluación manual y retroalimentación tardía                    | Referentes de software y hackatones docentes [F12–F14]; magnitud local no medida                                                                   | Separar extracción, valoración, cálculo y aprobación.                                                               |
| N06 | Interrupciones, ausencias y clases inconclusas                  | Reconstrucción del flujo docente e investigación previa; frecuencia no cuantificada                                                                | Revisar planes y materiales existentes, conservar lo que sigue siendo válido.                                       |
| N07 | Conectividad y recursos físicos limitados                       | Voces desde el aula [F2]                                                                                                                           | Recursos imprimibles y operaciones deterministas locales; IA no necesariamente offline.                             |
| N08 | Comunicación con familias, conflictos y seguimiento             | Testimonios y necesidades de acompañamiento [F1, F15]                                                                                              | Borradores objetivos, trazabilidad, privacidad, nunca comunicaciones autónomas sensibles.                           |
| N09 | Formación continua y apoyo socioemocional                       | Encuesta y estudio de Jalisco [F1–F2]                                                                                                              | Recursos y simulaciones opcionales; no sustituir apoyo profesional ni resolver condiciones laborales estructurales. |
| N10 | Enseñanza multigrado e inclusión                                | Investigación previa y referencias pedagógicas; falta contrastar prevalencia actual                                                                | Actividades bajo restricciones de tiempo, recursos y necesidades, como extensión futura.                            |
| N11 | Herramientas y documentos dispersos                             | Ecosistemas de productividad, recursos SEP y servicios SEJ [F3–F5]                                                                                 | Interoperabilidad y reutilización; no presumir que toda la población utiliza las mismas aplicaciones.               |
| N12 | Adopción sin permiso institucional ni dispositivos para alumnos | Decisión de producto derivada de restricciones y contexto                                                                                          | Uso individual, archivos locales autorizados y materiales imprimibles.                                              |

### Particularidades mexicanas que deben respetarse

- Plan de Estudio 2022, programas sintéticos por fase, contenidos, PDA, campos formativos, ejes articuladores y perfil de egreso.
- Programa analítico contextualizado y codiseño de la escuela: el agente prepara o revisa propuestas, pero no sustituye el trabajo colegiado ni la autonomía profesional.
- Libros de Texto Gratuitos (LTG), guías del Consejo Técnico Escolar (CTE), calendario escolar y formatos particulares de cada institución.
- Educación pública y privada no tienen un flujo digital uniforme. Jalisco dispone de Google Workspace institucional desde 2019 bajo el dominio `@jaliscoedu.mx`; el portal estatal reporta más de 80 mil docentes que usan su cuenta educativa [F4]. No equivale a una medición de uso de cada aplicación.
- La entrega de Chromebooks en Jalisco hace relevante una futura alternativa web. No se presupone compatibilidad nativa de Deska con ChromeOS.

## 3. Matriz del ecosistema que ya utilizan los maestros

**Regla:** conservar las herramientas existentes. Solo archivos compatibles y trabajo del agente en una carpeta autorizada. Las menciones históricas a APIs describen posibilidades de terceros, no tareas de desarrollo. Todas las conexiones de cuentas, OAuth, publicación automática y sincronización quedan DESCARTADAS para este proyecto. La presencia de una plataforma en esta matriz no demuestra que tenga una cuota de uso nacional determinada.

| Herramienta / ecosistema | Trabajo actual | Cómo aporta valor Aulion | Interoperabilidad realista | Alcance |
|---|---|---|---|---|
| Microsoft Word / LibreOffice Writer | Planeaciones, informes, programa analítico, fichas, citatorios | Revisar y actualizar el documento existente | DOCX/ODT; copias versionadas; preservar estructura cuando se pruebe | Skill sobre copia DOCX si el agente puede; sin editor propio |
| Google Docs | Documentos compartidos y planeaciones | Preparar versiones y cambios compatibles | DOCX; Docs API con permisos, posterior | Archivos, no OAuth |
| Microsoft Excel / LibreOffice Calc | Asistencia, notas, concentrados, listas | Calcular, detectar errores y actualizar registros | XLSX/CSV; conservar fórmulas y hojas ajenas al cambio | CSV: suficiente; XLSX solo reutilizar capacidad existente |
| Google Sheets | Registros y colaboración | Mismas operaciones, sin reconstruir hojas | XLSX/CSV; Sheets API posterior | Archivos |
| Google Drive / OneDrive | Almacenamiento e intercambio | Trabajar en carpetas ya autorizadas o sincronizadas | Archivos locales disponibles; API y autenticación posterior | No crear un gestor de archivos |
| Google Classroom | Tareas, materiales, recepción de trabajos y notas | Preparar actividades, materiales y retroalimentación | Archivos y texto listos para publicar; API con permisos y restricciones [F8] | Preparación, no publicación automática |
| Moodle | Cursos, bancos de preguntas, tareas y calificaciones | Preparar cuestionarios y material de clase | GIFT, Moodle XML, CSV según importador; API posterior [F9] | GIFT opcional; comprobar importación |
| Canvas LMS (Instructure) | Cursos, módulos, actividades y evaluaciones | Preparar materiales y bancos de preguntas compatibles | QTI compatible con versión/importador, archivos; API posterior [F10] | Preparar contenidos; QTI solo si ya funciona; no confundir con Canva |
| H5P | Autoría de actividades interactivas reutilizables | Generar contenidos estructurados para tipos conocidos | Paquete .h5p con dependencias válidas; probar importación en un host [F11] | Guía de autoría/copiar preguntas; .h5p solo si ya funciona, no construir editor |
| Google Forms / Microsoft Forms | Encuestas y evaluaciones | Preparar preguntas, opciones y claves; analizar respuestas | Texto estructurado y CSV de respuestas; APIs donde proceda | Posterior |
| PowerPoint / Google Slides | Presentaciones | Crear diapositivas a partir de materiales existentes | PPTX; API de Slides posterior | Posterior |
| Canva | Recursos visuales e imprimibles | Preparar contenido, estructura y recursos reutilizables | PDF/PNG/texto/PPTX cuando sea compatible | Posterior; no construir editor gráfico |
| PDF, papel, cuadernos, fotografías y escáner | Libros, ejercicios, evaluaciones, registros | Extraer evidencia con referencias; procesar respuestas y preparar materiales imprimibles | PDF/texto/imágenes; modelo multimodal autorizado | Materiales públicos: sí; fotografías de trabajos sintéticos: opcional |
| WhatsApp / Telegram / correo | Avisos, intercambio de recursos y seguimiento | Preparar borradores y documentos | Copia manual; envío explícito por el maestro | Posterior; no automatizar cuentas personales |
| Teams / Meet / Zoom | Reuniones y clases remotas | Preparar agenda, minutas y materiales | Archivos y transcripciones autorizadas | Posterior |
| Calendarios Google / Outlook / impresos | Horarios, suspensiones, entregas | Reorganizar sesiones y compromisos | CSV/ICS cuando proceda; API posterior | Planeación textual; sin calendario propio |
| Santillana Compartir / Knotion / UNOi | Ecosistemas privados de contenidos y aprendizaje | Preparar materiales complementarios reutilizables | Archivos aceptados por cada institución; APIs no verificadas | Posterior |
| Algebraix / Mi SEJ / APPrende / control escolar institucional | Administración, expedientes y reportes oficiales | Preparar datos para revisión y captura autorizada | Formatos disponibles; sin acceso directo ni modificación oficial | Fuera del MVP |
| SEP / CONALITEG / CTE / recursos SEJ | Fuentes curriculares, libros y orientaciones | Consultar referencias y asociarlas al trabajo | Extractos oficiales versionados con procedencia; respetar condiciones de uso | Referencia curricular acotada: MVP |
| Deska / Dex / agentes compatibles | Entorno de trabajo, tareas, archivos y herramientas | Añadir capacidades educativas especializadas | Community panel + acciones nativas + skills y scripts del proyecto | MVP |

## 4. Matriz maestra consolidada de características

**Clave vigente:** `M` = mínimo; `S` = skill/instrucción reutilizable sin desarrollar módulo; `O` = opcional solo si está comprobado y sobra tiempo; `B` = idea archivada; `D` = descartada por riesgo, fricción o falta de valor. Una fila histórica no autoriza programarla. La última columna manda sobre cualquier mecanismo descrito en columnas anteriores.

| ID | Capacidad consolidada | Características recuperadas / qué hace | Entrada y resultado utilizable | Implementación y control | Decisión vigente |
|---|---|---|---|---|---|
| C01 | Onboarding docente | Nivel, fase/grado, materia o campo, preferencias, formatos, recursos y ejemplo inicial | Perfil editable, contexto mínimo para el agente | Formulario local breve; sin cuenta adicional | **M** — Perfil local en 2 pasos, sin registro. |
| C02 | Contexto de trabajo reutilizable | Memoria de preferencias, referencias, carpeta de trabajo, reutilización de contexto | Archivos autorizados y perfil → contexto estructurado | El agente local trabaja con archivos autorizados; el panel no escanea el disco | **M** — Contexto mínimo y carpeta autorizada por Deska; nada de importar al panel. |
| C03 | Consulta curricular mexicana | Programas sintéticos, PDA, contenidos, campos, ejes, perfil de egreso y LTG | Consulta → referencias identificables y fragmentos permitidos | Índice pequeño, fuente, versión y localizador; no inventar códigos oficiales | **M** — Un extracto SEP con referencia verificable; fuera del catálogo, declarar límite. |
| C04 | Programa analítico y codiseño | Contextualización regional, contenidos locales, lectura de realidad y articulación curricular | Programa de escuela → borrador editable | Skill basada en fuentes; revisión colegiada | **S** — Borrador con documentos públicos y contexto no sensible; no sustituir trabajo colegiado. |
| C05 | Planeación didáctica | Sesiones, semanas, periodos, proyectos, secuencias, inicio/desarrollo/cierre | Objetivos, recursos y plan existente → propuesta | Esquema simple + generación por agente; una sesión en MVP | **M** — Una sesión, mediante skill y plantilla. |
| C06 | Verificación curricular | Coherencia objetivos–PDA–actividad–evaluación, cobertura y referencias | Plan → alertas trazables | Reglas para referencias y estructura; juicio pedagógico revisable | **M** — Comprobar referencia, suma de tiempos y recursos; no certificar calidad pedagógica. |
| C07 | Replanificación incremental | Suspensiones, ausencias, tiempo reducido, actividades inconclusas, pendientes y priorización | Plan + evento → cambios acotados y versión revisable | Duraciones y recursos verificables; sin motor global de dependencias | **M** — Adaptar una sesión existente, no construir optimizador global. |
| C08 | Versionado y propagación | Comparar versiones, conservar lo válido, revertir y actualizar artefactos relacionados | Revisión → diferencias, copias y registro de cambios | Snapshot y cambios explícitos; propagación general posterior | **S** — Copias con nombre distinto y resumen de cambios; no versionador propio. |
| C09 | Planificación multigrado y atención | Estaciones, rotaciones, tiempos de atención, trabajo autónomo, equipos y recursos compartidos | Grupos y restricciones → secuencia realizable | Algoritmos de restricciones; no necesarios en el MVP | **S** — Tabla simple de rotaciones, validación de tiempo; no motor combinatorio. |
| C10 | Producción de materiales | Fichas, ejercicios, guías, cuadernillos, solucionarios, variantes, lectoescritura y matemáticas | PDA/objetivo → HTML imprimible y clave | Modelo genera; código valida formato y cálculos verificables | **M** — HTML imprimible, clave y variantes simples. |
| C11 | Recursos gráficos y multimedia | Presentaciones, mapas conceptuales, infografías, narraciones, audio, animaciones, recortables | Contenido → recursos reutilizables | Reutilizar generadores existentes; no renderizador propio | **S** — El agente prepara guion, PPTX si ya dispone de herramienta; sin motor de multimedia. |
| C12 | Recursos interactivos | Juegos, simuladores, experimentos, H5P y aprendizaje por exploración | Tema → actividad funcional compatible | Tipos acotados, pruebas de importación y seguridad | **M/O** — HTML autónomo sobre plantilla segura en MVP; H5P solo autoría asistida; paquete opcional si importación comprobada. |
| C13 | Banco de recursos | Clasificación, búsqueda, reutilización, adaptación y variantes de materiales previos | Carpeta y metadatos → selección contextual | Reutilizar sistema de archivos; índice avanzado posterior | **S** — Usar carpeta existente y búsqueda del agente; no índice propio. |
| C14 | Evaluaciones y rúbricas | Diagnóstico, evaluación formativa/sumativa, reactivos, exámenes, rúbricas, cotejo, escalas y claves | Objetivo → instrumento evaluativo estructurado | Rúbrica explícita, pesos y máximo validado | **M** — Rúbrica/clave y banco pequeño de preguntas; cálculo objetivo. |
| C15 | Evaluación por fotografías | Reconocimiento de trabajos manuscritos, transcripción, asociación con ejercicio e identificación de ambigüedad | Imágenes anonimizadas → respuestas y evidencia por reactivo | Agente/modelo multimodal compatible; no OCR propio ni biometría | **O** — Solo fotos de ejercicios inventados sin identificadores; si el modelo no ve imágenes, descartar. |
| C16 | Calificación verificable | Reglas para respuestas objetivas, valoración provisional de abiertas, cálculos y concentrados | Respuestas + rúbrica → resultados propuestos | Código calcula totales; incertidumbre y revisión obligatoria | **O** — Cálculo de práctica sintética o anónima no individualizada; nada de notas oficiales o expedientes. |
| C17 | Revisión de evidencias | Portafolio, clasificación, trazabilidad, duplicados, información faltante e historial | Evidencia → registro vinculado a conclusión | Identificadores de ejemplo, referencia a archivo/ejercicio; no almacenar fotos reales de menores | **D** — No portafolio de estudiantes; conservar solo fuente pública o ejemplo sintético del artefacto. |
| C18 | Inteligencia pedagógica | Patrones de errores, necesidades colectivas, hipótesis de dificultades, prerrequisitos y mapa de conocimientos | Resultados → grupos de error y posibles refuerzos | Reglas y agente; hipótesis no diagnósticas; grafo avanzado posterior | **S** — Errores agregados de ejemplos ficticios o dados por maestro, sin perfiles de alumnos. |
| C19 | Recuperación y retroalimentación | Comentarios individuales/colectivos, actividades diferenciadas, seguimiento y comprobación de hipótesis | Errores → actividad y evaluación breve de recuperación | Generar una intervención imprimible; seguimiento longitudinal posterior | **M** — Ficha de refuerzo con clave a partir de dificultades agregadas, no historial individual. |
| C20 | Inclusión y accesibilidad | Adaptación por nivel, lenguaje, representación visual/auditiva, multilingüe, lectores de pantalla, tiempos y equivalencia | Material existente → variante accesible | Mantener objetivo; revisión docente; no diagnosticar discapacidad | **S** — Variantes por dificultad, lectura fácil y accesibilidad básica; descartar diagnósticos o datos de discapacidad. |
| C21 | Recursos limitados | Enseñanza sin internet o dispositivos, sustitución de materiales, bajo coste | Recursos disponibles → actividad realizable | Validación de restricciones + impresión | **M** — Material imprimible y sin dependencias remotas. |
| C22 | Grupos y expedientes | Asistencia, perfiles, diagnóstico inicial, seguimiento, historial y organización de estudiantes | Registros existentes → resumen o actualización | No base de datos escolar propia; información sintética en demo | **D** — No asistencia nominal, expedientes ni gestión escolar. |
| C23 | Registro de jornada y modo clase | Inicio/cierre, cronómetro, actividades incompletas, observaciones rápidas, contingencias | Observación → registro/acción siguiente | Texto o voz mediante Deska si está disponible; sin modo clase completo | **S** — Nota textual sobre la clase sin datos personales; no cronómetro ni modo aula. |
| C24 | Transcripción de voz | Observaciones, reuniones, dictado, instrucciones y minutas | Audio autorizado → texto estructurado | Usar capacidad de agente/Deska si se comprueba; sin grabación ambiental ni API en panel | **O** — Dictado nativo si ya está disponible; no grabar reuniones ni integrar transcripción propia. |
| C25 | Continuidad y sustitución docente | Paquete de instrucciones, materiales y pendientes para otro maestro | Plan y avance → paquete de sustitución | Skill sobre archivos existentes | **S** — Paquete breve desde planeación no sensible; sin cuentas de sustitutos. |
| C26 | Compilación administrativa | Captura única, extracción de campos, relleno de formatos, plantillas y coherencia entre documentos | Datos y plantilla → documento completado | Modificación de formatos acotados; no prometer compatibilidad universal | **S** — Plantilla genérica no sensible o copia generada por agente; descartar formularios arbitrarios y oficiales. |
| C27 | Informes y cierre de periodo | Bitácoras, concentrados, fichas descriptivas, reportes de seguimiento y cierre | Registros → informes editables | Plantillas y verificación de procedencia | **S** — Resumen genérico de avance de contenidos, sin fichas individuales ni informes oficiales. |
| C28 | Convivencia e incidencias | Cronología, hechos vs. interpretaciones, acuerdos, protocolos y seguimiento | Registros autorizados → borrador objetivo | Aprobación humana; no perfiles de riesgo, sanciones ni alertas autónomas | **D** — Incidencias, violencia y conducta son sensibles; no implementar. |
| C29 | Comunicación con familias | Avisos, citatorios, antecedentes, reuniones, minutas y compromisos | Contexto → borrador de comunicación | Maestro revisa y envía; sin conectores de mensajería | **D** — No comunicaciones personalizadas a familias ni WhatsApp; avisos generales solo mediante skill. |
| C30 | Consejo Técnico Escolar | Guías, análisis colectivo, presentaciones, relatorías, acuerdos y mejora escolar | Fuentes y notas autorizadas → documentos CTE | Skill y exportación; no colaboración en tiempo real | **S** — Agenda/relatoría de CTE con notas no sensibles; sin colaboración ni datos de alumnos. |
| C31 | Calendario y productividad | Agenda, horarios, pendientes, recordatorios, conflictos, carga laboral, preparación/cierre de jornada | Horario y tareas → plan de trabajo | Reutilizar calendarios; no construir suite de productividad | **S** — Lista de tareas y horario textual; no integración de calendarios ni recordatorios propios. |
| C32 | Formación docente | Biblioteca pedagógica, actualización, reflexión, buenas prácticas y portafolio | Necesidad → referencias y actividades profesionales | Fuentes fiables, revisión y recomendaciones no vinculantes | **S** — Consultar fuentes públicas y generar guía; no biblioteca/plataforma de formación. |
| C33 | Simulación profesional | Escenarios de aula, estudiantes simulados, reuniones y aplicación de rúbricas | Caso simulado → práctica y retroalimentación | Entorno sintético; transferir mecanismo de Medkit, no copiarlo | **B** — Simulación profesional no necesaria para la demostración. |
| C34 | Herramientas para estudiantes | Tutor adaptativo, rutas de aprendizaje, experimentación, proyectos, evaluación de competencias y continuidad educativa | Objetivo → recurso/práctica | Extensión supervisada; no cuentas para menores ni LMS | **D** — No tutor con cuentas de menores, seguimiento individual ni plataforma estudiantil; recursos HTML autónomos cubiertos en C12. |
| C35 | Exportación e interoperabilidad | Documentos, hojas, PDF imprimible, PPTX, GIFT, Moodle XML, QTI, H5P y formatos propios | Resultado → archivo utilizable | CSV/HTML mínimos; otros formatos solo con prueba real | **M/O** — HTML/CSV/MD; GIFT opcional; DOCX/PPTX/QTI/H5P solo herramientas existentes y prueba; no APIs. |
| C36 | Gestión de ejecución | Selección de herramientas, acciones, estado, reintentos, errores, incertidumbre, auditoría y aprobación | Solicitud → resultado verificable | Reutilizar agente Deska; funciones deterministas pequeñas; no orquestador propio | **M** — Una tarea supervisada; agente anfitrión selecciona herramientas; validación local. |
| C37 | Seguridad y privacidad | Minimización, permisos, anonimización, copias, portabilidad y control de consumo | Archivos y acciones → operación controlada | Datos sintéticos, mínimo privilegio, no credenciales en repo; requisitos legales antes de uso real | **M** — Sin datos sensibles, red externa ni claves en panel; datos de demo sintéticos. |
| C38 | Integración con Deska | Panel, persistencia local, acciones, contexto ofrecido a tareas, revisión y registro de resultados | Agente ↔ capacidades del panel | SDK oficial; instalar y autorizar MCP; comprobar llamadas reales | **M** — Un panel instalable, mínimo 2 acciones reales; sin servidor MCP propio. |

**Ideas educativas adyacentes conservadas, fuera de alcance:** reincorporación a estudios formales, certificación CONOCER y simulación de prácticas laborales. Son necesidades distintas del trabajo cotidiano del maestro de educación básica. No se incorporan al producto para evitar mezclar educación con empleo o burocracia de acceso.


## 5. Antecedentes y diferenciación: qué no reconstruir

| Familia | Referencias identificadas durante la investigación | Qué aprender / qué evitar |
|---|---|---|
| Docencia mexicana integral | Aula 185, EduPlan, SINEM, Aulia, DocenteIA, MasterPlanAI, ADIA, Miss Miel, Docentes MX, ClaseSmart, Red Docente | Ya ofrecen combinaciones de planeación, evaluación, registros, materiales y administración. No competir por número de módulos. |
| Recursos públicos | Academia Docente Digital, IA para Docentes Jalisco, APPrende, recursos SEP | Ya hay asistentes y formación en IA; no hacer un catálogo de prompts o Gemas equivalente. |
| Asistentes internacionales | MagicSchool, Toddle, TeachBuddy, EdulabsAI | Existen generadores e integración pedagógica. No afirmar que unir funciones o conectar evidencias y planeación sea inédito. |
| Evaluación | Gradescope, CoGrader, Plickers, Atlas, Mistake Master, Voice Assess, LessonLog | Reutilizar patrones de evidencia, revisión de incertidumbre, evaluación sin dispositivos y seguimiento. No atribuir originalidad a calificar fotos. |
| Planeación y organización | Planbook, Pacing Guide, TeacherStack, TeachSlides, Pearspark, iDoceo | Replanificación, rotaciones, continuidad y registros tienen precedentes. |
| Open source educativo | Moodle, Canvas LMS, H5P, Kolibri, Gibbon | Aprovechar estándares y capacidades; no implementar un LMS nuevo. |
| Hackatones de educación | EduMind, EduGrade, CurriculumCraft AI, TeachEase, EduPilot, GradeSync, GradeSnap, Pacing Guide | Localización curricular, evaluación de manuscritos, verificación y artefactos completos. No todos son ganadores; no se reprodujeron sus benchmarks. |
| Hackatones generalistas | Medkit, Wrench Board, CrossBeam, TARA, Conductr | Simulación profesional, diagnóstico iterativo, procesamiento de artefactos reales, separación de inferencia y verificación determinista. |

**Hipótesis de diferenciación:** un toolkit docente que los agentes pueden utilizar para actuar sobre el trabajo ya existente, con conocimiento curricular mexicano y verificadores específicos, y un panel de revisión que no obliga a migrar a un sistema cerrado. Esta combinación es una hipótesis, no una afirmación de novedad comercial comprobada. No asignar porcentajes de originalidad sin contrastar mecanismos equivalentes, especialmente asistentes generalistas con skills educativas.

## 6. Matriz operativa: problema docente → solución → decisión

Esta matriz es el filtro de ejecución. N refiere al problema documentado en §2; C a la capacidad histórica en §4. Los problemas descritos por docentes en Reddit son testimonios anecdóticos, no tasas de prevalencia. La viabilidad es una estimación técnica basada en mecanismos disponibles, no una prueba de ejecución. No extrapolar observaciones de grupos privados a los que no se tuvo acceso.

| Problema real / evidencia | Solución más fácil que aporta valor | Herramienta existente / papel de IA | Viabilidad y decisión | Qué no resolver |
|---|---|---|---|---|
| N01/N11. Formatos duplicados y carga administrativa [F1–F2] | Preparar un borrador sobre una plantilla no sensible, conservar original y señalar cambios (C26–27). | Agente sobre Word/Excel autorizados, skill de revisión. | Alta como skill; no módulo. | Campos arbitrarios, sistemas oficiales, identificación de menores. |
| N02. Entender la NEM y conectar PDA con actividades [F2–F3] | Consultar referencia oficial de una fase y construir una clase vinculada (C03–06). | Extracto SEP verificable + agente + comprobación de IDs internos. | Alta, M; referencias limitadas. | Base nacional, extracción masiva de libros o inventar PDA. |
| N03. Fines de semana dedicados a preparar recursos [F2, F5, F15] | Generar una ficha con ejercicios, respuestas y versión imprimible (C10, C14). | Plantilla HTML local + agente; abrir en navegador e imprimir. | Alta, M; resultado principal. | Editor gráfico, suite de materiales, API Canva. |
| N03/N07. Materiales digitales dispersos o costosos | Generar mini actividad interactiva autocontenida con autocorrección y modo impresión (C12). | HTML/CSS/JS de plantilla fija, contenido JSON validado; agente elige preguntas. | Alta, M; no red ni código arbitrario. | LMS propio, hosting, logins, rastrear alumnos. |
| N04. Muchos alumnos no terminan tareas, rezagos heterogéneos [F15] | Maestro describe errores agregados; agente prepara dos variantes de práctica y clave (C18–21). | Texto no identificable; diferenciación por dificultad. | Alta, M. | Clasificar estudiantes individuales, predecir conducta o desempeño. |
| N05. Calificar a mano y retroalimentar [F12–F14] | Probar lectura de 3 hojas ficticias con respuestas conocidas; calcular resultados y advertir dudas (C15–16). | Modelo visual del agente si lo tiene, cálculo determinista. | Condicionada, O; no bloquea núcleo. | OCR propio, nombres, calificaciones oficiales ni fotos reales de alumnos. |
| N06. Suspensiones y actividades inconclusas | Ajustar una sesión existente a 30 min; conservar objetivo, reemplazar lo necesario (C07–08). | Skill + regla de suma de minutos. | Alta, M. | Motor de propagación de todo el ciclo o calendario institucional. |
| N07. Sin internet en aula o sin dispositivos [F2] | Material descargable, imprimible y HTML que corre sin red después de generarse (C21). | Navegador/impresora existentes. | Alta, M. | Prometer que inferencia o Deska funcionarán sin conexión. |
| N10. Multigrado, atención diferenciada | Proponer secuencia de rotación de 2 grupos y comprobar que no coincidan dos atenciones directas (C09). | Skill, tabla y regla sencilla. | Media-alta, S; opcional en demo. | Optimización general, perfiles individuales o datos de discapacidad. |
| N10. Inclusión | Generar versiones de lectura fácil y alternativas visuales/textuales sin cambiar el objetivo (C20). | Agente + plantillas accesibles. | Alta, S. | Diagnóstico de condiciones, datos clínicos o prometer accesibilidad certificada. |
| N08. Incidencias, conflictos y relaciones con padres [F1, F15] | Solo avisos generales o guía pública de procedimiento (C28–29). | Skill de redacción; sin contactos. | D para incidentes y casos individuales. | Reportes de violencia, grabaciones, evaluación conductual, mensajería automática. |
| N09. Capacitación y apoyo socioemocional [F1–F2] | Guía de uso de recursos públicos y estrategias pedagógicas (C32). | Agente con fuente aportada. | S; no desarrollar módulos. | Consejería clínica, diagnóstico, resolver salarios/condiciones laborales. |
| N11. Classroom, Moodle, Canvas, H5P y documentos desconectados | Entregar materiales en formatos estándar o instrucciones breves de publicación (C35). | HTML/CSV/MD; GIFT opcional; uso de plataforma por el maestro. | Alta para archivos; media para importaciones no probadas. | Conectar cuentas, sincronizar calificaciones, OAuth, scraping de LMS. |
| N12. Adopción difícil para no técnicos | Onboarding local de 2 pasos y tres tarjetas claras (C01–02). | Panel y una tarea supervisada existente de Deska. | Alta en interfaz; experiencia real de instalación por verificar. | Registro propio, claves, configuración de modelos en el panel. |

### Capacidades IA que no necesitamos programar

| Capacidad del agente | Qué sí aporta Aulion |
|---|---|
| Leer documentos y carpetas autorizadas | Procedimiento pedagógico, selección de referencias y requisitos de salida; sin importador propio. |
| Escribir HTML, Markdown, CSV y otros formatos si tiene herramientas | Plantillas seguras, validación y entrega reproducible. |
| Comprender Moodle, Canvas, H5P, Classroom | Recetas específicas de formatos y límites; no asumir que sabe la versión o tiene acceso. |
| Razonar sobre una clase, ejercicios y recursos | Contexto curricular pequeño y reglas verificables. |
| Dictar o interpretar imágenes si el modelo/host lo permite | Reutilizar función existente; no añadir API ni comprar servicio. DeepSeek como ejecutor de código no implica que el modelo seleccionado tenga visión o audio. |

## 7. Decisión de interoperabilidad: archivos, no conectores

| Destino | Qué sí podemos entregar sin API | Prueba mínima / descarte |
|---|---|---|
| Word / Google Docs | Texto estructurado, HTML imprimible y DOCX solo si el agente ya dispone de una herramienta verificada. | Abrir copia en editor; no prometer preservación de formato universal. |
| Excel / Sheets | CSV con respuestas o resultados de práctica agregados/sintéticos. | Abrir en hoja; proteger texto de fórmulas inyectadas; no modificar notas oficiales. |
| Classroom | Instrucción de tarea, ficha adjunta, clave docente separada. | Abrir archivos; el maestro los publica con su flujo habitual; no afirmar publicación automática. |
| Moodle | Banco pequeño de opción múltiple/verdadero-falso en GIFT. | Si existe instancia de prueba, importar y revisar clave; si no, etiquetar como candidato no probado o eliminar de demo. [F9] |
| H5P | Preguntas estructuradas para autoría/copia en tipos compatibles; el agente puede explicar los pasos. | No llamar a HTML un .h5p. El paquete H5P depende de librerías y host compatibles; solo ofrecerlo si ya hay plantilla y prueba de importación. [F11] |
| Canvas LMS | Actividad en HTML y preguntas como texto; QTI únicamente con generador ya disponible y verificación real. | No implementar QTI ni acceso institucional para la competencia. [F10] |
| Canva / PowerPoint / Slides | Guion visual y contenido que el agente puede convertir en archivo si tiene capacidades existentes. | No editor propio, no integración directa. |
| Papel / navegador | HTML autónomo interactivo, modo imprimir, clave docente separada. | Abrir localmente sin internet, responder, reiniciar, imprimir. Es el formato principal. |

La generación de HTML interactivo debe usar una plantilla de JS propia y fija: el agente produce **datos** (preguntas, opciones, respuestas, explicaciones), no código libre ejecutado dentro del panel. Escapar texto al renderizar; sin CDN, red, formularios de datos personales, seguimiento, `eval`, scripts externos ni HTML no confiable inyectado. El archivo se abre fuera del panel mediante el flujo normal de archivos del agente/usuario. No depender de `iframe` ni de publicar Artifacts. Un HTML que se abre localmente puede compartirse por los canales habituales, pero no equivale a una actividad integrada con registro de notas en un LMS.

## 8. Deska: qué construir y qué reutilizar

### Referentes comprobados documentalmente el 10 de diciembre de 2026

| Referente | Qué hace | Qué aprovechar / qué no copiar |
|---|---|---|
| [Editor Excel](https://deska.dev/panels/editor-excel) | Panel publicado con acciones para consultar estado y operar el editor. | Patrón de lectura/escritura y resultado visible; no crear nuestro Excel, no depender de instalarlo. |
| [agentcut](https://deska.dev/panels/agentcut) | Editor de video local con acciones y exportación. | Un resultado tangible generado con ayuda del agente; no construir renderizador pesado. |
| [Pizarra](https://deska.dev/panels) | Panel de dibujo/diagramas con persistencia JSON. | Interfaz pequeña orientada a una tarea; no añadir pizarra. |
| [Ejemplos oficiales MIT](https://github.com/0xPasho/deska-panels-examples) | Starter, Team Clocks, Daily Standup, JSON Formatter, validadores y preview. | Usar starter y patrón de persistencia; revisar licencia y scripts antes de ejecutar. |
| [Desk Checklist / tutorial MCP](https://deska.dev/docs/panel-mcp) | Lectura, escritura y respuesta estructurada nativas. | Copiar patrón, no crear servidor MCP. |
| [Marketplace de skills](https://deska.dev/skills) | Deska lista skills desde repositorios e instala en el equipo elegido. | Distribuir instrucciones reutilizables si el método funciona; en demo basta incluirlas en el repo de tarea y pedir al agente que las lea. No depender de publicación. |
| [Artifacts](https://deska.dev/docs/artifacts) | Visualización y revisión de trabajos guardados. | Aprovechar si ya funciona en la instalación; no subir archivos sensibles ni depender de la nube. |

Los paneles listados no prueban adopción masiva ni compatibilidad entre ellos. No he inspeccionado su código privado ni ejecutado sus aplicaciones. No se requiere que el maestro instale otros paneles para usar Aulion.

### Arquitectura mínima vigente

- **Agente anfitrión:** una tarea supervisada de Deska, un modelo ya configurado. No API adicional en Aulion. El agente lee instrucciones de `SKILL.md` y archivos autorizados, consulta el perfil, genera una propuesta y entrega artefactos.
- **Panel local:** HTML/CSS/JS, persistencia mediante `deska.storage`, onboarding, tarjetas de capacidades, resumen revisable y comprobaciones. No acceso directo a cuentas, disco arbitrario, red, cámara o micrófono.
- **Core local:** funciones pequeñas de validación y generación de plantilla. Mantenerlas reutilizables en el agente mediante scripts si el entorno autorizado lo permite. Nada de servidor, React si no hace falta, npm pesado, autenticación, base de datos o despliegue.
- **Skills:** `preparar-clase`, `crear-actividad`, `adaptar-clase`; puede unificarse en un solo SKILL.md con tres procedimientos si simplifica. Cada una incluye entradas, referencia, formato, verificaciones y qué hacer si falta información. Dictado y visión son extensiones opcionales del anfitrión, no dependencias.

### Acciones candidatas (3 para validación en bucle; 2 como fallback limitado)

| Acción | Tipo | Contrato mínimo |
|---|---|---|
| `get_teacher_context` | read | Perfil no sensible: fase/grado, campo o materia, duración, recursos y formatos preferidos; referencia curricular acotada. |
| `submit_activity` | write | Guarda propuesta compacta: objetivo, referencia, minutos, 3–5 preguntas y clave o resumen, advertencias; valida y devuelve éxito/error y revisión. El panel muestra resultado y permite confirmarlo. |
| `get_activity_status` | read | Devuelve revisión, errores accionables, advertencias y estado de comprobación. Necesaria para corrección automática detallada; si falta, la revisión debe ser manual y no afirmar recuperación autónoma. |

La aprobación humana no se expone como escritura del agente. Ninguna acción permite ejecutar comandos, rutas arbitrarias, código generado ni URLs. No transferir información sensible a una tarea. El agente guarda los artefactos en una carpeta autorizada; el panel no abre por su cuenta archivos que no le pertenecen ni duplica todas las importaciones. Si puede generarse HTML a partir de la propuesta desde el panel con mecanismo de guardado permitido, reutilizar la misma plantilla; si no, el agente escribe el archivo y el usuario lo abre fuera del panel. No prometer transferencia automática de archivos entre estos ámbitos.

**Documentación actual:** [MCP para panels](https://deska.dev/docs/panel-mcp), [sandbox](https://deska.dev/docs/panel-sandbox), [SDK](https://deska.dev/docs/panel-sdk), [primer panel](https://deska.dev/docs/tutorial-first-panel), [publicación](https://deska.dev/docs/panel-publishing). En la documentación de desktop 2.9.0, las acciones requieren permiso `agent`, manifiesto y manejador SDK; el campo summary usa SDK 8. Un panel MCP autorizado puede atender llamadas aun cerrado. No necesita servidor MCP propio. En versiones anteriores el flujo cambia. Las acciones son limitadas y las lecturas de algunos agentes pueden diferirse; comprobar en la instalación. Dex solo dispone de escrituras; usar tarea supervisada compatible para la demostración. El sandbox prohíbe red externa y embeds en panels MCP; no evadir restricciones por proxy. El usuario autoriza el envío de contexto a una tarea. No afirmar que el panel inicia automáticamente agentes.

### Onboarding ligero

1. Seleccionar fase/grado y materia/campo. Elegir duración habitual y recursos (papel/pizarrón, proyector, etc.); opción «probar con ejemplo» sin llenar nada.
2. Elegir formatos habituales (HTML/imprimible, Word/Excel, Classroom/Moodle/Canvas/H5P) como **preferencias de salida**, nunca conexiones. Mostrar tres tarjetas: preparar clase, crear actividad, adaptar clase. Cada tarjeta explica qué obtiene y ofrece una instrucción natural para iniciar la tarea mediante el flujo documentado de Deska. No requiere terminal para usar Aulion; instalación y configuración previa del agente todavía deben probarse.

Una pantalla, sin menú de módulos. Un resultado visible con referencia, tiempos, preguntas y estado de validación. Si la oferta de contexto del SDK no funciona, mostrar una instrucción copiable y utilizar tarea supervisada ya abierta. No construir asistente conversacional propio.

## 9. MVP y plan de construcción para DS-00 / DeepSeek

### Alcance cerrado

**Historia principal:** «Mañana tengo 30 minutos para reforzar fracciones en quinto; tengo papel y proyector. Prepara una actividad interactiva que también pueda imprimir, con respuestas y una propuesta de clase». El ejemplo debe corresponder a un objetivo realmente verificado en la fuente SEP seleccionada; si el tema no coincide, elegir otro contenido correcto. El agente consulta contexto, propone plan y preguntas, llama a la acción, corrige si la validación falla y entrega HTML local con autocorrección, ficha imprimible y clave separada. El maestro revisa. La actividad no guarda nombres ni notas. Segunda orden opcional: reducir de 30 a 20 minutos sin rehacer todo.

| Entrega | Mínimo aceptable | No programar |
|---|---|---|
| Panel | Perfil persistente, tres tarjetas, última propuesta y validación; atractivo y legible. | Dashboard, sidebar con 19 módulos, editor completo. |
| Currículo | Una referencia oficial acotada, fecha y localizador; fuente comprobada. | Base curricular nacional, RAG, embeddings. |
| Material | 3–5 preguntas con opción múltiple, clave, feedback, impresión y reinicio offline. | Motor H5P, editor de juegos, LMS, cuentas de alumnos. |
| Clase | Duraciones, objetivo, recursos y actividades; adaptación simple. | Calendario global, optimizador multiagente. |
| Integración | Dos acciones reales de lectura/escritura invocadas por un agente compatible. | MCP server propio, integraciones SaaS, API keys nuevas. |
| Opcionales | GIFT importado en Moodle si ya hay entorno; foto de ejercicio ficticio si visión ya funciona; dictado nativo si está disponible. | No intentar resolver ninguna dependencia bloqueante de esos opcionales. |

**No página web independiente.** El community panel ya es una pequeña aplicación HTML. El producto también contiene HTMLs educativos como salidas, no un segundo frontend. No Vercel, Supabase, OAuth, servidores o registro. Un sitio promocional solo si sobra tiempo y existe motivo concreto; no es necesario para la rúbrica [F16].

### Organización del desarrollo

DS-00 = orquestador DeepSeek V4 Pro (Flash de respaldo); DS-01/02/03/04 = especialistas DeepSeek. No depender de AGY. Usar el cliente que ya admite DeepSeek, u OpenCode si se requiere, comprobando capacidades reales. No construir integración con ninguno de ellos dentro del producto. El usuario decide el alcance y prueba Deska en su equipo. No hay razón para crear un sistema multiagente en runtime: una tarea supervisada basta. La rúbrica no exige varios agentes; la agencia debe ser real.

| Paso | Responsable | Entregable / puerta de salida | Tope orientativo |
|---|---|---|---:|
| T0. Spike | DS-00 dirige; humano/DeepSeek prueba localmente | Cargar starter; una lectura y escritura con agente real; confirmar versión, permisos y carpeta. | 45–60 min |
| T1. Contrato | DS-00 | Una historia de usuario, esquema pequeño, fuente SEP, ejemplos y tests de aceptación; fijar archivos que se tocarán. | 30 min |
| T2. Núcleo | DeepSeek | Plantilla interactiva, impresión, validación de preguntas, claves, minutos y fuente; tests. | 1–1.5 h |
| T3. Panel | DeepSeek | Onboarding, persistencia, acciones MCP, vista revisable. | 1.5–2 h |
| T4. Skills y E2E | DeepSeek ejecuta; DS-00 integra y revisa | Agente real produce artefacto y registra propuesta; probar corrección y resultado final. | 1–1.5 h |
| T5. Cierre | DS-00/humano | README reproducible, instalación limpia, errores resueltos, demo. | 45–60 min |
| | | **Construcción objetivo** | **5.5–7.5 h aprox.** |

Sumas orientativas: 5.5–7.5 h con la media hora de T1 y rangos de T0–T5; no compromisos de duración. Reservar 2–3 h para prueba real/correcciones y 2 h para video y entrega. Confirmar hora restante y presupuesto real antes de empezar; si queda menos, recortar a una tarjeta y dos acciones, no consumir descanso. No aumentar el alcance solo porque quedan horas.

**Contrato de coordinación mínimo:** DS-00 escribe un único plan/checklist en este mismo MD o `PLAN.md` enlazado desde aquí y delega tareas con archivos, criterios y límites. DeepSeek entrega diff, pruebas y errores; no cambia arquitectura ni instala dependencias sin justificarlo. DS-00 revisa resultados y actualiza estados. Paralelizar integración, core e interfaz después de congelar contratos, si hay sesiones reales y worktrees separados. Una rama estable, commits pequeños y un dueño por archivo. Las puertas internas no requieren confirmación del propietario salvo bloqueo real. Si un error se repite dos veces, reducir o usar fallback. No contratar más modelos, no investigar otra vez todo el mercado.

```text
panel/          # panel.json, index.html, CSS, JS y adaptador SDK
core/           # validación y plantilla de actividad (sin dependencias si es posible)
knowledge/      # 1 referencia SEP verificada y fuente
skills/aulion/SKILL.md  # una skill; lectura explícita para MVP
examples/       # ejemplo de clase y actividad, sin datos reales
tests/          # pruebas simples
README.md       # instalar, autorizar, ejecutar, límites y demostración
Aula_Continua_Matriz_Maestra_Deskathon.md  # este documento maestro
```

La estructura es orientativa; DS-00 puede simplificarla. No instalar dependencias por anticipado. Revisar licencias y scripts. GitHub es suficiente para la entrega; subir archivos reales de maestros, claves o credenciales está prohibido. No otorgar permiso de red al panel.

### Fallos y alternativas (no perseguirlos indefinidamente)

| Si falla… | Hacer esto |
|---|---|
| Visión, audio o GIFT/H5P | Quitar del MVP. Usar texto, HTML y papel. |
| Preservación de Word o Excel | HTML/MD y CSV listos para abrir; no reescribir editor. |
| Agente no permite lectura en mismo turno | Usar agente compatible ya disponible o ciclo explícito de dos turnos; no crear MCP externo. |
| MCP no funciona en 60 min | Mostrar panel local funcional y artefacto generado por agente con integración que sí se comprobó; informar qué puntos faltan. Continuar solo si hay causa concreta corregible. |
| Publicación Marketplace requiere revisión | Entregar instalación local por carpeta y README según reglas; no garantizar aprobación ni puntos hasta demostrar. |
| No hay modelo configurado sin nueva API | Verificar opciones del anfitrión y cuentas del equipo; si no existe, declarar bloqueo. No inventar inferencia ni pedir al maestro configurar llaves. |
| Referencia curricular no verificada | Cambiar a otra referencia comprobable; no inventar alineación. |

## 10. Pruebas mínimas y estados

No se ha ejecutado ninguna de estas pruebas; son criterios de aceptación, no resultados. DS-00 debe marcar evidencia y commit cuando termine cada una.

| ID | Prueba | Aceptación | Estado |
|---|---|---|---|
| P01 | Instalación y persistencia | Panel carga, perfil se conserva tras cerrar/abrir. | Pendiente |
| P02 | Agencia real | Agente consulta perfil y escribe propuesta con contenido dinámico; registro de llamada real. | Pendiente |
| P03 | Validación | Rechazar respuesta fuera de opciones, minutos excesivos, referencia desconocida y texto inválido. | Pendiente |
| P04 | HTML autónomo | Abrir sin red, responder correctamente e incorrectamente, obtener feedback, reiniciar e imprimir. | Pendiente |
| P05 | Seguridad | Entrada con etiquetas/scripts se muestra como texto; sin llamadas externas, datos personales ni secretos. | Pendiente |
| P06 | Cambio de plan | Reducir tiempo y mantener objetivo; conservar copia original; salida no excede límite. | Pendiente |
| P07 | Consumidor | Persona no técnica entiende tarjetas y consigue resultado sin escribir comandos ni configurar API adicional. Medir fricción real. | Pendiente |
| P08 | Reproducibilidad | README permite cargar panel, autorizar acciones y repetir ejemplo en Deska. | Pendiente |
| P09 | Opcionales | GIFT importado en host real o foto sintética procesada sin inventar contenido, solo si se incluye. | Fuera del núcleo |

## 11. Deskathon: estrategia de entrega

| Criterio | Máximo | Evidencia esperada, no puntos obtenidos |
|---|---:|---|
| Funcionamiento | 30 | Solicitud → plan + actividad real que se abre, interactúa e imprime. |
| Agencia | 25 | Agente consulta contexto, decide y usa acciones/archivos; valida y corrige si es necesario. |
| Consumidor | 20 | Onboarding breve, herramientas familiares, sin claves extra. |
| Originalidad | 15 | Hipótesis: especialización curricular y artefactos interoperables dirigidos por agente en Deska; no demostrar novedad solo por combinación. |
| Video | 10 | Dos minutos, mostrar resultado y operación real. |
| Community panel | +7 | Funcionamiento dentro de Deska, README de instalación. |
| Acciones | +3 | Otro agente utiliza acciones de Aulion; no basta programar con Deska. |

Video: 0–15 s problema (maestro necesita material para mañana); 15–30 s contexto y orden; 30–65 s agente utiliza acciones y genera archivo; 65–100 s abrir actividad, responder, mostrar impresión/clave; 100–120 s panel instalado, resultado y adaptación breve si existe. No fingir capacidades que no funcionen. No necesitas una presentación comercial, ni explicar todos los 38 elementos.

## 12. Referencias y trazabilidad

Los enlaces F1–F16 sustentan el contexto o las posibilidades técnicas; las demás funcionalidades de la matriz son propuestas derivadas de la conversación. No se ha realizado una nueva auditoría de todas las plataformas, repositorios y testimonios históricos. Las capacidades declaradas por terceros no equivalen a pruebas ejecutadas.

| ID | Fuente |
|---|---|
| F1 | [Mexicanos Primero Jalisco — necesidades docentes y encuesta con IIEG](https://mexicanosprimerojalisco.org/landing/el-comentario/) |
| F2 | [Voces desde el aula, 2025 — comunicado de resultados](https://www.icre.mexicanosprimero.org/comunicado.php?url=la-red-de-mexicanos-primero-presenta-el-estudio-voces-desde-el-aula-la-nueva-escuela-mexicana-en-la-experiencia-docente-210825); [reporte estatal Jalisco](https://mexicanosprimerojalisco.org/pdf/voces_del_aula_jalisco.pdf) |
| F3 | [SEP — programas sintéticos](https://educacionbasica.sep.gob.mx/programas-de-estudio-para-la-educacion-preescolar-primaria-y-secundaria-programas-sinteticos-de-las-fases-1-a-6/); [acuerdos secretariales](https://educacionbasica.sep.gob.mx/acuerdos-secretariales-2/); [orientaciones CTE](https://educacionbasica.sep.gob.mx/fase-intensiva/) |
| F4 | [SEJ — alianza con Google desde 2019](https://portalsej.jalisco.gob.mx/boletines_de_prensa/la-secretaria-de-educacion-jalisco-impulsara-la-innovacion-educativa-con-alianza-con-google/); [cuentas educativas y adopción reportada](https://apprende.jalisco.gob.mx/recuperar-cuenta-v2/); [servicios digitales](https://apprende.jalisco.gob.mx/servicios-digitales-dti/) |
| F5 | [Academia Docente Digital Jalisco](https://apprende.jalisco.gob.mx/academia-docente-jalisco-v2/); [Aula Google](https://apprende.jalisco.gob.mx/aula-google/); [formatos de programa analítico CIFE, referencia previa](https://cife.edu.mx/recursos/materiales-para-apoyar-la-elaboracion-del-programa-analitico/) |
| F6 | [Deska — MCP for panels](https://deska.dev/docs/panel-mcp); [documentación general](https://deska.dev/docs) |
| F7 | [Deska Panels Examples — repositorio oficial de ejemplos](https://github.com/0xPasho/deska-panels-examples) |
| F8 | [Google Classroom API](https://developers.google.com/workspace/classroom/guides/get-started); [restricciones de integración CourseWork](https://developers.google.com/workspace/classroom/guides/coursework-integration) |
| F9 | [MoodleDocs — GIFT](https://docs.moodle.org/en/GIFT_format) |
| F10 | [Canvas — documentación de API de cursos](https://developerdocs.instructure.com/services/canvas/resources/courses); [guía de importación de cursos y QTI](https://community.canvaslms.com/html/assets/Canvas_Basics_Guide.pdf) |
| F11 | [H5P — importación y exportación](https://h5p.org/documentation/for-authors/import-and-export); [integraciones](https://h5p.org/integrations) |
| F12 | [CurriculumCraft AI — experiencia de ganador, Microsoft Agents League 2026](https://techcommunity.microsoft.com/blog/EducatorDeveloperBlog/how-i-built-curriculumcraft-ai-%E2%80%94-a-microsoft-hackathon-winning-edtech-solution-f/4537826); [EduGrade, Codechella 2025](https://computing.smu.edu.sg/news/2026/jan/12/singapore-students-prove-anyone-can-build-ai-codechella-2025-redefines-university) |
| F13 | [NYEdTech Hackathon 2026 — proyectos presentados, incluido GradeSnap](https://www.nyedtechhackathon.com/2026-submissions); [EduGrade AI, otro proyecto de 2026](https://devpost.com/software/edugrade-ai-4ynba2) |
| F14 | Referentes comerciales identificados anteriormente: [Aula 185](https://aula185.com/), [TeachBuddy](https://teachbuddy.ai/), [MagicSchool](https://www.magicschool.ai/), [Toddle](https://www.toddleapp.com/), [Plickers](https://www.plickers.com/), [Planbook](https://planbook.com/). No auditados desde sus interfaces en esta consolidación. |
| F15 | Referencias anecdóticas de la investigación anterior: [Educación en México](https://www.reddit.com/r/mexico/comments/1t8rhnz/), [Soy maestra de secundaria](https://www.reddit.com/r/mexico/comments/1yef3jp/), [Docentes por cantidad de alumnos](https://www.reddit.com/r/mexico/comments/1y6yd67/). No se verificaron de nuevo ni se consideran representativas. |
| F16 | [Deskathon — rúbrica y puntos adicionales](https://deskathon.deska.dev/premios); [agenda](https://deskathon.deska.dev/agenda); [en vivo](https://deskathon.deska.dev/en-vivo) |
| F17 | [Deska — catálogo de panels](https://deska.dev/panels); [Editor Excel](https://deska.dev/panels/editor-excel); [agentcut](https://deska.dev/panels/agentcut). Consultados el 10/12/2026; no ejecutados. |
| F18 | [Deska — skills](https://deska.dev/skills); [Artifacts](https://deska.dev/docs/artifacts); [ejemplos oficiales](https://deska.dev/docs/panel-examples). Distribución y revisión de recursos, no confirmación de compatibilidad de nuestro producto. |
| F19 | [Deska — sandbox](https://deska.dev/docs/panel-sandbox); [SDK](https://deska.dev/docs/panel-sdk); [coding agents](https://deska.dev/docs/coding-agents); [publicación](https://deska.dev/docs/panel-publishing). Revisión documental del 10/12/2026. |

| F20 | [Deska — documentación](https://deska.dev/docs), [inicio rápido](https://deska.dev/docs/getting-started), [primera tarea](https://deska.dev/docs/tutorial-first-task). Consultados el 10/12/2026. |
| F21 | [Deska — primer panel y Load a folder](https://deska.dev/docs/tutorial-first-panel), [MCP: pruebas, acciones y restricciones](https://deska.dev/docs/panel-mcp), [ejemplos](https://deska.dev/docs/panel-examples). Consultados el 10/12/2026. |
| F22 | [Deska — Marketplace, instalación y distribución de skills](https://deska.dev/docs/store). Consultado el 10/12/2026. |

## 13. Estado de continuidad y límites

- Este documento conserva las 38 capacidades y las 12 necesidades, con decisiones nuevas por ID. Lo descartado no debe implementarse en Deskathon. Se puede reconsiderar después únicamente por mandato explícito.
- El núcleo cambió de evaluación fotográfica y seguimiento académico a **producción y adaptación de materiales sin datos personales**, porque reduce seguridad, dependencias y fricción. La evaluación sintética queda como opcional, no como promesa.
- No se han probado Deska, los modelos, MCP, formatos LMS ni aceptación por docentes; la documentación confirma mecanismos, no nuestra implementación. No se ha realizado nueva investigación de campo. Las fuentes antiguas se conservan con sus límites. La originalidad es hipótesis, no puntuación.
- Ruta local declarada: `C:\Users\axelg\Documents\Aulion`. El remoto GitHub todavía no se ha creado/verificado. DS-00 debe versionar esta copia y el roadmap en el repositorio. No se ha publicado, creado repo ni configurado software en el equipo del usuario.

**Decisión final: un panel, una tarea supervisada, pocos procedimientos educativos y un material real utilizable. Todo lo demás debe demostrar su necesidad antes de convertirse en código.**
