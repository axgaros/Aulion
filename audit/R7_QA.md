# Aulion R7 - auditoría y cierre local

**HEAD de partida:** `0bc097b`
**Fecha:** 2026-12-11
**Alcance:** correcciones R7 sobre el trabajo no comprometido de esta sesión.

## 1. Reproducción inicial

La revisión de uso real y la inspección independiente confirmaron:

- onboarding presente como tarjeta secundaria;
- barra lateral sin cambio semántico real entre grupos y materias;
- relaciones materia-grupo derivadas de clases;
- formulario de evaluación con finalidad, nivel y contexto opcional;
- criterios y entregas mezclados.

DS-04 emitió un primer NO-GO con dos P0 y cinco P1.

## 2. Correcciones

- Onboarding autoritativo que sustituye el workspace cuando el perfil no está listo.
- Snapshot v4 con `academicLinks`, `deliveries`, `criteriaAttachments`, `criteriaConfirmed`, `deliveryId` y roles de archivo.
- Migración v2/v3→v4 sin borrar solicitudes ni clases y sin inventar alineación curricular.
- Árbol real Grupo→Materia y Materia→Grupo; la hoja muestra la entidad hija correcta.
- Reactivación del mismo vínculo materia-grupo tras archivar.
- Contexto compartido para clases, actividades, materiales y evaluaciones.
- Formulario sin finalidad ni nivel; materia/grupo obligatorios; clase filtrada y reactiva.
- Criterios escritos o adjuntos, con resumen y confirmación humana.
- Páginas con entrega editable y orden Subir/Bajar.
- Procesamiento por lotes, incluido 35 entregas/70 páginas en dominio.
- Resultados por `deliveryId` y documento con `deliveryResults`.
- Revisión y aprobación secuencial; el agente no puede aprobar.
- Error parcial conserva entregas completas y devuelve `retryDeliveryIds`.
- El panel usa scroll vertical de página en Deska, conserva la barra lateral
  sticky en anchos grandes y no reduce tipografías ni controles.
- El onboarding oculta Grados para media superior, oculta Semestres para
  preescolar/primaria/secundaria y muestra ambos cuando corresponde.
- Se retiró la línea decorativa de acento del borde del onboarding.
- Los nombres de materias y grupos capturados en el perfil se materializan
  como entidades al guardar y también al abrir un perfil ya configurado. La
  sincronización compara nombres normalizados y no duplica registros.
- Los selectores de nivel de Actividades, Materias y Grupos se construyen
  exclusivamente desde `profile.levels`. Con un solo nivel queda preseleccionado;
  con varios sólo se muestran esos niveles.
- Materiales muestra categorías legibles (Actividad interactiva, Ficha de trabajo,
  Clave de respuestas, Planeación de clase y Plan de evaluación), con filtros de
  categoría y estado propios de los materiales.

## 3. Hallazgos DS-04 y cierre

| Hallazgo | Corrección | Estado |
|---|---|---|
| P0 hoja Materia→Grupo mostraba la materia | Hoja distingue `group` y muestra 5A | PASS |
| P0 criterios sólo por archivo bloqueados por HTML `required` | Campo no obligatorio; exige texto o archivo y confirmación | PASS |
| P1 revincular duplicaba el par | Reactiva el `academicLink` archivado | PASS |
| P1 actividades/materiales no filtraban por grupo | Predicado por solicitudes y clases | PASS local |
| P1 clase no se actualizaba al cambiar contexto | Selector reconstruido en cada cambio | PASS |
| P1 faltaba orden de páginas | Subir/Bajar persistido en el payload | PASS |
| P1 fallo de una entrega borraba todo | Se conserva lo completo; se devuelven IDs pendientes | PASS local |
| P1 criterios sin interpretación revisable | Resumen, confirmación y campos estructurados | PASS local; semántica nativa BLOCKED |

DS-04 reauditó y emitió **GO para el alcance local automatizado**.

## 4. Evidencia ejecutada

| Gate | Resultado |
|---|---|
| `node --test tests/unit/*.test.mjs` | 172/172 PASS |
| `node tests/qa/r6-ui-browser.mjs` | 16/16 PASS estático |
| `node scripts/check-m2.mjs` | PASS |
| `node scripts/check-m3.mjs` | PASS estático; runtime Deska manual |
| `node tests/qa/check-r5-ui-browser.mjs` | PASS headless secuencial |
| `node scripts/check-panel-browser.mjs` | PASS headless secuencial |
| `node scripts/check-export-browser.mjs` | PASS headless |
| `git diff --check` | PASS |

La revisión externa de Deska detectó además que los esquemas de entregas
superaban cuatro niveles. Los objetos MCP de `deliveries` y
`deliveryResults` se declaran ahora como objetos genéricos en la frontera;
la estructura completa sigue validándose y persistiendo dentro de Aulion.
La prueba del manifiesto verifica explícitamente la profundidad máxima.

El gate UI verificó:

- onboarding sin sidebar a 360/600/900;
- `groups_first` con rama `group`;
- `subjects_first` con rama `subject`;
- mismo vínculo persistido en ambos árboles;
- hoja `5A`, no una materia repetida;
- contexto heredado por el formulario;
- ausencia de finalidad y nivel;
- roles `criteria` y `deliveries` separados;
- sin overflow ni peticiones externas.

## 5. Límites BLOCKED

- Persistencia y recuperación nativa en Deska.
- Visión e interpretación visual real.
- Transcripción manuscrita.
- Eliminación física confirmada y copias en historial.
- Compatibilidad nativa PDF/Word para criterios.

No se declaran PASS a partir de mocks o fixtures.
