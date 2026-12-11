# Diseño de producto: Aulion, taller de clase continua

## Tesis
El maestro no quiere aprender a operar una colección de asistentes. Quiere preparar el trabajo de mañana, adaptar lo que ya tiene y saber qué hacer después de una clase. La unidad de valor debe ser **una clase preparada que conserva su propósito y materiales**, no el prompt, el modelo, el PDF o un dashboard. La unidad de trabajo interna es una solicitud confirmada; la unidad de entrega es un paquete consistente. Una foto, una planeación, un tema o una observación pueden conducir al mismo paquete. La IA resuelve trabajo operativo; el docente decide lo pedagógico.

La inspiración china es sustancial, no cosmética: OpenMAIC tiene un espacio de trabajo con curso junto a conversación, escenas tipadas, outline revisable, edición y exportación; NineClaw organiza habilidades alrededor del trabajo del docente; Seewo aprende preferencias de material previamente autorizado; WenShu vincula recursos a un mismo texto; Feixiang transforma ideas en interacciones concretas. No se importan servidores, modelos propios, conexiones de mensajería ni control de alumnos. [CH1–CH5 en fuentes]

## Qué debe ver el maestro
Tres acciones claras en la portada. Los nombres de las familias técnicas nunca son nombres de navegación.

| Acceso visible | Cuándo se usa | Resultado |
|---|---|---|
| Preparar mi clase | Tengo un tema o material para mañana. | Plan por bloques, recurso, ficha, clave, evaluación breve; referencia y qué necesita revisar. |
| Adaptar lo que tengo | Tengo una clase ya hecha; cambió tiempo, recursos o nivel. | Nueva versión y cambios visibles; conserva objetivo y original. |
| Reforzar lo que faltó | Mi grupo tuvo dificultad con un tema. | Recuperación a partir de observación colectiva, preguntas nuevas y salida imprimible; una foto sintética opcional. |

Portada: cabecera Aulion + perfil editable; «¿Qué necesitas preparar?» y un campo natural; tres accesos con un ejemplo en cada uno. Muestra la última clase y una acción para continuarla si existe. Más opciones textuales pueden dirigir al procedimiento del agente (documentación, guía, CTE, etc.) únicamente si se implementa y comprueba la oferta; si no, aparecen en documentación y no en UI. No añadir buscador que finja capacidades.

### Wireframe funcional (no mockup de producción)

```text
┌ Aulion                           Mi perfil ▾ ┐
│ 5.º primaria · 30 min · Papel / pizarrón     │
│ ¿Qué necesitas preparar?                     │
│ [ Ej. Una clase sobre fracciones ...       ] │
│ [ Preparar ] [ Adaptar ] [ Reforzar ]         │
│ Tema y objetivo  ▾  Fuentes  ▾  Opciones  ▾  │
│ [ Preparar solicitud ]                      │
│ (Se abre la oferta nativa de Deska. Envíala.) │
├ Última clase ───────────────────────────────┤
│ Fracciones · 30 min · Lista para revisar     │
│ Plan │ Actividad │ Ficha │ Clave             │
│  5 min  Inicio    preguntas de recuperación │
│ 15 min  Práctica  representación visual    │
│ 10 min  Cierre    actividad breve           │
│ Fuente SEP: Fase 5, p.49 · Ver referencia    │
│ Comprobaciones: tiempo ✓ · estructura ✓     │
│ Pendiente: revisar pertinencia pedagógica   │
│ [ Aprobar y preparar archivos ]              │
│ Guardar actividad | Guardar ficha | Clave    │
│ Más: ajustar duración · registrar qué faltó  │
└──────────────────────────────────────────────┘
```

En estrecho, mostrar una sola columna y secciones colapsables; en ancho >600 si cabe, contexto compacto a izquierda y resultados a derecha, sin doble scroll ni panel técnico permanente. Mantener `--deska-*`, tema claro/oscuro, icono actual, contraste, radio y espaciado nativos. Tipografía base 13–14 px y ayudas legibles (12–13); títulos 16–18; evitar gigantismo. Contraste 4.5:1 texto normal, 3:1 texto grande y componentes relevantes; controles con objetivo mínimo 24×24 CSS px salvo excepciones WCAG, preferir 32–36 px en desktop; teclado completo y foco visible. Tablas densas para tiempos, no tarjetas gigantes. Colores semánticos más palabras: «Pendiente», «Con errores», «Listo para revisar», «Aprobado», «Guardado». No confundir progreso de generación con porcentaje. Mostrar mensajes de espera reales del agente anfitrión si disponibles, no temporizadores inventados. Deska no permite que el panel vea el diálogo ni arranque tareas; si solo se preparó la oferta, decirlo. «Enviar a tarea» es acción humana nativa; no rotular «Generado» antes del retorno MCP.

### Onboarding: tres caminos hacia un único perfil
La pantalla inicial pregunta «¿Cómo quieres empezar?»; ejemplo separado y reversible, perfil no obligatorio para inspeccionar el panel. No construir tres máquinas de estados distintas. Los campos se resuelven mediante los mismos datos normalizados, preferencias y procedencia. El usuario puede cambiar todo antes de confirmar.

| Modalidad | Flujo | Campos y justificación |
|---|---|---|
| Rápida (predeterminada) | 1 pantalla: grado/fase, tema o intención, minutos, recursos; preselecciones editables; «Continuar». | Los únicos datos obligatorios son los que hacen posible el contrato y selección curricular. Grado determina fase de primaria; campo y referencia son confirmados, no inventados. La duración y recursos son restricciones de una solicitud, no personalidad. Preferencias opcionales. Objetivo de UX: menos de 60 s en prueba no guiada, no medición actual. |
| Automática (desde mis materiales) | Pega texto breve de una planeación propia sin datos personales o indica una carpeta/archivo autorizado a la tarea Deska. El agente lee primero, propone contexto con evidencias y dudas; el maestro confirma; si hay conflicto, 1 ronda compacta. | Sin escaneo de disco desde panel, sin transmisión oculta. MVP automático real puede usar extracción determinista solo de texto etiquetado (grado, duración, recursos) y confirmar el resultado; campo no identificado queda vacío. Si el host permite lectura por tarea, extracción semántica en conversación con respuesta estructurada copiable o un puerto nuevo solo si gate y esquema probados. No prometer autopoblación si no se implementa ese puerto; la variante copia/pega debe etiquetarse. |
| Detallada (opcional) | Abrir «Personalizar mi forma de trabajar»: grado, campos, formatos, recursos frecuentes, duración habitual, prácticas favoritas, estilo de explicación, representación y política de IA; si desea aporta un ejemplo sin datos privados. | Es perfil de preferencias explícitas, no prueba de personalidad ni estilo de aprendizaje. Permitir omitir, editar y borrar. Nunca pedir nombre, CURP, escuela exacta, alumnos, expedientes o discapacidad. Preferencias del perfil ceden a restricciones de la solicitud. Objetivo de UX: completar en 2–4 min si se elige. |

La modalidad automática debe ser útil sin infraestructura: para texto pegado, reconocer encabezados y campos explícitos (no inferir «5» de una fecha), conservar valor y extracto en memoria, marcar «encontrado en tu texto»; los demás se confirman manualmente. Si es ambiguo o un PDF no puede leerse, ofrecer edición rápida sin fingir extracción. Para aprovechar agente y abrir alcance, una segunda fase puede implementar `submit_profile_draft` (write) solo si DS-00 aprueba cambio de contrato y prueba real; no es condición para el MVP. En los tres caminos, «Probar con ejemplo» abre D0 sintético sin sobrescribir perfil. Borrar datos debe ser una acción explícita, advertir alcance y no tocar otros archivos. Si se cambia de proyecto, pedir confirmar contexto activo y no ofrecer contexto anterior automáticamente.

### Perfil estilo Seewo / OpenMAIC sin RAG
Campos sugeridos: formato de salida (imprimible/actividad digital), modo de clase (explicación primero, práctica guiada, indagación, combinación), ejemplos cercanos, lenguaje y densidad del material, recursos habituales, preferencia de retroalimentación. Cada valor tiene `origin` (explicit, extracted, default), `confirmed` booleano y nota opcional breve. Lo inferido nunca se guarda como hecho permanente sin confirmación. De los ejemplos se extraen **patrones observables** (p. ej. apertura con problema, luego ejemplo y práctica), no imitación de identidad, datos de alumnos o afirmaciones sobre personalidad. Una muestra es evidencia de ese documento, no de la frecuencia de un hábito. Las preferencias son modificables para cada clase; no se infiere un estilo de aprendizaje de estudiantes. Si un material es fuente factual y de estilo, distinguir roles. El modelo debe copiar el brief confirmado en la tarea, no confiar en memoria invisible. No almacenar textos largos si basta con resumen confirmado y localizador.

## Metodología pedagógica operativa
1. **Leer y entender**: extraer intención, objetivo, nivel, contexto, material base y restricciones. Distinguir campos desconocidos y conflictos. Si el docente ya dijo todo, no interrogar. Las decisiones de alto impacto (referencia/objetivo ambiguo, material fuente contradictorio) sí necesitan confirmación.
2. **Diseñar hacia el resultado**: objetivo observable y evidencia de desempeño, después actividad y retroalimentación. Biggs: alineación constructiva [A1]; no declarar alineación completa solo por ID. Un texto corto describe «qué hará el alumno» y «qué mirará el maestro». Seleccionar mecanismo apropiado: principiante → ejemplo y retiro gradual [A3]; repaso → recuperación con feedback [A4]; comprensión → comparación/autoexplicación [A5]; exploración → predicción, manipulación, explicación y caso nuevo [CH1, A6]. No obligar a utilizar todos en una sesión. Si el docente no pide IA estudiantil, el recurso offline no la requiere. Si solicita IA, registrar su papel (sin, opcional, restringida, integrada) y explicar que runtime estudiantil no está incluido; proteger trabajo cognitivo relevante [A7].
3. **Producir**: para P0, plan, 3–5 reactivos objetivos, clave, ficha e HTML. El plan distingue acciones docente/alumno en instrucciones legibles; no sumar ejercicios imaginarios al tiempo. Para clases de lectura/argumentación, una pregunta abierta y criterio de observación puede aparecer en el plan textual y la ficha, pero no será autocorregida ni contabilizada como respuesta objetiva sin un contrato nuevo.
4. **Verificar**: validación estructural, procedencia, consistencia de respuestas y recursos. El agente revisa afirmaciones y claves contra fuentes, separa dudas; código comprueba invariantes y no califica pertinencia semántica. Aprobación humana muestra tres preguntas: ¿corresponde al objetivo? ¿es realizable con tu grupo? ¿las claves y ejemplos son correctos? No añadir popups si la misma revisión permite aprobar.
5. **Continuar**: al finalizar, registrar nota colectiva sin alumnos identificables («10 minutos menos», «confundieron denominadores»). Convertirla en solicitud hija. Proponer refuerzo, no diagnóstico. Si las observaciones son insuficientes, preparar comprobación breve. Conservar original y diff de tiempos/preguntas/objetivo. Evaluación formativa significa usar evidencia para ajustar enseñanza [A2]; calificación sin intervención no es ciclo formativo.

## Un recurso visual de alto impacto, no 3D por espectáculo
Inspirado en las escenas tipadas de OpenMAIC y el recurso interactivo de Feixiang. Reutilizar la plantilla HTML autónoma para una escena adicional **Laboratorio de fracciones**: dos barras de igual longitud, segmentos discretos, controles de numerador/denominador (1..12, numerador 0..denominador), comparación simbólica mediante multiplicación cruzada, etiquetas accesibles y botón de restablecer. Mostrar predicción antes de revelar comparación; pedir justificar en papel o texto no almacenado, después una fracción nueva. No depende de red, no graba niños, no da un puntaje de comprensión. En pantalla y proyector, visual con texto; papel: diagramas estáticos con casillas para sombrear. Se entrega solo si P0 generalizado pasa y hay tiempo. Ningún agente genera JS arbitrario; el modelo aporta parámetros/consigna dentro de un contrato local validado. Si no hay plantilla de interacción aprobada, el quiz existente es suficiente y no mostrar una opción ficticia.

## Paquete y rutas de formatos
| Paquete | MVP real | Extensión con skill / gate |
|---|---|---|
| Clase | HTML actividad + ficha + clave; incluir plan legible (si no existe separado, guardar `plan.html` o sección docente de clave). | DOCX/PPTX solamente si ya hay generador y apertura real, no para bloquear. |
| Actividad/repaso | Quiz offline, feedback explícito, impresión, clave separada. | Laboratorio de fracciones, recuperación por errores colectivos. |
| Evaluación | Reactivos y clave; cálculo de práctica, sin notas oficiales. | Rúbrica/cotejo en MD del agente, examen con revisión docente; fotos de práctica sintética únicamente. |
| Adaptación | Hija 20 min o tiempo solicitado dentro de límites, revisión original. | Lectura fácil y variantes, reemplazo de recursos, multigrado. |
| Administración/CTE | No módulo; preservado como procedimiento textual posterior. | Plantilla no sensible, documento real comprobado; sin conectores ni cuentas. |

No usar «guardar todo» si SDK solo permite guardar un blob por gesto; mostrar 3 guardados individuales claros. Usar una descarga empaquetada solo si existe un mecanismo real de ZIP y se prueba. La ficha no debe incluir clave; el HTML autocorregible sí contiene la clave técnica en su fuente y no es examen de seguridad alta. El papel sigue siendo salida de primera clase. 
