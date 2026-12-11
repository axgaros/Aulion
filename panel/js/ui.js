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
  "onReview",
  "onApprove",
  "onSaveHtml",
  "onSaveWorksheet",
  "onSaveAnswerKey",
  "onOfferAdaptation",
  "onSelectImage",
  "onRemoveImage",
  "onOfferImage",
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
    input.setAttribute("aria-describedby", helpId);
    if (options.imageError) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", `${helpId} ${errorId}`);
    }
    input.addEventListener("change", () => {
      const file = input.files?.[0] ?? null;
      void options.onImageFile(file);
    });
    const help = makeElement(
      documentRef,
      "p",
      "helper-copy",
      "Se aceptan image/png, image/jpeg e image/webp de hasta 10 MB.",
    );
    field.append(label, input, help);
    form.append(field);
  } else {
    const selected = makeElement(documentRef, "div", "image-selection");
    const frame = makeElement(documentRef, "div", "image-preview-frame");
    const preview = makeElement(documentRef, "img", "image-preview");
    preview.src = selection.previewUrl;
    preview.alt = `Vista previa local de ${selection.name}`;
    frame.append(preview);

    const fileMeta = makeElement(documentRef, "div", "file-meta");
    fileMeta.append(
      makeElement(documentRef, "span", "", selection.name),
      makeElement(documentRef, "span", "", selection.type),
      makeElement(documentRef, "span", "", formatFileSize(selection.size)),
    );
    selected.append(frame, fileMeta);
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

  if (!selection) {
    form.querySelector("input")?.setAttribute("aria-describedby", options.imageError
      ? `${helpId} ${errorId}`
      : helpId);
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
  secondary.append(buildProposalSection(documentRef, view));
  const extensions = buildExtensionsSection(documentRef, view, ports, options);
  if (extensions) {
    secondary.append(extensions);
  }
  secondary.append(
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
 *
 * Optional M5 ports:
 * - `onOfferAdaptation(snapshot)` prepares an offer for a 20-minute variant.
 * - `onSelectImage(file, snapshot)` registers a validated local selection.
 * - `onRemoveImage(file, snapshot)` removes that optional registration.
 * - `onOfferImage({file, fileId?, consent, snapshot})` prepares the visual
 *   offer. The image controls are not rendered without this callback.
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
  let imageSelection = null;
  let imageConsent = false;
  let imageError = "";
  const urlApi = documentRef.defaultView?.URL ?? globalThis.URL;

  const getView = () => normalizeSnapshot(current);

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

    const view = getView();
    const activeControl = documentRef.activeElement?.closest?.(
      "[data-action], [data-extension-action]",
    );
    const activeAction = activeControl?.dataset.action ?? "";
    const activeExtensionAction = activeControl?.dataset.extensionAction ?? "";
    const sourceAvailable = typeof ports.getState === "function";
    const messageOverride = actionError || stateReadError || actionNotice?.message || "";
    const options = {
      pendingAction,
      actionError: messageOverride,
      loading,
      stateReadError,
      sourceAvailable,
      onAction: runAction,
      imageSelection,
      imageConsent,
      imageError,
      onExtensionAction: runExtensionAction,
      onImageFile: selectImageFile,
      onImageConsent: updateImageConsent,
      onRemoveImage: removeImageFile,
      onOfferImage: offerImage,
    };
    const shell = buildShell(documentRef, view, ports, options);

    if (actionNotice && !actionError && !stateReadError) {
      const status = shell.querySelector("#aulion-status");
      status.textContent = actionNotice.message;
      status.dataset.tone = actionNotice.tone;
    }

    root.replaceChildren(shell);
    root.setAttribute("aria-busy", view.busy || loading || pendingAction ? "true" : "false");

    if ((activeAction || activeExtensionAction) && !pendingAction) {
      const controls = shell.querySelectorAll("[data-action], [data-extension-action]");
      for (const control of controls) {
        if (
          (activeAction && control.dataset.action === activeAction)
          || (
            activeExtensionAction
            && control.dataset.extensionAction === activeExtensionAction
          )
        ) {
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

  const runExtensionAction = async (action) => {
    if (destroyed || pendingAction) {
      return;
    }

    const view = getView();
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

    pendingAction = action;
    actionError = "";
    actionNotice = null;
    render();

    try {
      const result = await ports.onOfferAdaptation(current);
      actionNotice = resultNotice(action, result);
    } catch (error) {
      actionError = `${ACTION_LABELS[action]} falló: ${readableError(error)}`;
    } finally {
      pendingAction = "";
      refresh();
    }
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

    pendingAction = "selectImage";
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
      render();
    }
  };

  const updateImageConsent = (checked) => {
    imageConsent = Boolean(checked);
    const button = root.querySelector('[data-extension-action="offerImage"]');
    if (!button || destroyed) {
      return;
    }

    const view = getView();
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

    pendingAction = "removeImage";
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

    pendingAction = "offerImage";
    actionError = "";
    actionNotice = null;
    imageError = "";
    render();

    try {
      const result = await ports.onOfferImage(payload);
      actionNotice = resultNotice("offerImage", result);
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
