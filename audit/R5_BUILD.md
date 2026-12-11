# Aulion R5 - checkpoint funcional

**Fecha:** 2026-12-11  
**SHA:** `a274487`  
**Estado:** Fases A-E integradas; Fase F pendiente de DS-04.

## Fase A - reconciliación

- ZIP AULION_RELEVO_20H localizado, extraído y leído en sus 11 archivos.
- Copia de referencia en `docs/relevo_20h_reference/AULION_RELEVO_20H/`.
- Decisiones R5, skills DS-00 a DS-04 y base visual registradas.
- Contrato P0 conserva exactamente tres acciones; revisión 5 añade campos opcionales de componente sin MCP nuevo.

## Fase B - estabilidad, contexto y visual

- Contexto y solicitud D0 dejaron de ser constantes ejecutables.
- Snapshot v2 con migración, recovery, límites, revisión y cola.
- Respuesta de escritura externa: `{ok, revision}`; errores externos oficiales.
- UI workspace con navegación, búsqueda, filtros, formularios y detalles técnicos.
- Paleta neutra/rojo vino; capturas en `audit/r5-visual/`.

## Fase C - entidades y navegación

Implementados y probados:

- perfil docente;
- materias;
- grupos;
- unidades;
- clases;
- actividades;
- materiales;
- revisiones.

Una actividad se vincula a varias clases por ID, sin duplicar el objeto. La materia organizativa se mantiene separada del campo SEP.

## Fase D - motor y exportaciones

- Registro tipado con `schema`, objetivo, instrucciones, normalización, validación, feedback, evaluación, reinicio, render y equivalente imprimible.
- Materiales múltiples derivados de una misma propuesta.
- Ledger por archivo: actividad, ficha y clave; EXPORTED solo tras completar los tres.
- HTML offline, RCSP, nonce fijo de plantilla, sin red ni código libre del agente.

## Fase E - familias educativas

Las 12 familias están implementadas y probadas:

1. fraction-lab
2. number-line
3. geometry
4. charts
5. matching
6. classification
7. timeline
8. ordering
9. cloze
10. assessment
11. diagram
12. flashcards

Cada familia comparte validadores, estructura y runtime local. Los tipos incompletos no se registran.

## W04 y W06

- W04 práctica: evaluación de práctica puede prepararse mediante oferta con criterios; el motor assessment calcula puntuación objetiva y no emite notas oficiales.
- W04 rúbricas, listas de cotejo y exámenes formales: **NO IMPLEMENTADOS** en este corte.
- W06 refuerzo: solicitud hija a partir de observación colectiva y oferta no diagnóstica.
- Diagnóstico automático de patrones o reforzamiento derivado de fotos: **NO IMPLEMENTADO**. VIS03 no se declara PASS.

## Evidencia automatizada

```text
node --test tests/unit/*.test.mjs
tests 119 | pass 119 | fail 0

check-m1 PASS
check-m2 PASS
check-m3 PASS

check-panel-browser
mount/actions/approval/save/adaptation/vision PASS
responsive 360/600/900 PASS
browser exceptions 0
external requests 0

check-export-browser
activity/ficha/key/reset/print PASS
network requests 0
```

## Límites

- `files.remove` está probado con SDK simulado, no contra Deska real.
- La ruta R5 completa no se ejecutó manualmente en Deska porque R5 sustituye pruebas manuales intermedias y Computer Use está prohibido.
- Falta una segunda referencia SEP literal verificada; no se inventará.
- DS-04 debe auditar este SHA antes de M6/M7.

