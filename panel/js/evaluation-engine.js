const MAX_ITEMS = 200;
const MAX_CRITERIA = 30;
const MAX_EVIDENCE = 20;
const MAX_TEXT = 2000;

export const EVALUATION_PURPOSES = Object.freeze([
  "transcribe",
  "review_procedure",
  "grade_with_key",
  "digitize",
  "convert_to_activity",
  "reinforce",
]);

export const EVALUATION_STATES = Object.freeze([
  "DRAFT",
  "PROCESSING",
  "PROVISIONAL",
  "NEEDS_REVIEW",
  "REVIEWED",
  "APPROVED",
  "ERROR",
]);

export const FILE_STATES = Object.freeze([
  "selected",
  "validated",
  "consented",
  "stored",
  "offered",
  "reviewed",
  "removed",
]);

const FILE_TRANSITIONS = Object.freeze({
  selected: new Set(["validated", "removed"]),
  validated: new Set(["consented", "removed"]),
  consented: new Set(["stored", "removed"]),
  stored: new Set(["offered", "reviewed", "removed"]),
  offered: new Set(["stored", "reviewed", "removed"]),
  reviewed: new Set(["removed"]),
  removed: new Set([]),
});

const ITEM_STATUSES = new Set([
  "correct",
  "incorrect",
  "partial",
  "needs_review",
  "illegible",
  "not_evaluated",
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value, maxLength = MAX_TEXT) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function id(value, prefix, sequence) {
  const normalized = text(value, 80);
  if (normalized) return normalized;
  sequence.count += 1;
  return `${prefix}-${Date.now().toString(36)}-${sequence.count.toString(36)}`;
}

function number(value, fallback = 0) {
  return Number.isFinite(value) ? Number(value) : fallback;
}

function normalizedAnswer(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  const raw = text(value, 200).toLocaleLowerCase("es-MX");
  if (!raw) return "";
  const fraction = /^([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)$/.exec(raw);
  if (fraction && Number(fraction[2]) !== 0) {
    const quotient = Number(fraction[1]) / Number(fraction[2]);
    return Number.isFinite(quotient) ? String(quotient) : raw;
  }
  const decimalComma = /^[+-]?\d+,\d+$/.test(raw)
    ? raw.replace(",", ".")
    : raw;
  if (/^[+-]?\d+(?:\.\d+)?$/.test(decimalComma)) {
    return String(Number(decimalComma));
  }
  return decimalComma.replace(/\s+/g, " ").replace(/[.;]+$/u, "");
}

function normalizeCriteria(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_CRITERIA).map((criterion, index) => {
    const item = isRecord(criterion) ? criterion : {};
    const maxScore = Math.max(0, number(item.maxScore ?? item.points, 1));
    return {
      id: text(item.id, 80) || `criterion-${index + 1}`,
      label: text(item.label ?? item.description, 300),
      maxScore,
      evidenceRequired: item.evidenceRequired !== false,
    };
  });
}

function normalizeRubric(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_CRITERIA).map((level, index) => {
    const item = isRecord(level) ? level : {};
    return {
      id: text(item.id, 80) || `level-${index + 1}`,
      label: text(item.label, 160),
      minScore: Math.max(0, number(item.minScore, 0)),
      maxScore: Math.max(0, number(item.maxScore, 0)),
      description: text(item.description, 500),
    };
  });
}

export function createEvaluation(input = {}, options = {}) {
  const sequence = options.sequence ?? { count: 0 };
  const purpose = EVALUATION_PURPOSES.includes(input.purpose)
    ? input.purpose
    : "grade_with_key";
  const context = isRecord(input.context) ? clone(input.context) : {};
  const evaluation = {
    id: id(input.id, "evaluation", sequence),
    title: text(input.title, 160) || "Evaluación sin título",
    purpose,
    state: EVALUATION_STATES.includes(input.state) ? input.state : "DRAFT",
    context,
    criteria: normalizeCriteria(input.criteria),
    rubric: normalizeRubric(input.rubric),
    checklist: Array.isArray(input.checklist)
      ? input.checklist.slice(0, MAX_CRITERIA).map((item) => text(item, 300)).filter(Boolean)
      : [],
    answerKey: isRecord(input.answerKey) ? clone(input.answerKey) : null,
    evidenceIds: Array.isArray(input.evidenceIds)
      ? input.evidenceIds.map((item) => text(item, 80)).filter(Boolean).slice(0, MAX_EVIDENCE)
      : [],
    requestId: text(input.requestId, 80) || null,
    classId: text(input.classId, 80) || null,
    activityId: text(input.activityId, 80) || null,
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { ok: true, evaluation };
}

export function createEvidence(input = {}, options = {}) {
  const sequence = options.sequence ?? { count: 0 };
  const fileId = text(input.fileId, 120);
  if (!fileId) {
    return { ok: false, code: "invalid_input", message: "La evidencia necesita fileId." };
  }
  const evidence = {
    id: id(input.id, "evidence", sequence),
    evaluationId: text(input.evaluationId, 80) || null,
    requestId: text(input.requestId, 80) || null,
    fileId,
    name: text(input.name, 180) || "evidencia",
    mimeType: text(input.mimeType, 100),
    sizeBytes: Math.max(0, number(input.sizeBytes, 0)),
    state: FILE_STATES.includes(input.state) ? input.state : "stored",
    consent: isRecord(input.consent)
      ? {
          granted: input.consent.granted === true,
          scope: text(input.consent.scope, 120) || "evaluacion_local",
          grantedAt: text(input.consent.grantedAt, 40) || null,
        }
      : { granted: false, scope: "", grantedAt: null },
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
    removedAt: null,
  };
  return { ok: true, evidence };
}

export function transitionEvidence(evidence, nextState, details = {}) {
  if (!isRecord(evidence) || !FILE_STATES.includes(evidence.state)) {
    return { ok: false, code: "invalid_evidence", message: "La evidencia no tiene un estado válido." };
  }
  if (!FILE_STATES.includes(nextState)) {
    return { ok: false, code: "invalid_state", message: "El estado de archivo no existe." };
  }
  if (!FILE_TRANSITIONS[evidence.state].has(nextState)) {
    return {
      ok: false,
      code: "invalid_transition",
      message: `No se puede pasar de ${evidence.state} a ${nextState}.`,
    };
  }
  if (nextState === "consented" && details.consentGranted !== true) {
    return {
      ok: false,
      code: "consent_required",
      message: "No puede almacenarse ni ofrecerse la evidencia sin consentimiento.",
    };
  }
  if (nextState === "removed" && details.hostRemoveConfirmed !== true) {
    return {
      ok: false,
      code: "host_confirmation_required",
      message: "Retirar la evidencia de la interfaz no acredita su eliminación en el host.",
    };
  }

  const now = text(details.now, 40) || new Date().toISOString();
  return {
    ok: true,
    evidence: {
      ...clone(evidence),
      state: nextState,
      consent:
        nextState === "consented"
          ? {
              granted: true,
              scope: text(details.scope, 120) || "evaluacion_local",
              grantedAt: now,
            }
          : clone(evidence.consent),
      removedAt: nextState === "removed" ? now : evidence.removedAt ?? null,
    },
  };
}

function normalizeItem(item, index) {
  const source = isRecord(item) ? item : {};
  const status = ITEM_STATUSES.has(source.status)
    ? source.status
    : source.illegible === true
      ? "illegible"
      : source.kind === "open"
        ? "needs_review"
        : "not_evaluated";
  return {
    id: text(source.id, 80) || `item-${index + 1}`,
    prompt: text(source.prompt, 500),
    response: text(source.response ?? source.answer, 1000),
    expected: text(source.expected ?? source.correctAnswer, 1000),
    kind: source.kind === "open" || source.kind === "procedure" ? source.kind : "objective",
    status,
    maxScore: Math.max(0, number(source.maxScore ?? source.points, 0)),
    awardedScore:
      Number.isFinite(source.awardedScore) && source.awardedScore >= 0
        ? Number(source.awardedScore)
        : null,
    procedure: Array.isArray(source.procedure)
      ? source.procedure.map((line) => text(line, 500)).filter(Boolean).slice(0, 50)
      : [],
    ambiguousReason: text(source.ambiguousReason, 500),
    errorCode: text(source.errorCode, 100),
    feedback: text(source.feedback, 1000),
  };
}

export function createEvaluationResult(input = {}, options = {}) {
  const sequence = options.sequence ?? { count: 0 };
  const evaluationId = text(input.evaluationId, 80);
  if (!evaluationId) {
    return { ok: false, code: "invalid_input", message: "El resultado necesita evaluationId." };
  }
  const evidenceIds = Array.isArray(input.evidenceIds)
    ? input.evidenceIds.map((item) => text(item, 80)).filter(Boolean).slice(0, MAX_EVIDENCE)
    : [];
  const items = Array.isArray(input.items)
    ? input.items.slice(0, MAX_ITEMS).map(normalizeItem)
    : [];

  return {
    ok: true,
    result: {
      id: id(input.id, "evaluation-result", sequence),
      evaluationId,
      requestId: text(input.requestId, 80) || null,
      evidenceIds,
      purpose: EVALUATION_PURPOSES.includes(input.purpose)
        ? input.purpose
        : "grade_with_key",
      transcript: text(input.transcript, 12000),
      items,
      procedures: Array.isArray(input.procedures)
        ? input.procedures.map((item) => clone(item)).slice(0, MAX_ITEMS)
        : [],
      ambiguousSegments: Array.isArray(input.ambiguousSegments)
        ? input.ambiguousSegments.map((item) => text(
            isRecord(item) ? item.text ?? item.reason : item,
            500,
          )).filter(Boolean).slice(0, MAX_ITEMS)
        : [],
      criteriaScores: Array.isArray(input.criteriaScores)
        ? input.criteriaScores.map((item) => ({
            criterionId: text(item?.criterionId, 80),
            score: Math.max(0, number(item?.score, 0)),
            evidence: text(item?.evidence, 500),
          })).filter((item) => item.criterionId).slice(0, MAX_CRITERIA)
        : [],
      provisionalScore: null,
      maxScore: null,
      errors: Array.isArray(input.errors)
        ? input.errors.map((item) => text(isRecord(item) ? item.message : item, 500)).filter(Boolean)
        : [],
      feedback: text(input.feedback, 3000),
      reviewState: EVALUATION_STATES.includes(input.reviewState)
        ? input.reviewState
        : "PROVISIONAL",
      teacherCorrections: Array.isArray(input.teacherCorrections)
        ? clone(input.teacherCorrections).slice(0, MAX_ITEMS)
        : [],
      aggregated: false,
      isOfficialGrade: false,
      createdAt: text(input.createdAt, 40) || new Date().toISOString(),
      reviewedAt: null,
    },
  };
}

export function calculateProvisionalScore(result) {
  if (!isRecord(result) || !Array.isArray(result.items)) {
    return { ok: false, code: "invalid_result", message: "El resultado no contiene elementos." };
  }
  let awarded = 0;
  let evaluatedMaximum = 0;
  let pending = 0;
  for (const item of result.items) {
    const maximum = Math.max(0, number(item.maxScore, 0));
    if (["needs_review", "illegible", "not_evaluated"].includes(item.status)) {
      pending += 1;
      continue;
    }
    evaluatedMaximum += maximum;
    if (Number.isFinite(item.awardedScore)) {
      awarded += Math.min(maximum, Math.max(0, Number(item.awardedScore)));
    }
  }
  return {
    ok: true,
    provisionalScore: Number(awarded.toFixed(2)),
    evaluatedMaximum: Number(evaluatedMaximum.toFixed(2)),
    pendingItems: pending,
    reviewState: pending > 0 ? "NEEDS_REVIEW" : "PROVISIONAL",
    isOfficialGrade: false,
  };
}

export function evaluateObjectiveItem(item, expected, maxScore = 1) {
  if (!isRecord(item)) {
    return { ...normalizeItem({}, 0), status: "needs_review", awardedScore: null };
  }
  const normalized = normalizeItem(item, 0);
  const maximum = Math.max(0, number(maxScore, normalized.maxScore || 1));
  if (normalized.status === "illegible" || normalized.ambiguousReason) {
    return { ...normalized, maxScore: maximum, status: "illegible", awardedScore: null };
  }
  if (normalized.kind !== "objective") {
    return { ...normalized, maxScore: maximum, status: "needs_review", awardedScore: null };
  }
  if (!normalized.response || expected === undefined || expected === null) {
    return { ...normalized, maxScore: maximum, status: "not_evaluated", awardedScore: null };
  }
  const correct = normalizedAnswer(normalized.response) === normalizedAnswer(expected);
  return {
    ...normalized,
    maxScore: maximum,
    status: correct ? "correct" : "incorrect",
    awardedScore: correct ? maximum : 0,
    feedback: normalized.feedback || (
      correct
        ? "Respuesta correcta."
        : "Respuesta distinta de la clave; requiere revisión docente."
    ),
  };
}

export function applyTeacherReview(result, corrections = [], options = {}) {
  if (!isRecord(result) || !Array.isArray(result.items)) {
    return { ok: false, code: "invalid_result", message: "El resultado no se puede revisar." };
  }
  if (!Array.isArray(corrections)) {
    return { ok: false, code: "invalid_input", message: "Las correcciones deben ser una lista." };
  }
  const byId = new Map();
  for (const correction of corrections) {
    if (isRecord(correction) && text(correction.itemId, 80)) {
      byId.set(text(correction.itemId, 80), correction);
    }
  }
  const items = result.items.map((item) => {
    const correction = byId.get(item.id);
    if (!correction) return clone(item);
    const maximum = Math.max(0, number(item.maxScore, 0));
    const awarded = Math.min(maximum, Math.max(0, number(correction.awardedScore, 0)));
    return {
      ...clone(item),
      status: awarded >= maximum ? "correct" : awarded > 0 ? "partial" : "incorrect",
      awardedScore: awarded,
      feedback: text(correction.feedback, 1000) || item.feedback,
    };
  });
  const reviewed = {
    ...clone(result),
    items,
    teacherCorrections: [...result.teacherCorrections, ...clone(corrections)].slice(0, MAX_ITEMS),
    reviewState: EVALUATION_STATES.includes(options.reviewState)
      ? options.reviewState
      : "REVIEWED",
    reviewedAt: text(options.now, 40) || new Date().toISOString(),
  };
  const score = calculateProvisionalScore(reviewed);
  return {
    ok: true,
    result: {
      ...reviewed,
      provisionalScore: score.provisionalScore,
      maxScore: score.evaluatedMaximum,
      pendingItems: score.pendingItems,
      isOfficialGrade: false,
    },
  };
}

export function aggregateEvaluationResults(evaluationId, results) {
  const normalizedEvaluationId = text(evaluationId, 80);
  if (!normalizedEvaluationId || !Array.isArray(results)) {
    return { ok: false, code: "invalid_input", message: "Se necesita evaluación y resultados." };
  }
  const eligible = results.filter(
    (result) => isRecord(result) && result.evaluationId === normalizedEvaluationId,
  );
  const pending = eligible.filter((result) => result.reviewState === "NEEDS_REVIEW").length;
  const reviewed = eligible.filter(
    (result) => ["REVIEWED", "APPROVED"].includes(result.reviewState),
  ).length;
  return {
    ok: true,
    aggregate: {
      evaluationId: normalizedEvaluationId,
      resultCount: eligible.length,
      pendingCount: pending,
      reviewedCount: reviewed,
      isOfficialGrade: false,
    },
  };
}

export function validateEvaluationResult(result) {
  const errors = [];
  if (!isRecord(result)) {
    return { valid: false, errors: ["result"] };
  }
  for (const field of ["id", "evaluationId", "purpose", "reviewState", "createdAt"]) {
    if (!text(result[field], 200)) errors.push(field);
  }
  if (!Array.isArray(result.items)) errors.push("items");
  if (!Array.isArray(result.evidenceIds)) errors.push("evidenceIds");
  if (result.isOfficialGrade !== false) errors.push("isOfficialGrade");
  if (typeof result.transcript !== "string") errors.push("transcript");
  return { valid: errors.length === 0, errors };
}
