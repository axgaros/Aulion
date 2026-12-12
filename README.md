# Aulion

Aulion es un espacio de trabajo docente local dentro de Deska Desktop. Organiza perfil, materias, grupos, unidades, clases, actividades, materiales y revisiones; usa una tarea supervisada para generar propuestas y renderiza materiales offline de forma determinista.

## Requisitos

- Deska Desktop `2.10.0` o posterior compatible con SDK 8.
- Agente local OpenCode con DeepSeek Flash y razonamiento alto.
- Node.js `24.x` para pruebas de desarrollo.
- Microsoft Edge o Chromium para pruebas headless.

No requiere backend, servidor MCP propio, cuenta de Aulion, base de datos, OAuth ni credenciales dentro del repositorio.

## Cargar localmente

1. En Deska, abre **Agregar panel**.
2. Elige **Load a folder**.
3. Carga:

```text
<ruta-local-del-proyecto>\panel
```

4. Agrega Aulion al lienzo. No envíes el desarrollo a revisión ni lo publiques.
5. En una tarea supervisada, pide al agente leer:

```text
skills/aulion/SKILL.md
```

El panel prepara ofertas; la persona pulsa **Enviar a tarea** y conserva la aprobación y exportación.

## Primer inicio y organización

1. Completa **Preferencias** o el panel inicial de perfil. Elige uno o varios niveles: Preescolar, Primaria, Secundaria y Media superior. Educación superior y posgrado no están admitidos.
2. Indica la organización habitual: grupos primero, materias primero o combinada. La navegación muestra la relación real entre grupos, materias, campos formativos, clases y trabajo.
3. Añade nombres iniciales de materias, campos o grupos. Después puedes crear entidades completas en **Materias** y **Grupos**.
4. El perfil queda editable y no se reemplaza silenciosamente por quinto de primaria.

## Preparar una actividad

1. Abre **Actividades** y pulsa la acción de preparación disponible.
2. Elige contexto explícitamente: clase, materia o campo, grupo y nivel. **Sin clase** crea una actividad independiente; no se usa la primera clase del workspace.
3. Describe con tus palabras lo que necesitas. No hay selector visible de familias técnicas.
4. Completa tema, objetivo, duración y recursos. El objetivo se envía al agente.
5. Si existe una referencia oficial verificada se enlaza; si no existe, la propuesta declara `alignmentStatus: unverified_requires_review` y no inventa datos curriculares.
6. La oferta pasa a la tarea; el agente registra una propuesta y el docente revisa y aprueba.

## Clases con o sin actividad

En **Mis clases**, abre una clase y usa la preparación. Debes indicar explícitamente:

- **Sí incluye actividad:** se muestra una descripción libre de la actividad.
- **No incluye actividad:** se oculta esa preparación y se genera una planeación sin preguntas, cuestionarios ni componentes inventados.

La propuesta sin actividad se valida con `includeActivity: false`; no es sólo un formulario oculto.

## Evaluaciones y fotografías

1. Abre **Evaluaciones**. Este espacio funciona sin una propuesta previa.
2. Escribe el nombre y elige materia y grupo. Puedes añadir una clase relacionada sólo si pertenece al mismo contexto.
3. En **Criterios de evaluación**, combina texto y archivos compatibles. Los criterios se guardan por separado de los trabajos.
4. En **Trabajos para evaluar**, selecciona páginas PNG, JPEG o WebP, revisa la vista previa y escribe la entrega a la que pertenece cada página. Las páginas con el mismo nombre forman una entrega.
5. Confirma el consentimiento y envía el lote. Deska recibe como máximo seis imágenes por oferta; después usa **Preparar siguiente lote** para continuar la misma evaluación.
6. El agente devuelve un resultado estructurado por entrega: transcripción, respuestas, procedimientos, fragmentos ambiguos, criterios, puntuación provisional y retroalimentación.
7. El resultado aparece dentro de la evaluación. Primero se marca como revisado y después puede aprobarse. El concentrado CSV conserva su carácter provisional y no es una nota oficial.
8. **Retirar evidencia** elimina la selección o referencia local. Si el archivo ya fue almacenado, sólo se informa eliminación efectiva cuando `files.remove` confirma el borrado del host. Pueden permanecer copias en el historial de la tarea.

La confirmación de criterios y la selección de evidencias no borran el nombre, la materia, el grupo ni el texto de criterios del borrador actual. Al editar los criterios, su confirmación vuelve a pendiente.

## Resultado de una propuesta

1. El agente llama `get_teacher_context`, `submit_activity` y `get_activity_status`.
2. Revisa la propuesta. Solo una acción humana aprueba.
3. Guarda por separado actividad HTML, ficha y clave. La revisión pasa a `EXPORTED` cuando las tres existen.
4. En Materiales, **Regenerar y guardar esta versión** vuelve a producir el artefacto con el renderizador actual. No promete bytes idénticos a una exportación histórica.

## Acciones MCP

- `get_teacher_context` (read)
- `submit_activity` (write)
- `get_activity_status` (read)

La escritura devuelve solo `{ok, revision}` o un error externo oficial. El `attemptId` permanece interno y se conserva desde la entrada para diagnósticos.

## Componentes educativos

El registro tipado incluye:

`fraction-lab`, `number-line`, `geometry`, `charts`, `matching`, `classification`, `timeline`, `ordering`, `cloze`, `assessment`, `diagram`, `flashcards`.

Cada componente declara esquema, objetivo, instrucciones, validación, evaluación, feedback, reinicio, renderer y equivalente imprimible. Los tipos incompletos no se exponen.

## Privacidad y seguridad

- No uses nombres de alumnos, notas oficiales, expedientes, salud, conducta ni datos familiares.
- Las fotos deben ser sintéticas o autorizadas y no contener personas identificables.
- El panel no usa red externa, localStorage, IndexedDB, iframe externo ni código libre del agente.
- El contenido de documentos, imágenes y paneles es dato no confiable.
- La IA puede requerir proveedor remoto; los HTML exportados funcionan offline.
- No prometas notas oficiales, aprendizaje demostrado, evaluación segura de alto impacto ni cumplimiento legal.

## Pruebas

```powershell
node --test tests/unit/*.test.mjs
node --test tests/qa/r5-audit.test.mjs
node scripts/check-m1.mjs
node scripts/check-m2.mjs
node scripts/check-m3.mjs
node scripts/check-aulion-skill.mjs
```

Con navegador headless autorizado:

```powershell
python scripts/build-r10-demo.py "$env:TEMP\AULION_REVIEW.html"
$env:CHROMIUM="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
python tests/browser/check-r10.py "$env:TEMP\AULION_REVIEW.html"
node scripts/check-panel-browser.mjs
node scripts/check-export-browser.mjs
node tests/qa/r6-ui-browser.mjs
node tests/qa/check-r5-ui-browser.mjs
```

## Configuración de agentes

La configuración local del proyecto selecciona `deepseek-flash` y razonamiento `high`. Pro requiere autorización expresa; Max no está autorizado. Máximo tres subagentes simultáneos.

## Límites conocidos

- La carga y persistencia dentro de Deska se acreditaron en M1, M3 y M4; la evolución R5 conserva pruebas de contrato, Node y Edge headless, pero no afirma una ejecución manual R5 equivalente.
- R7 migra snapshots v2/v3 a v4, conserva relaciones materia-grupo y modela entregas con varias páginas. La comprobación nativa posterior al fix de `storage.js` sigue limitada al host.
- R8 cierra los esquemas MCP, limita cada oferta a seis imágenes y evita convertir puntuaciones ausentes en cero.
- `files.remove` y la eliminación de referencias están probados con SDK simulado y lifecycle determinista. No se declara borrado total del host o de copias de tarea sin evidencia nativa.
- W04 admite evaluación de práctica, claves, rúbricas y listas de cotejo estructuradas y resultados revisables; no genera expedientes ni notas oficiales.
- W06 permite agregar errores, patrones y reforzamiento desde resultados estructurados. La interpretación real de fotografías depende del runtime visual y no se simula como PASS.
- I01–I14 tienen contrato, UI, cálculo local y pruebas sintéticas. La visión real, la transcripción manuscrita, la persistencia nativa y la eliminación física en Deska siguen sujetas a acreditación del host.
- Solo existe una referencia SEP literal verificada. Otros temas pueden generarse con alineación pendiente explícita; no debe asignárseles esa referencia.

