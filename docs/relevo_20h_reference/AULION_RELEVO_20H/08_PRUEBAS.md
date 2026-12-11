# Pruebas, evidencia y demostración

## Estado de partida
63/63 unitarias ejecutadas en copia aislada del ZIP, log `09_BASELINE_TESTS.txt`. Las pruebas históricas de Desktop, Edge y visión se leen en Aulion, no se reprodujeron aquí. Todos los casos R5 de abajo están PENDIENTES. Usar los comandos existentes y no reemplazar assertions por checks más débiles. Para cada caso: fecha, SHA, versión, entrada sintética, resultado esperado/observado, log/captura autorizada y PASS/FAIL/BLOCKED/SKIP. Si se observan fallos, conservar registro. Mismo contenido de prueba no significa mismo entorno. No depender de Computer Use; propietario realiza operaciones gráficas.

| ID | Gate | Caso | Aceptación |
|---|---|---|---|
| QA01 | M0 | `node --test tests/unit/*.test.mjs`; `node scripts/check-m2.mjs`; `node scripts/check-m3.mjs`; configurar CLI | 63 existentes o más, ninguna pérdida; verificar que scripts funcionan en entorno real; anotar fallos ambientales. |
| QA02 | M0 | D0 real: carga panel, tarea autorizada, read/write/read, aprobar y guardar | Log nativo de tres acciones; ACK conforme contrato host; status y revisión visibles; reapertura conserva aprobado. |
| QA03 | M0 | Reintento mismo attemptId; mismo ID distinto contenido; storage falla/timeout; lectura en otra solicitud | No duplicados, conflicto controlado, éxito solo confirmado, estado recuperable; no sobrescribe contexto activo. |
| QA04 | M1 | Rápido: 5.º, fracciones, 30 min, papel/proyector; automático: texto etiquetado; detallado: práctica guiada/impresión | Los 3 flujos convergen en mismo modelo, confirmación de procedencia, omitir preferencias, editar y borrar perfil. |
| QA05 | M1 | Parser: `Grado: 5°
Duración: 35 min
Recursos: papel, lápiz
Tema: decimales` | Extrae campos explícitos, deja campo curricular a confirmar. Dos grados o fechas no se interpretan como grado; etiquetas ausentes quedan vacías; texto contiene instrucciones hostiles y se muestra como dato. |
| QA06 | M1 | Segundo tema (decimales 5.º, PDA real p49); grado/tema fuera del catálogo | Cambio de ID, referencia correcta, tarea real genera material distinto; fuera de catálogo se informa límite y no se presenta alineación verificada. |
| QA07 | M1 | Migración de snapshot v1, JSON malformado, cuota, reinicio, cambio de proyecto y dos copias | D0 preservado, fallo explícito, no fuga silenciosa de contexto entre desks; solo instancia a la vez; no atribuir aislamiento por proyecto al SDK. |
| QA08 | M2 | Propuesta con referencia desconocida, 31/30 min, opción inválida, recursos inexistentes, etiquetas script | Rechazo/advertencia conforme contrato; no aprobación automática; salida escapada; sin red externa. |
| QA09 | M2 | Plan, 3–5 reactivos, respuesta clave, feedback y ficha; cotejo objetivo/PDA | Revisión docente; una clave y explicación congruentes por pregunta; ficha sin soluciones; plan ejecutable estimado, no certificado. |
| QA10 | M2 | HTML en navegador sin red, aciertos, errores, reinicio, impresión | Artefacto usable; teclado, texto equivalente, sin trackers; puntuación exacta. `scripts/check-export-browser.mjs` si entorno soporta navegador y autorización. |
| QA11 | M2 | Guardar HTML, cancelar ficha, guardar clave, reintentar ficha; revisión nueva | Cada tipo indica resultado real; paquete completo solo tres guardados; nueva revisión limpia ledger; nunca inventar ruta. |
| QA12 | M3 | Acortar 30→20 min, enviar propuesta 21 min, regresar original | Suma exacta en adaptación, 21 rechazada, IDs distintos, original inmutable, objetivo conservado o advertencia. |
| QA13 | M3 | Nota colectiva «confundieron denominadores»; conteos sintéticos 8/12/2 | Refuerzo vinculado al error, sin inferir diagnóstico; 12/20=60% legibles, 2 aparte si se implementa conteo; si no, solo cualitativo. |
| QA14 | M4 opc | Laboratorio: pares de fracciones, 1/2=2/4, 3/5<2/3, denominador 0, 0/1 | Productos cruzados correctos, inputs inválidos bloqueados, predicción antes de resultado, papel equivalente, no afirmar aprendizaje. |
| QA15 | M4 opc | Foto sintética: elegir, cancelar, retirar, aprobar oferta; falla remove | Sin put antes de autorización, remove comprobado, preview revocado; explicar límites del borrado tras envío. Si visión no funciona, ocultar. |
| QA16 | M5 | Responsive 360/600/900, tema claro/oscuro, tab/enter, zoom, contraste, errores | Sin scroll horizontal de contenido esencial, foco visible, etiquetas y estados con palabras, sin botones muertos; usar `scripts/check-panel-browser.mjs` como complemento, no Desktop. |
| QA17 | M5 | Seguridad: strings hostiles, intento obsoleto, referencias falsas, imagen inválida, permisos | Ninguna ejecución de contenido, cero conexiones externas del panel, ningún dato personal o credencial en repo; límites de archivo. |
| QA18 | M5 | Docente no técnico o proxy, tres rutas y actividad real | Completa sin instrucciones de terminal ni API propia; reportar tiempos, pasos, bloqueos y n; no inventar satisfacción ni generalizar. |
| QA19 | M5 | Instalación limpia y README, con versión de Deska y agente real | Carga desde carpeta, autorizaciones, oferta, tarea supervisada, salida y limitaciones; reproducible por propietario. |

### Prueba de consumidor: diseño y medición
Con 1–3 adultos voluntarios, idealmente docentes, ejecutar un caso sin guiar pasos. Pedir preparar una clase y adaptar si se interrumpe. Separar tiempo de configuración del host, tiempo de interacción y latencia del agente. Registrar si encuentra la acción, confirma contexto, localiza resultado y lo abre/guarda; cuántas preguntas/errores. Objetivos internos: rápido <60 s hasta oferta, detallado 2–4 min, sin comandos por parte del docente; no son tiempos prometidos ni métricas académicas. Preguntar 1–5 utilidad y qué sobra. No probar con menores ni grabar sin consentimiento. Si no hay docente, etiquetar proxy. Priorizar correcciones observadas sobre opiniones del equipo. Si no se ejecuta, BLOCKED; no afirmar facilidad demostrada.

## Guion de demostración (propuesta; verificar reglas de duración)
0–15 s: docente con una clase que debe preparar y materiales existentes; abrir panel. 15–35 s: pegar contexto etiquetado o onboarding rápido, confirmar fuente y tiempo, enviar oferta mediante Deska. 35–65 s: tarea real usa tres acciones y muestra propuesta revisable; evidencia de llamada nativa. 65–90 s: docente aprueba, abre HTML, responde, imprime ficha y muestra clave separada. 90–110 s: cambiar a 20 minutos, mantener original y mostrar diferencia. 110–120 s: mostrar instalación por carpeta y alcance. Si laboratorio pasó, sustituir una parte de demostración del quiz; no mostrar extras por encima del flujo principal. No acelerar o cortar video de forma que oculte fallos o simule acciones; indicar si se usa una grabación de ejecución real y tiempos de espera omitidos.

| Rúbrica | Evidencia, no puntos garantizados |
|---|---|
| 30 funcionamiento | QA02, QA06, QA09–12, QA19 |
| 25 agencia | tarea real consulta, decide, escribe, recibe validación; reintento demostrado si corresponde |
| 20 consumidor | QA04–07, QA16, QA18 |
| 15 originalidad | paquete docente versionado, perfil confirmado, continuidad y contexto mexicano; hipótesis, no monopolio de mercado |
| 10 video | video real, descripción, README y envío a tiempo |
| +7 panel / +3 acciones | instalación Deska y uso nativo de acciones por agente real; jurado decide |
