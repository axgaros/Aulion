import assert from "node:assert/strict";
import test from "node:test";

import {
  aggregateEvaluationResults,
  applyTeacherReview,
  buildReinforcementPlan,
  calculateProvisionalScore,
  createActivityDraftFromResult,
  createDigitizedMaterial,
  createEvaluation,
  createEvaluationResult,
  createEvidence,
  detectAggregateErrorPatterns,
  evaluateObjectiveItem,
  renderEvaluationResultsCsv,
  transitionEvidence,
  validateEvaluationResult,
} from "../../panel/js/evaluation-engine.js";

test("crea evaluaciones sin propuesta previa y conserva criterios y contexto", () => {
  const created = createEvaluation({
    id: "eval-1",
    title: "Práctica de multiplicaciones",
    purpose: "grade_with_key",
    context: { level: "primary", grade: "4", subjectId: "math" },
    criteria: [{ id: "c1", label: "Procedimiento", maxScore: 2 }],
    rubric: [{ id: "l1", label: "Logrado", minScore: 2, maxScore: 2 }],
    answerKey: { q1: "12" },
  });

  assert.equal(created.ok, true);
  assert.equal(created.evaluation.context.grade, "4");
  assert.equal(created.evaluation.criteria[0].maxScore, 2);
  assert.equal(created.evaluation.answerKey.q1, "12");
});

test("las operaciones matemáticas objetivas se calculan localmente", () => {
  const correct = evaluateObjectiveItem(
    { id: "q1", prompt: "3/4 + 1/4", response: "4/4", kind: "objective" },
    "1",
    2,
  );
  const incorrect = evaluateObjectiveItem(
    { id: "q2", prompt: "6 x 7", response: "41", kind: "objective" },
    "42",
    2,
  );

  assert.equal(correct.status, "correct");
  assert.equal(correct.awardedScore, 2);
  assert.equal(incorrect.status, "incorrect");
  assert.equal(incorrect.awardedScore, 0);
});

test("lo ilegible y abierto no se penaliza automáticamente", () => {
  const illegible = evaluateObjectiveItem(
    { id: "q1", response: "?", kind: "objective", illegible: true },
    "8",
    3,
  );
  const open = evaluateObjectiveItem(
    { id: "q2", response: "Explica el procedimiento", kind: "open" },
    "Debe citar el algoritmo",
    4,
  );
  assert.equal(illegible.status, "illegible");
  assert.equal(illegible.awardedScore, null);
  assert.equal(open.status, "needs_review");
  assert.equal(open.awardedScore, null);

  const result = createEvaluationResult({
    evaluationId: "eval-1",
    evidenceIds: ["evidence-1"],
    items: [illegible, open],
  }).result;
  const score = calculateProvisionalScore(result);
  assert.equal(score.provisionalScore, 0);
  assert.equal(score.evaluatedMaximum, 0);
  assert.equal(score.pendingItems, 2);
  assert.equal(score.reviewState, "needs_review");
  assert.equal(score.isOfficialGrade, false);
});

test("la revisión docente corrige sin convertirla en nota oficial", () => {
  const created = createEvaluationResult({
    id: "result-1",
    evaluationId: "eval-1",
    requestId: "request-1",
    evidenceIds: ["evidence-1"],
    items: [
      { id: "q1", status: "incorrect", response: "41", maxScore: 2, awardedScore: 0 },
    ],
  }).result;
  const reviewed = applyTeacherReview(created, [
    { itemId: "q1", awardedScore: 1, feedback: "Procedimiento parcial" },
  ]);

  assert.equal(reviewed.ok, true);
  assert.equal(reviewed.result.reviewState, "reviewed");
  assert.equal(reviewed.result.items[0].status, "partial");
  assert.equal(reviewed.result.provisionalScore, 1);
  assert.equal(reviewed.result.isOfficialGrade, false);
  assert.equal(reviewed.result.teacherCorrections.length, 1);
});

test("R8 distinguish omitted, pending and explicit zero scores", () => {
  const created = createEvaluationResult({
    evaluationId: "eval-score",
    items: [{
      id: "q1",
      status: "partial",
      maxScore: 5,
      awardedScore: 3,
    }],
  }).result;
  const feedbackOnly = applyTeacherReview(created, [{
    itemId: "q1",
    feedback: "Sólo cambia la retroalimentación.",
  }]);
  assert.equal(feedbackOnly.ok, true);
  assert.equal(feedbackOnly.result.items[0].awardedScore, 3);
  assert.equal(feedbackOnly.result.provisionalScore, 3);

  const pending = applyTeacherReview(created, [{
    itemId: "q1",
    awardedScore: null,
    status: "needs_review",
  }]);
  assert.equal(pending.ok, true);
  assert.equal(pending.result.items[0].awardedScore, null);
  assert.equal(pending.result.items[0].status, "needs_review");
  assert.equal(pending.result.pendingItems, 1);

  const explicitZero = applyTeacherReview(created, [{
    itemId: "q1",
    awardedScore: 0,
  }]);
  assert.equal(explicitZero.ok, true);
  assert.equal(explicitZero.result.items[0].awardedScore, 0);
  assert.equal(explicitZero.result.items[0].status, "incorrect");

  const invalid = applyTeacherReview(created, [{
    itemId: "q1",
    awardedScore: 6,
  }]);
  assert.equal(invalid.ok, false);
  assert.equal(invalid.code, "invalid_score");
});

test("R8 rejects invalid initial scores and unknown agent review states", () => {
  const invalidScore = createEvaluationResult({
    evaluationId: "eval-invalid-score",
    items: [{
      id: "q1",
      status: "correct",
      maxScore: 5,
      awardedScore: 6,
    }],
  });
  assert.equal(invalidScore.ok, false);
  assert.equal(invalidScore.code, "invalid_score");
  for (const awardedScore of [-1, Infinity, NaN, "4"]) {
    const invalidPresentScore = createEvaluationResult({
      evaluationId: "eval-invalid-present-score",
      items: [{
        id: "q1",
        status: "correct",
        maxScore: 5,
        awardedScore,
      }],
    });
    assert.equal(invalidPresentScore.ok, false);
    assert.equal(invalidPresentScore.code, "invalid_score");
  }
  const deliberatePending = createEvaluationResult({
    evaluationId: "eval-pending-score",
    items: [{
      id: "q1",
      status: "needs_review",
      maxScore: 5,
      awardedScore: null,
    }],
  });
  assert.equal(deliberatePending.ok, true);
  assert.equal(deliberatePending.result.items[0].awardedScore, null);

  const invalidState = createEvaluationResult({
    evaluationId: "eval-invalid-state",
    reviewState: "NOT_A_STATE",
    items: [],
  });
  assert.equal(invalidState.ok, false);
  assert.equal(invalidState.code, "invalid_state");
});

test("R8 aggregates canonical lowercase and legacy uppercase review states", () => {
  const canonical = ["provisional", "needs_review", "reviewed", "approved"]
    .map((reviewState, index) => ({
      id: `canonical-${index}`,
      evaluationId: "eval-states",
      reviewState,
      items: [],
    }));
  const aggregate = aggregateEvaluationResults("eval-states", canonical).aggregate;
  assert.equal(aggregate.provisionalCount, 1);
  assert.equal(aggregate.needsReviewCount, 1);
  assert.equal(aggregate.reviewedCount, 2);
  assert.equal(aggregate.approvedCount, 1);
  assert.equal(aggregate.pendingCount, 2);

  const legacy = ["PROVISIONAL", "NEEDS_REVIEW", "REVIEWED", "APPROVED"]
    .map((reviewState, index) => ({
      id: `legacy-${index}`,
      evaluationId: "eval-legacy",
      reviewState,
      items: [],
    }));
  const legacyAggregate = aggregateEvaluationResults(
    "eval-legacy",
    legacy,
  ).aggregate;
  assert.equal(legacyAggregate.pendingCount, 2);
  assert.equal(legacyAggregate.reviewedCount, 2);
  assert.equal(legacyAggregate.approvedCount, 1);
});

test("resultados de distintas evaluaciones nunca se agregan entre sí", () => {
  const resultA = createEvaluationResult({
    evaluationId: "eval-a",
    items: [{ id: "q1", status: "correct", maxScore: 1, awardedScore: 1 }],
  }).result;
  const resultB = createEvaluationResult({
    evaluationId: "eval-b",
    items: [{ id: "q1", status: "incorrect", maxScore: 1, awardedScore: 0 }],
  }).result;
  const aggregate = aggregateEvaluationResults("eval-a", [resultA, resultB]).aggregate;

  assert.equal(aggregate.evaluationId, "eval-a");
  assert.equal(aggregate.resultCount, 1);
  assert.equal(aggregate.isOfficialGrade, false);
});

test("el ciclo de archivos exige consentimiento y confirmación real de eliminación", () => {
  const evidence = createEvidence({
    id: "evidence-1",
    evaluationId: "eval-1",
    fileId: "file-1",
    mimeType: "image/png",
    sizeBytes: 1200,
    state: "validated",
  }).evidence;

  const consentMissing = transitionEvidence(evidence, "consented");
  assert.equal(consentMissing.ok, false);
  assert.equal(consentMissing.code, "consent_required");

  const consented = transitionEvidence(evidence, "consented", {
    consentGranted: true,
    scope: "evaluación sintética",
  });
  assert.equal(consented.ok, true);
  assert.equal(consented.evidence.consent.granted, true);

  const localOnlyRemove = transitionEvidence(consented.evidence, "removed");
  assert.equal(localOnlyRemove.ok, false);
  assert.equal(localOnlyRemove.code, "host_confirmation_required");

  const removed = transitionEvidence(consented.evidence, "removed", {
    hostRemoveConfirmed: true,
  });
  assert.equal(removed.ok, true);
  assert.equal(removed.evidence.state, "removed");
  assert.ok(removed.evidence.removedAt);
});

test("el contrato estructurado rechaza blobs implícitos y resultados incompletos", () => {
  const valid = createEvaluationResult({
    id: "result-1",
    evaluationId: "eval-1",
    evidenceIds: ["evidence-1"],
    transcript: "3 x 4 = 12",
    items: [],
  }).result;
  assert.deepEqual(validateEvaluationResult(valid), { valid: true, errors: [] });
  assert.equal(valid.isOfficialGrade, false);

  const invalid = validateEvaluationResult({ evaluationId: "eval-1" });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.includes("items"));
  assert.ok(invalid.errors.includes("evidenceIds"));
  assert.ok(invalid.errors.includes("isOfficialGrade"));
});

test("detecta patrones agregados y prepara refuerzo sin diagnosticar estudiantes", () => {
  const resultA = createEvaluationResult({
    evaluationId: "eval-1",
    items: [
      { id: "q1", prompt: "3 x 12", status: "incorrect", errorCode: "tabla_3" },
      { id: "q2", prompt: "3 x 7", status: "incorrect", errorCode: "tabla_3" },
    ],
  }).result;
  const resultB = createEvaluationResult({
    evaluationId: "eval-2",
    items: [
      { id: "q1", prompt: "3 x 9", status: "partial", errorCode: "tabla_3" },
    ],
  }).result;
  const detected = detectAggregateErrorPatterns([resultA, resultB], {
    minimumEvidence: 2,
  });

  assert.equal(detected.ok, true);
  assert.equal(detected.isStudentDiagnosis, false);
  assert.equal(detected.patterns[0].code, "tabla_3");
  assert.equal(detected.patterns[0].occurrences, 3);
  assert.equal(detected.patterns[0].evaluationCount, 2);

  const reinforcement = buildReinforcementPlan({
    evaluationId: "eval-1",
    patterns: detected.patterns,
  });
  assert.equal(reinforcement.ok, true);
  assert.equal(reinforcement.plan.steps[0].targetError, "tabla_3");
  assert.equal(reinforcement.plan.isStudentDiagnosis, false);
});

test("exporta concentrado CSV determinista, escapado y sin nota oficial", () => {
  const result = createEvaluationResult({
    id: "result-1",
    evaluationId: "eval-1",
    evidenceIds: ["evidence-1"],
    items: [{ id: "q1", status: "correct", maxScore: 2, awardedScore: 2 }],
  }).result;
  const exported = renderEvaluationResultsCsv("eval-1", [result]);

  assert.equal(exported.ok, true);
  assert.match(exported.csv, /^"evaluacion","resultado"/);
  assert.match(exported.csv, /"result-1"/);
  assert.match(exported.csv, /"no"\r?$/);
  assert.equal(exported.aggregate.resultCount, 1);
});

test("digitalización y conversión conservan procedencia y revisión docente", () => {
  const result = createEvaluationResult({
    id: "result-1",
    evaluationId: "eval-1",
    evidenceIds: ["evidence-1"],
    transcript: "1. 3 x 4 = 12\n2. 5 + 2 = 7",
    ambiguousSegments: ["El signo del ejemplo 3 es incierto."],
    items: [
      { id: "q1", prompt: "3 x 4" },
      { id: "q2", prompt: "5 + 2" },
    ],
  }).result;

  const material = createDigitizedMaterial(result, { title: "Hoja sintética" });
  const activity = createActivityDraftFromResult(result);

  assert.equal(material.ok, true);
  assert.equal(material.material.sourceEvidenceIds[0], "evidence-1");
  assert.equal(material.material.state, "PROVISIONAL");
  assert.equal(material.material.requiresTeacherReview, true);
  assert.equal(activity.ok, true);
  assert.deepEqual(activity.draft.prompt, ["3 x 4", "5 + 2"]);
  assert.equal(activity.draft.requiresPedagogicalGeneration, true);
  assert.equal(activity.draft.answers, null);
});
