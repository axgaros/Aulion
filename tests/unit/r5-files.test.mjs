import assert from "node:assert/strict";
import test from "node:test";

import { buildOffer } from "../../panel/js/agent.js";
import {
  createDeskaAdapter,
  removeFile,
} from "../../panel/js/deska-adapter.js";

function createFakeDeska() {
  const removeCalls = [];
  const responseCalls = [];
  let listener = null;
  let removeResult = true;

  const client = {
    on(event, handler) {
      assert.equal(event, "agent.action");
      listener = handler;
      return () => {
        listener = null;
      };
    },
    agent: {
      async respond(callId, payload) {
        responseCalls.push({ callId, payload });
      },
    },
    files: {
      async save() {
        return true;
      },
      async put(file) {
        return { id: "file-1", type: file.type, size: file.size, createdAt: 1 };
      },
      async remove(fileId) {
        removeCalls.push(fileId);
        return removeResult;
      },
    },
  };

  return {
    client,
    removeCalls,
    responseCalls,
    setRemoveResult(value) {
      removeResult = value;
    },
    async call(callId, action, input) {
      assert.ok(listener, "agent.action listener must exist");
      await listener({ callId, action, input });
      return responseCalls.at(-1);
    },
  };
}

const handlers = {
  get_teacher_context: async () => ({
    requestId: "request-1",
    contextId: "context-1",
    workflow: "lesson_activity",
    topic: "Fracciones",
    phase: 5,
    grade: 5,
    field: "Saberes",
    durationMinutes: 30,
    resources: [],
    preferences: [],
    reference: {
      id: "reference-1",
      pdaText: "PDA",
      locator: "p. 49",
      sha256: "abc",
    },
    revision: "r0",
  }),
  submit_activity: async () => ({
    ok: true,
    revision: "r1",
    attemptId: "must-not-leak",
  }),
  get_activity_status: async () => ({
    requestId: "request-1",
    attemptId: "attempt-1",
    revision: "r1",
    state: "VALIDATED",
    errors: [],
    warnings: [],
  }),
};

test("files.remove delega una vez el ID y conserva el resultado real", async () => {
  const fake = createFakeDeska();
  const adapter = createDeskaAdapter(fake.client);

  assert.equal(await adapter.removeFile(" file-image-1 "), true);
  assert.deepEqual(fake.removeCalls, ["file-image-1"]);
  assert.equal(fake.responseCalls.length, 0);

  fake.setRemoveResult(false);
  assert.equal(await adapter.removeFile("file-image-2"), false);
  assert.deepEqual(fake.removeCalls, ["file-image-1", "file-image-2"]);
});

test("files.remove no convierte errores o ausencias de API en borrado exitoso", async () => {
  const fake = createFakeDeska();
  const adapter = createDeskaAdapter(fake.client);

  await assert.rejects(
    adapter.removeFile("   "),
    /fileId must be a non-empty string/,
  );
  assert.equal(fake.removeCalls.length, 0);

  fake.client.files.remove = async () => {
    throw Object.assign(new Error("file unavailable"), { code: "failed" });
  };
  await assert.rejects(
    adapter.removeFile("file-image-3"),
    /file unavailable/,
  );

  delete fake.client.files.remove;
  await assert.rejects(
    adapter.removeFile("file-image-4"),
    /Deska client must provide files\.remove\(fileId\)/,
  );
  assert.equal(typeof removeFile, "function");
});

test("el wire P0 publica solo {ok,revision} y errores externos oficiales", async () => {
  const fake = createFakeDeska();
  const adapter = createDeskaAdapter(fake.client);

  adapter.registerAgentActions({
    ...handlers,
    get_teacher_context: async () => ({
      ok: false,
      error: "request_not_found",
    }),
    get_activity_status: async () => {
      throw Object.assign(new Error("unknown"), { code: "private_error" });
    },
  });

  const submitted = await fake.call(
    "submit-1",
    "submit_activity",
    { requestId: "request-1" },
  );
  const missing = await fake.call(
    "context-1",
    "get_teacher_context",
    { requestId: "missing" },
  );
  const failed = await fake.call(
    "status-1",
    "get_activity_status",
    { requestId: "request-1", attemptId: "attempt-1" },
  );

  assert.deepEqual(submitted.payload, { ok: true, revision: "r1" });
  assert.deepEqual(missing.payload, { error: "not_found" });
  assert.deepEqual(failed.payload, { error: "failed" });
});

test("stale_revision y attempt_conflict llegan al host como conflict", async () => {
  const fake = createFakeDeska();
  const adapter = createDeskaAdapter(fake.client);

  adapter.registerAgentActions({
    ...handlers,
    submit_activity: async () => {
      throw Object.assign(new Error("stale"), { code: "stale_revision" });
    },
  });
  await fake.call("submit-stale", "submit_activity", {});

  adapter.registerAgentActions({
    ...handlers,
    submit_activity: async () => {
      throw Object.assign(new Error("attempt"), { code: "attempt_conflict" });
    },
  });
  await fake.call("submit-attempt", "submit_activity", {});

  assert.deepEqual(
    fake.responseCalls.map((call) => call.payload),
    [
      { ok: false, error: "conflict" },
      { ok: false, error: "conflict" },
    ],
  );
});

test("la oferta conserva la solicitud y el contexto reales sin constantes D0", () => {
  const context = Object.freeze({
    requestId: "R5-DYNAMIC-REQUEST-7",
    contextId: "R5-DYNAMIC-CONTEXT-7",
    workflow: "lesson_activity",
    topic: "Comparación de fracciones",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 25,
    resources: ["papel", "pizarra"],
    preferences: ["trabajo en parejas"],
    reference: Object.freeze({
      id: "reference-local-7",
      pdaText: "Compara fracciones con distinto denominador.",
      locator: "Fuente local, p. 12",
      sha256: "sha-local-7",
    }),
    revision: "r3",
    requestText: "Necesito una actividad breve para comparar fracciones.",
  });
  const before = structuredClone(context);

  const offer = buildOffer(
    context,
    "Prepara una propuesta que use exactamente los recursos disponibles.",
    { files: [" file-image-7 ", "file-image-8"] },
  );

  assert.deepEqual(context, before);
  assert.match(offer.text, /R5-DYNAMIC-REQUEST-7/);
  assert.match(offer.text, /R5-DYNAMIC-CONTEXT-7/);
  assert.match(offer.text, /Comparación de fracciones/);
  assert.match(offer.text, /reference-local-7/);
  assert.match(offer.text, /Compara fracciones con distinto denominador\./);
  assert.match(offer.text, /sha-local-7/);
  assert.match(
    offer.text,
    /Necesito una actividad breve para comparar fracciones\./,
  );
  assert.doesNotMatch(offer.text, /D0-SYN-F5-FRAC-001/);
  assert.deepEqual(offer.files, ["file-image-7", "file-image-8"]);
  assert.ok(Object.isFrozen(offer.files));
});
