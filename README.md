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
C:\Users\axelg\Documents\Aulion\panel
```

4. Agrega Aulion al lienzo. No envíes el desarrollo a revisión ni lo publiques.
5. En una tarea supervisada, pide al agente leer:

```text
skills/aulion/SKILL.md
```

El panel prepara ofertas; la persona pulsa **Enviar a tarea** y conserva la aprobación y exportación.

## Flujo principal

1. Configura el perfil y crea materia, grupo o clase según necesites.
2. Describe la solicitud y confirma tema, grado, duración, recursos y tipo de componente.
3. Envía la oferta a una tarea real.
4. El agente llama `get_teacher_context`, `submit_activity` y `get_activity_status`.
5. Revisa la propuesta. Solo una acción humana aprueba.
6. Guarda por separado actividad HTML, ficha y clave. La revisión pasa a `EXPORTED` cuando las tres existen.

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
node scripts/check-m1.mjs
node scripts/check-m2.mjs
node scripts/check-m3.mjs
```

Con navegador headless autorizado:

```powershell
node scripts/check-panel-browser.mjs
node scripts/check-export-browser.mjs
```

## Configuración de agentes

La configuración local del proyecto selecciona `deepseek-flash` y razonamiento `high`. Pro requiere autorización expresa; Max no está autorizado. Máximo tres subagentes simultáneos.

## Límites conocidos

- La carga y persistencia dentro de Deska se acreditaron en M1, M3 y M4; la evolución R5 conserva pruebas de contrato, Node y Edge headless, pero no afirma una ejecución manual R5 equivalente.
- `files.remove` está probado con SDK simulado; la confirmación en Deska real sigue limitada.
- W04 incluye práctica y assessment; rúbricas, listas de cotejo y exámenes formales están aplazados.
- W06 incluye solicitud de refuerzo desde observación colectiva; no implementa diagnóstico automático ni refuerzo derivado de fotos.
- Solo existe una referencia SEP literal verificada. No debe asignarse esa referencia a temas distintos.

