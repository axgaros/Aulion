import {validateReferencePaths} from "./reference-paths.js";
export const STORAGE_KEY = "aulion.p0";
export const RECOVERY_KEY = "aulion.p0.recovery";
export const SNAPSHOT_SCHEMA_VERSION = 4;
export const PREVIOUS_SNAPSHOT_SCHEMA_VERSION = 3;
export const V2_SNAPSHOT_SCHEMA_VERSION = 2;

export const EDUCATION_LEVELS = Object.freeze([
  "preschool",
  "primary",
  "secondary",
  "high_school",
]);

export const ORGANIZATION_MODES = Object.freeze([
  "groups_first",
  "subjects_first",
  "balanced",
]);

export const EVALUATION_PURPOSES = Object.freeze([
  "transcribe",
  "review_procedure",
  "evaluate_with_key",
  "digitize_material",
  "convert_to_activity",
  "reinforce",
]);

export const ATTACHMENT_STATUSES = Object.freeze([
  "selected",
  "validated",
  "consented",
  "stored",
  "offered",
  "reviewed",
  "removed",
  "error",
]);

export const SNAPSHOT_LIMITS = Object.freeze({
  requests: 10,
  attemptsPerRequest: 5,
  collectionRecords: 100,
  diagnostics: 20,
  identifierLength: 80,
  nestedItems: 100,
  serializedCharacters: 2_000_000,
  attachmentBytes: 25_000_000,
});

const DEFAULT_WRITE_TIMEOUT_MS = 2000;
const DEFAULT_CONFIRM_TIMEOUT_MS = 3000;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const COLLECTION_NAMES = Object.freeze([
  "subjects",
  "groups",
  "units",
  "classes",
  "activities",
  "materials",
  "revisions",
  "requests",
  "exportRecords",
  "evaluations",
  "attachments",
  "evidence",
  "evaluationResults",
  "academicLinks",
]);
const V2_COLLECTION_NAMES = Object.freeze([
  "subjects",
  "groups",
  "units",
  "classes",
  "activities",
  "materials",
  "revisions",
  "requests",
  "exportRecords",
]);
const SNAPSHOT_KEYS = Object.freeze([
  "schemaVersion",
  "profile",
  ...COLLECTION_NAMES,
  "activeRequestId",
]);
const V3_COLLECTION_NAMES = Object.freeze(
  COLLECTION_NAMES.filter((name) => name !== "academicLinks"),
);
const V3_SNAPSHOT_KEYS = Object.freeze([
  "schemaVersion",
  "profile",
  ...V3_COLLECTION_NAMES,
  "activeRequestId",
]);
const V2_SNAPSHOT_KEYS = Object.freeze([
  "schemaVersion",
  "profile",
  ...V2_COLLECTION_NAMES,
  "activeRequestId",
]);
const P0_STATES = new Set([
  "DRAFT",
  "REQUESTED",
  "PROPOSED",
  "VALIDATED",
  "APPROVED",
  "EXPORTED",
  "INVALID",
  "CANCELLED",
  "ERROR",
]);
const EXPORT_KINDS = new Set([
  "activity",
  "worksheet",
  "key",
  "plan",
  "evaluation_plan",
]);
const EXPORT_STATES = new Set(["pending", "saved", "cancelled", "failed"]);
const EVALUATION_STATUSES = new Set([
  "draft",
  "ready",
  "processing",
  "review_required",
  "validated",
  "archived",
  "error",
]);
const EVIDENCE_STATUSES = new Set([
  "pending",
  "ready",
  "processing",
  "reviewed",
  "removed",
  "error",
]);
const RESULT_REVIEW_STATES = new Set([
  "provisional",
  "needs_review",
  "reviewed",
  "approved",
]);
const ACADEMIC_LINK_STATES = new Set(["active", "archived"]);
const ATTACHMENT_STATUS_SET = new Set(ATTACHMENT_STATUSES);
const COLLECTION_ID_FIELDS = Object.freeze({
  subjects: "id",
  groups: "id",
  units: "id",
  classes: "id",
  activities: "id",
  materials: "id",
  revisions: "id",
  requests: "requestId",
  evaluations: "id",
  attachments: "id",
  evidence: "id",
  evaluationResults: "id",
  academicLinks: "id",
});
const ENTITY_FIELDS = Object.freeze({
  subjects: ["name", "field", "color", "createdAt"],
  groups: ["name", "grade", "createdAt"],
  units: ["subjectId", "title", "referenceIds"],
  classes: [
    "title",
    "subjectId",
    "groupIds",
    "unitId",
    "durationMinutes",
    "resources",
    "requestIds",
    "activityIds",
    "state",
  ],
  activities: [
    "title",
    "objective",
    "subjectId",
    "referenceId",
    "componentType",
    "parameters",
    "revisionIds",
  ],
  materials: [
    "activityId",
    "revision",
    "kind",
    "state",
    "createdAt",
  ],
  revisions: [
    "activityId",
    "requestId",
    "attemptId",
    "parentRevisionId",
    "state",
    "proposal",
    "changes",
    "createdAt",
  ],
  exportRecords: [
    "requestId",
    "revision",
    "kind",
    "state",
    "createdAt",
  ],
  evaluations: [
    "title",
    "purpose",
    "context",
    "status",
    "criteria",
    "rubric",
    "answerKey",
    "criteriaText",
    "criteriaAttachments",
    "criteriaConfirmed",
    "deliveries",
    "evidenceIds",
    "resultIds",
    "createdAt",
    "updatedAt",
  ],
  attachments: [
    "fileName",
    "mimeType",
    "sizeBytes",
    "hostFileId",
    "role",
    "status",
    "consent",
    "retention",
    "removal",
    "createdAt",
    "updatedAt",
  ],
  evidence: [
    "evaluationId",
    "deliveryId",
    "attachmentIds",
    "sourceKind",
    "sequence",
    "status",
    "consent",
    "createdAt",
    "updatedAt",
  ],
  evaluationResults: [
    "evaluationId",
    "deliveryId",
    "requestId",
    "evidenceIds",
    "transcribedText",
    "items",
    "procedures",
    "ambiguousSegments",
    "criteriaScores",
    "provisionalScore",
    "maxScore",
    "errors",
    "feedback",
    "reviewState",
    "teacherCorrections",
    "aggregates",
    "isOfficialGrade",
    "createdAt",
    "updatedAt",
  ],
  academicLinks: [
    "subjectId",
    "groupId",
    "state",
    "createdAt",
    "updatedAt",
    "archivedAt",
  ],
});

function makeError(code, message, details) {
  return Object.assign(new Error(message), { code, details });
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonemptyText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isIdentifier(value) {
  return typeof value === "string" && IDENTIFIER_PATTERN.test(value);
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function getDefaultClient() {
  const client = globalThis.deska;

  if (!client) {
    throw new Error("Deska SDK is not available");
  }

  return client;
}

function assertClient(client) {
  if (
    !client ||
    !client.storage ||
    typeof client.storage.get !== "function" ||
    typeof client.storage.set !== "function"
  ) {
    throw new TypeError(
      "Deska client must provide storage.get(key) and storage.set(key, value)",
    );
  }
}

function withTimeout(promise, timeoutMs, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(
        makeError(
          "internal_error",
          `${label} did not settle within ${timeoutMs} ms`,
        ),
      );
    }, timeoutMs);
  });

  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
  });
}

function sameStoredValue(left, right) {
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
}

function addError(errors, field, code, message) {
  errors.push({ field, code, message });
}

function inspectJsonValue(value, field, errors, seen = new WeakSet(), depth = 0) {
  if (depth > 32) {
    addError(errors, field, "json_too_deep", "El valor excede la profundidad segura.");
    return;
  }

  if (value === null || typeof value === "boolean") {
    return;
  }

  if (typeof value === "string") {
    if (value.length > SNAPSHOT_LIMITS.serializedCharacters) {
      addError(
        errors,
        field,
        "limit_exceeded",
        "El texto excede el limite seguro del snapshot.",
      );
    }
    return;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      addError(errors, field, "not_json_safe", "El número debe ser finito.");
    }
    return;
  }

  if (
    value === undefined ||
    typeof value === "function" ||
    typeof value === "symbol" ||
    typeof value === "bigint"
  ) {
    addError(errors, field, "not_json_safe", "El valor no es serializable como JSON.");
    return;
  }

  if (
    (typeof Blob !== "undefined" && value instanceof Blob) ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value)
  ) {
    addError(
      errors,
      field,
      "blob_not_allowed",
      "Los blobs deben permanecer fuera del snapshot JSON.",
    );
    return;
  }

  if (seen.has(value)) {
    addError(errors, field, "cyclic_value", "El snapshot no puede contener ciclos.");
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      inspectJsonValue(item, `${field}[${index}]`, errors, seen, depth + 1);
    });
    seen.delete(value);
    return;
  }

  if (!isRecord(value)) {
    addError(errors, field, "not_json_safe", "El snapshot solo admite objetos JSON.");
    seen.delete(value);
    return;
  }

  if (Object.prototype.toString.call(value) !== "[object Object]") {
    addError(errors, field, "not_json_safe", "Solo se admiten objetos JSON planos.");
    seen.delete(value);
    return;
  }

  for (const [key, item] of Object.entries(value)) {
    inspectJsonValue(item, field ? `${field}.${key}` : key, errors, seen, depth + 1);
  }
  seen.delete(value);
}

function validateProfile(profile, errors, schemaVersion = SNAPSHOT_SCHEMA_VERSION) {
  if (profile === null) {
    return;
  }

  if (!isRecord(profile)) {
    addError(errors, "profile", "invalid_structure", "profile debe ser objeto o null.");
    return;
  }

  if (profile.referencePaths !== undefined && !validateReferencePaths(profile.referencePaths)) addError(errors,"profile.referencePaths","invalid_structure","Rutas relativas no válidas.");
  if (!isIdentifier(profile.id)) {
    addError(errors, "profile.id", "invalid_identifier", "profile.id no es un token válido.");
  }

  for (const fieldName of ["grade", "phase", "defaultMinutes"]) {
    const value = profile[fieldName];
    if (value !== null && !Number.isInteger(value)) {
      addError(
        errors,
        `profile.${fieldName}`,
        "invalid_structure",
        `${fieldName} debe ser entero o null.`,
      );
    }
  }

  if (profile.field !== null && typeof profile.field !== "string") {
    addError(errors, "profile.field", "invalid_structure", "field debe ser texto o null.");
  }

  for (const fieldName of ["resources", "preferences"]) {
    if (!Array.isArray(profile[fieldName])) {
      addError(
        errors,
        `profile.${fieldName}`,
        "invalid_structure",
        `${fieldName} debe ser un arreglo.`,
      );
    }
  }

  if (typeof profile.origin !== "string") {
    addError(errors, "profile.origin", "invalid_structure", "origin debe ser texto.");
  }

  if (typeof profile.confirmed !== "boolean") {
    addError(
      errors,
      "profile.confirmed",
      "invalid_structure",
      "confirmed debe ser booleano.",
    );
  }

  if (
    schemaVersion < 3 ||
    ![3, 4].includes(profile.version)
  ) {
    return;
  }

  if (
    !Array.isArray(profile.levels) ||
    profile.levels.some((level) => !EDUCATION_LEVELS.includes(level)) ||
    new Set(profile.levels).size !== profile.levels.length
  ) {
    addError(
      errors,
      "profile.levels",
      "invalid_structure",
      "levels debe contener niveles admitidos sin duplicados.",
    );
  }

  if (!ORGANIZATION_MODES.includes(profile.organizationMode)) {
    addError(
      errors,
      "profile.organizationMode",
      "invalid_structure",
      "organizationMode no es admitido.",
    );
  }

  if (
    !Array.isArray(profile.academicStructure) ||
    profile.academicStructure.some(
      (item) =>
        !isRecord(item) ||
        !EDUCATION_LEVELS.includes(item.level) ||
        !Array.isArray(item.stages) ||
        item.stages.some((stage) => typeof stage !== "string"),
    )
  ) {
    addError(
      errors,
      "profile.academicStructure",
      "invalid_structure",
      "academicStructure debe describir etapas por nivel admitido.",
    );
  }

  if (typeof profile.editable !== "boolean") {
    addError(
      errors,
      "profile.editable",
      "invalid_structure",
      "editable debe ser booleano.",
    );
  }

  for (const fieldName of [
    "pedagogicalPreferences",
    "outputPreferences",
  ]) {
    if (
      !Array.isArray(profile[fieldName]) ||
      profile[fieldName].some((item) => typeof item !== "string")
    ) {
      addError(
        errors,
        `profile.${fieldName}`,
        "invalid_structure",
        `${fieldName} debe ser un arreglo de textos.`,
      );
    }
  }
}

function validateBoundedArray(value, field, errors, maxItems = SNAPSHOT_LIMITS.nestedItems) {
  if (!Array.isArray(value)) {
    addError(errors, field, "invalid_structure", "Debe ser un arreglo.");
    return false;
  }
  if (value.length > maxItems) {
    addError(
      errors,
      field,
      "limit_exceeded",
      `El arreglo excede ${maxItems} elementos.`,
    );
    return false;
  }
  return true;
}

function validateEvaluationRecord(record, field, errors, schemaVersion) {
  if (!EVALUATION_PURPOSES.includes(record.purpose)) {
    addError(errors, `${field}.purpose`, "invalid_structure", "Proposito no admitido.");
  }
  if (!EVALUATION_STATUSES.has(record.status)) {
    addError(errors, `${field}.status`, "invalid_structure", "Estado de evaluacion no admitido.");
  }
  if (!isRecord(record.context)) {
    addError(errors, `${field}.context`, "invalid_structure", "context debe ser objeto.");
  } else {
    if (
      record.context.level !== null &&
      record.context.level !== undefined &&
      !EDUCATION_LEVELS.includes(record.context.level)
    ) {
      addError(errors, `${field}.context.level`, "invalid_structure", "Nivel contextual no admitido.");
    }
    if (typeof record.context.explicit !== "boolean") {
      addError(errors, `${field}.context.explicit`, "invalid_structure", "explicit debe ser booleano.");
    }
    if (typeof record.context.confirmed !== "boolean") {
      addError(errors, `${field}.context.confirmed`, "invalid_structure", "confirmed debe ser booleano.");
    }
  }
  if (validateBoundedArray(record.criteria, `${field}.criteria`, errors, 50)) {
    record.criteria.forEach((criterion, index) => {
      if (
        !isRecord(criterion) ||
        !isIdentifier(criterion.id) ||
        !isNonemptyText(criterion.description) ||
        typeof criterion.maxScore !== "number" ||
        !Number.isFinite(criterion.maxScore) ||
        criterion.maxScore < 0
      ) {
        addError(
          errors,
          `${field}.criteria[${index}]`,
          "invalid_structure",
          "Criterio invalido.",
        );
      }
    });
  }
  if (record.rubric !== null && !isRecord(record.rubric)) {
    addError(errors, `${field}.rubric`, "invalid_structure", "rubric debe ser objeto o null.");
  }
  if (record.answerKey !== null && !isRecord(record.answerKey)) {
    addError(errors, `${field}.answerKey`, "invalid_structure", "answerKey debe ser objeto o null.");
  }
  if (schemaVersion >= 4) {
    if (typeof record.criteriaText !== "string" || record.criteriaText.length > 20_000) {
      addError(errors, `${field}.criteriaText`, "invalid_structure", "criteriaText invalido.");
    }
    if (typeof record.criteriaConfirmed !== "boolean") {
      addError(
        errors,
        `${field}.criteriaConfirmed`,
        "invalid_structure",
        "criteriaConfirmed debe ser booleano.",
      );
    }
    validateBoundedArray(
      record.criteriaAttachments,
      `${field}.criteriaAttachments`,
      errors,
      20,
    );
    if (validateBoundedArray(record.deliveries, `${field}.deliveries`, errors, 100)) {
      const deliveryIds = new Set();
      record.deliveries.forEach((delivery, index) => {
        if (
          !isRecord(delivery) ||
          !isIdentifier(delivery.id) ||
          deliveryIds.has(delivery.id) ||
          !isNonemptyText(delivery.label) ||
          !Array.isArray(delivery.pageEvidenceIds) ||
          delivery.pageEvidenceIds.length > 50 ||
          delivery.pageEvidenceIds.some((id) => !isIdentifier(id))
        ) {
          addError(
            errors,
            `${field}.deliveries[${index}]`,
            "invalid_structure",
            "Entrega invalida o duplicada.",
          );
        } else {
          deliveryIds.add(delivery.id);
        }
      });
    }
  }
  validateBoundedArray(record.evidenceIds, `${field}.evidenceIds`, errors);
  validateBoundedArray(record.resultIds, `${field}.resultIds`, errors);
}

function validateAttachmentRecord(record, field, errors, schemaVersion) {
  if (!isNonemptyText(record.fileName) || record.fileName.length > 260) {
    addError(errors, `${field}.fileName`, "invalid_structure", "fileName invalido.");
  }
  if (!isNonemptyText(record.mimeType) || record.mimeType.length > 120) {
    addError(errors, `${field}.mimeType`, "invalid_structure", "mimeType invalido.");
  }
  if (
    !Number.isInteger(record.sizeBytes) ||
    record.sizeBytes < 0 ||
    record.sizeBytes > SNAPSHOT_LIMITS.attachmentBytes
  ) {
    addError(errors, `${field}.sizeBytes`, "limit_exceeded", "Tamano de archivo invalido.");
  }
  if (!ATTACHMENT_STATUS_SET.has(record.status)) {
    addError(errors, `${field}.status`, "invalid_structure", "Estado de archivo no admitido.");
  }
  if (
    schemaVersion >= 4 &&
    !["evidence", "criteria"].includes(record.role)
  ) {
    addError(errors, `${field}.role`, "invalid_structure", "Rol de archivo invalido.");
  }
  if (
    record.hostFileId !== null &&
    (!isNonemptyText(record.hostFileId) || record.hostFileId.length > 240)
  ) {
    addError(errors, `${field}.hostFileId`, "invalid_structure", "hostFileId invalido.");
  }
  if (record.consent !== null && !isRecord(record.consent)) {
    addError(errors, `${field}.consent`, "invalid_structure", "consent debe ser objeto o null.");
  }
  if (record.removal !== null && !isRecord(record.removal)) {
    addError(errors, `${field}.removal`, "invalid_structure", "removal debe ser objeto o null.");
  }
  if (!["evaluation", "request", "until_teacher_removes"].includes(record.retention)) {
    addError(errors, `${field}.retention`, "invalid_structure", "Politica de retencion no admitida.");
  }
  if (
    record.status !== "selected" &&
    record.status !== "validated" &&
    record.status !== "error" &&
    !record.hostFileId
  ) {
    addError(
      errors,
      `${field}.hostFileId`,
      "invalid_structure",
      "Un archivo almacenado necesita hostFileId.",
    );
  }
}

function validateEvidenceRecord(record, field, errors, schemaVersion) {
  if (!isIdentifier(record.evaluationId)) {
    addError(errors, `${field}.evaluationId`, "invalid_identifier", "evaluationId invalido.");
  }
  if (schemaVersion >= 4 && !isIdentifier(record.deliveryId)) {
    addError(errors, `${field}.deliveryId`, "invalid_identifier", "deliveryId invalido.");
  }
  validateBoundedArray(record.attachmentIds, `${field}.attachmentIds`, errors, 50);
  if (!EVIDENCE_STATUSES.has(record.status)) {
    addError(errors, `${field}.status`, "invalid_structure", "Estado de evidencia no admitido.");
  }
  if (!isRecord(record.consent) || record.consent.granted !== true) {
    addError(errors, `${field}.consent`, "consent_required", "La evidencia requiere consentimiento.");
  }
  if (!Number.isInteger(record.sequence) || record.sequence < 0) {
    addError(errors, `${field}.sequence`, "invalid_structure", "sequence invalida.");
  }
}

function validateEvaluationResultRecord(record, field, errors, schemaVersion) {
  if (!isIdentifier(record.evaluationId)) {
    addError(errors, `${field}.evaluationId`, "invalid_identifier", "evaluationId invalido.");
  }
  if (schemaVersion >= 4 && !isIdentifier(record.deliveryId)) {
    addError(errors, `${field}.deliveryId`, "invalid_identifier", "deliveryId invalido.");
  }
  if (record.requestId !== null && !isIdentifier(record.requestId)) {
    addError(errors, `${field}.requestId`, "invalid_identifier", "requestId invalido.");
  }
  for (const name of [
    "evidenceIds",
    "items",
    "procedures",
    "ambiguousSegments",
    "errors",
    "teacherCorrections",
  ]) {
    validateBoundedArray(record[name], `${field}.${name}`, errors);
  }
  validateBoundedArray(record.criteriaScores, `${field}.criteriaScores`, errors, 50);
  if (
    typeof record.provisionalScore !== "number" ||
    !Number.isFinite(record.provisionalScore) ||
    record.provisionalScore < 0 ||
    record.provisionalScore > record.maxScore
  ) {
    if (record.provisionalScore !== null) {
      addError(
        errors,
        `${field}.provisionalScore`,
        "invalid_structure",
        "Puntuacion provisional invalida.",
      );
    }
  }
  if (
    typeof record.maxScore !== "number" ||
    !Number.isFinite(record.maxScore) ||
    record.maxScore < 0
  ) {
    addError(errors, `${field}.maxScore`, "invalid_structure", "maxScore invalido.");
  }
  if (!RESULT_REVIEW_STATES.has(record.reviewState)) {
    addError(errors, `${field}.reviewState`, "invalid_structure", "Estado de revision no admitido.");
  }
  if (!isRecord(record.aggregates)) {
    addError(errors, `${field}.aggregates`, "invalid_structure", "aggregates debe ser objeto.");
  }
  if (record.isOfficialGrade !== false) {
    addError(
      errors,
      `${field}.isOfficialGrade`,
      "invalid_structure",
      "Un resultado local nunca es nota oficial.",
    );
  }
}

function validateCollection(name, records, errors, schemaVersion = SNAPSHOT_SCHEMA_VERSION) {
  if (!Array.isArray(records)) {
    addError(errors, name, "invalid_structure", `${name} debe ser un arreglo.`);
    return;
  }

  if (records.length > SNAPSHOT_LIMITS.collectionRecords) {
    addError(
      errors,
      name,
      "limit_exceeded",
      `${name} excede ${SNAPSHOT_LIMITS.collectionRecords} registros.`,
    );
  }

  const idField = COLLECTION_ID_FIELDS[name];
  const seenIds = new Set();
  const requiredFields = ENTITY_FIELDS[name] ?? [];
  const v4OnlyFields = new Set([
    "criteriaText",
    "criteriaAttachments",
    "deliveries",
    "deliveryId",
    "role",
  ]);

  records.forEach((record, index) => {
    const field = `${name}[${index}]`;
    if (!isRecord(record)) {
      addError(errors, field, "invalid_structure", "Cada registro debe ser un objeto.");
      return;
    }

    if (idField) {
      const id = record[idField];
      if (!isIdentifier(id)) {
        addError(
          errors,
          `${field}.${idField}`,
          "invalid_identifier",
          `${idField} no es un token local válido.`,
        );
      } else if (seenIds.has(id)) {
        addError(errors, `${field}.${idField}`, "duplicate_id", `${idField} está duplicado.`);
      } else {
        seenIds.add(id);
      }
    }

    for (const requiredField of requiredFields) {
      if (schemaVersion < 4 && v4OnlyFields.has(requiredField)) {
        continue;
      }
      if (!Object.hasOwn(record, requiredField)) {
        addError(
          errors,
          `${field}.${requiredField}`,
          "invalid_structure",
          `Falta ${requiredField}.`,
        );
      }
    }

    if (name === "exportRecords") {
      if (!EXPORT_KINDS.has(record.kind)) {
        addError(
          errors,
          `${field}.kind`,
          "invalid_structure",
          "El ledger usa un tipo de exportación desconocido.",
        );
      }
      if (!EXPORT_STATES.has(record.state)) {
        addError(
          errors,
          `${field}.state`,
          "invalid_structure",
          "El ledger usa un estado de exportación desconocido.",
        );
      }
    }

    if (schemaVersion >= 3) {
      if (name === "evaluations") {
        validateEvaluationRecord(record, field, errors, schemaVersion);
      } else if (name === "attachments") {
        validateAttachmentRecord(record, field, errors, schemaVersion);
      } else if (name === "evidence") {
        validateEvidenceRecord(record, field, errors, schemaVersion);
      } else if (name === "evaluationResults") {
        validateEvaluationResultRecord(record, field, errors, schemaVersion);
      } else if (schemaVersion >= 4 && name === "academicLinks") {
        if (
          !isIdentifier(record.subjectId) ||
          !isIdentifier(record.groupId) ||
          !ACADEMIC_LINK_STATES.has(record.state) ||
          !isNonemptyText(record.createdAt) ||
          !isNonemptyText(record.updatedAt)
        ) {
          addError(
            errors,
            field,
            "invalid_structure",
            "El vinculo materia-grupo no es valido.",
          );
        }
      }
    }
  });
}

function validateRequest(request, index, errors, schemaVersion = SNAPSHOT_SCHEMA_VERSION) {
  const field = `requests[${index}]`;
  const required = [
    "requestId",
    "contextId",
    "workflow",
    "topic",
    "phase",
    "grade",
    "field",
    "durationMinutes",
    "resources",
    "preferences",
    "reference",
    "revision",
    "parentRequestId",
    "classId",
    "activityId",
    "requestText",
    "confirmed",
    "createdAt",
    "attempts",
  ];
  if (schemaVersion >= 4 && [3, 4].includes(request.recordVersion)) {
    required.push(
      "objective",
      "includeActivity",
      "level",
      "subjectId",
      "groupIds",
      "unitId",
      "explicitContext",
      "contextConfirmed",
      "alignmentStatus",
    );
  }

  for (const key of required) {
    if (!Object.hasOwn(request, key)) {
      addError(errors, `${field}.${key}`, "invalid_structure", `Falta ${key}.`);
    }
  }

  if (!Array.isArray(request.attempts)) {
    addError(errors, `${field}.attempts`, "invalid_structure", "attempts debe ser un arreglo.");
  } else {
    const attemptLimit = request.workflow === "photo_evaluation" ? 100 : SNAPSHOT_LIMITS.attemptsPerRequest;
    if (request.attempts.length > attemptLimit) {
      addError(
        errors,
        `${field}.attempts`,
        "limit_exceeded",
        `Esta solicitud admite ${attemptLimit} intentos.`,
      );
    }

    const attempts = new Set();
    request.attempts.forEach((attempt, attemptIndex) => {
      const attemptField = `${field}.attempts[${attemptIndex}]`;
      if (!isRecord(attempt)) {
        addError(errors, attemptField, "invalid_structure", "El intento debe ser un objeto.");
        return;
      }

      if (!isIdentifier(attempt.attemptId)) {
        addError(
          errors,
          `${attemptField}.attemptId`,
          "invalid_identifier",
          "attemptId no es un token local válido.",
        );
      } else if (attempts.has(attempt.attemptId)) {
        addError(
          errors,
          `${attemptField}.attemptId`,
          "duplicate_id",
          "attemptId está duplicado en la solicitud.",
        );
      } else {
        attempts.add(attempt.attemptId);
      }

      if (!isNonemptyText(attempt.revision)) {
        addError(
          errors,
          `${attemptField}.revision`,
          "invalid_structure",
          "revision debe ser texto no vacío.",
        );
      }

      if (!P0_STATES.has(attempt.state)) {
        addError(
          errors,
          `${attemptField}.state`,
          "invalid_state",
          "El intento usa un estado P0 desconocido.",
        );
      }
    });
  }

  for (const key of ["errors", "warnings"]) {
    if (request[key] !== undefined) {
      if (!Array.isArray(request[key])) {
        addError(errors, `${field}.${key}`, "invalid_structure", `${key} debe ser un arreglo.`);
      } else if (request[key].length > SNAPSHOT_LIMITS.diagnostics) {
        addError(
          errors,
          `${field}.${key}`,
          "limit_exceeded",
          `${key} excede ${SNAPSHOT_LIMITS.diagnostics} diagnósticos.`,
        );
      }
    }
  }

  if (
    request.reference !== null &&
    !isRecord(request.reference)
  ) {
    addError(errors, `${field}.reference`, "invalid_structure", "reference debe ser objeto o null.");
  }

  for (const key of ["contextId", "workflow", "topic", "field", "requestText", "createdAt"]) {
    if (typeof request[key] !== "string") {
      addError(errors, `${field}.${key}`, "invalid_structure", `${key} debe ser texto.`);
    }
  }

  for (const key of ["phase", "grade", "durationMinutes"]) {
    if (request[key] !== null && !Number.isInteger(request[key])) {
      addError(
        errors,
        `${field}.${key}`,
        "invalid_structure",
        `${key} debe ser entero o null.`,
      );
    }
  }

  for (const key of ["resources", "preferences"]) {
    if (!Array.isArray(request[key])) {
      addError(errors, `${field}.${key}`, "invalid_structure", `${key} debe ser un arreglo.`);
    }
  }

  for (const key of ["parentRequestId", "classId", "activityId"]) {
    if (request[key] !== null && !isIdentifier(request[key])) {
      addError(
        errors,
        `${field}.${key}`,
        "invalid_identifier",
        `${key} debe ser un token o null.`,
      );
    }
  }

  if (!isNonemptyText(request.revision) || request.revision.length > 20) {
    addError(
      errors,
      `${field}.revision`,
      "invalid_structure",
      "revision debe ser texto no vacío de hasta 20 caracteres.",
    );
  }

  if (request.state !== undefined && !P0_STATES.has(request.state)) {
    addError(
      errors,
      `${field}.state`,
      "invalid_state",
      "La solicitud usa un estado P0 desconocido.",
    );
  }

  if (typeof request.confirmed !== "boolean") {
    addError(errors, `${field}.confirmed`, "invalid_structure", "confirmed debe ser booleano.");
  }

  if (schemaVersion >= 4 && [3, 4].includes(request.recordVersion)) {
    if (typeof request.objective !== "string" || request.objective.length > 500) {
      addError(errors, `${field}.objective`, "invalid_structure", "objective invalido.");
    }
    if (typeof request.includeActivity !== "boolean") {
      addError(errors, `${field}.includeActivity`, "invalid_structure", "includeActivity debe ser booleano.");
    }
    if (request.level !== null && !EDUCATION_LEVELS.includes(request.level)) {
      addError(errors, `${field}.level`, "invalid_structure", "level no admitido.");
    }
    for (const key of ["subjectId", "unitId"]) {
      if (request[key] !== null && !isIdentifier(request[key])) {
        addError(errors, `${field}.${key}`, "invalid_identifier", `${key} invalido.`);
      }
    }
    validateBoundedArray(request.groupIds, `${field}.groupIds`, errors, 20);
    if (typeof request.explicitContext !== "boolean") {
      addError(errors, `${field}.explicitContext`, "invalid_structure", "explicitContext debe ser booleano.");
    }
    if (typeof request.contextConfirmed !== "boolean") {
      addError(errors, `${field}.contextConfirmed`, "invalid_structure", "contextConfirmed debe ser booleano.");
    }
    if (!["verified", "unverified_requires_review"].includes(request.alignmentStatus)) {
      addError(errors, `${field}.alignmentStatus`, "invalid_structure", "alignmentStatus no admitido.");
    }
  }
}

function validateSnapshotRelationships(value, errors) {
  const ids = (name, field = "id") => new Set(
    Array.isArray(value[name])
      ? value[name].map((item) => item?.[field]).filter(isIdentifier)
      : [],
  );
  const subjectIds = ids("subjects");
  const groupIds = ids("groups");
  const unitIds = ids("units");
  const classIds = ids("classes");
  const activityIds = ids("activities");
  const requestIds = ids("requests", "requestId");
  const evaluationIds = ids("evaluations");
  const attachmentIds = ids("attachments");
  const evidenceIds = ids("evidence");

  const activePairs = new Set();
  (value.academicLinks ?? []).forEach((link, index) => {
    if (!isRecord(link)) return;
    const field = `academicLinks[${index}]`;
    if (!subjectIds.has(link.subjectId)) {
      addError(errors, `${field}.subjectId`, "not_found", "La materia del vinculo no existe.");
    }
    if (!groupIds.has(link.groupId)) {
      addError(errors, `${field}.groupId`, "not_found", "El grupo del vinculo no existe.");
    }
    const pair = `${link.subjectId}\u0000${link.groupId}`;
    if (link.state === "active" && activePairs.has(pair)) {
      addError(
        errors,
        field,
        "duplicate_id",
        "El vinculo materia-grupo activo esta duplicado.",
      );
    }
    if (link.state === "active") activePairs.add(pair);
  });

  (value.classes ?? []).forEach((classItem, index) => {
    if (!isRecord(classItem)) return;
    const field = `classes[${index}]`;
    if (!subjectIds.has(classItem.subjectId)) {
      addError(errors, `${field}.subjectId`, "not_found", "La clase apunta a una materia inexistente.");
    }
    if (
      !Array.isArray(classItem.groupIds) ||
      classItem.groupIds.some((id) => !groupIds.has(id))
    ) {
      addError(errors, `${field}.groupIds`, "not_found", "La clase apunta a un grupo inexistente.");
    }
    if (classItem.unitId !== null && !unitIds.has(classItem.unitId)) {
      addError(errors, `${field}.unitId`, "not_found", "La clase apunta a una unidad inexistente.");
    }
  });

  (value.requests ?? []).forEach((request, index) => {
    if (!isRecord(request)) return;
    const field = `requests[${index}]`;
    if (request.parentRequestId !== null && !requestIds.has(request.parentRequestId)) {
      addError(errors, `${field}.parentRequestId`, "not_found", "La solicitud padre no existe.");
    }
    if (request.classId !== null && !classIds.has(request.classId)) {
      addError(errors, `${field}.classId`, "not_found", "La clase de la solicitud no existe.");
    }
    if (request.activityId !== null && !activityIds.has(request.activityId)) {
      addError(errors, `${field}.activityId`, "not_found", "La actividad de la solicitud no existe.");
    }
    if ([3, 4].includes(request.recordVersion)) {
      if (
        request.subjectId !== null &&
        request.subjectId !== undefined &&
        !subjectIds.has(request.subjectId)
      ) {
        addError(errors, `${field}.subjectId`, "not_found", "La materia de la solicitud no existe.");
      }
      if (
        request.unitId !== null &&
        request.unitId !== undefined &&
        !unitIds.has(request.unitId)
      ) {
        addError(errors, `${field}.unitId`, "not_found", "La unidad de la solicitud no existe.");
      }
      if (
        Array.isArray(request.groupIds) &&
        request.groupIds.some((id) => !groupIds.has(id))
      ) {
        addError(errors, `${field}.groupIds`, "not_found", "Un grupo de la solicitud no existe.");
      }
      if (request.alignmentStatus === "verified" && request.reference === null) {
        addError(
          errors,
          `${field}.reference`,
          "invalid_structure",
          "Una alineacion verificada necesita referencia.",
        );
      }
    }
  });

  (value.evaluations ?? []).forEach((evaluation, index) => {
    if (!isRecord(evaluation)) return;
    const field = `evaluations[${index}]`;
    const context = evaluation.context;
    if (!isRecord(context)) return;
    if (context.subjectId !== null && !subjectIds.has(context.subjectId)) {
      addError(errors, `${field}.context.subjectId`, "not_found", "Materia contextual inexistente.");
    }
    if (
      !Array.isArray(context.groupIds) ||
      context.groupIds.some((id) => !groupIds.has(id))
    ) {
      addError(errors, `${field}.context.groupIds`, "not_found", "Grupo contextual inexistente.");
    }
    if (context.unitId !== null && !unitIds.has(context.unitId)) {
      addError(errors, `${field}.context.unitId`, "not_found", "Unidad contextual inexistente.");
    }
    if (context.classId !== null && !classIds.has(context.classId)) {
      addError(errors, `${field}.context.classId`, "not_found", "Clase contextual inexistente.");
    }
    if (context.requestId !== null && !requestIds.has(context.requestId)) {
      addError(errors, `${field}.context.requestId`, "not_found", "Solicitud contextual inexistente.");
    }
    if (evaluation.evidenceIds.some((id) => !evidenceIds.has(id))) {
      addError(errors, `${field}.evidenceIds`, "not_found", "Evidencia vinculada inexistente.");
    }
    for (const attachmentId of Array.isArray(evaluation.criteriaAttachments)
      ? evaluation.criteriaAttachments
      : []) {
      if (!attachmentIds.has(attachmentId)) {
        addError(
          errors,
          `${field}.criteriaAttachments`,
          "not_found",
          "Archivo de criterios inexistente.",
        );
      }
    }
    for (const delivery of Array.isArray(evaluation.deliveries)
      ? evaluation.deliveries
      : []) {
      for (const evidenceId of delivery.pageEvidenceIds) {
        if (
          !evidenceIds.has(evidenceId) ||
          value.evidence.find((item) => item?.id === evidenceId)?.evaluationId !==
            evaluation.id
        ) {
          addError(
            errors,
            `${field}.deliveries`,
            "evaluation_mismatch",
            "Una entrega pagina evidencia de otra evaluacion.",
          );
          break;
        }
      }
    }
    if (
      evaluation.evidenceIds.some(
        (id) => value.evidence.find((item) => item?.id === id)?.evaluationId !== evaluation.id,
      )
    ) {
      addError(
        errors,
        `${field}.evidenceIds`,
        "evaluation_mismatch",
        "La evaluacion declara evidencia de otra evaluacion.",
      );
    }
    if (evaluation.resultIds.some((id) => !ids("evaluationResults").has(id))) {
      addError(errors, `${field}.resultIds`, "not_found", "Resultado vinculado inexistente.");
    }
    if (
      evaluation.resultIds.some(
        (id) =>
          value.evaluationResults.find((item) => item?.id === id)?.evaluationId !==
          evaluation.id,
      )
    ) {
      addError(
        errors,
        `${field}.resultIds`,
        "evaluation_mismatch",
        "La evaluacion declara un resultado de otra evaluacion.",
      );
    }
  });

  (value.evidence ?? []).forEach((evidence, index) => {
    if (!isRecord(evidence)) return;
    const field = `evidence[${index}]`;
    if (!evaluationIds.has(evidence.evaluationId)) {
      addError(errors, `${field}.evaluationId`, "not_found", "La evaluacion no existe.");
    }
    if (
      !Array.isArray(evidence.attachmentIds) ||
      evidence.attachmentIds.some((id) => !attachmentIds.has(id))
    ) {
      addError(errors, `${field}.attachmentIds`, "not_found", "Un archivo de la evidencia no existe.");
    }
  });

  (value.evaluationResults ?? []).forEach((result, index) => {
    if (!isRecord(result)) return;
    const field = `evaluationResults[${index}]`;
    if (!evaluationIds.has(result.evaluationId)) {
      addError(errors, `${field}.evaluationId`, "not_found", "La evaluacion no existe.");
    }
    if (result.requestId !== null && !requestIds.has(result.requestId)) {
      addError(errors, `${field}.requestId`, "not_found", "La solicitud del resultado no existe.");
    }
    for (const evidenceId of Array.isArray(result.evidenceIds) ? result.evidenceIds : []) {
      const evidence = value.evidence.find((item) => item?.id === evidenceId);
      if (
        !evidence ||
        evidence.evaluationId !== result.evaluationId ||
        evidence.deliveryId !== result.deliveryId
      ) {
        addError(
          errors,
          `${field}.evidenceIds`,
          "evaluation_mismatch",
          "El resultado mezcla evidencias de otra evaluacion.",
        );
        break;
      }
    }
  });
}

function validateSnapshotForVersion(value, schemaVersion) {
  const errors = [];
  const snapshotKeys = schemaVersion >= 4
    ? SNAPSHOT_KEYS
    : schemaVersion === 3
      ? V3_SNAPSHOT_KEYS
      : V2_SNAPSHOT_KEYS;
  const collectionNames = schemaVersion >= 4
    ? COLLECTION_NAMES
    : schemaVersion === 3
      ? V3_COLLECTION_NAMES
      : V2_COLLECTION_NAMES;

  if (!isRecord(value)) {
    return {
      ok: false,
      errors: [{
        field: "snapshot",
        code: "invalid_structure",
        message: "El snapshot debe ser un objeto.",
      }],
    };
  }

  if (value.schemaVersion !== schemaVersion) {
    addError(
      errors,
      "schemaVersion",
      "unsupported_version",
      `Se esperaba schemaVersion ${schemaVersion}.`,
    );
  }

  for (const key of snapshotKeys) {
    if (!Object.hasOwn(value, key)) {
      addError(errors, key, "invalid_structure", `Falta ${key}.`);
    }
  }

  for (const key of Object.keys(value)) {
    if (!snapshotKeys.includes(key)) {
      addError(errors, key, "unknown_field", "El snapshot contiene un campo no admitido.");
    }
  }

  validateProfile(value.profile, errors, schemaVersion);

  for (const name of collectionNames) {
    validateCollection(name, value[name], errors, schemaVersion);
  }

  if (Array.isArray(value.requests)) {
    if (value.requests.length > SNAPSHOT_LIMITS.requests) {
      addError(
        errors,
        "requests",
        "limit_exceeded",
        `requests excede ${SNAPSHOT_LIMITS.requests} solicitudes.`,
      );
    }

    value.requests.forEach((request, index) => {
      if (isRecord(request)) {
        validateRequest(request, index, errors, schemaVersion);
      }
    });
  }

  if (value.activeRequestId !== null) {
    if (!isIdentifier(value.activeRequestId)) {
      addError(
        errors,
        "activeRequestId",
        "invalid_identifier",
        "activeRequestId debe ser un token o null.",
      );
    } else if (
      Array.isArray(value.requests) &&
      !value.requests.some((request) => request?.requestId === value.activeRequestId)
    ) {
      addError(
        errors,
        "activeRequestId",
        "not_found",
        "activeRequestId no existe en requests.",
      );
    }
  }

  if (schemaVersion >= 3) {
    validateSnapshotRelationships(value, errors);
  }
  inspectJsonValue(value, "snapshot", errors);
  try {
    if (
      JSON.stringify(value).length > SNAPSHOT_LIMITS.serializedCharacters
    ) {
      addError(
        errors,
        "snapshot",
        "limit_exceeded",
        "El snapshot excede el tamano serializado permitido.",
      );
    }
  } catch {
    addError(
      errors,
      "snapshot",
      "not_json_safe",
      "El snapshot no puede serializarse como JSON.",
    );
  }

  return {
    ok: errors.length === 0,
    errors: errors.slice(0, SNAPSHOT_LIMITS.diagnostics),
  };
}

export function validateSnapshot(value) {
  return validateSnapshotForVersion(value, SNAPSHOT_SCHEMA_VERSION);
}

export function validateSnapshotV2(value) {
  return validateSnapshotForVersion(value, V2_SNAPSHOT_SCHEMA_VERSION);
}

export function validateSnapshotV3(value) {
  return validateSnapshotForVersion(value, PREVIOUS_SNAPSHOT_SCHEMA_VERSION);
}

export function assertValidSnapshot(value) {
  const validation = validateSnapshot(value);
  if (!validation.ok) {
    throw makeError(
      "invalid_input",
      `Snapshot inválido: ${validation.errors[0]?.message ?? "estructura desconocida"}`,
      validation.errors,
    );
  }

  return value;
}

export function assertValidSnapshotV2(value) {
  const validation = validateSnapshotV2(value);
  if (!validation.ok) {
    throw makeError(
      "invalid_input",
      `Snapshot v2 invalido: ${validation.errors[0]?.message ?? "estructura desconocida"}`,
      validation.errors,
    );
  }

  return value;
}

export function assertValidSnapshotV3(value) {
  const validation = validateSnapshotV3(value);
  if (!validation.ok) {
    throw makeError(
      "invalid_input",
      `Snapshot v3 invalido: ${validation.errors[0]?.message ?? "estructura desconocida"}`,
      validation.errors,
    );
  }

  return value;
}

export function createEmptySnapshot() {
  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    profile: null,
    subjects: [],
    groups: [],
    units: [],
    classes: [],
    activities: [],
    materials: [],
    revisions: [],
    requests: [],
    activeRequestId: null,
    exportRecords: [],
    evaluations: [],
    attachments: [],
    evidence: [],
    evaluationResults: [],
    academicLinks: [],
  };
}

function migrateLegacySnapshot(legacy, options = {}) {
  if (
    !isRecord(legacy) ||
    legacy.stateVersion !== 1 ||
    !isRecord(legacy.context) ||
    !isNonemptyText(legacy.requestId)
  ) {
    throw makeError(
      "invalid_input",
      "El estado P0 no contiene la estructura mínima necesaria para migrar.",
    );
  }

  const attempts = Array.isArray(legacy.attempts) ? legacy.attempts : [];
  if (attempts.length > SNAPSHOT_LIMITS.attemptsPerRequest) {
    throw makeError(
      "limit_exceeded",
      `La solicitud legada excede ${SNAPSHOT_LIMITS.attemptsPerRequest} intentos.`,
    );
  }

  if (!attempts.every((attempt) => (
    isRecord(attempt) &&
    isIdentifier(attempt.attemptId) &&
    isNonemptyText(attempt.revision) &&
    P0_STATES.has(attempt.state)
  ))) {
    throw makeError("invalid_input", "La solicitud legada contiene intentos inválidos.");
  }

  const requestId = legacy.requestId.trim();
  const context = legacy.context;
  const reference = isRecord(context.reference) ? cloneJson(context.reference) : null;
  const createdAt =
    typeof options.now === "string" && options.now.length > 0
      ? options.now
      : new Date().toISOString();
  const profileId = `legacy-profile-${requestId}`.slice(
    0,
    SNAPSHOT_LIMITS.identifierLength,
  );
  const subjectId = isNonemptyText(context.field)
    ? `legacy-subject-${requestId}`.slice(0, SNAPSHOT_LIMITS.identifierLength)
    : null;
  const validAttempt = [...attempts]
    .reverse()
    .find((attempt) => attempt.state === "VALIDATED" && isRecord(attempt.proposal));
  const activityId = validAttempt
    ? `legacy-activity-${requestId}`.slice(0, SNAPSHOT_LIMITS.identifierLength)
    : null;
  const profile = {
    id: profileId,
    grade: Number.isInteger(context.grade) ? context.grade : null,
    phase: Number.isInteger(context.phase) ? context.phase : null,
    field: typeof context.field === "string" ? context.field : null,
    defaultMinutes:
      Number.isInteger(context.durationMinutes) ? context.durationMinutes : null,
    resources: Array.isArray(context.resources) ? cloneJson(context.resources) : [],
    preferences: Array.isArray(context.preferences) ? cloneJson(context.preferences) : [],
    origin: "legacy",
    confirmed: false,
  };
  const subjects =
    subjectId === null
      ? []
      : [{
          id: subjectId,
          name: profile.field,
          field: profile.field,
          color: "wine",
          createdAt,
        }];
  const revisions = attempts.map((attempt, index) => ({
    id: `legacy-revision-${index + 1}`,
    activityId,
    requestId,
    attemptId: attempt.attemptId,
    parentRevisionId: null,
    state: attempt.state,
    proposal: isRecord(attempt.proposal) ? cloneJson(attempt.proposal) : null,
    changes: [],
    createdAt,
  }));
  const activities = validAttempt
    ? [{
        id: activityId,
        title:
          isNonemptyText(validAttempt.proposal.title)
            ? validAttempt.proposal.title
            : "Actividad legada",
        objective:
          isNonemptyText(validAttempt.proposal.objective)
            ? validAttempt.proposal.objective
            : "",
        subjectId,
        referenceId:
          isNonemptyText(validAttempt.proposal.referenceId)
            ? validAttempt.proposal.referenceId
            : reference?.id ?? "",
        componentType: "lesson_activity",
        parameters: {},
        revisionIds: revisions.map((revision) => revision.id),
      }]
    : [];
  const request = {
    requestId,
    contextId:
      isNonemptyText(context.contextId)
        ? context.contextId
        : `legacy-context-${requestId}`,
    workflow:
      isNonemptyText(context.workflow)
        ? context.workflow
        : isNonemptyText(legacy.workflow)
          ? legacy.workflow
          : "lesson_activity",
    topic: isNonemptyText(context.topic) ? context.topic : "",
    phase: Number.isInteger(context.phase) ? context.phase : null,
    grade: Number.isInteger(context.grade) ? context.grade : null,
    field: typeof context.field === "string" ? context.field : "",
    durationMinutes:
      Number.isInteger(context.durationMinutes) ? context.durationMinutes : null,
    resources: Array.isArray(context.resources) ? cloneJson(context.resources) : [],
    preferences: Array.isArray(context.preferences) ? cloneJson(context.preferences) : [],
    reference,
    revision: "r0",
    parentRequestId: null,
    classId: null,
    activityId,
    requestText:
      typeof legacy.requestText === "string"
        ? legacy.requestText
        : typeof context.requestText === "string"
          ? context.requestText
          : "",
    confirmed: false,
    createdAt,
    state: "REQUESTED",
    errors: [],
    warnings: [],
    attempts: cloneJson(attempts),
    readOnly: true,
    acceptsAgentResponses: false,
    legacyEvidence: {
      source: "aulion.p0",
      stateVersion: 1,
      revision: typeof legacy.revision === "string" ? legacy.revision : null,
      state: typeof legacy.state === "string" ? legacy.state : null,
      approvedRevision:
        typeof legacy.approvedRevision === "string"
          ? legacy.approvedRevision
          : null,
      exportedRevision:
        typeof legacy.exportedRevision === "string"
          ? legacy.exportedRevision
          : null,
    },
  };

  const snapshot = {
    schemaVersion: V2_SNAPSHOT_SCHEMA_VERSION,
    profile,
    subjects,
    groups: [],
    units: [],
    classes: [],
    activities,
    materials: [],
    revisions,
    requests: [request],
    activeRequestId: requestId,
    exportRecords: [],
  };

  assertValidSnapshotV2(snapshot);
  return snapshot;
}

export { migrateLegacySnapshot };

function levelForMigration(profile, grade) {
  if (
    Array.isArray(profile?.levels) &&
    profile.levels.some((level) => EDUCATION_LEVELS.includes(level))
  ) {
    return profile.levels.find((level) => EDUCATION_LEVELS.includes(level));
  }
  return Number.isInteger(grade) && grade >= 1 && grade <= 6
    ? "primary"
    : null;
}

function migrateProfileV2(profile, now) {
  if (profile === null || profile === undefined) return null;
  const confirmed = profile.confirmed === true;
  const legacyGrade = Number.isInteger(profile.grade) ? profile.grade : null;
  const grade = confirmed ? legacyGrade : null;
  const inferredLevel = confirmed
    ? levelForMigration(profile, grade)
    : null;
  const levels = confirmed && Array.isArray(profile.levels)
    ? [...new Set(profile.levels.filter((level) => EDUCATION_LEVELS.includes(level)))]
    : inferredLevel
      ? [inferredLevel]
      : [];
  if (levels.length === 0 && inferredLevel) levels.push(inferredLevel);
  const organizationMode = ORGANIZATION_MODES.includes(profile.organizationMode)
    ? profile.organizationMode
    : levels.length > 1
      ? "balanced"
      : levels[0] === "high_school"
        ? "subjects_first"
        : levels[0] === "preschool" || levels[0] === "primary"
          ? "groups_first"
          : "balanced";
  const academicStructure = Array.isArray(profile.academicStructure)
    && confirmed
    ? cloneJson(profile.academicStructure)
        .filter(
          (item) =>
            isRecord(item) &&
            EDUCATION_LEVELS.includes(item.level) &&
            Array.isArray(item.stages),
        )
        .map((item) => ({
          level: item.level,
          stages: item.stages
            .filter((stage) => typeof stage === "string")
            .map((stage) => stage.slice(0, 60))
            .slice(0, 20),
        }))
    : [];
  if (
    academicStructure.length === 0 &&
    grade !== null &&
    inferredLevel !== null
  ) {
    academicStructure.push({
      level: inferredLevel,
      stages: [
        inferredLevel === "high_school"
          ? `Semestre ${grade}`
          : `Grado ${grade}`,
      ],
    });
  }
  return {
    ...cloneJson(profile),
    version: SNAPSHOT_SCHEMA_VERSION,
    grade,
    phase: confirmed && Number.isInteger(profile.phase) ? profile.phase : null,
    ...(confirmed
      ? {}
      : {
          legacyGrade,
          legacyLevels: Array.isArray(profile.levels)
            ? cloneJson(profile.levels)
            : [],
        }),
    levels,
    organizationMode,
    academicStructure,
    pedagogicalPreferences: Array.isArray(profile.pedagogicalPreferences)
      ? cloneJson(profile.pedagogicalPreferences)
      : [],
    outputPreferences: Array.isArray(profile.outputPreferences)
      ? cloneJson(profile.outputPreferences)
      : [],
    editable: profile.editable !== false,
    updatedAt:
      typeof profile.updatedAt === "string" && profile.updatedAt.length > 0
        ? profile.updatedAt
        : now,
  };
}

function deriveAcademicLinks(classes, now) {
  const pairs = new Set();
  const links = [];
  for (const classItem of Array.isArray(classes) ? classes : []) {
    if (
      !isRecord(classItem) ||
      !isIdentifier(classItem.subjectId) ||
      !Array.isArray(classItem.groupIds)
    ) {
      continue;
    }
    for (const groupId of classItem.groupIds.filter(isIdentifier)) {
      const key = `${classItem.subjectId}\u0000${groupId}`;
      if (pairs.has(key)) continue;
      pairs.add(key);
      links.push({
        id: `link-migrated-${links.length + 1}`,
        subjectId: classItem.subjectId,
        groupId,
        state: "active",
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      });
    }
  }
  return links;
}

function deriveEvaluationDeliveries(evaluations, evidence, now) {
  return evaluations.map((evaluation) => {
    const related = evidence.filter(
      (item) => item?.evaluationId === evaluation.id,
    );
    const deliveries = Array.isArray(evaluation.deliveries) &&
      evaluation.deliveries.length > 0
      ? cloneJson(evaluation.deliveries)
      : related.map((item, index) => ({
          id: item.deliveryId || `delivery-migrated-${index + 1}`,
          label: `Grupo heredado ${String(index + 1).padStart(2, "0")}`,
          pageEvidenceIds: [item.id],
          state: "review_required",
          groupingSource: "inherited",
          groupingConfirmed: false,
          createdAt: now,
          updatedAt: now,
        }));
    return {
      ...evaluation,
      criteriaText:
        typeof evaluation.criteriaText === "string"
          ? evaluation.criteriaText
          : "",
      criteriaAttachments: Array.isArray(evaluation.criteriaAttachments)
        ? evaluation.criteriaAttachments.filter(isIdentifier).slice(0, 20)
        : [],
      criteriaConfirmed: evaluation.criteriaConfirmed === true,
      deliveries,
    };
  });
}

export function migrateV3Snapshot(snapshot, options = {}) {
  assertValidSnapshotV3(snapshot);
  const now =
    typeof options.now === "string" && options.now.length > 0
      ? options.now
      : new Date().toISOString();
  const evidence = (Array.isArray(snapshot.evidence) ? snapshot.evidence : [])
    .map((item, index) => ({
      ...cloneJson(item),
      deliveryId: isIdentifier(item.deliveryId)
        ? item.deliveryId
        : `delivery-migrated-${index + 1}`,
    }));
  const migrated = {
    ...cloneJson(snapshot),
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    profile: isRecord(snapshot.profile)
      ? {
          ...cloneJson(snapshot.profile),
          version: SNAPSHOT_SCHEMA_VERSION,
        }
      : null,
    requests: (snapshot.requests ?? []).map((request) => {
      const selectedClass = request.classId
        ? snapshot.classes.find((item) => item.id === request.classId)
        : null;
      const subjectId = isIdentifier(request.subjectId)
        ? request.subjectId
        : selectedClass?.subjectId ?? null;
      const groupIds = Array.isArray(request.groupIds)
        ? request.groupIds.filter(isIdentifier).slice(0, 20)
        : Array.isArray(selectedClass?.groupIds)
          ? selectedClass.groupIds.filter(isIdentifier).slice(0, 20)
          : [];
      const reference = isRecord(request.reference)
        ? cloneJson(request.reference)
        : null;
      const explicitContext = Boolean(
        request.classId ||
        request.activityId ||
        subjectId ||
        groupIds.length > 0 ||
        request.unitId,
      );
      return {
        ...cloneJson(request),
        recordVersion: SNAPSHOT_SCHEMA_VERSION,
        objective:
          typeof request.objective === "string" && request.objective.trim()
            ? request.objective
            : request.requestText || request.topic || "",
        includeActivity:
          typeof request.includeActivity === "boolean"
            ? request.includeActivity
            : true,
        level: EDUCATION_LEVELS.includes(request.level)
          ? request.level
          : selectedClass?.level ?? null,
        subjectId,
        groupIds,
        unitId: isIdentifier(request.unitId)
          ? request.unitId
          : selectedClass?.unitId ?? null,
        explicitContext:
          typeof request.explicitContext === "boolean"
            ? request.explicitContext
            : explicitContext,
        contextConfirmed:
          typeof request.contextConfirmed === "boolean"
            ? request.contextConfirmed
            : explicitContext,
        alignmentStatus: reference
          ? "verified"
          : "unverified_requires_review",
      };
    }),
    evaluations: deriveEvaluationDeliveries(
      snapshot.evaluations ?? [],
      evidence,
      now,
    ),
    evidence,
    evaluationResults: (snapshot.evaluationResults ?? []).map((result, index) => {
      const relatedDeliveries = new Set(
        (result.evidenceIds ?? [])
          .map((id) => evidence.find((item) => item.id === id)?.deliveryId)
          .filter(Boolean),
      );
      return {
        ...cloneJson(result),
        deliveryId: relatedDeliveries.size === 1
          ? [...relatedDeliveries][0]
          : `delivery-legacy-result-${index + 1}`,
      };
    }),
    attachments: (snapshot.attachments ?? []).map((attachment) => ({
      ...cloneJson(attachment),
      role: attachment.role === "criteria" ? "criteria" : "evidence",
    })),
    academicLinks: deriveAcademicLinks(snapshot.classes ?? [], now),
  };
  assertValidSnapshot(migrated);
  return migrated;
}

function migrateV2Snapshot(snapshot, options = {}) {
  assertValidSnapshotV2(snapshot);
  const now =
    typeof options.now === "string" && options.now.length > 0
      ? options.now
      : new Date().toISOString();
  const profile = migrateProfileV2(snapshot.profile, now);
  const classes = cloneJson(snapshot.classes);
  const requests = snapshot.requests.map((request) => {
    const selectedClass = request.classId
      ? classes.find((item) => item.id === request.classId)
      : null;
    const subjectId = isIdentifier(request.subjectId)
      ? request.subjectId
      : selectedClass?.subjectId ?? null;
    const groupIds = Array.isArray(request.groupIds)
      ? request.groupIds.filter(isIdentifier).slice(0, 20)
      : Array.isArray(selectedClass?.groupIds)
        ? selectedClass.groupIds.filter(isIdentifier).slice(0, 20)
        : [];
    const grade = Number.isInteger(request.grade)
      ? request.grade
      : profile?.grade ?? null;
    const level = EDUCATION_LEVELS.includes(request.level)
      ? request.level
      : levelForMigration(profile, grade);
    const reference = isRecord(request.reference)
      ? cloneJson(request.reference)
      : null;
    return {
      ...cloneJson(request),
      recordVersion: SNAPSHOT_SCHEMA_VERSION,
      objective:
        typeof request.objective === "string" && request.objective.trim()
          ? request.objective
          : typeof request.requestText === "string" && request.requestText.trim()
            ? request.requestText
            : request.topic || "",
      includeActivity:
        typeof request.includeActivity === "boolean"
          ? request.includeActivity
          : true,
      level,
      subjectId,
      groupIds,
      unitId: isIdentifier(request.unitId)
        ? request.unitId
        : selectedClass?.unitId ?? null,
      explicitContext: Boolean(
        request.classId ||
        request.activityId ||
        subjectId ||
        groupIds.length > 0 ||
        request.unitId,
      ),
      contextConfirmed: Boolean(
        request.classId ||
        request.activityId ||
        subjectId ||
        groupIds.length > 0 ||
        request.unitId,
      ),
      alignmentStatus: reference
        ? "verified"
        : "unverified_requires_review",
    };
  });
  const migrated = {
    ...cloneJson(snapshot),
    schemaVersion: PREVIOUS_SNAPSHOT_SCHEMA_VERSION,
    profile,
    requests,
    evaluations: [],
    attachments: [],
    evidence: [],
    evaluationResults: [],
  };
  return migrateV3Snapshot(migrated, { now });
}

export { migrateV2Snapshot };

export function createStorageApi(client = getDefaultClient(), options = {}) {
  assertClient(client);

  let writeTail = Promise.resolve();
  let currentRequestId = null;
  const legacyCompatibility = options.legacyCompatibility !== false;
  const writeTimeoutMs =
    Number.isInteger(options.writeTimeoutMs) && options.writeTimeoutMs > 0
      ? options.writeTimeoutMs
      : DEFAULT_WRITE_TIMEOUT_MS;
  const confirmTimeoutMs =
    Number.isInteger(options.confirmTimeoutMs) && options.confirmTimeoutMs > 0
      ? options.confirmTimeoutMs
      : DEFAULT_CONFIRM_TIMEOUT_MS;
  const now = typeof options.now === "function" ? options.now : () => new Date().toISOString();

  async function writeValue(key, value, label) {
    const write = client.storage.set(key, value);
    try {
      await withTimeout(write, writeTimeoutMs, label);
      return;
    } catch (error) {
      if (error?.message?.startsWith(`${label} did not settle`)) {
        const observed = await withTimeout(
          client.storage.get(key),
          confirmTimeoutMs,
          `${label} confirmation`,
        );
        if (sameStoredValue(observed, value)) {
          return;
        }
      }
      throw error;
    }
  }

  async function readValue(key, label) {
    return withTimeout(client.storage.get(key), confirmTimeoutMs, label);
  }

  function assertValidRecoveryValue(value) {
    const errors = [];
    inspectJsonValue(value, "recovery", errors);
    if (errors.length > 0) {
      throw makeError(
        "invalid_input",
        "El valor de recuperación debe ser JSON seguro.",
        errors.slice(0, SNAPSHOT_LIMITS.diagnostics),
      );
    }
  }

  async function saveRecovery(value) {
    if (value === undefined) {
      throw new TypeError("recovery value must not be undefined");
    }

    assertValidRecoveryValue(value);
    await writeValue(RECOVERY_KEY, cloneJson(value), "storage.set recovery");
  }

  async function archiveRecovery(reason, previous, details = {}) {
    const existing = await readValue(RECOVERY_KEY, "storage.get recovery");

    const priorEntries =
      isRecord(existing) && Array.isArray(existing.entries)
        ? cloneJson(existing.entries)
        : existing === null || existing === undefined
          ? []
          : [cloneJson(existing)];
    const record = {
      reason,
      previous: cloneJson(previous),
      details: cloneJson(details),
      createdAt: now(),
    };
    const archive = {
      schemaVersion: 1,
      ...record,
      entries: [...priorEntries, record],
    };

    await saveRecovery(archive);
    return archive;
  }

  async function persistSnapshot(state) {
    if (legacyCompatibility && !Object.hasOwn(state, "schemaVersion")) {
      const errors = [];
      inspectJsonValue(state, "legacy_state", errors);
      if (errors.length > 0) {
        throw makeError(
          "invalid_input",
          "El estado P0 transitorio debe ser JSON seguro.",
          errors.slice(0, SNAPSHOT_LIMITS.diagnostics),
        );
      }

      const stored = cloneJson(state);
      await writeValue(STORAGE_KEY, stored, "storage.set");
      return stored;
    }

    assertValidSnapshot(state);
    const stored = cloneJson(state);
    await writeValue(STORAGE_KEY, stored, "storage.set");
    return stored;
  }

  async function loadState() {
    const stored = await readValue(STORAGE_KEY, "storage.get");

    if (stored === null || stored === undefined) {
      const empty = createEmptySnapshot();
      await persistSnapshot(empty);
      return cloneJson(empty);
    }

    if (stored?.schemaVersion === SNAPSHOT_SCHEMA_VERSION) {
      const validation = validateSnapshot(stored);
      if (validation.ok) {
        return cloneJson(stored);
      }

      await archiveRecovery("invalid_snapshot", stored, {
        errors: validation.errors,
      });
      const empty = createEmptySnapshot();
      await persistSnapshot(empty);
      return empty;
    }

    if (stored?.schemaVersion === PREVIOUS_SNAPSHOT_SCHEMA_VERSION) {
      try {
        const migrated = migrateV3Snapshot(stored, { now: now() });
        await archiveRecovery("v3_migration", stored, {
          from: "schemaVersion:3",
          to: `schemaVersion:${SNAPSHOT_SCHEMA_VERSION}`,
        });
        await persistSnapshot(migrated);
        return migrated;
      } catch (error) {
        await archiveRecovery("invalid_snapshot", stored, {
          errors: error?.details ?? [{
            field: "snapshot",
            code: error?.code ?? "invalid_input",
            message: error?.message ?? "Migracion v3 fallida.",
          }],
        });
        const empty = createEmptySnapshot();
        await persistSnapshot(empty);
        return empty;
      }
    }

    if (stored?.schemaVersion === V2_SNAPSHOT_SCHEMA_VERSION) {
      try {
        const migrated = migrateV2Snapshot(stored, { now: now() });
        await archiveRecovery("v2_migration", stored, {
          from: "schemaVersion:2",
          to: `schemaVersion:${SNAPSHOT_SCHEMA_VERSION}`,
        });
        await persistSnapshot(migrated);
        return migrated;
      } catch (error) {
        await archiveRecovery("invalid_snapshot", stored, {
          errors: error?.details ?? [{
            field: "snapshot",
            code: error?.code ?? "invalid_input",
            message: error?.message ?? "Migracion v2 fallida.",
          }],
        });
        const empty = createEmptySnapshot();
        await persistSnapshot(empty);
        return empty;
      }
    }

    if (stored?.stateVersion === 1) {
      try {
        const v2 = migrateLegacySnapshot(stored, { now: now() });
        const migrated = migrateV2Snapshot(v2, { now: now() });
        await archiveRecovery("legacy_migration", stored, {
          from: "stateVersion:1",
          to: `schemaVersion:${SNAPSHOT_SCHEMA_VERSION}`,
        });
        await persistSnapshot(migrated);
        return migrated;
      } catch (error) {
        if (legacyCompatibility) {
          return cloneJson(stored);
        }

        await archiveRecovery("invalid_legacy_snapshot", stored, {
          errors: error?.details ?? [{
            field: "snapshot",
            code: error?.code ?? "invalid_input",
            message: error?.message ?? "Migración fallida.",
          }],
        });
        const empty = createEmptySnapshot();
        await persistSnapshot(empty);
        return empty;
      }
    }

    if (legacyCompatibility && isRecord(stored)) {
      return cloneJson(stored);
    }

    await archiveRecovery("invalid_snapshot", stored, {
      errors: [{
        field: "schemaVersion",
        code: "unsupported_version",
        message: "El valor almacenado no usa un snapshot admitido.",
      }],
    });
    const empty = createEmptySnapshot();
    await persistSnapshot(empty);
    return empty;
  }

  function findRequest(state, requestId) {
    if (!isRecord(state) || !Array.isArray(state.requests)) {
      throw makeError("not_found", "El snapshot no contiene solicitudes.");
    }

    const resolvedRequestId = requestId ?? state.activeRequestId;
    if (!isIdentifier(resolvedRequestId)) {
      throw makeError("not_found", "No hay una solicitud activa válida.");
    }

    const request = state.requests.find(
      (candidate) => candidate?.requestId === resolvedRequestId,
    );
    if (!request) {
      throw makeError("not_found", `No existe la solicitud ${resolvedRequestId}.`);
    }

    return request;
  }

  function assertExpectedRevision(state, control) {
    if (!control || control.expectedRevision === undefined) {
      return;
    }

    const request = findRequest(state, control.requestId);
    if (request.revision !== control.expectedRevision) {
      throw makeError(
        "stale_revision",
        `La revisión esperada ${control.expectedRevision} no es la vigente.`,
        {
          requestId: request.requestId,
          expectedRevision: control.expectedRevision,
          currentRevision: request.revision,
        },
      );
    }
  }

  function validateWriteControl(control) {
    if (control === undefined) {
      return {};
    }

    if (!isRecord(control)) {
      throw new TypeError("write control must be an object");
    }

    if (
      control.expectedRevision !== undefined &&
      !isNonemptyText(control.expectedRevision)
    ) {
      throw makeError("invalid_input", "expectedRevision debe ser texto no vacío.");
    }

    if (control.requestId !== undefined && !isIdentifier(control.requestId)) {
      throw makeError("invalid_input", "requestId no es un token válido.");
    }

    return control;
  }

  function withWriteQueue(task, control) {
    if (typeof task !== "function") {
      throw new TypeError("task must be a function");
    }

    const writeControl = validateWriteControl(control);
    const run = writeTail.then(async () => {
      if (writeControl.expectedRevision === undefined) {
        return task();
      }

      const current = await loadState();
      assertExpectedRevision(current, writeControl);
      return task(current);
    });
    writeTail = run.then(
      () => undefined,
      () => undefined,
    );

    return run;
  }

  async function saveState(state, control) {
    if (state === undefined) {
      throw new TypeError("state must not be undefined");
    }

    const writeControl = validateWriteControl(control);
    const performWrite = async () => {
      if (writeControl.expectedRevision !== undefined) {
        const current = await loadState();
        assertExpectedRevision(current, writeControl);
      }
      await persistSnapshot(state);
    };

    if (writeControl.expectedRevision === undefined) {
      await performWrite();
      return;
    }

    await withWriteQueue(performWrite);
  }

  async function commitState(mutator, control) {
    if (typeof mutator !== "function") {
      throw new TypeError("mutator must be a function");
    }

    const writeControl = validateWriteControl(control);
    const queueControl = { ...writeControl };
    if (queueControl.requestId === undefined && currentRequestId !== null) {
      queueControl.requestId = currentRequestId;
    }

    return withWriteQueue(async (current) => {
      const base = current === undefined ? await loadState() : current;
      const next = await mutator(cloneJson(base));
      await persistSnapshot(next);
      return next;
    }, queueControl);
  }

  async function loadRecovery() {
    return readValue(RECOVERY_KEY, "storage.get recovery");
  }

  function setCurrentRequestId(requestId) {
    if (requestId !== null && !isIdentifier(requestId)) {
      throw makeError("invalid_input", "requestId no es un token válido.");
    }
    currentRequestId = requestId;
  }

  return Object.freeze({
    loadState,
    saveState,
    commitState,
    loadRecovery,
    saveRecovery,
    withWriteQueue,
    setCurrentRequestId,
  });
}

let defaultStorage = null;

function getDefaultStorage() {
  if (defaultStorage === null) {
    defaultStorage = createStorageApi(getDefaultClient());
  }

  return defaultStorage;
}

export function loadState() {
  return getDefaultStorage().loadState();
}

export function saveState(state, control) {
  return getDefaultStorage().saveState(state, control);
}

export function withWriteQueue(task, control) {
  return getDefaultStorage().withWriteQueue(task, control);
}
