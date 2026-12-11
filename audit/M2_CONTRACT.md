# M2 - contrato P0 congelado

**Fecha:** 2026-12-11  
**Responsable:** DS-00  
**Resultado:** PASS

## Entregables

| Area | Artefacto | Estado |
|---|---|---|
| Contrato legible por maquina | `contracts/p0.contract.json` | PASS |
| Interfaces y estados | `contracts/P0_INTERFACES.md` | PASS |
| Propuesta D0 | `examples/proposal-syn-f5-frac-001.json` | PASS |
| Verificador | `scripts/check-m2.mjs` | PASS |
| Referencia SEP | `panel/knowledge/curriculum.json` | PASS |

## Decisiones congeladas

- Contrato `aulion-p0`, revision 3, manifiesto schema 1, panel `aulion` y SDK 8.
- Exactamente tres acciones: `get_teacher_context` (read), `submit_activity` (write) y `get_activity_status` (read).
- Estado canonico: `DRAFT -> REQUESTED -> PROPOSED -> VALIDATED -> APPROVED -> EXPORTED`; `INVALID`, `CANCELLED` y `ERROR` conservan o permiten reintento sin aprobacion implicita.
- `submit_activity` registra un intento y no valida ni aprueba. Solo la UI humana puede aprobar o exportar.
- La cadena vacia, el exceso de minutos, las opciones repetidas y las referencias desconocidas son invalidos semanticos aunque un schema externo los acepte.
- La propuesta D0 usa cuatro preguntas del fixture sintetico y suma 30 minutos. No contiene datos personales ni notas oficiales.
- Los modulos y firmas quedan delimitados por DS-01, DS-02, DS-03 y DS-00 para evitar escritores duplicados en M3.

## Verificacion

Comando reproducible:

```text
node scripts\check-m2.mjs
```

Resultado esperado y obtenido: `m2Gate: PASS`, tres acciones, nueve estados, cuatro preguntas, cuatro puntos y tres casos negativos de contrato.

M2 no ejecuta runtime de Deska; ese gate ya fue cubierto por `audit/M1_DESKTOP.md`. Las pruebas de integracion P0 pertenecen a M3.
