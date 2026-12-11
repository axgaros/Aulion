import assert from "node:assert/strict";
import test from "node:test";

import {
  createActivity,
  createChildRequest,
  createClass,
  createEmptyWorkspace,
  createGroup,
  createRequest,
  createSubject,
  linkActivityToClass,
  markMaterial,
  parseLabeledBrief,
  recordRevision,
  validateWorkspace,
} from "../../panel/js/domain.js";

function ids() {
  let sequence = 0;
  return (prefix) => `${prefix}-${++sequence}`;
}

test("labeled brief extracts only explicit fields", () => {
  const parsed = parseLabeledBrief(`Grado: 5
Duracion: 35 min
Recursos: papel, lapiz
Tema: decimales
Campo formativo: Saberes y Pensamiento Cientifico
Fecha: 2026-12-11`);

  assert.equal(parsed.grade, 5);
  assert.equal(parsed.phase, 5);
  assert.equal(parsed.durationMinutes, 35);
  assert.deepEqual(parsed.resources, ["papel", "lapiz"]);
  assert.equal(parsed.topic, "decimales");
  assert.equal(parsed.field, "Saberes y Pensamiento Cientifico");
  assert.equal(parsed.requiresConfirmation, true);
});

test("domain entities preserve activity reuse across classes", () => {
  let workspace = createEmptyWorkspace({ idFactory: ids() });
  const subject = createSubject(workspace, { name: "Matemáticas", field: "Saberes" });
  workspace = subject.domain;
  const group = createGroup(workspace, { name: "5A", grade: 5 });
  workspace = group.domain;
  const first = createClass(workspace, {
    title: "Fracciones",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
    durationMinutes: 30,
  });
  workspace = first.domain;
  const second = createClass(workspace, {
    title: "Refuerzo",
    subjectId: subject.entity.id,
    groupIds: [group.entity.id],
    durationMinutes: 20,
  });
  workspace = second.domain;
  const activity = createActivity(workspace, {
    title: "Comparar fracciones",
    objective: "Comparar con equivalencias",
    componentType: "fraction-lab",
  });
  workspace = activity.domain;

  workspace = linkActivityToClass(workspace, first.entity.id, activity.entity.id).domain;
  workspace = linkActivityToClass(workspace, second.entity.id, activity.entity.id).domain;

  assert.equal(workspace.activities.length, 1);
  assert.deepEqual(workspace.classes[0].activityIds, [activity.entity.id]);
  assert.deepEqual(workspace.classes[1].activityIds, [activity.entity.id]);
  assert.equal(validateWorkspace(workspace).valid, true);
});

test("request child keeps parent, exact duration and original", () => {
  let workspace = createEmptyWorkspace({ idFactory: ids() });
  const parent = createRequest(workspace, {
    topic: "Fracciones",
    requestText: "Preparar clase",
    durationMinutes: 30,
    confirmed: true,
  });
  workspace = parent.domain;
  const child = createChildRequest(workspace, parent.request.requestId, {
    topic: "Fracciones de 20 min",
    requestText: "Acortar la clase",
    durationMinutes: 20,
  });

  assert.equal(child.ok, true);
  assert.equal(child.request.durationMinutes, 20);
  assert.equal(child.request.parentRequestId, parent.request.requestId);
  assert.notEqual(child.request.contextId, parent.request.contextId);
  assert.equal(child.domain.requests[0].durationMinutes, 30);
});

test("revision creates activity and material export record", () => {
  let workspace = createEmptyWorkspace({ idFactory: ids() });
  const request = createRequest(workspace, {
    topic: "Fracciones",
    requestText: "Preparar clase",
    durationMinutes: 20,
    confirmed: true,
  });
  workspace = request.domain;
  const revision = recordRevision(workspace, request.request.requestId, {
    attemptId: "attempt-1",
    title: "Fracciones",
    objective: "Comparar fracciones",
    referenceId: "ref-1",
  });
  workspace = revision.domain;
  const material = markMaterial(workspace, {
    activityId: revision.revision.activityId,
    requestId: request.request.requestId,
    revision: "r1",
    kind: "worksheet",
  });

  assert.equal(revision.ok, true);
  assert.equal(workspace.activities.length, 1);
  assert.equal(workspace.revisions.length, 1);
  assert.equal(workspace.requests[0].revision, "r1");
  assert.equal(material.ok, true);
  assert.equal(material.domain.materials[0].kind, "worksheet");
});

test("invalid records and limits are rejected without mutation", () => {
  const workspace = createEmptyWorkspace({ idFactory: ids() });
  assert.equal(createSubject(workspace, { name: "" }).ok, false);
  assert.equal(createGroup(workspace, { name: "5A", grade: 9 }).ok, false);
  assert.equal(createClass(workspace, { title: "X", subjectId: "missing", groupIds: [] }).ok, false);
  assert.equal(createRequest(workspace, { topic: "", requestText: "" }).ok, false);
  assert.equal(workspace.subjects.length, 0);
});

