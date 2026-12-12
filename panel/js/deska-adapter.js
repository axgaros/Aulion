import manifest from "../panel.json" with { type: "json" };

const ACTION_NAMES = Object.freeze([
  "get_teacher_context",
  "submit_activity",
  "get_activity_status",
]);

const ERROR_CODES = new Set([
  "invalid",
  "invalid_input",
  "invalid_state",
  "evaluation_mismatch",
  "delivery_mismatch",
  "limit_exceeded",
  "result_conflict",
  "invalid_transition",
  "conflict",
  "not_found",
  "failed",
  "request_not_found",
  "stale_revision",
  "attempt_conflict",
  "reference_not_found",
  "internal_error",
]);

const WIRE_ERRORS = Object.freeze({
  invalid: "invalid",
  invalid_input: "invalid",
  invalid_state: "invalid",
  evaluation_mismatch: "invalid",
  delivery_mismatch: "invalid",
  limit_exceeded: "invalid",
  result_conflict: "conflict",
  invalid_transition: "conflict",
  conflict: "conflict",
  not_found: "not_found",
  failed: "failed",
  request_not_found: "not_found",
  reference_not_found: "not_found",
  stale_revision: "conflict",
  attempt_conflict: "conflict",
  internal_error: "failed",
});

function getDefaultClient() {
  const client = globalThis.deska;

  if (!client) {
    throw new Error("Deska SDK is not available");
  }

  return client;
}

function assertHandlers(handlers) {
  if (!handlers || typeof handlers !== "object" || Array.isArray(handlers)) {
    throw new TypeError("handlers must be an object");
  }

  const handlerNames = Object.keys(handlers).sort();
  const expectedNames = [...ACTION_NAMES].sort();

  if (
    handlerNames.length !== expectedNames.length ||
    handlerNames.some((name, index) => name !== expectedNames[index])
  ) {
    throw new TypeError(
      `handlers must define exactly: ${ACTION_NAMES.join(", ")}`,
    );
  }

  for (const action of ACTION_NAMES) {
    if (typeof handlers[action] !== "function") {
      throw new TypeError(`handler for ${action} must be a function`);
    }
  }
}

function errorPayload(error) {
  const code =
    error &&
    typeof error === "object" &&
    ERROR_CODES.has(error.code)
      ? WIRE_ERRORS[error.code]
      : "failed";

  return { ok: false, error: code };
}

function isPayload(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const READ_SCHEMAS = new Map(manifest.agent.actions.filter((a) => a.kind === "read").map((a) => [a.name, a.output]));

function wireMatches(schema, value) {
  if (schema.type === "object") {
    return isPayload(value) && (schema.required ?? []).every((k) => Object.hasOwn(value, k)) &&
      Object.entries(value).every(([k, v]) => Object.hasOwn(schema.properties, k) && wireMatches(schema.properties[k], v));
  }
  if (schema.type === "array") return Array.isArray(value) && value.length <= schema.maxItems && value.every((v) => wireMatches(schema.items, v));
  if (schema.type === "string") return typeof value === "string" && value.length <= schema.maxLength && (!schema.enum || schema.enum.includes(value));
  if (schema.type === "integer") return Number.isInteger(value);
  if (schema.type === "number") return typeof value === "number" && Number.isFinite(value);
  if (schema.type === "boolean") return typeof value === "boolean";
  return false;
}

function failure(action, code) {
  return READ_SCHEMAS.has(action) ? { error: code } : { ok: false, error: code };
}

function normalizeResponse(action, payload) {
  if (!isPayload(payload)) {
    return failure(action, "failed");
  }

  if (payload.ok === false) {
    const code =
      typeof payload.error === "string" && Object.hasOwn(WIRE_ERRORS, payload.error)
        ? WIRE_ERRORS[payload.error]
        : "failed";
    return failure(action, code);
  }

  if (action === "submit_activity") {
    if (
      payload.ok !== true ||
      typeof payload.revision !== "string" ||
      payload.revision.trim().length === 0 ||
      payload.revision.length > 20
    ) {
      return { ok: false, error: "failed" };
    }

    return { ok: true, revision: payload.revision };
  }

  const schema = READ_SCHEMAS.get(action);
  // A failed read is explicit, never a fabricated empty context. Check both JSON and
  // an upper bound for escaping by the host; no silent truncation of teacher data.
  if (!schema || !wireMatches(schema, payload)) return failure(action, "failed");
  const serialized = JSON.stringify(payload);
  if (serialized.length > 65536 || serialized.replace(/[<>&]/g, "\\u0000").length > 65536) return failure(action, "failed");
  return payload;
}

export function createDeskaAdapter(client = getDefaultClient()) {
  if (!client || typeof client.on !== "function") {
    throw new TypeError("Deska client must provide on(event, handler)");
  }

  if (!client.agent || typeof client.agent.respond !== "function") {
    throw new TypeError("Deska client must provide agent.respond(callId, payload)");
  }

  if (!client.files || typeof client.files.save !== "function") {
    throw new TypeError("Deska client must provide files.save(blob, name)");
  }

  const answeredCalls = new Set();
  const inFlightCalls = new Set();
  let registeredHandlers = null;
  let registration = null;

  async function respond(callId, payload) {
    if (typeof callId !== "string" || callId.length === 0) {
      throw new TypeError("callId must be a non-empty string");
    }

    if (!isPayload(payload)) {
      throw new TypeError("payload must be an object");
    }

    if (answeredCalls.has(callId)) {
      throw new Error(`call ${callId} has already been answered`);
    }

    answeredCalls.add(callId);

    try {
      return await client.agent.respond(callId, payload);
    } catch (error) {
      answeredCalls.delete(callId);
      throw error;
    }
  }

  async function handleAgentAction(event) {
    const callId = event && event.callId;
    const action = event && event.action;
    const input = event && event.input;

    if (typeof callId !== "string" || callId.length === 0) {
      return;
    }

    if (answeredCalls.has(callId) || inFlightCalls.has(callId)) {
      return;
    }

    inFlightCalls.add(callId);
    const handler = registeredHandlers && registeredHandlers[action];
    let payload;

    try {
      if (typeof handler !== "function") {
        payload = { ok: false, error: "invalid" };
      } else {
        try {
          payload = await handler(input, { action, callId, client });
        } catch (error) {
          payload = errorPayload(error);
        }
      }

      payload = normalizeResponse(action, payload);

      try {
        await respond(callId, payload);
      } catch (error) {
        console.warn("No se pudo entregar la respuesta al host:", error?.code ?? "internal_error");
      }
    } finally {
      inFlightCalls.delete(callId);
    }
  }

  function registerAgentActions(handlers) {
    assertHandlers(handlers);
    registeredHandlers = { ...handlers };

    if (registration === null) {
      registration = client.on("agent.action", handleAgentAction);
    }

    return registration;
  }

  async function saveBlob(blob, name) {
    return client.files.save(blob, name);
  }

  async function putFile(file) {
    if (!client.files || typeof client.files.put !== "function") {
      throw new TypeError("Deska client must provide files.put(file)");
    }

    if (
      file === null ||
      typeof file !== "object" ||
      Array.isArray(file)
    ) {
      throw new TypeError("file must be a Blob or File");
    }

    const kept = await client.files.put(file);
    // SDK returns metadata. A legacy string is accepted for older fixtures/hosts,
    // but no object or missing identifier may enter persistence as an ID.
    const id = typeof kept === "string" ? kept : kept?.id;
    if (typeof id !== "string" || !id.trim() || id.trim() !== id || id.length > 120 || /[\p{Cc}\p{Cf}]/u.test(id)) {
      throw new Error("files.put no devolvió un identificador válido.");
    }
    return id;
  }

  async function removeFile(fileId) {
    if (typeof fileId !== "string" || fileId.trim().length === 0) {
      throw new TypeError("fileId must be a non-empty string");
    }

    if (!client.files || typeof client.files.remove !== "function") {
      throw new TypeError("Deska client must provide files.remove(fileId)");
    }

    return client.files.remove(fileId.trim());
  }

  return Object.freeze({
    registerAgentActions,
    respond,
    saveBlob,
    putFile,
    removeFile,
  });
}

let defaultAdapter = null;

function getDefaultAdapter() {
  if (defaultAdapter === null) {
    defaultAdapter = createDeskaAdapter(getDefaultClient());
  }

  return defaultAdapter;
}

export function registerAgentActions(handlers) {
  return getDefaultAdapter().registerAgentActions(handlers);
}

export function respond(callId, payload) {
  return getDefaultAdapter().respond(callId, payload);
}

export function saveBlob(blob, name) {
  return getDefaultAdapter().saveBlob(blob, name);
}

export function removeFile(fileId) {
  return getDefaultAdapter().removeFile(fileId);
}
