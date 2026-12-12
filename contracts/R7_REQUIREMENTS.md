# Aulion R7 - requisitos implementados

**Snapshot:** 4
**Contrato MCP:** `aulion-p0` revision 7, con las mismas tres acciones.

## Onboarding

- Un perfil sólo se considera listo cuando está confirmado, tiene `onboardingCompleted: true`, al menos un nivel admitido y una organización válida.
- Sin perfil listo, el panel sustituye el workspace completo por una pantalla de configuración.
- Un usuario con registros anteriores conserva sus datos y recibe un aviso de migración.

## Relaciones académicas

- `academicLinks` es la única fuente materia↔grupo.
- Una pareja activa es única.
- Materia y grupo deben pertenecer al mismo nivel cuando ambos lo declaran.
- Desvincular archiva el vínculo. Clases, evaluaciones, actividades y materiales históricos permanecen.
- Materias y Grupos administran la misma relación desde ambas caras.

## Navegación y contexto

- `groups_first` muestra Grupo→Materia.
- `subjects_first` muestra Materia→Grupo.
- `balanced` muestra ambas perspectivas.
- Seleccionar una hoja conserva `subjectId` y `groupId` entre secciones.
- Clases, actividades, materiales y evaluaciones se filtran por el contexto activo.

## Evaluación

- Formulario principal: nombre, materia, grupo, clase opcional y criterios de evaluación.
- No muestra finalidad técnica ni selector redundante de nivel.
- Materia y grupo son obligatorios; el nivel se deriva del grupo.
- La clase relacionada se valida contra la pareja materia-grupo.
- Criterios escritos y archivos de referencia tienen un rol distinto de las entregas.
- Cada página es una evidencia. Las páginas con el mismo `deliveryId` forman una entrega.
- Una evaluación puede recibir varios lotes y conserva todas sus entregas.
- Los resultados se aíslan por evaluación y entrega. El agente no puede revisar ni aprobar.
- La aprobación local exige pasar primero por `reviewed`.

## Límites

- El snapshot no contiene blobs.
- Vision, transcripción manuscrita, interpretación real de procedimientos, persistencia nativa y eliminación física confirmada siguen sujetas a evidencia del runtime real de Deska.
- Los documentos pueden usarse como datos no confiables; no pueden modificar permisos, contratos ni estados aprobados.
