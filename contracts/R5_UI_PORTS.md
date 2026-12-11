# Aulion R5 - puertos UI

`mount(root, ports)` recibe estado y callbacks. La UI no muta el snapshot ni inicia tareas.

## Lectura

- `getState()` devuelve `{domain, snapshot, selectedView, filters, search, busy}`.
- `subscribe(listener)` notifica cambios reales.
- `onNavigate(view, selection?)` cambia de página o entidad.
- `onSearch(query)` filtra títulos, objetivos y etiquetas locales.
- `onFilter(filter)` aplica filtros reales por materia, grupo, estado o tipo.

## Perfil y organización

- `onSaveProfile(profile)`
- `onCreateSubject(input)`
- `onCreateGroup(input)`
- `onCreateUnit(input)`
- `onCreateClass(input)`

## Trabajo docente

- `onPrepareRequest(form, mode)` crea una request confirmada y prepara oferta.
- `onAdaptActivity(activityId, durationMinutes)` crea solicitud hija exacta.
- `onReinforceActivity(activityId, observation)` prepara refuerzo colectivo no diagnóstico.
- `onEvaluateActivity(activityId, criteria)` solo si existe motor de evaluación.

## Resultado y exportación

- `onReview`, `onApprove`, `onSelectActivity`.
- `onSaveActivity`, `onSaveWorksheet`, `onSaveAnswerKey`, `onSavePlan`.
- `onOfferImage`, `onSelectImage`, `onRemoveImage`.

Cada callback devuelve `{ok, message?, saved?, cancelled?, offered?}`. La UI muestra únicamente estados reales.

