# Aulion R5 - dominio local y puertos de aplicación

## Snapshot R5

Persistir un único snapshot versionado. No almacenar blobs dentro del JSON.

```text
{
  schemaVersion: 2,
  profile,
  subjects[],
  groups[],
  units[],
  classes[],
  activities[],
  materials[],
  revisions[],
  requests[],
  activeRequestId,
  exportRecords[]
}
```

IDs son tokens locales estables; no se derivan de datos personales. El límite inicial es 10 solicitudes, 5 intentos por solicitud y 100 registros por colección. Si se alcanza un límite, no borrar trabajo aprobado: pedir exportación/archivo o rechazar la creación.

## Entidades

- `profile`: `id`, `grade`, `phase`, `field`, `defaultMinutes`, `resources`, `preferences`, `origin`, `confirmed`.
- `subject`: `id`, `name`, `field`, `color`, `createdAt`.
- `group`: `id`, `name`, `grade`, `createdAt`; sin alumnos nominales.
- `unit`: `id`, `subjectId`, `title`, `referenceIds`.
- `class`: `id`, `title`, `subjectId`, `groupIds`, `unitId`, `durationMinutes`, `resources`, `requestIds`, `activityIds`, `state`.
- `activity`: `id`, `title`, `objective`, `subjectId`, `referenceId`, `componentType`, `parameters`, `revisionIds`.
- `material`: `id`, `activityId`, `revision`, `kind`, `state`, `createdAt`.
- `revision`: `id`, `activityId`, `requestId`, `attemptId`, `parentRevisionId`, `state`, `proposal`, `changes`, `createdAt`.
- `request`: campos P0 más `parentRequestId`, `classId`, `activityId`, `workflow`, `requestText`, `confirmed`, `createdAt`.

Una actividad puede vincularse a varias clases por `class.activityIds`; no duplicar el objeto de actividad. Los materiales se regeneran desde una revisión validada y aprobada.

## Migración

Si existe el snapshot legado `aulion.p0`:

1. conservarlo como copia de recuperación;
2. crear perfil D0 marcado `origin: legacy` y `confirmed: false`;
3. crear una solicitud D0 de solo lectura con sus intentos;
4. conservar aprobación/exportación histórica como evidencia, no como estado de una nueva solicitud;
5. no aceptar una respuesta MCP de la solicitud anterior para una nueva.

Un snapshot inválido se copia a recovery y se inicia un workspace vacío visible. No borrar silenciosamente.

## Acciones P0 sobre el dominio

Las tres acciones conservan nombre y esquema externo:

- `get_teacher_context` busca el `requestId` exacto y devuelve contexto de su solicitud; no usa constantes.
- `submit_activity` exige coincidencia de `requestId`, `baseRevision` y cola de escritura; añade revisión y propuesta al dominio. Respuesta wire `{ok, revision}` o error externo.
- `get_activity_status` consulta el intento de la solicitud exacta.

Una solicitud adaptada es una solicitud hija con `durationMinutes` exacto, `parentRequestId`, referencia copiada y actividad original vinculada. El original no se modifica.

## Contexto activo

El UI selecciona explícitamente una solicitud. Si otra tarea intenta usar un ID no activo o no confirmado, el panel responde `not_found` o `conflict`, nunca reemplaza silenciosamente el contexto.

## Export ledger

Cada registro usa `{requestId, revision, kind: activity|worksheet|key|plan, state: pending|saved|cancelled|failed, createdAt}`. El paquete se considera completo solo con actividad, ficha y clave de la misma revisión. Una nueva revisión no hereda exportaciones.

