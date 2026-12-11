import { listActivityTypes } from "./activity-engine.js";

const STATE_LABELS = Object.freeze({
  DRAFT: "Borrador",
  REQUESTED: "Solicitada",
  PROPOSED: "Propuesta recibida",
  VALIDATED: "Validada",
  APPROVED: "Aprobada",
  EXPORTED: "Exportación confirmada",
  INVALID: "Inválida",
  CANCELLED: "Cancelada",
  ERROR: "Error",
});

const ACTION_LABELS = Object.freeze({
  review: "Revisar",
  approve: "Aprobar propuesta",
  saveHtml: "Guardar HTML",
  saveWorksheet: "Guardar ficha",
  saveAnswerKey: "Guardar clave",
  adaptation: "Preparar adaptación",
  selectImage: "Validar imagen",
  removeImage: "Retirar imagen",
  offerImage: "Preparar oferta visual",
});

const ACTION_PORTS = Object.freeze({
  review: "onReview",
  approve: "onApprove",
  saveHtml: "onSaveHtml",
  saveWorksheet: "onSaveWorksheet",
  saveAnswerKey: "onSaveAnswerKey",
});

const VIEW_DEFINITIONS = Object.freeze([
  Object.freeze({ id: "home", label: "Inicio", icon: "home" }),
  Object.freeze({ id: "classes", label: "Mis clases", icon: "classes" }),
  Object.freeze({ id: "activities", label: "Actividades", icon: "activities" }),
  Object.freeze({ id: "materials", label: "Materiales", icon: "materials" }),
  Object.freeze({ id: "subjects", label: "Materias", icon: "subjects" }),
  Object.freeze({ id: "groups", label: "Grupos", icon: "groups" }),
  Object.freeze({ id: "preferences", label: "Preferencias", icon: "preferences" }),
]);

const VIEW_BY_ID = new Map(VIEW_DEFINITIONS.map((view) => [view.id, view]));
const REVIEW_STATES = new Set(["PROPOSED", "VALIDATED", "INVALID", "ERROR", "CANCELLED"]);
const EXPORT_STATES = new Set(["APPROVED", "EXPORTED"]);
const ADAPTATION_STATES = new Set(["PROPOSED", "VALIDATED", "APPROVED", "EXPORTED"]);
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_DIAGNOSTICS = 20;

export const UI_STATIC_IDS = Object.freeze([
  "aulion-root",
  "aulion-title",
  "aulion-status",
  "aulion-context",
  "aulion-request",
  "aulion-proposal",
  "aulion-extensions",
  "aulion-validation",
  "aulion-errors",
  "aulion-actions",
]);

export const UI_PORT_NAMES = Object.freeze([
  "getState",
  "subscribe",
  "onNavigate",
  "onSearch",
  "onFilter",
  "onSaveProfile",
  "onCreateSubject",
  "onCreateGroup",
  "onCreateUnit",
  "onCreateClass",
  "onPrepareRequest",
  "onAdaptActivity",
  "onReinforceActivity",
  "onEvaluateActivity",
  "onReview",
  "onApprove",
  "onSelectActivity",
  "onSaveActivity",
  "onSaveWorksheet",
  "onSaveAnswerKey",
  "onSavePlan",
  "onOfferImage",
  "onSelectImage",
  "onRemoveImage",
  "onOfferAdaptation",
  "onSaveHtml",
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asText(value, limit = 1200) {
  if (typeof value === "string") {
    return value.trim().slice(0, limit);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value).slice(0, limit);
  }

  return "";
}

function firstText(...values) {
  for (const value of values) {
    const text = asText(value);
    if (text) {
      return text;
    }
  }

  return "";
}

function firstRecord(...values) {
  for (const value of values) {
    if (isRecord(value)) {
      return value;
    }
  }

  return null;
}

function listRecords(value, limit = 100) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isRecord).slice(0, limit);
}

function listText(values, limit = 20) {
  if (!Array.isArray(values)) {
    return [];
  }

  return values
    .map((value) => asText(value, 240))
    .filter(Boolean)
    .slice(0, limit);
}

function splitList(value, limit = 20) {
  return asText(value, 1000)
    .split(",")
    .map((item) => item.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, limit);
}

function normalizeState(value) {
  return asText(value, 40).toUpperCase();
}

function normalizeOption(value) {
  const option = asText(value, 1).toUpperCase();
  return /^[A-D]$/.test(option) ? option : "";
}

function normalizeDiagnostics(...sources) {
  const diagnostics = [];
  const seen = new Set();

  for (const source of sources) {
    if (!Array.isArray(source)) {
      continue;
    }

    for (const item of source) {
      const message = isRecord(item) ? asText(item.message, 300) : asText(item, 300);
      const field = isRecord(item) ? asText(item.field, 160) : "";
      const code = isRecord(item) ? asText(item.code, 60) : "";
      const key = `${field}\u0000${code}\u0000${message}`;

      if (!message && !field && !code) {
        continue;
      }
      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      diagnostics.push({ field, code, message });
      if (diagnostics.length === MAX_DIAGNOSTICS) {
        return diagnostics;
      }
    }
  }

  return diagnostics;
}

function getContextValue(context, proposal, ...keys) {
  for (const key of keys) {
    const direct = context[key];
    if (direct !== undefined && direct !== null && direct !== "") {
      return direct;
    }
  }

  for (const key of keys) {
    const fallback = proposal[key];
    if (fallback !== undefined && fallback !== null && fallback !== "") {
      return fallback;
    }
  }

  return "";
}

function normalizeLegacySnapshot(raw) {
  const outer = isRecord(raw) ? raw : {};
  const source = firstRecord(outer.snapshot) ?? outer;
  const stateEnvelope = firstRecord(source.state);
  const context = firstRecord(
    source.context,
    source.teacherContext,
    stateEnvelope?.context,
    outer.context,
  ) ?? {};
  const requestValue = source.request ?? stateEnvelope?.request ?? outer.request;
  const request = firstRecord(requestValue) ?? {};
  const validation = firstRecord(
    source.validation,
    source.activityStatus,
    source.diagnostic,
    stateEnvelope?.validation,
    outer.validation,
  ) ?? {};
  const proposal = firstRecord(
    source.proposal,
    source.currentProposal,
    source.activity,
    stateEnvelope?.proposal,
    outer.proposal,
  );
  const state = normalizeState(firstText(
    source.activityState,
    source.lifecycle,
    source.machineState,
    typeof source.state === "string" ? source.state : "",
    typeof source.status === "string" ? source.status : "",
    stateEnvelope?.status,
    stateEnvelope?.state,
    validation.state,
  ));
  const errors = normalizeDiagnostics(
    validation.errors,
    source.errors,
    stateEnvelope?.errors,
  );
  const warnings = normalizeDiagnostics(
    validation.warnings,
    source.warnings,
    stateEnvelope?.warnings,
  );
  const requestText = firstText(
    typeof requestValue === "string" ? requestValue : "",
    request.text,
    request.instruction,
    request.prompt,
    request.summary,
    source.requestText,
    stateEnvelope?.requestText,
    outer.requestText,
  );
  const revision = firstText(
    validation.revision,
    source.revision,
    stateEnvelope?.revision,
    request.revision,
  );
  const proposalRevision = firstText(
    source.proposalRevision,
    stateEnvelope?.proposalRevision,
    source.displayedProposalRevision,
    revision,
  );
  const reference = firstRecord(
    context.reference,
    source.reference,
    proposal?.reference,
  ) ?? {};
  const busy = Boolean(
    source.busy
    ?? source.loading
    ?? source.isBusy
    ?? source.ui?.busy
    ?? stateEnvelope?.busy,
  );

  return {
    context,
    request,
    requestText,
    proposal,
    validation,
    reference,
    state,
    revision,
    proposalRevision,
    errors,
    warnings,
    busy,
  };
}

function looksLikeR5(source, envelope) {
  return (
    source.schemaVersion === 2
    || isRecord(envelope.domain)
    || Array.isArray(source.subjects)
    || Array.isArray(source.classes)
    || Array.isArray(source.activities)
    || Array.isArray(source.materials)
  );
}

function normalizeWorkspace(raw) {
  const envelope = isRecord(raw) ? raw : {};
  const source = firstRecord(envelope.snapshot) ?? envelope;
  const domain = firstRecord(
    envelope.domain,
    source.domain,
    source.schemaVersion === 2 ? source : null,
  ) ?? source;
  const legacy = normalizeLegacySnapshot(raw);
  const isR5 = looksLikeR5(source, envelope);
  const selectedViewValue = asText(
    envelope.selectedView,
    source.selectedView,
  );
  const selectedView = VIEW_BY_ID.has(selectedViewValue) ? selectedViewValue : "home";
  const selection = firstRecord(
    envelope.selection,
    source.selection,
    envelope.selected,
  ) ?? {};
  const filters = firstRecord(envelope.filters, source.filters, domain.filters) ?? {};
  const activeRequestId = firstText(
    domain.activeRequestId,
    source.activeRequestId,
    envelope.activeRequestId,
  );
  const requests = listRecords(domain.requests ?? source.requests);
  const activeRequest = activeRequestId
    ? requests.find((item) => firstText(item.id, item.requestId) === activeRequestId) ?? null
    : null;

  return {
    envelope,
    source,
    domain,
    isR5,
    isLegacy: !isR5 && Boolean(
      legacy.state
      || legacy.requestText
      || legacy.proposal
      || Object.keys(legacy.context).length > 0
    ),
    legacy,
    profile: firstRecord(domain.profile, source.profile, envelope.profile) ?? {},
    subjects: listRecords(domain.subjects ?? source.subjects),
    groups: listRecords(domain.groups ?? source.groups),
    units: listRecords(domain.units ?? source.units),
    classes: listRecords(domain.classes ?? source.classes),
    activities: listRecords(domain.activities ?? source.activities),
    materials: listRecords(domain.materials ?? source.materials),
    revisions: listRecords(domain.revisions ?? source.revisions),
    requests,
    activeRequest,
    selectedView,
    selection,
    filters,
    search: asText(envelope.search ?? source.search, 240),
    busy: Boolean(envelope.busy ?? source.busy ?? legacy.busy),
  };
}

function entityId(entity, index = 0) {
  return firstText(entity?.id, entity?.requestId, entity?.activityId, `item-${index + 1}`);
}

function entityTitle(entity, fallback = "Sin título") {
  return firstText(
    entity?.title,
    entity?.name,
    entity?.topic,
    entity?.label,
    fallback,
  );
}

function findById(items, id) {
  return items.find((item, index) => entityId(item, index) === id) ?? null;
}

function subjectFor(workspace, subjectId) {
  return workspace.subjects.find((subject, index) => (
    entityId(subject, index) === subjectId
    || firstText(subject.id, subject.name) === subjectId
  )) ?? null;
}

function groupNames(workspace, ids) {
  const source = listText(ids, 12);
  return source
    .map((id) => groupFor(workspace, id)?.name ?? id)
    .filter(Boolean);
}

function groupFor(workspace, groupId) {
  return workspace.groups.find((group, index) => (
    entityId(group, index) === groupId
    || firstText(group.id, group.name) === groupId
  )) ?? null;
}

function unitFor(workspace, unitId) {
  return workspace.units.find((unit, index) => (
    entityId(unit, index) === unitId
    || firstText(unit.id, unit.title) === unitId
  )) ?? null;
}

function revisionFor(workspace, revisionIdentifier) {
  const value = asText(revisionIdentifier, 80);
  return workspace.revisions.find((revision, index) => (
    firstText(revision.id, revision.revision, String(index + 1)) === value
    || firstText(revision.revision) === value
  )) ?? null;
}

function stateTone(state, hasErrors = false) {
  const normalized = normalizeState(state);
  if (hasErrors || normalized === "INVALID" || normalized === "ERROR" || normalized === "FAILED") {
    return "danger";
  }
  if (["VALIDATED", "APPROVED", "EXPORTED", "SAVED", "READY"].includes(normalized)) {
    return "success";
  }
  if (["CANCELLED", "PENDING", "DRAFT"].includes(normalized)) {
    return "warning";
  }
  if (["PROPOSED", "REQUESTED"].includes(normalized)) {
    return "info";
  }
  return "neutral";
}

function stateLabel(value) {
  const state = normalizeState(value);
  return STATE_LABELS[state] ?? (asText(value, 80) || "Sin estado");
}

function makeElement(documentRef, tagName, className = "", text = "") {
  const element = documentRef.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }
  return element;
}

function makeHeading(documentRef, level, text, id = "") {
  const heading = makeElement(documentRef, `h${level}`, "", text);
  if (id) {
    heading.id = id;
  }
  return heading;
}

function makeSection(documentRef, id, title, className = "panel-card") {
  const section = makeElement(documentRef, "section", className);
  const headingId = `${id}-heading`;
  section.id = id;
  section.setAttribute("aria-labelledby", headingId);
  section.append(makeHeading(documentRef, 2, title, headingId));
  return section;
}

function appendEmpty(documentRef, parent, text, title = "") {
  const empty = makeElement(documentRef, "div", "empty-state");
  if (title) {
    empty.append(makeElement(documentRef, "strong", "", title));
  }
  empty.append(makeElement(documentRef, "p", "", text));
  parent.append(empty);
}

function makeBadge(documentRef, text, tone = "neutral", className = "status-pill") {
  const badge = makeElement(documentRef, "span", className, text);
  badge.dataset.tone = tone;
  return badge;
}

function makeMetaRow(documentRef, entries) {
  const row = makeElement(documentRef, "div", "meta-row");
  for (const entry of entries) {
    if (isRecord(entry)) {
      const text = firstText(entry.text);
      if (text) {
        row.append(makeBadge(documentRef, text, entry.tone ?? "neutral", "meta-chip"));
      }
    } else {
      const text = firstText(entry);
      if (text) {
        row.append(makeElement(documentRef, "span", "meta-chip", text));
      }
    }
  }
  return row;
}

function appendDefinition(documentRef, list, label, value) {
  const text = firstText(value);
  if (!text) {
    return;
  }
  list.append(
    makeElement(documentRef, "dt", "", label),
    makeElement(documentRef, "dd", "", text),
  );
}

function appendListBlock(documentRef, parent, title, values) {
  const items = listText(values);
  if (items.length === 0) {
    return;
  }

  const block = makeElement(documentRef, "div", "summary-block");
  block.append(makeHeading(documentRef, 3, title));
  const list = makeElement(documentRef, "ul", "plain-list");
  for (const item of items) {
    list.append(makeElement(documentRef, "li", "", item));
  }
  block.append(list);
  parent.append(block);
}

function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) {
    return "";
  }
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(size < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

function getImageFileId(result) {
  if (typeof result === "string") {
    return asText(result, 200);
  }
  if (!isRecord(result)) {
    return "";
  }
  return firstText(result.fileId, result.id, result.file?.id);
}

function hasFieldDiagnostic(errors, fieldName) {
  return errors.some((error) => (
    error.field === fieldName
    || error.field.startsWith(`${fieldName}.`)
    || error.field.startsWith(`${fieldName}[`)
  ));
}

function hasProposal(view) {
  return Boolean(view.proposal && Object.keys(view.proposal).length > 0);
}

function getLegacyCapabilities(view, ports) {
  const hasPort = (action) => typeof ports[ACTION_PORTS[action]] === "function";
  const proposalReady = hasProposal(view);
  const revisionReady = Boolean(view.revision);

  return Object.freeze({
    review: hasPort("review") && proposalReady && REVIEW_STATES.has(view.state),
    approve: hasPort("approve") && proposalReady && revisionReady && view.state === "VALIDATED",
    saveHtml: hasPort("saveHtml") && proposalReady && revisionReady && EXPORT_STATES.has(view.state),
    saveWorksheet: hasPort("saveWorksheet") && proposalReady && revisionReady && EXPORT_STATES.has(view.state),
    saveAnswerKey: hasPort("saveAnswerKey") && proposalReady && revisionReady && EXPORT_STATES.has(view.state),
  });
}

function getLegacyTone(view, actionError) {
  if (actionError || view.state === "INVALID" || view.state === "ERROR" || view.errors.length > 0) {
    return "danger";
  }
  if (["VALIDATED", "APPROVED", "EXPORTED"].includes(view.state)) {
    return "accent";
  }
  if (view.state === "CANCELLED") {
    return "warning";
  }
  return "neutral";
}

function getLegacyStateMessage(view, options) {
  if (options.actionError) {
    return options.actionError;
  }
  if (options.pendingAction) {
    const label = ACTION_LABELS[options.pendingAction] ?? "La acción";
    return `${label} está en curso. El estado se volverá a leer al terminar.`;
  }
  if (options.loading) {
    return "Leyendo el estado real del panel.";
  }
  if (options.stateReadError) {
    return `No se pudo leer el estado real: ${options.stateReadError}`;
  }
  if (!options.sourceAvailable) {
    return "No hay una fuente de estado conectada. No se muestran datos simulados.";
  }

  switch (view.state) {
    case "DRAFT":
      return "Borrador local. No hay una propuesta recibida.";
    case "REQUESTED":
      return "Solicitud preparada. Esto no indica que una tarea haya iniciado.";
    case "PROPOSED":
      return "Propuesta recibida. Todavía no está validada ni aprobada.";
    case "VALIDATED":
      return "Validación completa. La aprobación sigue pendiente de una persona.";
    case "APPROVED":
      return "Propuesta aprobada por una persona. Solo se habilitan los formatos disponibles.";
    case "EXPORTED":
      return "El estado confirma una exportación. Esto no implica publicación.";
    case "INVALID":
      return "La propuesta es inválida. Revisa los errores y vuelve a registrar un intento.";
    case "CANCELLED":
      return "La solicitud fue cancelada. No se aprueba ni exporta automáticamente.";
    case "ERROR":
      return "El estado reporta un error. Conserva el último material válido y revisa el diagnóstico.";
    default:
      return "Esperando el estado real del panel.";
  }
}

function buildContextSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-context", "Contexto");
  const context = view.context;
  const proposal = view.proposal ?? {};
  const details = makeElement(documentRef, "dl", "context-grid");
  const phase = context.phase ? `Fase ${asText(context.phase, 8)}` : "";
  const grade = context.grade
    ? (Number.isInteger(Number(context.grade))
      ? `${asText(context.grade, 8)}.º grado`
      : asText(context.grade, 40))
    : "";

  appendDefinition(documentRef, details, "Fase", phase);
  appendDefinition(documentRef, details, "Grado", grade);
  appendDefinition(documentRef, details, "Campo", getContextValue(context, proposal, "field", "subject"));
  appendDefinition(
    documentRef,
    details,
    "Duración",
    context.durationMinutes ? `${asText(context.durationMinutes, 6)} min` : "",
  );
  appendDefinition(documentRef, details, "Tema", context.topic);

  if (details.childElementCount > 0) {
    section.append(details);
  } else {
    appendEmpty(
      documentRef,
      section,
      "El contexto de la solicitud se mostrará cuando el host lo entregue.",
    );
  }

  appendListBlock(documentRef, section, "Recursos", context.resources);
  appendListBlock(documentRef, section, "Preferencias", context.preferences);

  const reference = view.reference;
  const referenceId = firstText(reference.id, reference.referenceId);
  const locator = isRecord(reference.locator)
    ? [
      reference.locator.pdfPage ? `PDF p. ${asText(reference.locator.pdfPage, 8)}` : "",
      reference.locator.printedPage ? `Impresa p. ${asText(reference.locator.printedPage, 8)}` : "",
      asText(reference.locator.column, 80),
      asText(reference.locator.heading, 160),
    ].filter(Boolean).join(" · ")
    : firstText(reference.locator);

  if (referenceId || reference.pdaText || locator || reference.sha256) {
    const detailsElement = makeElement(documentRef, "details", "technical-details");
    detailsElement.append(makeElement(documentRef, "summary", "", "Referencia curricular"));
    if (referenceId) {
      const idLine = makeElement(documentRef, "p");
      idLine.append(makeElement(documentRef, "code", "", referenceId));
      detailsElement.append(idLine);
    }
    if (reference.pdaText) {
      detailsElement.append(makeElement(documentRef, "p", "", asText(reference.pdaText, 600)));
    }
    if (locator) {
      detailsElement.append(makeElement(documentRef, "p", "helper-copy", locator));
    }
    if (reference.sha256) {
      const hashLine = makeElement(documentRef, "p", "reference-hash");
      hashLine.append(makeElement(documentRef, "code", "", asText(reference.sha256, 64)));
      detailsElement.append(hashLine);
    }
    section.append(detailsElement);
  }

  return section;
}

function buildRequestSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-request", "Solicitud");
  const requestId = firstText(
    view.request.requestId,
    view.context.requestId,
  );

  if (requestId) {
    section.append(makeMetaRow(documentRef, [requestId]));
  }
  if (view.requestText) {
    section.append(makeElement(documentRef, "p", "request-text", view.requestText));
  } else {
    appendEmpty(documentRef, section, "Esperando el texto de la solicitud activa.");
  }
  return section;
}

function buildProposalSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-proposal", "Propuesta");
  const proposal = view.proposal;
  const invalid = view.state === "INVALID"
    || view.state === "ERROR"
    || (view.errors.length > 0 && !EXPORT_STATES.has(view.state));

  if (invalid) {
    section.setAttribute("aria-invalid", "true");
    if (view.errors.length > 0) {
      section.setAttribute("aria-describedby", "aulion-errors-list");
    }
  }

  if (!hasProposal(view)) {
    appendEmpty(
      documentRef,
      section,
      "La propuesta aparecerá solo cuando el estado real la reciba.",
    );
    return section;
  }

  const title = firstText(proposal.title);
  if (title) {
    section.append(makeHeading(documentRef, 3, title, "aulion-proposal-title"));
  }
  if (proposal.objective) {
    section.append(makeElement(
      documentRef,
      "p",
      "proposal-objective",
      asText(proposal.objective, 500),
    ));
  }

  section.append(makeMetaRow(documentRef, [
    view.proposalRevision ? `Revisión ${view.proposalRevision}` : "",
    proposal.referenceId ? asText(proposal.referenceId, 120) : "",
  ]));

  if (
    view.state === "INVALID"
    && view.proposalRevision
    && view.revision
    && view.proposalRevision !== view.revision
  ) {
    section.append(makeElement(
      documentRef,
      "p",
      "state-note",
      `Último material válido: revisión ${view.proposalRevision}. El intento actual es ${view.revision}.`,
    ));
  }

  const segments = Array.isArray(proposal.segments) ? proposal.segments : [];
  if (segments.length > 0) {
    section.append(makeHeading(documentRef, 3, "Secuencia de clase"));
    const segmentList = makeElement(documentRef, "ol", "segment-list");
    segments.forEach((segment, index) => {
      const item = makeElement(documentRef, "li", "segment-item");
      if (hasFieldDiagnostic(view.errors, `segments.${index}`)) {
        item.setAttribute("aria-invalid", "true");
      }
      const heading = makeElement(documentRef, "div", "item-heading");
      heading.append(
        makeElement(documentRef, "strong", "", firstText(segment.label, `Segmento ${index + 1}`)),
        makeElement(
          documentRef,
          "span",
          "",
          segment.minutes !== undefined ? `${asText(segment.minutes, 6)} min` : "",
        ),
      );
      item.append(heading);
      if (segment.instruction) {
        item.append(makeElement(documentRef, "p", "", asText(segment.instruction, 500)));
      }
      if (segment.resource) {
        item.append(makeElement(
          documentRef,
          "p",
          "item-detail",
          `Recurso: ${asText(segment.resource, 120)}`,
        ));
      }
      segmentList.append(item);
    });
    section.append(segmentList);
  }

  const questions = Array.isArray(proposal.questions) ? proposal.questions : [];
  if (questions.length > 0) {
    section.append(makeHeading(documentRef, 3, "Preguntas"));
    const questionList = makeElement(documentRef, "ol", "question-list");
    questions.forEach((question, index) => {
      const item = makeElement(documentRef, "li", "question-item");
      if (hasFieldDiagnostic(view.errors, `questions.${index}`)) {
        item.setAttribute("aria-invalid", "true");
      }
      const heading = makeElement(documentRef, "div", "item-heading");
      heading.append(
        makeElement(documentRef, "strong", "", firstText(question.question, `Pregunta ${index + 1}`)),
        makeElement(
          documentRef,
          "span",
          "",
          question.points !== undefined ? `${asText(question.points, 4)} pts` : "",
        ),
      );
      item.append(heading);

      const correctOption = normalizeOption(question.correctOption);
      const options = [
        ["A", question.optionA],
        ["B", question.optionB],
        ["C", question.optionC],
        ["D", question.optionD],
      ].filter(([, value]) => asText(value));
      if (options.length > 0) {
        const optionList = makeElement(documentRef, "ol", "option-list");
        for (const [option, value] of options) {
          const optionItem = makeElement(
            documentRef,
            "li",
            "",
            `${option}. ${asText(value, 160)}`,
          );
          if (correctOption === option) {
            optionItem.dataset.correct = "true";
            optionItem.append(makeElement(documentRef, "span", "visually-hidden", " Clave"));
          }
          optionList.append(optionItem);
        }
        item.append(optionList);
      }
      if (question.explanation) {
        item.append(makeElement(
          documentRef,
          "p",
          "item-detail",
          asText(question.explanation, 500),
        ));
      }
      questionList.append(item);
    });
    section.append(questionList);
  }

  return section;
}

function buildValidationSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-validation", "Validación");
  const hasValidation = Object.keys(view.validation).length > 0 || Boolean(view.state);

  if (!hasValidation) {
    appendEmpty(documentRef, section, "Aún no se ha recibido un diagnóstico de validación.");
    return section;
  }

  section.append(makeMetaRow(documentRef, [
    view.state ? stateLabel(view.state) : "",
    view.revision ? `Revisión ${view.revision}` : "",
    `${view.errors.length} ${view.errors.length === 1 ? "error" : "errores"}`,
    `${view.warnings.length} ${view.warnings.length === 1 ? "advertencia" : "advertencias"}`,
  ]));

  if (view.state === "VALIDATED") {
    section.append(makeElement(
      documentRef,
      "p",
      "",
      "La validación no equivale a aprobación. Una persona debe revisar antes de aprobar.",
    ));
  } else if (view.state === "INVALID") {
    section.append(makeElement(
      documentRef,
      "p",
      "",
      "El intento conserva los diagnósticos para una corrección dirigida.",
    ));
  }

  if (view.warnings.length > 0) {
    const warningBlock = makeElement(documentRef, "div", "warning-block");
    warningBlock.append(makeHeading(documentRef, 3, "Advertencias"));
    const list = makeElement(documentRef, "ul", "diagnostic-list");
    for (const warning of view.warnings) {
      const item = makeElement(documentRef, "li", "diagnostic-item");
      if (warning.field || warning.code) {
        const context = [
          warning.field ? `Campo: ${warning.field}` : "",
          warning.code ? `Código: ${warning.code}` : "",
        ].filter(Boolean).join(" · ");
        item.append(makeElement(documentRef, "span", "diagnostic-code", `${context}. `));
      }
      item.append(documentRef.createTextNode(warning.message || "Advertencia sin detalle."));
      list.append(item);
    }
    warningBlock.append(list);
    section.append(warningBlock);
  }
  return section;
}

function buildErrorsSection(documentRef, view) {
  const section = makeSection(
    documentRef,
    "aulion-errors",
    "Errores",
    "panel-card panel-card--diagnostic",
  );
  section.dataset.hasErrors = view.errors.length > 0 ? "true" : "false";

  if (view.errors.length === 0) {
    appendEmpty(
      documentRef,
      section,
      Object.keys(view.validation).length > 0 || view.state
        ? "Sin errores reportados por el estado actual."
        : "Sin diagnóstico disponible para mostrar.",
    );
    return section;
  }

  const list = makeElement(documentRef, "ol", "diagnostic-list");
  list.id = "aulion-errors-list";
  for (const error of view.errors) {
    const item = makeElement(documentRef, "li", "diagnostic-item");
    if (error.field || error.code) {
      const context = [
        error.field ? `Campo: ${error.field}` : "",
        error.code ? `Código: ${error.code}` : "",
      ].filter(Boolean).join(" · ");
      item.append(makeElement(documentRef, "span", "diagnostic-code", `${context}. `));
    }
    item.append(documentRef.createTextNode(error.message || "Error sin detalle."));
    list.append(item);
  }
  section.append(list);
  return section;
}

function buildAdaptationBlock(documentRef, view, options) {
  const block = makeElement(documentRef, "div", "extension-block");
  block.append(
    makeHeading(documentRef, 3, "Adaptación a 20 minutos"),
    makeElement(
      documentRef,
      "p",
      "extension-copy",
      "Conserva el objetivo, la referencia y las preguntas de la propuesta actual.",
    ),
    makeElement(
      documentRef,
      "p",
      "extension-note",
      "Solo prepara una oferta. No inicia la tarea: Deska pedirá confirmar Enviar a tarea.",
    ),
  );
  const actions = makeElement(documentRef, "div", "extension-actions");
  const button = makeElement(
    documentRef,
    "button",
    "",
    options.pendingAction === "adaptation"
      ? "Preparando oferta de adaptación..."
      : "Preparar adaptación a 20 min",
  );
  button.type = "button";
  button.dataset.extensionAction = "adaptation";
  button.disabled = Boolean(options.pendingAction || view.busy);
  button.addEventListener("click", () => {
    void options.onExtensionAction("adaptation");
  });
  actions.append(button);
  block.append(actions);
  return block;
}

function buildImageBlock(documentRef, view, options) {
  const block = makeElement(documentRef, "div", "extension-block");
  block.append(
    makeHeading(documentRef, 3, "Imagen de trabajo"),
    makeElement(
      documentRef,
      "p",
      "extension-copy",
      "PNG, JPEG o WebP, una imagen y hasta 10 MB. La vista previa es local; Aulion no analiza la imagen aquí.",
    ),
    makeElement(
      documentRef,
      "p",
      "extension-note",
      "No incluyas nombres, notas oficiales ni personas identificables. La tarea debe transcribir, marcar lo ilegible y no inventar contenido.",
    ),
  );

  const form = makeElement(documentRef, "div", "extension-form");
  const selection = options.imageSelection;
  const controlsDisabled = Boolean(options.pendingAction || view.busy);
  const helpId = "aulion-image-help";
  const errorId = "aulion-image-error";

  if (!selection) {
    const field = makeElement(documentRef, "div", "control-field");
    const label = makeElement(documentRef, "label", "control-label", "Seleccionar imagen");
    label.htmlFor = "aulion-image-input";
    const input = makeElement(documentRef, "input", "file-input");
    input.id = "aulion-image-input";
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";
    input.disabled = controlsDisabled;
    input.setAttribute("aria-describedby", options.imageError ? `${helpId} ${errorId}` : helpId);
    input.dataset.focusKey = "image-input";
    if (options.imageError) {
      input.setAttribute("aria-invalid", "true");
    }
    input.addEventListener("change", () => {
      void options.onImageFile(input.files?.[0] ?? null);
    });
    field.append(
      label,
      input,
      makeElement(
        documentRef,
        "p",
        "helper-copy",
        "Se aceptan image/png, image/jpeg e image/webp de hasta 10 MB.",
      ),
    );
    form.append(field);
  } else {
    const selected = makeElement(documentRef, "div", "image-selection");
    const frame = makeElement(documentRef, "div", "image-preview-frame");
    const preview = makeElement(documentRef, "img", "image-preview");
    preview.src = selection.previewUrl;
    preview.alt = `Vista previa local de ${selection.name}`;
    frame.append(preview);
    selected.append(
      frame,
      makeMetaRow(documentRef, [
        selection.name,
        selection.type,
        formatFileSize(selection.size),
      ]),
    );
    form.append(selected);

    const removeActions = makeElement(documentRef, "div", "extension-actions");
    const removeButton = makeElement(
      documentRef,
      "button",
      "",
      options.pendingAction === "removeImage" ? "Retirando imagen..." : "Retirar imagen",
    );
    removeButton.type = "button";
    removeButton.dataset.extensionAction = "removeImage";
    removeButton.dataset.focusKey = "remove-image";
    removeButton.disabled = controlsDisabled;
    removeButton.addEventListener("click", () => {
      void options.onRemoveImage();
    });
    removeActions.append(removeButton);
    form.append(removeActions);

    const consentRow = makeElement(documentRef, "div", "consent-row");
    const consent = makeElement(documentRef, "input");
    consent.id = "aulion-image-consent";
    consent.type = "checkbox";
    consent.checked = options.imageConsent;
    consent.disabled = controlsDisabled;
    consent.setAttribute("aria-describedby", "aulion-image-consent-help");
    consent.addEventListener("change", () => {
      options.onImageConsent(Boolean(consent.checked));
    });
    const consentLabel = makeElement(
      documentRef,
      "label",
      "",
      "Confirmo que acepto ofrecer esta imagen a la tarea elegida y que no contiene nombres, notas oficiales ni personas identificables.",
    );
    consentLabel.htmlFor = consent.id;
    consentRow.append(consent, consentLabel);
    form.append(consentRow);

    form.append(makeElement(
      documentRef,
      "p",
      "extension-note",
      "La oferta explicará a la tarea que debe transcribir, marcar lo ilegible y no inventar contenido.",
    ));

    const offerActions = makeElement(documentRef, "div", "extension-actions");
    const offerButton = makeElement(
      documentRef,
      "button",
      "",
      options.pendingAction === "offerImage"
        ? "Preparando oferta visual..."
        : "Preparar oferta visual",
    );
    offerButton.type = "button";
    offerButton.dataset.extensionAction = "offerImage";
    offerButton.dataset.focusKey = "offer-image";
    offerButton.disabled = Boolean(
      !options.imageConsent
      || options.imageError
      || options.pendingAction
      || view.busy,
    );
    offerButton.setAttribute("aria-describedby", "aulion-image-consent-help");
    offerButton.addEventListener("click", () => {
      void options.onOfferImage();
    });
    offerActions.append(offerButton);
    form.append(offerActions);
  }

  const help = makeElement(
    documentRef,
    "p",
    "visually-hidden",
    "La imagen se valida por tipo MIME y tamaño antes de preparar la oferta.",
  );
  help.id = helpId;
  form.append(help);

  if (selection) {
    const consentHelp = makeElement(
      documentRef,
      "p",
      "visually-hidden",
      "La oferta visual solo puede prepararse después de marcar este consentimiento.",
    );
    consentHelp.id = "aulion-image-consent-help";
    form.append(consentHelp);
  }

  if (options.imageError) {
    const error = makeElement(documentRef, "p", "control-error", options.imageError);
    error.id = errorId;
    error.setAttribute("role", "alert");
    form.append(error);
  }

  block.append(form);
  return block;
}

function buildExtensionsSection(documentRef, view, ports, options) {
  const adaptationAvailable =
    hasProposal(view)
    && ADAPTATION_STATES.has(view.state)
    && typeof ports.onOfferAdaptation === "function";
  const imageAvailable = typeof ports.onOfferImage === "function";

  if (!adaptationAvailable && !imageAvailable) {
    return null;
  }

  const section = makeSection(documentRef, "aulion-extensions", "Ampliaciones");
  section.setAttribute("aria-busy", options.pendingAction ? "true" : "false");
  const grid = makeElement(documentRef, "div", "extension-grid");
  if (adaptationAvailable) {
    grid.append(buildAdaptationBlock(documentRef, view, options));
  }
  if (imageAvailable) {
    grid.append(buildImageBlock(documentRef, view, options));
  }
  section.append(grid);
  return section;
}

function buildLegacyActionButton(documentRef, action, capabilities, pendingAction, onAction) {
  if (!capabilities[action]) {
    return null;
  }
  const button = makeElement(
    documentRef,
    "button",
    "",
    pendingAction === action ? `${ACTION_LABELS[action]}…` : ACTION_LABELS[action],
  );
  button.type = "button";
  button.dataset.action = action;
  button.dataset.focusKey = `legacy-${action}`;
  button.disabled = Boolean(pendingAction);
  if (action === "approve") {
    button.dataset.variant = "primary";
  }
  button.addEventListener("click", () => {
    void onAction(action);
  });
  return button;
}

function buildLegacyActionsSection(documentRef, view, ports, options) {
  const section = makeElement(documentRef, "footer", "action-bar");
  section.id = "aulion-actions";
  section.setAttribute("aria-labelledby", "aulion-actions-heading");
  section.setAttribute("aria-busy", options.pendingAction ? "true" : "false");

  const intro = makeElement(documentRef, "div");
  intro.append(
    makeHeading(documentRef, 2, "Revisión y guardado", "aulion-actions-heading"),
    makeElement(
      documentRef,
      "p",
      "action-help",
      options.pendingAction
        ? "La acción está en curso; el estado no se modifica de forma optimista."
        : "Solo aparecen controles habilitados por el estado y los callbacks reales.",
    ),
  );
  section.append(intro);

  const capabilities = getLegacyCapabilities(view, ports);
  const clusters = makeElement(documentRef, "div", "action-cluster");
  const reviewGroup = makeElement(documentRef, "div", "action-group");
  const exportGroup = makeElement(documentRef, "div", "action-group");

  for (const action of ["review", "approve"]) {
    const button = buildLegacyActionButton(
      documentRef,
      action,
      capabilities,
      options.pendingAction,
      options.onAction,
    );
    if (button) {
      reviewGroup.append(button);
    }
  }
  for (const action of ["saveHtml", "saveWorksheet", "saveAnswerKey"]) {
    const button = buildLegacyActionButton(
      documentRef,
      action,
      capabilities,
      options.pendingAction,
      options.onAction,
    );
    if (button) {
      exportGroup.append(button);
    }
  }
  if (reviewGroup.childElementCount > 0) {
    clusters.append(reviewGroup);
  }
  if (exportGroup.childElementCount > 0) {
    clusters.append(exportGroup);
  }
  if (clusters.childElementCount > 0) {
    section.append(clusters);
  } else {
    intro.querySelector(".action-help").textContent =
      "No hay controles humanos habilitados por el estado real.";
  }
  return section;
}

function buildLegacyWorkspace(documentRef, view, ports, options) {
  const wrapper = makeElement(documentRef, "div", "legacy-workspace");
  wrapper.append(
    buildContextSection(documentRef, view),
    buildRequestSection(documentRef, view),
    buildProposalSection(documentRef, view),
  );
  const extensions = buildExtensionsSection(documentRef, view, ports, options);
  if (extensions) {
    wrapper.append(extensions);
  }
  wrapper.append(
    buildValidationSection(documentRef, view),
    buildErrorsSection(documentRef, view),
  );
  return wrapper;
}

function getWorkspaceTone(workspace, options) {
  if (options.actionError || options.stateReadError || workspace.legacy.errors.length > 0) {
    return "danger";
  }
  if (workspace.isLegacy) {
    return getLegacyTone(workspace.legacy, options.actionError);
  }
  if (options.pendingAction || workspace.busy) {
    return "info";
  }
  return workspace.isR5 ? "success" : "neutral";
}

function getWorkspaceStatus(workspace, options) {
  if (options.actionError) {
    return options.actionError;
  }
  if (options.pendingAction) {
    return `${options.pendingLabel || "La acción"} está en curso. El espacio se actualizará al terminar.`;
  }
  if (options.loading) {
    return "Leyendo el espacio docente local.";
  }
  if (options.stateReadError) {
    return `No se pudo leer el estado real: ${options.stateReadError}`;
  }
  if (!options.sourceAvailable) {
    return "No hay una fuente de estado conectada. No se muestran datos simulados.";
  }
  if (workspace.isLegacy) {
    return getLegacyStateMessage(workspace.legacy, options);
  }
  if (workspace.isR5) {
    const confirmed = workspace.profile.confirmed === true
      ? "Perfil confirmado"
      : "Perfil por confirmar";
    return `Espacio local disponible. ${confirmed}. Las acciones se habilitan únicamente cuando su callback está conectado.`;
  }
  return "Esperando un snapshot docente R5 o el flujo D0 compatible.";
}

function makeNavButton(documentRef, view, selectedView, options, canNavigate) {
  const button = makeElement(documentRef, "button", "nav-control");
  button.type = "button";
  button.dataset.navView = view.id;
  button.dataset.focusKey = `nav-${view.id}`;
  button.disabled = !canNavigate;
  if (!canNavigate) {
    button.setAttribute("aria-disabled", "true");
  }
  if (view.id === selectedView) {
    button.setAttribute("aria-current", "page");
  }
  button.append(
    makeElement(documentRef, "span", `nav-glyph nav-glyph--${view.icon}`, ""),
    makeElement(documentRef, "span", "", view.label),
  );
  button.firstElementChild.setAttribute("aria-hidden", "true");
  if (canNavigate) {
    button.addEventListener("click", () => {
      void options.onNavigate(view.id);
    });
  }
  return button;
}

function buildSidebar(documentRef, workspace, options) {
  const sidebar = makeElement(documentRef, "aside", "workspace-sidebar");
  sidebar.setAttribute("aria-label", "Navegación principal");
  const canNavigate = typeof options.ports.onNavigate === "function";

  const brand = makeElement(documentRef, "div", "brand-lockup");
  const mark = makeElement(documentRef, "img", "brand-mark");
  mark.src = "./icon.svg";
  mark.alt = "";
  mark.width = 28;
  mark.height = 28;
  const brandText = makeElement(documentRef, "div");
  brandText.append(
    makeHeading(documentRef, 1, "Aulion", "aulion-title"),
    makeElement(documentRef, "p", "", "Espacio docente local"),
  );
  brand.append(mark, brandText);
  sidebar.append(brand);

  const nav = makeElement(documentRef, "nav", "primary-nav");
  nav.setAttribute("aria-label", "Secciones");
  const list = makeElement(documentRef, "ul");
  for (const view of VIEW_DEFINITIONS) {
    const item = makeElement(documentRef, "li");
    item.append(makeNavButton(documentRef, view, options.selectedView, options, canNavigate));
    list.append(item);
  }
  nav.append(list);
  sidebar.append(nav);

  if (workspace.subjects.length > 0) {
    const tree = makeElement(documentRef, "div", "sidebar-tree");
    tree.append(makeElement(documentRef, "p", "sidebar-section-label", "Materias"));
    for (const subject of workspace.subjects.slice(0, 7)) {
      const subjectId = firstText(subject.id, subject.name);
      const row = makeElement(documentRef, "div", "tree-subject");
      const subjectClasses = workspace.classes.filter((entry) => firstText(entry.subjectId) === subjectId).length;
      row.append(
        makeElement(documentRef, "span", "", entityTitle(subject, "Materia")),
        makeElement(documentRef, "small", "", String(subjectClasses)),
      );
      tree.append(row);
    }
    sidebar.append(tree);
  }

  if (isRecord(workspace.profile) && Object.keys(workspace.profile).length > 0) {
    const profile = makeElement(documentRef, "div", "sidebar-profile");
    const grade = firstText(workspace.profile.grade);
    const phase = firstText(workspace.profile.phase);
    const field = firstText(workspace.profile.field);
    profile.append(
      makeElement(documentRef, "p", "sidebar-profile-label", "Perfil docente"),
      makeElement(
        documentRef,
        "p",
        "sidebar-profile-value",
        [
          grade ? `${grade}.º grado` : "",
          phase ? `Fase ${phase}` : "",
          field,
        ].filter(Boolean).join(" · ") || "Sin perfil confirmado",
      ),
    );
    sidebar.append(profile);
  }

  return sidebar;
}

function buildTopbar(documentRef, workspace, options) {
  const topbar = makeElement(documentRef, "header", "workspace-topbar");
  const breadcrumb = makeElement(
    documentRef,
    "p",
    "breadcrumb",
    `Aulion / ${VIEW_BY_ID.get(options.selectedView)?.label ?? "Inicio"}`,
  );
  let badgeText = "Local";
  if (options.pendingAction) {
    badgeText = "Actualizando";
  } else if (options.actionError || options.stateReadError) {
    badgeText = "Atención";
  } else if (workspace.isLegacy) {
    badgeText = stateLabel(workspace.legacy.state);
    if (workspace.legacy.state === "EXPORTED") {
      badgeText = "Exportado";
    }
  } else if (workspace.busy) {
    badgeText = "Actualizando";
  }
  const badge = makeBadge(
    documentRef,
    badgeText,
    getWorkspaceTone(workspace, options),
    "state-badge",
  );
  badge.setAttribute("aria-label", `Estado: ${badgeText}`);
  if (workspace.isLegacy && workspace.legacy.state === "EXPORTED") {
    badge.append(makeElement(
      documentRef,
      "span",
      "visually-hidden",
      " Exportación confirmada",
    ));
    badge.setAttribute("aria-label", "Estado: Exportación confirmada");
  }
  topbar.append(breadcrumb, badge);
  return topbar;
}

function buildPageHeader(documentRef, kicker, title, description = "", actions = null) {
  const header = makeElement(documentRef, "header", "page-header");
  header.append(makeElement(documentRef, "p", "page-kicker", kicker));
  const row = makeElement(documentRef, "div", "page-header-row");
  const copy = makeElement(documentRef, "div");
  copy.append(makeHeading(documentRef, 2, title, `${kicker.toLowerCase().replace(/\s+/g, "-")}-heading`));
  if (description) {
    copy.append(makeElement(documentRef, "p", "page-description", description));
  }
  row.append(copy);
  if (actions) {
    row.append(actions);
  }
  header.append(row);
  return header;
}

function makeSelect(documentRef, {
  label,
  name,
  value = "",
  options = [],
  filterKey = "",
  focusKey = "",
  onChange = null,
  disabled = false,
}) {
  const field = makeElement(documentRef, "label", "select-field");
  field.append(makeElement(documentRef, "span", "", label));
  const select = makeElement(documentRef, "select");
  select.name = name;
  select.disabled = disabled;
  if (focusKey) {
    select.dataset.focusKey = focusKey;
  }
  for (const option of options) {
    const optionElement = makeElement(documentRef, "option", "", option.label);
    optionElement.value = option.value;
    optionElement.selected = option.value === value;
    select.append(optionElement);
  }
  if (filterKey) {
    select.dataset.filterKey = filterKey;
  }
  if (onChange) {
    select.addEventListener("change", () => onChange(select.value));
  }
  field.append(select);
  return field;
}

function buildToolbar(documentRef, workspace, options, kind) {
  const hasSearch = typeof options.ports.onSearch === "function";
  const hasFilter = typeof options.ports.onFilter === "function";
  if (!hasSearch && !hasFilter) {
    return null;
  }

  const toolbar = makeElement(documentRef, "section", "toolbar");
  toolbar.setAttribute("aria-label", "Búsqueda y filtros");

  if (hasSearch) {
    const form = makeElement(documentRef, "form", "search-form");
    form.dataset.focusKey = "search-form";
    const field = makeElement(documentRef, "div", "search-field");
    const label = makeElement(documentRef, "label", "visually-hidden", "Buscar");
    label.htmlFor = "aulion-search";
    const input = makeElement(documentRef, "input");
    input.id = "aulion-search";
    input.name = "search";
    input.type = "search";
    input.value = options.search;
    input.placeholder = "Buscar títulos, objetivos o etiquetas";
    input.autocomplete = "off";
    input.dataset.focusKey = "search-input";
    field.append(label, input);
    const submit = makeElement(documentRef, "button", "", "Buscar");
    submit.type = "submit";
    submit.dataset.variant = "quiet";
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void options.onSearch(input.value);
    });
    form.append(field, submit);
    toolbar.append(form);
  }

  if (hasFilter) {
    const filters = makeElement(documentRef, "div", "filter-row");
    if (kind === "activities") {
      const typeValue = firstText(options.filters.type);
      filters.append(makeSelect(documentRef, {
        label: "Tipo",
        name: "type",
        value: typeValue,
        focusKey: "filter-type",
        options: [
          { value: "", label: "Todos los tipos" },
          ...Array.from(new Set(workspace.activities.map((item) => firstText(item.componentType)).filter(Boolean)))
            .map((value) => ({ value, label: value })),
        ],
        onChange: (value) => options.onFilter({ ...options.filters, type: value }),
      }));
    } else if (kind === "materials") {
      filters.append(makeSelect(documentRef, {
        label: "Formato",
        name: "kind",
        value: firstText(options.filters.kind),
        focusKey: "filter-kind",
        options: [
          { value: "", label: "Todos los formatos" },
          ...Array.from(new Set(workspace.materials.map((item) => firstText(item.kind)).filter(Boolean)))
            .map((value) => ({ value, label: value })),
        ],
        onChange: (value) => options.onFilter({ ...options.filters, kind: value }),
      }));
    } else {
      filters.append(makeSelect(documentRef, {
        label: "Materia",
        name: "subjectId",
        value: firstText(options.filters.subjectId),
        focusKey: "filter-subject",
        options: [
          { value: "", label: "Todas las materias" },
          ...workspace.subjects.map((subject) => ({
            value: firstText(subject.id, subject.name),
            label: entityTitle(subject, "Materia"),
          })),
        ],
        onChange: (value) => options.onFilter({ ...options.filters, subjectId: value }),
      }));
    }

    filters.append(makeSelect(documentRef, {
      label: "Estado",
      name: "state",
      value: firstText(options.filters.state),
      focusKey: "filter-state",
      options: [
        { value: "", label: "Todos los estados" },
        ...Array.from(new Set(
          (kind === "activities" ? workspace.activities : workspace.classes)
            .map((item) => firstText(item.state))
            .filter(Boolean),
        )).map((value) => ({ value, label: stateLabel(value) })),
      ],
      onChange: (value) => options.onFilter({ ...options.filters, state: value }),
    }));
    toolbar.append(filters);
  }
  return toolbar;
}

function makeFormField(documentRef, {
  label,
  name,
  type = "text",
  value = "",
  placeholder = "",
  help = "",
  required = false,
  wide = false,
  focusKey = "",
}) {
  const field = makeElement(documentRef, "label", `form-field${wide ? " form-field--wide" : ""}`);
  field.append(makeElement(documentRef, "span", "", label));
  const input = makeElement(documentRef, "input");
  input.name = name;
  input.type = type;
  input.value = value;
  input.placeholder = placeholder;
  input.required = required;
  if (focusKey) {
    input.dataset.focusKey = focusKey;
  }
  field.append(input);
  if (help) {
    field.append(makeElement(documentRef, "span", "field-help", help));
  }
  return field;
}

function makeTextareaField(documentRef, {
  label,
  name,
  value = "",
  placeholder = "",
  help = "",
  required = false,
  wide = true,
  focusKey = "",
}) {
  const field = makeElement(documentRef, "label", `form-field${wide ? " form-field--wide" : ""}`);
  field.append(makeElement(documentRef, "span", "", label));
  const input = makeElement(documentRef, "textarea");
  input.name = name;
  input.value = value;
  input.placeholder = placeholder;
  input.required = required;
  if (focusKey) {
    input.dataset.focusKey = focusKey;
  }
  field.append(input);
  if (help) {
    field.append(makeElement(documentRef, "span", "field-help", help));
  }
  return field;
}

function buildPreparationPanel(documentRef, workspace, options, selectedActivity = null) {
  if (typeof options.ports.onPrepareRequest !== "function") {
    return null;
  }
  const panel = makeElement(documentRef, "section", "panel-card form-panel");
  panel.setAttribute("aria-labelledby", "prepare-heading");
  panel.append(
    makeHeading(documentRef, 2, selectedActivity ? "Preparar desde esta actividad" : "Preparar una clase", "prepare-heading"),
    makeElement(
      documentRef,
      "p",
      "helper-copy",
      "Describe el resultado esperado. Aulion preparará una solicitud confirmada y una oferta para revisar en Deska.",
    ),
  );

  const form = makeElement(documentRef, "form", "form-panel");
  const grid = makeElement(documentRef, "div", "form-grid");
  const duration = firstText(
    selectedActivity?.durationMinutes,
    workspace.profile.defaultMinutes,
    "30",
  );
  grid.append(
    makeTextareaField(documentRef, {
      label: "Solicitud",
      name: "requestText",
      value: "",
      placeholder: "Ej. Una clase breve sobre fracciones equivalentes con ficha y clave.",
      required: true,
      focusKey: "prepare-request",
    }),
    makeFormField(documentRef, {
      label: "Tema",
      name: "topic",
      value: firstText(selectedActivity?.title, workspace.activeRequest?.requestText),
      required: true,
    }),
    makeFormField(documentRef, {
      label: "Objetivo",
      name: "objective",
      value: firstText(selectedActivity?.objective),
    }),
    makeFormField(documentRef, {
      label: "Duración (min)",
      name: "durationMinutes",
      type: "number",
      value: duration,
      required: true,
    }),
    makeFormField(documentRef, {
      label: "Recursos",
      name: "resources",
      value: listText(workspace.profile.resources).join(", "),
      help: "Separa los recursos con comas.",
    }),
    makeSelect(documentRef, {
      label: "Tipo de componente",
      name: "componentType",
      value: selectedActivity?.componentType ?? "",
      options: [
        { value: "", label: "Automático según el objetivo" },
        ...listActivityTypes().map((type) => ({ value: type, label: type })),
      ],
    }),
  );

  const actions = makeElement(documentRef, "div", "form-actions");
  const submission = makeElement(documentRef, "button", "", "Preparar solicitud");
  submission.type = "submit";
  submission.dataset.variant = "primary";
  submission.dataset.focusKey = "prepare-submit";
  submission.disabled = Boolean(options.pendingAction || workspace.busy);
  actions.append(submission);
  form.append(grid, actions);
  if (options.formError) {
    form.prepend(makeElement(documentRef, "p", "form-error", options.formError));
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void options.onPrepareForm(form);
  });
  panel.append(form);
  return panel;
}

function buildSummary(documentRef, workspace) {
  const list = makeElement(documentRef, "dl", "summary-grid");
  const entries = [
    ["Clases", workspace.classes.length, "organizadas"],
    ["Actividades", workspace.activities.length, "reutilizables"],
    ["Materiales", workspace.materials.length, "derivados"],
    ["Revisiones", workspace.revisions.length, "con procedencia"],
  ];
  for (const [label, value, note] of entries) {
    const item = makeElement(documentRef, "div", "summary-item");
    item.append(
      makeElement(documentRef, "dt", "", label),
      makeElement(documentRef, "dd", "", String(value)),
      makeElement(documentRef, "span", "summary-note", note),
    );
    list.append(item);
  }
  return list;
}

function buildRecentCard(documentRef, workspace, type, entity, index) {
  const card = makeElement(documentRef, "article", "recent-card");
  card.append(
    makeElement(documentRef, "p", "eyebrow", type),
    makeHeading(documentRef, 3, entityTitle(entity)),
  );
  if (type === "Clase") {
    const subject = subjectFor(workspace, firstText(entity.subjectId));
    card.append(makeMetaRow(documentRef, [
      subject ? entityTitle(subject) : "",
      entity.durationMinutes ? `${asText(entity.durationMinutes, 6)} min` : "",
      entity.state ? stateLabel(entity.state) : "",
    ]));
  } else if (type === "Actividad") {
    card.append(makeMetaRow(documentRef, [
      firstText(entity.componentType),
      entity.objective ? asText(entity.objective, 160) : "",
    ]));
  } else {
    card.append(makeMetaRow(documentRef, [
      firstText(entity.kind),
      entity.state ? stateLabel(entity.state) : `Revisión ${firstText(entity.revision, index + 1)}`,
    ]));
  }
  return card;
}

function buildHome(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(
    buildPageHeader(
      documentRef,
      "Inicio",
      workspace.isLegacy ? "Solicitud docente activa" : "Tu taller de clase continua",
      workspace.isLegacy
        ? "Revisa el contexto, la propuesta y su estado real. La aprobación y el guardado permanecen bajo control humano."
        : "Prepara, adapta y reutiliza materiales desde un espacio local que conserva la relación entre clases, actividades y revisiones.",
    ),
  );

  if (workspace.isLegacy) {
    content.append(buildLegacyWorkspace(documentRef, workspace.legacy, options.ports, options));
    return content;
  }

  const preparation = buildPreparationPanel(documentRef, workspace, options);
  if (preparation) {
    content.append(preparation);
  }

  content.append(buildSummary(documentRef, workspace));

  if (workspace.legacy.proposal) {
    content.append(buildLegacyWorkspace(
      documentRef,
      workspace.legacy,
      options.ports,
      options,
    ));
  }

  const recents = makeElement(documentRef, "section", "panel-card");
  const header = makeElement(documentRef, "div", "section-header");
  header.append(
    makeHeading(documentRef, 2, "Trabajo reciente"),
    makeElement(documentRef, "span", "section-count", "Datos del snapshot local"),
  );
  recents.append(header);
  const cards = [
    ...workspace.classes.slice(0, 2).map((item, index) => ["Clase", item, index]),
    ...workspace.activities.slice(0, 2).map((item, index) => ["Actividad", item, index]),
    ...workspace.materials.slice(0, 2).map((item, index) => ["Material", item, index]),
  ];
  if (cards.length === 0) {
    appendEmpty(
      documentRef,
      recents,
      "Crea el primer perfil, materia, grupo o clase cuando los callbacks del workspace estén conectados.",
      "El espacio está listo",
    );
  } else {
    const grid = makeElement(documentRef, "div", "recent-grid");
    for (const [type, entity, index] of cards) {
      grid.append(buildRecentCard(documentRef, workspace, type, entity, index));
    }
    recents.append(grid);
  }
  content.append(recents);
  return content;
}

function buildTechnicalDetails(documentRef, entity) {
  const details = makeElement(documentRef, "details", "technical-details");
  details.append(makeElement(documentRef, "summary", "", "Detalles técnicos"));
  const list = makeElement(documentRef, "dl", "technical-grid");
  appendDefinition(documentRef, list, "ID", firstText(entity.id));
  appendDefinition(documentRef, list, "Solicitud", firstText(entity.requestId));
  appendDefinition(documentRef, list, "Revisión", firstText(entity.revision));
  appendDefinition(documentRef, list, "Procedencia", firstText(entity.origin));
  appendDefinition(documentRef, list, "Actualizado", firstText(entity.updatedAt, entity.createdAt));
  if (list.childElementCount > 0) {
    details.append(list);
  } else {
    details.append(makeElement(documentRef, "p", "helper-copy", "Sin metadatos adicionales."));
  }
  return details;
}

function createEntityListButton(documentRef, selected, label, options) {
  const button = makeElement(documentRef, "button", "entity-card-button");
  button.type = "button";
  button.disabled = !options;
  if (!options) {
    return button;
  }
  button.setAttribute("aria-pressed", selected ? "true" : "false");
  button.dataset.focusKey = options.focusKey;
  button.addEventListener("click", () => {
    options.onSelect();
  });
  button.append(label);
  return button;
}

function buildClasses(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(buildPageHeader(
    documentRef,
    "Mis clases",
    "Clases y unidades",
    "Cada clase relaciona materia, grupo, unidad, tiempo y actividades reutilizables.",
  ));
  const toolbar = buildToolbar(documentRef, workspace, options, "classes");
  if (toolbar) {
    content.append(toolbar);
  }
  const selectedId = options.selectedClassId || entityId(workspace.classes[0] ?? {}, 0);
  const selected = findById(workspace.classes, selectedId) ?? workspace.classes[0] ?? null;
  const columns = makeElement(documentRef, "div", "content-columns");
  const listPane = makeElement(documentRef, "section", "panel-card list-pane");
  listPane.append(
    makeHeading(documentRef, 2, "Clases"),
    makeElement(documentRef, "p", "section-count", `${workspace.classes.length} en este espacio`),
  );
  if (workspace.classes.length === 0) {
    appendEmpty(documentRef, listPane, "Aún no hay clases en el snapshot local.", "Sin clases");
  } else {
    const list = makeElement(documentRef, "div", "entity-list");
    workspace.classes.forEach((classItem, index) => {
      const id = entityId(classItem, index);
      const card = makeElement(documentRef, "article", "list-item");
      card.dataset.selected = id === entityId(selected ?? {}, 0) ? "true" : "false";
      const label = makeElement(documentRef, "span");
      label.append(
        makeElement(documentRef, "span", "list-item-title", entityTitle(classItem)),
        makeElement(
          documentRef,
          "span",
          "list-item-detail",
          [
            subjectFor(workspace, firstText(classItem.subjectId))?.name,
            firstText(classItem.durationMinutes) ? `${asText(classItem.durationMinutes, 6)} min` : "",
          ].filter(Boolean).join(" · ") || "Sin materia o duración",
        ),
      );
      card.append(label);
      card.append(makeBadge(
        documentRef,
        stateLabel(classItem.state ?? "DRAFT"),
        stateTone(classItem.state ?? "DRAFT"),
      ));
      if (typeof options.ports.onNavigate === "function") {
        card.classList.add("entity-card");
        card.dataset.selected = id === entityId(selected ?? {}, 0) ? "true" : "false";
        const button = createEntityListButton(documentRef, id === entityId(selected ?? {}, 0), label, {
          focusKey: `class-${id}`,
          onSelect: () => options.onSelectClass(id),
        });
        card.replaceChildren(button);
      }
      list.append(card);
    });
    listPane.append(list);
  }

  const detail = makeElement(documentRef, "section", "panel-card detail-pane");
  if (!selected) {
    appendEmpty(documentRef, detail, "Selecciona una clase cuando exista en el snapshot.", "Sin detalle");
  } else {
    const subject = subjectFor(workspace, firstText(selected.subjectId));
    const unit = unitFor(workspace, firstText(selected.unitId));
    detail.append(
      makeElement(documentRef, "p", "eyebrow", "Clase"),
      makeHeading(documentRef, 2, entityTitle(selected), "class-detail-title"),
      makeMetaRow(documentRef, [
        selected.state ? stateLabel(selected.state) : "",
        selected.durationMinutes ? `${asText(selected.durationMinutes, 6)} min` : "",
        unit ? entityTitle(unit) : "",
      ]),
    );
    const details = makeElement(documentRef, "dl", "technical-grid");
    appendDefinition(documentRef, details, "Materia", subject ? entityTitle(subject) : firstText(selected.subjectId));
    appendDefinition(documentRef, details, "Grupos", groupNames(workspace, selected.groupIds).join(", "));
    appendDefinition(documentRef, details, "Actividades", listText(selected.activityIds).length);
    appendDefinition(documentRef, details, "Solicitudes", listText(selected.requestIds).length);
    detail.append(details);
    detail.append(buildTechnicalDetails(documentRef, selected));
  }
  columns.append(listPane, detail);
  content.append(columns);

  if (typeof options.ports.onCreateClass === "function") {
    content.append(buildClassForm(documentRef, workspace, options));
  }
  return content;
}

function buildActivityActionButtons(documentRef, activity, workspace, options) {
  const id = entityId(activity);
  const buttons = [];
  const definitions = [
    ["prepare", "Preparar", typeof options.ports.onPrepareRequest === "function"],
    ["adapt", "Adaptar", typeof options.ports.onAdaptActivity === "function"],
    ["reinforce", "Reforzar", typeof options.ports.onReinforceActivity === "function"],
    ["evaluate", "Evaluar", typeof options.ports.onEvaluateActivity === "function"],
  ];
  for (const [action, label, available] of definitions) {
    if (!available) {
      continue;
    }
    const active = options.activeActionPanel === `${action}:${id}`;
    const button = makeElement(
      documentRef,
      "button",
      "",
      label,
    );
    button.type = "button";
    button.dataset.docAction = action;
    button.dataset.activityId = id;
    button.dataset.focusKey = `activity-action-${action}`;
    button.setAttribute("aria-expanded", active ? "true" : "false");
    if (active) {
      button.dataset.active = "true";
    }
    button.addEventListener("click", () => {
      options.onOpenAction(action, id);
    });
    buttons.push(button);
  }
  return buttons;
}

function buildActivityActionForm(documentRef, workspace, activity, options) {
  const id = entityId(activity);
  const active = options.activeActionPanel;
  if (!active || (!active.endsWith(`:${id}`) && active !== `prepare:${id}`)) {
    return null;
  }
  const action = active.slice(0, active.indexOf(":"));
  const form = makeElement(documentRef, "form", "panel-card form-panel");
  const grid = makeElement(documentRef, "div", "form-grid");
  const actions = makeElement(documentRef, "div", "form-actions");
  const cancel = makeElement(documentRef, "button", "", "Cerrar");
  cancel.type = "button";
  cancel.dataset.variant = "quiet";
  cancel.addEventListener("click", options.onCloseAction);
  const submit = makeElement(documentRef, "button", "", "Continuar");
  submit.type = "submit";
  submit.dataset.variant = "primary";

  if (action === "prepare") {
    form.setAttribute("aria-label", "Preparar desde la actividad");
    grid.append(
      makeTextareaField(documentRef, {
        label: "Solicitud",
        name: "requestText",
        placeholder: "Describe el ajuste o resultado que preparará la tarea.",
        required: true,
        focusKey: "prepare-request",
      }),
      makeFormField(documentRef, {
        label: "Tema",
        name: "topic",
        value: entityTitle(activity),
        required: true,
      }),
      makeFormField(documentRef, {
        label: "Objetivo",
        name: "objective",
        value: firstText(activity.objective),
      }),
      makeFormField(documentRef, {
        label: "Duración (min)",
        name: "durationMinutes",
        type: "number",
        value: firstText(workspace.profile.defaultMinutes, "30"),
        required: true,
      }),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void options.onPrepareForm(form, activity);
    });
  } else if (action === "adapt") {
    form.setAttribute("aria-label", "Adaptar actividad");
    form.append(
      makeElement(
        documentRef,
        "p",
        "helper-copy",
        "La actividad original no se modifica. Se creará una solicitud hija con la duración exacta.",
      ),
    );
    grid.append(makeFormField(documentRef, {
      label: "Nueva duración (min)",
      name: "durationMinutes",
      type: "number",
      value: firstText(activity.durationMinutes, workspace.profile.defaultMinutes, "20"),
      required: true,
      focusKey: "adapt-duration",
    }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void options.onAdaptForm(form, id);
    });
  } else if (action === "reinforce") {
    form.setAttribute("aria-label", "Reforzar actividad");
    grid.append(makeTextareaField(documentRef, {
      label: "Observación colectiva",
      name: "observation",
      placeholder: "Describe una dificultad observada sin diagnósticos ni datos de alumnos.",
      required: true,
      focusKey: "reinforce-observation",
    }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void options.onReinforceForm(form, id);
    });
  } else if (action === "evaluate") {
    form.setAttribute("aria-label", "Evaluar actividad");
    grid.append(makeElement(
      documentRef,
      "p",
      "helper-copy",
      "Prepara evaluación de práctica con reactivos objetivos y clave. En este corte no genera rúbricas, listas de cotejo ni notas oficiales.",
    ));
    grid.append(makeTextareaField(documentRef, {
      label: "Criterios",
      name: "criteria",
      placeholder: "Enumera los criterios observables que debe considerar el motor de evaluación.",
      required: true,
      focusKey: "evaluate-criteria",
    }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void options.onEvaluateForm(form, id);
    });
  } else {
    return null;
  }

  actions.append(cancel, submit);
  form.append(grid, actions);
  if (options.formError) {
    form.prepend(makeElement(documentRef, "p", "form-error", options.formError));
  }
  return form;
}

function activityPreviewText(activity) {
  const parameters = isRecord(activity.parameters) ? activity.parameters : {};
  return firstText(
    activity.objective,
    parameters.preview,
    parameters.summary,
    activity.content,
    "Sin vista previa textual disponible.",
  );
}

function buildActivities(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(buildPageHeader(
    documentRef,
    "Actividades",
    "Actividades reutilizables",
    "Una actividad puede existir sola y vincularse a varias clases sin duplicar su contenido.",
  ));
  const toolbar = buildToolbar(documentRef, workspace, options, "activities");
  if (toolbar) {
    content.append(toolbar);
  }
  const selectedId = options.selectedActivityId || entityId(workspace.activities[0] ?? {}, 0);
  const selected = findById(workspace.activities, selectedId) ?? workspace.activities[0] ?? null;
  const columns = makeElement(documentRef, "div", "content-columns");
  const listPane = makeElement(documentRef, "section", "panel-card list-pane");
  listPane.append(
    makeHeading(documentRef, 2, "Biblioteca de actividades"),
    makeElement(documentRef, "p", "section-count", `${workspace.activities.length} actividades`),
  );
  if (workspace.activities.length === 0) {
    appendEmpty(documentRef, listPane, "Aún no hay actividades en el snapshot.", "Sin actividades");
  } else {
    const list = makeElement(documentRef, "div", "entity-list");
    workspace.activities.forEach((activity, index) => {
      const id = entityId(activity, index);
      const isSelected = selected && entityId(selected, 0) === id;
      const card = makeElement(documentRef, "article", "entity-card");
      card.dataset.selected = isSelected ? "true" : "false";
      const label = makeElement(documentRef, "span");
      label.append(
        makeElement(documentRef, "span", "entity-title", entityTitle(activity)),
        makeElement(documentRef, "span", "entity-summary", activityPreviewText(activity)),
        makeMetaRow(documentRef, [
          firstText(activity.componentType),
          `Revisión ${listText(activity.revisionIds).length ? "conectada" : "pendiente"}`,
        ]),
      );
      const canSelect =
        typeof options.ports.onSelectActivity === "function"
        || typeof options.ports.onNavigate === "function";
      card.append(createEntityListButton(documentRef, isSelected, label, canSelect ? {
        focusKey: `activity-${id}`,
        onSelect: () => options.onSelectActivity(id),
      } : null));
      list.append(card);
    });
    listPane.append(list);
  }

  const detail = makeElement(documentRef, "section", "panel-card detail-pane");
  if (!selected) {
    appendEmpty(documentRef, detail, "Crea o selecciona una actividad cuando exista en el snapshot.", "Sin detalle");
  } else {
    const subject = subjectFor(workspace, firstText(selected.subjectId));
    const detailHeader = makeElement(documentRef, "div", "detail-header");
    detailHeader.append(
      makeElement(documentRef, "p", "eyebrow", "Actividad"),
      makeHeading(documentRef, 2, entityTitle(selected), "activity-detail-title"),
      makeElement(documentRef, "p", "detail-objective", activityPreviewText(selected)),
      makeMetaRow(documentRef, [
        firstText(selected.componentType),
        subject ? entityTitle(subject) : "",
        firstText(selected.referenceId),
      ]),
    );
    detail.append(detailHeader);

    const actionButtons = buildActivityActionButtons(documentRef, selected, workspace, options);
    if (actionButtons.length > 0) {
      const actionSection = makeElement(documentRef, "section", "detail-stack");
      actionSection.append(
        makeHeading(documentRef, 3, "Acciones docentes"),
        makeElement(
          documentRef,
          "p",
          "helper-copy",
          "Preparar, adaptar, reforzar y evaluar aparecen solo cuando su callback real está conectado.",
        ),
      );
      const actions = makeElement(documentRef, "div", "action-grid");
      actions.append(...actionButtons);
      actionSection.append(actions);
      detail.append(actionSection);
    } else {
      detail.append(makeElement(
        documentRef,
        "p",
        "helper-copy",
        "No hay acciones docentes conectadas para esta actividad.",
      ));
    }

    const actionForm = buildActivityActionForm(documentRef, workspace, selected, options);
    if (actionForm) {
      detail.append(actionForm);
    }

    const revisions = workspace.revisions.filter(
      (revision) => firstText(revision.activityId) === entityId(selected),
    );
    if (revisions.length > 0) {
      detail.append(makeHeading(documentRef, 3, "Revisiones"));
      const list = makeElement(documentRef, "ul", "plain-list");
      for (const revision of revisions) {
        list.append(makeElement(
          documentRef,
          "li",
          "",
          `${firstText(revision.id, revision.revision, "Revisión")} · ${stateLabel(revision.state)}`,
        ));
      }
      detail.append(list);
    }
    detail.append(buildTechnicalDetails(documentRef, selected));
  }

  columns.append(listPane, detail);
  content.append(columns);
  return content;
}

function materialPreview(material, revision, activity) {
  const proposal = isRecord(revision?.proposal) ? revision.proposal : {};
  const parameters = isRecord(activity?.parameters) ? activity.parameters : {};
  return firstText(
    material.preview,
    material.summary,
    proposal.objective,
    proposal.title,
    parameters.preview,
    activity?.objective,
    "Sin vista previa textual. Abre la actividad o revisión vinculada para revisar el contenido.",
  );
}

function buildMaterials(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(buildPageHeader(
    documentRef,
    "Materiales",
    "Biblioteca de materiales",
    "Vista de las revisiones aprobadas o disponibles. Los previews son texto local, no HTML ejecutado.",
  ));
  const toolbar = buildToolbar(documentRef, workspace, options, "materials");
  if (toolbar) {
    content.append(toolbar);
  }

  const panel = makeElement(documentRef, "section", "panel-card");
  const header = makeElement(documentRef, "div", "section-header");
  header.append(
    makeHeading(documentRef, 2, "Materiales derivados"),
    makeElement(documentRef, "span", "section-count", `${workspace.materials.length} registros`),
  );
  panel.append(header);

  if (workspace.materials.length === 0) {
    appendEmpty(
      documentRef,
      panel,
      "Los materiales se mostrarán cuando una revisión produzca una actividad, ficha, clave o plan.",
      "Biblioteca vacía",
    );
  } else {
    const grid = makeElement(documentRef, "div", "library-grid");
    workspace.materials.forEach((material, index) => {
      const id = entityId(material, index);
      const activity = findById(workspace.activities, firstText(material.activityId));
      const revision = revisionFor(workspace, firstText(material.revision));
      const card = makeElement(documentRef, "article", "material-card");
      const top = makeElement(documentRef, "div", "entity-title-row");
      const titleBlock = makeElement(documentRef, "div");
      titleBlock.append(
        makeHeading(documentRef, 3, entityTitle(material, firstText(material.kind, "Material"))),
        makeMetaRow(documentRef, [
          firstText(material.kind),
          material.revision ? `Revisión ${asText(material.revision, 30)}` : "",
        ]),
      );
      top.append(
        titleBlock,
        makeBadge(documentRef, stateLabel(material.state ?? revision?.state ?? "DRAFT"), stateTone(material.state ?? revision?.state)),
      );

      const preview = makeElement(documentRef, "div", "material-preview");
      preview.append(makeElement(
        documentRef,
        "p",
        "",
        asText(materialPreview(material, revision, activity), 420),
      ));

      const footer = makeElement(documentRef, "div", "detail-stack");
      if (typeof options.ports.onSelectActivity === "function" && activity) {
        const button = makeElement(documentRef, "button", "", "Abrir actividad vinculada");
        button.type = "button";
        button.dataset.variant = "quiet";
        button.dataset.focusKey = `material-open-${id}`;
        button.addEventListener("click", () => {
          options.onSelectActivity(entityId(activity));
        });
        footer.append(button);
      }
      const details = makeElement(documentRef, "details", "technical-details");
      details.append(makeElement(documentRef, "summary", "", "Procedencia y revisión"));
      const list = makeElement(documentRef, "dl", "technical-grid");
      appendDefinition(documentRef, list, "Material", firstText(material.id, id));
      appendDefinition(documentRef, list, "Actividad", activity ? entityTitle(activity) : firstText(material.activityId));
      appendDefinition(documentRef, list, "Revisión", firstText(material.revision));
      appendDefinition(documentRef, list, "Estado", stateLabel(material.state));
      appendDefinition(documentRef, list, "Creado", firstText(material.createdAt));
      details.append(list);
      footer.append(details);
      card.append(top, preview, footer);
      grid.append(card);
    });
    panel.append(grid);
  }
  content.append(panel);
  return content;
}

function buildSubjectForm(documentRef, options) {
  const details = makeElement(documentRef, "details", "panel-card technical-details");
  details.append(makeElement(documentRef, "summary", "", "Crear materia"));
  const form = makeElement(documentRef, "form", "form-panel");
  const grid = makeElement(documentRef, "div", "form-grid");
  grid.append(
    makeFormField(documentRef, {
      label: "Nombre de la materia",
      name: "name",
      required: true,
      focusKey: "subject-name",
    }),
    makeFormField(documentRef, {
      label: "Campo formativo SEP",
      name: "field",
      help: "La materia organiza tu trabajo; no reemplaza el campo oficial.",
    }),
  );
  const actions = makeElement(documentRef, "div", "form-actions");
  const button = makeElement(documentRef, "button", "", "Crear materia");
  button.type = "submit";
  button.dataset.variant = "primary";
  actions.append(button);
  form.append(grid, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void options.onCreateSubject(form);
  });
  details.append(form);
  return details;
}

function buildUnitForm(documentRef, workspace, options) {
  const details = makeElement(documentRef, "details", "panel-card technical-details");
  details.append(makeElement(documentRef, "summary", "", "Crear unidad"));
  const form = makeElement(documentRef, "form", "form-panel");
  const grid = makeElement(documentRef, "div", "form-grid");
  grid.append(
    makeFormField(documentRef, {
      label: "Título de la unidad",
      name: "title",
      required: true,
      focusKey: "unit-title",
    }),
    makeFormField(documentRef, {
      label: "Referencias",
      name: "referenceIds",
      help: "Separa identificadores autorizados con comas.",
    }),
  );
  if (workspace.subjects.length > 0) {
    grid.append(makeSelect(documentRef, {
      label: "Materia",
      name: "subjectId",
      options: workspace.subjects.map((subject) => ({
        value: firstText(subject.id, subject.name),
        label: entityTitle(subject),
      })),
      focusKey: "unit-subject",
    }));
  }
  const actions = makeElement(documentRef, "div", "form-actions");
  const submit = makeElement(documentRef, "button", "", "Crear unidad");
  submit.type = "submit";
  submit.dataset.variant = "primary";
  actions.append(submit);
  form.append(grid, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void options.onCreateUnit(form);
  });
  details.append(form);
  return details;
}

function buildSubjects(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(buildPageHeader(
    documentRef,
    "Materias",
    "Organización por materia",
    "Una materia organiza unidades y clases. El campo formativo oficial SEP se conserva como dato separado.",
  ));
  const toolbar = buildToolbar(documentRef, workspace, options, "subjects");
  if (toolbar) {
    content.append(toolbar);
  }
  const panel = makeElement(documentRef, "section", "panel-card");
  panel.append(makeHeading(documentRef, 2, "Materias del espacio"));
  if (workspace.subjects.length === 0) {
    appendEmpty(documentRef, panel, "Crea una materia cuando el callback local esté conectado.", "Sin materias");
  } else {
    const grid = makeElement(documentRef, "div", "entity-grid");
    for (const subject of workspace.subjects) {
      const id = firstText(subject.id, subject.name);
      const classes = workspace.classes.filter((item) => firstText(item.subjectId) === id);
      const units = workspace.units.filter((item) => firstText(item.subjectId) === id);
      const card = makeElement(documentRef, "article", "entity-card");
      card.append(
        makeElement(documentRef, "p", "eyebrow", "Materia"),
        makeHeading(documentRef, 3, entityTitle(subject)),
        makeElement(
          documentRef,
          "p",
          "entity-summary",
          firstText(subject.field, "Campo formativo no registrado"),
        ),
        makeMetaRow(documentRef, [
          `${classes.length} ${classes.length === 1 ? "clase" : "clases"}`,
          `${units.length} ${units.length === 1 ? "unidad" : "unidades"}`,
        ]),
        buildTechnicalDetails(documentRef, subject),
      );
      grid.append(card);
    }
    panel.append(grid);
  }
  content.append(panel);
  if (typeof options.ports.onCreateSubject === "function") {
    content.append(buildSubjectForm(documentRef, options));
  }
  if (typeof options.ports.onCreateUnit === "function") {
    content.append(buildUnitForm(documentRef, workspace, options));
  }
  return content;
}

function buildGroupForm(documentRef, options) {
  const details = makeElement(documentRef, "details", "panel-card technical-details");
  details.append(makeElement(documentRef, "summary", "", "Crear grupo"));
  const form = makeElement(documentRef, "form", "form-panel");
  const grid = makeElement(documentRef, "div", "form-grid");
  grid.append(
    makeFormField(documentRef, {
      label: "Nombre del grupo",
      name: "name",
      required: true,
      focusKey: "group-name",
    }),
    makeFormField(documentRef, {
      label: "Grado",
      name: "grade",
      value: firstText(options.profile.grade),
    }),
  );
  const actions = makeElement(documentRef, "div", "form-actions");
  const button = makeElement(documentRef, "button", "", "Crear grupo");
  button.type = "submit";
  button.dataset.variant = "primary";
  actions.append(button);
  form.append(grid, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void options.onCreateGroup(form);
  });
  details.append(form);
  return details;
}

function buildGroups(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(buildPageHeader(
    documentRef,
    "Grupos",
    "Grupos de trabajo",
    "Los grupos contienen datos organizativos agregados. Aulion no guarda alumnas, alumnos ni expedientes.",
  ));
  const panel = makeElement(documentRef, "section", "panel-card");
  panel.append(makeHeading(documentRef, 2, "Grupos del espacio"));
  if (workspace.groups.length === 0) {
    appendEmpty(documentRef, panel, "Crea un grupo cuando exista el callback local.", "Sin grupos");
  } else {
    const grid = makeElement(documentRef, "div", "entity-grid");
    for (const group of workspace.groups) {
      const id = firstText(group.id, group.name);
      const classes = workspace.classes.filter(
        (item) => listText(item.groupIds).includes(id),
      );
      const card = makeElement(documentRef, "article", "entity-card");
      card.append(
        makeElement(documentRef, "p", "eyebrow", "Grupo"),
        makeHeading(documentRef, 3, entityTitle(group)),
        makeMetaRow(documentRef, [
          group.grade ? `${asText(group.grade, 8)}.º grado` : "",
          `${classes.length} ${classes.length === 1 ? "clase" : "clases"}`,
        ]),
        buildTechnicalDetails(documentRef, group),
      );
      grid.append(card);
    }
    panel.append(grid);
  }
  content.append(panel);
  if (typeof options.ports.onCreateGroup === "function") {
    content.append(buildGroupForm(documentRef, { ...options, profile: workspace.profile }));
  }
  return content;
}

function buildClassForm(documentRef, workspace, options) {
  const details = makeElement(documentRef, "details", "panel-card technical-details");
  details.append(makeElement(documentRef, "summary", "", "Crear clase"));
  const form = makeElement(documentRef, "form", "form-panel");
  const grid = makeElement(documentRef, "div", "form-grid");
  grid.append(
    makeFormField(documentRef, {
      label: "Título de la clase",
      name: "title",
      required: true,
      focusKey: "class-title",
    }),
    makeFormField(documentRef, {
      label: "Duración (min)",
      name: "durationMinutes",
      type: "number",
      value: firstText(workspace.profile.defaultMinutes, "30"),
      required: true,
    }),
  );
  if (workspace.subjects.length > 0) {
    grid.append(makeSelect(documentRef, {
      label: "Materia",
      name: "subjectId",
      options: workspace.subjects.map((subject) => ({
        value: firstText(subject.id, subject.name),
        label: entityTitle(subject),
      })),
      focusKey: "class-subject",
    }));
  }
  if (workspace.groups.length > 0) {
    grid.append(makeSelect(documentRef, {
      label: "Grupo",
      name: "groupIds",
      options: [
        { value: "", label: "Sin grupo" },
        ...workspace.groups.map((group) => ({
          value: firstText(group.id, group.name),
          label: entityTitle(group),
        })),
      ],
      focusKey: "class-group",
    }));
  }
  if (workspace.units.length > 0) {
    grid.append(makeSelect(documentRef, {
      label: "Unidad",
      name: "unitId",
      options: [
        { value: "", label: "Sin unidad" },
        ...workspace.units.map((unit) => ({
          value: firstText(unit.id, unit.title),
          label: entityTitle(unit),
        })),
      ],
      focusKey: "class-unit",
    }));
  }
  const actions = makeElement(documentRef, "div", "form-actions");
  const submit = makeElement(documentRef, "button", "", "Crear clase");
  submit.type = "submit";
  submit.dataset.variant = "primary";
  actions.append(submit);
  form.append(grid, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void options.onCreateClass(form);
  });
  details.append(form);
  return details;
}

function buildPreferences(documentRef, workspace, options) {
  const content = makeElement(documentRef, "div", "workspace-content");
  content.append(buildPageHeader(
    documentRef,
    "Preferencias",
    "Preferencias docentes",
    "Estas preferencias orientan las solicitudes futuras. No son rasgos de personalidad ni información sobre alumnos.",
  ));

  const profile = workspace.profile;
  const panel = makeElement(documentRef, "section", "panel-card");
  const header = makeElement(documentRef, "div", "section-header");
  header.append(
    makeHeading(documentRef, 2, "Perfil local"),
    makeBadge(
      documentRef,
      profile.confirmed === true ? "Confirmado" : "Por confirmar",
      profile.confirmed === true ? "success" : "warning",
    ),
  );
  panel.append(header);

  if (typeof options.ports.onSaveProfile !== "function") {
    const list = makeElement(documentRef, "dl", "technical-grid");
    appendDefinition(documentRef, list, "Grado", profile.grade ? `${asText(profile.grade, 8)}.º` : "");
    appendDefinition(documentRef, list, "Fase", profile.phase);
    appendDefinition(documentRef, list, "Campo", profile.field);
    appendDefinition(documentRef, list, "Duración habitual", profile.defaultMinutes ? `${asText(profile.defaultMinutes, 6)} min` : "");
    appendDefinition(documentRef, list, "Recursos", listText(profile.resources).join(", "));
    appendDefinition(documentRef, list, "Preferencias", listText(profile.preferences).join(", "));
    panel.append(list.childElementCount > 0
      ? list
      : makeElement(documentRef, "p", "helper-copy", "Sin perfil local. La edición no está conectada."));
  } else {
    const form = makeElement(documentRef, "form", "form-panel");
    const grid = makeElement(documentRef, "div", "form-grid");
    grid.append(
      makeFormField(documentRef, {
        label: "Grado",
        name: "grade",
        type: "number",
        value: firstText(profile.grade),
        focusKey: "profile-grade",
      }),
      makeFormField(documentRef, {
        label: "Fase",
        name: "phase",
        type: "number",
        value: firstText(profile.phase),
      }),
      makeFormField(documentRef, {
        label: "Campo formativo",
        name: "field",
        value: firstText(profile.field),
      }),
      makeFormField(documentRef, {
        label: "Duración habitual (min)",
        name: "defaultMinutes",
        type: "number",
        value: firstText(profile.defaultMinutes, "30"),
      }),
      makeFormField(documentRef, {
        label: "Recursos frecuentes",
        name: "resources",
        value: listText(profile.resources).join(", "),
        help: "Separa los recursos con comas.",
      }),
      makeFormField(documentRef, {
        label: "Preferencias de trabajo",
        name: "preferences",
        value: listText(profile.preferences).join(", "),
        help: "Formatos, prácticas o representaciones que sueles elegir.",
      }),
    );
    const actions = makeElement(documentRef, "div", "form-actions");
    const submit = makeElement(documentRef, "button", "", "Guardar preferencias");
    submit.type = "submit";
    submit.dataset.variant = "primary";
    submit.dataset.focusKey = "profile-submit";
    actions.append(submit);
    form.append(grid, actions);
    if (options.formError) {
      form.prepend(makeElement(documentRef, "p", "form-error", options.formError));
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      void options.onSaveProfile(form);
    });
    panel.append(form);
  }
  content.append(panel);

  const privacy = makeElement(documentRef, "section", "panel-card");
  privacy.append(
    makeHeading(documentRef, 2, "Límites del perfil"),
    makeElement(
      documentRef,
      "p",
      "helper-copy",
      "Aulion no solicita nombres de alumnos, CURP, expedientes, diagnósticos, conducta ni conexiones de cuentas.",
    ),
  );
  content.append(privacy);
  return content;
}

function buildWorkspaceContent(documentRef, workspace, options) {
  switch (options.selectedView) {
    case "classes":
      return buildClasses(documentRef, workspace, options);
    case "activities":
      return buildActivities(documentRef, workspace, options);
    case "materials":
      return buildMaterials(documentRef, workspace, options);
    case "subjects":
      return buildSubjects(documentRef, workspace, options);
    case "groups":
      return buildGroups(documentRef, workspace, options);
    case "preferences":
      return buildPreferences(documentRef, workspace, options);
    default:
      return buildHome(documentRef, workspace, options);
  }
}

function buildR5Footer(documentRef, workspace, options) {
  const section = makeElement(documentRef, "footer", "action-bar");
  section.id = "aulion-actions";
  section.setAttribute("aria-labelledby", "aulion-actions-heading");
  const intro = makeElement(documentRef, "div");
  intro.append(
    makeHeading(documentRef, 2, "Acciones docentes", "aulion-actions-heading"),
    makeElement(
      documentRef,
      "p",
      "action-help",
      workspace.busy || options.pendingAction
        ? "Actualizando el estado real del workspace."
        : "Preparar, Adaptar, Reforzar y Evaluar aparecen en Actividades solo cuando su callback está conectado.",
    ),
  );
  section.append(intro);
  const summary = makeElement(documentRef, "div", "button-row");
  summary.append(makeBadge(
    documentRef,
    `${workspace.activities.length} actividades`,
    "neutral",
  ));
  summary.append(makeBadge(
    documentRef,
    `${workspace.materials.length} materiales`,
    "neutral",
  ));
  section.append(summary);
  return section;
}

function buildShell(documentRef, workspace, options) {
  const shell = makeElement(documentRef, "div", "aulion-shell");
  shell.append(buildSidebar(documentRef, workspace, options));

  const frame = makeElement(documentRef, "div", "workspace-frame");
  frame.append(buildTopbar(documentRef, workspace, options));

  const main = makeElement(documentRef, "main", "workspace");
  main.id = "aulion-main";
  main.tabIndex = -1;
  main.setAttribute("aria-label", "Espacio de trabajo docente");

  const status = makeElement(
    documentRef,
    "p",
    "status-banner",
    getWorkspaceStatus(workspace, options),
  );
  status.id = "aulion-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  status.dataset.tone = getWorkspaceTone(workspace, options);
  main.append(status);

  main.append(buildWorkspaceContent(documentRef, workspace, options));
  frame.append(main);
  if (workspace.isLegacy || workspace.legacy.proposal) {
    frame.append(
      buildLegacyActionsSection(
        documentRef,
        workspace.legacy,
        options.ports,
        options,
      ),
    );
  } else {
    frame.append(buildR5Footer(documentRef, workspace, options));
  }
  shell.append(frame);
  return shell;
}

function readableError(error) {
  if (error instanceof Error) {
    return asText(error.message, 300) || "Error sin detalle.";
  }
  return asText(error, 300) || "Error sin detalle.";
}

function isThenable(value) {
  return Boolean(value && typeof value.then === "function");
}

function callSucceeded(result) {
  if (result === false) {
    return false;
  }
  return !(
    isRecord(result)
    && (result.ok === false || result.cancelled === true)
  );
}

function resultNotice(label, result) {
  if (result === false) {
    return {
      tone: "neutral",
      message: `${label} no se completó. El estado no cambió desde la interfaz.`,
    };
  }
  if (!isRecord(result)) {
    return null;
  }

  const message = firstText(result.message, result.error);
  if (result.ok === false || result.cancelled === true) {
    const fallback = result.cancelled === true
      ? `${label} fue cancelado.`
      : `${label} no se completó.`;
    return {
      tone: result.ok === false ? "danger" : "neutral",
      message: message || fallback,
    };
  }
  return message ? {
    tone: result.ok === true || result.saved === true || result.offered === true
      ? "accent"
      : "neutral",
    message,
  } : null;
}

function readForm(form) {
  const values = {};
  const data = new FormData(form);
  for (const [key, value] of data.entries()) {
    if (typeof value === "string") {
      values[key] = value.trim();
    }
  }
  return values;
}

function numericValue(value, fallback = 0) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

/**
 * Mounts the local workspace UI.
 *
 * R5 state:
 * `getState()` may return `{domain, snapshot, selectedView, filters, search,
 * busy}`. The UI does not mutate that snapshot. Navigation, search, filters,
 * forms and teacher actions are rendered only when their port exists.
 *
 * Legacy compatibility:
 * Direct D0 snapshots still render the active request, human approval,
 * exports, adaptation offer and optional image offer without changing app.js.
 */
export function mount(root, ports = {}) {
  if (!root || typeof root.replaceChildren !== "function") {
    throw new TypeError("mount(root, ports) requiere un elemento root válido.");
  }

  ports = isRecord(ports) ? ports : {};
  const documentRef = root.ownerDocument;
  let current = null;
  let destroyed = false;
  let pendingAction = "";
  let pendingLabel = "";
  let actionError = "";
  let actionNotice = null;
  let stateReadError = "";
  let formError = "";
  let loading = false;
  let readVersion = 0;
  let unsubscribe = null;
  let localView = "";
  let localSearch = "";
  let localFilters = {};
  let selectedActivityId = "";
  let selectedClassId = "";
  let activeActionPanel = "";
  let imageSelection = null;
  let imageConsent = false;
  let imageError = "";
  const urlApi = documentRef.defaultView?.URL ?? globalThis.URL;

  const getWorkspace = () => normalizeWorkspace(current);

  const releaseImageSelection = () => {
    if (imageSelection?.previewUrl && typeof urlApi?.revokeObjectURL === "function") {
      urlApi.revokeObjectURL(imageSelection.previewUrl);
    }
    imageSelection = null;
    imageConsent = false;
  };

  const render = () => {
    if (destroyed) {
      return;
    }

    const workspace = getWorkspace();
    const activeControl = documentRef.activeElement?.closest?.("[data-focus-key]");
    const activeFocusKey = activeControl?.dataset.focusKey ?? "";
    const selectedView = VIEW_BY_ID.has(localView)
      ? localView
      : workspace.selectedView;
    const filters = Object.keys(localFilters).length > 0
      ? { ...workspace.filters, ...localFilters }
      : workspace.filters;
    const search = localSearch || workspace.search;
    const activitySelection = selectedActivityId || firstText(
      workspace.selection.activityId,
      workspace.selection.id,
    );
    const classSelection = selectedClassId || firstText(
      workspace.selection.classId,
    );
    const sourceAvailable = typeof ports.getState === "function";
    const messageOverride = actionError || stateReadError || actionNotice?.message || "";
    const options = {
      ports,
      pendingAction,
      pendingLabel,
      actionError: messageOverride,
      loading,
      stateReadError,
      sourceAvailable,
      formError,
      selectedView,
      filters,
      search,
      selectedActivityId: activitySelection,
      selectedClassId: classSelection,
      activeActionPanel,
      onAction: runLegacyAction,
      imageSelection,
      imageConsent,
      imageError,
      onExtensionAction: runExtensionAction,
      onImageFile: selectImageFile,
      onImageConsent: updateImageConsent,
      onRemoveImage: removeImageFile,
      onOfferImage: offerImage,
      onNavigate: navigate,
      onSearch: searchWorkspace,
      onFilter: filterWorkspace,
      onSelectActivity: selectActivity,
      onSelectClass: selectClass,
      onOpenAction: (action, id) => {
        formError = "";
        actionError = "";
        selectedActivityId = id;
        activeActionPanel = `${action}:${id}`;
        render();
      },
      onCloseAction: () => {
        activeActionPanel = "";
        formError = "";
        render();
      },
      onPrepareForm: prepareRequest,
      onAdaptForm: adaptActivity,
      onReinforceForm: reinforceActivity,
      onEvaluateForm: evaluateActivity,
      onCreateSubject: createSubject,
      onCreateGroup: createGroup,
      onCreateUnit: createUnit,
      onCreateClass: createClass,
      onSaveProfile: saveProfile,
    };
    const shell = buildShell(documentRef, workspace, options);

    if (actionNotice && !actionError && !stateReadError) {
      const status = shell.querySelector("#aulion-status");
      if (status) {
        status.textContent = actionNotice.message;
        status.dataset.tone = actionNotice.tone;
      }
    }

    root.replaceChildren(shell);
    root.setAttribute(
      "aria-busy",
      workspace.busy || loading || pendingAction ? "true" : "false",
    );

    if (activeFocusKey) {
      const controls = shell.querySelectorAll("[data-focus-key]");
      for (const control of controls) {
        if (control.dataset.focusKey === activeFocusKey) {
          control.focus({ preventScroll: true });
          break;
        }
      }
    }
  };

  const acceptSnapshot = (snapshot, version = readVersion) => {
    if (destroyed || version !== readVersion) {
      return;
    }
    current = snapshot;
    stateReadError = "";
    loading = false;
    render();
  };

  const refresh = () => {
    if (destroyed) {
      return;
    }

    if (typeof ports.getState !== "function") {
      current = null;
      loading = false;
      render();
      return;
    }

    const version = ++readVersion;
    loading = true;
    stateReadError = "";
    render();

    try {
      const result = ports.getState();
      if (isThenable(result)) {
        result.then(
          (snapshot) => acceptSnapshot(snapshot, version),
          (error) => {
            if (destroyed || version !== readVersion) {
              return;
            }
            stateReadError = readableError(error);
            loading = false;
            render();
          },
        );
      } else {
        acceptSnapshot(result, version);
      }
    } catch (error) {
      if (version === readVersion) {
        stateReadError = readableError(error);
        loading = false;
        render();
      }
    }
  };

  const invoke = async (portName, args, label, onSuccess = null) => {
    if (destroyed || pendingAction) {
      return false;
    }
    if (typeof ports[portName] !== "function") {
      actionError = "La acción ya no está conectada al estado real.";
      render();
      return false;
    }

    pendingAction = portName;
    pendingLabel = label;
    actionError = "";
    actionNotice = null;
    formError = "";
    render();

    try {
      const result = await ports[portName](...args);
      actionNotice = resultNotice(label, result);
      if (callSucceeded(result)) {
        onSuccess?.(result);
      } else {
        formError = firstText(actionNotice?.message, `${label} no se completó.`);
      }
      return callSucceeded(result);
    } catch (error) {
      const message = `${label} falló: ${readableError(error)}`;
      actionError = message;
      formError = message;
      return false;
    } finally {
      pendingAction = "";
      pendingLabel = "";
      refresh();
    }
  };

  const navigate = async (view) => {
    if (!VIEW_BY_ID.has(view)) {
      return;
    }
    await invoke(
      "onNavigate",
      [view],
      `Abrir ${VIEW_BY_ID.get(view).label}`,
      () => {
        localView = view;
        localSearch = "";
        localFilters = {};
        activeActionPanel = "";
        formError = "";
      },
    );
  };

  const searchWorkspace = async (query) => {
    const value = asText(query, 240);
    await invoke("onSearch", [value], "Buscar", () => {
      localSearch = value;
    });
  };

  const filterWorkspace = async (nextFilters) => {
    const filters = isRecord(nextFilters) ? { ...nextFilters } : {};
    await invoke("onFilter", [filters], "Aplicar filtros", () => {
      localFilters = filters;
    });
  };

  const selectActivity = async (id) => {
    const activityId = asText(id, 120);
    if (!activityId) {
      return;
    }
    let portName = "";
    let args = [];
    if (typeof ports.onSelectActivity === "function") {
      portName = "onSelectActivity";
      args = [activityId];
    } else if (typeof ports.onNavigate === "function") {
      portName = "onNavigate";
      args = ["activities", { activityId }];
    } else {
      return;
    }
    await invoke(portName, args, "Abrir actividad", () => {
      localView = "activities";
      selectedActivityId = activityId;
      activeActionPanel = "";
      formError = "";
    });
  };

  const selectClass = async (id) => {
    const classId = asText(id, 120);
    if (!classId || typeof ports.onNavigate !== "function") {
      return;
    }
    await invoke("onNavigate", ["classes", { classId }], "Abrir clase", () => {
      localView = "classes";
      selectedClassId = classId;
    });
  };

  const prepareRequest = async (form, activity = null) => {
    const formData = readForm(form);
    if (!formData.requestText || !formData.topic) {
      formError = "Completa la solicitud y el tema antes de continuar.";
      render();
      return;
    }
    const payload = {
      requestText: formData.requestText,
      topic: formData.topic,
      objective: formData.objective || "",
      durationMinutes: numericValue(formData.durationMinutes, 30),
      resources: splitList(formData.resources),
      componentType: formData.componentType || "",
    };
    if (activity) {
      payload.activityId = entityId(activity);
    }
    await invoke(
      "onPrepareRequest",
      [payload, "prepare"],
      "Preparar solicitud",
      () => {
        activeActionPanel = "";
        formError = "";
      },
    );
  };

  const adaptActivity = async (form, activityId) => {
    const formData = readForm(form);
    const duration = numericValue(formData.durationMinutes, 0);
    if (!duration) {
      formError = "Indica una duración válida en minutos.";
      render();
      return;
    }
    await invoke(
      "onAdaptActivity",
      [activityId, duration],
      "Adaptar actividad",
      () => {
        activeActionPanel = "";
        formError = "";
      },
    );
  };

  const reinforceActivity = async (form, activityId) => {
    const formData = readForm(form);
    if (!formData.observation) {
      formError = "Describe la observación colectiva para preparar el refuerzo.";
      render();
      return;
    }
    await invoke(
      "onReinforceActivity",
      [activityId, formData.observation],
      "Reforzar actividad",
      () => {
        activeActionPanel = "";
        formError = "";
      },
    );
  };

  const evaluateActivity = async (form, activityId) => {
    const formData = readForm(form);
    if (!formData.criteria) {
      formError = "Indica los criterios observables de evaluación.";
      render();
      return;
    }
    await invoke(
      "onEvaluateActivity",
      [activityId, formData.criteria],
      "Evaluar actividad",
      () => {
        activeActionPanel = "";
        formError = "";
      },
    );
  };

  const createSubject = async (form) => {
    const formData = readForm(form);
    if (!formData.name) {
      formError = "La materia necesita un nombre.";
      render();
      return;
    }
    await invoke("onCreateSubject", [{
      name: formData.name,
      field: formData.field || "",
    }], "Crear materia");
  };

  const createGroup = async (form) => {
    const formData = readForm(form);
    if (!formData.name) {
      formError = "El grupo necesita un nombre.";
      render();
      return;
    }
    await invoke("onCreateGroup", [{
      name: formData.name,
      grade: numericValue(formData.grade, 0),
    }], "Crear grupo");
  };

  const createUnit = async (form) => {
    const formData = readForm(form);
    if (!formData.title) {
      formError = "La unidad necesita un título.";
      render();
      return;
    }
    await invoke("onCreateUnit", [{
      title: formData.title,
      subjectId: formData.subjectId || "",
      referenceIds: splitList(formData.referenceIds),
    }], "Crear unidad");
  };

  const createClass = async (form) => {
    const formData = readForm(form);
    if (!formData.title) {
      formError = "La clase necesita un título.";
      render();
      return;
    }
    await invoke("onCreateClass", [{
      title: formData.title,
      durationMinutes: numericValue(formData.durationMinutes, 30),
      subjectId: formData.subjectId || "",
      groupIds: formData.groupIds ? [formData.groupIds] : [],
      unitId: formData.unitId || "",
    }], "Crear clase");
  };

  const saveProfile = async (form) => {
    const formData = readForm(form);
    const workspace = getWorkspace();
    await invoke("onSaveProfile", [{
      ...workspace.profile,
      grade: numericValue(formData.grade, numericValue(workspace.profile.grade, 0)),
      phase: numericValue(formData.phase, numericValue(workspace.profile.phase, 0)),
      field: formData.field || "",
      defaultMinutes: numericValue(formData.defaultMinutes, 30),
      resources: splitList(formData.resources),
      preferences: splitList(formData.preferences),
      origin: "explicit",
      confirmed: true,
    }], "Guardar preferencias");
  };

  const runLegacyAction = async (action) => {
    if (destroyed || pendingAction) {
      return;
    }
    const view = normalizeLegacySnapshot(current);
    const capabilities = getLegacyCapabilities(view, ports);
    const portName = ACTION_PORTS[action];
    if (!portName || !capabilities[action] || typeof ports[portName] !== "function") {
      actionError = "El estado real ya no permite esa acción.";
      render();
      return;
    }
    await invoke(portName, [current], ACTION_LABELS[action]);
  };

  const runExtensionAction = async (action) => {
    if (destroyed || pendingAction) {
      return;
    }
    const view = normalizeLegacySnapshot(current);
    const allowed =
      action === "adaptation"
      && hasProposal(view)
      && ADAPTATION_STATES.has(view.state)
      && typeof ports.onOfferAdaptation === "function";
    if (!allowed) {
      actionError = "El estado real ya no permite preparar esta adaptación.";
      render();
      return;
    }
    await invoke("onOfferAdaptation", [current], ACTION_LABELS.adaptation);
  };

  const selectImageFile = async (file) => {
    if (destroyed || pendingAction) {
      return;
    }
    imageError = "";
    if (!file) {
      render();
      return;
    }
    const type = asText(file.type, 80).toLowerCase();
    const size = Number(file.size);
    if (!IMAGE_TYPES.has(type)) {
      imageError = "La imagen debe ser PNG, JPEG o WebP.";
      render();
      return;
    }
    if (!Number.isFinite(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
      imageError = "La imagen debe pesar más de 0 bytes y como máximo 10 MB.";
      render();
      return;
    }
    const previewUrl = typeof urlApi?.createObjectURL === "function"
      ? urlApi.createObjectURL(file)
      : "";
    if (!previewUrl) {
      imageError = "No se pudo crear la vista previa local de la imagen.";
      render();
      return;
    }
    releaseImageSelection();
    imageSelection = {
      file,
      name: firstText(file.name, "imagen"),
      type,
      size,
      previewUrl,
      fileId: "",
    };
    imageConsent = false;
    render();

    if (typeof ports.onSelectImage !== "function") {
      return;
    }
    pendingAction = "onSelectImage";
    pendingLabel = ACTION_LABELS.selectImage;
    render();
    try {
      const result = await ports.onSelectImage(file, current);
      if (result === false || (isRecord(result) && result.ok === false)) {
        imageError = firstText(result?.message, result?.error)
          || "No se pudo validar o registrar la imagen seleccionada.";
      } else if (imageSelection) {
        imageSelection.fileId = getImageFileId(result);
      }
    } catch (error) {
      imageError = `No se pudo validar la imagen: ${readableError(error)}`;
    } finally {
      pendingAction = "";
      pendingLabel = "";
      render();
    }
  };

  const updateImageConsent = (checked) => {
    imageConsent = Boolean(checked);
    const button = root.querySelector('[data-extension-action="offerImage"]');
    if (!button || destroyed) {
      return;
    }
    const view = normalizeLegacySnapshot(current);
    button.disabled = Boolean(
      !imageConsent
      || imageError
      || pendingAction
      || view.busy,
    );
  };

  const removeImageFile = async () => {
    if (destroyed || pendingAction || !imageSelection) {
      return;
    }
    if (typeof ports.onRemoveImage !== "function") {
      releaseImageSelection();
      imageError = "";
      render();
      return;
    }

    pendingAction = "onRemoveImage";
    pendingLabel = ACTION_LABELS.removeImage;
    imageError = "";
    render();
    try {
      const result = await ports.onRemoveImage(imageSelection.file, current);
      if (result === false || (isRecord(result) && result.ok === false)) {
        imageError = firstText(result?.message, result?.error)
          || "No se pudo retirar la imagen.";
      } else {
        releaseImageSelection();
      }
    } catch (error) {
      imageError = `No se pudo retirar la imagen: ${readableError(error)}`;
    } finally {
      pendingAction = "";
      pendingLabel = "";
      render();
    }
  };

  const offerImage = async () => {
    if (destroyed || pendingAction || !imageSelection) {
      return;
    }
    if (!imageConsent) {
      imageError = "Confirma el consentimiento antes de preparar la oferta visual.";
      render();
      return;
    }
    if (typeof ports.onOfferImage !== "function") {
      imageError = "La oferta visual no está disponible.";
      render();
      return;
    }

    const selection = imageSelection;
    const payload = {
      file: selection.file,
      consent: true,
      snapshot: current,
    };
    if (selection.fileId) {
      payload.fileId = selection.fileId;
    }

    pendingAction = "onOfferImage";
    pendingLabel = ACTION_LABELS.offerImage;
    actionError = "";
    actionNotice = null;
    imageError = "";
    render();

    try {
      const result = await ports.onOfferImage(payload);
      actionNotice = resultNotice(ACTION_LABELS.offerImage, result);
      const offered =
        result === true
        || (isRecord(result) && (result.ok === true || result.offered === true));
      if (offered) {
        releaseImageSelection();
        actionNotice ??= {
          tone: "accent",
          message: "Oferta visual preparada. Revisa la oferta y usa Enviar a tarea en Deska.",
        };
      }
    } catch (error) {
      imageError = `No se pudo preparar la oferta visual: ${readableError(error)}`;
    } finally {
      pendingAction = "";
      pendingLabel = "";
      refresh();
    }
  };

  refresh();

  if (typeof ports.subscribe === "function") {
    try {
      const subscription = ports.subscribe((snapshot) => {
        current = snapshot;
        stateReadError = "";
        loading = false;
        render();
      });
      if (typeof subscription === "function") {
        unsubscribe = subscription;
      } else if (subscription && typeof subscription.unsubscribe === "function") {
        unsubscribe = () => subscription.unsubscribe();
      }
    } catch (error) {
      stateReadError = `No se pudo suscribir al estado: ${readableError(error)}`;
      render();
    }
  }

  return Object.freeze({
    refresh,
    destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      readVersion += 1;
      unsubscribe?.();
      unsubscribe = null;
      releaseImageSelection();
      imageError = "";
      root.replaceChildren();
      root.removeAttribute("aria-busy");
    },
  });
}

export function auditUiStaticContract(documentRef = globalThis.document) {
  const checks = [];
  const check = (name, pass, evidence = "") => {
    checks.push(Object.freeze({ name, pass: Boolean(pass), evidence }));
  };

  if (!documentRef || typeof documentRef.querySelectorAll !== "function") {
    return Object.freeze({
      ok: false,
      checks: Object.freeze([
        Object.freeze({ name: "document-available", pass: false, evidence: "Sin documento" }),
      ]),
    });
  }

  for (const id of UI_STATIC_IDS) {
    check(`id:${id}`, Boolean(documentRef.getElementById(id)), id);
  }

  const scripts = Array.from(documentRef.querySelectorAll("script"));
  const externalScripts = scripts.filter((script) => script.hasAttribute("src"));
  const scriptSources = externalScripts.map((script) => script.getAttribute("src"));
  check("script:sdk", scriptSources[0] === "/__deska/sdk.js", scriptSources[0] ?? "");
  check("script:app", scriptSources[1] === "./app.js", scriptSources[1] ?? "");
  check("script:only-two", externalScripts.length === 2, String(externalScripts.length));
  check(
    "script:no-inline",
    scripts.every((script) => script.hasAttribute("src") || !script.textContent.trim()),
  );

  const styles = Array.from(documentRef.querySelectorAll('link[rel="stylesheet"]'));
  check(
    "style:local",
    styles.some((link) => link.getAttribute("href") === "./app.css"),
  );

  const remoteResources = Array.from(documentRef.querySelectorAll("[src], [href]"))
    .map((element) => element.getAttribute("src") ?? element.getAttribute("href") ?? "")
    .filter((value) => /^(?:https?:)?\/\//i.test(value));
  check("resource:no-remote", remoteResources.length === 0, remoteResources.join(", "));

  const buttons = Array.from(documentRef.querySelectorAll("button"));
  check(
    "control:labels",
    buttons.every((button) => (
      Boolean(button.textContent.trim())
      || Boolean(button.getAttribute("aria-label"))
      || Boolean(button.getAttribute("aria-labelledby"))
    )),
  );
  check(
    "status:live",
    documentRef.getElementById("aulion-status")?.getAttribute("role") === "status",
  );

  return Object.freeze({
    ok: checks.every((entry) => entry.pass),
    checks: Object.freeze(checks),
  });
}
