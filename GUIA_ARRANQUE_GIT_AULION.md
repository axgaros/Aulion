# Aulion — Inicio en Windows, GitHub y agentes DeepSeek

**Ruta:** `C:\Users\axelg\Documents\Aulion` · Deskathon 2026 · Documento operativo complementario.

> **Decisiones definitivas del propietario (10 dic 2026).** El repositorio `origin` ya existe y es público; no hay que crearlo ni cambiar su visibilidad. El cliente de desarrollo es Codex. DS-00 a DS-04 usarán `deepseek-flash` con razonamiento `high`, incluido frontend; Pro requiere autorización expresa y Max no está autorizado. Presupuesto DeepSeek: USD 10 total, USD 8 de desarrollo y USD 2 de reserva. Máximo tres subagentes simultáneos además del orquestador. DS-04 interviene por hitos. El catálogo funcional permanece intacto y el frontend seguirá el lenguaje visual de los Community Panels de Deska. Las instrucciones históricas sobre repositorio privado, OpenCode o modelos Pro quedan supeditadas a este bloque.

## 1. Preparar la carpeta

Extrae el paquete ZIP de arranque directamente en la ruta indicada (no en una subcarpeta adicional). Deben estar los tres MD de control, esta guía y `.gitignore`. Conserva los documentos originales antiguos fuera del conjunto activo; no sobreescribas código existente sin revisar. En PowerShell:

```powershell
New-Item -ItemType Directory -Force -Path "$HOME\Documents\Aulion" | Out-Null
Set-Location "$HOME\Documents\Aulion"
Get-ChildItem -Force
```

## 2. Instalar herramientas si faltan

```powershell
git --version
gh --version
```

Si falta Git o GitHub CLI, usar los instaladores oficiales https://git-scm.com/download/win y https://cli.github.com/ o instalar el que falte desde PowerShell:

```powershell
winget install --id Git.Git -e
winget install --id GitHub.cli -e
```

Reabrir PowerShell si el PATH no se actualiza. No instalar herramientas redundantes. VS Code opcional. Instalar Deska Desktop desde https://deska.dev/download si no está presente; comprobar versión real. Para agentes reutilizar cliente DeepSeek existente; si no soporta MCP en Deska, instalar OpenCode desde Deska o https://opencode.ai/download, y conectar el proveedor DeepSeek directo como indica https://api-docs.deepseek.com/quick_start/agent_integrations/opencode/. En OpenCode ejecutar `/connect`, seleccionar DeepSeek, ingresar clave en el diálogo del proveedor y seleccionar modelo; no pegar clave en el prompt ni escribirla en archivos del repo. Comprobar modelos/visión en el cliente efectivo. No contratar OpenCode Go/Zen ni otro servicio si ya se dispone de saldo DeepSeek directo.

## 3. Crear historial y remoto privado

El siguiente ejemplo es para **un proyecto nuevo, sin `.git` ni remoto preexistente**. Si ya existe, no repetir `git init`, ni crear otro remoto: inspeccionar `git status`, `git remote -v`, `git log -5 --oneline`. No sobrescribir un repo existente. No poner contraseñas, API keys ni fotos privadas en Git.

```powershell
Set-Location "$HOME\Documents\Aulion"
git init -b main
git config user.name "TU NOMBRE"
git config user.email "TU CORREO DE GITHUB O NOREPLY"
git status --short
git add -- .gitignore Aula_Continua_Matriz_Maestra_Deskathon.md AULION_ROADMAP_DESKATHON.md PROMPT_DS00_ARRANQUE_AULION.md GUIA_ARRANQUE_GIT_AULION.md
git diff --cached --stat
git commit -m "docs: initialize Aulion Deskathon project"
```

Sustituir nombre/correo por datos propios; puede usarse el correo noreply de GitHub que figura en Settings > Emails. Configuración local solo para este repo. No usar literalmente los placeholders. Si no está instalado GitHub CLI o prefieres web, existe alternativa abajo.

```powershell
gh auth login
# Elige GitHub.com, HTTPS, Login with a web browser; sigue instrucciones.
gh auth status
gh repo create Aulion --private --source=. --remote=origin --push
git remote -v
git status
gh repo view --web
```

Esto crea un repo privado bajo la cuenta autenticada, añade origin y sube el commit. Si ya tienes un repositorio Aulion en esa cuenta, elegirlo y verificar su contenido, no intentar recrearlo o forzar push. Si deseas publicar al final, primero auditar el historial y confirmar requisitos de acceso del jurado; cambiar visibilidad o invitar colaboradores es una acción separada que requiere decisión del propietario. No depender de que un repo privado sea accesible al jurado.

**Alternativa sin `gh`:** entrar a https://github.com/new, nombre `Aulion`, Private, sin generar README, .gitignore o licencia (ya hay commit local). Crear, copiar HTTPS del repo y ejecutar `git remote add origin URL_REAL_DEL_REPOSITORIO` y `git push -u origin main`. Sustituir URL por la que GitHub muestra; autenticarse con el mecanismo oficial, no poner un token en la URL. Si el remoto tiene historial previo, no forzar; consultar a DS-00 para reconciliar.

## 4. Abrir el proyecto y lanzar agentes

Abrir la carpeta raíz en tu entorno de agentes. En Deska seleccionar proyecto local Aulion y comprobar que OpenCode está conectado al proveedor DeepSeek. El desarrollo puede usar tu cliente existente; la demostración MCP debe usar una **tarea local supervisada de Deska** (modo Build si procede) y el agente conectado.

- Abrir primero DS-00 (DeepSeek V4 Pro high). Enviar íntegro `PROMPT_DS00_ARRANQUE_AULION.md` o indicar que lo lea y ejecute en esa carpeta.
- Si el cliente permite delegación de subagentes, DS-00 usa ese mecanismo solo con permisos y directorios comprobados. Si no, DS-00 prepara cuatro órdenes de trabajo y el propietario abre las sesiones manualmente una sola vez. No inventar creación de agentes ni ejecutar todos sobre los mismos archivos.
- DS-01 y DS-02 trabajan desde M1; DS-03 estudia referencias y prepara criterios UX; DS-04 prepara pruebas. La aplicación definitiva comienza con el contrato de M2 y las puertas correspondientes. Las tareas independientes avanzan durante el spike.
- No crear una API propia, no introducir backend, no instalar dependencias por anticipado. El saldo DeepSeek es para el desarrollo y el agente anfitrión, no para una API que se invoque desde el panel.

### Prompts breves por sesión (solo si DS-00 no puede delegar)

El lead debe completar archivos autorizados, contrato, base commit y rutas absolutas antes de cada asignación. Estos mensajes no autorizan saltar gates ni editar fuera de la tarea. Cada agente devuelve commits y evidencia y continúa sus tareas asignadas sin solicitar aprobación repetitiva. Si una decisión afecta otro módulo, enviar a DS-00 para que la resuelva sin detener el trabajo independiente.

**DS-01 — Integración Deska / Flash high**

> Eres DS-01, especialista en Deska. Lee AGENTS.md, PLAN.md y tu orden del lead. Haz primero el spike Desk Checklist con el modelo DeepSeek real en Deska: Try an action, lectura/escritura por agente, permisos, panel oculto y persistencia. Si no puedes usar Desktop, deja archivos y pasos concretos para el humano. En paralelo documenta contratos del SDK. Después del gate y contrato, implementa manifest, adaptador, storage, MCP, oferta de imágenes y exportación mediante SDK. No modifiques UI/core. Prueba y entrega commit con evidencia y limitaciones. No simules llamadas.

**DS-02 — Core / Flash high**

> Eres DS-02, responsable educativo. Lee contrato y orden del lead. Prepara una referencia SEP verificable y ejemplos propios sintéticos. Tras M2 implementa validadores, plantillas seguras, SKILL.md y workflows P0 W01–W03; prepara ampliaciones por prioridades si D0 está estable. Genera HTML autocorregible offline, ficha y clave. No modifiques MCP/UI. Entrega tests, commit y evidencia; no inventes referencias curriculares.

**DS-03 — Frontend / Flash low o high**

> Eres DS-03, responsable de UX. Lee contrato y orden del lead. Estudia Starter, Daily Standup, JSON Formatter, Theme Inspector y catálogo de Deska; usa tokens nativos, interfaz compacta accesible, claro/oscuro, controles docentes sin jerga. Tras M2 implementa index.html, app.css, ui.js, icono y recursos locales. No dupliques core ni inventes botones o estados. Prueba tamaños 360/600/900 px, teclado, flujos y capturas; entrega commit. Aulion no debe parecer un chatbot ni una landing SaaS.

**DS-04 — QA / Flash high, Pro solo para auditoría focalizada**

> Eres DS-04, auditor independiente. Lee contrato y orden del lead. Define pruebas negativas y casos de aceptación del roadmap. No edites código productivo: ejecuta pruebas en tu copia, registra defectos reproducibles y dueño, pide corrección al lead, repite regresiones. Distingue mock/preview/Desktop real y evidencia de agentes reales. Verifica aislamiento, permisos, privacidad, exportación, UX, instalación limpia y evidencia 7+3. No marques PASS sin resultados.

## 5. Paralelización y commits sin detenerse

DS-00 ejecuta estos comandos **solo después de tener un commit común y contratos M2**. Ejemplo para directorios hermanos, no dentro del proyecto; comprobar que no existen antes. No ejecutar si ya hay ramas/worktrees del equipo; inspeccionar primero `git worktree list` y `git branch --list`.

```powershell
Set-Location "$HOME\Documents\Aulion"
git status --short
git worktree add -b feat/deska ..\Aulion-wt-deska main
git worktree add -b feat/core ..\Aulion-wt-core main
git worktree add -b feat/ui ..\Aulion-wt-ui main
git worktree add -b qa/tests ..\Aulion-wt-qa main
git worktree list
```

DS-01 abre `Aulion-wt-deska`; DS-02 `Aulion-wt-core`; DS-03 `Aulion-wt-ui`; DS-04 `Aulion-wt-qa`. Lead permanece en Aulion/main. QA puede revisar los diffs/commits de otras ramas sin modificar producción; las pruebas de integración de todo el producto se hacen sobre un commit integrado o una copia controlada, no sobre una rama de QA obsoleta. Ajustar al cliente si este crea sus propios worktrees. No usar `git checkout` de varias ramas en una carpeta común. No hacer cambios simultáneos en archivos compartidos. Cada agente añade solamente archivos de su orden:

```powershell
git status --short
git add -- RUTA_DEL_ARCHIVO_AUTORIZADO
git diff --cached
git commit -m "feat: descripcion concreta de la tarea"
```

DS-00 revisa, integra cambios aprobados según dependencias y ejecuta pruebas. Ejemplo **solo para rama revisada y con gate PASS** (no ejecutar a ciegas):

```powershell
Set-Location "$HOME\Documents\Aulion"
git status --short
git merge --no-ff feat/deska
# Ejecutar pruebas y comprobar ausencia de regresiones antes de push.
git push origin main
```

No merge si main tiene cambios sin commit o hay conflictos sin resolver. Nunca forzar push ni reset destructivo. Para checkpoints, al pasar M3: `git tag -a m03-demo -m "D0 verified"` y `git push origin m03-demo`; análogo para M6/release. Estos nombres solo deben usarse con evidencia real. Una rama de trabajo puede tener commits frecuentes; subir main estable tras cada integración útil. No detener al dueño por cada commit.

## 6. Primer mensaje al lead y primer resultado

Enviar: «Lee íntegramente PROMPT_DS00_ARRANQUE_AULION.md y los documentos que referencia. Ejecuta M0 y M1 ahora, organiza DS-01 a DS-04 y continúa automáticamente por los gates. Si necesitas intervención manual, agrupa las operaciones. No generes otro plan general». DS-00 debe devolver estado real del repo, modelo efectivo, saldo si verificable, tareas activas, evidencias, bloqueos y siguiente acción. No afirmar que Deska, GitHub o modelos están configurados hasta comprobarlo.

## Fuentes

- GitHub: https://docs.github.com/en/github-cli/github-cli/quickstart ; https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github
- Git worktree: https://git-scm.com/docs/git-worktree
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing/ ; https://api-docs.deepseek.com/quick_start/agent_integrations/opencode/
- Deska: https://deska.dev/docs/panel-mcp ; https://deska.dev/docs/panel-theming ; https://deska.dev/docs/coding-agents

Esta guía no ejecuta comandos en tu PC, no crea repo remoto, no lanza agentes ni verifica el saldo. Se propone OpenCode como cliente compatible; si tu cliente actual cumple el contrato, no cambies por cambiar.
