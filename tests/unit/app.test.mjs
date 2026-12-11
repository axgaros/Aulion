import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createAulionApp } from "../../panel/app.js";

async function readJson(relativeUrl) {
  return JSON.parse(
    await readFile(new URL(relativeUrl, import.meta.url), "utf8"),
  );
}

const proposal = await readJson("../../examples/proposal-syn-f5-frac-001.json");

function clone(value) {
  return structuredClone(value);
}

function createFakeDeska(initialStored = null) {
  let stored = clone(initialStored);
  let readyCalls = 0;
  let listener = null;
  const responses = [];
  const saves = [];

  const client = {
    on(event, handler) {
      assert.equal(event, "agent.action");
      assert.equal(listener, null, "agent.action must be registered only once");
      listener = handler;
      return () => {
        listener = null;
      };
    },
    async ready() {
      readyCalls += 1;
      assert.ok(listener, "listener must exist before Deska ready");
    },
    agent: {
      async respond(callId, payload) {
        responses.push({ callId, payload });
      },
      async offer() {
        return true;
      },
    },
    async saveBlob(blob, name) {
      saves.push({ blob, name });
      return true;
    },
    files: {
      async save(blob, name) {
        saves.push({ blob, name });
        return true;
      },
    },
    storage: {
      async get(key) {
        assert.equal(key, "aulion.p0");
        return stored === null ? null : clone(stored);
      },
      async set(key, value) {
        assert.equal(key, "aulion.p0");
        stored = clone(value);
      },
    },
  };

  return {
    client,
    saves,
    responses,
    getStored: () => (stored === null ? null : clone(stored)),
    getReadyCalls: () => readyCalls,
    async call(callId, action, input) {
      assert.ok(listener, "agent.action listener is missing");
      await listener({ callId, action, input });
      return responses.at(-1);
    },
  };
}

function mountRecorder() {
  let ports = null;
  const root = {};

  function mount(rootValue, suppliedPorts) {
    assert.equal(rootValue, root);
    ports = suppliedPorts;
    return {
      destroy() {},
      refresh() {},
    };
  }

  return {
    root,
    mount,
    getPorts: () => ports,
  };
}

test("vertical P0 calls context, submits, validates, approves and exports", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });

  assert.equal(fake.getReadyCalls(), 1);
  const contextResponse = await fake.call(
    "call-context",
    "get_teacher_context",
    { requestId: proposal.requestId },
  );
  assert.equal(contextResponse.payload.requestId, proposal.requestId);
  assert.equal(contextResponse.payload.revision, "r0");
  assert.equal(
    contextResponse.payload.reference.id,
    proposal.referenceId,
  );
  const actualContext = contextResponse.payload;
  assert.equal(contextResponse.callId, "call-context");
  assert.equal(actualContext.reference.id, proposal.referenceId);

  const submitResponse = await fake.call(
    "call-submit",
    "submit_activity",
    clone(proposal),
  );
  assert.deepEqual(submitResponse.payload, {
    ok: true,
    revision: "r1",
    attemptId: proposal.attemptId,
  });

  const statusResponse = await fake.call(
    "call-status",
    "get_activity_status",
    {
      requestId: proposal.requestId,
      attemptId: proposal.attemptId,
    },
  );
  assert.equal(statusResponse.payload.state, "VALIDATED");
  assert.deepEqual(statusResponse.payload.errors, []);
  assert.equal(view.getPorts().getState().state, "VALIDATED");

  const approved = await view.getPorts().onApprove(view.getPorts().getState());
  assert.equal(approved.ok, true);
  assert.equal(view.getPorts().getState().state, "APPROVED");

  const saved = await view.getPorts().onSaveHtml();
  assert.equal(saved.ok, true);
  assert.equal(fake.saves.length, 1);
  assert.match(fake.saves[0].name, /actividad\.html$/);
  const exported = await fake.saves[0].blob.text();
  assert.match(exported, /Comprobar respuestas/);
  assert.match(exported, /connect-src 'none'/);
  assert.equal(view.getPorts().getState().state, "EXPORTED");

  const invalidProposal = clone(proposal);
  invalidProposal.attemptId = "SYN-F5-FRAC-001-A2";
  invalidProposal.baseRevision = "r1";
  invalidProposal.title = "   ";
  const invalidSubmit = await fake.call(
    "call-invalid-submit",
    "submit_activity",
    invalidProposal,
  );
  assert.equal(invalidSubmit.payload.ok, true);
  assert.equal(invalidSubmit.payload.revision, "r2");
  const invalidStatus = await fake.call(
    "call-invalid-status",
    "get_activity_status",
    {
      requestId: proposal.requestId,
      attemptId: invalidProposal.attemptId,
    },
  );
  assert.equal(invalidStatus.payload.state, "INVALID");
  assert.equal(
    invalidStatus.payload.errors.some((error) => error.code === "required_nonempty"),
    true,
  );

  app.destroy();
});

test("the composed UI ports preserve the human approval and export boundary", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });
  const ports = view.getPorts();

  const before = ports.getState();
  assert.equal(before.state, "REQUESTED");
  assert.equal(before.context.reference.id, proposal.referenceId);
  assert.equal(before.requestText.includes("30 minutos"), true);

  const earlySave = await ports.onSaveHtml();
  assert.equal(earlySave.ok, false);
  assert.equal(fake.saves.length, 0);

  await app.destroy();
});
