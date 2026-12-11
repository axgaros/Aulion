export const R5_SCHEMA_VERSION = 2;

export const R5_VIEWS = Object.freeze([
  "home",
  "classes",
  "activities",
  "materials",
  "subjects",
  "groups",
  "preferences",
]);

export const TEACHER_ACTIONS = Object.freeze([
  "prepare",
  "adapt",
  "reinforce",
  "evaluate",
]);

const COLLECTION_LIMITS = Object.freeze({
  subjects: 100,
  groups: 100,
  units: 100,
  classes: 100,
  activities: 100,
  materials: 100,
  revisions: 100,
  requests: 10,
});

let defaultSequence = 0;

function defaultId(prefix) {
  defaultSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${defaultSequence.toString(36)}`;
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value, maxLength = 500) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function stringList(value, maxItems = 20, maxLength = 120) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function integer(value, min, max, fallback = null) {
  return Number.isInteger(value) && value >= min && value <= max
    ? value
    : fallback;
}

function phaseForGrade(grade) {
  if (grade >= 1 && grade <= 2) return 3;
  if (grade >= 3 && grade <= 4) return 4;
  if (grade >= 5 && grade <= 6) return 5;
  return null;
}

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function idFactoryOf(options) {
  return typeof options?.idFactory === "function"
    ? options.idFactory
    : defaultId;
}

export function createDefaultProfile(overrides = {}) {
  const grade = integer(overrides.grade, 1, 6, 5);
  return {
    id: text(overrides.id, 80) || "profile-local",
    grade,
    phase: integer(overrides.phase, 1, 6, phaseForGrade(grade)),
    field: text(overrides.field, 120) || "Saberes y Pensamiento Científico",
    defaultMinutes: integer(overrides.defaultMinutes, 5, 180, 30),
    resources: stringList(overrides.resources ?? ["papel", "proyector"]),
    preferences: stringList(overrides.preferences ?? ["actividad interactiva", "ficha imprimible"]),
    origin: ["explicit", "extracted", "default", "legacy"].includes(overrides.origin)
      ? overrides.origin
      : "default",
    confirmed: overrides.confirmed === true,
  };
}

export function createEmptyWorkspace({ profile, idFactory } = {}) {
  return {
    schemaVersion: R5_SCHEMA_VERSION,
    profile: createDefaultProfile(profile),
    subjects: [],
    groups: [],
    units: [],
    classes: [],
    activities: [],
    materials: [],
    revisions: [],
    requests: [],
    activeRequestId: null,
    exportRecords: [],
  };
}

export function parseLabeledBrief(source) {
  const raw = typeof source === "string" ? source.slice(0, 12000) : "";
  const fields = {};
  const lines = raw.split(/\r?\n/);

  for (const line of lines) {
    const match = line.match(
      /^\s*(grado|duraci[oó]n|recursos|tema|campo(?:\s+formativo)?|materia)\s*:\s*(.+?)\s*$/i,
    );
    if (!match) continue;
    const key = match[1]
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ");
    fields[key] = match[2].slice(0, 1000);
  }

  const gradeMatch = fields.grado?.match(/\b([1-6])\b/);
  const minuteMatch = fields["duracion"]?.match(/\b(\d{1,3})\b/);
  const grade = gradeMatch ? Number(gradeMatch[1]) : null;
  const durationMinutes = minuteMatch ? Number(minuteMatch[1]) : null;

  return Object.freeze({
    grade: integer(grade, 1, 6, null),
    phase: phaseForGrade(grade),
    durationMinutes: integer(durationMinutes, 5, 180, null),
    resources: stringList(fields.recursos?.split(/[,;]/) ?? []),
    topic: text(fields.tema, 200),
    field: text(fields["campo formativo"] ?? fields.campo, 120),
    subjectName: text(fields.materia, 120),
    rawText: raw,
    foundLabels: Object.keys(fields),
    requiresConfirmation: true,
  });
}

function pushBounded(domain, collection, entity) {
  if (domain[collection].length >= COLLECTION_LIMITS[collection]) {
    return {
      ok: false,
      code: "limit_exceeded",
      message: `El límite local de ${collection} fue alcanzado.`,
      domain,
    };
  }
  return {
    ok: true,
    domain: {
      ...domain,
      [collection]: [...domain[collection], clone(entity)],
    },
    entity: clone(entity),
  };
}

export function createSubject(domain, input, options = {}) {
  const name = text(input?.name, 120);
  if (!name) return { ok: false, code: "invalid_input", message: "La materia necesita nombre.", domain };
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("subject"),
    name,
    field: text(input.field, 120),
    color: text(input.color, 40),
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
  };
  return pushBounded(domain, "subjects", entity);
}

export function createGroup(domain, input, options = {}) {
  const name = text(input?.name, 120);
  const grade = integer(input?.grade, 1, 6, null);
  if (!name || grade === null) {
    return { ok: false, code: "invalid_input", message: "El grupo necesita nombre y grado.", domain };
  }
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("group"),
    name,
    grade,
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
  };
  return pushBounded(domain, "groups", entity);
}

export function createUnit(domain, input, options = {}) {
  const subjectId = text(input?.subjectId, 80);
  const title = text(input?.title, 160);
  if (!domain.subjects.some((item) => item.id === subjectId) || !title) {
    return { ok: false, code: "invalid_input", message: "La unidad necesita materia válida y título.", domain };
  }
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("unit"),
    subjectId,
    title,
    referenceIds: stringList(input.referenceIds),
  };
  return pushBounded(domain, "units", entity);
}

export function createClass(domain, input, options = {}) {
  const title = text(input?.title, 160);
  const subjectId = text(input?.subjectId, 80);
  const groupIds = stringList(input?.groupIds);
  if (
    !title ||
    !domain.subjects.some((item) => item.id === subjectId) ||
    groupIds.some((id) => !domain.groups.some((item) => item.id === id))
  ) {
    return { ok: false, code: "invalid_input", message: "La clase necesita título, materia y grupos válidos.", domain };
  }
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("class"),
    title,
    subjectId,
    groupIds,
    unitId: text(input.unitId, 80) || null,
    durationMinutes: integer(input.durationMinutes, 5, 180, domain.profile.defaultMinutes),
    resources: stringList(input.resources ?? domain.profile.resources),
    requestIds: [],
    activityIds: [],
    state: "draft",
  };
  return pushBounded(domain, "classes", entity);
}

export function createActivity(domain, input, options = {}) {
  const id = text(input?.id, 80) || idFactoryOf(options)("activity");
  const title = text(input?.title, 160);
  const objective = text(input?.objective, 500);
  const componentType = text(input?.componentType, 80) || "assessment";
  if (!title || !objective) {
    return { ok: false, code: "invalid_input", message: "La actividad necesita título y objetivo.", domain };
  }
  const entity = {
    id,
    title,
    objective,
    subjectId: text(input.subjectId, 80) || null,
    referenceId: text(input.referenceId, 120) || null,
    componentType,
    parameters: isRecord(input.parameters) ? clone(input.parameters) : {},
    revisionIds: [],
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
  };
  return pushBounded(domain, "activities", entity);
}

export function linkActivityToClass(domain, classId, activityId) {
  const classItem = domain.classes.find((item) => item.id === classId);
  const activity = domain.activities.find((item) => item.id === activityId);
  if (!classItem || !activity) {
    return { ok: false, code: "not_found", message: "Clase o actividad no encontrada.", domain };
  }
  if (classItem.activityIds.includes(activityId)) {
    return { ok: true, idempotent: true, domain };
  }
  return {
    ok: true,
    domain: {
      ...domain,
      classes: domain.classes.map((item) =>
        item.id === classId
          ? { ...item, activityIds: [...item.activityIds, activityId] }
          : item,
      ),
    },
  };
}

export function createRequest(domain, input, options = {}) {
  if (domain.requests.length >= COLLECTION_LIMITS.requests) {
    return { ok: false, code: "limit_exceeded", message: "El límite local de solicitudes fue alcanzado.", domain };
  }
  const requestText = text(input?.requestText, 4000);
  const topic = text(input?.topic, 200);
  const durationMinutes = integer(input?.durationMinutes, 5, 180, domain.profile.defaultMinutes);
  if (!requestText || !topic) {
    return { ok: false, code: "invalid_input", message: "La solicitud necesita texto confirmado y tema.", domain };
  }
  const id = idFactoryOf(options)("request");
  const request = {
    requestId: id,
    parentRequestId: text(input.parentRequestId, 80) || null,
    classId: text(input.classId, 80) || null,
    activityId: text(input.activityId, 80) || null,
    contextId: text(input.contextId, 80) || `context-${id}`,
    workflow: text(input.workflow, 40) || "lesson_activity",
    topic,
    phase: integer(input.phase, 1, 6, domain.profile.phase ?? null),
    grade: integer(input.grade, 1, 6, domain.profile.grade ?? null),
    field: text(input.field, 120) || domain.profile.field || "",
    requestText,
    durationMinutes,
    resources: stringList(input.resources ?? domain.profile.resources),
    preferences: stringList(input.preferences ?? domain.profile.preferences),
    reference: isRecord(input.reference) ? clone(input.reference) : null,
    state: "REQUESTED",
    revision: "r0",
    attempts: [],
    errors: [],
    warnings: [],
    confirmed: input.confirmed === true,
    createdAt: new Date().toISOString(),
  };
  const next = {
    ...domain,
    requests: [...domain.requests, request],
    activeRequestId: request.requestId,
  };
  if (request.classId) {
    next.classes = next.classes.map((item) =>
      item.id === request.classId
        ? { ...item, requestIds: [...item.requestIds, request.requestId] }
        : item,
    );
  }
  return { ok: true, domain: next, request: clone(request) };
}

export function createChildRequest(domain, parentRequestId, input, options = {}) {
  const parent = domain.requests.find((item) => item.requestId === parentRequestId);
  if (!parent) return { ok: false, code: "not_found", message: "Solicitud original no encontrada.", domain };
  const { contextId: _parentContextId, ...parentFields } = parent;
  return createRequest(
    domain,
    {
      ...parentFields,
      ...input,
      parentRequestId,
      confirmed: true,
      reference: parent.reference,
      contextId: input?.contextId,
    },
    options,
  );
}

export function recordRevision(domain, requestId, revision, options = {}) {
  const request = domain.requests.find((item) => item.requestId === requestId);
  if (!request || !isRecord(revision)) {
    return { ok: false, code: "invalid_input", message: "Solicitud o revisión inválida.", domain };
  }
  const activityId =
    request.activityId ||
    text(options.activityId, 80) ||
    idFactoryOf(options)("activity");
  let activity = domain.activities.find((item) => item.id === activityId);
  let next = domain;

  if (!activity) {
    const created = createActivity(
      domain,
      {
        id: activityId,
        title: revision.title,
        objective: revision.objective,
        subjectId: options.subjectId,
        referenceId: revision.referenceId,
        componentType: options.componentType || "assessment",
        parameters: options.parameters,
      },
      options,
    );
    if (!created.ok) return created;
    next = created.domain;
    activity = created.entity;
  }

  const record = {
    id: text(options.id, 80) || idFactoryOf(options)("revision"),
    activityId,
    requestId,
    attemptId: text(revision.attemptId, 80),
    parentRevisionId: text(options.parentRevisionId, 80) || null,
    state: text(options.state, 30) || "VALIDATED",
    proposal: clone(revision),
    changes: isRecord(options.changes) ? clone(options.changes) : {},
    createdAt: new Date().toISOString(),
  };
  const bounded = pushBounded(next, "revisions", record);
  if (!bounded.ok) return bounded;
  return {
    ok: true,
    domain: {
      ...bounded.domain,
      requests: bounded.domain.requests.map((item) =>
        item.requestId === requestId
          ? {
              ...item,
              revision: `r${item.attempts.length + 1}`,
              state: record.state,
              attempts: [
                ...item.attempts,
                {
                  attemptId: record.attemptId,
                  revision: `r${item.attempts.length + 1}`,
                  state: record.state,
                  errors: [],
                  warnings: [],
                },
              ],
            }
          : item,
      ),
      activities: bounded.domain.activities.map((item) =>
        item.id === activityId
          ? { ...item, revisionIds: [...item.revisionIds, record.id] }
          : item,
      ),
    },
    revision: clone(record),
  };
}

export function markMaterial(domain, input, options = {}) {
  const activity = domain.activities.find((item) => item.id === input?.activityId);
  if (!activity) return { ok: false, code: "not_found", message: "Actividad no encontrada.", domain };
  const kind = ["activity", "worksheet", "key", "plan"].includes(input.kind)
    ? input.kind
    : null;
  if (!kind || !text(input.revision, 20)) {
    return { ok: false, code: "invalid_input", message: "Material o revisión inválidos.", domain };
  }
  const record = {
    id: idFactoryOf(options)("material"),
    activityId: activity.id,
    requestId: text(input.requestId, 80),
    revision: text(input.revision, 20),
    kind,
    state: text(input.state, 30) || "saved",
    createdAt: new Date().toISOString(),
  };
  return pushBounded(domain, "materials", record);
}

export function validateWorkspace(domain) {
  const errors = [];
  if (!isRecord(domain)) return { valid: false, errors: ["workspace"] };
  if (domain.schemaVersion !== R5_SCHEMA_VERSION) errors.push("schemaVersion");
  for (const collection of Object.keys(COLLECTION_LIMITS)) {
    if (!Array.isArray(domain[collection])) errors.push(collection);
    else if (domain[collection].length > COLLECTION_LIMITS[collection]) errors.push(`${collection}.limit`);
  }
  if (!isRecord(domain.profile)) errors.push("profile");
  if (domain.activeRequestId !== null && !domain.requests.some((item) => item.requestId === domain.activeRequestId)) {
    errors.push("activeRequestId");
  }
  return { valid: errors.length === 0, errors };
}

