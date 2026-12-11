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
});

const ACTION_PORTS = Object.freeze({
  review: "onReview",
  approve: "onApprove",
  saveHtml: "onSaveHtml",
  saveWorksheet: "onSaveWorksheet",
  saveAnswerKey: "onSaveAnswerKey",
});

const REVIEW_STATES = new Set(["PROPOSED", "VALIDATED", "INVALID", "ERROR", "CANCELLED"]);
const EXPORT_STATES = new Set(["APPROVED", "EXPORTED"]);
const MAX_DIAGNOSTICS = 20;

export const UI_STATIC_IDS = Object.freeze([
  "aulion-root",
  "aulion-title",
  "aulion-status",
  "aulion-context",
  "aulion-request",
  "aulion-proposal",
  "aulion-validation",
  "aulion-errors",
  "aulion-actions",
]);

export const UI_PORT_NAMES = Object.freeze([
  "getState",
  "subscribe",
  "onReview",
  "onApprove",
  "onSaveHtml",
  "onSaveWorksheet",
  "onSaveAnswerKey",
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

function normalizeState(value) {
  const state = asText(value, 40).toUpperCase();
  return state || "";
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

function normalizeSnapshot(raw) {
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
    raw,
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

function hasProposal(view) {
  return Boolean(view.proposal && Object.keys(view.proposal).length > 0);
}

function getCapabilities(view, ports) {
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

function getTone(state, errors, actionError) {
  if (actionError || state === "INVALID" || state === "ERROR" || errors.length > 0) {
    return "danger";
  }

  if (state === "VALIDATED" || state === "APPROVED" || state === "EXPORTED") {
    return "accent";
  }

  if (state === "CANCELLED") {
    return "warning";
  }

  return "neutral";
}

function getStateMessage(view, options) {
  if (options.actionError) {
    return options.actionError;
  }

  if (options.pendingAction) {
    return `${ACTION_LABELS[options.pendingAction]} está en curso. El estado se volverá a leer al terminar.`;
  }

  if (options.loading) {
    return "Leyendo el estado real del panel.";
  }

  if (options.stateReadError) {
    return `No se pudo leer el estado real: ${options.stateReadError}`;
  }

  if (!options.sourceAvailable) {
    return "No hay una fuente de estado conectada. No se mostrarán datos simulados.";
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

function appendEmpty(documentRef, parent, text) {
  parent.append(makeElement(documentRef, "p", "empty-copy", text));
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

function listText(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return values
    .map((value) => asText(value, 240))
    .filter(Boolean);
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
  appendDefinition(
    documentRef,
    details,
    "Campo",
    getContextValue(context, proposal, "field", "subject"),
  );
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
    const block = makeElement(documentRef, "div", "reference-block");
    block.append(makeHeading(documentRef, 3, "Referencia curricular"));

    if (referenceId) {
      const idLine = makeElement(documentRef, "p");
      idLine.append(makeElement(documentRef, "code", "", referenceId));
      block.append(idLine);
    }

    if (reference.pdaText) {
      block.append(makeElement(documentRef, "p", "", asText(reference.pdaText, 600)));
    }

    if (locator) {
      block.append(makeElement(documentRef, "p", "helper-copy", locator));
    }

    if (reference.sha256) {
      const hashLine = makeElement(documentRef, "p", "reference-hash");
      hashLine.append(makeElement(documentRef, "code", "", asText(reference.sha256, 64)));
      block.append(hashLine);
    }

    section.append(block);
  }

  return section;
}

function buildRequestSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-request", "Solicitud");
  const requestId = firstText(
    view.request.requestId,
    view.context.requestId,
    view.raw?.requestId,
  );

  if (requestId) {
    const meta = makeElement(documentRef, "div", "meta-row");
    meta.append(makeElement(documentRef, "span", "meta-chip", requestId));
    section.append(meta);
  }

  if (view.requestText) {
    section.append(makeElement(documentRef, "p", "request-text", view.requestText));
  } else {
    appendEmpty(documentRef, section, "Esperando el texto de la solicitud activa.");
  }

  return section;
}

function hasFieldDiagnostic(errors, fieldName) {
  return errors.some((error) => (
    error.field === fieldName
    || error.field.startsWith(`${fieldName}.`)
    || error.field.startsWith(`${fieldName}[`)
  ));
}

function buildProposalSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-proposal", "Propuesta");
  const proposal = view.proposal;
  const invalid = view.state === "INVALID"
    || view.state === "ERROR"
    || (view.errors.length > 0 && view.state !== "APPROVED" && view.state !== "EXPORTED");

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

  const meta = makeElement(documentRef, "div", "meta-row");
  if (view.proposalRevision) {
    meta.append(makeElement(documentRef, "span", "meta-chip", `Revisión ${view.proposalRevision}`));
  }

  if (
    view.state === "INVALID" &&
    view.proposalRevision &&
    view.revision &&
    view.proposalRevision !== view.revision
  ) {
    section.append(makeElement(
      documentRef,
      "p",
      "state-note",
      `Último material válido: revisión ${view.proposalRevision}. El intento actual es ${view.revision}.`,
    ));
  }
  if (proposal.referenceId) {
    meta.append(makeElement(documentRef, "span", "meta-chip", asText(proposal.referenceId, 120)));
  }
  if (meta.childElementCount > 0) {
    section.append(meta);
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

function buildMetaChips(documentRef, entries) {
  const row = makeElement(documentRef, "div", "meta-row");
  for (const entry of entries) {
    const text = firstText(entry);
    if (text) {
      row.append(makeElement(documentRef, "span", "meta-chip", text));
    }
  }
  return row;
}

function buildValidationSection(documentRef, view) {
  const section = makeSection(documentRef, "aulion-validation", "Validación");
  const hasValidation = Object.keys(view.validation).length > 0 || Boolean(view.state);

  if (!hasValidation) {
    appendEmpty(documentRef, section, "Aún no se ha recibido un diagnóstico de validación.");
    return section;
  }

  section.append(buildMetaChips(documentRef, [
    view.state ? (STATE_LABELS[view.state] ?? view.state) : "",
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
      "El intento conserva los diagnósticos siguientes para una corrección dirigida.",
    ));
  } else if (!view.state) {
    appendEmpty(documentRef, section, "El diagnóstico llegó sin un estado reconocible.");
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

function buildActionButton(documentRef, action, capabilities, pendingAction, onAction) {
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
  button.disabled = Boolean(pendingAction);

  if (action === "approve") {
    button.dataset.variant = "primary";
  }

  button.addEventListener("click", () => {
    void onAction(action);
  });

  return button;
}

function buildActionsSection(documentRef, view, ports, options) {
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

  const capabilities = getCapabilities(view, ports);
  const clusters = makeElement(documentRef, "div", "action-cluster");
  const reviewGroup = makeElement(documentRef, "div", "action-group");
  const exportGroup = makeElement(documentRef, "div", "action-group");

  for (const action of ["review", "approve"]) {
    const button = buildActionButton(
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
    const button = buildActionButton(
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

function buildShell(documentRef, view, ports, options) {
  const shell = makeElement(documentRef, "div", "aulion-shell");
  const header = makeElement(documentRef, "header", "panel-header");
  const brand = makeElement(documentRef, "div", "brand-lockup");
  const mark = makeElement(documentRef, "img", "brand-mark");
  mark.src = "./icon.svg";
  mark.alt = "";
  mark.width = 28;
  mark.height = 28;

  const brandText = makeElement(documentRef, "div");
  brandText.append(
    makeHeading(documentRef, 1, "Aulion", "aulion-title"),
    makeElement(documentRef, "p", "", "Preparación docente con revisión humana"),
  );
  brand.append(mark, brandText);

  const tone = getTone(view.state, view.errors, options.actionError);
  const badge = makeElement(
    documentRef,
    "span",
    "state-badge",
    STATE_LABELS[view.state] ?? (view.state || "Esperando estado"),
  );
  badge.dataset.tone = tone;
  badge.setAttribute("aria-label", `Estado: ${badge.textContent}`);
  header.append(brand, badge);
  shell.append(header);

  const status = makeElement(
    documentRef,
    "p",
    "status-banner",
    getStateMessage(view, options),
  );
  status.id = "aulion-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  status.dataset.tone = tone;
  shell.append(status);

  const workspace = makeElement(documentRef, "main", "workspace");
  workspace.setAttribute("aria-label", "Trabajo de la solicitud");
  const primary = makeElement(documentRef, "div", "workspace-primary");
  const secondary = makeElement(documentRef, "div", "workspace-secondary");
  primary.append(
    buildContextSection(documentRef, view),
    buildRequestSection(documentRef, view),
  );
  secondary.append(
    buildProposalSection(documentRef, view),
    buildValidationSection(documentRef, view),
    buildErrorsSection(documentRef, view),
  );
  workspace.append(primary, secondary);
  shell.append(workspace);
  shell.append(buildActionsSection(documentRef, view, ports, options));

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

function resultNotice(action, result) {
  if (result === false) {
    return {
      tone: "neutral",
      message: `${ACTION_LABELS[action]} no se completó. El estado no cambió desde la interfaz.`,
    };
  }

  if (!isRecord(result)) {
    return null;
  }

  const message = firstText(result.message, result.error);
  if (result.ok === false || result.cancelled === true) {
    const fallback = result.cancelled === true
      ? `${ACTION_LABELS[action]} fue cancelado.`
      : `${ACTION_LABELS[action]} no se completó.`;
    return { tone: result.ok === false ? "danger" : "neutral", message: message || fallback };
  }

  return message ? {
    tone: result.ok === true || result.saved === true ? "accent" : "neutral",
    message,
  } : null;
}

/**
 * Renders the real snapshot supplied by the composition module.
 *
 * `ports.getState` must return the current snapshot or a Promise for it.
 * `ports.subscribe` may call its listener with a new snapshot and return a
 * cleanup function (or an object with `unsubscribe`). Each action callback is
 * invoked only for its permitted real state and may return `{ok, message,
 * cancelled, saved}`. The UI never mutates the snapshot after an action.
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
  let actionError = "";
  let actionNotice = null;
  let stateReadError = "";
  let loading = false;
  let readVersion = 0;
  let unsubscribe = null;

  const getView = () => normalizeSnapshot(current);

  const render = () => {
    if (destroyed) {
      return;
    }

    const view = getView();
    const activeAction = documentRef.activeElement?.closest?.("[data-action]")?.dataset.action;
    const sourceAvailable = typeof ports.getState === "function";
    const messageOverride = actionError || stateReadError || actionNotice?.message || "";
    const options = {
      pendingAction,
      actionError: messageOverride,
      loading,
      stateReadError,
      sourceAvailable,
      onAction: runAction,
    };
    const shell = buildShell(documentRef, view, ports, options);

    if (actionNotice && !actionError && !stateReadError) {
      const status = shell.querySelector("#aulion-status");
      status.textContent = actionNotice.message;
      status.dataset.tone = actionNotice.tone;
    }

    root.replaceChildren(shell);
    root.setAttribute("aria-busy", view.busy || loading || pendingAction ? "true" : "false");

    if (activeAction && !pendingAction) {
      const buttons = shell.querySelectorAll("[data-action]");
      for (const button of buttons) {
        if (button.dataset.action === activeAction) {
          button.focus({ preventScroll: true });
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

  const runAction = async (action) => {
    if (destroyed || pendingAction) {
      return;
    }

    const view = getView();
    const capabilities = getCapabilities(view, ports);
    const portName = ACTION_PORTS[action];
    if (!portName || !capabilities[action] || typeof ports[portName] !== "function") {
      actionError = "El estado real ya no permite esa acción.";
      render();
      return;
    }

    pendingAction = action;
    actionError = "";
    actionNotice = null;
    render();

    try {
      const result = await ports[portName](current);
      actionNotice = resultNotice(action, result);
    } catch (error) {
      actionError = `${ACTION_LABELS[action]} falló: ${readableError(error)}`;
    } finally {
      pendingAction = "";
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
