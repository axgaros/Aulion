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
    schemaVersion: 3,
    profile: {
      ...createDefaultProfile({
        levels: ["primary"],
        grade: 5,
        confirmed: true,
      }),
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
    evaluations: [],
    attachments: [],
    evidence: [],
    evaluationResults: [],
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
        return { id: `file-image-${uploadedFiles.length}`, type: file.type, size: file.size, createdAt: 1 };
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

test("R8 parses componentParametersJson without relaxing the closed wire", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const input = {
    ...clone(proposal),
    attemptId: "r8-typed-json",
    componentType: "fraction-lab",
    componentParametersJson: JSON.stringify({
      left: { numerator: 3, denominator: 5 },
      right: { numerator: 2, denominator: 3 },
    }),
  };
  delete input.componentParameters;

  const response = await fake.call("r8-typed", "submit_activity", input);
  assert.deepEqual(response.payload, { ok: true, revision: "r1" });
  const request = view.getPorts().getState().domain.requests[0];
  assert.deepEqual(request.workflowState.proposal.componentParameters, {
    left: { numerator: 3, denominator: 5 },
    right: { numerator: 2, denominator: 3 },
  });
  app.destroy();
});

test("fresh app starts with an unconfigured R6 profile and no legacy D0 constants", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const state = view.getPorts().getState();

  assert.equal(fake.getReadyCalls(), 1);
  assert.equal(state.domain.requests.length, 0);
  assert.deepEqual(state.domain.profile.levels, []);
  assert.equal(state.domain.profile.grade, null);
  assert.equal(state.domain.profile.confirmed, false);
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
    "rubric",
  );
  const state = view.getPorts().getState();
  assert.equal(result.ok, true);
  assert.equal(state.domain.requests.at(-1).workflow, "evaluation");
  assert.match(fake.offers[0].text, /No emitas notas oficiales/i);
  assert.match(fake.offers[0].text, /evaluationPlanJson.*mode=rubric/);

  const evaluationRequest = state.domain.requests.at(-1);
  const rubricWrite = await fake.call("rubric-submit", "submit_activity", {
    requestId: evaluationRequest.requestId,
    attemptId: "rubric-attempt-1",
    baseRevision: "r0",
    kind: "evaluation",
    title: "Rúbrica de comparación de fracciones",
    objective: activity.objective,
    ...(evaluationRequest.reference?.id ? { referenceId: evaluationRequest.reference.id } : {}),
    alignmentStatus: evaluationRequest.alignmentStatus,
    includeActivity: true,
    segments: [{
      label: "Revisión del procedimiento",
      minutes: 30,
      instruction: "Revisar la comparación y la explicación.",
      resource: "papel",
    }],
    questions: [],
    evaluationPlanJson: JSON.stringify({
      mode: "rubric",
      criteria: [{
        id: "comparison",
        label: "Comparación",
        levels: [
          { label: "Inicial", points: 0, description: "No justifica." },
          { label: "Logrado", points: 2, description: "Justifica con productos cruzados." },
        ],
      }],
    }),
  });
  assert.deepEqual(rubricWrite.payload, { ok: true, revision: "r1" });
  assert.equal((await view.getPorts().onApprove()).ok, true);
  assert.equal((await view.getPorts().onSaveEvaluationPlan()).ok, true);
  assert.equal(
    fake.saves.at(-1).name.endsWith("-evaluation_plan.html"),
    true,
  );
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

test("R6 guarda un perfil multinivel editable y cambia el contexto real", async () => {
  const fake = createFakeDeska();
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  const saved = await view.getPorts().onSaveProfile({
    levels: ["primary", "high_school"],
    organizationMode: "balanced",
    academicStructure: [
      { level: "primary", stages: ["Grado 4", "Grado 5"] },
      { level: "high_school", stages: ["Semestre 1"] },
    ],
    defaultMinutes: 45,
    grades: [4, 5],
    semesters: [1],
    fields: ["Saberes y Pensamiento Científico"],
    resources: ["pizarra"],
    pedagogicalPreferences: ["trabajo en parejas"],
    outputPreferences: ["ficha"],
    subjectNames: ["Matemáticas"],
    groupNames: ["4A", "5B"],
    onboardingCompleted: true,
  });
  const savedDomain = view.getPorts().getState().domain;
  const profile = savedDomain.profile;

  assert.equal(saved.ok, true);
  assert.deepEqual(profile.levels, ["primary", "high_school"]);
  assert.equal(profile.organizationMode, "balanced");
  assert.equal(profile.defaultMinutes, 45);
  assert.deepEqual(profile.grades, [4, 5]);
  assert.deepEqual(profile.semesters, [1]);
  assert.deepEqual(profile.subjectNames, ["Matemáticas"]);
  assert.deepEqual(profile.groupNames, ["4A", "5B"]);
  assert.equal(profile.onboardingCompleted, true);
  assert.equal(profile.confirmed, true);
  assert.equal(profile.editable, true);
  assert.deepEqual(
    savedDomain.subjects.map((item) => item.name),
    ["Matemáticas"],
  );
  assert.deepEqual(
    savedDomain.groups.map((item) => item.name),
    ["4A", "5B"],
  );

  await view.getPorts().onSaveProfile(profile);
  const repeatedDomain = view.getPorts().getState().domain;
  assert.equal(repeatedDomain.subjects.length, 1);
  assert.equal(repeatedDomain.groups.length, 2);
  app.destroy();
});

test("R7 materializa nombres de perfil existentes al abrir sin duplicarlos", async () => {
  const snapshot = seedSnapshot();
  snapshot.profile = {
    ...snapshot.profile,
    onboardingCompleted: true,
    subjectNames: ["Matemáticas", "Ciencias"],
    groupNames: ["5A", "5B", "6A"],
  };
  const fake = createFakeDeska(snapshot);
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const domain = view.getPorts().getState().domain;

  assert.deepEqual(
    domain.subjects.map((item) => item.name),
    ["Matemáticas", "Ciencias"],
  );
  assert.deepEqual(
    domain.groups.map((item) => item.name),
    ["5A", "5B", "6A"],
  );
  app.destroy();
});

test("R6 no asocia la primera clase y permite generar fuera de fracciones", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  const subject = await view.getPorts().onCreateSubject({
    name: "Matemáticas",
    level: "primary",
  });
  const group = await view.getPorts().onCreateGroup({
    name: "4A",
    grade: 4,
    level: "primary",
  });
  await view.getPorts().onCreateClass({
    title: "Multiplicaciones",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
    level: "primary",
    durationMinutes: 30,
  });

  const prepared = await view.getPorts().onPrepareRequest({
    requestText: "Necesito problemas breves de multiplicaciones para cuarto grado.",
    topic: "Multiplicaciones",
    objective: "Resolver multiplicaciones de una cifra explicando el procedimiento.",
    durationMinutes: 25,
    resources: ["papel"],
    classId: null,
    subjectId: null,
    groupIds: [],
    level: "primary",
    grade: 4,
    includeActivity: true,
    workflow: "activity_generation",
    confirmed: true,
  });
  const state = view.getPorts().getState();
  const request = state.domain.requests.at(-1);

  assert.equal(prepared.ok, true);
  assert.equal(request.classId, null);
  assert.equal(request.explicitContext, false);
  assert.equal(request.reference, null);
  assert.equal(request.alignmentStatus, "unverified_requires_review");
  assert.equal(request.objective, "Resolver multiplicaciones de una cifra explicando el procedimiento.");
  assert.match(fake.offers.at(-1).text, /Multiplicaciones/);
  assert.match(fake.offers.at(-1).text, /Resolver multiplicaciones de una cifra/);
  assert.doesNotMatch(fake.offers.at(-1).text, /Puedes elegir componentType/);
  assert.doesNotMatch(fake.offers.at(-1).text, /fraction-lab/);
  const hostContext = await fake.call(
    "r6-context",
    "get_teacher_context",
    { requestId: request.requestId },
  );
  assert.equal(typeof hostContext.payload.level, "string");
  assert.equal(typeof hostContext.payload.subjectId, "string");
  assert.equal(typeof hostContext.payload.reference, "object");
  assert.equal(hostContext.payload.reference.id, "");
  assert.equal(
    hostContext.payload.alignmentStatus,
    "unverified_requires_review",
  );
  app.destroy();
});

test("R6 prepara una clase sin actividad sin pedir cuestionarios", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });

  const prepared = await view.getPorts().onPrepareRequest({
    requestText: "Prepara una clase expositiva sobre fracciones equivalentes.",
    topic: "Fracciones equivalentes",
    objective: "Comprender la equivalencia mediante representaciones.",
    durationMinutes: 30,
    includeActivity: false,
    level: "primary",
    grade: 5,
    workflow: "lesson_plan",
    confirmed: true,
  });
  const request = view.getPorts().getState().domain.requests.at(-1);

  assert.equal(prepared.ok, true);
  assert.equal(request.includeActivity, false);
  assert.equal(request.workflow, "lesson_activity");
  assert.match(fake.offers.at(-1).text, /NO incluye actividad/);
  assert.match(fake.offers.at(-1).text, /sin preguntas/);

  await fake.call("plan-submit", "submit_activity", {
    requestId: request.requestId,
    attemptId: "plan-attempt-1",
    baseRevision: "r0",
    kind: "lesson_activity",
    title: "Planeación de fracciones equivalentes",
    objective: request.objective,
    referenceId: request.reference?.id ?? null,
    alignmentStatus: request.alignmentStatus,
    includeActivity: false,
    segments: [{
      label: "Explicación y comprobación",
      minutes: 30,
      instruction: "Explicar la equivalencia y comprobar la comprensión del grupo.",
      resource: "pizarrón",
    }],
    questions: [],
  });
  assert.equal((await view.getPorts().onApprove()).ok, true);
  const savedPlan = await view.getPorts().onSavePlan();
  const exportedState = view.getPorts().getState();
  assert.equal(savedPlan.ok, true);
  assert.equal(exportedState.validation.state, "EXPORTED");
  assert.equal(exportedState.domain.activities.length, 0);
  assert.equal(fake.saves.at(-1).name.endsWith("-plan.html"), true);
  app.destroy();
});

test("R6 registra múltiples evidencias, devuelve resultado estructurado y elimina archivos", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const files = [
    new File([new Uint8Array([1, 2, 3])], "synthetic-1.png", {
      type: "image/png",
    }),
    new File([new Uint8Array([4, 5, 6])], "synthetic-2.png", {
      type: "image/png",
    }),
  ];
  const createdSubject = await view.getPorts().onCreateSubject({
    name: "Matemáticas",
    level: "primary",
  });
  const createdGroup = await view.getPorts().onCreateGroup({
    name: "5A",
    grade: 5,
    level: "primary",
    subjectIds: [createdSubject.entity.id],
  });

  const offered = await view.getPorts().onSubmitEvaluation({
    requestId: "evidence-request-1",
    title: "Revisión sintética de multiplicaciones",
    purpose: "assess_with_key",
    level: "primary",
    subjectId: createdSubject.entity.id,
    groupIds: [createdGroup.entity.id],
    criteria: "Comprueba el procedimiento y la respuesta.",
    criteriaConfirmed: true,
    consent: true,
    files,
    deliveries: [{
      id: "delivery-test-1",
      label: "Trabajo 01",
      fileIndexes: [0, 1],
    }],
  });
  const state = view.getPorts().getState();
  const request = state.domain.requests.find(
    (item) => item.requestId === "evidence-request-1",
  );

  assert.equal(offered.ok, true);
  assert.equal(fake.uploadedFiles.length, 2);
  assert.equal(state.domain.evaluations.length, 1);
  assert.equal(state.domain.attachments.length, 2);
  assert.equal(state.domain.evidence.length, 2);
  assert.equal(request.workflow, "photo_evaluation");
  assert.equal(request.evaluationId, state.domain.evaluations[0].id);
  assert.equal(fake.offers.at(-1).files.length, 2);

  const evidence = state.domain.evidence[0];
  const allEvidenceIds = state.domain.evidence.map((item) => item.id);
  const submitted = await fake.call("photo-result", "submit_activity", {
    requestId: request.requestId,
    attemptId: "photo-attempt-1",
    baseRevision: "r0",
    kind: "photo_evaluation",
    evaluationId: request.evaluationId,
    evidenceIds: allEvidenceIds,
    deliveryId: "delivery-test-1",
    transcribedText: "1) 3 x 4 = 12\n2) 3 x 5 = ?",
    items: [
      {
        id: "q1",
        prompt: "3 x 4",
        response: "12",
        kind: "objective",
        status: "correct",
        maxScore: 2,
        awardedScore: 2,
      },
      {
        id: "q2",
        prompt: "3 x 5",
        response: "?",
        kind: "objective",
        status: "illegible",
        maxScore: 2,
        awardedScore: null,
      },
    ],
    procedures: ["Multiplicación de una cifra."],
    ambiguousSegments: ["La segunda respuesta no es legible."],
    reviewState: "approved",
    isOfficialGrade: false,
    teacherCorrections: [
      { itemId: "q2", awardedScore: 2, feedback: "Intento no autorizado." },
    ],
  });
  assert.deepEqual(submitted.payload, { ok: true, revision: "r1" });

  const status = await fake.call("photo-status", "get_activity_status", {
    requestId: request.requestId,
    attemptId: "photo-attempt-1",
  });
  assert.equal(status.payload.evaluationId, request.evaluationId);
  assert.equal(status.payload.provisionalScore, 2);
  assert.equal(status.payload.resultState, "needs_review");
  assert.equal(status.payload.ambiguousSegments.length, 1);
  assert.equal(status.payload.isOfficialGrade, false);
  assert.deepEqual(
    view.getPorts().getState().domain.evaluationResults[0].teacherCorrections,
    [],
  );

  const resultId = status.payload.resultId;
  const reviewed = await view.getPorts().onReviewEvaluationResult(
    resultId,
    [{ itemId: "q2", awardedScore: 1, feedback: "Procedimiento parcial." }],
    "reviewed",
  );
  assert.equal(reviewed.ok, true);
  assert.equal(reviewed.result.reviewState, "reviewed");
  assert.equal(reviewed.result.provisionalScore, 3);

  const approvedResult = await view.getPorts().onReviewEvaluationResult(
    resultId,
    [],
    "approved",
  );
  assert.equal(approvedResult.ok, true);
  assert.equal(approvedResult.result.reviewState, "approved");
  assert.equal(approvedResult.result.teacherApproved, true);

  const exported = await view.getPorts().onExportEvaluationCsv(
    request.evaluationId,
  );
  assert.equal(exported.ok, true);
  assert.equal(fake.saves.at(-1).name.endsWith(".csv"), true);

  const originalRemove = fake.client.files.remove;
  fake.client.files.remove = async () => false;
  const failedRemoval = await view.getPorts().onRemoveEvidence(evidence.id, {
    scope: "stored",
    evidence,
  });
  const pendingState = view.getPorts().getState().domain;
  assert.equal(failedRemoval.ok, false);
  assert.equal(failedRemoval.code, "host_remove_not_confirmed");
  assert.deepEqual(
    pendingState.attachments.map((item) => ({
      status: item.status,
      removal: item.removal?.hostRemovalStatus,
    })),
    [
      { status: "error", removal: "pending" },
      { status: "stored", removal: undefined },
    ],
  );
  assert.notEqual(pendingState.evidence[0].status, "removed");
  fake.client.files.remove = originalRemove;

  const removed = await view.getPorts().onRemoveEvidence(evidence.id, {
    scope: "stored",
    evidence,
  });
  const afterRemoval = view.getPorts().getState().domain;
  assert.equal(removed.ok, true);
  assert.equal(fake.removedFiles.length, 1);
  assert.equal(afterRemoval.evidence[0].status, "removed");
  assert.deepEqual(
    afterRemoval.evaluations[0].evidenceIds,
    [allEvidenceIds[1]],
  );
  app.destroy();
});

test("R7 conserva criterios separados y varias entregas en una sola evaluación", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const subject = await view.getPorts().onCreateSubject({
    name: "Matemáticas",
    level: "primary",
  });
  const group = await view.getPorts().onCreateGroup({
    name: "5A",
    grade: 5,
    level: "primary",
    subjectIds: [subject.entity.id],
  });
  const setupDomain = view.getPorts().getState().domain;
  assert.equal(setupDomain.subjects.some((item) => item.id === subject.entity.id), true);
  assert.equal(setupDomain.groups.some((item) => item.id === group.entity.id), true);
  const files = [
    new File([new Uint8Array([1])], "trabajo-01-pagina-01.png", {
      type: "image/png",
    }),
    new File([new Uint8Array([2])], "trabajo-01-pagina-02.png", {
      type: "image/png",
    }),
    new File([new Uint8Array([3])], "trabajo-02-pagina-01.png", {
      type: "image/png",
    }),
  ];
  const criteriaFile = new File(
    [new TextEncoder().encode("Criterio: respuesta y procedimiento.")],
    "rubrica.txt",
    { type: "text/plain" },
  );

  const result = await view.getPorts().onSubmitEvaluation({
    requestId: "r7-multi-delivery",
    title: "Multiplicaciones por entrega",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
    level: "primary",
    criteria: "",
    criteriaConfirmed: true,
    criteriaFiles: [criteriaFile],
    consent: true,
    files,
    deliveries: [
      {
        id: "delivery-01",
        label: "Trabajo 01",
        fileIndexes: [0, 1],
      },
      {
        id: "delivery-02",
        label: "Trabajo 02",
        fileIndexes: [2],
      },
    ],
  });
  assert.equal(result.ok, true);
  const domain = view.getPorts().getState().domain;
  assert.equal(domain.evaluations.length, 1);
  assert.equal(domain.evidence.length, 3);
  assert.equal(domain.evaluations[0].deliveries.length, 2);
  assert.deepEqual(
    domain.evaluations[0].deliveries.map((delivery) => ({
      id: delivery.id,
      pages: delivery.pageEvidenceIds.length,
    })),
    [
      { id: "delivery-01", pages: 2 },
      { id: "delivery-02", pages: 1 },
    ],
  );
  assert.equal(
    domain.attachments.filter((item) => item.role === "criteria").length,
    1,
  );
  assert.equal(
    domain.attachments.filter((item) => item.role === "evidence").length,
    3,
  );

  const request = domain.requests.find(
    (item) => item.requestId === "r7-multi-delivery",
  );
  const context = await fake.call(
    "r7-context",
    "get_teacher_context",
    { requestId: request.requestId },
  );
  const manifest = await readJson("../../panel/panel.json");
  const contextSchema = manifest.agent.actions.find(
    (action) => action.name === "get_teacher_context",
  ).output.properties;
  assert.deepEqual(
    Object.keys(context.payload).filter(
      (key) => !Object.hasOwn(contextSchema, key),
    ),
    [],
  );
  assert.match(context.payload.criteriaText, /Criterio: respuesta y procedimiento/);
  assert.match(fake.offers.at(-1).text, /Criterio: respuesta y procedimiento/);
  assert.equal(context.payload.criteriaConfirmed, true);
  assert.equal(context.payload.criteriaAttachmentIds.length, 1);
  assert.equal(context.payload.deliveries.length, 2);
  assert.equal(
    context.payload.deliveries[0].pageEvidenceIdsText,
    domain.evaluations[0].deliveries[0].pageEvidenceIds.join(","),
  );

  const malformedWire = await fake.call("r8-bad-wire", "submit_activity", {
    requestId: request.requestId,
    attemptId: "r8-bad-wire-attempt",
    baseRevision: "r0",
    kind: "photo_evaluation",
    evaluationId: request.evaluationId,
    deliveryResults: [{
      deliveryId: "delivery-01",
      evidenceIdsText: domain.evaluations[0].deliveries[0].pageEvidenceIds.join(","),
      itemsJson: "{}",
    }],
  });
  assert.deepEqual(malformedWire.payload, { ok: false, error: "invalid" });

  const submitted = await fake.call("r7-results", "submit_activity", {
    requestId: request.requestId,
    attemptId: "r7-attempt",
    baseRevision: "r0",
    kind: "photo_evaluation",
    evaluationId: request.evaluationId,
    deliveryResults: domain.evaluations[0].deliveries.map((delivery) => ({
      deliveryId: delivery.id,
      evidenceIdsText: delivery.pageEvidenceIds.join(","),
      itemsJson: JSON.stringify([{
        id: `${delivery.id}-q1`,
        response: "8",
        kind: "objective",
        status: "correct",
        maxScore: 2,
        awardedScore: 2,
      }]),
      proceduresJson: "[]",
      ambiguousSegmentsJson: "[]",
      criteriaScoresJson: "[]",
      provisionalScore: 2,
      maxScore: 2,
      reviewState: "provisional",
      isOfficialGrade: false,
    })),
  });
  assert.deepEqual(submitted.payload, { ok: true, revision: "r1" });
  const status = await fake.call("r8-status", "get_activity_status", {
    requestId: request.requestId,
    attemptId: "r7-attempt",
  });
  const statusSchema = manifest.agent.actions.find(
    (action) => action.name === "get_activity_status",
  ).output.properties;
  assert.deepEqual(
    Object.keys(status.payload).filter(
      (key) => !Object.hasOwn(statusSchema, key),
    ),
    [],
  );
  assert.equal(view.getPorts().getState().domain.evaluationResults.length, 2);
  assert.deepEqual(
    view.getPorts().getState().domain.evaluationResults.map(
      (item) => item.deliveryId,
    ),
    ["delivery-01", "delivery-02"],
  );
  app.destroy();
});

test("R8 prepares one six-image offer at a time without replacing silently", async () => {
  const fake = createFakeDeska(seedSnapshot());
  const view = mountRecorder();
  const app = await createAulionApp(fake.client, view.root, { mount: view.mount });
  const subject = await view.getPorts().onCreateSubject({
    name: "Matemáticas",
    level: "primary",
  });
  const group = await view.getPorts().onCreateGroup({
    name: "5A",
    grade: 5,
    level: "primary",
    subjectIds: [subject.entity.id],
  });
  const files = Array.from({ length: 8 }, (_, index) => (
    new File([new Uint8Array([index + 1])], `pagina-${index + 1}.png`, {
      type: "image/png",
    })
  ));
  const submitted = await view.getPorts().onSubmitEvaluation({
    requestId: "r8-batch-request",
    title: "Lotes visuales",
    purpose: "assess_with_key",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
    level: "primary",
    criteria: "Respuesta correcta.",
    criteriaConfirmed: true,
    consent: true,
    files,
    deliveries: [
      { id: "delivery-r8-a", label: "Trabajo 01", fileIndexes: [0,1,2,3,4,5] },
      { id: "delivery-r8-b", label: "Trabajo 02", fileIndexes: [6,7] },
    ],
  });

  assert.equal(submitted.ok, true);
  assert.equal(submitted.batchTotal, 2);
  assert.equal(submitted.nextBatchAvailable, true);
  assert.equal(fake.offers.length, 1);
  assert.equal(fake.offers[0].files.length, 6);

  const retry = await view.getPorts().onPrepareNextEvaluationBatch(submitted.evaluationId);
  assert.equal(retry.ok, true);
  assert.equal(retry.batchCursor, 0);
  assert.deepEqual(fake.offers[1].files, fake.offers[0].files);
  const context = (await fake.call("first-context", "get_teacher_context", {requestId:submitted.requestId})).payload;
  assert.equal(context.evidenceIds.length, 6);
  const write = await fake.call("first-result", "submit_activity", {
    requestId:submitted.requestId, attemptId:"r9-batch-a", baseRevision:context.revision, kind:"photo_evaluation", evaluationId:submitted.evaluationId,
    deliveryResults:context.deliveries.map(d=>({deliveryId:d.id,evidenceIdsText:d.pageEvidenceIdsText,itemsJson:"[]",reviewState:"needs_review"})),
  });
  assert.deepEqual(write.payload,{ok:true,revision:"r1"});
  assert.equal(view.getPorts().getState().domain.evaluations[0].batchCursor,1);
  const next = await view.getPorts().onPrepareNextEvaluationBatch(submitted.evaluationId);
  assert.equal(next.ok, true);
  assert.equal(next.batchCursor, 1);
  assert.equal(next.batchTotal, 2);
  assert.equal(next.nextBatchAvailable, false);
  assert.equal(fake.offers.length, 3);
  assert.equal(fake.offers[2].files.length, 2);
  app.destroy();
});
