const MAX_OFFER_TEXT = 8000;

function getDefaultClient() {
  const client = globalThis.deska;

  if (!client) {
    throw new Error("Deska SDK is not available");
  }

  return client;
}

function requiredText(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TypeError("instruction must be a non-empty string");
  }

  return value.trim();
}

function contextLines(context) {
  if (!context || typeof context !== "object" || Array.isArray(context)) {
    throw new TypeError("context must be an object");
  }

  const lines = [];

  function add(label, value) {
    if (
      value !== undefined &&
      value !== null &&
      !(typeof value === "string" && value.trim().length === 0)
    ) {
      lines.push(`- ${label}: ${Array.isArray(value) ? value.join(", ") : value}`);
    }
  }

  add("requestId", context.requestId);
  add("contextId", context.contextId);
  add("workflow", context.workflow);
  add("topic", context.topic);
  add("phase", context.phase);
  add("grade", context.grade);
  add("field", context.field);
  add("durationMinutes", context.durationMinutes);
  add("resources", context.resources);
  add("preferences", context.preferences);
  add("referenceId", context.reference && context.reference.id);
  add("referenceLocator", context.reference && context.reference.locator);
  add("revision", context.revision);

  return lines;
}

export function buildOffer(context, instruction) {
  const request = requiredText(instruction);
  const details = contextLines(context);
  const text = [
    "Trabajo docente para Aulion (aulion-p0).",
    "Lee skills/aulion/SKILL.md y el procedimiento aplicable antes de actuar.",
    "Usa las acciones reales del panel; no apruebes ni exportes en nombre del docente.",
    "",
    "Instrucción del docente:",
    request,
    "",
    "Contexto confirmado:",
    ...(details.length > 0 ? details : ["- No hay campos adicionales."]),
  ].join("\n");

  if (text.length > MAX_OFFER_TEXT) {
    throw new RangeError(`offer text exceeds ${MAX_OFFER_TEXT} characters`);
  }

  return Object.freeze({
    text,
    files: Object.freeze([]),
  });
}

export async function prepareAgentOffer(
  context,
  instruction,
  client = getDefaultClient(),
) {
  if (!client.agent || typeof client.agent.offer !== "function") {
    throw new TypeError("Deska client must provide agent.offer(offer)");
  }

  return client.agent.offer(buildOffer(context, instruction));
}
