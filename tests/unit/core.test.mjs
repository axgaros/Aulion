import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function loadModule(relativeUrl) {
  const source = await readFile(new URL(relativeUrl, import.meta.url), "utf8");
  const dataUrl =
    `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
  return import(dataUrl);
}

async function readJson(relativeUrl) {
  return JSON.parse(
    await readFile(new URL(relativeUrl, import.meta.url), "utf8"),
  );
}

const core = await loadModule("../../panel/js/core.js");
const exporter = await loadModule("../../panel/js/export.js");
const proposal = await readJson("../../examples/proposal-syn-f5-frac-001.json");
const fixture = await readJson("../../examples/syn-f5-frac-001.json");
const curriculum = await readJson("../../panel/knowledge/curriculum.json");

function makeContext(overrides = {}) {
  const reference = curriculum.references[0];
  return {
    requestId: proposal.requestId,
    contextId: "D0-SYN-CONTEXT-001",
    workflow: "lesson_activity",
    topic: fixture.topic,
    phase: fixture.phase,
    grade: fixture.grade,
    field: fixture.field,
    durationMinutes: 30,
    resources: ["papel", "proyector"],
    preferences: ["actividad interactiva", "ficha imprimible"],
    reference: {
      id: reference.id,
      pdaText: fixture.reference.pdaText,
      locator: fixture.reference.locator,
      sha256: fixture.reference.sha256,
    },
    revision: "r0",
    ...overrides,
  };
}

function makeProposal(mutator = () => {}, overrides = {}) {
  const next = structuredClone(proposal);
  Object.assign(next, overrides);
  mutator(next);
  return next;
}

function errorCodes(validation) {
  return new Set(validation.errors.map((error) => error.code));
}

test("el fixture D0 congelado produce un estado inicial solicitado", () => {
  const context = makeContext();
  const state = core.createInitialState(context);

  assert.equal(state.requestId, proposal.requestId);
  assert.equal(state.workflow, context.workflow);
  assert.equal(state.revision, "r0");
  assert.equal(state.state, "REQUESTED");
  assert.equal(state.proposal, null);
  assert.deepEqual(state.attempts, []);
  assert.deepEqual(state.context, context);
  assert.notEqual(state.context, context, "el contexto debe clonarse");
});

test("la propuesta D0 valida sin alterar sus entradas", () => {
  const context = makeContext();
  const candidate = makeProposal();
  const contextBefore = structuredClone(context);
  const proposalBefore = structuredClone(candidate);

  const validation = core.validateProposal(candidate, context);

  assert.equal(validation.valid, true);
  assert.deepEqual(validation.errors, []);
  assert.deepEqual(validation.warnings, []);
  assert.deepEqual(context, contextBefore);
  assert.deepEqual(candidate, proposalBefore);
});

test("el validador rechaza trim vacío, límites, referencias y conteos", async (t) => {
  const context = makeContext();

  await t.test("trim vacío", () => {
    const validation = core.validateProposal(
      makeProposal((candidate) => {
        candidate.title = "   ";
      }),
      context,
    );
    assert.equal(validation.valid, false);
    assert.equal(
      validation.errors.find((error) => error.field === "title").code,
      "required_nonempty",
    );
  });

  await t.test("límite de texto", () => {
    const validation = core.validateProposal(
      makeProposal((candidate) => {
        candidate.objective = "x".repeat(501);
      }),
      context,
    );
    assert.equal(validation.valid, false);
    assert.equal(
      validation.errors.find((error) => error.field === "objective").code,
      "limit_exceeded",
    );
  });

  await t.test("referencia distinta del contexto", () => {
    const validation = core.validateProposal(
      makeProposal(() => {}, { referenceId: "referencia-inventada" }),
      context,
    );
    assert.equal(validation.valid, false);
    assert.equal(errorCodes(validation).has("reference_unknown"), true);
  });

  await t.test("referenceId respeta su límite específico de 120", () => {
    const longReferenceId = `ref-${"x".repeat(100)}`;
    const longContext = makeContext({
      reference: {
        ...makeContext().reference,
        id: longReferenceId,
      },
    });
    const validation = core.validateProposal(
      makeProposal(() => {}, { referenceId: longReferenceId }),
      longContext,
    );
    assert.equal(validation.valid, true);
  });

  await t.test("cero segmentos es inválido; uno y seis son válidos", () => {
    const tooFew = core.validateProposal(
      makeProposal((candidate) => {
        candidate.segments = [];
      }),
      context,
    );
    const tooMany = core.validateProposal(
      makeProposal((candidate) => {
        while (candidate.segments.length < 7) {
          candidate.segments.push(structuredClone(candidate.segments[0]));
        }
      }),
      context,
    );
    const one = core.validateProposal(
      makeProposal((candidate) => {
        candidate.segments = candidate.segments.slice(0, 1);
        candidate.questions = [];
      }),
      context,
    );

    assert.equal(tooFew.valid, false);
    assert.equal(one.valid, true);
    assert.equal(tooMany.valid, false);
    assert.equal(
      tooFew.errors.find((error) => error.field === "segments").code,
      "limit_exceeded",
    );
    assert.equal(
      tooMany.errors.find((error) => error.field === "segments").code,
      "limit_exceeded",
    );
  });

  await t.test("cero preguntas es válido y más de cinco no", () => {
    const tooFew = core.validateProposal(
      makeProposal((candidate) => {
        candidate.questions = [];
      }),
      context,
    );
    const tooMany = core.validateProposal(
      makeProposal((candidate) => {
        while (candidate.questions.length < 6) {
          candidate.questions.push(structuredClone(candidate.questions[0]));
        }
      }),
      context,
    );

    assert.equal(tooFew.valid, true);
    assert.equal(tooMany.valid, false);
    assert.equal(
      tooMany.errors.find((error) => error.field === "questions").code,
      "limit_exceeded",
    );
  });
});

test("el validador comprueba minutos, opciones, clave y puntos", async (t) => {
  const context = makeContext();

  await t.test("suma de minutos mayor que la duración", () => {
    const validation = core.validateProposal(
      makeProposal((candidate) => {
        candidate.segments[0].minutes = 20;
      }),
      context,
    );
    assert.equal(validation.valid, false);
    assert.equal(errorCodes(validation).has("minutes_exceeded"), true);
  });

  await t.test("opciones repetidas después de trim", () => {
    const validation = core.validateProposal(
      makeProposal((candidate) => {
        candidate.questions[0].optionD =
          ` ${candidate.questions[0].optionA} `;
      }),
      context,
    );
    assert.equal(validation.valid, false);
    assert.equal(errorCodes(validation).has("options_not_distinct"), true);
  });

  await t.test("clave fuera de A-D", () => {
    const validation = core.validateProposal(
      makeProposal((candidate) => {
        candidate.questions[0].correctOption = "E";
      }),
      context,
    );
    assert.equal(validation.valid, false);
    assert.equal(errorCodes(validation).has("correct_option_invalid"), true);
  });

  await t.test("puntos no enteros o fuera de rango", () => {
    for (const points of [1.5, 0, 11]) {
      const validation = core.validateProposal(
        makeProposal((candidate) => {
          candidate.questions[0].points = points;
        }),
        context,
      );
      assert.equal(validation.valid, false);
      assert.equal(errorCodes(validation).has("points_invalid"), true);
    }
  });
});

test("el validador rechaza HTML, URLs y código sin confundir comparaciones", async (t) => {
  const context = makeContext();

  for (const [label, mutate] of [
    ["HTML", (candidate) => { candidate.title = "<strong>Fracciones</strong>"; }],
    ["URL", (candidate) => { candidate.objective = "Visita https://example.com"; }],
    ["dominio", (candidate) => { candidate.objective = "Visita example.com/fracciones"; }],
    ["script", (candidate) => { candidate.questions[0].explanation = "javascript:alert(1)"; }],
    ["evento inline", (candidate) => { candidate.segments[0].instruction = "<img onerror=alert(1)>"; }],
  ]) {
    await t.test(label, () => {
      const validation = core.validateProposal(makeProposal(mutate), context);
      assert.equal(validation.valid, false);
      assert.equal(errorCodes(validation).has("unsafe_content"), true);
    });
  }

  const safeComparison = core.validateProposal(makeProposal(), context);
  assert.equal(safeComparison.valid, true, "2/3 < 3/5 es texto matemático válido");
});

test("los diagnósticos quedan acotados a 20 entradas", () => {
  const candidate = makeProposal((next) => {
    next.title = "";
    next.objective = "";
    for (const segment of next.segments) {
      segment.label = "";
      segment.instruction = "";
      segment.resource = "";
      segment.minutes = 0;
    }
    for (const question of next.questions) {
      question.question = "";
      question.optionA = "";
      question.optionB = "";
      question.optionC = "";
      question.optionD = "";
      question.correctOption = "Z";
      question.explanation = "";
      question.points = 0;
    }
  });

  const validation = core.validateProposal(candidate, makeContext());
  assert.equal(validation.valid, false);
  assert.equal(validation.errors.length, 20);
});

test("submit registra un intento válido sin aprobarlo", () => {
  const context = makeContext();
  const initial = core.createInitialState(context);
  const result = core.submitProposal(initial, makeProposal(), context);

  assert.equal(result.ok, true);
  assert.equal(result.valid, true);
  assert.equal(result.state.state, "VALIDATED");
  assert.notEqual(result.state.state, "APPROVED");
  assert.equal(result.revision, "r1");
  assert.equal(result.state.proposalRevision, "r1");
  assert.equal(result.state.approvedRevision, null);
  assert.equal(result.state.attempts.length, 1);
  assert.equal(result.state.attempts[0].attemptId, proposal.attemptId);
  assert.deepEqual(result.validation.errors, []);
});

test("submit es idempotente por attemptId y no muta al repetir", () => {
  const context = makeContext();
  const first = core.submitProposal(
    core.createInitialState(context),
    makeProposal(),
    context,
  );
  const before = structuredClone(first.state);

  const repeated = core.submitProposal(first.state, makeProposal(), context);

  assert.equal(repeated.ok, true);
  assert.equal(repeated.idempotent, true);
  assert.equal(repeated.revision, first.revision);
  assert.equal(repeated.state, first.state);
  assert.deepEqual(first.state, before);
});

test("attempt_conflict y stale_revision rechazan sin mutación", async (t) => {
  const context = makeContext();
  const initial = core.createInitialState(context);

  await t.test("attemptId reutilizado con otro contenido", () => {
    const first = core.submitProposal(initial, makeProposal(), context);
    const before = structuredClone(first.state);
    const conflict = makeProposal((candidate) => {
      candidate.title = `${candidate.title} corregida`;
    });

    const rejected = core.submitProposal(first.state, conflict, context);

    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, "attempt_conflict");
    assert.equal(rejected.state, first.state);
    assert.deepEqual(first.state, before);
  });

  await t.test("baseRevision obsoleta", () => {
    const first = core.submitProposal(initial, makeProposal(), context);
    const before = structuredClone(first.state);
    const stale = makeProposal((candidate) => {
      candidate.attemptId = "SYN-F5-FRAC-001-A2";
      candidate.baseRevision = "r0";
    });

    const rejected = core.submitProposal(first.state, stale, context);

    assert.equal(rejected.ok, false);
    assert.equal(rejected.code, "stale_revision");
    assert.equal(rejected.state, first.state);
    assert.deepEqual(first.state, before);
  });
});

test("un intento inválido queda INVALID y conserva el último válido", () => {
  const context = makeContext();
  const initial = core.createInitialState(context);

  const invalidFirst = core.submitProposal(
    initial,
    makeProposal((candidate) => {
      candidate.attemptId = "SYN-F5-FRAC-001-B1";
      candidate.title = "   ";
    }),
    context,
  );

  assert.equal(invalidFirst.ok, true);
  assert.equal(invalidFirst.valid, false);
  assert.equal(invalidFirst.state.state, "INVALID");
  assert.equal(invalidFirst.state.revision, "r1");
  assert.equal(invalidFirst.state.lastValidProposal, null);

  const valid = core.submitProposal(
    invalidFirst.state,
    makeProposal((candidate) => {
      candidate.attemptId = "SYN-F5-FRAC-001-B2";
      candidate.baseRevision = "r1";
    }),
    context,
  );

  assert.equal(valid.valid, true);
  assert.equal(valid.state.state, "VALIDATED");
  assert.equal(valid.state.lastValidRevision, "r2");
  const lastValidSnapshot = structuredClone(valid.state.proposal);

  const invalidLater = core.submitProposal(
    valid.state,
    makeProposal((candidate) => {
      candidate.attemptId = "SYN-F5-FRAC-001-B3";
      candidate.baseRevision = "r2";
      candidate.questions[0].correctOption = "E";
    }),
    context,
  );

  assert.equal(invalidLater.valid, false);
  assert.equal(invalidLater.state.state, "INVALID");
  assert.equal(invalidLater.state.revision, "r3");
  assert.equal(invalidLater.state.lastValidRevision, "r2");
  assert.deepEqual(invalidLater.state.proposal, lastValidSnapshot);
  assert.deepEqual(invalidLater.state.lastValidProposal, lastValidSnapshot);
  assert.equal(invalidLater.state.invalidProposal.questions[0].correctOption, "E");
});

test("aprobación y exportación exigen la revisión actual y son idempotentes", () => {
  const context = makeContext();
  const valid = core.submitProposal(
    core.createInitialState(context),
    makeProposal(),
    context,
  );
  const revision = valid.revision;
  const validatedState = valid.state;
  const beforeStaleApproval = structuredClone(validatedState);

  const staleApproval = core.approveProposal(validatedState, "r0");
  assert.equal(staleApproval.ok, false);
  assert.equal(staleApproval.code, "stale_revision");
  assert.equal(staleApproval.state, validatedState);
  assert.deepEqual(validatedState, beforeStaleApproval);

  const approved = core.approveProposal(validatedState, revision);
  assert.equal(approved.ok, true);
  assert.equal(approved.state.state, "APPROVED");
  assert.equal(approved.revision, revision);
  assert.equal(approved.state.approvedRevision, revision);

  const approvedAgain = core.approveProposal(approved.state, revision);
  assert.equal(approvedAgain.ok, true);
  assert.equal(approvedAgain.idempotent, true);
  assert.equal(approvedAgain.state, approved.state);

  const staleExport = core.transitionToExported(approved.state, "r0");
  assert.equal(staleExport.ok, false);
  assert.equal(staleExport.code, "stale_revision");
  assert.equal(staleExport.state, approved.state);

  const exported = core.transitionToExported(approved.state, revision);
  assert.equal(exported.ok, true);
  assert.equal(exported.state.state, "EXPORTED");
  assert.equal(exported.state.exportedRevision, revision);
  assert.equal(exported.revision, revision);

  const exportedAgain = core.transitionToExported(exported.state, revision);
  assert.equal(exportedAgain.ok, true);
  assert.equal(exportedAgain.idempotent, true);
  assert.equal(exportedAgain.state, exported.state);
});

function approvedState() {
  const context = makeContext();
  const valid = core.submitProposal(
    core.createInitialState(context),
    makeProposal(),
    context,
  );
  const approved = core.approveProposal(valid.state, valid.revision);
  assert.equal(approved.ok, true);
  return approved.state;
}

test("los renderizadores rechazan estados no aprobados o de otra revisión", () => {
  const context = makeContext();
  const validated = core.submitProposal(
    core.createInitialState(context),
    makeProposal(),
    context,
  );

  assert.throws(
    () => exporter.renderActivityHtml(validated.state),
    /EXPORT_REQUIRES_APPROVED_PROPOSAL/,
  );

  const approved = approvedState();
  const mismatched = structuredClone(approved);
  mismatched.revision = "r9";

  assert.throws(
    () => exporter.renderPrintableSheet(mismatched),
    /EXPORT_REVISION_MISMATCH/,
  );
});

test("una clase sin actividad exporta planeación y no artefactos de actividad", () => {
  const context = {
    requestId: "plan-request-1",
    contextId: "plan-context-1",
    workflow: "lesson_activity",
    objective: "Explicar fracciones equivalentes con representaciones.",
    includeActivity: false,
    topic: "Fracciones equivalentes",
    phase: 5,
    grade: 5,
    field: "Saberes",
    durationMinutes: 20,
    resources: ["papel"],
    preferences: [],
    reference: null,
    revision: "r0",
  };
  const initial = core.createInitialState(context);
  const submitted = core.submitProposal(initial, {
    requestId: context.requestId,
    attemptId: "plan-attempt-1",
    baseRevision: "r0",
    kind: "lesson_activity",
    title: "Planeación sin actividad",
    objective: context.objective,
    referenceId: null,
    alignmentStatus: "unverified_requires_review",
    includeActivity: false,
    segments: [{
      label: "Explicación y práctica guiada",
      minutes: 20,
      instruction: "Explicar con representaciones y comprobar comprensión.",
      resource: "papel",
    }],
    questions: [],
  }, context);
  assert.equal(submitted.valid, true);
  const approved = core.approveProposal(submitted.state, submitted.revision);
  const html = exporter.renderLessonPlan(approved.state);

  assert.match(html, /Planeación sin actividad/);
  assert.match(html, /no incluye cuestionario/i);
  assert.doesNotMatch(html, /Guardar clave/);
  assert.doesNotMatch(html, /type="radio"/);
});

test("una rúbrica estructurada se valida y exporta como evaluación dedicada", () => {
  const context = {
    requestId: "rubric-request-1",
    contextId: "rubric-context-1",
    workflow: "evaluation",
    objective: "Valorar la explicación del procedimiento.",
    includeActivity: true,
    topic: "Multiplicaciones",
    phase: 5,
    grade: 5,
    field: "Saberes",
    durationMinutes: 20,
    resources: ["papel"],
    preferences: [],
    reference: null,
    revision: "r0",
  };
  const initial = core.createInitialState(context);
  const submitted = core.submitProposal(initial, {
    requestId: context.requestId,
    attemptId: "rubric-attempt-1",
    baseRevision: "r0",
    kind: "evaluation",
    title: "Rúbrica de multiplicaciones",
    objective: context.objective,
    referenceId: null,
    alignmentStatus: "unverified_requires_review",
    includeActivity: true,
    segments: [{
      label: "Revisión",
      minutes: 20,
      instruction: "Revisar el procedimiento y la respuesta.",
      resource: "papel",
    }],
    questions: [],
    evaluationPlan: {
      mode: "rubric",
      criteria: [{
        id: "procedure",
        label: "Procedimiento",
        levels: [
          { label: "Inicial", points: 0, description: "No explica los pasos." },
          { label: "Logrado", points: 2, description: "Explica todos los pasos." },
        ],
      }],
    },
  }, context);
  assert.equal(submitted.valid, true);
  const approved = core.approveProposal(submitted.state, submitted.revision);
  const html = exporter.renderEvaluationPlan(approved.state);

  assert.match(html, /Rúbrica/);
  assert.match(html, /Procedimiento/);
  assert.match(html, /Logrado/);
  assert.match(html, /no son una calificación escolar oficial/i);
});

test("los tres HTML son autocontenidos e incluyen impresión", () => {
  const state = approvedState();
  const activity = exporter.renderActivityHtml(state);
  const printable = exporter.renderPrintableSheet(state);
  const answerKey = exporter.renderAnswerKey(state);

  for (const output of [activity, printable, answerKey]) {
    assert.match(output, /^<!doctype html>/i);
    assert.match(output, /Content-Security-Policy/);
    assert.match(output, /@media print/);
    assert.match(output, /id="aulion-print"/);
    assert.doesNotMatch(output, /<link\b/i);
    assert.doesNotMatch(output, /<script[^>]+\bsrc=/i);
    assert.doesNotMatch(output, /https?:\/\//i);
  }

  assert.match(activity, /Comprobar respuestas/);
  assert.match(activity, /Correcto\./);
  assert.match(activity, /Incorrecto\./);
  assert.match(activity, /Reiniciar/);
  assert.match(printable, /Imprimir ficha/);
  assert.match(answerKey, /Imprimir clave/);
});

test("la ficha separa la clave y la clave coincide con el fixture", () => {
  const state = approvedState();
  const printable = exporter.renderPrintableSheet(state);
  const answerKey = exporter.renderAnswerKey(state);
  const explanation = proposal.questions[0].explanation;

  assert.doesNotMatch(printable, new RegExp(explanation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(printable, /Respuesta correcta:/);
  assert.match(answerKey, /Respuesta correcta:/);
  assert.match(answerKey, /Puntuación total: 4 puntos/);

  for (const question of proposal.questions) {
    assert.match(
      answerKey,
      new RegExp(`Respuesta correcta: ${question.correctOption}\\.`),
    );
  }
});

test("el renderizador escapa texto manipulado y es determinista", () => {
  const state = approvedState();
  state.proposal.title = '<img src="x" onerror="alert(1)"> & "A"';
  state.proposal.objective = "<script>alert(1)</script>";

  const first = exporter.renderActivityHtml(state);
  const second = exporter.renderActivityHtml(state);

  assert.equal(first, second);
  assert.match(first, /&lt;img src=&quot;x&quot; onerror=&quot;alert\(1\)&quot;&gt; &amp; &quot;A&quot;/);
  assert.match(first, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(first, /<img src="x"/);
  assert.doesNotMatch(first, /<script>alert\(1\)<\/script>/);
});
