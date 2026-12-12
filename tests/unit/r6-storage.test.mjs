import assert from "node:assert/strict";
import test from "node:test";

import {
  RECOVERY_KEY,
  SNAPSHOT_SCHEMA_VERSION,
  STORAGE_KEY,
  createStorageApi,
  validateSnapshot,
} from "../../panel/js/storage.js";
import {
  createAttachment,
  createClass,
  createEmptyWorkspace,
  createEvaluation,
  createEvaluationResult,
  createEvidence,
  createGroup,
  createRequest,
  createSubject,
  reviewEvaluationResult,
  transitionAttachmentStatus,
  updateTeacherProfile,
  validateWorkspace,
} from "../../panel/js/domain.js";

function clone(value) {
  return structuredClone(value);
}

function createClient(initial = {}) {
  const values = new Map(
    Object.entries(initial).map(([key, value]) => [key, clone(value)]),
  );
  const calls = [];

  return {
    calls,
    storage: {
      async get(key) {
        calls.push({ operation: "get", key });
        return values.has(key) ? clone(values.get(key)) : null;
      },
      async set(key, value) {
        calls.push({ operation: "set", key, value: clone(value) });
        values.set(key, clone(value));
      },
    },
    value(key) {
      return values.has(key) ? clone(values.get(key)) : null;
    },
  };
}

function makeV2Snapshot() {
  const createdAt = "2026-12-11T12:00:00.000Z";
  return {
    schemaVersion: 2,
    profile: {
      id: "profile-v2",
      grade: 5,
      phase: 5,
      field: "Saberes y Pensamiento Cientifico",
      defaultMinutes: 30,
      resources: ["papel"],
      preferences: ["ficha"],
      origin: "explicit",
      confirmed: true,
    },
    subjects: [{
      id: "subject-1",
      name: "Matematicas",
      field: "Saberes",
      color: "wine",
      createdAt,
    }],
    groups: [{
      id: "group-1",
      name: "5A",
      grade: 5,
      createdAt,
    }],
    units: [{
      id: "unit-1",
      subjectId: "subject-1",
      title: "Fracciones",
      referenceIds: ["reference-1"],
    }],
    classes: [{
      id: "class-1",
      title: "Fracciones",
      subjectId: "subject-1",
      groupIds: ["group-1"],
      unitId: "unit-1",
      durationMinutes: 30,
      resources: ["papel"],
      requestIds: ["request-v2"],
      activityIds: ["activity-1"],
      state: "draft",
    }],
    activities: [{
      id: "activity-1",
      title: "Comparar fracciones",
      objective: "Comparar fracciones equivalentes.",
      subjectId: "subject-1",
      referenceId: "reference-1",
      componentType: "fraction-lab",
      parameters: { denominatorMax: 12 },
      revisionIds: ["revision-1"],
    }],
    materials: [{
      id: "material-1",
      activityId: "activity-1",
      requestId: "request-v2",
      revision: "r1",
      kind: "worksheet",
      state: "saved",
      createdAt,
    }],
    revisions: [{
      id: "revision-1",
      activityId: "activity-1",
      requestId: "request-v2",
      attemptId: "attempt-1",
      parentRevisionId: null,
      state: "VALIDATED",
      proposal: { title: "Comparar fracciones" },
      changes: {},
      createdAt,
    }],
    requests: [{
      requestId: "request-v2",
      contextId: "context-v2",
      workflow: "lesson_activity",
      topic: "Fracciones equivalentes",
      phase: 5,
      grade: 5,
      field: "Saberes",
      durationMinutes: 30,
      resources: ["papel"],
      preferences: ["ficha"],
      reference: {
        id: "reference-1",
        pdaText: "Comparar fracciones.",
        locator: "p. 49",
        sha256: "abc",
      },
      revision: "r1",
      parentRequestId: null,
      classId: "class-1",
      activityId: "activity-1",
      requestText: "Preparar una clase de fracciones.",
      confirmed: true,
      createdAt,
      errors: [],
      warnings: [],
      attempts: [{
        attemptId: "attempt-1",
        revision: "r1",
        state: "VALIDATED",
        errors: [],
        warnings: [],
      }],
    }],
    activeRequestId: "request-v2",
    exportRecords: [],
  };
}

function ids() {
  let sequence = 0;
  return (prefix) => `${prefix}-${++sequence}`;
}

function createStoredAttachment(domain, id) {
  let result = createAttachment(domain, {
    id,
    fileName: `${id}.png`,
    mimeType: "image/png",
    sizeBytes: 2048,
  });
  assert.equal(result.ok, true);
  for (const status of ["validated", "consented"]) {
    result = transitionAttachmentStatus(result.domain, id, status);
    assert.equal(result.ok, true);
  }
  result = transitionAttachmentStatus(result.domain, id, "stored", {
    hostFileId: `host-${id}`,
  });
  assert.equal(result.ok, true);
  return result.domain;
}

test("R7 migra snapshot v2 a v4 sin perdida y de forma idempotente", async () => {
  const legacy = makeV2Snapshot();
  const client = createClient({ [STORAGE_KEY]: legacy });
  const storage = createStorageApi(client, {
    legacyCompatibility: false,
    now: () => "2026-12-11T16:00:00.000Z",
  });

  const migrated = await storage.loadState();

  assert.equal(migrated.schemaVersion, SNAPSHOT_SCHEMA_VERSION);
  assert.equal(migrated.schemaVersion, 4);
  assert.deepEqual(migrated.profile.levels, ["primary"]);
  assert.equal(migrated.profile.organizationMode, "groups_first");
  assert.equal(migrated.profile.editable, true);
  assert.equal(migrated.profile.confirmed, true);
  assert.deepEqual(migrated.profile.academicStructure, [{
    level: "primary",
    stages: ["Grado 5"],
  }]);
  assert.deepEqual(migrated.subjects, legacy.subjects);
  assert.deepEqual(migrated.groups, legacy.groups);
  assert.deepEqual(migrated.classes, legacy.classes);
  assert.deepEqual(migrated.activities, legacy.activities);
  assert.deepEqual(migrated.revisions, legacy.revisions);
  assert.equal(migrated.requests[0].objective, legacy.requests[0].requestText);
  assert.equal(migrated.requests[0].includeActivity, true);
  assert.equal(migrated.requests[0].level, "primary");
  assert.equal(migrated.requests[0].subjectId, "subject-1");
  assert.deepEqual(migrated.requests[0].groupIds, ["group-1"]);
  assert.equal(migrated.requests[0].explicitContext, true);
  assert.deepEqual(migrated.evaluations, []);
  assert.deepEqual(migrated.evidence, []);
  assert.deepEqual(migrated.evaluationResults, []);
  assert.deepEqual(
    migrated.academicLinks.map((link) => ({
      subjectId: link.subjectId,
      groupId: link.groupId,
      state: link.state,
    })),
    [{
      subjectId: "subject-1",
      groupId: "group-1",
      state: "active",
    }],
  );
  assert.equal(validateSnapshot(migrated).ok, true);
  assert.deepEqual(client.value(STORAGE_KEY), migrated);
  assert.equal(client.value(RECOVERY_KEY).reason, "v2_migration");

  const writesBeforeReload = client.calls.filter(
    (call) => call.operation === "set",
  ).length;
  const reloaded = await storage.loadState();
  const writesAfterReload = client.calls.filter(
    (call) => call.operation === "set",
  ).length;

  assert.deepEqual(reloaded, migrated);
  assert.equal(writesAfterReload, writesBeforeReload);
});

test("R6 no convierte un grado v2 no confirmado en contexto docente", async () => {
  const legacy = makeV2Snapshot();
  legacy.profile = {
    ...legacy.profile,
    levels: undefined,
    academicStructure: undefined,
    confirmed: false,
  };
  delete legacy.profile.levels;
  delete legacy.profile.academicStructure;
  const client = createClient({ [STORAGE_KEY]: legacy });
  const storage = createStorageApi(client, {
    legacyCompatibility: false,
    now: () => "2026-12-11T16:00:00.000Z",
  });

  const migrated = await storage.loadState();

  assert.equal(migrated.profile.confirmed, false);
  assert.deepEqual(migrated.profile.levels, []);
  assert.deepEqual(migrated.profile.academicStructure, []);
  assert.equal(migrated.profile.organizationMode, "balanced");
  assert.equal(migrated.profile.grade, null);
  assert.equal(migrated.profile.legacyGrade, 5);
});

test("R6 no asocia contextos implicitos y conserva ids explicitos", () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["primary"],
      organizationMode: "groups_first",
      grade: 5,
      confirmed: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, {
    name: "Matematicas",
    level: "primary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "5A",
    grade: 5,
    level: "primary",
  });
  workspace = group.domain;
  const classResult = createClass(workspace, {
    title: "Multiplicaciones",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
    durationMinutes: 25,
  });
  workspace = classResult.domain;

  const standalone = createRequest(workspace, {
    requestId: "request-standalone",
    objective: "Resolver multiplicaciones",
    topic: "Multiplicaciones",
    requestText: "Prepara ejercicios de multiplicaciones.",
    includeActivity: false,
  });
  assert.equal(standalone.ok, true);
  assert.equal(standalone.request.classId, null);
  assert.equal(standalone.request.subjectId, null);
  assert.deepEqual(standalone.request.groupIds, []);
  assert.equal(standalone.request.explicitContext, false);
  assert.equal(standalone.request.includeActivity, false);
  workspace = standalone.domain;

  const missing = createRequest(workspace, {
    classId: "class-missing",
    topic: "Fracciones",
    requestText: "Prepara una clase.",
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "not_found");

  const explicit = createRequest(workspace, {
    requestId: "request-explicit",
    classId: classResult.entity.id,
    objective: "Comprender la multiplicacion",
    topic: "Multiplicaciones",
    requestText: "Prepara una actividad sobre multiplicaciones.",
    includeActivity: true,
    contextConfirmed: true,
    level: "primary",
  });
  assert.equal(explicit.ok, true);
  assert.equal(explicit.request.classId, classResult.entity.id);
  assert.equal(explicit.request.subjectId, subject.entity.id);
  assert.deepEqual(explicit.request.groupIds, [group.entity.id]);
  assert.equal(explicit.request.explicitContext, true);
  assert.equal(explicit.request.contextConfirmed, true);
  assert.equal(explicit.request.objective, "Comprender la multiplicacion");

  const idempotent = createRequest(explicit.domain, {
    requestId: "request-explicit",
    classId: classResult.entity.id,
    objective: "Comprender la multiplicacion",
    topic: "Multiplicaciones",
    requestText: "Prepara una actividad sobre multiplicaciones.",
    includeActivity: true,
    contextConfirmed: true,
    level: "primary",
  });
  assert.equal(idempotent.ok, true);
  assert.equal(idempotent.idempotent, true);
  assert.equal(idempotent.domain.requests.length, 2);
});

test("R6 configura y edita un perfil multinivel sin heredar quinto grado", () => {
  const empty = createEmptyWorkspace();
  assert.deepEqual(empty.profile.levels, []);
  assert.equal(empty.profile.grade, null);
  assert.equal(empty.profile.confirmed, false);
  assert.equal(empty.profile.editable, true);

  const configured = updateTeacherProfile(empty, {
    levels: ["preschool", "primary", "secondary", "high_school"],
    organizationMode: "balanced",
    academicStructure: [
      { level: "preschool", stages: ["3.er grado"] },
      { level: "primary", stages: ["5.o grado"] },
      { level: "secondary", stages: ["1.er grado"] },
      { level: "high_school", stages: ["3.er semestre"] },
    ],
    confirmed: true,
    defaultMinutes: 40,
    pedagogicalPreferences: ["trabajo colaborativo"],
    outputPreferences: ["ficha imprimible"],
  });

  assert.equal(configured.ok, true);
  assert.deepEqual(
    configured.profile.levels,
    ["preschool", "primary", "secondary", "high_school"],
  );
  assert.equal(configured.profile.organizationMode, "balanced");
  assert.equal(configured.profile.confirmed, true);
  assert.equal(configured.profile.editable, true);
  assert.equal(configured.profile.defaultMinutes, 40);

  const rejected = updateTeacherProfile(configured.domain, {
    levels: ["university"],
    confirmed: true,
  });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "unsupported_level");
});

test("R6 persiste evaluaciones, archivos y resultados sin mezclar evidencias", async () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["secondary"],
      organizationMode: "balanced",
      confirmed: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, {
    name: "Matematicas",
    level: "secondary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "2A",
    grade: 2,
    level: "secondary",
  });
  workspace = group.domain;
  workspace = createStoredAttachment(workspace, "attachment-a");
  workspace = createStoredAttachment(workspace, "attachment-b");

  const evaluationA = createEvaluation(workspace, {
    id: "evaluation-a",
    title: "Practica A",
    purpose: "evaluate_with_key",
    context: {
      subjectId: subject.entity.id,
      groupIds: [group.entity.id],
      level: "secondary",
      contextConfirmed: true,
    },
    criteria: [{
      id: "criterion-a",
      description: "Procedimiento correcto",
      maxScore: 10,
    }],
    answerKey: { items: [{ id: "item-a", answer: "8" }] },
  });
  assert.equal(evaluationA.ok, true);
  workspace = evaluationA.domain;

  const evaluationB = createEvaluation(workspace, {
    id: "evaluation-b",
    title: "Practica B",
    purpose: "review_procedure",
    context: {
      subjectId: subject.entity.id,
      groupIds: [group.entity.id],
      level: "secondary",
      contextConfirmed: true,
    },
  });
  assert.equal(evaluationB.ok, true);
  workspace = evaluationB.domain;

  const evidenceA = createEvidence(workspace, {
    id: "evidence-a",
    evaluationId: "evaluation-a",
    attachmentIds: ["attachment-a"],
    consent: { granted: true, version: "test-consent" },
  });
  assert.equal(evidenceA.ok, true);
  workspace = evidenceA.domain;
  const evidenceB = createEvidence(workspace, {
    id: "evidence-b",
    evaluationId: "evaluation-b",
    attachmentIds: ["attachment-b"],
    consent: { granted: true, version: "test-consent" },
  });
  assert.equal(evidenceB.ok, true);
  workspace = evidenceB.domain;

  const resultA = createEvaluationResult(workspace, {
    id: "result-a",
    evaluationId: "evaluation-a",
    evidenceIds: ["evidence-a"],
    transcribedText: "4 x 2 = 8",
    items: [{ id: "item-a", response: "8", readable: true }],
    procedures: [{ expression: "4 x 2", result: 8 }],
    ambiguousSegments: [],
    criteriaScores: [{ criterionId: "criterion-a", score: 10 }],
    provisionalScore: 10,
    maxScore: 10,
    errors: [],
    feedback: "Procedimiento correcto.",
  });
  assert.equal(resultA.ok, true);
  workspace = reviewEvaluationResult(
    resultA.domain,
    "result-a",
    {
      reviewState: "reviewed",
      teacherCorrections: [{ field: "feedback", note: "Revisado por docente" }],
    },
  ).domain;

  const mixed = createEvaluationResult(workspace, {
    id: "result-mixed",
    evaluationId: "evaluation-a",
    evidenceIds: ["evidence-b"],
    maxScore: 10,
  });
  assert.equal(mixed.ok, false);
  assert.equal(mixed.code, "evaluation_mismatch");
  assert.equal(validateWorkspace(workspace).valid, true);

  const client = createClient();
  const storage = createStorageApi(client, { legacyCompatibility: false });
  await storage.saveState(workspace);
  const recovered = await storage.loadState();
  assert.deepEqual(recovered, workspace);
  assert.equal(recovered.evaluationResults[0].reviewState, "reviewed");
  assert.equal(recovered.evaluationResults[0].isOfficialGrade, false);
});

test("R6 modela retiro sin afirmar borrado fisico y rechaza blobs", () => {
  let workspace = createEmptyWorkspace({ idFactory: ids() });
  workspace = createStoredAttachment(workspace, "attachment-remove");
  let transition = transitionAttachmentStatus(
    workspace,
    "attachment-remove",
    "offered",
  );
  assert.equal(transition.ok, true);
  transition = transitionAttachmentStatus(
    transition.domain,
    "attachment-remove",
    "removed",
    {
      hostRemovalStatus: "blocked",
      referenceDeleted: true,
      taskCopiesMayRemain: true,
    },
  );

  assert.equal(transition.ok, true);
  assert.equal(transition.attachment.status, "removed");
  assert.equal(
    transition.attachment.removal.hostRemovalStatus,
    "blocked",
  );
  assert.equal(
    transition.attachment.removal.taskCopiesMayRemain,
    true,
  );

  const invalidAttachment = createAttachment(transition.domain, {
    fileName: "foto.png",
    mimeType: "image/png",
    sizeBytes: 100,
    data: new Blob(["x"], { type: "image/png" }),
  });
  assert.equal(invalidAttachment.ok, false);

  const tampered = clone(transition.domain);
  tampered.attachments.push({
    ...tampered.attachments[0],
    id: "attachment-blob",
    data: new Blob(["x"], { type: "image/png" }),
  });
  const validation = validateSnapshot(tampered);
  assert.equal(validation.ok, false);
  assert.equal(
    validation.errors.some((error) => error.code === "blob_not_allowed"),
    true,
  );
});
