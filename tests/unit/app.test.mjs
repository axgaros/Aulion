import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createAulionApp } from "../../panel/app.js";
import { createInitialState } from "../../panel/js/core.js";
import { createDefaultProfile } from "../../panel/js/domain.js";

async function readJson(relativeUrl) {
  return JSON.parse(
    await readFile(new URL(relativeUrl, import.meta.url), "utf8"),
  );
}

const proposal = await readJson("../../examples/proposal-syn-f5-frac-001.json");
const clone = (value) => structuredClone(value);

function contextFor(requestId = proposal.requestId) {
  return {
    requestId,
    contextId: `context-${requestId}`,
    workflow: "lesson_activity",
    topic: "Fracciones equivalentes, comparación y orden",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel", "proyector"],
    preferences: ["actividad interactiva"],
    reference: {
      id: proposal.referenceId,
      pdaText: "Comparar y ordenar fracciones.",
      locator: "PDF p. 49",
      sha256: "hash",
    },
    revision: "r0",
  };
}

function seedSnapshot(requestId = proposal.requestId) {
  const context = contextFor(requestId);
  const request = {
    ...context,
    parentRequestId: null,
    classId: null,
    activityId: null,
    requestText: "Preparar una clase de fracciones.",
    confirmed: true,
    createdAt: new Date().toISOString(),
    state: "REQUESTED",
    attempts: [],
    proposal: null,
    errors: [],
    warnings: [],
    workflowState: createInitialState(context),
  };
  return {
    schemaVersion: 2,
    profile: {
      ...createDefaultProfile({ confirmed: true }),
      id: "profile-test",
    },
    subjects: [],
    groups: [],
    units: [],
    classes: [],
    activities: [],
    materials: [],
    revisions: [],
    requests: [request],
    activeRequestId: requestId,
    exportRecords: [],
  };
}

function createFakeDeska(initialStored = null, options = {}) {
  let stored = initialStored === null ? null : clone(initialStored);
  let readyCalls = 0;
  let listener = null;
  const responses = [];
  const saves = [];
  const offers = [];
  const uploadedFiles = [];
  const removedFiles = [];
  const recovery = [];

  const client = {
    on(event, handler) {
      assert.equal(event, "agent.action");
      listener = handler;
      return () => {
        listener = null;
      };
    },
    async ready() {
      readyCalls += 1;
      assert.ok(listener);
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
    files: {
      async save(blob, name) {
        saves.push({ blob, name });
        return true;
      },
      async put(file) {
        uploadedFiles.push(file);
        return "file-image-1";
      },
      async remove(fileId) {
        removedFiles.push(fileId);
        return true;
      },
    },
    storage: {
      async get(key) {
        if (key === "aulion.p0.recovery") return recovery.at(-1) ?? null;
        assert.equal(key, "aulion.p0");
        return stored === null ? null : clone(stored);
      },
      async set(key, value) {
        if (key === "aulion.p0.recovery") {
          recovery.push(clone(value));
          return;
        }
        assert.equal(key, "aulion.p0");
        stored = clone(value);
        if (options.hangingSet) return new Promise(() => {});
      },
    },
  };

  return {
    client,
    saves,
    offers,
    uploadedFiles,
    removedFiles,
    responses,
    recovery,
    getStored: () => (stored === null ? null : clone(stored)),
    getReadyCalls: () => readyCalls,
    async call(callId, action, input) {
      assert.ok(listener);
      await listener({ callId, action, input });
      return responses.at(-1);
    },
  };
}

function mountRecorder() {
  let ports = null;
  const root = {};
  return {
    root,
    mount(rootValue, suppliedPorts) {
      assert.equal(rootValue, root);
      ports = suppliedPorts;
      return { destroy() {}, refresh() {} };
    },
    getPorts: () => ports,
  };
}

test("R5 MCP flow uses the active request and records revisions", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  const context = await fake.call("ctx", "get_teacher_context", {
    requestId: proposal.requestId,
  });
  assert.equal(context.payload.revision, "r0");
  assert.equal(context.payload.reference.id, proposal.referenceId);

  const submit = await fake.call("submit", "submit_activity", clone(proposal));
  assert.deepEqual(submit.payload, { ok: true, revision: "r1" });

  const status = await fake.call("status", "get_activity_status", {
    requestId: proposal.requestId,
    attemptId: proposal.attemptId,
  });
  assert.equal(status.payload.state, "VALIDATED");
  assert.equal(view.getPorts().getState().domain.activities.length, 1);

  const approved = await view.getPorts().onApprove(view.getPorts().getState());
  assert.equal(approved.ok, true);
  assert.equal(view.getPorts().getState().validation.state, "APPROVED");

  assert.equal((await view.getPorts().onSaveActivity()).ok, true);
  assert.equal(view.getPorts().getState().validation.state, "APPROVED");
  assert.equal((await view.getPorts().onSaveWorksheet()).ok, true);
  assert.equal((await view.getPorts().onSaveAnswerKey()).ok, true);
  assert.equal(fake.saves.length, 3);
  assert.equal(view.getPorts().getState().validation.state, "EXPORTED");

  app.destroy();
});

test("fresh app starts with an empty R5 workspace and no legacy D0 constants", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const state = view.getPorts().getState();

  assert.equal(fake.getReadyCalls(), 1);
  assert.equal(state.domain.requests.length, 0);
  assert.equal(state.domain.profile.grade, 5);
  assert.equal(state.requestText, "");
  assert.equal((await view.getPorts().onSaveActivity()).ok, false);

  app.destroy();
});

test("invalid snapshot is archived and replaced by empty workspace", async () => {
  const fake = createFakeDeska({ requestId: proposal.requestId, state: "VALIDATED" });
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
    storageOptions: { writeTimeoutMs: 10, confirmTimeoutMs: 10 },
  });

  assert.equal(fake.recovery.length, 1);
  assert.equal(view.getPorts().getState().domain.requests.length, 0);
  app.destroy();
});

test("invalid later attempt preserves the last valid proposal", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  await fake.call("valid", "submit_activity", clone(proposal));
  const invalid = clone(proposal);
  invalid.attemptId = "SYN-F5-FRAC-001-A2";
  invalid.baseRevision = "r1";
  invalid.title = "   ";
  await fake.call("invalid", "submit_activity", invalid);
  const state = view.getPorts().getState();

  assert.equal(state.validation.state, "INVALID");
  assert.equal(state.validation.revision, "r2");
  assert.equal(state.proposal.title, proposal.title);
  app.destroy();
});

test("adaptation creates a child request with exact duration", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  await fake.call("valid", "submit_activity", clone(proposal));
  const activity = view.getPorts().getState().domain.activities[0];

  const result = await view.getPorts().onAdaptActivity(activity.id, 20);
  const state = view.getPorts().getState();
  assert.equal(result.ok, true);
  assert.equal(fake.offers.length, 1);
  assert.equal(state.domain.requests.length, 2);
  assert.equal(state.domain.requests[1].durationMinutes, 20);
  assert.equal(state.domain.requests[1].parentRequestId, proposal.requestId);
  assert.equal(state.domain.requests[0].revision, "r1");
  assert.match(fake.offers[0].text, /durationMinutes: 20/);
  app.destroy();
});

test("vision does not upload before consent and uploads once when offered", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const file = new File([new Uint8Array([1, 2, 3])], "fractions.png", {
    type: "image/png",
  });

  const selected = await view.getPorts().onSelectImage(file);
  assert.equal(selected.ok, true);
  assert.equal(fake.uploadedFiles.length, 0);

  const offered = await view.getPorts().onOfferImage({ file, consent: true });
  assert.equal(offered.ok, true);
  assert.equal(fake.uploadedFiles.length, 1);
  assert.deepEqual(fake.offers[0].files, ["file-image-1"]);
  app.destroy();
});

test("collective reinforcement creates a child request without student diagnosis", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  await fake.call("valid", "submit_activity", clone(proposal));
  const activity = view.getPorts().getState().domain.activities[0];

  const result = await view.getPorts().onReinforceActivity(
    activity.id,
    "El grupo confundió denominadores en dos ejemplos.",
  );
  const state = view.getPorts().getState();
  assert.equal(result.ok, true);
  assert.equal(state.domain.requests.at(-1).workflow, "reinforcement");
  assert.match(fake.offers[0].text, /observación colectiva/i);
  assert.match(fake.offers[0].text, /No diagnostiques alumnos/i);
  app.destroy();
});

test("practice evaluation prepares criteria-driven work but no official grade", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  await fake.call("valid", "submit_activity", clone(proposal));
  const activity = view.getPorts().getState().domain.activities[0];

  const result = await view.getPorts().onEvaluateActivity(
    activity.id,
    "Explica la comparación y usa productos cruzados.",
  );
  const state = view.getPorts().getState();
  assert.equal(result.ok, true);
  assert.equal(state.domain.requests.at(-1).workflow, "evaluation");
  assert.match(fake.offers[0].text, /No uses notas oficiales/i);
  app.destroy();
});

test("read-back confirms a durable write when set does not settle", async () => {
  const fake = createFakeDeska(seedSnapshot(), { hangingSet: true });
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, {
    mount: view.mount,
    storageOptions: { writeTimeoutMs: 10, confirmTimeoutMs: 10 },
  });

  const response = await fake.call("submit", "submit_activity", clone(proposal));
  assert.deepEqual(response.payload, { ok: true, revision: "r1" });
  app.destroy();
});
