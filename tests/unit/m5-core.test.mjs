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
const original = await readJson(
  "../../examples/proposal-syn-f5-frac-001.json",
);

const options = {
  attemptId: "SYN-F5-FRAC-001-A2",
  baseRevision: "r0",
  durationMinutes: 20,
};

function makeContext(overrides = {}) {
  return {
    requestId: original.requestId,
    contextId: "D0-SYN-CONTEXT-M5",
    workflow: "lesson_activity",
    durationMinutes: 20,
    reference: { id: original.referenceId },
    revision: "r0",
    ...overrides,
  };
}

test("crea una lesson_activity adaptada con identidad nueva", () => {
  const before = structuredClone(original);

  const result = core.createAdaptedProposal(original, options);

  assert.equal(result.ok, true);
  assert.equal(result.proposal.kind, "lesson_activity");
  assert.equal(result.proposal.requestId, original.requestId);
  assert.equal(result.proposal.attemptId, options.attemptId);
  assert.notEqual(result.proposal.attemptId, original.attemptId);
  assert.equal(result.proposal.baseRevision, options.baseRevision);
  assert.match(result.proposal.title, /adaptada a 20 min/);
  assert.equal(result.proposal.title.length <= 120, true);
  assert.deepEqual(original, before);
});

test("reparte minutos enteros positivos que suman exactamente 20", () => {
  const result = core.createAdaptedProposal(original, options);
  assert.equal(result.ok, true);

  const minutes = result.proposal.segments.map(
    (segment) => segment.minutes,
  );

  assert.equal(
    minutes.every(
      (value) => Number.isInteger(value) && value > 0 && value <= 60,
    ),
    true,
  );
  assert.equal(
    minutes.reduce((total, value) => total + value, 0),
    20,
  );
});

test("conserva objetivo, referencia, preguntas y puntuación", () => {
  const result = core.createAdaptedProposal(original, options);
  assert.equal(result.ok, true);

  assert.equal(result.proposal.objective, original.objective);
  assert.equal(result.proposal.referenceId, original.referenceId);
  assert.deepEqual(result.proposal.questions, original.questions);
  assert.deepEqual(
    result.proposal.questions.map((question) => question.points),
    original.questions.map((question) => question.points),
  );
  assert.notEqual(result.proposal.questions, original.questions);
  assert.notEqual(
    result.proposal.questions[0],
    original.questions[0],
  );
});

test("rechaza entradas inválidas y duraciones fuera de rango sin crear intento", () => {
  const before = structuredClone(original);
  const rejected = [
    [null, options, "invalid_input"],
    [original, null, "invalid_input"],
    [original, { ...options, attemptId: " " }, "invalid_input"],
    [original, { ...options, baseRevision: "" }, "invalid_input"],
    [
      original,
      { ...options, attemptId: original.attemptId },
      "attempt_not_new",
    ],
    [original, { ...options, durationMinutes: 0 }, "duration_out_of_range"],
    [original, { ...options, durationMinutes: 61 }, "duration_out_of_range"],
    [
      original,
      { ...options, durationMinutes: 20.5 },
      "duration_out_of_range",
    ],
    [
      original,
      { ...options, durationMinutes: 3 },
      "duration_not_viable",
    ],
  ];

  for (const [proposal, candidateOptions, code] of rejected) {
    const result = core.createAdaptedProposal(proposal, candidateOptions);
    assert.equal(result.ok, false);
    assert.equal(result.code, code);
    assert.equal(typeof result.message, "string");
    assert.notEqual(result.message.length, 0);
    assert.equal(Object.hasOwn(result, "state"), false);
    assert.equal(Object.hasOwn(result, "proposal"), false);
  }

  assert.deepEqual(original, before);
});

test("rechaza una propuesta original que no puede producir datos válidos", () => {
  const invalidKinds = {
    ...original,
    kind: "assessment",
  };
  const invalidQuestions = {
    ...structuredClone(original),
    questions: original.questions.slice(0, 2),
  };
  const invalidSegments = {
    ...structuredClone(original),
    segments: original.segments.slice(0, 1),
  };

  for (const proposal of [
    invalidKinds,
    invalidQuestions,
    invalidSegments,
  ]) {
    const result = core.createAdaptedProposal(proposal, options);
    assert.equal(result.ok, false);
    assert.equal(result.code, "invalid_original");
    assert.equal(typeof result.message, "string");
  }
});

test("la adaptación valida y se puede enviar con submitProposal", () => {
  const context = makeContext();
  const result = core.createAdaptedProposal(original, options);
  assert.equal(result.ok, true);

  const validation = core.validateProposal(result.proposal, context);
  assert.equal(validation.valid, true);
  assert.deepEqual(validation.errors, []);

  const initial = core.createInitialState(context);
  const submitted = core.submitProposal(
    initial,
    result.proposal,
    context,
  );

  assert.equal(submitted.ok, true);
  assert.equal(submitted.valid, true);
  assert.equal(submitted.state.state, "VALIDATED");
  assert.equal(submitted.state.attempts.length, 1);
  assert.equal(submitted.state.currentAttemptId, options.attemptId);
});
