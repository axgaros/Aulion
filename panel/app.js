import curriculum from "./knowledge/curriculum.json" with { type: "json" };

import {
  approveProposal,
  createAdaptedProposal,
  createInitialState,
  submitProposal,
  transitionToExported,
} from "./js/core.js";
import {
  createActivity,
  createChildRequest,
  createClass,
  createDefaultProfile,
  createGroup,
  createRequest,
  createSubject,
  createUnit,
  linkActivityToClass,
} from "./js/domain.js";
import { createDeskaAdapter } from "./js/deska-adapter.js";
import { createStorageApi } from "./js/storage.js";
import { prepareAgentOffer } from "./js/agent.js";
import {
  listActivityTypes,
  prepareActivity,
  stableStringify,
} from "./js/activity-engine.js";
import {
  renderActivityHtml,
  renderAnswerKey,
  renderPrintableSheet,
} from "./js/export.js";
import { mount } from "./js/ui.js";

const REFERENCES = Object.freeze(curriculum.references ?? []);
const EXPORT_KINDS = Object.freeze(["activity", "worksheet", "key"]);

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
  if (!isRecord(value) || value.schemaVersion !== 2) {
    throw makeError("failed", "El almacenamiento no produjo un snapshot R5 válido.");
  }

  return {
    schemaVersion: 2,
    profile: isRecord(value.profile)
      ? value.profile
      : createDefaultProfile(),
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
    activityId: request.activityId,
    confirmed: request.confirmed,
    requestText: request.requestText,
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

function findReference(topic) {
  const normalized = String(topic ?? "").toLowerCase();
  const enrich = (item) => item
    ? {
        ...item,
        sha256: item.sha256 || curriculum.source?.sha256 || "",
      }
    : null;
  if (normalized.includes("fraccion") || normalized.includes("fracción")) {
    return enrich(REFERENCES.find((item) => item.id.includes("fracciones")));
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

function createRequestWithWorkflow(
  workspace,
  input,
) {
  const result = createRequest(workspace, {
    ...input,
    confirmed: true,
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
  const listeners = new Set();
  const uiState = {
    selectedView: "home",
    selection: {},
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
      profile: isRecord(stored.profile) ? stored.profile : createDefaultProfile(),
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
      return requestContext(request);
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
        const sameFingerprint =
          stableStringify(existingAttempt.proposal) === stableStringify(input);
        if (sameFingerprint) {
          return { ok: true, revision: existingAttempt.revision };
        }
        throw makeError("conflict", "attemptId ya fue usado con contenido distinto.");
      }
      if (input.baseRevision !== currentRequest.revision) {
        throw makeError("conflict", "baseRevision no es la revisión vigente.");
      }

      let responseRevision = null;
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
      await commit((domain) => ({
        ...domain,
        profile: createDefaultProfile(profile),
      }));
      return { ok: true, message: "Preferencias guardadas." };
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
      const reference = findReference(form?.topic);
      if (!reference) {
        return {
          ok: false,
          message: "El tema no pertenece al catálogo curricular verificado. Selecciona una referencia válida.",
        };
      }
      let request;
      await commit((domain) => {
        const selectedClass = domain.classes.find(
          (item) => item.id === uiState.selection.classId,
        ) ?? domain.classes[0] ?? null;
        const result = createRequestWithWorkflow(domain, {
          requestText: form.requestText,
          topic: form.topic,
          durationMinutes: form.durationMinutes,
          resources: form.resources,
          preferences: domain.profile.preferences,
          classId: selectedClass?.id ?? null,
          workflow: "lesson_activity",
          reference,
        });
        if (!result.ok) throw makeError(result.code, result.message);
        request = {
          ...result.request,
          preferredComponentType: form.componentType || null,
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
          `Prepara la solicitud ${request.requestId}. Devuelve una propuesta estructurada completa; no apruebes ni exportes.`,
          `Puedes elegir componentType entre: ${listActivityTypes().join(", ")}.`,
          request.preferredComponentType
            ? `Usa componentType=${request.preferredComponentType}.`
            : "Selecciona el componentType que mejor corresponda al objetivo.",
          "Incluye componentParameters planos según la skill; no generes HTML ni JavaScript libre.",
        ].join("\n"),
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
    async onEvaluateActivity(activityId, criteria) {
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
        child = result.request;
        return result.domain;
      });
      await prepareOffer(
        child,
        "Prepara reactivos objetivos y clave de práctica. No uses notas oficiales ni califiques respuestas abiertas.",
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
      if (EXPORT_KINDS.every((item) => savedKinds.has(item))) {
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
  ports.onSaveHtml = ports.onSaveActivity;
  ports.onOfferAdaptation = async () => {
    const activity = workspace.activities[0];
    if (!activity) {
      return { ok: false, message: "No hay una actividad validada para adaptar." };
    }
    return ports.onAdaptActivity(activity.id, 20);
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
