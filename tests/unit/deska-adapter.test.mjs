import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  createDeskaAdapter,
  registerAgentActions,
  respond,
  saveBlob,
} from "../../panel/js/deska-adapter.js";
import { buildOffer, prepareAgentOffer } from "../../panel/js/agent.js";
import {
  STORAGE_KEY,
  createStorageApi,
  loadState,
  saveState,
  withWriteQueue,
} from "../../panel/js/storage.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

async function readText(relativePath) {
  return readFile(path.join(ROOT, relativePath), "utf8");
}

async function readJson(relativePath) {
  return JSON.parse(await readText(relativePath));
}

function createFakeDeska(storedValue = null) {
  const onCalls = [];
  const responseCalls = [];
  const offerCalls = [];
  const fileSaveCalls = [];
  const storageCalls = [];

  const fake = {
    onCalls,
    responseCalls,
    offerCalls,
    fileSaveCalls,
    storageCalls,
    on(event, handler) {
      onCalls.push({ event, handler });
      return () => {};
    },
    agent: {
      async respond(callId, payload) {
        responseCalls.push({ callId, payload });
      },
      async offer(offer) {
        offerCalls.push(offer);
        return true;
      },
    },
    files: {
      async save(blob, name) {
        fileSaveCalls.push({ blob, name });
        return true;
      },
    },
    storage: {
      async get(key) {
        storageCalls.push({ operation: "get", key });
        return storedValue;
      },
      async set(key, value) {
        storageCalls.push({ operation: "set", key, value });
        storedValue = value;
      },
    },
  };

  return {
    fake,
    emitAction(event) {
      const listener = onCalls.find((call) => call.event === "agent.action");
      assert.ok(listener, "agent.action listener must be registered");
      return listener.handler(event);
    },
  };
}

const handlers = {
  get_teacher_context: async (input) => ({
    requestId: input.requestId,
    contextId: "context-1",
    workflow: "lesson_activity",
    topic: "Fracciones",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel"],
    preferences: ["proyector"],
    reference: {
      id: "aulion-sep-f5-q5-fracciones-equivalentes",
      pdaText: "Comparar fracciones equivalentes.",
      locator: "Fase 5, p. 49",
      sha256:
        "EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90",
    },
    revision: "r1",
  }),
  submit_activity: async (input) => ({
    ok: true,
    revision: "r2",
  }),
  get_activity_status: async (input) => ({
    requestId: input.requestId,
    attemptId: input.attemptId,
    revision: "r2",
    state: "PROPOSED",
    errors: [],
    warnings: [],
  }),
};

test("manifest exposes exactly the frozen P0 actions and inline schemas", async () => {
  const manifest = await readJson("panel/panel.json");
  const contract = await readJson("contracts/p0.contract.json");

  assert.equal(manifest.schema, 1);
  assert.equal(manifest.id, "aulion");
  assert.equal(manifest.version, "0.1.0");
  assert.deepEqual(manifest.permissions, ["agent"]);
  assert.deepEqual(manifest.network, []);
  assert.equal(manifest.sdk, 8);
  assert.equal(manifest.contributes.panel.entry, "index.html");

  assert.deepEqual(
    manifest.agent.actions.map(({ name, kind }) => ({ name, kind })),
    [
      { name: "get_teacher_context", kind: "read" },
      { name: "submit_activity", kind: "write" },
      { name: "get_activity_status", kind: "read" },
    ],
  );

  for (const manifestAction of manifest.agent.actions) {
    const contractAction = contract.actions[manifestAction.name];

    assert.equal(manifestAction.kind, contractAction.kind);
    assert.equal(manifestAction.description, contractAction.description);
    assert.deepEqual(manifestAction.input, contractAction.input);

    if (contractAction.kind === "read") {
      assert.deepEqual(manifestAction.output, contractAction.output);
    } else {
      assert.equal(Object.hasOwn(manifestAction, "output"), false);
    }
  }
});

test("manifest uses the restricted Deska schema dialect", async () => {
  const manifest = await readJson("panel/panel.json");
  const allowedTypes = new Set([
    "object",
    "string",
    "number",
    "integer",
    "boolean",
    "array",
  ]);

  function inspect(schema, path, depth = 1) {
    assert.ok(depth <= 4, `${path} nests schemas deeper than 4 levels`);
    assert.equal(typeof schema, "object", `${path} must be an object`);
    if (schema.type !== undefined) {
      assert.equal(
        typeof schema.type,
        "string",
        `${path}.type cannot be a union`,
      );
      assert.ok(
        allowedTypes.has(schema.type),
        `${path}.type is unsupported: ${schema.type}`,
      );
    }
    if (schema.type === "string") {
      assert.ok(
        Number.isInteger(schema.maxLength) &&
          schema.maxLength >= 1 &&
          schema.maxLength <= 4000,
        `${path}.maxLength is invalid`,
      );
    }
    if (schema.type === "array") {
      assert.ok(
        Number.isInteger(schema.maxItems) &&
          schema.maxItems >= 1 &&
          schema.maxItems <= 100,
        `${path}.maxItems is invalid`,
      );
      assert.ok(schema.items, `${path}.items is required`);
      inspect(schema.items, `${path}.items`, depth + 1);
    }
    if (schema.type === "object") {
      assert.ok(
        schema.properties && Object.keys(schema.properties).length > 0,
        `${path} must declare every allowed object property`,
      );
      assert.ok(
        Object.keys(schema.properties).length <= 32,
        `${path} has more than 32 properties`,
      );
    }
    if (schema.type === "boolean") {
      assert.equal(
        Object.hasOwn(schema, "enum"),
        false,
        `${path}.enum is not allowed for boolean`,
      );
    }
    for (const [name, child] of Object.entries(schema.properties ?? {})) {
      inspect(child, `${path}.properties.${name}`, depth + 1);
    }
  }

  for (const action of manifest.agent.actions) {
    inspect(action.input, `${action.name}.input`);
    if (action.output) inspect(action.output, `${action.name}.output`);
  }
});

test("adapter registers before ready and answers the action once", async () => {
  const { fake, emitAction } = createFakeDeska();
  const adapter = createDeskaAdapter(fake);
  let readyCalls = 0;

  fake.ready = async () => {
    readyCalls += 1;
  };

  adapter.registerAgentActions(handlers);
  adapter.registerAgentActions(handlers);

  assert.equal(readyCalls, 0);
  assert.equal(fake.onCalls.length, 1);
  assert.equal(fake.onCalls[0].event, "agent.action");

  await emitAction({
    callId: "call-1",
    action: "submit_activity",
    input: { attemptId: "SYN-F5-FRAC-001-A1" },
  });

  assert.deepEqual(fake.responseCalls, [
    {
      callId: "call-1",
      payload: {
        ok: true,
        revision: "r2",
      },
    },
  ]);
});

test("adapter responds only with frozen protocol error codes", async () => {
  const { fake, emitAction } = createFakeDeska();
  const adapter = createDeskaAdapter(fake);

  adapter.registerAgentActions({
    ...handlers,
    get_teacher_context: async () => {
      throw Object.assign(new Error("conflict"), { code: "attempt_conflict" });
    },
    get_activity_status: async () => {
      throw new Error("unexpected");
    },
  });

  await emitAction({
    callId: "call-2",
    action: "get_teacher_context",
    input: { requestId: "D0" },
  });
  await emitAction({
    callId: "call-3",
    action: "get_activity_status",
    input: { requestId: "D0", attemptId: "A1" },
  });

  assert.deepEqual(fake.responseCalls, [
    {
      callId: "call-2",
      payload: { ok: false, error: "conflict" },
    },
    {
      callId: "call-3",
      payload: { ok: false, error: "failed" },
    },
  ]);
});

test("duplicate in-flight callId does not run a handler twice", async () => {
  const { fake, emitAction } = createFakeDeska();
  const adapter = createDeskaAdapter(fake);
  let runs = 0;

  adapter.registerAgentActions({
    ...handlers,
    get_teacher_context: async (input) => {
      runs += 1;
      await Promise.resolve();
      return {
        requestId: input.requestId,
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
          id: "ref",
          pdaText: "PDA",
          locator: "p. 49",
          sha256: "hash",
        },
        revision: "r0",
      };
    },
  });

  const event = {
    callId: "duplicate",
    action: "get_teacher_context",
    input: { requestId: "D0" },
  };
  await Promise.all([emitAction(event), emitAction(event)]);

  assert.equal(runs, 1);
  assert.equal(fake.responseCalls.length, 1);
});

test("adapter saves blobs through the documented files API", async () => {
  const { fake } = createFakeDeska();
  const adapter = createDeskaAdapter(fake);
  const blob = { type: "text/html" };

  assert.equal(await adapter.saveBlob(blob, "aulion.html"), true);
  assert.deepEqual(fake.fileSaveCalls, [
    { blob, name: "aulion.html" },
  ]);
});

test("storage uses only aulion.p0", async () => {
  const { fake } = createFakeDeska({ state: "DRAFT" });
  const storage = createStorageApi(fake);

  assert.deepEqual(await storage.loadState(), { state: "DRAFT" });
  await storage.saveState({ state: "PROPOSED", revision: "r2" });

  assert.deepEqual(fake.storageCalls, [
    { operation: "get", key: STORAGE_KEY },
    {
      operation: "set",
      key: STORAGE_KEY,
      value: { state: "PROPOSED", revision: "r2" },
    },
  ]);
  assert.equal(STORAGE_KEY, "aulion.p0");
});

test("write queue serializes tasks within one storage instance", async () => {
  const { fake } = createFakeDeska();
  const storage = createStorageApi(fake);
  const order = [];
  let releaseFirst;
  let active = 0;
  let maxActive = 0;
  const firstGate = new Promise((resolve) => {
    releaseFirst = resolve;
  });

  const first = storage.withWriteQueue(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    order.push("first-start");
    await firstGate;
    active -= 1;
    order.push("first-end");
    return 1;
  });

  const second = storage.withWriteQueue(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    order.push("second-start");
    active -= 1;
    order.push("second-end");
    return 2;
  });

  await Promise.resolve();
  assert.deepEqual(order, ["first-start"]);

  releaseFirst();
  assert.deepEqual(await Promise.all([first, second]), [1, 2]);
  assert.equal(maxActive, 1);
  assert.deepEqual(order, [
    "first-start",
    "first-end",
    "second-start",
    "second-end",
  ]);
});

test("storage confirms a durable write when set does not settle", async () => {
  let stored = null;
  const client = {
    storage: {
      async get(key) {
        assert.equal(key, STORAGE_KEY);
        return stored;
      },
      async set(key, value) {
        assert.equal(key, STORAGE_KEY);
        stored = value;
        return new Promise(() => {});
      },
    },
  };
  const storage = createStorageApi(client, {
    writeTimeoutMs: 10,
    confirmTimeoutMs: 20,
  });
  const state = { revision: "r1", state: "VALIDATED" };

  await storage.saveState(state);

  assert.deepEqual(stored, state);
});

test("storage fails quickly when neither write nor confirmation settles", async () => {
  const client = {
    storage: {
      async get() {
        return new Promise(() => {});
      },
      async set() {
        return new Promise(() => {});
      },
    },
  };
  const storage = createStorageApi(client, {
    writeTimeoutMs: 10,
    confirmTimeoutMs: 10,
  });

  await assert.rejects(
    storage.saveState({ revision: "r1" }),
    /confirmation did not settle within 10 ms/,
  );
});

test("agent builds an offer and only delegates to agent.offer", async () => {
  const { fake } = createFakeDeska();
  let taskStartAccesses = 0;

  Object.defineProperty(fake.agent, "start", {
    get() {
      taskStartAccesses += 1;
      throw new Error("agent task must not start from the panel");
    },
  });

  const context = {
    requestId: "D0-SYN-F5-FRAC-001",
    contextId: "context-1",
    workflow: "lesson_activity",
    topic: "Fracciones equivalentes",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel", "proyector"],
    preferences: [],
    reference: {
      id: "aulion-sep-f5-q5-fracciones-equivalentes",
      locator: "Fase 5, p. 49",
    },
    revision: "r1",
  };
  const instruction =
    "Mañana tengo 30 minutos para reforzar fracciones en quinto.";
  const offer = buildOffer(context, instruction);

  assert.match(offer.text, /D0-SYN-F5-FRAC-001/);
  assert.match(offer.text, /aulion-sep-f5-q5-fracciones-equivalentes/);
  assert.deepEqual(offer.files, []);

  assert.equal(await prepareAgentOffer(context, instruction, fake), true);
  assert.deepEqual(fake.offerCalls, [offer]);
  assert.equal(taskStartAccesses, 0);
});

test("public wrappers expose the frozen signatures", () => {
  assert.equal(typeof registerAgentActions, "function");
  assert.equal(typeof respond, "function");
  assert.equal(typeof saveBlob, "function");
  assert.equal(typeof loadState, "function");
  assert.equal(typeof saveState, "function");
  assert.equal(typeof withWriteQueue, "function");
  assert.equal(typeof buildOffer, "function");
});

test("production sources contain no browser persistence or network clients", async () => {
  const sources = await Promise.all([
    readText("panel/js/deska-adapter.js"),
    readText("panel/js/storage.js"),
    readText("panel/js/agent.js"),
  ]);
  const forbidden =
    /\blocalStorage\b|\bindexedDB\b|\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|\bsendBeacon\s*\(|https?:\/\//i;

  for (const source of sources) {
    assert.doesNotMatch(source, forbidden);
  }
});
