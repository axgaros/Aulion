# Aplicar el delta R9 de integración

No sobrescribir el repositorio más reciente del propietario. Baseline exacto: Aulion_R9_Skills_y_Generacion.zip. Comparar `audit/R9_INTEGRATION_DELTA.json` con el árbol actual; integrar sólo cambios compatibles, revisar conflictos manualmente, conservar datos existentes y .git actual. No copiar .git del ZIP sobre otro repositorio. Sin cambios de permisos, proveedores, CSS, navegación ni agentes DS. El ZIP completo preserva la metadata Git original como estaba: no representa un commit nuevo.

## Validación local
Requiere Node moderno (22 recomendado, import attributes y File). Desde raíz ejecutar `node --test tests/unit/*.test.mjs`, `node scripts/check-m1.mjs`, `node scripts/check-m2.mjs`, `node scripts/check-m3.mjs`, `node scripts/check-aulion-skill.mjs`. Para redistribuir la skill tras modificar la fuente canónica: `node scripts/check-aulion-skill.mjs --sync`. Sin instalar paquetes ni red desde el panel. Los verificadores M1/M3 incluyen referencias históricas o un gate manual; no certifican la versión nativa actual.

## Gate nativo pendiente
1. Cargar carpeta panel localmente en Deska según documentación oficial. Configurar tarea del proyecto autorizado Aulion y skill `aulion` v1.3.0; verificar descubrimiento y lectura efectiva de referencias y ejemplos. No publicar ni conceder permisos adicionales.
2. Descubrir las tres acciones MCP, validar una lectura y una escritura negativa. Verificar manifiesto 0.1.1 y estado por intento. Usar una solicitud natural sin referencia SEP, revisión, exportación y reapertura. Comprobar además un instrumento con rúbrica y plan JSON.
3. Usar evidencias sintéticas y consentimiento explícito; confirmar criterio de texto, oferta de imagen de criterio y mapa de roles. Confirmar manualmente envío al host, esperar resultado real, comprobar que el siguiente lote no se ofrece antes de persistir el actual. Probar reoferta y reapertura. No usar información de menores.
4. Repetir los escenarios de `audit/R9_PEDAGOGICAL_SKILL_NATIVE_CASES.md` con inferencia real. Validar calidad Q01–Q15. Registrar versión, IDs no sensibles, estados, errores, evidencia y costos reales. No equiparar fixtures con inferencia.
5. Probar gestión de archivos, verificación de referencias y confirmaciones del host; no afirmar borrado físico total. Si una escritura no se confirma, recuperar estado antes de reintentar o eliminar: conservar IDs retornados en el diagnóstico.

No Computer Use. La intervención nativa está condicionada al entorno del propietario; no hay automatización autónoma de envío. Las etiquetas visuales de lotes se preservaron intencionalmente; el contador refleja lotes con resultados persistidos. En caso de fallo, usar el botón existente para reintentar el mismo lote.
