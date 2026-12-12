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
  reviewEvaluationResult,
  transitionAttachmentStatus,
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
    ...context,
    level: context.level || "",
    subjectId: context.subjectId || "",
    unitId: context.unitId || "",
    phase: Number.isInteger(context.phase) ? context.phase : 0,
    grade: Number.isInteger(context.grade) ? context.grade : 0,
    reference,
    evaluationId: context.evaluationId || "",
    evaluationPurpose: context.evaluationPurpose || "",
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
  const normalized = typeof value === "string"
    ? value.trim().toLowerCase()
    : "";
  if (normalized === "needs_review" || normalized === "review_required") {
    return "needs_review";
  }
  return "provisional";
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
  const contains = (...values) =>
    !query || values.some((value) => String(value ?? "").toLowerCase().includes(query));
  const filters = isRecord(uiState.filters) ? uiState.filters : {};
  const activityTitle = (activityId) =>
    workspace.activities.find((item) => item.id === activityId)?.title ?? "";
  return {
    ...workspace,
    subjects: workspace.subjects.filter((item) =>
      contains(item.name, item.field),
    ),
    groups: workspace.groups.filter((item) =>
      contains(item.name, item.grade),
    ),
    classes: workspace.classes.filter((item) =>
      contains(item.title, item.state, item.subjectId)
      && (!filters.subjectId || item.subjectId === filters.subjectId)
      && (!filters.state || item.state === filters.state),
    ),
    activities: workspace.activities.filter((item) =>
      contains(item.title, item.objective, item.componentType)
      && (!filters.subjectId || item.subjectId === filters.subjectId)
      && (!filters.type || item.componentType === filters.type),
    ),
    materials: workspace.materials.filter((item) =>
      contains(
        item.kind,
        item.state,
        item.revision,
        activityTitle(item.activityId),
      )
      && (!filters.kind || item.kind === filters.kind)
      && (!filters.state || item.state === filters.state),
    ),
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
  const evidenceLifecycle = createFileLifecycle({
    putFile: typeof deska.files?.put === "function"
      ? (file) => adapter.putFile(file)
      : undefined,
    removeFile: typeof deska.files?.remove === "function"
      ? (fileId) => adapter.removeFile(fileId)
      : undefined,
    maxFiles: 10,
    maxBytes: 10 * 1024 * 1024,
  });
  const listeners = new Set();
  const uiState = {
    selectedView: "home",
    selection: { evaluationId: null },
    filters: {},
    search: "",
    busy: false,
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
    workspace = {
      ...stored,
      profile: isRecord(stored.profile) ? stored.profile : {},
    };
    if (!isRecord(stored.profile)) {
      workspace = await storage.saveState(workspace) ?? workspace;
    }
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
      return hostSafeContext(requestContext(request));
    },

    async submit_activity(input) {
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
          const items = Array.isArray(input.items) ? input.items : [];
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
          const created = createEvaluationResult(domain, {
            id: input.resultId || `result-${input.attemptId}`,
            evaluationId: request.evaluationId,
            requestId: request.requestId,
            evidenceIds: submittedEvidenceIds,
            transcribedText: input.transcribedText ?? input.transcript ?? "",
            items,
            procedures: input.procedures,
            ambiguousSegments: input.ambiguousSegments,
            criteriaScores: input.criteriaScores,
            provisionalScore:
              input.provisionalScore ??
              (provisional.ok ? provisional.provisionalScore : null),
            maxScore:
              input.maxScore ??
              totalMaxScore,
            errors: input.errors,
            feedback: input.feedback,
            reviewState: reviewStateFromAgent(input.reviewState),
            teacherCorrections: [],
            aggregates: input.aggregates,
          });
          if (!created.ok) {
            throw makeError(created.code, created.message);
          }
          const revision = `r${(request.attempts?.length ?? 0) + 1}`;
          responseRevision = revision;
          return {
            ...created.domain,
            requests: created.domain.requests.map((item) =>
              item.requestId === request.requestId
                ? {
                    ...item,
                    revision,
                    state: "VALIDATED",
                    resultId: created.result.id,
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
                    warnings: created.result.ambiguousSegments.length > 0
                      ? [{
                          field: "ambiguousSegments",
                          code: "review_required",
                          message: "Hay fragmentos ilegibles o ambiguos que requieren revisión.",
                        }]
                      : [],
                  }
                : item,
            ),
            evaluations: created.domain.evaluations.map((item) =>
              item.id === request.evaluationId
                ? {
                    ...item,
                    status: created.result.ambiguousSegments.length > 0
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
          items: result.items,
          procedures: result.procedures,
          ambiguousSegments: result.ambiguousSegments,
          criteriaScores: result.criteriaScores,
          provisionalScore: Number.isFinite(result.provisionalScore)
            ? result.provisionalScore
            : 0,
          maxScore: Number.isFinite(result.maxScore) ? result.maxScore : 0,
          feedback: result.feedback,
          isOfficialGrade: false,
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
      uiState.search = "";
      uiState.filters = {};
      notify();
      return { ok: true };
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
        return result.domain;
      });
      return {
        ok: true,
        message: "Perfil docente actualizado.",
        profile: updated,
      };
    },
    async onCreateSubject(input) {
      let created;
      await commit((domain) => {
        const result = createSubject(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        created = result.entity;
        return result.domain;
      });
      return { ok: true, message: "Materia creada.", entity: created };
    },
    async onCreateGroup(input) {
      let created;
      await commit((domain) => {
        const result = createGroup(domain, input);
        if (!result.ok) throw makeError(result.code, result.message);
        created = result.entity;
        return result.domain;
      });
      return { ok: true, message: "Grupo creado.", entity: created };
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
          "Incluye componentParameters planos según la skill; no generes HTML ni JavaScript libre.",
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
    const purposeMap = {
      assess_with_key: "evaluate_with_key",
      generate_reinforcement: "reinforce",
    };
    const purpose = purposeMap[payload.purpose] || payload.purpose;
    let evaluationId = payload.evaluationId || null;
    let evaluation;
    if (evaluationId) {
      evaluation = workspace.evaluations.find((item) => item.id === evaluationId);
      if (!evaluation) {
        return { ok: false, message: "La evaluación elegida no existe." };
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
          answerKey: payload.answerKey
            ? { content: payload.answerKey }
            : null,
        });
        if (!result.ok) throw makeError(result.code, result.message);
        createdEvaluation = result.evaluation;
        return result.domain;
      });
      evaluation = createdEvaluation;
    }

    const added = await evidenceLifecycle.addFiles(payload.files, {
      evaluationId,
      requestId: payload.requestId,
    });
    if (!added.ok) return { ok: false, message: added.message };
    evidenceLifecycle.setConsent(added.added, "evaluación docente local");
    const stored = await evidenceLifecycle.storeConsented(added.added);
    if (!stored.ok) {
      return { ok: false, message: stored.message };
    }

    let request;
    try {
      await commit((domain) => {
        const records = evidenceLifecycle.list().filter(
          (item) => item.evaluationId === evaluationId && item.fileId,
        );
        let next = domain;
        const attachmentIds = [];
        for (const record of records) {
          const attachmentResult = createAttachment(next, {
            id: `attachment-${record.id}`,
            fileName: record.name,
            mimeType: record.mimeType,
            sizeBytes: record.sizeBytes,
            hostFileId: record.fileId,
            status: "stored",
            retention: "until_teacher_removes",
            consent: { version: "r6-v1" },
          });
          if (!attachmentResult.ok) {
            throw makeError(attachmentResult.code, attachmentResult.message);
          }
          next = attachmentResult.domain;
          attachmentIds.push(attachmentResult.attachment.id);
        }
        const evidenceResult = createEvidence(next, {
          id: nextId("evidence"),
          evaluationId,
          attachmentIds,
          sourceKind: "photograph",
          status: "ready",
          consent: { granted: true, version: "r6-v1" },
        });
        if (!evidenceResult.ok) {
          throw makeError(evidenceResult.code, evidenceResult.message);
        }
        next = evidenceResult.domain;
        if (!next.requests.some(
          (item) => item.requestId === payload.requestId &&
            item.confirmed,
        )) {
          const requestResult = createRequestWithWorkflow(next, {
            requestId: payload.requestId,
            requestText: `Interpreta ${records.length} evidencia(s) para ${purpose}.`,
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
            evidenceIds: [evidenceResult.evidence.id],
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
        }
        return next;
      });
    } catch (error) {
      for (const record of evidenceLifecycle.list()) {
        if (record.fileId) {
          try {
            await adapter.removeFile(record.fileId);
          } catch {
            // La referencia local no oculta un fallo de eliminación del host.
          }
        }
      }
      return { ok: false, message: error.message };
    }

    evidenceLifecycle.markOffered(
      evidenceLifecycle.list()
        .filter((item) => item.evaluationId === evaluationId)
        .map((item) => item.id),
    );
    try {
      await prepareOffer(
        request,
        [
          `Interpreta las evidencias de la evaluación ${evaluationId}.`,
          `Finalidad: ${purpose}.`,
          "Devuelve exactamente un resultado estructurado mediante submit_activity.",
          "Incluye requestId, attemptId nuevo, baseRevision, kind=photo_evaluation, evaluationId, evidenceIds, transcribedText, items, procedures, ambiguousSegments, criteriaScores, provisionalScore, errors, feedback, reviewState e isOfficialGrade=false.",
          "No inventes texto, no penalices fragmentos ilegibles y no emitas una calificación oficial.",
        ].join("\n"),
        {
          files: stored.entries
            .filter((item) => item.evaluationId === evaluationId)
            .map((item) => item.fileId)
            .filter(Boolean),
        },
      );
    } catch (error) {
      return {
        ok: false,
        message: `La evaluación quedó registrada, pero la oferta visual no pudo prepararse: ${error.message}`,
      };
    }
    return {
      ok: true,
      offered: true,
      evaluationId,
      requestId: request.requestId,
      message: "Evidencias registradas y oferta de interpretación preparada.",
    };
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
    let reviewed;
    await commit((domain) => {
      const result = reviewEvaluationResult(domain, resultId, {
        reviewState,
        provisionalScore: engineReview.result.provisionalScore,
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
