# Aulion — integración de la skill educativa 1.1.0

## Qué se entregó

Una única skill de producción, `aulion`, con seis procedimientos especializados (P01–P06). No son seis agentes ni seis instalaciones separadas. La versión canónica vive en `skills/aulion/`. La copia de descubrimiento se incluye en `.agents/skills/aulion/`, idéntica archivo por archivo. Los cinco perfiles `.codex/agents/`, roles de desarrollo y todo el panel se conservan intactos. No se ha modificado la navegación, Folio, la galería, el manifiesto, los motores, el almacenamiento ni los contratos congelados.

La skill incluye referencias a nivel y disciplina, contrato real, seguridad, fuentes, y doce casos didácticos originales para los motores existentes. Los ejemplos no se importan a Actividades ni crean una biblioteca de profesor. Reutilizan el mismo motor y complementan los ejemplos D0 y fixtures históricos, que se conservan. No requieren instalar paquetes o ejecutar código del agente.

## Utilizarla en Deska

1. Extraer el ZIP a una carpeta local de proyecto. Si ya existe un Aulion más reciente, no sobrescribir todo: comparar y fusionar únicamente las rutas de esta entrega (ver `audit/R9_PEDAGOGICAL_SKILL_REPORT.md`). Guardar copia de trabajo antes de integrar. No sustituir `.git` ni borrar datos de Deska.
2. Desde la raíz: `node scripts/check-aulion-skill.mjs`. Comprueba frontmatter, enlaces locales, seis procedimientos y copia exacta. Si posteriormente editas la fuente canónica, ejecuta `node scripts/check-aulion-skill.mjs --sync` para actualizar deliberadamente la copia de proyecto y vuelve a verificar. No copia nada a carpetas globales ni publica en Marketplace.
3. Abrir el proyecto Aulion (raíz, no una carpeta ajena) en Deska y seleccionar la tarea local del agente autorizado, preferentemente OpenCode según README. La documentación pública de OpenCode reconoce `.agents/skills` como ubicación compatible de proyecto. Deska puede mostrar skills locales según agente/versión. Si no aparece, confirmar la raíz de la tarea, los permisos y la versión; no instalar otro proveedor ni una skill global sin permiso.
4. Usar Aulion como antes. `panel/js/agent.js` ya envía la instrucción `Lee skills/aulion/SKILL.md y el procedimiento aplicable antes de actuar.` La skill distribuida permite descubrimiento por agentes compatibles y la ruta existente sirve de respaldo cuando el proyecto es legible. No presupone que Deska carga automáticamente la skill al instalar el panel. La tarea debe abrir/cargar la skill real y sus referencias; si no puede, debe indicar el bloqueo. La galería y el diseño no se cambian.
5. Confirmar Send to task. En la tarea, comprobar lectura real y acciones `get_teacher_context`, `submit_activity`, `get_activity_status` con los nombres que anuncia el host. En versiones con read diferido, aguardar el resultado. No ejecutar múltiples agentes; las seis especializaciones son instrucciones dentro de la misma tarea educativa. El agente devuelve contenido estructurado, y el panel valida y renderiza. La aprobación/exportación es humana.
6. Para comprobar la carga y calidad, seguir `audit/R9_PEDAGOGICAL_SKILL_NATIVE_CASES.md`. No utilizar Computer Use ni datos privados. El panel puede trabajar sin el agente, pero no se afirma generación IA offline.

## Límites observados en el ZIP R8

- `panel/panel.json` no declara `evaluationPlan` en `submit_activity`, aunque el modelo interno y la oferta de evaluación (`app.js`) sí lo usan. Se ha documentado la discrepancia y la skill evita enviar esa propiedad no admitida. Esto requiere una corrección de contrato/transportador separada con autorización y pruebas; no se ha modificado para este paquete.
- `referenceId` es un string opcional en el manifiesto, mientras el modelo interno contempla null. La skill usa omisión en el wire sin referencia, más `alignmentStatus: unverified_requires_review`, comprobado con validación local. No se acredita aquí el comportamiento del host real.
- La carga de la skill, las generaciones reales, visión, lectura de PDF/Word, persistencia nativa y eliminación física no se han podido comprobar aquí. La copia de descubrimiento no es garantía de ejecución. No se declara R9 terminado ni se publica nada.

## Verificación reproducible

```powershell
node scripts/check-aulion-skill.mjs
node --test tests/unit/r9-pedagogical-skill.test.mjs
node --test tests/unit/*.test.mjs
node scripts/check-m1.mjs
node scripts/check-m2.mjs
node scripts/check-m3.mjs
```

Los tests nuevos verifican los doce casos contra los motores reales, validación de propuesta local, respuesta positiva/negativa, representación, reinicio e imprimible, límite del wire, invocación existente y la discrepancia detectada. No prueban inferencia o cumplimiento de instrucciones por un modelo real. Consultar el registro de fuentes en `skills/aulion/references/SOURCES.md`.
