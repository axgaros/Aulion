import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createAulionApp } from "../../panel/app.js";
import {
  approveProposal,
  createInitialState,
  submitProposal,
} from "../../panel/js/core.js";
import { createDefaultProfile } from "../../panel/js/domain.js";
import { renderActivityHtml } from "../../panel/js/export.js";

const proposal = JSON.parse(
  await readFile(new URL("../../examples/proposal-syn-f5-frac-001.json", import.meta.url), "utf8"),
);
const clone = (value) => structuredClone(value);

function makeRequest(requestId, overrides = {}) {
  return {
    requestId,
    contextId: `context-${requestId}`,
    workflow: "lesson_activity",
    topic: "Fracciones equivalentes",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel"],
    preferences: ["ficha"],
    reference: {
      id: proposal.referenceId,
      pdaText: "Comparar y ordenar fracciones.",
      locator: "PDF p. 49",
      sha256: "hash",
    },
    revision: "r0",
    parentRequestId: null,
    classId: null,
    activityId: null,
    requestText: "Preparar una clase de fracciones.",
    confirmed: true,
    createdAt: "2026-12-11T12:00:00.000Z",
    state: "REQUESTED",
    attempts: [],
    errors: [],
    warnings: [],
    workflowState: createInitialState({
      requestId,
      contextId: `context-${requestId}`,
      workflow: "lesson_activity",
      topic: "Fracciones equivalentes",
      phase: 5,
      grade: 5,
      field: "Saberes y Pensamiento Científico",
      durationMinutes: 30,
      resources: ["papel"],
      preferences: ["ficha"],
      reference: {
        id: proposal.referenceId,
        pdaText: "Comparar y ordenar fracciones.",
        locator: "PDF p. 49",
        sha256: "hash",
      },
      revision: "r0",
    }),
    ...overrides,
  };
}

function makeSnapshot(overrides = {}) {
  const first = makeRequest(proposal.requestId);
  const second = makeRequest("request-inactive");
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
    requests: [first, second],
    activeRequestId: first.requestId,
    exportRecords: [],
    ...overrides,
  };
}

function createFakeDeska(initialSnapshot) {
  let stored = clone(initialSnapshot);
  let listener = null;
  const responses = [];
  const offers = [];

  return {
    offers,
    client: {
      on(event, handler) {
        assert.equal(event, "agent.action");
        listener = handler;
      },
      async ready() {
        assert.equal(typeof listener, "function");
      },
      agent: {
        async respond(callId, payload) {
          responses.push({ callId, payload });
        },
        async offer(offer) {
          offers.push(clone(offer));
          return true;
        },
      },
      files: {
        async save() {
          return true;
        },
      },
      storage: {
        async get(key) {
          if (key === "aulion.p0.recovery") return null;
          assert.equal(key, "aulion.p0");
          return clone(stored);
        },
        async set(key, value) {
          if (key === "aulion.p0.recovery") return;
          assert.equal(key, "aulion.p0");
          stored = clone(value);
        },
      },
    },
    getStored: () => clone(stored),
    async call(callId, action, input) {
      assert.equal(typeof listener, "function");
      await listener({ callId, action, input });
      return responses.at(-1);
    },
  };
}

function recordingMount() {
  let ports = null;
  const root = {};
  return {
    root,
    mount(rootValue, suppliedPorts) {
      assert.equal(rootValue, root);
      ports = suppliedPorts;
      return { destroy() {}, refresh() {} };
    },
    ports: () => ports,
  };
}

test("QA-R5-01: submit_activity rejects a confirmed but inactive request", async () => {
  const fake = createFakeDeska(makeSnapshot());
  const view = recordingMount();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const inactive = {
    ...clone(proposal),
    requestId: "request-inactive",
    attemptId: "inactive-attempt-1",
    baseRevision: "r0",
  };

  const response = await fake.call("inactive-submit", "submit_activity", inactive);

  assert.equal(response.payload.ok, false);
  assert.equal(response.payload.error, "conflict");
  assert.equal(fake.getStored().requests[1].attempts.length, 0);
  app.destroy();
});

test("QA-R5-02: generated teacher context matches the frozen reference wire shape", async () => {
  const snapshot = makeSnapshot({
    subjects: [{
      id: "subject-1",
      name: "Matemáticas",
      field: "Saberes y Pensamiento Científico",
      color: "wine",
      createdAt: "2026-12-11T12:00:00.000Z",
    }],
    groups: [{
      id: "group-1",
      name: "5A",
      grade: 5,
      createdAt: "2026-12-11T12:00:00.000Z",
    }],
    classes: [{
      id: "class-1",
      title: "Fracciones",
      subjectId: "subject-1",
      groupIds: ["group-1"],
      unitId: null,
      durationMinutes: 30,
      resources: ["papel"],
      requestIds: [],
      activityIds: [],
      state: "draft",
    }],
    requests: [],
    activeRequestId: null,
  });
  const fake = createFakeDeska(snapshot);
  const view = recordingMount();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  await view.ports().onNavigate("classes", { classId: "class-1" });
  const prepared = await view.ports().onPrepareRequest({
    requestText: "Preparar una clase sobre fracciones.",
    topic: "Fracciones equivalentes",
    objective: "Comprender y comparar fracciones equivalentes.",
    classId: "class-1",
    durationMinutes: 30,
    resources: ["papel"],
    componentType: "",
  });
  assert.equal(prepared.ok, true);

  const requestId = view.ports().getState().domain.activeRequestId;
  const response = await fake.call("context", "get_teacher_context", { requestId });
  const reference = response.payload.reference;

  assert.deepEqual(
    {
      locatorType: typeof reference.locator,
      sha256Type: typeof reference.sha256,
    },
    {
      locatorType: "string",
      sha256Type: "string",
    },
  );
  assert.match(reference.sha256, /^[a-f0-9]{64}$/i);
  app.destroy();
});

test("QA-R5-03: a generated activity inherits the selected class subject", async () => {
  const snapshot = makeSnapshot({
    subjects: [{
      id: "subject-1",
      name: "Matemáticas",
      field: "Saberes y Pensamiento Científico",
      color: "wine",
      createdAt: "2026-12-11T12:00:00.000Z",
    }],
    groups: [{
      id: "group-1",
      name: "5A",
      grade: 5,
      createdAt: "2026-12-11T12:00:00.000Z",
    }],
    classes: [{
      id: "class-1",
      title: "Fracciones",
      subjectId: "subject-1",
      groupIds: ["group-1"],
      unitId: null,
      durationMinutes: 30,
      resources: ["papel"],
      requestIds: [],
      activityIds: [],
      state: "draft",
    }],
    requests: [],
    activeRequestId: null,
  });
  const fake = createFakeDeska(snapshot);
  const view = recordingMount();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  await view.ports().onNavigate("classes", { classId: "class-1" });
  await view.ports().onPrepareRequest({
    requestText: "Preparar una clase sobre fracciones.",
    topic: "Fracciones equivalentes",
    objective: "Comprender y comparar fracciones equivalentes.",
    classId: "class-1",
    durationMinutes: 30,
    resources: ["papel"],
    componentType: "",
  });
  const requestId = view.ports().getState().domain.activeRequestId;
  const submitted = await fake.call("submit", "submit_activity", {
    ...clone(proposal),
    requestId,
    attemptId: "generated-attempt-1",
    baseRevision: "r0",
  });

  assert.deepEqual(submitted.payload, { ok: true, revision: "r1" });
  const domain = view.ports().getState().domain;
  const activity = domain.activities[0];
  assert.deepEqual(
    {
      activitySubjectId: activity.subjectId,
      classActivityIds: domain.classes[0].activityIds,
    },
    {
      activitySubjectId: "subject-1",
      classActivityIds: [activity.id],
    },
  );
  app.destroy();
});

test("QA-R5-04: repeating an identical attempt returns its original revision without duplication", async () => {
  const fake = createFakeDeska(makeSnapshot());
  const view = recordingMount();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const candidate = {
    ...clone(proposal),
    attemptId: "idempotent-attempt-1",
    baseRevision: "r0",
  };

  const first = await fake.call("first-submit", "submit_activity", candidate);
  const second = await fake.call("second-submit", "submit_activity", candidate);
  const stored = fake.getStored();

  assert.deepEqual(first.payload, { ok: true, revision: "r1" });
  assert.deepEqual(second.payload, { ok: true, revision: "r1" });
  assert.equal(stored.revisions.length, 1);
  assert.equal(stored.activities[0].revisionIds.length, 1);
  assert.equal(stored.requests[0].attempts.length, 1);
  app.destroy();
});

test("QA-R5-05: the file ledger confirms EXPORTED only after activity, worksheet and key for one revision", async () => {
  const fake = createFakeDeska(makeSnapshot());
  const view = recordingMount();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  await fake.call("submit", "submit_activity", clone(proposal));
  assert.equal((await view.ports().onApprove()).ok, true);

  let saveAttempt = 0;
  fake.client.files.save = async () => {
    saveAttempt += 1;
    return saveAttempt !== 2;
  };

  assert.equal((await view.ports().onSaveActivity()).ok, true);
  const cancelled = await view.ports().onSaveWorksheet();
  assert.equal(cancelled.ok, false);
  assert.equal(cancelled.cancelled, true);
  assert.equal(
    view.ports().getState().validation.state,
    "APPROVED",
    "a cancelled worksheet must not complete the package",
  );
  assert.equal((await view.ports().onSaveAnswerKey()).ok, true);
  assert.equal(
    view.ports().getState().validation.state,
    "APPROVED",
    "activity and key without worksheet must remain APPROVED",
  );
  assert.equal((await view.ports().onSaveWorksheet()).ok, true);

  const state = view.ports().getState();
  assert.equal(state.validation.state, "EXPORTED");
  assert.deepEqual(
    state.domain.exportRecords
      .filter((record) => record.revision === "r1" && record.state === "saved")
      .map((record) => record.kind)
      .sort(),
    ["activity", "key", "worksheet"],
  );
  app.destroy();
});

test("QA-R5-06: a 20-minute adaptation preserves the original and a 21-minute proposal becomes INVALID", async () => {
  const fake = createFakeDeska(makeSnapshot());
  const view = recordingMount();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  await fake.call("submit-original", "submit_activity", clone(proposal));
  const originalBefore = clone(view.ports().getState().domain.requests[0]);
  const activity = view.ports().getState().domain.activities[0];

  const adapted = await view.ports().onAdaptActivity(activity.id, 20);
  assert.equal(adapted.ok, true);
  const child = view.ports().getState().domain.requests.at(-1);
  assert.equal(child.requestId !== proposal.requestId, true);
  assert.equal(child.durationMinutes, 20);
  assert.equal(child.parentRequestId, proposal.requestId);
  assert.match(fake.offers.at(-1).text, /durationMinutes: 20/);

  const invalid = {
    ...clone(proposal),
    requestId: child.requestId,
    attemptId: "adapt-21-overflow",
    baseRevision: "r0",
    segments: [
      { ...proposal.segments[0], minutes: 6 },
      { ...proposal.segments[1], minutes: 5 },
      { ...proposal.segments[2], minutes: 5 },
      { ...proposal.segments[3], minutes: 5 },
    ],
  };
  const response = await fake.call("submit-21", "submit_activity", invalid);
  assert.deepEqual(response.payload, { ok: true, revision: "r1" });
  const status = await fake.call("status-21", "get_activity_status", {
    requestId: child.requestId,
    attemptId: invalid.attemptId,
  });
  assert.equal(status.payload.state, "INVALID");
  assert.equal(
    status.payload.errors.some((error) => error.code === "minutes_exceeded"),
    true,
  );

  const state = view.ports().getState().domain;
  assert.equal(state.requests[0].revision, originalBefore.revision);
  assert.deepEqual(state.requests[0].proposal, originalBefore.proposal);
  assert.equal(
    state.requests.at(-1).workflowState.proposal,
    null,
    "the invalid 21-minute attempt must not replace the last valid proposal",
  );
  app.destroy();
});

test("QA-R5-07: a verified curriculum reference keeps its locator readable in the exported activity", () => {
  const typedContext = {
    ...makeRequest("request-export").workflowState.context,
    requestId: proposal.requestId,
    reference: {
      id: "aulion-sep-f5-q5-fracciones-equivalentes",
      pdaText: "Comparar y ordenar fracciones.",
      locator: {
        pdfPage: 49,
        printedPage: 49,
        column: "Quinto grado",
        heading: "Saberes y Pensamiento Científico",
      },
    },
  };
  const submitted = submitProposal(
    createInitialState(typedContext),
    clone(proposal),
    typedContext,
  );
  assert.equal(submitted.ok && submitted.valid, true);
  const approved = approveProposal(submitted.state, submitted.revision);
  assert.equal(approved.ok, true);
  const html = renderActivityHtml(approved.state);
  const referenceText = html.match(/<p class="reference">([\s\S]*?)<\/p>/)?.[1] ?? "";

  assert.match(referenceText, /PDF p\. 49/);
  assert.doesNotMatch(referenceText, /\[object Object\]/);
});
