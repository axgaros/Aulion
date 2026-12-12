import {validateReferencePaths} from "./reference-paths.js";
export const R5_SCHEMA_VERSION = 2;
export const R6_SCHEMA_VERSION = 4;
export const R7_SCHEMA_VERSION = R6_SCHEMA_VERSION;

export const EDUCATION_LEVELS = Object.freeze([
  "preschool",
  "primary",
  "secondary",
  "high_school",
]);

export const ORGANIZATION_MODES = Object.freeze([
  "groups_first",
  "subjects_first",
  "balanced",
]);

export const ACADEMIC_LINK_STATES = Object.freeze([
  "active",
  "archived",
]);

export const EVALUATION_PURPOSES = Object.freeze([
  "transcribe",
  "review_procedure",
  "evaluate_with_key",
  "digitize_material",
  "convert_to_activity",
  "reinforce",
]);

export const EVALUATION_STATUSES = Object.freeze([
  "draft",
  "ready",
  "processing",
  "review_required",
  "validated",
  "archived",
  "error",
]);

export const EVIDENCE_STATUSES = Object.freeze([
  "pending",
  "ready",
  "processing",
  "reviewed",
  "removed",
  "error",
]);

export const RESULT_REVIEW_STATES = Object.freeze([
  "provisional",
  "needs_review",
  "reviewed",
  "approved",
]);

export const ATTACHMENT_STATUSES = Object.freeze([
  "selected",
  "validated",
  "consented",
  "stored",
  "offered",
  "reviewed",
  "removed",
  "error",
]);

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
  exportRecords: 100,
  evaluations: 100,
  attachments: 100,
  evidence: 100,
  evaluationResults: 100,
  academicLinks: 100,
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

function finiteNumber(value, min, max, fallback = null) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
    ? value
    : fallback;
}

function identifier(value) {
  const normalized = text(value, 80);
  return /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(normalized)
    ? normalized
    : null;
}

function identifierList(value, maxItems = 20) {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .map((item) => identifier(item))
      .filter(Boolean),
  )].slice(0, maxItems);
}

function oneOf(value, allowed, fallback = null) {
  return allowed.includes(value) ? value : fallback;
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

function assertPlainJson(value, seen = new WeakSet(), depth = 0) {
  if (depth > 32) throw new TypeError("JSON demasiado profundo");
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Numero no finito");
    return;
  }
  if (
    typeof value !== "object" ||
    (typeof Blob !== "undefined" && value instanceof Blob) ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value)
  ) {
    throw new TypeError("Valor no serializable");
  }
  if (seen.has(value)) throw new TypeError("Ciclo JSON");
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item) => assertPlainJson(item, seen, depth + 1));
  } else {
    if (Object.prototype.toString.call(value) !== "[object Object]") {
      throw new TypeError("Objeto no plano");
    }
    Object.values(value).forEach((item) =>
      assertPlainJson(item, seen, depth + 1),
    );
  }
  seen.delete(value);
}

function cloneJsonObject(value, maxCharacters = 100_000) {
  if (!isRecord(value)) return null;
  try {
    assertPlainJson(value);
    const serialized = JSON.stringify(value);
    return typeof serialized === "string" &&
      serialized.length <= maxCharacters
      ? JSON.parse(serialized)
      : null;
  } catch {
    return null;
  }
}

function cloneJsonList(value, maxItems = 100, maxCharacters = 100_000) {
  if (!Array.isArray(value)) return [];
  const safe = cloneJsonObject(
    { items: value.slice(0, maxItems) },
    maxCharacters,
  );
  return safe?.items ?? [];
}

function idFactoryOf(options) {
  return typeof options?.idFactory === "function"
    ? options.idFactory
    : defaultId;
}

function levelForGrade(grade) {
  return Number.isInteger(grade) && grade >= 1 && grade <= 6
    ? "primary"
    : null;
}

function organizationModeForLevels(levels) {
  if (levels.length === 0 || levels.length > 1) return "balanced";
  if (levels[0] === "preschool" || levels[0] === "primary") {
    return "groups_first";
  }
  if (levels[0] === "high_school") return "subjects_first";
  return "balanced";
}

function normalizeAcademicStructure(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!isRecord(item)) return null;
      const level = oneOf(item.level, EDUCATION_LEVELS);
      if (!level) return null;
      return {
        level,
        stages: stringList(item.stages, 20, 60),
      };
    })
    .filter(Boolean)
    .slice(0, EDUCATION_LEVELS.length);
}

function stageLabel(level, grade) {
  if (!Number.isInteger(grade) || grade < 1) return "";
  if (level === "high_school") return `Semestre ${grade}`;
  return `Grado ${grade}`;
}

function numberList(value, min, max, limit = 20) {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .map((item) => Number(item))
      .filter(
        (item) =>
          Number.isInteger(item) &&
          item >= min &&
          item <= max,
      ),
  )].slice(0, limit);
}

export function createDefaultProfile(overrides = {}) {
  const explicitLevels = Array.isArray(overrides.levels)
    ? [...new Set(overrides.levels.filter((item) => EDUCATION_LEVELS.includes(item)))]
    : [];
  const singleLevel = oneOf(overrides.level, EDUCATION_LEVELS);
  const levels = explicitLevels.length > 0
    ? explicitLevels
    : singleLevel
      ? [singleLevel]
      : [];
  const grade = integer(overrides.grade, 1, 12, null);
  const grades = numberList(overrides.grades, 1, 12);
  const semesters = numberList(overrides.semesters, 1, 12);
  const inheritedLevel = grade === null
    ? null
    : levels.length === 1
      ? levels[0]
      : levelForGrade(grade);
  const normalizedLevels = levels.length > 0
    ? levels
    : inheritedLevel
      ? [inheritedLevel]
      : [];
  const academicStructure = normalizeAcademicStructure(overrides.academicStructure);
  if (academicStructure.length === 0 && grade !== null && inheritedLevel) {
    academicStructure.push({
      level: inheritedLevel,
      stages: [stageLabel(inheritedLevel, grade)],
    });
  }
  if (academicStructure.length === 0 && grades.length > 0) {
    academicStructure.push({
      level: normalizedLevels.includes("primary") ? "primary" : inheritedLevel,
      stages: grades.map((value) => stageLabel("primary", value)),
    });
  }
  if (academicStructure.length === 0 && semesters.length > 0) {
    academicStructure.push({
      level: "high_school",
      stages: semesters.map((value) => stageLabel("high_school", value)),
    });
  }
  return {
    version: R6_SCHEMA_VERSION,
    id: text(overrides.id, 80) || "profile-local",
    levels: normalizedLevels,
    organizationMode: oneOf(overrides.organizationMode, ORGANIZATION_MODES)
      ?? organizationModeForLevels(normalizedLevels),
    academicStructure,
    grades,
    semesters,
    fields: stringList(overrides.fields),
    subjectNames: stringList(overrides.subjectNames),
    groupNames: stringList(overrides.groupNames),
    grade,
    phase: integer(overrides.phase, 1, 6, phaseForGrade(grade)),
    field: text(overrides.field, 120),
    defaultMinutes: integer(overrides.defaultMinutes, 5, 180, 30),
    resources: stringList(overrides.resources),
    ...(validateReferencePaths(overrides.referencePaths) ? {referencePaths: [...overrides.referencePaths]} : {}),
    preferences: stringList(overrides.preferences),
    pedagogicalPreferences: stringList(overrides.pedagogicalPreferences),
    outputPreferences: stringList(overrides.outputPreferences),
    origin: ["explicit", "extracted", "default", "legacy"].includes(overrides.origin)
      ? overrides.origin
      : "default",
    confirmed: overrides.confirmed === true,
    editable: true,
    onboardingCompleted: overrides.onboardingCompleted === true,
    updatedAt: text(overrides.updatedAt, 40) || new Date().toISOString(),
  };
}

export function createEmptyWorkspace({ profile, idFactory } = {}) {
  return {
    schemaVersion: R6_SCHEMA_VERSION,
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
    evaluations: [],
    attachments: [],
    evidence: [],
    evaluationResults: [],
    academicLinks: [],
  };
}

export function updateTeacherProfile(domain, input = {}) {
  if (input.referencePaths !== undefined && !validateReferencePaths(input.referencePaths)) return {ok:false,code:"invalid_input",message:"Registra hasta 20 rutas relativas distintas, dentro del proyecto.",domain};
  if (
    Array.isArray(input.levels) &&
    input.levels.some((level) => !EDUCATION_LEVELS.includes(level))
  ) {
    return {
      ok: false,
      code: "unsupported_level",
      message: "Solo se admiten preescolar, primaria, secundaria y media superior.",
      domain,
    };
  }
  if (
    input.organizationMode !== undefined &&
    !ORGANIZATION_MODES.includes(input.organizationMode)
  ) {
    return {
      ok: false,
      code: "invalid_input",
      message: "La forma de organizacion no es admitida.",
      domain,
    };
  }
  const profile = createDefaultProfile({
    ...(isRecord(domain.profile) ? domain.profile : {}),
    ...input,
    origin: "explicit",
    confirmed: input.confirmed ?? domain.profile?.confirmed === true,
    updatedAt: new Date().toISOString(),
  });
  return {
    ok: true,
    domain: { ...domain, profile },
    profile: clone(profile),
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
  const level = input?.level === undefined || input?.level === null
    ? null
    : oneOf(input.level, EDUCATION_LEVELS);
  if (input?.level !== undefined && input?.level !== null && !level) {
    return { ok: false, code: "invalid_input", message: "La materia usa un nivel educativo no admitido.", domain };
  }
  if (!name) return { ok: false, code: "invalid_input", message: "La materia necesita nombre.", domain };
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("subject"),
    name,
    level,
    field: text(input.field, 120),
    color: text(input.color, 40),
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
  };
  return pushBounded(domain, "subjects", entity);
}

export function createGroup(domain, input, options = {}) {
  const name = text(input?.name, 120);
  const declaredLevel = input?.level === undefined || input?.level === null
    ? null
    : oneOf(input.level, EDUCATION_LEVELS);
  const level = declaredLevel ??
    (domain.profile.levels?.length === 1 ? domain.profile.levels[0] : null);
  const grade = integer(input?.grade, 1, 6, null);
  if (
    !name ||
    grade === null ||
    (input?.level !== undefined && input?.level !== null && !declaredLevel)
  ) {
    return { ok: false, code: "invalid_input", message: "El grupo necesita nombre y grado.", domain };
  }
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("group"),
    name,
    level,
    grade,
    stage: text(input.stage, 60) || null,
    createdAt: text(input.createdAt, 40) || new Date().toISOString(),
  };
  return pushBounded(domain, "groups", entity);
}

export function linkSubjectGroup(domain, input, options = {}) {
  const subjectId = identifier(input?.subjectId);
  const groupId = identifier(input?.groupId);
  if (!subjectId || !groupId) {
    return {
      ok: false,
      code: "invalid_identifier",
      message: "El vínculo necesita materia y grupo válidos.",
      domain,
    };
  }
  const subject = domain.subjects.find((item) => item.id === subjectId);
  const group = domain.groups.find((item) => item.id === groupId);
  if (!subject || !group) {
    return {
      ok: false,
      code: "not_found",
      message: "La materia o el grupo ya no existe.",
      domain,
    };
  }
  if (subject.level && group.level && subject.level !== group.level) {
    return {
      ok: false,
      code: "incompatible_context",
      message: "La materia y el grupo pertenecen a niveles educativos distintos.",
      domain,
    };
  }
  const active = (domain.academicLinks ?? []).find(
    (item) =>
      item.state === "active" &&
      item.subjectId === subjectId &&
      item.groupId === groupId,
  );
  if (active) {
    return {
      ok: true,
      idempotent: true,
      domain,
      link: clone(active),
    };
  }
  const now = new Date().toISOString();
  const archived = (domain.academicLinks ?? []).find(
    (item) =>
      item.state === "archived" &&
      item.subjectId === subjectId &&
      item.groupId === groupId,
  );
  if (archived) {
    const reactivated = {
      ...archived,
      state: "active",
      updatedAt: now,
      archivedAt: null,
      archiveReason: "",
    };
    return {
      ok: true,
      reactivated: true,
      domain: {
        ...domain,
        academicLinks: domain.academicLinks.map((item) =>
          item.id === archived.id ? reactivated : item,
        ),
      },
      link: clone(reactivated),
    };
  }
  const link = {
    id: text(input?.id, 80) || idFactoryOf(options)("link"),
    subjectId,
    groupId,
    state: "active",
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  };
  const bounded = pushBounded(domain, "academicLinks", link);
  return bounded.ok
    ? { ...bounded, link: clone(link) }
    : bounded;
}

export function unlinkSubjectGroup(domain, linkId, input = {}) {
  const id = identifier(linkId);
  const link = (domain.academicLinks ?? []).find((item) => item.id === id);
  if (!link) {
    return {
      ok: false,
      code: "not_found",
      message: "El vínculo materia-grupo no existe.",
      domain,
    };
  }
  if (link.state === "archived") {
    return {
      ok: true,
      idempotent: true,
      domain,
      link: clone(link),
    };
  }
  const now = new Date().toISOString();
  const updated = {
    ...link,
    state: "archived",
    archivedAt: now,
    updatedAt: now,
    archiveReason: text(input?.reason, 200) || "teacher_unlinked",
  };
  return {
    ok: true,
    domain: {
      ...domain,
      academicLinks: domain.academicLinks.map((item) =>
        item.id === id ? updated : item,
      ),
    },
    link: clone(updated),
  };
}

export function activeAcademicLinks(domain) {
  return (domain.academicLinks ?? [])
    .filter(
      (item) =>
        item.state === "active" &&
        domain.subjects.some((subject) => subject.id === item.subjectId) &&
        domain.groups.some((group) => group.id === item.groupId),
    )
    .map(clone);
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
  const groupIds = identifierList(input?.groupIds);
  const subject = domain.subjects.find((item) => item.id === subjectId);
  const selectedGroups = groupIds
    .map((id) => domain.groups.find((item) => item.id === id))
    .filter(Boolean);
  const declaredLevel = input?.level === undefined || input?.level === null
    ? null
    : oneOf(input.level, EDUCATION_LEVELS);
  const derivedLevel = declaredLevel ??
    subject?.level ??
    (selectedGroups.length > 0 &&
    selectedGroups.every((item) => item.level === selectedGroups[0].level)
      ? selectedGroups[0].level
      : null);
  if (
    !title ||
    !subject ||
    selectedGroups.length !== groupIds.length ||
    (input?.level !== undefined && input?.level !== null && !declaredLevel)
  ) {
    return { ok: false, code: "invalid_input", message: "La clase necesita título, materia y grupos válidos.", domain };
  }
  const entity = {
    id: text(input.id, 80) || idFactoryOf(options)("class"),
    title,
    level: derivedLevel,
    subjectId,
    groupIds,
    unitId: text(input.unitId, 80) || null,
    durationMinutes: integer(input.durationMinutes, 5, 180, domain.profile.defaultMinutes),
    resources: stringList(input.resources ?? domain.profile.resources),
    requestIds: [],
    activityIds: [],
    state: "draft",
  };
  const bounded = pushBounded(domain, "classes", entity);
  if (!bounded.ok) return bounded;
  let next = bounded.domain;
  for (const groupId of groupIds) {
    const linked = linkSubjectGroup(next, {
      subjectId,
      groupId,
    }, options);
    if (!linked.ok) return linked;
    next = linked.domain;
  }
  return {
    ...bounded,
    domain: next,
    entity: clone(entity),
  };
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
    return { ok: false, code: "limit_exceeded", message: "El limite local de solicitudes fue alcanzado.", domain };
  }

  const requestText = text(input?.requestText, 4000);
  const topic = text(input?.topic, 200);
  const objective = text(input?.objective, 500) || requestText;
  const durationMinutes = integer(
    input?.durationMinutes,
    5,
    180,
    domain.profile.defaultMinutes ?? 30,
  );
  if (!requestText || !topic || !objective) {
    return { ok: false, code: "invalid_input", message: "La solicitud necesita texto confirmado, tema y objetivo.", domain };
  }

  const declaredClassId = input?.classId === undefined || input?.classId === null
    ? null
    : identifier(input.classId);
  const declaredActivityId = input?.activityId === undefined || input?.activityId === null
    ? null
    : identifier(input.activityId);
  const declaredSubjectId = input?.subjectId === undefined || input?.subjectId === null
    ? null
    : identifier(input.subjectId);
  const declaredUnitId = input?.unitId === undefined || input?.unitId === null
    ? null
    : identifier(input.unitId);
  const declaredParentRequestId =
    input?.parentRequestId === undefined || input?.parentRequestId === null
      ? null
      : identifier(input.parentRequestId);
  const declaredRequestId =
    input?.requestId === undefined || input?.requestId === null
      ? null
      : identifier(input.requestId);
  const rawGroupIds = input?.groupIds;
  const groupIdsDeclared = Array.isArray(rawGroupIds);
  const groupIds = identifierList(rawGroupIds);
  if (
    (input?.classId != null && !declaredClassId) ||
    (input?.activityId != null && !declaredActivityId) ||
    (input?.subjectId != null && !declaredSubjectId) ||
    (input?.unitId != null && !declaredUnitId) ||
    (input?.parentRequestId != null && !declaredParentRequestId) ||
    (input?.requestId != null && !declaredRequestId) ||
    (groupIdsDeclared &&
      (rawGroupIds.length !== groupIds.length ||
        rawGroupIds.some((item) => !identifier(item))))
  ) {
    return { ok: false, code: "invalid_identifier", message: "La solicitud contiene identificadores no validos.", domain };
  }

  const selectedClass = declaredClassId
    ? domain.classes.find((item) => item.id === declaredClassId)
    : null;
  const selectedActivity = declaredActivityId
    ? domain.activities.find((item) => item.id === declaredActivityId)
    : null;
  if (
    (declaredClassId && !selectedClass) ||
    (declaredActivityId && !selectedActivity) ||
    (declaredParentRequestId &&
      !domain.requests.some(
        (item) => item.requestId === declaredParentRequestId,
      ))
  ) {
    return { ok: false, code: "not_found", message: "El contexto o la solicitud padre no existe.", domain };
  }

  const subjectId = declaredSubjectId ?? selectedClass?.subjectId ?? null;
  const subject = subjectId
    ? domain.subjects.find((item) => item.id === subjectId)
    : null;
  const resolvedGroupIds = groupIdsDeclared
    ? groupIds
    : identifierList(selectedClass?.groupIds);
  const selectedGroups = resolvedGroupIds
    .map((id) => domain.groups.find((item) => item.id === id))
    .filter(Boolean);
  const unitId = declaredUnitId ?? selectedClass?.unitId ?? null;
  const unit = unitId ? domain.units.find((item) => item.id === unitId) : null;
  if (
    (subjectId && !subject) ||
    selectedGroups.length !== resolvedGroupIds.length ||
    (unitId && !unit) ||
    (unit && subjectId && unit.subjectId !== subjectId)
  ) {
    return { ok: false, code: "not_found", message: "El contexto pedagogico seleccionado no es valido.", domain };
  }

  const declaredLevel = input?.level === undefined || input?.level === null
    ? null
    : oneOf(input.level, EDUCATION_LEVELS);
  if (input?.level != null && !declaredLevel) {
    return { ok: false, code: "invalid_input", message: "La solicitud usa un nivel educativo no admitido.", domain };
  }
  const inferredGroupGrade = selectedGroups.length === 1
    ? selectedGroups[0].grade
    : null;
  const grade = integer(
    input?.grade,
    1,
    12,
    inferredGroupGrade ??
      (domain.profile.confirmed ? domain.profile.grade : null),
  );
  const level = declaredLevel ??
    selectedClass?.level ??
    subject?.level ??
    (selectedGroups.length === 1 ? selectedGroups[0].level : null) ??
    (domain.profile.confirmed && domain.profile.levels?.length === 1
      ? domain.profile.levels[0]
      : null) ??
    levelForGrade(grade);
  const explicitIds = [
    declaredClassId,
    declaredActivityId,
    subjectId,
    unitId,
    ...resolvedGroupIds,
  ].filter(Boolean);
  const id = declaredRequestId || idFactoryOf(options)("request");
  const reference = isRecord(input?.reference) ? clone(input.reference) : null;
  if (
    input?.alignmentStatus !== undefined &&
    !["verified", "unverified_requires_review"].includes(input.alignmentStatus)
  ) {
    return {
      ok: false,
      code: "invalid_input",
      message: "El estado de alineacion curricular no es admitido.",
      domain,
    };
  }
  const alignmentStatus = reference
    ? "verified"
    : oneOf(
        input?.alignmentStatus,
        ["verified", "unverified_requires_review"],
        "unverified_requires_review",
      );
  if (alignmentStatus === "verified" && reference === null) {
    return {
      ok: false,
      code: "reference_required",
      message: "Una alineacion verificada necesita una referencia oficial.",
      domain,
    };
  }
  const request = {
    recordVersion: R6_SCHEMA_VERSION,
    requestId: id,
    parentRequestId: declaredParentRequestId,
    classId: declaredClassId,
    subjectId,
    groupIds: resolvedGroupIds,
    unitId,
    activityId: declaredActivityId,
    explicitContext: explicitIds.length > 0,
    contextConfirmed:
      input?.contextConfirmed === true ||
      (explicitIds.length > 0 && input?.contextConfirmed !== false),
    contextId: text(input?.contextId, 80) || `context-${id}`,
    workflow: text(input?.workflow, 40) || "lesson_activity",
    objective,
    includeActivity: typeof input?.includeActivity === "boolean"
      ? input.includeActivity
      : true,
    level,
    topic,
    phase: integer(input?.phase, 1, 6, phaseForGrade(grade)),
    grade,
    field: text(input?.field, 120) ||
      subject?.field ||
      (domain.profile.confirmed ? domain.profile.field : "") ||
      "",
    requestText,
    durationMinutes,
    resources: stringList(
      input?.resources ??
        (domain.profile.confirmed ? domain.profile.resources : []),
    ),
    preferences: stringList(
      input?.preferences ??
        (domain.profile.confirmed ? domain.profile.preferences : []),
    ),
    reference,
    alignmentStatus,
    state: "REQUESTED",
    revision: "r0",
    attempts: [],
    errors: [],
    warnings: [],
    confirmed: input?.confirmed === true,
    createdAt: new Date().toISOString(),
  };
  const existing = domain.requests.find((item) => item.requestId === id);
  if (existing) {
    const comparable = [
      "objective",
      "includeActivity",
      "level",
      "classId",
      "subjectId",
      "unitId",
      "activityId",
      "alignmentStatus",
      "topic",
      "requestText",
      "durationMinutes",
      "contextConfirmed",
    ];
    const same = comparable.every(
      (key) => JSON.stringify(existing[key]) === JSON.stringify(request[key]),
    ) && JSON.stringify(existing.groupIds) === JSON.stringify(request.groupIds);
    return same
      ? { ok: true, idempotent: true, domain, request: clone(existing) }
      : {
          ok: false,
          code: "request_conflict",
          message: "requestId ya existe con otro contenido.",
          domain,
        };
  }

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
  const {
    contextId: _parentContextId,
    requestId: _parentRequestId,
    createdAt: _parentCreatedAt,
    attempts: _parentAttempts,
    state: _parentState,
    revision: _parentRevision,
    ...parentFields
  } = parent;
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

const MAX_ATTACHMENT_BYTES = 25_000_000;
const ATTACHMENT_TRANSITIONS = Object.freeze({
  selected: Object.freeze(["validated", "removed", "error"]),
  validated: Object.freeze(["consented", "removed", "error"]),
  consented: Object.freeze(["stored", "removed", "error"]),
  stored: Object.freeze(["offered", "removed", "error"]),
  offered: Object.freeze(["reviewed", "removed", "error"]),
  reviewed: Object.freeze(["removed"]),
  removed: Object.freeze([]),
  error: Object.freeze(["selected", "removed"]),
});

function evaluationContext(domain, input = {}) {
  const classId = input.classId === undefined || input.classId === null
    ? null
    : identifier(input.classId);
  const subjectId = input.subjectId === undefined || input.subjectId === null
    ? null
    : identifier(input.subjectId);
  const requestId = input.requestId === undefined || input.requestId === null
    ? null
    : identifier(input.requestId);
  const unitId = input.unitId === undefined || input.unitId === null
    ? null
    : identifier(input.unitId);
  const rawGroupIds = input.groupIds;
  const groupIds = identifierList(rawGroupIds);
  if (
    (input.classId != null && !classId) ||
    (input.subjectId != null && !subjectId) ||
    (input.requestId != null && !requestId) ||
    (input.unitId != null && !unitId) ||
    (Array.isArray(rawGroupIds) &&
      (rawGroupIds.length !== groupIds.length ||
        rawGroupIds.some((item) => !identifier(item))))
  ) {
    return { ok: false, code: "invalid_identifier", message: "La evaluacion contiene identificadores no validos." };
  }

  const selectedClass = classId
    ? domain.classes.find((item) => item.id === classId)
    : null;
  if (classId && !selectedClass) {
    return { ok: false, code: "not_found", message: "La clase de la evaluacion no existe." };
  }
  const resolvedSubjectId = subjectId ?? selectedClass?.subjectId ?? null;
  const resolvedGroupIds = Array.isArray(rawGroupIds)
    ? groupIds
    : identifierList(selectedClass?.groupIds);
  const resolvedUnitId = unitId ?? selectedClass?.unitId ?? null;
  if (
    (resolvedSubjectId &&
      !domain.subjects.some((item) => item.id === resolvedSubjectId)) ||
    resolvedGroupIds.some(
      (id) => !domain.groups.some((item) => item.id === id),
    ) ||
    (resolvedUnitId &&
      !domain.units.some((item) => item.id === resolvedUnitId)) ||
    (requestId &&
      !domain.requests.some((item) => item.requestId === requestId))
  ) {
    return { ok: false, code: "not_found", message: "El contexto de la evaluacion no es valido." };
  }
  const selectedGroups = resolvedGroupIds.map(
    (id) => domain.groups.find((item) => item.id === id),
  );
  const declaredLevel = oneOf(input.level, EDUCATION_LEVELS);
  const level = declaredLevel ??
    selectedClass?.level ??
    (resolvedSubjectId
      ? domain.subjects.find((item) => item.id === resolvedSubjectId)?.level
      : null) ??
    (selectedGroups.length === 1 ? selectedGroups[0]?.level : null) ??
    null;
  const explicit = Boolean(
    classId ||
    resolvedSubjectId ||
    resolvedUnitId ||
    requestId ||
    resolvedGroupIds.length > 0,
  );
  return {
    ok: true,
    context: {
      level,
      subjectId: resolvedSubjectId,
      groupIds: resolvedGroupIds,
      unitId: resolvedUnitId,
      classId,
      requestId,
      explicit,
      confirmed:
        input.contextConfirmed === true ||
        (explicit && input.contextConfirmed !== false),
    },
  };
}

function normalizeCriteria(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .slice(0, 50)
    .map((item, index) => {
      if (!isRecord(item)) return null;
      const id = identifier(item.id) || `criterion-${index + 1}`;
      if (seen.has(id)) return null;
      seen.add(id);
      const description = text(item.description, 1000);
      if (!description) return null;
      return {
        id,
        description,
        maxScore: finiteNumber(item.maxScore, 0, 1000, 1),
        weight: finiteNumber(item.weight, 0, 100, 1),
      };
    })
    .filter(Boolean);
}

function normalizeDeliveries(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .slice(0, 100)
    .map((item, index) => {
      if (!isRecord(item)) return null;
      const id = identifier(item.id) || `delivery-${index + 1}`;
      if (seen.has(id)) return null;
      seen.add(id);
      const label = text(item.label, 120) || `Trabajo ${String(index + 1).padStart(2, "0")}`;
      const pageEvidenceIds = identifierList(item.pageEvidenceIds, 50);
      return {
        id,
        label,
        pageEvidenceIds,
        state: oneOf(
          item.state,
          ["pending", "processing", "ready", "review_required", "error"],
          pageEvidenceIds.length > 0 ? "ready" : "pending",
        ),
        groupingSource: oneOf(
          item.groupingSource,
          ["teacher", "single_file", "inherited"],
          "teacher",
        ),
        createdAt: text(item.createdAt, 40) || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    })
    .filter(Boolean);
}

function sameIdempotentEntity(existing, candidate, fields) {
  return fields.every(
    (field) => JSON.stringify(existing[field]) === JSON.stringify(candidate[field]),
  );
}

export function createEvaluation(domain, input, options = {}) {
  const title = text(input?.title, 180);
  const purpose = oneOf(input?.purpose, EVALUATION_PURPOSES);
  const status = oneOf(input?.status, EVALUATION_STATUSES, "draft");
  const contextResult = evaluationContext(domain, input?.context);
  if (
    !title ||
    !purpose ||
    !contextResult.ok ||
    !contextResult.context?.subjectId ||
    contextResult.context?.groupIds?.length !== 1
  ) {
    return {
      ok: false,
      code: !contextResult.ok ? contextResult.code : "invalid_input",
      message: !contextResult.ok
        ? contextResult.message
        : "La evaluacion necesita titulo, materia y un grupo explicito.",
      domain,
    };
  }
  const id = identifier(input?.id) || idFactoryOf(options)("evaluation");
  const now = new Date().toISOString();
  let baseDomain = domain;
  const criteriaAttachments = identifierList(input?.criteriaAttachments, 20);
  const rawCriteriaAttachments = Array.isArray(input?.criteriaAttachments)
    ? input.criteriaAttachments
    : [];
  if (
    criteriaAttachments.length !== rawCriteriaAttachments.length ||
    criteriaAttachments.some((attachmentId) => {
      const attachment = baseDomain.attachments.find(
        (item) => item.id === attachmentId,
      );
      return !attachment || attachment.role !== "criteria";
    })
  ) {
    return {
      ok: false,
      code: "role_mismatch",
      message: "Los criterios deben usar archivos con rol criteria.",
      domain,
    };
  }
  const context = contextResult.context;
  if (
    context.subjectId &&
    context.groupIds.length === 1 &&
    !(domain.academicLinks ?? []).some(
      (link) =>
        link.state === "active" &&
        link.subjectId === context.subjectId &&
        link.groupId === context.groupIds[0],
    )
  ) {
    const linked = linkSubjectGroup(domain, {
      subjectId: context.subjectId,
      groupId: context.groupIds[0],
    }, options);
    if (!linked.ok) return linked;
    baseDomain = linked.domain;
  }
  const candidate = {
    id,
    title,
    purpose,
    context: contextResult.context,
    status,
    criteria: normalizeCriteria(input?.criteria),
    rubric: cloneJsonObject(input?.rubric),
    answerKey: cloneJsonObject(input?.answerKey),
    criteriaText: text(input?.criteriaText, 20_000),
    criteriaAttachments,
    criteriaConfirmed: input?.criteriaConfirmed === true,
    deliveries: normalizeDeliveries(input?.deliveries),
    evidenceIds: identifierList(input?.evidenceIds),
    resultIds: identifierList(input?.resultIds),
    createdAt: text(input?.createdAt, 40) || now,
    updatedAt: now,
  };
  const existing = baseDomain.evaluations.find((item) => item.id === id);
  if (existing) {
    return sameIdempotentEntity(
      existing,
      candidate,
      [
        "title",
        "purpose",
        "context",
        "criteria",
        "criteriaText",
        "criteriaAttachments",
        "criteriaConfirmed",
        "rubric",
        "answerKey",
        "deliveries",
      ],
    )
      ? { ok: true, idempotent: true, domain: baseDomain, entity: clone(existing) }
      : {
          ok: false,
          code: "evaluation_conflict",
          message: "La evaluacion ya existe con otro contenido.",
          domain: baseDomain,
        };
  }
  const bounded = pushBounded(baseDomain, "evaluations", candidate);
  return bounded.ok
    ? { ...bounded, evaluation: clone(candidate) }
    : bounded;
}

export function createAttachment(domain, input, options = {}) {
  const fileName = text(input?.fileName, 260);
  const mimeType = text(input?.mimeType, 120).toLowerCase();
  const sizeBytes = integer(input?.sizeBytes, 0, MAX_ATTACHMENT_BYTES, null);
  const status = oneOf(input?.status, ATTACHMENT_STATUSES, "selected");
  const hostFileId = text(input?.hostFileId, 240) || null;
  if (
    !fileName ||
    !mimeType ||
    sizeBytes === null ||
    !status ||
    (status !== "selected" && status !== "validated" && !hostFileId) ||
    input?.blob !== undefined ||
    input?.data !== undefined ||
    input?.bytes !== undefined
  ) {
    return {
      ok: false,
      code: "invalid_input",
      message: "El archivo necesita metadatos validos y no puede incluir blobs.",
      domain,
    };
  }
  const id = identifier(input?.id) || idFactoryOf(options)("attachment");
  const now = new Date().toISOString();
  const candidate = {
    id,
    fileName,
    mimeType,
    sizeBytes,
    hostFileId,
    role: oneOf(
      input?.role,
      ["evidence", "criteria"],
      "evidence",
    ),
    status,
    consent:
      status === "consented" ||
      status === "stored" ||
      status === "offered" ||
      status === "reviewed"
        ? {
            granted: true,
            version: text(input?.consent?.version, 80) || "local-v1",
            at: text(input?.consent?.at, 40) || now,
          }
        : null,
    retention: oneOf(
      input?.retention,
      ["evaluation", "request", "until_teacher_removes"],
      "until_teacher_removes",
    ),
    removal: null,
    createdAt: text(input?.createdAt, 40) || now,
    updatedAt: now,
  };
  const existing = domain.attachments.find((item) => item.id === id);
  if (existing) {
    return sameIdempotentEntity(
      existing,
      candidate,
      ["fileName", "mimeType", "sizeBytes", "hostFileId", "status"],
    )
      ? { ok: true, idempotent: true, domain, entity: clone(existing) }
      : {
          ok: false,
          code: "attachment_conflict",
          message: "El archivo ya existe con otros metadatos.",
          domain,
        };
  }
  const bounded = pushBounded(domain, "attachments", candidate);
  return bounded.ok
    ? { ...bounded, attachment: clone(candidate) }
    : bounded;
}

export function transitionAttachmentStatus(domain, attachmentId, nextStatus, details = {}) {
  const attachment = domain.attachments.find((item) => item.id === attachmentId);
  if (!attachment) {
    return { ok: false, code: "not_found", message: "Archivo no encontrado.", domain };
  }
  if (!ATTACHMENT_STATUSES.includes(nextStatus)) {
    return { ok: false, code: "invalid_input", message: "Estado de archivo no admitido.", domain };
  }
  if (attachment.status === nextStatus) {
    return { ok: true, idempotent: true, domain, attachment: clone(attachment) };
  }
  if (!ATTACHMENT_TRANSITIONS[attachment.status]?.includes(nextStatus)) {
    return {
      ok: false,
      code: "invalid_transition",
      message: `No se puede pasar de ${attachment.status} a ${nextStatus}.`,
      domain,
    };
  }
  const now = new Date().toISOString();
  const updated = {
    ...attachment,
    status: nextStatus,
    hostFileId: text(details.hostFileId, 240) || attachment.hostFileId,
    consent:
      nextStatus === "consented"
        ? {
            granted: true,
            version: text(details.consentVersion, 80) || "local-v1",
            at: now,
          }
        : attachment.consent,
    removal:
      nextStatus === "removed" ||
      (nextStatus === "error" && details.hostRemovalStatus !== undefined)
        ? {
            requestedAt: now,
            hostRemovalStatus: oneOf(
              details.hostRemovalStatus,
              ["not_attempted", "pending", "confirmed", "blocked", "unsupported"],
              "pending",
            ),
            referenceDeleted: details.referenceDeleted === true,
            taskCopiesMayRemain:
              details.taskCopiesMayRemain !== false,
          }
        : attachment.removal,
    updatedAt: now,
  };
  return {
    ok: true,
    domain: {
      ...domain,
      attachments: domain.attachments.map((item) =>
        item.id === attachmentId ? updated : item,
      ),
    },
    attachment: clone(updated),
  };
}

export function createEvidence(domain, input, options = {}) {
  const evaluationId = identifier(input?.evaluationId);
  const evaluation = domain.evaluations.find((item) => item.id === evaluationId);
  const rawAttachmentIds = Array.isArray(input?.attachmentIds)
    ? input.attachmentIds
    : [];
  const attachmentIds = identifierList(rawAttachmentIds, 50);
  if (!evaluation || attachmentIds.length === 0) {
    return {
      ok: false,
      code: "invalid_input",
      message: "La evidencia necesita evaluacion y archivos.",
      domain,
    };
  }
  if (
    rawAttachmentIds.length !== attachmentIds.length ||
    new Set(rawAttachmentIds).size !== rawAttachmentIds.length
  ) {
    return {
      ok: false,
      code: "invalid_input",
      message: "La evidencia contiene páginas inválidas, duplicadas o fuera del límite.",
      domain,
    };
  }
  if (input?.consent?.granted !== true) {
    return {
      ok: false,
      code: "consent_required",
      message: "La evidencia requiere consentimiento explicito.",
      domain,
    };
  }
  const attachments = attachmentIds.map(
    (id) => domain.attachments.find((item) => item.id === id),
  );
  if (
    attachments.some((item) => !item) ||
    attachments.some(
      (item) =>
        !["stored", "offered", "reviewed"].includes(item.status) ||
        item.role !== "evidence",
    )
  ) {
    return {
      ok: false,
      code: "attachment_not_ready",
      message: "Las páginas deben ser archivos de evidencia almacenados, no criterios.",
      domain,
    };
  }
  const id = identifier(input?.id) || idFactoryOf(options)("evidence");
  const deliveryId = identifier(input?.deliveryId) ||
    `delivery-${id}`;
  const deliveryLabel = text(input?.deliveryLabel, 120) ||
    `Trabajo ${String(domain.evidence.length + 1).padStart(2, "0")}`;
  const candidate = {
    id,
    evaluationId,
    deliveryId,
    attachmentIds,
    sourceKind: oneOf(
      input?.sourceKind,
      ["photograph", "scan", "document", "whiteboard", "other"],
      "photograph",
    ),
    sequence: integer(input?.sequence, 0, 1000, domain.evidence.length),
    status: oneOf(input?.status, EVIDENCE_STATUSES, "ready"),
    consent: {
      granted: true,
      version: text(input?.consent.version, 80) || "evaluation-v1",
      at: text(input?.consent.at, 40) || new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const existing = domain.evidence.find((item) => item.id === id);
  if (existing) {
    return sameIdempotentEntity(
      existing,
      candidate,
      ["evaluationId", "attachmentIds", "sourceKind", "sequence"],
    )
      ? { ok: true, idempotent: true, domain, entity: clone(existing) }
      : {
          ok: false,
          code: "evidence_conflict",
          message: "La evidencia ya existe con otro contenido.",
          domain,
        };
  }
  const bounded = pushBounded(domain, "evidence", candidate);
  if (!bounded.ok) return bounded;
  return {
    ...bounded,
    domain: {
      ...bounded.domain,
      evaluations: bounded.domain.evaluations.map((item) =>
        item.id === evaluationId
          ? {
              ...item,
              evidenceIds: [...new Set([...item.evidenceIds, id])],
              deliveries: (() => {
                const existing = (item.deliveries ?? []).find(
                  (delivery) => delivery.id === deliveryId,
                );
                if (!existing) {
                  return [
                    ...(item.deliveries ?? []),
                    {
                      id: deliveryId,
                      label: deliveryLabel,
                      pageEvidenceIds: [id],
                      state: "ready",
                      groupingSource: "teacher",
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    },
                  ];
                }
                return (item.deliveries ?? []).map((delivery) =>
                  delivery.id === deliveryId
                    ? {
                        ...delivery,
                        label: deliveryLabel || delivery.label,
                        pageEvidenceIds: [
                          ...new Set([...delivery.pageEvidenceIds, id]),
                        ],
                        updatedAt: new Date().toISOString(),
                      }
                    : delivery,
                );
              })(),
              updatedAt: new Date().toISOString(),
            }
          : item,
      ),
    },
    evidence: clone(candidate),
  };
}

export function createEvaluationResult(domain, input, options = {}) {
  const evaluationId = identifier(input?.evaluationId);
  const evaluation = domain.evaluations.find((item) => item.id === evaluationId);
  const evidenceIds = identifierList(input?.evidenceIds, 100);
  if (!evaluation || evidenceIds.length === 0) {
    return {
      ok: false,
      code: "invalid_input",
      message: "El resultado necesita evaluacion y evidencias.",
      domain,
    };
  }
  const evidence = evidenceIds.map(
    (id) => domain.evidence.find((item) => item.id === id),
  );
  if (
    evidence.some((item) => !item) ||
    evidence.some((item) => item.evaluationId !== evaluationId)
  ) {
    return {
      ok: false,
      code: "evaluation_mismatch",
      message: "Todas las evidencias deben pertenecer a la misma evaluacion.",
      domain,
    };
  }
  const evidenceDeliveries = new Set(
    evidence.map((item) => item.deliveryId).filter(Boolean),
  );
  const deliveryId = identifier(input?.deliveryId) ||
    (evidenceDeliveries.size === 1 ? [...evidenceDeliveries][0] : null);
  if (
    !deliveryId ||
    evidenceDeliveries.size !== 1 ||
    evidence.some((item) => item.deliveryId !== deliveryId)
  ) {
    return {
      ok: false,
      code: "delivery_mismatch",
      message: "Cada resultado debe corresponder a una sola entrega.",
      domain,
    };
  }
  const requestId = input?.requestId == null ? null : identifier(input.requestId);
  if (
    (input?.requestId != null && !requestId) ||
    (requestId &&
      !domain.requests.some((item) => item.requestId === requestId))
  ) {
    return { ok: false, code: "not_found", message: "La solicitud del resultado no existe.", domain };
  }
  const maxScore = finiteNumber(input?.maxScore, 0, 10_000, 100);
  const provisionalScore = finiteNumber(
    input?.provisionalScore,
    0,
    maxScore,
    null,
  );
  if (
    input?.provisionalScore !== null &&
    input?.provisionalScore !== undefined &&
    provisionalScore === null
  ) {
    return { ok: false, code: "invalid_input", message: "La puntuacion provisional no es valida.", domain };
  }
  const id = identifier(input?.id) || idFactoryOf(options)("result");
  const candidate = {
    id,
    evaluationId,
    deliveryId,
    requestId,
    evidenceIds,
    transcribedText: text(input?.transcribedText, 100_000),
    items: cloneJsonList(input?.items, 100),
    procedures: cloneJsonList(input?.procedures, 100),
    ambiguousSegments: cloneJsonList(input?.ambiguousSegments, 100),
    criteriaScores: cloneJsonList(input?.criteriaScores, 50),
    provisionalScore,
    maxScore,
    errors: cloneJsonList(input?.errors, 100),
    feedback: text(input?.feedback, 10_000),
    reviewState: oneOf(
      input?.reviewState,
      RESULT_REVIEW_STATES,
      "provisional",
    ),
    teacherCorrections: cloneJsonList(input?.teacherCorrections, 100),
    aggregates: cloneJsonObject(input?.aggregates) ?? {},
    isOfficialGrade: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const existing = domain.evaluationResults.find((item) => item.id === id);
  if (existing) {
    return sameIdempotentEntity(
      existing,
      candidate,
      [
        "evaluationId",
        "deliveryId",
        "requestId",
        "evidenceIds",
        "transcribedText",
        "items",
        "procedures",
        "ambiguousSegments",
        "criteriaScores",
        "provisionalScore",
        "errors",
        "feedback",
      ],
    )
      ? { ok: true, idempotent: true, domain, entity: clone(existing) }
      : {
          ok: false,
          code: "result_conflict",
          message: "El resultado ya existe con otro contenido.",
          domain,
        };
  }
  const bounded = pushBounded(domain, "evaluationResults", candidate);
  if (!bounded.ok) return bounded;
  return {
    ...bounded,
    domain: {
      ...bounded.domain,
      evaluations: bounded.domain.evaluations.map((item) =>
        item.id === evaluationId
          ? { ...item, resultIds: [...new Set([...item.resultIds, id])] }
          : item,
      ),
    },
    result: clone(candidate),
  };
}

export function reviewEvaluationResult(domain, resultId, input = {}) {
  const result = domain.evaluationResults.find((item) => item.id === resultId);
  if (!result) {
    return { ok: false, code: "not_found", message: "Resultado no encontrado.", domain };
  }
  const reviewState = oneOf(input.reviewState, RESULT_REVIEW_STATES);
  if (!reviewState) {
    return { ok: false, code: "invalid_input", message: "Estado de revision no admitido.", domain };
  }
  if (reviewState === "approved" && result.reviewState !== "reviewed") {
    return {
      ok: false,
      code: "invalid_transition",
      message: "El resultado debe revisarse antes de aprobarse.",
      domain,
    };
  }
  const reviewedItems = input.items === undefined
    ? result.items
    : cloneJsonList(input.items, 100);
  const pendingItems = reviewedItems.filter((item) => (
    ["needs_review", "illegible", "not_evaluated"].includes(item.status) ||
    (
      Number(item.maxScore) > 0 &&
      !Number.isFinite(item.awardedScore)
    )
  )).length;
  if (reviewState === "approved" && pendingItems > 0) {
    return {
      ok: false,
      code: "pending_review_items",
      message: "No se puede aprobar mientras existan reactivos pendientes.",
      domain,
    };
  }
  const provisionalScore = input.provisionalScore === undefined
    ? result.provisionalScore
    : finiteNumber(input.provisionalScore, 0, result.maxScore, null);
  if (
    input.provisionalScore !== undefined &&
    input.provisionalScore !== null &&
    provisionalScore === null
  ) {
    return { ok: false, code: "invalid_input", message: "La puntuacion corregida no es valida.", domain };
  }
  const updated = {
    ...result,
    reviewState,
    items: reviewedItems,
    teacherCorrections: input.teacherCorrections === undefined
      ? result.teacherCorrections
      : cloneJsonList(input.teacherCorrections, 100),
    provisionalScore,
    pendingItems,
    coverage: input.coverage === undefined
      ? result.coverage ?? null
      : input.coverage,
    teacherApproved: reviewState === "approved",
    reviewedAt: new Date().toISOString(),
    approvedAt: reviewState === "approved"
      ? new Date().toISOString()
      : result.approvedAt ?? null,
    approvalSource: reviewState === "approved" ? "local_ui" : null,
    updatedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    domain: {
      ...domain,
      evaluationResults: domain.evaluationResults.map((item) =>
        item.id === resultId ? updated : item,
      ),
    },
    result: clone(updated),
  };
}

export function markMaterial(domain, input, options = {}) {
  const activity = domain.activities.find((item) => item.id === input?.activityId);
  if (!activity) return { ok: false, code: "not_found", message: "Actividad no encontrada.", domain };
  const kind = [
    "activity",
    "worksheet",
    "key",
    "plan",
    "evaluation_plan",
  ].includes(input.kind)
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
  if (domain.schemaVersion !== R6_SCHEMA_VERSION) errors.push("schemaVersion");
  for (const collection of Object.keys(COLLECTION_LIMITS)) {
    if (!Array.isArray(domain[collection])) errors.push(collection);
    else if (domain[collection].length > COLLECTION_LIMITS[collection]) errors.push(`${collection}.limit`);
  }
  if (!isRecord(domain.profile)) errors.push("profile");
  if (
    !Array.isArray(domain.profile?.levels) ||
    domain.profile.levels.some((level) => !EDUCATION_LEVELS.includes(level))
  ) {
    errors.push("profile.levels");
  }
  if (!ORGANIZATION_MODES.includes(domain.profile?.organizationMode)) {
    errors.push("profile.organizationMode");
  }
  const subjectIds = new Set(domain.subjects.map((item) => item.id));
  const groupIds = new Set(domain.groups.map((item) => item.id));
  const activeLinks = new Set();
  for (const link of Array.isArray(domain.academicLinks) ? domain.academicLinks : []) {
    if (
      !isRecord(link) ||
      !subjectIds.has(link.subjectId) ||
      !groupIds.has(link.groupId) ||
      !ACADEMIC_LINK_STATES.includes(link.state)
    ) {
      errors.push(`academicLinks.${link?.id ?? "invalid"}`);
      continue;
    }
    const key = `${link.subjectId}\u0000${link.groupId}`;
    if (link.state === "active") {
      if (activeLinks.has(key)) {
        errors.push(`academicLinks.${link.id}.duplicate`);
      }
      activeLinks.add(key);
    }
  }
  const requestIds = new Set(
    Array.isArray(domain.requests)
      ? domain.requests.map((item) => item.requestId)
      : [],
  );
  const activityIds = new Set(
    Array.isArray(domain.activities)
      ? domain.activities.map((item) => item.id)
      : [],
  );
  const evaluationIds = new Set(
    Array.isArray(domain.evaluations)
      ? domain.evaluations.map((item) => item.id)
      : [],
  );
  const evidenceById = new Map(
    Array.isArray(domain.evidence)
      ? domain.evidence.map((item) => [item.id, item])
      : [],
  );
  const attachmentIds = new Set(
    Array.isArray(domain.attachments)
      ? domain.attachments.map((item) => item.id)
      : [],
  );
  for (const request of Array.isArray(domain.requests) ? domain.requests : []) {
    if (typeof request.objective !== "string") errors.push(`request.${request.requestId}.objective`);
    if (typeof request.includeActivity !== "boolean") errors.push(`request.${request.requestId}.includeActivity`);
    if (request.level !== null && !EDUCATION_LEVELS.includes(request.level)) {
      errors.push(`request.${request.requestId}.level`);
    }
    if (request.requestId && request.parentRequestId && !requestIds.has(request.parentRequestId)) {
      errors.push(`request.${request.requestId}.parentRequestId`);
    }
    if (request.activityId && !activityIds.has(request.activityId)) {
      errors.push(`request.${request.requestId}.activityId`);
    }
  }
  for (const evidence of Array.isArray(domain.evidence) ? domain.evidence : []) {
    if (!evaluationIds.has(evidence.evaluationId)) {
      errors.push(`evidence.${evidence.id}.evaluationId`);
    }
    if (
      !Array.isArray(evidence.attachmentIds) ||
      evidence.attachmentIds.some((id) => !attachmentIds.has(id))
    ) {
      errors.push(`evidence.${evidence.id}.attachmentIds`);
    }
  }
  for (const evaluation of Array.isArray(domain.evaluations) ? domain.evaluations : []) {
    const deliveryIds = new Set();
    for (const delivery of Array.isArray(evaluation.deliveries) ? evaluation.deliveries : []) {
      if (
        !isRecord(delivery) ||
        !identifier(delivery.id) ||
        deliveryIds.has(delivery.id) ||
        !Array.isArray(delivery.pageEvidenceIds) ||
        delivery.pageEvidenceIds.some(
          (id) => evidenceById.get(id)?.evaluationId !== evaluation.id,
        )
      ) {
        errors.push(`evaluation.${evaluation.id}.deliveries`);
        break;
      }
      deliveryIds.add(delivery.id);
    }
  }
  for (const result of Array.isArray(domain.evaluationResults) ? domain.evaluationResults : []) {
    if (!evaluationIds.has(result.evaluationId)) {
      errors.push(`result.${result.id}.evaluationId`);
    }
    if (
      !Array.isArray(result.evidenceIds) ||
      result.evidenceIds.some(
        (id) => evidenceById.get(id)?.evaluationId !== result.evaluationId,
      )
    ) {
      errors.push(`result.${result.id}.evidenceIds`);
    }
    if (result.requestId && !requestIds.has(result.requestId)) {
      errors.push(`result.${result.id}.requestId`);
    }
  }
  if (domain.activeRequestId !== null && !domain.requests.some((item) => item.requestId === domain.activeRequestId)) {
    errors.push("activeRequestId");
  }
  return { valid: errors.length === 0, errors };
}

