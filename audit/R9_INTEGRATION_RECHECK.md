# Aulion R9 — Corrección y reauditoría del bloque 3

**Dictamen: GO local / BLOCKED nativo.** Se corrigieron los nueve hallazgos reproducidos o documentados en INFORME_AUDITORIA_R9_BLOQUE3.md. No se acredita cierre completo, inferencia real ni ejecución Desktop. Base: Aulion_R9_Skills_y_Generacion.zip, 215 pruebas unitarias previas; 36 pruebas independientes con 14 PASS y 22 FAIL. Corrección sobre copia, sin operación Git remota.

| ID | Corrección | Evidencia / límite |
|---|---|---|
| A01 | Normalización de referenceId opcional a null antes de persistir. | 12/12 sin referencia y 12/12 controles con string vacío; solicitud nueva de multiplicaciones, aprobación, exportación y reapertura local. |
| A02 | Adaptador acepta objeto de metadatos files.put, persiste ID, valida forma; compatibilidad string explícita. | Simulador con respuesta documentada, lifecycle y flujo local. El host real queda pendiente. |
| A03 | Códigos de escritura traducidos al enum oficial. | Error de entrada/estado, conflicto y not_found; adaptación de regresiones de frontera. |
| A04 | Lecturas con salida de error explícita, esquema cerrado y comprobación antes de responder. | Lectura inexistente y contexto/status válidos contra esquema anunciado. |
| A05 | Tres acciones compactadas; se evita repetir datos de evaluación que conserva el panel. | 6961 B frente a 10093 B anteriores (mismo cálculo). Presupuesto 8 KB compartido, falta verificar catálogo real con otros paneles. |
| A06 | evaluationPlanJson se anuncia, decodifica y valida por motor existente. | Plan estructurado y prueba de contrato; no nueva familia ni nueva acción. |
| A07 | Agrupación de entregas completas, registro de lote pendiente antes de oferta, true no es envío, cursor sólo tras persistir resultados de todas las entregas. | Reoferta idéntica, false, resultado parcial rechazado, idempotencia, reapertura, 35 entregas/70 páginas/12 lotes simulados. |
| A08 | Texto de criterios incorporado, imágenes de referencia con mapa explícito y cupo real. PDF/Word rechazados antes de cargar; texto revisado es alternativa. | Pruebas de texto, imagen y formato no soportado. No acredita lectura de PDFs ni capacidad visual del modelo. |
| A09 | Prevalidación de controles/invisibles, tamaño y archivos duplicados. | Pruebas de frontera y oferta rechazada antes del host. Política conservadora (puede rechazar algunos caracteres de formato válidos fuera de Deska). |

## Resultados
- `node --test tests/unit/*.test.mjs`: 255/255 PASS; 215 base, 36 adaptadas desde auditoría independiente, 4 casos adicionales (no son 255 inferencias). Las pruebas previas que esperaban respuestas antiguas se actualizaron a los contratos oficiales; ejemplo: cursor no avanza tras offer, códigos de error y resumen MCP. Un resultado con ítem ilegible es needs_review, no provisional sin reservas.
- Estrés de generación matemática: 480 conjuntos, 4320 reactivos, 0 discrepancias en esa prueba; cuatro operaciones, semillas, rangos y respuestas reproducibles.
- M1/M2/M3 verificadores locales: exit 0. M1 incluye evidencia histórica; M3 indica MANUAL_OPERATION_REQUIRED.
- Skill v1.3.0: 41 archivos en fuente y copia de distribución, SHA-256 iguales; scripts, referencias y rutas de descubrimiento documentadas. La carga real de OpenCode no se certifica.
- Prueba de carga parcial: rollback de archivos recién cargados; si remove no confirma, reportar sus IDs. Si la escritura final queda incierta, conservar archivos y reportar IDs antes de una recuperación, no borrarlos a ciegas.
- Interfaz, CSS, HTML, renderizadores, motores y agentes de desarrollo intactos; cambia lógica de app.js, adaptador, agente, persistencia y manifiesto. La etiqueta visual "Preparados" no se editó: su contador ahora cuenta lotes persistidos y el botón reofrece el pendiente. No es una auditoría visual nueva.

## Límites y decisiones
No se ejecutó Deska Desktop ni DeepSeek; no se comprobó visión, calidad Q01–Q15 con inferencia, permisos efectivos, borrado físico total o persistencia nativa. No se garantiza descubrir las tres acciones cuando otros paneles ocupan el presupuesto compartido. El contrato del manifiesto cambia a 0.1.1/revisión 9, skill 1.3.0; distribuir ambos juntos. Se mantienen tres acciones y snapshot v3, sin migrar ni borrar datos. Las antiguas pruebas/contratos R8 se conservan como historia. Una entrega individual que exceda el cupo de imágenes se rechaza antes de cargar en lugar de producir calificación incompleta; PDF/Word no se ofrecen mediante API de imágenes. Las imágenes de criterio requieren texto confirmado. Los límites globales de snapshot y registros permanecen; el caso sintético de 70 páginas no implica capacidad ilimitada. Los lotes históricos con resultados parciales o inconsistentes se bloquean para revisión humana. No se han implementado capacidades ajenas a la auditoría.

Fuentes: `contracts/R9_MCP.md` incluye documentación oficial Deska SDK/MCP/debugging y OpenCode. Evidencias reproducibles: logs `R9_INTEGRATION_UNIT_TESTS.txt`, `R9_INTEGRATION_M1.txt`, `R9_INTEGRATION_M2.txt`, `R9_INTEGRATION_M3.txt`, `R9_INTEGRATION_SKILL_HASHES.json`, `tests/unit/r9-integration-recheck.test.mjs`, delta SHA-256. Instrucciones de integración: `docs/R9_INTEGRATION_FIX.md`.
