import curriculum from "./knowledge/curriculum.json" with { type: "json" };

import {
  approveProposal,
  createAdaptedProposal,
  createInitialState,
  submitProposal,
  transitionToExported,
} from "./js/core.js";
import {
  R6_SCHEMA_VERSION,
  createActivity,
  createAttachment,
  createChildRequest,
  createClass,
  createDefaultProfile,
  createEvaluation,
  createEvaluationResult,
  createEvidence,
  createGroup,
  createRequest,
  createSubject,
  createUnit,
  linkActivityToClass,
  linkSubjectGroup,
  reviewEvaluationResult,
  transitionAttachmentStatus,
  unlinkSubjectGroup,
  updateTeacherProfile,
} from "./js/domain.js";
import { createDeskaAdapter } from "./js/deska-adapter.js";
import { createStorageApi } from "./js/storage.js";
import { prepareAgentOffer } from "./js/agent.js";
import { prepareActivity, stableStringify } from "./js/activity-engine.js";
import {
  aggregateEvaluationResults,
  applyTeacherReview,
  calculateProvisionalScore,
  renderEvaluationResultsCsv,
} from "./js/evaluation-engine.js";
import { createFileLifecycle } from "./js/file-lifecycle.js";
import {
  renderActivityHtml,
  renderAnswerKey,
  renderEvaluationPlan,
  renderLessonPlan,
  renderPrintableSheet,
} from "./js/export.js";
import { mount } from "./js/ui.js";

const REFERENCES = Object.freeze(curriculum.references ?? []);
const ACTIVITY_EXPORT_KINDS = Object.freeze(["activity", "worksheet", "key"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function makeError(code, message) {
  return Object.assign(new Error(message), { code });
}

function nextId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizedEntityName(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("es-MX")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function inferredGroupGrade(name, profile) {
  const match = String(name ?? "").match(/\b([1-6])\b/);
  return match
    ? Number(match[1])
    : profile.grade ??
      profile.grades?.[0] ??
      profile.semesters?.[0] ??
      1;
}

function syncProfileEntities(domain, profile) {
  let next = domain;
  const subjectNames = new Set(
    next.subjects.map((subject) => normalizedEntityName(subject.name)),
  );
  const subjectLevel = profile.levels?.length === 1
    ? profile.levels[0]
    : null;
  for (const name of Array.isArray(profile.subjectNames)
    ? profile.subjectNames
    : []) {
    const normalized = normalizedEntityName(name);
    if (!normalized || subjectNames.has(normalized)) continue;
    const created = createSubject(next, {
      name,
      level: subjectLevel,
    });
    if (!created.ok) {
      throw makeError(created.code, created.message);
    }
    next = created.domain;
    subjectNames.add(normalized);
  }

  const groupNames = new Set(
    next.groups.map((group) => normalizedEntityName(group.name)),
  );
  const groupLevel = profile.levels?.length === 1
    ? profile.levels[0]
    : null;
  for (const name of Array.isArray(profile.groupNames)
    ? profile.groupNames
    : []) {
    const normalized = normalizedEntityName(name);
    if (!normalized || groupNames.has(normalized)) continue;
    const created = createGroup(next, {
      name,
      level: groupLevel,
      grade: inferredGroupGrade(name, profile),
      stage: groupLevel === "high_school"
        ? `Semestre ${inferredGroupGrade(name, profile)}`
        : null,
    });
    if (!created.ok) {
      throw makeError(created.code, created.message);
    }
    next = created.domain;
    groupNames.add(normalized);
  }
  return next;
}

function normalizeWorkspace(value) {
  if (!isRecord(value) || value.schemaVersion !== R6_SCHEMA_VERSION) {
    throw makeError("failed", "El almacenamiento no produjo un snapshot R5 válido.");
  }

  return {
    schemaVersion: R6_SCHEMA_VERSION,
    profile: isRecord(value.profile) ? value.profile : createDefaultProfile(),
    subjects: Array.isArray(value.subjects) ? value.subjects : [],
    groups: Array.isArray(value.groups) ? value.groups : [],
    units: Array.isArray(value.units) ? value.units : [],
    classes: Array.isArray(value.classes) ? value.classes : [],
    activities: Array.isArray(value.activities) ? value.activities : [],
    materials: Array.isArray(value.materials) ? value.materials : [],
    revisions: Array.isArray(value.revisions) ? value.revisions : [],
    requests: Array.isArray(value.requests) ? value.requests : [],
    activeRequestId: typeof value.activeRequestId === "string"
      ? value.activeRequestId
      : null,
    exportRecords: Array.isArray(value.exportRecords) ? value.exportRecords : [],
    evaluations: Array.isArray(value.evaluations) ? value.evaluations : [],
    attachments: Array.isArray(value.attachments) ? value.attachments : [],
    evidence: Array.isArray(value.evidence) ? value.evidence : [],
    evaluationResults: Array.isArray(value.evaluationResults)
      ? value.evaluationResults
      : [],
    academicLinks: Array.isArray(value.academicLinks)
      ? value.academicLinks
      : [],
  };
}

function activeRequest(workspace) {
  if (!workspace.activeRequestId) return null;
  return workspace.requests.find(
    (request) => request.requestId === workspace.activeRequestId,
  ) ?? null;
}

function requestContext(request) {
  const reference = isRecord(request.reference)
    ? {
        ...request.reference,
        locator: formatReferenceLocator(request.reference.locator),
        sha256: typeof request.reference.sha256 === "string"
          ? request.reference.sha256
          : "",
      }
    : null;
  return {
    requestId: request.requestId,
    contextId: request.contextId,
    workflow: request.workflow,
    objective: request.objective,
    includeActivity: request.includeActivity,
    level: request.level,
    topic: request.topic,
    phase: request.phase,
    grade: request.grade,
    field: request.field,
    durationMinutes: request.durationMinutes,
    resources: request.resources,
    preferences: request.preferences,
    reference,
    revision: request.revision,
    parentRequestId: request.parentRequestId,
    classId: request.classId,
    subjectId: request.subjectId ?? null,
    groupIds: Array.isArray(request.groupIds) ? request.groupIds : [],
    unitId: request.unitId ?? null,
    activityId: request.activityId,
    alignmentStatus: request.alignmentStatus ?? (
      request.reference ? "verified" : "unverified_requires_review"
    ),
    evaluationId: request.evaluationId ?? null,
    evidenceIds: Array.isArray(request.evidenceIds) ? request.evidenceIds : [],
    evaluationPurpose: request.evaluationPurpose ?? null,
    explicitContext: request.explicitContext === true,
    contextConfirmed: request.contextConfirmed === true,
    confirmed: request.confirmed,
    requestText: request.requestText,
  };
}

function hostSafeContext(context) {
  const reference = isRecord(context.reference)
    ? {
        id: typeof context.reference.id === "string"
          ? context.reference.id
          : "",
        pdaText: typeof context.reference.pdaText === "string"
          ? context.reference.pdaText
          : "",
        locator: typeof context.reference.locator === "string"
          ? context.reference.locator
          : "",
        sha256: typeof context.reference.sha256 === "string"
          ? context.reference.sha256
          : "",
      }
    : { id: "", pdaText: "", locator: "", sha256: "" };
  return {
    requestId: typeof context.requestId === "string" ? context.requestId : "",
    contextId: typeof context.contextId === "string" ? context.contextId : "",
    workflow: typeof context.workflow === "string" ? context.workflow : "",
    objective: typeof context.objective === "string" ? context.objective : "",
    includeActivity: context.includeActivity !== false,
    level: context.level || "",
    topic: typeof context.topic === "string" ? context.topic : "",
    phase: Number.isInteger(context.phase) ? context.phase : 0,
    grade: Number.isInteger(context.grade) ? context.grade : 0,
    field: typeof context.field === "string" ? context.field : "",
    subjectId: context.subjectId || "",
    groupIds: Array.isArray(context.groupIds) ? context.groupIds : [],
    unitId: context.unitId || "",
    parentRequestId: context.parentRequestId || "",
    classId: context.classId || "",
    activityId: context.activityId || "",
    durationMinutes: Number.isInteger(context.durationMinutes)
      ? context.durationMinutes
      : 0,
    resources: Array.isArray(context.resources) ? context.resources : [],
    preferences: Array.isArray(context.preferences) ? context.preferences : [],
    reference,
    revision: typeof context.revision === "string" ? context.revision : "",
    alignmentStatus:
      context.alignmentStatus === "verified"
        ? "verified"
        : "unverified_requires_review",
    evaluationId: context.evaluationId || "",
    evidenceIds: Array.isArray(context.evidenceIds) ? context.evidenceIds : [],
    evaluationPurpose: context.evaluationPurpose || "",
    requestText: typeof context.requestText === "string"
      ? context.requestText
      : "",
    explicitContext: context.explicitContext === true,
    contextConfirmed: context.contextConfirmed === true,
  };
}

function formatReferenceLocator(locator) {
  if (typeof locator === "string") return locator;
  if (!isRecord(locator)) return "";
  const pdfPage = Number.isInteger(locator.pdfPage) ? `PDF p. ${locator.pdfPage}` : "";
  const printedPage = Number.isInteger(locator.printedPage)
    ? `impresa p. ${locator.printedPage}`
    : "";
  return [
    [pdfPage, printedPage].filter(Boolean).join(" / "),
    locator.column,
    locator.content,
  ].filter(Boolean).join(", ");
}

function workflowFor(request) {
  if (isRecord(request.workflowState)) {
    return request.workflowState;
  }

  const state = createInitialState(requestContext(request));
  return {
    ...state,
    revision: request.revision || "r0",
    state: request.state || "REQUESTED",
    attempts: Array.isArray(request.attempts) ? request.attempts : [],
    proposal: isRecord(request.proposal) ? request.proposal : null,
    errors: Array.isArray(request.errors) ? request.errors : [],
    warnings: Array.isArray(request.warnings) ? request.warnings : [],
  };
}

function findReference(topic, grade = null, level = null) {
  const normalized = String(topic ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const enrich = (item) => item
    ? {
        ...item,
        sha256: item.sha256 || curriculum.source?.sha256 || "",
      }
    : null;
  if (normalized.includes("fraccion") || normalized.includes("fracción")) {
    return enrich(REFERENCES.find(
      (item) =>
        item.id.includes("fracciones") &&
        (grade === null || item.grade === grade) &&
        (level === null || level === "primary") &&
        item.phase === 5,
    ) ?? null);
  }
  if (normalized.includes("decimal")) {
    return enrich(REFERENCES.find((item) => item.id.includes("decimales")));
  }
  return null;
}

function validateTypedComponent(proposal) {
  if (!proposal.componentType) return null;
  const prepared = prepareActivity({
    type: proposal.componentType,
    title: proposal.title,
    goal: proposal.objective,
    instructions: "Realiza la actividad y explica tu razonamiento.",
    parameters: proposal.componentParameters,
  });
  return prepared.ok ? null : prepared;
}

function filename(request, revision, suffix) {
  const safeRequest = request.requestId.replace(/[^a-z0-9_-]/gi, "-");
  const safeRevision = revision.replace(/[^a-z0-9_-]/gi, "-");
  return `aulion-${safeRequest}-${safeRevision}-${suffix}.html`;
}

function requestWorkflow(input) {
  const value = typeof input?.workflow === "string"
    ? input.workflow.trim()
    : "";
  if (
    value === "activity_generation" ||
    value === "activity_reuse" ||
    value === "lesson_plan" ||
    value === ""
  ) {
    return "lesson_activity";
  }
  if (value === "reinforce") return "reinforcement";
  if (value === "evaluate") return "evaluation";
  return value;
}

function createRequestWithWorkflow(
  workspace,
  input,
) {
  const result = createRequest(workspace, {
    ...input,
    workflow: requestWorkflow(input),
    confirmed: input?.confirmed !== false,
  });
  if (!result.ok) return result;

  const request = {
    ...result.request,
    proposal: null,
    workflowState: createInitialState(requestContext(result.request)),
  };
  return {
    ...result,
    request,
    domain: {
      ...result.domain,
      requests: result.domain.requests.map((item) =>
        item.requestId === request.requestId ? request : item,
      ),
    },
  };
}

function upsertValidActivity(workspace, request, workflowState, revision) {
  if (request.includeActivity === false) {
    return workspace;
  }
  const activityId = request.activityId || nextId("activity");
  const proposal = workflowState.proposal;
  const existing = workspace.activities.find((item) => item.id === activityId);
  const linkedClass = workspace.classes.find((item) => item.id === request.classId);
  const subjectId = linkedClass?.subjectId ?? request.subjectId ?? null;
  const revisionRecord = {
    id: nextId("revision"),
    activityId,
    requestId: request.requestId,
    attemptId: revision.attemptId,
    parentRevisionId: request.parentRequestId
      ? workspace.revisions.find((item) => item.requestId === request.parentRequestId)?.id ?? null
      : null,
    state: "VALIDATED",
    proposal: structuredClone(proposal),
    changes: request.parentRequestId
      ? { durationMinutes: request.durationMinutes, adapted: true }
      : {},
    createdAt: new Date().toISOString(),
  };
  const nextActivities = existing
    ? workspace.activities.map((item) =>
        item.id === activityId
          ? {
              ...item,
              title: proposal.title,
              objective: proposal.objective,
              referenceId: proposal.referenceId,
              componentType: proposal.componentType || item.componentType,
              parameters: isRecord(proposal.componentParameters)
                ? proposal.componentParameters
                : item.parameters,
              revisionIds: [...item.revisionIds, revisionRecord.id],
            }
          : item,
      )
    : [
        ...workspace.activities,
        {
          id: activityId,
          title: proposal.title,
          objective: proposal.objective,
          subjectId,
          referenceId: proposal.referenceId,
          componentType: proposal.componentType || "assessment",
          parameters: isRecord(proposal.componentParameters)
            ? proposal.componentParameters
            : {},
          revisionIds: [revisionRecord.id],
          createdAt: new Date().toISOString(),
        },
      ];

  return {
    ...workspace,
    requests: workspace.requests.map((item) =>
      item.requestId === request.requestId
        ? { ...item, activityId }
        : item,
    ),
    classes: workspace.classes.map((item) =>
      item.id === request.classId && !item.activityIds.includes(activityId)
        ? { ...item, activityIds: [...item.activityIds, activityId] }
        : item,
    ),
    activities: nextActivities,
    revisions: [...workspace.revisions, revisionRecord],
  };
}

function reviewStateFromAgent(value) {
  if (value === undefined || value === null || value === "") {
    return "provisional";
  }
  const normalized = typeof value === "string"
    ? value.trim().toLowerCase()
    : "";
  if (normalized === "needs_review" || normalized === "review_required") {
    return "needs_review";
  }
  if (normalized === "provisional") {
    return "provisional";
  }
  if (normalized === "reviewed" || normalized === "approved") {
    return "provisional";
  }
  return null;
}

function parseWireJson(value, fallback) {
  if (typeof value !== "string" || value.trim() === "") {
    return fallback;
  }
  try {
    return JSON.parse(value);
  } catch {
    throw makeError("invalid_input", "El campo JSON de transporte no es válido.");
  }
}

function wireIdList(value) {
  return typeof value === "string"
    ? [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))]
    : [];
}

function normalizeWireDeliveryResult(value) {
  if (!isRecord(value)) return null;
  const items = Array.isArray(value.items)
    ? value.items
    : parseWireJson(value.itemsJson, []);
  const procedures = Array.isArray(value.procedures)
    ? value.procedures
    : parseWireJson(value.proceduresJson, []);
  const ambiguousSegments = Array.isArray(value.ambiguousSegments)
    ? value.ambiguousSegments
    : parseWireJson(value.ambiguousSegmentsJson, []);
  const criteriaScores = Array.isArray(value.criteriaScores)
    ? value.criteriaScores
    : parseWireJson(value.criteriaScoresJson, []);
  const evidenceIds = Array.isArray(value.evidenceIds)
    ? value.evidenceIds
    : wireIdList(value.evidenceIdsText);
  if (
    !Array.isArray(items) ||
    items.some((item) => !isRecord(item)) ||
    !Array.isArray(procedures) ||
    !Array.isArray(ambiguousSegments) ||
    !Array.isArray(criteriaScores) ||
    criteriaScores.some((item) => !isRecord(item))
  ) {
    throw makeError(
      "invalid_input",
      "Los datos JSON de la entrega no tienen la forma esperada.",
    );
  }
  return {
    ...value,
    evidenceIds,
    items,
    procedures,
    ambiguousSegments,
    criteriaScores,
  };
}

function toWireItem(item) {
  const source = isRecord(item) ? item : {};
  const wire = {
    id: typeof source.id === "string" ? source.id : "",
    prompt: typeof source.prompt === "string" ? source.prompt : "",
    response:
      typeof source.response === "string"
        ? source.response
        : typeof source.answer === "string"
          ? source.answer
          : "",
    expected:
      typeof source.expected === "string"
        ? source.expected
        : typeof source.correctAnswer === "string"
          ? source.correctAnswer
          : "",
    kind: typeof source.kind === "string" ? source.kind : "objective",
    status: typeof source.status === "string" ? source.status : "not_evaluated",
    maxScore: Number.isFinite(source.maxScore) ? source.maxScore : 0,
    procedure: Array.isArray(source.procedure)
      ? source.procedure.join("\n")
      : typeof source.procedure === "string"
        ? source.procedure
        : "",
    ambiguousReason:
      typeof source.ambiguousReason === "string"
        ? source.ambiguousReason
        : "",
    errorCode:
      typeof source.errorCode === "string" ? source.errorCode : "",
    feedback: typeof source.feedback === "string" ? source.feedback : "",
  };
  if (
    typeof source.awardedScore === "number" &&
    Number.isFinite(source.awardedScore)
  ) {
    wire.awardedScore = source.awardedScore;
  }
  return wire;
}

function toWireCriteriaScore(item) {
  const source = isRecord(item) ? item : {};
  return {
    criterionId:
      typeof source.criterionId === "string" ? source.criterionId : "",
    score: Number.isFinite(source.score) ? source.score : 0,
    maxScore:
      typeof source.maxScore === "number" && Number.isFinite(source.maxScore)
        ? source.maxScore
        : 0,
    evidence: typeof source.evidence === "string" ? source.evidence : "",
    feedback: typeof source.feedback === "string" ? source.feedback : "",
    status: typeof source.status === "string" ? source.status : "pending",
  };
}

function normalizeSubmitInput(input) {
  if (!isRecord(input)) return input;
  const normalized = { ...input };
  if (
    !isRecord(input.componentParameters) &&
    input.componentParametersJson !== undefined
  ) {
    const componentParameters = parseWireJson(
      input.componentParametersJson,
      {},
    );
    if (!isRecord(componentParameters)) {
      throw makeError(
        "invalid_input",
        "componentParametersJson debe contener un objeto JSON.",
      );
    }
    normalized.componentParameters = componentParameters;
  }
  if (Array.isArray(input.items)) {
    normalized.items = input.items.map((item) => {
      if (!isRecord(item) || typeof item.procedure !== "string") {
        return item;
      }
      return {
        ...item,
        procedure: item.procedure.split(/\r?\n/).filter(Boolean),
      };
    });
  }
  if (Array.isArray(input.deliveryResults)) {
    normalized.deliveryResults = input.deliveryResults
      .map(normalizeWireDeliveryResult)
      .filter(Boolean);
  }
  return normalized;
}

function isEvaluationRequest(request) {
  return Boolean(
    request &&
    request.evaluationId &&
    request.workflow === "photo_evaluation",
  );
}

function filterWorkspaceView(workspace, uiState) {
  const query = uiState.search.trim().toLowerCase();
  const navigationContext = isRecord(uiState.navigationContext)
    ? uiState.navigationContext
    : {};
  const contextualSubjectId = typeof navigationContext.subjectId === "string"
    ? navigationContext.subjectId
    : "";
  const contextualGroupId = typeof navigationContext.groupId === "string"
    ? navigationContext.groupId
    : "";
  const activityMatchesGroup = (activityId) => (
    !contextualGroupId ||
    workspace.requests.some(
      (request) =>
        request.activityId === activityId &&
        Array.isArray(request.groupIds) &&
        request.groupIds.includes(contextualGroupId),
    ) ||
    workspace.classes.some(
      (classItem) =>
        Array.isArray(classItem.activityIds) &&
        classItem.activityIds.includes(activityId) &&
        Array.isArray(classItem.groupIds) &&
        classItem.groupIds.includes(contextualGroupId),
    )
  );
  const contains = (...values) =>
    !query || values.some((value) => String(value ?? "").toLowerCase().includes(query));
  const filters = isRecord(uiState.filters) ? uiState.filters : {};
  const activityTitle = (activityId) =>
    workspace.activities.find((item) => item.id === activityId)?.title ?? "";
  return {
    ...workspace,
    subjects: workspace.subjects.filter((item) =>
      contains(item.name, item.field)
      && (
        !contextualGroupId ||
        workspace.academicLinks.some(
          (link) =>
            link.state === "active" &&
            link.subjectId === item.id &&
            link.groupId === contextualGroupId,
        )
      ),
    ),
    groups: workspace.groups.filter((item) =>
      contains(item.name, item.grade)
      && (
        !contextualSubjectId ||
        workspace.academicLinks.some(
          (link) =>
            link.state === "active" &&
            link.subjectId === contextualSubjectId &&
            link.groupId === item.id,
        )
      ),
    ),
    classes: workspace.classes.filter((item) =>
      contains(item.title, item.state, item.subjectId)
      && (!filters.subjectId || item.subjectId === filters.subjectId)
      && (!filters.state || item.state === filters.state)
      && (!contextualSubjectId || item.subjectId === contextualSubjectId)
      && (
        !contextualGroupId ||
        item.groupIds.includes(contextualGroupId)
      ),
    ),
    activities: workspace.activities.filter((item) =>
      contains(item.title, item.objective, item.componentType)
      && (!filters.subjectId || item.subjectId === filters.subjectId)
      && (!filters.type || item.componentType === filters.type)
      && (!contextualSubjectId || item.subjectId === contextualSubjectId)
      && activityMatchesGroup(item.id),
    ),
    materials: workspace.materials.filter((item) =>
      contains(
        item.kind,
        item.state,
        item.revision,
        activityTitle(item.activityId),
      )
      && (!filters.kind || item.kind === filters.kind)
      && (!filters.state || item.state === filters.state)
      && (
        !contextualSubjectId ||
        workspace.activities.find((activity) => activity.id === item.activityId)
          ?.subjectId === contextualSubjectId
      )
      && (
        activityMatchesGroup(item.activityId) ||
        workspace.requests.some(
          (request) =>
            request.requestId === item.requestId &&
            Array.isArray(request.groupIds) &&
            request.groupIds.includes(contextualGroupId),
        )
      ),
    ),
    evaluations: workspace.evaluations.filter((item) =>
      (!contextualSubjectId || item.context?.subjectId === contextualSubjectId)
      && (
        !contextualGroupId ||
        item.context?.groupIds?.includes(contextualGroupId)
      ),
    ),
    evidence: workspace.evidence.filter((item) => {
      if (!contextualSubjectId && !contextualGroupId) return true;
      const evaluation = workspace.evaluations.find(
        (candidate) => candidate.id === item.evaluationId,
      );
      return (
        (!contextualSubjectId || evaluation?.context?.subjectId === contextualSubjectId)
        && (
          !contextualGroupId ||
          evaluation?.context?.groupIds?.includes(contextualGroupId)
        )
      );
    }),
  };
}

function snapshotEnvelope(workspace, uiState) {
  const request = activeRequest(workspace);
  const workflow = request ? workflowFor(request) : null;
  const validation = workflow
    ? {
        state: workflow.state,
        revision: workflow.revision,
        errors: workflow.errors ?? [],
        warnings: workflow.warnings ?? [],
      }
    : {};

  return {
    snapshot: workspace,
    domain: filterWorkspaceView(workspace, uiState),
    selectedView: uiState.selectedView,
    selection: uiState.selection,
    filters: uiState.filters,
    search: uiState.search,
    navigationContext: uiState.navigationContext,
    busy: uiState.busy,
    request: request ? { text: request.requestText, revision: request.revision } : undefined,
    requestText: request?.requestText ?? "",
    context: workflow?.context,
    proposal: workflow?.proposal,
    proposalRevision: workflow?.proposalRevision,
    validation,
    errors: workflow?.errors ?? [],
    warnings: workflow?.warnings ?? [],
  };
}

export async function createAulionApp(deska, root, options = {}) {
  if (!deska || !root) {
    throw new TypeError("createAulionApp requires Deska and a root element");
  }

  const adapter = createDeskaAdapter(deska);
  const storage = createStorageApi(deska, {
    legacyCompatibility: false,
    ...options.storageOptions,
  });
  const makeEvidenceLifecycle = () => createFileLifecycle({
    putFile: typeof deska.files?.put === "function"
      ? (file) => adapter.putFile(file)
      : undefined,
    removeFile: typeof deska.files?.remove === "function"
      ? (fileId) => adapter.removeFile(fileId)
      : undefined,
    maxFiles: 10,
    maxBytes: 10 * 1024 * 1024,
  });
  let evidenceLifecycle = makeEvidenceLifecycle();
  const listeners = new Set();
  const uiState = {
    selectedView: "home",
    selection: { evaluationId: null },
    filters: {},
    search: "",
    busy: false,
    navigationContext: { subjectId: null, groupId: null, classId: null },
  };
  let workspace = null;
  let mounted = null;

  const notify = () => {
    const value = snapshotEnvelope(workspace, uiState);
    for (const listener of listeners) listener(value);
  };

  const ensureWorkspace = async () => {
    if (workspace) return workspace;
    const stored = normalizeWorkspace(await storage.loadState());
    let next = {
      ...stored,
      profile: isRecord(stored.profile) ? stored.profile : {},
    };
    if (!isRecord(stored.profile)) {
      next = await storage.saveState(next) ?? next;
    } else if (
      next.profile.confirmed === true &&
      next.profile.onboardingCompleted === true
    ) {
      const beforeSubjects = next.subjects.length;
      const beforeGroups = next.groups.length;
      next = syncProfileEntities(next, next.profile);
      if (
        next.subjects.length !== beforeSubjects ||
        next.groups.length !== beforeGroups
      ) {
        next = await storage.saveState(next) ?? next;
      }
    }
    workspace = next;
    storage.setCurrentRequestId(workspace.activeRequestId);
    return workspace;
  };

  const commit = async (mutator, control) => {
    await ensureWorkspace();
    const next = await storage.commitState(
      (current) => mutator(normalizeWorkspace(current)),
      control,
    );
    workspace = normalizeWorkspace(next);
    storage.setCurrentRequestId(workspace.activeRequestId);
    notify();
    return workspace;
  };

  const prepareOffer = async (request, instruction, fileOptions) => {
    await prepareAgentOffer(
      requestContext(request),
      instruction,
      fileOptions,
      deska,
    );
  };

  const prepareEvaluationBatch = async (
    request,
    evaluationId,
    cursorOverride,
  ) => {
    const evaluation = workspace.evaluations.find(
      (item) => item.id === evaluationId,
    );
    if (!evaluation || !request) {
      return { ok: false, message: "La evaluación o su solicitud no existe." };
    }
    const pageFiles = request.evidenceIds
      .flatMap((evidenceId) => {
        const evidence = workspace.evidence.find(
          (item) => item.id === evidenceId,
        );
        return evidence?.attachmentIds ?? [];
      })
      .map((attachmentId) =>
        workspace.attachments.find((item) => item.id === attachmentId),
      )
      .filter(
        (attachment) =>
          attachment?.hostFileId &&
          attachment.role === "evidence" &&
          ["image/png", "image/jpeg", "image/webp"].includes(
            String(attachment.mimeType).toLowerCase(),
          ),
      )
      .map((attachment) => attachment.hostFileId);
    const batchSize = 6;
    const batchTotal = Math.ceil(pageFiles.length / batchSize);
    const cursor = Number.isInteger(cursorOverride)
      ? cursorOverride
      : Number.isInteger(evaluation.batchCursor)
        ? evaluation.batchCursor
        : 0;
    if (cursor >= batchTotal || batchTotal === 0) {
      return {
        ok: true,
        complete: true,
        evaluationId,
        batchCursor: cursor,
        batchTotal,
        message: "No quedan lotes visuales pendientes.",
      };
    }
    const files = pageFiles.slice(
      cursor * batchSize,
      cursor * batchSize + batchSize,
    );
    await prepareOffer(
      request,
      [
        `Interpreta el lote ${cursor + 1} de ${batchTotal} de la evaluación ${evaluationId}.`,
        `Entrega solicitada: ${request.evaluationPurpose || "evaluate_with_key"}.`,
        evaluation.criteriaText
          ? `Criterios confirmados: ${evaluation.criteriaText}`
          : "No hay criterios textuales adicionales.",
        "Cada imagen representa una página; respeta deliveryId y la agrupación recibida.",
        "Los archivos de criterios son referencias, no entregas de estudiantes.",
        "Devuelve resultados estructurados por entrega mediante submit_activity.",
        "No inventes texto, no penalices fragmentos ilegibles y no emitas una calificación oficial.",
      ].join("\n"),
      { files },
    );
    const nextCursor = cursor + 1;
    await commit((domain) => ({
      ...domain,
      evaluations: domain.evaluations.map((item) =>
        item.id === evaluationId
          ? {
              ...item,
              batchCursor: nextCursor,
              batchTotal,
              batchState: nextCursor >= batchTotal ? "prepared" : "queued",
              updatedAt: new Date().toISOString(),
            }
          : item,
      ),
    }));
    return {
      ok: true,
      offered: true,
      evaluationId,
      batchCursor: nextCursor,
      batchTotal,
      nextBatchAvailable: nextCursor < batchTotal,
      message:
        `Lote ${nextCursor} de ${batchTotal} preparado.` +
        (nextCursor < batchTotal
          ? " Usa Send to task y después prepara el siguiente lote."
          : ""),
    };
  };

  const handlers = {
    async get_teacher_context(input) {
      await ensureWorkspace();
      const requestId = typeof input?.requestId === "string" ? input.requestId.trim() : "";
      const request = workspace.requests.find((item) => item.requestId === requestId);
      if (!request) {
        throw makeError("not_found", "La solicitud no existe en este workspace.");
      }
      if (workspace.activeRequestId !== requestId) {
        throw makeError("conflict", "La solicitud no es la selección activa.");
      }
      const safe = hostSafeContext(requestContext(request));
      const evaluation = request.evaluationId
        ? workspace.evaluations.find((item) => item.id === request.evaluationId)
        : null;
      return {
        ...safe,
        criteriaText: evaluation?.criteriaText ?? "",
        criteriaConfirmed: evaluation?.criteriaConfirmed === true,
        criteriaAttachmentIds: Array.isArray(evaluation?.criteriaAttachments)
          ? evaluation.criteriaAttachments
          : [],
        deliveries: Array.isArray(evaluation?.deliveries)
          ? evaluation.deliveries.map((delivery) => ({
              id: delivery.id,
              label: delivery.label,
              pageEvidenceIdsText: Array.isArray(delivery.pageEvidenceIds)
                ? delivery.pageEvidenceIds.join(",")
                : "",
              state: delivery.state || "ready",
            }))
          : [],
      };
    },

    async submit_activity(rawInput) {
      const input = normalizeSubmitInput(rawInput);
      const requestId = typeof input?.requestId === "string" ? input.requestId.trim() : "";
      const current = await ensureWorkspace();
      const currentRequest = current.requests.find((item) => item.requestId === requestId);
      if (!currentRequest || currentRequest.readOnly || !currentRequest.confirmed) {
        throw makeError("not_found", "La solicitud no admite respuestas del agente.");
      }
      if (current.activeRequestId !== requestId) {
        throw makeError("conflict", "La solicitud no es la selección activa.");
      }

      const existingAttempt = (currentRequest.attempts ?? []).find(
        (attempt) => attempt.attemptId === input.attemptId,
      );
      if (existingAttempt) {
        const sameFingerprint = existingAttempt.fingerprint
          ? existingAttempt.fingerprint === stableStringify(input)
          : stableStringify(existingAttempt.proposal) === stableStringify(input);
        if (sameFingerprint) {
          return { ok: true, revision: existingAttempt.revision };
        }
        throw makeError("conflict", "attemptId ya fue usado con contenido distinto.");
      }
      if (input.baseRevision !== currentRequest.revision) {
        throw makeError("conflict", "baseRevision no es la revisión vigente.");
      }

      let responseRevision = null;
      if (isEvaluationRequest(currentRequest)) {
        await commit((domain) => {
          const request = domain.requests.find(
            (item) => item.requestId === requestId,
          );
          if (!request || !isEvaluationRequest(request)) {
            throw makeError("not_found", "La evaluación ya no está activa.");
          }
          if (
            !domain.evaluations.some(
              (item) => item.id === request.evaluationId,
            )
          ) {
            throw makeError("not_found", "La evaluación no existe.");
          }
          const submittedEvidenceIds = Array.isArray(input.evidenceIds)
            ? [...new Set(input.evidenceIds)]
            : request.evidenceIds;
          if (
            submittedEvidenceIds.length === 0 ||
            submittedEvidenceIds.some(
              (id) => !request.evidenceIds.includes(id),
            )
          ) {
            throw makeError(
              "evaluation_mismatch",
              "El resultado debe usar sólo las evidencias de esta evaluación.",
            );
          }
          const resultInputs = Array.isArray(input.deliveryResults) &&
            input.deliveryResults.length > 0
            ? input.deliveryResults
            : [{
                ...input,
                deliveryId: input.deliveryId,
                evidenceIds: submittedEvidenceIds,
              }];
          let next = domain;
          const createdResults = [];
          for (let index = 0; index < resultInputs.length; index += 1) {
            const resultInput = isRecord(resultInputs[index])
              ? resultInputs[index]
              : {};
            const resultEvidenceIds = Array.isArray(resultInput.evidenceIds)
              ? [...new Set(resultInput.evidenceIds)]
              : submittedEvidenceIds;
            if (
              resultEvidenceIds.length === 0 ||
              resultEvidenceIds.some(
                (id) => !request.evidenceIds.includes(id),
              )
            ) {
              throw makeError(
                "evaluation_mismatch",
                "El resultado debe usar sólo las evidencias de esta evaluación.",
              );
            }
            const items = Array.isArray(resultInput.items)
              ? resultInput.items
              : [];
            const totalMaxScore = items.reduce(
              (total, item) =>
                total + Math.max(
                  0,
                  Number(item.maxScore ?? item.points ?? 1),
                ),
              0,
            );
            const provisional = calculateProvisionalScore({
              items: items.map((item) => ({
                ...item,
                maxScore: Number.isFinite(item.maxScore)
                  ? item.maxScore
                  : item.points ?? 1,
                awardedScore: Number.isFinite(item.awardedScore)
                  ? item.awardedScore
                  : Number.isFinite(item.score)
                    ? item.score
                    : null,
              })),
            });
            const baseResultId = resultInput.resultId ||
              input.resultId ||
              `result-${input.attemptId}`;
            const agentReviewState = reviewStateFromAgent(
              resultInput.reviewState,
            );
            if (!agentReviewState) {
              throw makeError(
                "invalid_state",
                "El agente envió un estado de revisión desconocido.",
              );
            }
            const created = createEvaluationResult(next, {
              id: resultInputs.length === 1
                ? baseResultId
                : `${baseResultId}-${resultInput.deliveryId || index + 1}`,
              evaluationId: request.evaluationId,
              requestId: request.requestId,
              deliveryId: resultInput.deliveryId,
              evidenceIds: resultEvidenceIds,
              transcribedText:
                resultInput.transcribedText ??
                resultInput.transcript ??
                "",
              items,
              procedures: resultInput.procedures,
              ambiguousSegments: resultInput.ambiguousSegments,
              criteriaScores: resultInput.criteriaScores,
              provisionalScore:
                provisional.ok ? provisional.provisionalScore : null,
              maxScore: totalMaxScore,
              errors: resultInput.errors,
              feedback: resultInput.feedback,
              reviewState: agentReviewState,
              teacherCorrections: [],
              aggregates: resultInput.aggregates,
            });
            if (!created.ok) {
              throw makeError(created.code, created.message);
            }
            next = created.domain;
            createdResults.push(created.result);
          }
          const revision = `r${(request.attempts?.length ?? 0) + 1}`;
          responseRevision = revision;
          const ambiguous = createdResults.some(
            (result) => result.ambiguousSegments.length > 0,
          );
          return {
            ...next,
            requests: next.requests.map((item) =>
              item.requestId === request.requestId
                ? {
                    ...item,
                    revision,
                    state: "VALIDATED",
                    resultId: createdResults.at(-1)?.id ?? null,
                    resultIds: createdResults.map((result) => result.id),
                    attempts: [
                      ...(item.attempts ?? []),
                      {
                        attemptId: input.attemptId,
                        revision,
                        state: "VALIDATED",
                        fingerprint: stableStringify(input),
                        errors: [],
                        warnings: [],
                      },
                    ],
                    errors: [],
                    warnings: ambiguous
                      ? [{
                          field: "ambiguousSegments",
                          code: "review_required",
                          message: "Hay fragmentos ilegibles o ambiguos que requieren revisión.",
                        }]
                      : [],
                  }
                : item,
            ),
            evaluations: next.evaluations.map((item) =>
              item.id === request.evaluationId
                ? {
                    ...item,
                    status: ambiguous
                      ? "review_required"
                      : "validated",
                  }
                : item,
            ),
          };
        });
        return { ok: true, revision: responseRevision };
      }

      await commit((domain) => {
        const request = domain.requests.find((item) => item.requestId === requestId);
        if (!request) throw makeError("not_found", "Solicitud no encontrada.");
        if (
          request.preferredComponentType &&
          input.componentType !== request.preferredComponentType
        ) {
          throw makeError(
            "conflict",
            `La solicitud exige componentType=${request.preferredComponentType}.`,
          );
        }
        const typedValidation = validateTypedComponent(input);
        if (typedValidation) {
          throw makeError(
            "invalid_input",
            typedValidation.errors?.[0]?.message ?? "Parámetros de actividad inválidos.",
          );
        }
        const state = workflowFor(request);
        const result = submitProposal(state, input, requestContext(request));
        if (!result.ok) throw makeError(result.code, result.message);

        responseRevision = result.revision;
        let next = {
          ...domain,
          requests: domain.requests.map((item) =>
            item.requestId === requestId
              ? {
                  ...item,
                  revision: result.revision,
                  state: result.state.state,
                  workflowState: result.state,
                  attempts: result.state.attempts,
                  proposal: result.state.proposal,
                  lastValidProposal: result.state.lastValidProposal,
                  lastValidRevision: result.state.lastValidRevision,
                  invalidProposal: result.state.invalidProposal,
                  errors: result.state.errors,
                  warnings: result.state.warnings,
                }
              : item,
          ),
        };

        if (result.valid) {
          next = upsertValidActivity(next, request, result.state, {
            attemptId: input.attemptId,
          });
        }
        return next;
      });

      return { ok: true, revision: responseRevision };
    },

    async get_activity_status(input) {
      await ensureWorkspace();
      const requestId = typeof input?.requestId === "string" ? input.requestId.trim() : "";
      const attemptId = typeof input?.attemptId === "string" ? input.attemptId.trim() : "";
      const request = workspace.requests.find((item) => item.requestId === requestId);
      if (!request) throw makeError("not_found", "Solicitud no encontrada.");
      const attempt = (request.attempts ?? []).find((item) => item.attemptId === attemptId);
      if (!attempt) throw makeError("not_found", "Intento no encontrado.");
      if (isEvaluationRequest(request)) {
        const result = workspace.evaluationResults.find(
          (item) =>
            item.requestId === request.requestId &&
            item.evaluationId === request.evaluationId,
        );
        if (!result) {
          throw makeError("not_found", "El intento no contiene un resultado estructurado.");
        }
        return {
          requestId,
          attemptId,
          revision: attempt.revision,
          state: attempt.state,
          resultState: result.reviewState,
          evaluationId: result.evaluationId,
          resultId: result.id,
          evidenceIds: result.evidenceIds,
          transcribedText: result.transcribedText,
          items: Array.isArray(result.items)
            ? result.items.map(toWireItem)
            : [],
          procedures: result.procedures,
          ambiguousSegments: result.ambiguousSegments,
          criteriaScores: Array.isArray(result.criteriaScores)
            ? result.criteriaScores.map(toWireCriteriaScore)
            : [],
          provisionalScore: Number.isFinite(result.provisionalScore)
            ? result.provisionalScore
            : 0,
          maxScore: Number.isFinite(result.maxScore) ? result.maxScore : 0,
          feedback: result.feedback,
          isOfficialGrade: false,
          deliveryResults: workspace.evaluationResults
            .filter(
              (item) =>
                item.requestId === request.requestId &&
                item.evaluationId === request.evaluationId,
            )
            .map((item) => ({
              resultId: item.id,
              deliveryId: item.deliveryId,
              evidenceIdsText: Array.isArray(item.evidenceIds)
                ? item.evidenceIds.join(",")
                : "",
              reviewState: item.reviewState,
            })),
          errors: Array.isArray(attempt.errors) ? attempt.errors : [],
          warnings: Array.isArray(attempt.warnings) ? attempt.warnings : [],
        };
      }
      return {
        requestId,
        attemptId,
        revision: attempt.revision,
        state: attempt.state,
        errors: Array.isArray(attempt.errors) ? attempt.errors : [],
        warnings: Array.isArray(attempt.warnings) ? attempt.warnings : [],
      };
    },
  };

  adapter.registerAgentActions(handlers);
  await deska.ready();
  await ensureWorkspace();

  const ports = {
    getState: () => snapshotEnvelope(workspace, uiState),
    subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("listener must be a function");
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async onNavigate(view, selection = {}) {
      uiState.selectedView = view;
      uiState.selection = isRecord(selection) ? selection : {};
      if (isRecord(selection)) {
        if (Object.hasOwn(selection, "subjectId")) {
          uiState.navigationContext.subjectId = selection.subjectId || null;
        }
        if (Object.hasOwn(selection, "groupId")) {
          uiState.navigationContext.groupId = selection.groupId || null;
        }
        if (Object.hasOwn(selection, "classId")) {
          uiState.navigationContext.classId = selection.classId || null;
        }
      }
      uiState.search = "";
      uiState.filters = {};
      notify();
      return { ok: true };
    },
    async onSetContext(context = {}) {
      uiState.navigationContext = {
        subjectId: typeof context.subjectId === "string"
          ? context.subjectId
          : null,
        groupId: typeof context.groupId === "string"
          ? context.groupId
          : null,
        classId: typeof context.classId === "string"
          ? context.classId
          : null,
      };
      uiState.selection = {
        ...uiState.selection,
        subjectId: uiState.navigationContext.subjectId,
        groupId: uiState.navigationContext.groupId,
        classId: uiState.navigationContext.classId,
      };
      notify();
      return { ok: true, message: "Contexto académico actualizado." };
    },
    async onSearch(query) {
      uiState.search = typeof query === "string" ? query.slice(0, 240) : "";
      notify();
      return { ok: true };
    },
    async onFilter(filters) {
      uiState.filters = isRecord(filters) ? filters : {};
      notify();
      return { ok: true };
    },
    async onSelectActivity(activityId) {
      uiState.selectedView = "activities";
      uiState.selection = { activityId };
      notify();
      return { ok: true };
    },
    async onSaveProfile(profile) {
      let updated;
      await commit((domain) => {
        const result = updateTeacherProfile(domain, {
          ...profile,
          confirmed: true,
        });
        if (!result.ok) throw makeError(result.code, result.message);
        updated = result.profile;
        return syncProfileEntities(result.domain, updated);
      });
      return {
        ok: true,
        message: "Perfil docente actualizado.",
        profile: updated,
      };
    },
    async onCreateSubject(input) {
      let created;
      let links = [];
      await commit((domain) => {
        const result = createSubject(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        created = result.entity;
        let next = result.domain;
        for (const groupId of Array.isArray(input.groupIds) ? input.groupIds : []) {
          const linked = linkSubjectGroup(next, {
            subjectId: created.id,
            groupId,
          });
          if (!linked.ok) throw makeError(linked.code, linked.message);
          next = linked.domain;
          links.push(linked.link);
        }
        return next;
      });
      return { ok: true, message: "Materia creada.", entity: created, links };
    },
    async onCreateGroup(input) {
      let created;
      let links = [];
      await commit((domain) => {
        const result = createGroup(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        created = result.entity;
        let next = result.domain;
        for (const subjectId of Array.isArray(input.subjectIds) ? input.subjectIds : []) {
          const linked = linkSubjectGroup(next, {
            subjectId,
            groupId: created.id,
          });
          if (!linked.ok) throw makeError(linked.code, linked.message);
          next = linked.domain;
          links.push(linked.link);
        }
        return next;
      });
      return { ok: true, message: "Grupo creado.", entity: created, links };
    },
    async onLinkSubjectGroup(input) {
      let link;
      await commit((domain) => {
        const result = linkSubjectGroup(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        link = result.link;
        return result.domain;
      });
      return { ok: true, message: "Materia y grupo vinculados.", link };
    },
    async onUnlinkSubjectGroup(linkId) {
      let link;
      await commit((domain) => {
        const result = unlinkSubjectGroup(domain, linkId, {
          reason: "teacher_unlinked",
        });
        if (!result.ok) throw makeError(result.code, result.message);
        link = result.link;
        return result.domain;
      });
      return {
        ok: true,
        message: "Vínculo archivado; clases, evaluaciones y materiales históricos se conservaron.",
        link,
      };
    },
    async onCreateUnit(input) {
      let created;
      await commit((domain) => {
        const result = createUnit(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        created = result.entity;
        return result.domain;
      });
      return { ok: true, message: "Unidad creada.", entity: created };
    },
    async onCreateClass(input) {
      let created;
      await commit((domain) => {
        const result = createClass(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        created = result.entity;
        return result.domain;
      });
      return { ok: true, message: "Clase creada.", entity: created };
    },
    async onPrepareRequest(form) {
      const topic = typeof form?.topic === "string" ? form.topic.trim() : "";
      const objective = typeof form?.objective === "string"
        ? form.objective.trim()
        : "";
      const requestText = typeof form?.requestText === "string"
        ? form.requestText.trim()
        : "";
      if (!topic || !objective || !requestText) {
        return {
          ok: false,
          message: "Completa la solicitud, el tema y el objetivo.",
        };
      }
      const reference = findReference(topic, form?.grade ?? null, form?.level ?? null);
      if (!reference && false) {
        return {
          ok: false,
          message: "El tema no pertenece al catálogo curricular verificado. Selecciona una referencia válida.",
        };
      }
      let request;
      await commit((domain) => {
        const selectedClass = domain.classes.find(
          (item) => item.id === form?.classId,
        ) ?? null;
        const result = createRequestWithWorkflow(domain, {
          requestText,
          topic,
          objective,
          includeActivity: form?.includeActivity !== false,
          activityId: form?.activityId ?? null,
          durationMinutes: form.durationMinutes,
          resources: form.resources,
          preferences: domain.profile.confirmed
            ? domain.profile.preferences
            : [],
          classId: selectedClass?.id ?? null,
          subjectId: form?.subjectId ?? selectedClass?.subjectId ?? null,
          groupIds: Array.isArray(form?.groupIds)
            ? form.groupIds
            : form?.groupId
              ? [form.groupId]
              : [],
          unitId: form?.unitId ?? selectedClass?.unitId ?? null,
          level: form?.level ?? selectedClass?.level ?? null,
          grade: form?.grade ?? null,
          workflow: form?.workflow ?? "lesson_activity",
          reference,
          alignmentStatus: reference
            ? "verified"
            : "unverified_requires_review",
          contextConfirmed: true,
        });
        if (!result.ok) throw makeError(result.code, result.message);
        request = {
          ...result.request,
          preferredComponentType: form?.componentType || null,
          activityBrief: form?.includeActivity === false
            ? null
            : form?.activityBrief || requestText,
        };
        return {
          ...result.domain,
          requests: result.domain.requests.map((item) =>
            item.requestId === request.requestId ? request : item,
          ),
        };
      });
      await prepareOffer(
        request,
        [
          `Prepara la solicitud ${request.requestId} respetando el objetivo y el contexto visibles.`,
          request.includeActivity === false
            ? "Esta clase NO incluye actividad: entrega solo la planeación, sin preguntas, cuestionarios, componentes interactivos ni inferencia para inventar una actividad."
            : "La actividad es opcional y debe responder a la descripción del docente; selecciona internamente el recurso adecuado.",
          request.activityId
            ? `Reutiliza o versiona la actividad existente ${request.activityId}; no crees una duplicada.`
            : "",
          request.reference
            ? "La referencia curricular mostrada está verificada; copia su identificador sin inventar datos."
            : "No hay referencia oficial verificada para este tema. Declara alignmentStatus=unverified_requires_review y no inventes PDA, página ni código.",
          "Devuelve una propuesta estructurada; no apruebes ni exportes.",
          "Incluye componentParametersJson como texto JSON validado; no generes HTML ni JavaScript libre.",
        ].slice(0, -1).join("\n"),
      );
      return {
        ok: true,
        offered: true,
        message: "Solicitud confirmada y oferta preparada. Usa Enviar a tarea en Deska.",
      };
    },
    async onAdaptActivity(activityId, durationMinutes) {
      const activity = workspace.activities.find((item) => item.id === activityId);
      const latestRevision = [...workspace.revisions]
        .reverse()
        .find((item) => item.activityId === activityId && item.state === "VALIDATED");
      const parentRequest = latestRevision
        ? workspace.requests.find((item) => item.requestId === latestRevision.requestId)
        : null;
      if (!activity || !latestRevision || !parentRequest) {
        return { ok: false, message: "La actividad no tiene una revisión validada adaptable." };
      }
      if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 180) {
        return { ok: false, message: "La duración adaptada no es válida." };
      }

      let child;
      await commit((domain) => {
        const result = createChildRequest(domain, parentRequest.requestId, {
          requestText: `Adaptar “${activity.title}” a ${durationMinutes} minutos conservando objetivo y referencia.`,
          topic: activity.title,
          durationMinutes,
          resources: parentRequest.resources,
          activityId,
          workflow: "lesson_activity",
        });
        if (!result.ok) throw makeError(result.code, result.message);
        child = {
          ...result.request,
          proposal: null,
          workflowState: createInitialState(requestContext(result.request)),
        };
        return {
          ...result.domain,
          requests: result.domain.requests.map((item) =>
            item.requestId === child.requestId ? child : item,
          ),
        };
      });

      const adapted = createAdaptedProposal(latestRevision.proposal, {
        attemptId: nextId("adapt"),
        baseRevision: "r0",
        durationMinutes,
      });
      if (!adapted.ok) return { ok: false, message: adapted.message };
      const proposal = {
        ...adapted.proposal,
        requestId: child.requestId,
      };
      await prepareOffer(
        child,
        [
          `Registra la adaptación de ${durationMinutes} minutos mediante submit_activity.`,
          "No cambies attemptId, baseRevision ni requestId.",
          JSON.stringify(proposal),
        ].join("\n"),
      );
      return {
        ok: true,
        offered: true,
        message: "Solicitud hija y oferta de adaptación preparadas.",
      };
    },
    async onReinforceActivity(activityId, observation) {
      const activity = workspace.activities.find((item) => item.id === activityId);
      const parent = workspace.requests.find((item) => item.activityId === activityId);
      if (!activity || !parent || !observation?.trim()) {
        return { ok: false, message: "Falta una actividad y una observación colectiva válida." };
      }
      let child;
      await commit((domain) => {
        const result = createChildRequest(domain, parent.requestId, {
          requestText: `Preparar refuerzo colectivo para “${activity.title}”. Observación: ${observation.trim()}`,
          topic: activity.title,
          durationMinutes: Math.min(parent.durationMinutes, 20),
          resources: parent.resources,
          activityId,
          workflow: "reinforcement",
        });
        if (!result.ok) throw makeError(result.code, result.message);
        child = result.request;
        return result.domain;
      });
      await prepareOffer(
        child,
        "Prepara una ficha breve de refuerzo vinculada solo a la observación colectiva. No diagnostiques alumnos ni emitas notas oficiales.",
      );
      return { ok: true, offered: true, message: "Oferta de refuerzo preparada." };
    },
    async onEvaluateActivity(activityId, criteria, evaluationMode = "answer_key") {
      const activity = workspace.activities.find((item) => item.id === activityId);
      const parent = workspace.requests.find((item) => item.activityId === activityId);
      if (!activity || !parent || !criteria?.trim()) {
        return { ok: false, message: "Falta una actividad y criterios observables." };
      }
      let child;
      await commit((domain) => {
        const result = createChildRequest(domain, parent.requestId, {
          requestText: `Preparar evaluación de práctica para “${activity.title}”. Criterios: ${criteria.trim()}`,
          topic: activity.title,
          durationMinutes: parent.durationMinutes,
          resources: parent.resources,
          activityId,
          workflow: "evaluation",
        });
        if (!result.ok) throw makeError(result.code, result.message);
        child = {
          ...result.request,
          evaluationMode: ["answer_key", "rubric", "checklist"].includes(evaluationMode)
            ? evaluationMode
            : "answer_key",
        };
        return {
          ...result.domain,
          requests: result.domain.requests.map((item) =>
            item.requestId === child.requestId ? child : item,
          ),
        };
      });
      await prepareOffer(
        child,
        [
          "Usa kind=evaluation. Prepara una evaluación de práctica coherente con los criterios.",
          `Usa evaluationPlan.mode=${child.evaluationMode}.`,
          "Incluye criterios verificables y ponderaciones; para rubric usa al menos dos niveles por criterio.",
          "No emitas notas oficiales ni califiques automáticamente respuestas abiertas.",
        ].join("\n"),
      );
      return { ok: true, offered: true, message: "Oferta de evaluación preparada." };
    },
    async onReview() {
      return { ok: true, message: "Revisa objetivo, evidencias, tiempos y clave antes de aprobar." };
    },
    async onApprove() {
      const request = activeRequest(workspace);
      if (!request) return { ok: false, message: "No hay solicitud activa." };
      let approved;
      await commit((domain) => {
        const current = domain.requests.find((item) => item.requestId === domain.activeRequestId);
        const state = workflowFor(current);
        approved = approveProposal(state, state.revision);
        if (!approved.ok) throw makeError(approved.code, approved.message);
        return {
          ...domain,
          requests: domain.requests.map((item) =>
            item.requestId === current.requestId
              ? { ...item, state: approved.state.state, workflowState: approved.state }
              : item,
          ),
        };
      }, { requestId: request.requestId, expectedRevision: request.revision });
      return { ok: true, message: "Propuesta aprobada por el docente." };
    },
  };

  const executeSave = async (kind, renderer) => {
    const request = activeRequest(workspace);
    if (!request) return { ok: false, message: "No hay solicitud activa." };
    const state = workflowFor(request);
    if (!["APPROVED", "EXPORTED"].includes(state.state)) {
      return { ok: false, message: "La propuesta todavía no está aprobada." };
    }
    const html = renderer(state);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const saved = await adapter.saveBlob(
      blob,
      filename(request, state.revision, kind),
    );
    if (!saved) {
      return { ok: false, cancelled: true, message: "Guardado cancelado." };
    }

    await commit((domain) => {
      const current = domain.requests.find((item) => item.requestId === domain.activeRequestId);
      const currentState = workflowFor(current);
      const existing = domain.materials.filter(
        (item) =>
          item.requestId === current.requestId &&
          item.revision === currentState.revision &&
          item.kind === kind,
      );
      let next = {
        ...domain,
        materials: existing.length > 0
          ? domain.materials
          : [
              ...domain.materials,
              {
                id: nextId("material"),
                activityId: current.activityId,
                requestId: current.requestId,
                revision: currentState.revision,
                kind,
                state: "saved",
                createdAt: new Date().toISOString(),
              },
            ],
        exportRecords: existing.length > 0
          ? domain.exportRecords
          : [
              ...domain.exportRecords,
              {
                requestId: current.requestId,
                revision: currentState.revision,
                kind,
                state: "saved",
                createdAt: new Date().toISOString(),
              },
            ],
      };

      const requiredKinds = current.includeActivity === false
        ? ["plan"]
        : currentState.proposal?.evaluationPlan
          ? ["evaluation_plan"]
          : ACTIVITY_EXPORT_KINDS;
      const savedKinds = new Set(
        next.materials
          .filter(
            (item) =>
              item.requestId === current.requestId &&
              item.revision === currentState.revision &&
              item.state === "saved",
          )
          .map((item) => item.kind),
      );
      if (requiredKinds.every((item) => savedKinds.has(item))) {
        const transition = transitionToExported(currentState, currentState.revision);
        if (transition.ok) {
          next = {
            ...next,
            requests: next.requests.map((item) =>
              item.requestId === current.requestId
                ? {
                    ...item,
                    state: transition.state.state,
                    workflowState: transition.state,
                  }
                : item,
            ),
          };
        }
      }
      return next;
    }, { requestId: request.requestId, expectedRevision: request.revision });
    return { ok: true, saved: true, message: `${kind} guardado.` };
  };

  ports.onSaveActivity = () => executeSave("activity", renderActivityHtml);
  ports.onSaveWorksheet = () => executeSave("worksheet", renderPrintableSheet);
  ports.onSaveAnswerKey = () => executeSave("key", renderAnswerKey);
  ports.onSavePlan = () => executeSave("plan", renderLessonPlan);
  ports.onSaveEvaluationPlan = () => executeSave(
    "evaluation_plan",
    renderEvaluationPlan,
  );
  ports.onSaveHtml = ports.onSaveActivity;
  ports.onOfferAdaptation = async () => {
    const activity = workspace.activities[0];
    if (!activity) {
      return { ok: false, message: "No hay una actividad validada para adaptar." };
    }
    return ports.onAdaptActivity(activity.id, 20);
  };

  ports.onSelectEvaluation = async (evaluationId) => {
    const id = typeof evaluationId === "string" ? evaluationId : "";
    if (!workspace.evaluations.some((item) => item.id === id)) {
      return { ok: false, message: "La evaluación no existe." };
    }
    uiState.selectedView = "evaluations";
    uiState.selection = { evaluationId: id };
    notify();
    return { ok: true, message: "Evaluación abierta." };
  };

  ports.onSelectEvidence = async (file, metadata = {}) => {
    if (
      !(file instanceof Blob) ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size < 1 ||
      file.size > 10 * 1024 * 1024
    ) {
      return {
        ok: false,
        message: "La evidencia debe ser PNG, JPEG o WebP de hasta 10 MB.",
      };
    }
    return {
      ok: true,
      state: "validated",
      localId: metadata?.localId ?? null,
      message: "Evidencia validada localmente; todavía no se ha enviado.",
    };
  };

  ports.onRemoveEvidence = async (target, options = {}) => {
    if (options?.scope === "selection" && target instanceof Blob) {
      return { ok: true, message: "Evidencia retirada de la selección." };
    }
    const evidence =
      options?.evidence ??
      workspace.evidence.find(
        (item) => item.id === target || item.fileId === target,
      );
    if (!evidence) {
      return { ok: false, message: "La evidencia no está registrada." };
    }
    const attachments = workspace.attachments.filter((item) =>
      evidence.attachmentIds.includes(item.id),
    );
    const hostIds = attachments
      .map((item) => item.hostFileId)
      .filter(Boolean);
    if (hostIds.length === 0) {
      return {
        ok: false,
        message: "No hay un identificador de archivo del host para eliminar.",
      };
    }

    await commit((domain) => {
      let next = domain;
      for (const attachment of attachments) {
        if (attachment.status === "removed") continue;
        const transition = transitionAttachmentStatus(
          next,
          attachment.id,
          "error",
          {
            hostRemovalStatus: "pending",
            referenceDeleted: false,
            taskCopiesMayRemain: true,
          },
        );
        if (!transition.ok) {
          throw makeError(transition.code, transition.message);
        }
        next = transition.domain;
      }
      return next;
    });

    const removedAttachmentIds = [];
    for (const attachment of attachments) {
      const currentAttachment = workspace.attachments.find(
        (item) => item.id === attachment.id,
      );
      if (currentAttachment?.status === "removed") {
        removedAttachmentIds.push(attachment.id);
        continue;
      }
      const hostId = attachment.hostFileId;
      if (!hostId) {
        return {
          ok: false,
          code: "host_file_missing",
          message: "La referencia no conserva un identificador del host.",
          pendingAttachmentIds: attachments
            .filter((item) => !removedAttachmentIds.includes(item.id))
            .map((item) => item.id),
        };
      }
      try {
        const removed = await adapter.removeFile(hostId);
        if (removed !== true) {
          return {
            ok: false,
            code: "host_remove_not_confirmed",
            message: "El host no confirmó la eliminación del archivo.",
            pendingAttachmentIds: attachments
              .filter((item) => !removedAttachmentIds.includes(item.id))
              .map((item) => item.id),
          };
        }
      } catch (error) {
        return {
          ok: false,
          code: "host_remove_failed",
          message: `El archivo no pudo eliminarse: ${error.message}`,
          pendingAttachmentIds: attachments
            .filter((item) => !removedAttachmentIds.includes(item.id))
            .map((item) => item.id),
        };
      }
      await commit((domain) => {
        const transition = transitionAttachmentStatus(
          domain,
          attachment.id,
          "removed",
          {
            hostRemovalStatus: "confirmed",
            referenceDeleted: true,
            taskCopiesMayRemain: true,
          },
        );
        if (!transition.ok) {
          throw makeError(transition.code, transition.message);
        }
        return transition.domain;
      });
      removedAttachmentIds.push(attachment.id);
    }
    await commit((domain) => {
      return {
        ...domain,
        evidence: domain.evidence.map((item) =>
          item.id === evidence.id
            ? { ...item, status: "removed" }
            : item,
        ),
        evaluations: domain.evaluations.map((item) =>
          item.id === evidence.evaluationId
            ? {
                ...item,
                evidenceIds: item.evidenceIds.filter(
                  (id) => id !== evidence.id,
                ),
                deliveries: (item.deliveries ?? []).map((delivery) => {
                  const pageEvidenceIds = delivery.pageEvidenceIds.filter(
                    (id) => id !== evidence.id,
                  );
                  return {
                    ...delivery,
                    pageEvidenceIds,
                    state: pageEvidenceIds.length > 0
                      ? delivery.state
                      : "pending",
                    updatedAt: new Date().toISOString(),
                  };
                }),
              }
            : item,
        ),
      };
    });
    return {
      ok: true,
      message: "Archivo eliminado y referencia retirada. Pueden permanecer copias en el historial de una tarea.",
    };
  };

  ports.onSubmitEvaluation = async (payload) => {
    if (!payload || payload.consent !== true) {
      return { ok: false, message: "Falta el consentimiento explícito." };
    }
    if (!Array.isArray(payload.files) || payload.files.length === 0) {
      return { ok: false, message: "Selecciona al menos una evidencia." };
    }
    if (payload.criteriaConfirmed !== true) {
      return {
        ok: false,
        message: "Confirma que revisaste los criterios de evaluación.",
      };
    }
    const purposeMap = {
      assess_with_key: "evaluate_with_key",
      generate_reinforcement: "reinforce",
    };
    const purpose = purposeMap[payload.purpose] ||
      payload.purpose ||
      "evaluate_with_key";
    let evaluationId = payload.evaluationId || null;
    let evaluation;
    if (evaluationId) {
      evaluation = workspace.evaluations.find((item) => item.id === evaluationId);
      if (!evaluation) {
        return { ok: false, message: "La evaluación elegida no existe." };
      }
      if (
        evaluation.context?.subjectId !== payload.subjectId ||
        !evaluation.context?.groupIds?.includes(payload.groupIds?.[0])
      ) {
        return {
          ok: false,
          message: "La evaluación elegida pertenece a otro contexto académico.",
        };
      }
    } else {
      evaluationId = nextId("evaluation");
      let createdEvaluation;
      await commit((domain) => {
        const result = createEvaluation(domain, {
          id: evaluationId,
          title: payload.title,
          purpose,
          status: "ready",
          context: {
            classId: payload.classId || null,
            subjectId: payload.subjectId || null,
            groupIds: Array.isArray(payload.groupIds)
              ? payload.groupIds
              : payload.groupId
                ? [payload.groupId]
                : [],
            level: payload.level || null,
            contextConfirmed: true,
          },
          criteria: payload.criteria
            ? [{
                id: "criterion-1",
                description: payload.criteria,
                maxScore: 100,
                weight: 1,
              }]
            : [],
          criteriaText: payload.criteria || "",
          criteriaConfirmed: payload.criteriaConfirmed === true,
          answerKey: null,
        });
        if (!result.ok) throw makeError(result.code, result.message);
        createdEvaluation = result.evaluation;
        return result.domain;
      });
      evaluation = createdEvaluation;
    }

    const requestedDeliveries =
      Array.isArray(payload.deliveries) && payload.deliveries.length > 0
        ? payload.deliveries
        : [{
            id: "delivery-1",
            label: "Trabajo 01",
            fileIndexes: payload.files.map((_, index) => index),
          }];
    const seenDeliveryIds = new Set();
    const seenFileIndexes = new Set();
    for (const delivery of requestedDeliveries) {
      if (
        !isRecord(delivery) ||
        typeof delivery.id !== "string" ||
        !delivery.id.trim() ||
        seenDeliveryIds.has(delivery.id) ||
        !Array.isArray(delivery.fileIndexes) ||
        delivery.fileIndexes.length === 0 ||
        delivery.fileIndexes.some((index) => (
          !Number.isInteger(index) ||
          index < 0 ||
          index >= payload.files.length ||
          seenFileIndexes.has(index)
        ))
      ) {
        return {
          ok: false,
          message: "La agrupación de entregas o páginas no es válida.",
        };
      }
      seenDeliveryIds.add(delivery.id);
      for (const index of delivery.fileIndexes) seenFileIndexes.add(index);
    }
    if (seenFileIndexes.size !== payload.files.length) {
      return {
        ok: false,
        message: "Cada página debe pertenecer exactamente a una entrega.",
      };
    }

    const storedBatches = [];
    const storedFileIds = [];
    const storedCriteria = [];
    let storageError = null;
    for (const delivery of requestedDeliveries) {
      const firstNewFile = storedFileIds.length;
      try {
        const files = delivery.fileIndexes.map((index) => payload.files[index]);
        const records = [];
        for (let index = 0; index < files.length; index += 10) {
          const lifecycle = makeEvidenceLifecycle();
          const chunk = files.slice(index, index + 10);
          const added = await lifecycle.addFiles(chunk, {
            evaluationId,
            requestId: payload.requestId,
          });
          if (!added.ok) throw makeError(added.code, added.message);
          lifecycle.setConsent(added.added, "evaluación docente local");
          const stored = await lifecycle.storeConsented(added.added);
          if (!stored.ok) throw makeError(stored.code, stored.message);
          records.push(...lifecycle.list().filter((item) => item.fileId));
        }
        if (records.length !== files.length) {
          throw new Error("No todas las páginas de la entrega fueron almacenadas.");
        }
        storedBatches.push({ delivery, records });
        storedFileIds.push(...records.map((item) => item.fileId));
      } catch (error) {
        for (const fileId of storedFileIds.slice(firstNewFile)) {
          try {
            await adapter.removeFile(fileId);
          } catch {
            // El fallo del host no se oculta como borrado confirmado.
          }
        }
        storedFileIds.splice(firstNewFile);
        storageError = error;
        break;
      }
    }
    if (!storageError) {
      for (const file of Array.isArray(payload.criteriaFiles)
        ? payload.criteriaFiles
        : []) {
        try {
          const fileId = await adapter.putFile(file);
          if (!fileId) {
            throw new Error(`No se pudo almacenar el criterio ${file.name || ""}.`);
          }
          storedCriteria.push({
            fileId,
            name: file.name || "criterios",
            mimeType: file.type || "application/octet-stream",
            sizeBytes: Number(file.size) || 0,
          });
          storedFileIds.push(fileId);
        } catch (error) {
          storageError = error;
          break;
        }
      }
    }
    if (storageError && storedBatches.length === 0) {
      for (const fileId of storedFileIds) {
        try {
          await adapter.removeFile(fileId);
        } catch {
          // El fallo del host no se oculta como borrado confirmado.
        }
      }
      return { ok: false, message: storageError.message };
    }

    let request;
    let storedEvidenceIds = [];
    try {
      await commit((domain) => {
        let next = domain;
        const criteriaAttachmentIds = [];
        for (const criteria of storedCriteria) {
          const attachmentResult = createAttachment(next, {
            id: `attachment-criteria-${criteria.fileId}`,
            fileName: criteria.name,
            mimeType: criteria.mimeType,
            sizeBytes: criteria.sizeBytes,
            hostFileId: criteria.fileId,
            role: "criteria",
            status: "stored",
            retention: "until_teacher_removes",
            consent: { version: "r7-v1" },
          });
          if (!attachmentResult.ok) {
            throw makeError(attachmentResult.code, attachmentResult.message);
          }
          next = attachmentResult.domain;
          criteriaAttachmentIds.push(attachmentResult.attachment.id);
        }

        for (const batch of storedBatches) {
          const pageEvidenceIds = [];
          for (const record of batch.records) {
            const attachmentResult = createAttachment(next, {
              id: `attachment-${record.id}`,
              fileName: record.name,
              mimeType: record.mimeType,
              sizeBytes: record.sizeBytes,
              hostFileId: record.fileId,
              role: "evidence",
              status: "stored",
              retention: "until_teacher_removes",
              consent: { version: "r7-v1" },
            });
            if (!attachmentResult.ok) {
              throw makeError(attachmentResult.code, attachmentResult.message);
            }
            next = attachmentResult.domain;
            const evidenceResult = createEvidence(next, {
              id: nextId("evidence"),
              evaluationId,
              deliveryId: batch.delivery.id,
              deliveryLabel: batch.delivery.label,
              attachmentIds: [attachmentResult.attachment.id],
              sourceKind: "photograph",
              status: "ready",
              consent: { granted: true, version: "r7-v1" },
            });
            if (!evidenceResult.ok) {
              throw makeError(evidenceResult.code, evidenceResult.message);
            }
            next = evidenceResult.domain;
            pageEvidenceIds.push(evidenceResult.evidence.id);
            storedEvidenceIds.push(evidenceResult.evidence.id);
          }
        }

        next = {
          ...next,
          evaluations: next.evaluations.map((item) =>
            item.id === evaluationId
              ? {
                  ...item,
                  criteriaText: payload.criteria || item.criteriaText || "",
                  criteriaConfirmed: payload.criteriaConfirmed === true ||
                    item.criteriaConfirmed === true,
                  criteriaAttachments: [
                    ...new Set([
                      ...(item.criteriaAttachments ?? []),
                      ...criteriaAttachmentIds,
                    ]),
                  ],
                  status: "processing",
                  updatedAt: new Date().toISOString(),
                }
              : item,
          ),
        };

        if (!next.requests.some(
          (item) => item.requestId === payload.requestId &&
            item.confirmed,
        )) {
          const requestResult = createRequestWithWorkflow(next, {
            requestId: payload.requestId,
            requestText: `Interpreta ${storedEvidenceIds.length} página(s) agrupadas en ${requestedDeliveries.length} entrega(s).`,
            topic: evaluation.title,
            objective: payload.criteria || "Interpretar evidencias y devolver un resultado revisable.",
            includeActivity: purpose === "convert_to_activity",
            durationMinutes: 30,
            resources: [],
            classId: payload.classId || null,
            subjectId: payload.subjectId || null,
            groupIds: Array.isArray(payload.groupIds)
              ? payload.groupIds
              : payload.groupId
                ? [payload.groupId]
                : [],
            level: payload.level || null,
            workflow: "photo_evaluation",
            reference: null,
            alignmentStatus: "unverified_requires_review",
            contextConfirmed: true,
          });
          if (!requestResult.ok) {
            throw makeError(requestResult.code, requestResult.message);
          }
          request = {
            ...requestResult.request,
            evaluationId,
            evaluationPurpose: purpose,
            evidenceIds: [...storedEvidenceIds],
          };
          next = {
            ...requestResult.domain,
            requests: requestResult.domain.requests.map((item) =>
              item.requestId === request.requestId ? request : item,
            ),
          };
        } else {
          request = next.requests.find(
            (item) => item.requestId === payload.requestId,
          );
          const mergedEvidenceIds = [
            ...new Set([
              ...(request.evidenceIds ?? []),
              ...storedEvidenceIds,
            ]),
          ];
          request = {
            ...request,
            evaluationId,
            evaluationPurpose: purpose,
            evidenceIds: mergedEvidenceIds,
          };
          next = {
            ...next,
            requests: next.requests.map((item) =>
              item.requestId === request.requestId ? request : item,
            ),
          };
        }
        return next;
      });
    } catch (error) {
      for (const fileId of storedFileIds) {
        if (fileId) {
          try {
            await adapter.removeFile(fileId);
          } catch {
            // La referencia local no oculta un fallo de eliminación del host.
          }
        }
      }
      return { ok: false, message: error.message };
    }

    if (storageError) {
      return {
        ok: true,
        partial: true,
        evaluationId,
        requestId: request.requestId,
        retryDeliveryIds: requestedDeliveries
          .slice(storedBatches.length)
          .map((delivery) => delivery.id),
        message: `Se conservaron ${storedBatches.length} entrega(s). Reintenta las entregas pendientes.`,
      };
    }

    try {
      const batch = await prepareEvaluationBatch(
        request,
        evaluationId,
      );
      if (!batch.ok) throw new Error(batch.message);
      return {
        ...batch,
        requestId: request.requestId,
      };
    } catch (error) {
      return {
        ok: false,
        message: `La evaluación quedó registrada, pero la oferta visual no pudo prepararse: ${error.message}`,
      };
    }
  };

  ports.onPrepareNextEvaluationBatch = async (evaluationId) => {
    await ensureWorkspace();
    const request = [...workspace.requests]
      .reverse()
      .find((item) => item.evaluationId === evaluationId);
    if (!request) {
      return { ok: false, message: "La solicitud de la evaluación no existe." };
    }
    try {
      return await prepareEvaluationBatch(request, evaluationId);
    } catch (error) {
      return {
        ok: false,
        message: `No se pudo preparar el siguiente lote: ${error.message}`,
      };
    }
  };

  ports.onReviewEvaluationResult = async (resultId, corrections, reviewState = "reviewed") => {
    const current = workspace.evaluationResults.find(
      (item) => item.id === resultId,
    );
    if (!current) {
      return { ok: false, message: "Resultado no encontrado." };
    }
    const engineReview = applyTeacherReview(current, corrections, {
      reviewState,
    });
    if (!engineReview.ok) return engineReview;
    if (
      reviewState === "approved" &&
      (
        engineReview.result.pendingItems > 0 ||
        (
          engineReview.result.coverage !== null &&
          engineReview.result.coverage < 1
        )
      )
    ) {
      return {
        ok: false,
        code: "pending_review_items",
        message: "No se puede aprobar mientras existan reactivos pendientes de puntuación.",
      };
    }
    let reviewed;
    await commit((domain) => {
      const result = reviewEvaluationResult(domain, resultId, {
        reviewState,
        provisionalScore: engineReview.result.provisionalScore,
        pendingItems: engineReview.result.pendingItems,
        coverage: engineReview.result.coverage,
        teacherCorrections: engineReview.result.teacherCorrections,
        items: engineReview.result.items,
      });
      if (!result.ok) throw makeError(result.code, result.message);
      reviewed = result.result;
      return result.domain;
    });
    return { ok: true, result: reviewed, message: "Resultado revisado." };
  };

  ports.onAggregateEvaluation = (evaluationId) => {
    const results = workspace.evaluationResults.filter(
      (item) => item.evaluationId === evaluationId,
    );
    const aggregate = aggregateEvaluationResults(evaluationId, results);
    if (!aggregate.ok) return aggregate;
    return { ok: true, aggregate: aggregate.aggregate };
  };

  ports.onExportEvaluationCsv = async (evaluationId) => {
    const result = renderEvaluationResultsCsv(
      evaluationId,
      workspace.evaluationResults,
    );
    if (!result.ok) return result;
    const blob = new Blob([result.csv], {
      type: "text/csv;charset=utf-8",
    });
    const saved = await adapter.saveBlob(
      blob,
      `aulion-${evaluationId}-concentrado.csv`,
    );
    return saved
      ? {
          ok: true,
          saved: true,
          message: "Concentrado CSV guardado. Las puntuaciones siguen siendo provisionales.",
        }
      : {
          ok: false,
          cancelled: true,
          message: "Guardado del concentrado cancelado.",
        };
  };

  ports.onSelectImage = async (file) => {
    if (!(file instanceof Blob)) {
      return { ok: false, message: "La imagen seleccionada no es válida." };
    }
    return { ok: true, message: "Imagen preparada localmente; aún no se ha enviado." };
  };
  ports.onRemoveImage = async () => ({ ok: true, message: "Selección retirada." });
  ports.onOfferImage = async ({ file, consent }) => {
    const request = activeRequest(workspace);
    if (!request) return { ok: false, message: "No hay solicitud activa." };
    if (!consent) return { ok: false, message: "Falta el consentimiento." };
    try {
      const fileId = await adapter.putFile(file);
      await prepareOffer(
        request,
        "Interpreta la imagen solo como evidencia. Transcribe lo visible, marca ilegibles y no inventes ni asignes notas oficiales.",
        { files: [fileId] },
      );
      return {
        ok: true,
        offered: true,
        message: "Oferta visual preparada. Usa Enviar a tarea en Deska.",
      };
    } catch (error) {
      return { ok: false, message: `No se pudo preparar la oferta visual: ${error.message}` };
    }
  };

  if (typeof deska.files?.put !== "function") {
    delete ports.onSelectImage;
    delete ports.onRemoveImage;
    delete ports.onOfferImage;
  }

  const mountView = typeof options.mount === "function" ? options.mount : mount;
  mounted = mountView(root, ports);
  return Object.freeze({
    destroy() {
      mounted?.destroy();
      listeners.clear();
    },
    getState: () => snapshotEnvelope(workspace, uiState),
  });
}

if (typeof window !== "undefined" && globalThis.deska) {
  const root = document.getElementById("aulion-root");
  createAulionApp(globalThis.deska, root).catch((error) => {
    const status = document.getElementById("aulion-status");
    if (status) {
      status.textContent = `No se pudo iniciar Aulion: ${error.message}`;
      status.dataset.tone = "danger";
    }
    root?.setAttribute("aria-busy", "false");
  });
}
