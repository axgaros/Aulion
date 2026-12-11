const LIMITS = Object.freeze({
  title: 120,
  objective: 500,
  referenceId: 120,
  segmentCount: 6,
  segmentMinutes: 60,
  segmentLabel: 80,
  segmentText: 500,
  resourceText: 120,
  questionCount: 5,
  questionText: 300,
  optionText: 160,
  explanation: 500,
  points: 10,
  validationMessages: 20,
  identifier: 80,
  kind: 40,
  revision: 20,
});

const MIN_SEGMENTS = 2;
const MIN_QUESTIONS = 3;
const OPTION_KEYS = ["optionA", "optionB", "optionC", "optionD"];
const VALID_OPTION_KEYS = new Set(["A", "B", "C", "D"]);

const UNSAFE_PATTERNS = [
  /<\s*\/?\s*[a-z][^>]*>/i,
  /<!--|<!doctype|<!\[cdata\[|\?>/i,
  /\b(?:https?|ftp|data|file|javascript|vbscript|mailto):/i,
  /(?:^|[\s"'(])(?:www\.|\/\/)[^\s]+/i,
  /(?:^|[\s"'(])(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?(?=$|[\s)"'.,;:!?])/i,
  /\bon[a-z]+\s*=/i,
  /\b(?:eval|fetch|xmlhttprequest|expression)\s*\(/i,
  /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);/i,
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonemptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function stableStringify(value) {
  const seen = new WeakSet();

  function encode(current) {
    if (
      current === null ||
      typeof current === "string" ||
      typeof current === "boolean"
    ) {
      return JSON.stringify(current);
    }

    if (typeof current === "number") {
      return Number.isFinite(current) ? JSON.stringify(current) : "null";
    }

    if (typeof current === "undefined") {
      return undefined;
    }

    if (typeof current !== "object") {
      throw new TypeError("Unsupported proposal value");
    }

    if (seen.has(current)) {
      throw new TypeError("Cyclic proposal value");
    }

    seen.add(current);
    let encoded;

    if (Array.isArray(current)) {
      encoded = `[${current
        .map((item) => encode(item) ?? "null")
        .join(",")}]`;
    } else {
      const entries = Object.keys(current)
        .sort()
        .flatMap((key) => {
          const item = encode(current[key]);
          return item === undefined
            ? []
            : [`${JSON.stringify(key)}:${item}`];
        });
      encoded = `{${entries.join(",")}}`;
    }

    seen.delete(current);
    return encoded;
  }

  return encode(value);
}

function fingerprintProposal(proposal) {
  try {
    return stableStringify(proposal);
  } catch {
    return null;
  }
}

function nextRevision(currentRevision) {
  const match = /^r(\d+)$/.exec(currentRevision);
  return match ? `r${Number(match[1]) + 1}` : "r1";
}

function diagnostic(field, code, message) {
  return {
    field,
    code,
    message: String(message).slice(0, 300),
  };
}

function rejection(state, code, message, extra = {}) {
  return {
    ok: false,
    code,
    message,
    state,
    revision:
      isRecord(state) && typeof state.revision === "string"
        ? state.revision
        : null,
    ...extra,
  };
}

function attemptById(state, attemptId) {
  if (!Array.isArray(state.attempts)) return null;
  return (
    state.attempts.find(
      (attempt) =>
        isRecord(attempt) &&
        attempt.attemptId === attemptId,
    ) ?? null
  );
}

function containsUnsafeContent(value) {
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(value));
}

function validateProposal(proposal, context) {
  const errors = [];
  const warnings = [];

  function add(field, code, message) {
    if (errors.length < LIMITS.validationMessages) {
      errors.push(diagnostic(field, code, message));
    }
  }

  function exhausted() {
    return errors.length >= LIMITS.validationMessages;
  }

  function textField(value, field, maxLength) {
    if (!isNonemptyString(value)) {
      add(
        field,
        "required_nonempty",
        "El campo es obligatorio y no puede estar vacío.",
      );
      return false;
    }

    const normalized = value.trim();
    const limit = maxLength;

    if (normalized.length > limit) {
      add(
        field,
        "limit_exceeded",
        `El campo excede el límite de ${limit} caracteres.`,
      );
    } else if (containsUnsafeContent(value)) {
      add(
        field,
        "unsafe_content",
        "El campo contiene HTML, una URL o código no permitido.",
      );
    }

    return true;
  }

  if (!isRecord(proposal)) {
    add("proposal", "invalid_input", "La propuesta debe ser un objeto.");
    return { valid: false, errors, warnings };
  }

  if (!isRecord(context)) {
    add("context", "invalid_input", "El contexto debe ser un objeto.");
    return { valid: false, errors, warnings };
  }

  const requestValid = textField(
    proposal.requestId,
    "requestId",
    LIMITS.identifier,
  );
  textField(proposal.attemptId, "attemptId", LIMITS.identifier);
  textField(proposal.baseRevision, "baseRevision", LIMITS.revision);
  textField(proposal.kind, "kind", LIMITS.kind);
  textField(proposal.title, "title", LIMITS.title);
  textField(proposal.objective, "objective", LIMITS.objective);
  textField(proposal.referenceId, "referenceId", LIMITS.referenceId);

  if (
    requestValid &&
    isNonemptyString(context.requestId) &&
    proposal.requestId.trim() !== context.requestId.trim()
  ) {
    add(
      "requestId",
      "invalid_input",
      "La propuesta no corresponde a la solicitud del contexto.",
    );
  }

  if (
    isNonemptyString(proposal.kind) &&
    isNonemptyString(context.workflow) &&
    proposal.kind.trim() !== context.workflow.trim()
  ) {
    add(
      "kind",
      "invalid_input",
      "El tipo de propuesta no corresponde al workflow del contexto.",
    );
  }

  const contextReferenceId =
    isRecord(context.reference) && isNonemptyString(context.reference.id)
      ? context.reference.id.trim()
      : null;

  if (!contextReferenceId) {
    add(
      "referenceId",
      "reference_unknown",
      "El contexto no contiene una referencia curricular verificada.",
    );
  } else if (
    isNonemptyString(proposal.referenceId) &&
    proposal.referenceId.trim() !== contextReferenceId
  ) {
    add(
      "referenceId",
      "reference_unknown",
      "La referencia no coincide con la referencia verificada del contexto.",
    );
  }

  const durationMinutes =
    Number.isInteger(context.durationMinutes) && context.durationMinutes > 0
      ? context.durationMinutes
      : null;

  if (durationMinutes === null) {
    add(
      "context.durationMinutes",
      "invalid_input",
      "La duración del contexto debe ser un entero positivo.",
    );
  }

  if (!Array.isArray(proposal.segments)) {
    add("segments", "invalid_input", "Los segmentos deben ser una lista.");
  } else {
    if (
      proposal.segments.length < MIN_SEGMENTS ||
      proposal.segments.length > LIMITS.segmentCount
    ) {
      add(
        "segments",
        "limit_exceeded",
        `La propuesta debe tener entre ${MIN_SEGMENTS} y ${LIMITS.segmentCount} segmentos.`,
      );
    }

    let totalMinutes = 0;
    const segmentLimit = Math.min(
      proposal.segments.length,
      LIMITS.segmentCount,
    );

    for (let index = 0; index < segmentLimit && !exhausted(); index += 1) {
      const segment = proposal.segments[index];
      const path = `segments[${index}]`;

      if (!isRecord(segment)) {
        add(path, "invalid_input", "El segmento debe ser un objeto.");
        continue;
      }

      textField(segment.label, `${path}.label`, LIMITS.segmentLabel);
      textField(
        segment.instruction,
        `${path}.instruction`,
        LIMITS.segmentText,
      );
      textField(
        segment.resource,
        `${path}.resource`,
        LIMITS.resourceText,
      );

      if (
        !Number.isInteger(segment.minutes) ||
        segment.minutes <= 0 ||
        segment.minutes > LIMITS.segmentMinutes
      ) {
        add(
          `${path}.minutes`,
          "minutes_invalid",
          `Los minutos deben ser un entero entre 1 y ${LIMITS.segmentMinutes}.`,
        );
      } else {
        totalMinutes += segment.minutes;
      }
    }

    if (durationMinutes !== null && totalMinutes > durationMinutes) {
      add(
        "segments",
        "minutes_exceeded",
        `La suma de minutos (${totalMinutes}) excede la duración (${durationMinutes}).`,
      );
    }
  }

  if (!Array.isArray(proposal.questions)) {
    add("questions", "invalid_input", "Las preguntas deben ser una lista.");
  } else {
    if (
      proposal.questions.length < MIN_QUESTIONS ||
      proposal.questions.length > LIMITS.questionCount
    ) {
      add(
        "questions",
        "limit_exceeded",
        `La propuesta debe tener entre ${MIN_QUESTIONS} y ${LIMITS.questionCount} preguntas.`,
      );
    }

    const questionLimit = Math.min(
      proposal.questions.length,
      LIMITS.questionCount,
    );

    for (let index = 0; index < questionLimit && !exhausted(); index += 1) {
      const question = proposal.questions[index];
      const path = `questions[${index}]`;

      if (!isRecord(question)) {
        add(path, "invalid_input", "La pregunta debe ser un objeto.");
        continue;
      }

      textField(
        question.question,
        `${path}.question`,
        LIMITS.questionText,
      );

      let optionsAreValid = true;
      const normalizedOptions = [];

      for (const key of OPTION_KEYS) {
        const before = errors.length;
        textField(question[key], `${path}.${key}`, LIMITS.optionText);
        if (errors.length > before || !isNonemptyString(question[key])) {
          optionsAreValid = false;
        } else {
          normalizedOptions.push(question[key].trim());
        }
      }

      if (
        optionsAreValid &&
        new Set(normalizedOptions).size !== normalizedOptions.length
      ) {
        add(
          `${path}.options`,
          "options_not_distinct",
          "Las cuatro opciones deben ser distintas.",
        );
      }

      if (
        !isNonemptyString(question.correctOption) ||
        !VALID_OPTION_KEYS.has(question.correctOption.trim())
      ) {
        add(
          `${path}.correctOption`,
          "correct_option_invalid",
          "La respuesta correcta debe ser A, B, C o D.",
        );
      } else if (question.correctOption !== question.correctOption.trim()) {
        add(
          `${path}.correctOption`,
          "correct_option_invalid",
          "La respuesta correcta debe ser A, B, C o D sin espacios.",
        );
      }

      textField(
        question.explanation,
        `${path}.explanation`,
        LIMITS.explanation,
      );

      if (
        !Number.isInteger(question.points) ||
        question.points < 1 ||
        question.points > LIMITS.points
      ) {
        add(
          `${path}.points`,
          "points_invalid",
          `Los puntos deben ser un entero entre 1 y ${LIMITS.points}.`,
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function createAdaptedProposal(originalProposal, options) {
  function failure(code, message) {
    return { ok: false, code, message };
  }

  if (!isRecord(originalProposal)) {
    return failure(
      "invalid_input",
      "La propuesta original debe ser un objeto.",
    );
  }

  if (!isRecord(options)) {
    return failure(
      "invalid_input",
      "Las opciones de adaptación deben ser un objeto.",
    );
  }

  const attemptId =
    isNonemptyString(options.attemptId) ? options.attemptId.trim() : "";
  const baseRevision =
    isNonemptyString(options.baseRevision)
      ? options.baseRevision.trim()
      : "";
  const durationMinutes = options.durationMinutes;

  if (!attemptId || attemptId.length > LIMITS.identifier) {
    return failure(
      "invalid_input",
      "attemptId debe ser un identificador no vacío de hasta 80 caracteres.",
    );
  }

  if (!baseRevision || baseRevision.length > LIMITS.revision) {
    return failure(
      "invalid_input",
      "baseRevision debe ser una revisión no vacía de hasta 20 caracteres.",
    );
  }

  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > LIMITS.segmentMinutes
  ) {
    return failure(
      "duration_out_of_range",
      `La duración debe ser un entero entre 1 y ${LIMITS.segmentMinutes} minutos.`,
    );
  }

  let original;
  try {
    original = cloneJson(originalProposal);
  } catch {
    return failure(
      "invalid_original",
      "La propuesta original debe contener datos serializables.",
    );
  }

  if (
    isNonemptyString(original.attemptId) &&
    original.attemptId.trim() === attemptId
  ) {
    return failure(
      "attempt_not_new",
      "La adaptación debe usar un attemptId distinto del original.",
    );
  }

  if (
    original.kind !== undefined &&
    original.kind !== "lesson_activity"
  ) {
    return failure(
      "invalid_original",
      "Solo una lesson_activity puede adaptarse con esta función.",
    );
  }

  if (
    !Array.isArray(original.segments) ||
    original.segments.length < MIN_SEGMENTS ||
    original.segments.length > LIMITS.segmentCount
  ) {
    return failure(
      "invalid_original",
      `La propuesta original debe tener entre ${MIN_SEGMENTS} y ${LIMITS.segmentCount} segmentos.`,
    );
  }

  if (durationMinutes < original.segments.length) {
    return failure(
      "duration_not_viable",
      "La duración no permite asignar al menos un minuto a cada segmento.",
    );
  }

  const segmentWeights = [];
  for (const [index, segment] of original.segments.entries()) {
    if (
      !isRecord(segment) ||
      !Number.isInteger(segment.minutes) ||
      segment.minutes < 1 ||
      segment.minutes > LIMITS.segmentMinutes
    ) {
      return failure(
        "invalid_original",
        `Los minutos del segmento ${index + 1} deben ser un entero entre 1 y ${LIMITS.segmentMinutes}.`,
      );
    }
    segmentWeights.push(segment.minutes);
  }

  const minimumMinutes = original.segments.length;
  const distributableMinutes = durationMinutes - minimumMinutes;
  const totalWeight = segmentWeights.reduce(
    (total, minutes) => total + minutes,
    0,
  );
  const allocations = segmentWeights.map(() => 1);
  const remainders = [];
  let allocated = 0;

  for (const [index, weight] of segmentWeights.entries()) {
    const exactShare =
      (distributableMinutes * weight) / totalWeight;
    const wholeMinutes = Math.floor(exactShare);
    allocations[index] += wholeMinutes;
    allocated += wholeMinutes;
    remainders.push({ index, remainder: exactShare - wholeMinutes });
  }

  remainders.sort(
    (left, right) =>
      right.remainder - left.remainder || left.index - right.index,
  );

  for (
    let index = 0;
    index < distributableMinutes - allocated;
    index += 1
  ) {
    allocations[remainders[index].index] += 1;
  }

  if (!isNonemptyString(original.title)) {
    return failure(
      "invalid_original",
      "La propuesta original debe tener un título.",
    );
  }

  const titleSuffix = ` (adaptada a ${durationMinutes} min)`;
  const title = `${original.title
    .trim()
    .slice(0, LIMITS.title - titleSuffix.length)
    .trimEnd()}${titleSuffix}`;
  const proposal = {
    ...original,
    attemptId,
    baseRevision,
    kind: "lesson_activity",
    title,
    segments: original.segments.map((segment, index) => ({
      ...segment,
      minutes: allocations[index],
    })),
  };

  const validation = validateProposal(proposal, {
    requestId: proposal.requestId,
    workflow: "lesson_activity",
    durationMinutes,
    reference: { id: proposal.referenceId },
  });

  if (!validation.valid) {
    const firstError = validation.errors[0];
    return failure(
      "invalid_original",
      firstError
        ? `La adaptación no es viable: ${firstError.message}`
        : "La adaptación no cumple las reglas de la propuesta.",
    );
  }

  return { ok: true, proposal };
}

function createInitialState(context) {
  if (!isRecord(context)) {
    throw new TypeError(
      "createInitialState(context): context must be an object",
    );
  }

  return {
    stateVersion: 1,
    requestId: context.requestId ?? null,
    contextId: context.contextId ?? null,
    workflow: context.workflow ?? null,
    revision:
      isNonemptyString(context.revision) ? context.revision.trim() : "r0",
    state: "REQUESTED",
    context: cloneJson(context),
    proposal: null,
    proposalRevision: null,
    lastValidProposal: null,
    lastValidRevision: null,
    approvedRevision: null,
    exportedRevision: null,
    currentAttemptId: null,
    invalidProposal: null,
    attempts: [],
    errors: [],
    warnings: [],
  };
}

function submitProposal(state, proposal, context) {
  if (!isRecord(state)) {
    return rejection(
      state,
      "invalid_input",
      "El estado de Aulion debe ser un objeto.",
    );
  }

  if (!isRecord(proposal)) {
    return rejection(
      state,
      "invalid_input",
      "La propuesta debe ser un objeto.",
    );
  }

  if (
    !isNonemptyString(proposal.attemptId) ||
    proposal.attemptId.trim().length > LIMITS.identifier
  ) {
    return rejection(
      state,
      "invalid_input",
      "attemptId debe ser un identificador no vacío de hasta 80 caracteres.",
      { attemptId: proposal.attemptId ?? null },
    );
  }

  const attemptId = proposal.attemptId;
  const fingerprint = fingerprintProposal(proposal);

  if (fingerprint === null) {
    return rejection(
      state,
      "invalid_input",
      "La propuesta contiene valores no serializables.",
      { attemptId },
    );
  }

  const existingAttempt = attemptById(state, attemptId);
  if (existingAttempt) {
    if (existingAttempt.fingerprint === fingerprint) {
      return {
        ok: true,
        idempotent: true,
        valid: existingAttempt.state === "VALIDATED",
        state,
        revision: existingAttempt.revision,
        attemptId,
        status: state.state,
        validation: {
          valid: existingAttempt.state === "VALIDATED",
          errors: cloneJson(existingAttempt.errors ?? []),
          warnings: cloneJson(existingAttempt.warnings ?? []),
        },
      };
    }

    return rejection(
      state,
      "attempt_conflict",
      "attemptId ya fue utilizado con un contenido distinto.",
      { attemptId },
    );
  }

  if (
    !isNonemptyString(proposal.baseRevision) ||
    proposal.baseRevision.trim().length > LIMITS.revision
  ) {
    return rejection(
      state,
      "invalid_input",
      "baseRevision debe ser una revisión no vacía de hasta 20 caracteres.",
      { attemptId },
    );
  }

  if (proposal.baseRevision !== state.revision) {
    return rejection(
      state,
      "stale_revision",
      "baseRevision no corresponde a la revisión actual.",
      {
        attemptId,
        baseRevision: proposal.baseRevision,
        currentRevision: state.revision,
      },
    );
  }

  const validation = validateProposal(proposal, context);
  const revision = nextRevision(state.revision);
  const proposalSnapshot = cloneJson(proposal);
  const errors = cloneJson(validation.errors);
  const warnings = cloneJson(validation.warnings);
  const attempt = {
    attemptId,
    baseRevision: proposal.baseRevision,
    revision,
    state: validation.valid ? "VALIDATED" : "INVALID",
    fingerprint,
    proposal: proposalSnapshot,
    errors,
    warnings,
  };

  let nextState;
  if (validation.valid) {
    nextState = {
      ...state,
      revision,
      state: "VALIDATED",
      proposal: proposalSnapshot,
      proposalRevision: revision,
      lastValidProposal: proposalSnapshot,
      lastValidRevision: revision,
      approvedRevision: null,
      exportedRevision: null,
      currentAttemptId: attemptId,
      invalidProposal: null,
      attempts: [
        ...(Array.isArray(state.attempts) ? state.attempts : []),
        attempt,
      ],
      errors: [],
      warnings,
    };
  } else {
    nextState = {
      ...state,
      revision,
      state: "INVALID",
      approvedRevision: null,
      exportedRevision: null,
      currentAttemptId: attemptId,
      invalidProposal: proposalSnapshot,
      attempts: [
        ...(Array.isArray(state.attempts) ? state.attempts : []),
        attempt,
      ],
      errors,
      warnings,
    };
  }

  return {
    ok: true,
    idempotent: false,
    valid: validation.valid,
    state: nextState,
    revision,
    attemptId,
    status: nextState.state,
    validation: {
      valid: validation.valid,
      errors: cloneJson(errors),
      warnings: cloneJson(warnings),
    },
  };
}

function approveProposal(state, revision) {
  if (!isRecord(state)) {
    return rejection(
      state,
      "invalid_input",
      "El estado de Aulion debe ser un objeto.",
    );
  }

  if (revision !== state.revision) {
    return rejection(
      state,
      "stale_revision",
      "La revisión solicitada no es la revisión actual.",
      { requestedRevision: revision, currentRevision: state.revision },
    );
  }

  if (
    state.state === "APPROVED" &&
    state.approvedRevision === revision
  ) {
    return {
      ok: true,
      idempotent: true,
      state,
      revision,
      status: state.state,
    };
  }

  if (
    state.state !== "VALIDATED" ||
    !isRecord(state.proposal) ||
    state.proposalRevision !== revision ||
    state.lastValidRevision !== revision
  ) {
    return rejection(
      state,
      "invalid_state",
      "Solo una propuesta validada de la revisión actual puede aprobarse.",
      { requestedRevision: revision },
    );
  }

  const nextState = {
    ...state,
    state: "APPROVED",
    approvedRevision: revision,
  };

  return {
    ok: true,
    idempotent: false,
    state: nextState,
    revision,
    status: nextState.state,
  };
}

function transitionToExported(state, revision) {
  if (!isRecord(state)) {
    return rejection(
      state,
      "invalid_input",
      "El estado de Aulion debe ser un objeto.",
    );
  }

  if (revision !== state.revision) {
    return rejection(
      state,
      "stale_revision",
      "La revisión solicitada no es la revisión actual.",
      { requestedRevision: revision, currentRevision: state.revision },
    );
  }

  if (
    state.state === "EXPORTED" &&
    state.exportedRevision === revision
  ) {
    return {
      ok: true,
      idempotent: true,
      state,
      revision,
      status: state.state,
    };
  }

  if (
    state.state !== "APPROVED" ||
    state.approvedRevision !== revision ||
    state.proposalRevision !== revision
  ) {
    return rejection(
      state,
      "invalid_state",
      "Solo una propuesta aprobada de la revisión actual puede exportarse.",
      { requestedRevision: revision },
    );
  }

  const nextState = {
    ...state,
    state: "EXPORTED",
    exportedRevision: revision,
  };

  return {
    ok: true,
    idempotent: false,
    state: nextState,
    revision,
    status: nextState.state,
  };
}

export {
  approveProposal,
  createAdaptedProposal,
  createInitialState,
  submitProposal,
  transitionToExported,
  validateProposal,
};
