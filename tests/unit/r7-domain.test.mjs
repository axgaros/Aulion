import assert from "node:assert/strict";
import test from "node:test";

import {
  R7_SCHEMA_VERSION,
  activeAcademicLinks,
  createAttachment,
  createClass,
  createEmptyWorkspace,
  createEvaluation,
  createEvaluationResult,
  createEvidence,
  createGroup,
  createRequest,
  createSubject,
  linkSubjectGroup,
  transitionAttachmentStatus,
  unlinkSubjectGroup,
  validateWorkspace,
} from "../../panel/js/domain.js";
import {
  createStorageApi,
  migrateV3Snapshot,
  validateSnapshot,
} from "../../panel/js/storage.js";

function ids() {
  let sequence = 0;
  return (prefix) => `${prefix}-${++sequence}`;
}

function addStoredAttachment(workspace, id) {
  let result = createAttachment(workspace, {
    id,
    fileName: `${id}.png`,
    mimeType: "image/png",
    sizeBytes: 256,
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

function createClient(initial = null) {
  const values = new Map();
  if (initial !== null) values.set("aulion.p0", structuredClone(initial));
  return {
    storage: {
      async get(key) {
        return values.has(key) ? structuredClone(values.get(key)) : null;
      },
      async set(key, value) {
        values.set(key, structuredClone(value));
      },
    },
    value(key) {
      return values.has(key) ? structuredClone(values.get(key)) : null;
    },
  };
}

test("R7 una sola relación activa materia-grupo se consulta desde ambas caras", () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["primary"],
      organizationMode: "groups_first",
      confirmed: true,
      onboardingCompleted: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, {
    name: "Matemáticas",
    level: "primary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "5A",
    grade: 5,
    level: "primary",
  });
  workspace = group.domain;
  const first = linkSubjectGroup(workspace, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  });
  const duplicate = linkSubjectGroup(first.domain, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  });

  assert.equal(first.ok, true);
  assert.equal(duplicate.ok, true);
  assert.equal(duplicate.idempotent, true);
  assert.equal(duplicate.domain.academicLinks.length, 1);
  assert.deepEqual(
    activeAcademicLinks(duplicate.domain).map((link) => ({
      id: link.id,
      subjectId: link.subjectId,
      groupId: link.groupId,
    })),
    [{
      id: first.link.id,
      subjectId: subject.entity.id,
      groupId: group.entity.id,
    }],
  );

  const classResult = createClass(duplicate.domain, {
    title: "Fracciones",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
  });
  assert.equal(classResult.ok, true);
  const archived = unlinkSubjectGroup(
    classResult.domain,
    first.link.id,
    { reason: "test" },
  );
  assert.equal(archived.ok, true);
  assert.equal(archived.domain.academicLinks[0].state, "archived");
  assert.equal(archived.domain.classes.length, 1);
  assert.equal(
    archived.domain.classes[0].subjectId,
    subject.entity.id,
  );
  const reactivated = linkSubjectGroup(archived.domain, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  });
  assert.equal(reactivated.ok, true);
  assert.equal(reactivated.reactivated, true);
  assert.equal(reactivated.domain.academicLinks.length, 1);
  assert.equal(reactivated.domain.academicLinks[0].id, first.link.id);
  assert.equal(reactivated.domain.academicLinks[0].state, "active");
  assert.equal(validateWorkspace(archived.domain).valid, true);
});

test("R7 rechaza relaciones entre niveles incompatibles", () => {
  let workspace = createEmptyWorkspace({ idFactory: ids() });
  const subject = createSubject(workspace, {
    name: "Matemáticas",
    level: "primary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "3A",
    grade: 3,
    level: "secondary",
  });
  workspace = group.domain;
  const linked = linkSubjectGroup(workspace, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  });
  assert.equal(linked.ok, false);
  assert.equal(linked.code, "incompatible_context");
});

test("R7 acumula páginas en una entrega y aísla resultados por entrega", () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["primary"],
      organizationMode: "groups_first",
      confirmed: true,
      onboardingCompleted: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, {
    name: "Matemáticas",
    level: "primary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "5A",
    grade: 5,
    level: "primary",
  });
  workspace = group.domain;
  const link = linkSubjectGroup(workspace, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  });
  workspace = link.domain;
  const evaluation = createEvaluation(workspace, {
    id: "evaluation-r7",
    title: "Multiplicaciones",
    purpose: "evaluate_with_key",
    context: {
      subjectId: subject.entity.id,
      groupIds: [group.entity.id],
      level: "primary",
      contextConfirmed: true,
    },
    criteriaText: "Respuesta y procedimiento.",
  });
  assert.equal(evaluation.ok, true);
  workspace = evaluation.domain;
  workspace = addStoredAttachment(workspace, "page-1");
  workspace = addStoredAttachment(workspace, "page-2");

  const pageOne = createEvidence(workspace, {
    id: "evidence-page-1",
    evaluationId: "evaluation-r7",
    deliveryId: "delivery-01",
    deliveryLabel: "Trabajo 01",
    attachmentIds: ["page-1"],
    consent: { granted: true, version: "r7-test" },
  });
  assert.equal(pageOne.ok, true);
  workspace = pageOne.domain;
  const pageTwo = createEvidence(workspace, {
    id: "evidence-page-2",
    evaluationId: "evaluation-r7",
    deliveryId: "delivery-01",
    deliveryLabel: "Trabajo 01",
    attachmentIds: ["page-2"],
    consent: { granted: true, version: "r7-test" },
  });
  assert.equal(pageTwo.ok, true);
  workspace = pageTwo.domain;

  const storedEvaluation = workspace.evaluations[0];
  assert.equal(storedEvaluation.deliveries.length, 1);
  assert.deepEqual(
    storedEvaluation.deliveries[0].pageEvidenceIds,
    ["evidence-page-1", "evidence-page-2"],
  );

  const result = createEvaluationResult(workspace, {
    id: "result-r7",
    evaluationId: "evaluation-r7",
    deliveryId: "delivery-01",
    evidenceIds: ["evidence-page-1", "evidence-page-2"],
    items: [{
      id: "q1",
      response: "8",
      status: "correct",
      maxScore: 2,
      awardedScore: 2,
    }],
    maxScore: 2,
  });
  assert.equal(result.ok, true);
  assert.equal(result.result.deliveryId, "delivery-01");
  assert.equal(result.result.isOfficialGrade, false);
  assert.equal(validateWorkspace(result.domain).valid, true);
});

test("R7 migra un snapshot v3 incompleto sin vaciar solicitudes ni clases", () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["primary"],
      organizationMode: "groups_first",
      confirmed: true,
      onboardingCompleted: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, {
    name: "Ciencias",
    level: "primary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "4A",
    grade: 4,
    level: "primary",
  });
  workspace = group.domain;
  const createdClass = createClass(workspace, {
    title: "Cuerpo humano",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
  });
  workspace = createdClass.domain;
  const request = createRequest(workspace, {
    requestId: "request-v3",
    topic: "Cuerpo humano",
    requestText: "Preparar una clase.",
    confirmed: true,
    classId: createdClass.entity.id,
  });
  assert.equal(request.ok, true);
  workspace = request.domain;

  const v3 = structuredClone(workspace);
  v3.schemaVersion = 3;
  v3.profile.version = 3;
  v3.requests = v3.requests.map((item) => {
    const next = { ...item, recordVersion: 3 };
    for (const key of [
      "objective",
      "includeActivity",
      "level",
      "subjectId",
      "groupIds",
      "unitId",
      "explicitContext",
      "contextConfirmed",
      "alignmentStatus",
    ]) {
      delete next[key];
    }
    return next;
  });
  delete v3.academicLinks;
  v3.evaluations = v3.evaluations.map((item) => {
    const next = { ...item };
    delete next.criteriaText;
    delete next.criteriaAttachments;
    delete next.deliveries;
    return next;
  });
  v3.attachments = v3.attachments.map((item) => {
    const next = { ...item };
    delete next.role;
    return next;
  });
  v3.evidence = v3.evidence.map((item) => {
    const next = { ...item };
    delete next.deliveryId;
    return next;
  });
  v3.evaluationResults = v3.evaluationResults.map((item) => {
    const next = { ...item };
    delete next.deliveryId;
    return next;
  });

  const migrated = migrateV3Snapshot(v3, {
    now: "2026-12-11T20:00:00.000Z",
  });
  assert.equal(migrated.schemaVersion, R7_SCHEMA_VERSION);
  assert.equal(migrated.requests.length, 1);
  assert.equal(migrated.classes.length, 1);
  assert.equal(migrated.requests[0].recordVersion, 4);
  assert.equal(migrated.requests[0].subjectId, subject.entity.id);
  assert.deepEqual(migrated.requests[0].groupIds, [group.entity.id]);
  assert.equal(migrated.academicLinks.length, 1);
  assert.equal(validateSnapshot(migrated).ok, true);
});

test("R7 persiste relaciones y entregas en snapshot v4", async () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["primary"],
      organizationMode: "groups_first",
      confirmed: true,
      onboardingCompleted: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, { name: "Lenguajes", level: "primary" });
  workspace = subject.domain;
  const group = createGroup(workspace, { name: "2A", grade: 2, level: "primary" });
  workspace = group.domain;
  workspace = linkSubjectGroup(workspace, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  }).domain;
  const client = createClient();
  const storage = createStorageApi(client, { legacyCompatibility: false });
  await storage.saveState(workspace);
  const recovered = await storage.loadState();
  assert.deepEqual(recovered, workspace);
  assert.equal(recovered.schemaVersion, R7_SCHEMA_VERSION);
  assert.equal(recovered.academicLinks[0].state, "active");
});

test("R7 conserva 35 entregas y 70 páginas dentro de una sola evaluación", () => {
  let workspace = createEmptyWorkspace({
    profile: {
      levels: ["primary"],
      organizationMode: "groups_first",
      confirmed: true,
      onboardingCompleted: true,
    },
    idFactory: ids(),
  });
  const subject = createSubject(workspace, {
    name: "Matemáticas",
    level: "primary",
  });
  workspace = subject.domain;
  const group = createGroup(workspace, {
    name: "6A",
    grade: 6,
    level: "primary",
  });
  workspace = group.domain;
  workspace = linkSubjectGroup(workspace, {
    subjectId: subject.entity.id,
    groupId: group.entity.id,
  }).domain;
  const evaluation = createEvaluation(workspace, {
    id: "evaluation-bulk",
    title: "Grupo numeroso",
    purpose: "evaluate_with_key",
    context: {
      subjectId: subject.entity.id,
      groupIds: [group.entity.id],
      level: "primary",
      contextConfirmed: true,
    },
    criteriaText: "Respuesta y procedimiento.",
  });
  workspace = evaluation.domain;

  for (let deliveryIndex = 1; deliveryIndex <= 35; deliveryIndex += 1) {
    const deliveryId = `delivery-${String(deliveryIndex).padStart(2, "0")}`;
    for (let page = 1; page <= 2; page += 1) {
      const attachmentId = `bulk-attachment-${deliveryIndex}-${page}`;
      workspace = addStoredAttachment(workspace, attachmentId);
      const evidence = createEvidence(workspace, {
        id: `bulk-evidence-${deliveryIndex}-${page}`,
        evaluationId: "evaluation-bulk",
        deliveryId,
        deliveryLabel: `Trabajo ${String(deliveryIndex).padStart(2, "0")}`,
        attachmentIds: [attachmentId],
        consent: { granted: true, version: "r7-bulk" },
      });
      assert.equal(evidence.ok, true);
      workspace = evidence.domain;
    }
  }

  assert.equal(workspace.evidence.length, 70);
  assert.equal(workspace.evaluations[0].deliveries.length, 35);
  assert.equal(
    workspace.evaluations[0].deliveries.every(
      (delivery) => delivery.pageEvidenceIds.length === 2,
    ),
    true,
  );
  assert.equal(validateWorkspace(workspace).valid, true);
});
