# R9 · Autoría parametrizada y reutilización — integración local

Esta entrega amplía la skill educativa 1.1.0 a 1.2.0 sobre el ZIP `Aulion_R9_Skills_Educativas.zip`. No es un nuevo R9 completo ni una versión publicada. Conserva los 12 motores, los 12 ejemplos ya incorporados, el esquema MCP R8 y el frontend. Se añaden herramientas de autoría para el agente, no controles nuevos ni otra biblioteca visible.

## Archivos y responsabilidades

| Ruta | Responsabilidad |
|---|---|
| `skills/aulion/assets/templates/` | 12 descriptores derivados del registro, reglas específicas, enlaces a ejemplos existentes. No son doce actividades de usuario. |
| `panel/js/activity-templates.js` | Construcción de datos tipados, allowlist, metadatos explícitos, validación original del motor, guardas adicionales, comprobación de serialización y límite de wire; helper de matemáticas. |
| `panel/js/activity-transformers.js` | Conversión pares ↔ tarjetas, extracción de banco y selección a evaluación/imprimible; procedencia auxiliar y aviso de cambio de interacción. |
| `scripts/activity-generation.mjs` | CLI sin dependencias, sólo stdin/stdout. No escribe archivos, no invoca servicios ni MCP. |
| `skills/aulion/references/activities/TEMPLATES.md` | Procedimiento del agente, entradas/salidas, permisos, fallback y ejemplos. |
| `tests/unit/r9-activity-generation.test.mjs` | Pruebas de plantillas, cálculo, conversión, transporte y exportación. |
| `.agents/skills/aulion/` | Distribución idéntica de la skill actualizada. |

Los módulos nuevos no se importan desde la UI; el agente los usa por el CLI, si la terminal de su tarea tiene acceso autorizado a la raíz Aulion. No se necesitan nuevas acciones MCP. `agent.js` ya indica leer `skills/aulion/SKILL.md`. La skill 1.2.0 indica usar el preflight en la ruta pertinente y enviar exclusivamente los campos wire que el panel ya acepta. Sin acceso al CLI, el agente puede seguir el descriptor, construir los datos y usar la validación MCP existente. Este fallback no equivale a haber ejecutado el preflight.

## Comandos de mantenimiento

Ejecutar desde la raíz con Node 22 (verificado con 22.16.0); sin npm install:

```powershell
node scripts/check-aulion-skill.mjs
node scripts/activity-generation.mjs list
node scripts/activity-generation.mjs describe matching
node --test tests/unit/r9-activity-generation.test.mjs
node --test tests/unit/*.test.mjs
node scripts/check-m1.mjs
node scripts/check-m2.mjs
node scripts/check-m3.mjs
```

Ejemplo de uso: consultar `skills/aulion/references/activities/TEMPLATES.md`. `build`, `math`, `convert`, `bank` y `from-bank` aceptan JSON por stdin (UTF-8), sin rutas ni comandos provenientes del usuario. El resultado contiene datos `wire` listos para incorporar a una propuesta, no una propuesta autorizada completa. La skill debe leer contexto e IDs actuales, aplicar P06 y continuar con el ciclo MCP habitual.

Si cambia el registro de familias en el futuro, regenerar descriptores desde la función `listActivityTemplates()` de `panel/js/activity-templates.js` y comprobar reglas semánticas, ejemplos, compatibilidad de contratos y pruebas. Desde raíz:

```powershell
node --input-type=module -e "import {writeFileSync} from 'node:fs'; import {listActivityTemplates} from './panel/js/activity-templates.js'; for (const t of listActivityTemplates()) writeFileSync('skills/aulion/assets/templates/'+t.type+'.json',JSON.stringify(t,null,2)+'\n');"
node scripts/check-aulion-skill.mjs --sync
node --test tests/unit/r9-activity-generation.test.mjs
```

No ejecutar ese comando de mantenimiento durante una tarea docente; sólo en desarrollo. El agente educativo tiene prohibido modificar repositorio, almacenamiento o permisos. Si hay una rama más reciente de Aulion, integrar por diff, no sobrescribir el directorio completo ni `.git`; cotejar primero los contratos y motores reales. Los hashes previos de la skill 1.1.0 son evidencia histórica; `audit/R9_ACTIVITY_GENERATION_SKILL_HASHES.json` corresponde a 1.2.0.

## Aceptación nativa pendiente (bloque 3)

- En la tarea real de Deska confirmar lectura de skill y descriptor correspondiente, raíz y permisos; si tiene terminal, invocar el script con datos sintéticos. Registrar salida real y versión, sin datos personales.
- Solicitar una multiplicación de dos cifras; comprobar que las operaciones y claves de `math` coinciden con el resultado que regresa al panel. Confirmar que no se envían campos auxiliares al MCP.
- Solicitar una actividad de ciencias con otro motor y un contenido nuevo; contrastar preflight, propuesta validada, renderizado y clave.
- Solicitar reutilización sólo con una fuente realmente accesible: correspondencias a tarjetas y selección de un banco; comprobar que no cambia el original y no se transfiere puntuación. Si el contexto no contiene el contenido completo, no afirmar acceso a la actividad.
- Comprobar el caso negativo: parámetros desconocidos, gráfica con empate, contenido demasiado largo; el agente debe corregir o explicar la limitación sin truncamiento.
- Confirmar que las exportaciones y reapertura se ejecutan como en el producto actual, y que el docente conserva aprobación. No declarar PASS nativo a partir de estas pruebas locales.

Persisten los bloqueos previamente documentados (incluida discrepancia `evaluationPlan` del esquema MCP, visión, archivos y runtime nativo). La nueva capa no los cambia. El banco es efímero, no una biblioteca persistida ni un control de interfaz. No hay conversión arbitraria entre familias; no se amplía el renderer ni el número de motores. No se acredita eficacia con alumnos.
