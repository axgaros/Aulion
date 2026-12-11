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

function createFakeDeska(initialStored = null, options = {}) {
  let stored = clone(initialStored);
  let readyCalls = 0;
  let listener = null;
  const responses = [];
  const saves = [];
  const offers = [];
  const uploadedFiles = [];
  const recovery = [];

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
      async offer(offer) {
        offers.push(offer);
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
      async put(file) {
        uploadedFiles.push(file);
        return "file-image-1";
      },
    },
    storage: {
      async get(key) {
        assert.equal(key, "aulion.p0");
        return stored === null ? null : clone(stored);
      },
      async set(key, value) {
        if (key === "aulion.p0") {
          stored = clone(value);
          if (options.hangingSet) {
            return new Promise(() => {});
          }
          return;
        }
        assert.equal(key, "aulion.p0.recovery");
        recovery.push(clone(value));
      },
    },
  };

  return {
    client,
    saves,
    offers,
    uploadedFiles,
    responses,
    getStored: () => (stored === null ? null : clone(stored)),
    getRecovery: () => clone(recovery),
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

test("incomplete persisted state is recovered without silent loss", async () => {
  const fake = createFakeDeska({
    requestId: proposal.requestId,
    state: "VALIDATED",
  });
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });

  const current = view.getPorts().getState();
  assert.equal(current.state, "REQUESTED");
  assert.equal(current.stateVersion, 1);
  assert.equal(fake.getRecovery().length, 1);
  assert.equal(fake.getRecovery()[0].reason, "invalid_persisted_state");
  assert.equal(current.warnings[0].code, "state_recovered");

  app.destroy();
});

test("persisted attempts are validated element by element", async () => {
  const fake = createFakeDeska({
    stateVersion: 1,
    requestId: proposal.requestId,
    context: {
      reference: {},
    },
    attempts: [null],
    errors: [],
    warnings: [],
    revision: "r1",
    state: "VALIDATED",
    proposal: {},
    currentAttemptId: "bad",
    lastValidRevision: "r1",
  });
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });

  assert.equal(view.getPorts().getState().state, "REQUESTED");
  assert.equal(fake.getRecovery()[0].reason, "invalid_persisted_state");

  app.destroy();
});

test("an invalid attempt displays the last valid proposal revision separately", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });

  await fake.call("submit-valid", "submit_activity", clone(proposal));
  const invalid = clone(proposal);
  invalid.attemptId = "SYN-F5-FRAC-001-A2";
  invalid.baseRevision = "r1";
  invalid.title = "   ";
  await fake.call("submit-invalid", "submit_activity", invalid);

  const current = view.getPorts().getState();
  assert.equal(current.state, "INVALID");
  assert.equal(current.revision, "r2");
  assert.equal(current.proposalRevision, "r1");
  assert.equal(current.proposal.title, proposal.title);

  app.destroy();
});

test("M5 adaptation prepares an offer without mutating or submitting", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });

  await fake.call("submit-valid", "submit_activity", clone(proposal));
  const before = view.getPorts().getState();
  const result = await view.getPorts().onOfferAdaptation(before);

  assert.equal(result.ok, true);
  assert.equal(fake.offers.length, 1);
  assert.match(fake.offers[0].text, /adaptada a 20 min/);
  assert.match(fake.offers[0].text, /"baseRevision":"r1"/);
  assert.deepEqual(fake.offers[0].files, []);
  assert.equal(view.getPorts().getState().revision, "r1");
  assert.equal(view.getPorts().getState().proposal.title, proposal.title);

  app.destroy();
});

test("M5 vision uploads one image and offers it without starting a task", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
  });
  const file = new File([new Uint8Array([1, 2, 3])], "fractions.png", {
    type: "image/png",
  });

  const fileId = await view.getPorts().onSelectImage(file, view.getPorts().getState());
  assert.equal(fileId, "file-image-1");
  assert.equal(fake.uploadedFiles.length, 1);

  const result = await view.getPorts().onOfferImage({
    file,
    fileId,
    consent: true,
    snapshot: view.getPorts().getState(),
  });
  assert.equal(result.ok, true);
  assert.deepEqual(fake.offers[0].files, ["file-image-1"]);
  assert.match(fake.offers[0].text, /ilegible/);

  app.destroy();
});

test("submit responds without waiting for an unresolved storage promise", async () => {
  const fake = createFakeDeska(null, { hangingSet: true });
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
    storageOptions: {
      writeTimeoutMs: 10,
      confirmTimeoutMs: 10,
    },
  });

  const response = await fake.call(
    "submit-hanging",
    "submit_activity",
    clone(proposal),
  );

  assert.deepEqual(response.payload, {
    ok: true,
    revision: "r1",
    attemptId: proposal.attemptId,
  });
  const status = await fake.call(
    "status-hanging",
    "get_activity_status",
    {
      requestId: proposal.requestId,
      attemptId: proposal.attemptId,
    },
  );
  assert.equal(status.payload.state, "VALIDATED");

  await new Promise((resolve) => setTimeout(resolve, 40));
  app.destroy();
});
