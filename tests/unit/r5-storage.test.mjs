import assert from "node:assert/strict";
import test from "node:test";

import {
  RECOVERY_KEY,
  SNAPSHOT_SCHEMA_VERSION,
  SNAPSHOT_LIMITS,
  STORAGE_KEY,
  createEmptySnapshot,
  createStorageApi,
  validateSnapshot,
} from "../../panel/js/storage.js";

function clone(value) {
  return structuredClone(value);
}

function createClient(initial = {}) {
  const values = new Map(Object.entries(clone(initial)));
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

function makeRequest(overrides = {}) {
  return {
    requestId: "request-1",
    contextId: "context-1",
    workflow: "lesson_activity",
    topic: "Fracciones equivalentes",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel"],
    preferences: ["ficha"],
    reference: {
      id: "aulion-sep-f5-q5-fracciones-equivalentes",
      pdaText: "Comparar fracciones equivalentes.",
      locator: "Fase 5, p. 49",
      sha256: "abc",
    },
    revision: "r0",
    parentRequestId: null,
    classId: null,
    activityId: null,
    requestText: "Prepara una clase de fracciones.",
    confirmed: true,
    createdAt: "2026-12-11T12:00:00.000Z",
    errors: [],
    warnings: [],
    attempts: [],
    ...overrides,
  };
}

function makeSnapshot(overrides = {}) {
  return {
    ...createEmptySnapshot(),
    requests: [makeRequest()],
    activeRequestId: "request-1",
    ...overrides,
  };
}

function makeLegacyState() {
  return {
    stateVersion: 1,
    requestId: "D0-SYN-F5-FRAC-001",
    contextId: "D0-SYN-CONTEXT-001",
    workflow: "lesson_activity",
    revision: "r2",
    state: "EXPORTED",
    approvedRevision: "r2",
    exportedRevision: "r2",
    context: {
      requestId: "D0-SYN-F5-FRAC-001",
      contextId: "D0-SYN-CONTEXT-001",
      workflow: "lesson_activity",
      topic: "Fracciones equivalentes",
      phase: 5,
      grade: 5,
      field: "Saberes y Pensamiento Científico",
      durationMinutes: 30,
      resources: ["papel", "proyector"],
      preferences: ["ficha imprimible"],
      revision: "r1",
      reference: {
        id: "aulion-sep-f5-q5-fracciones-equivalentes",
        pdaText: "Comparar fracciones equivalentes.",
        locator: "Fase 5, p. 49",
        sha256: "abc",
      },
    },
    attempts: [
      {
        attemptId: "legacy-attempt-1",
        revision: "r1",
        state: "VALIDATED",
        proposal: {
          title: "Actividad legada",
          objective: "Comparar fracciones.",
          referenceId: "aulion-sep-f5-q5-fracciones-equivalentes",
        },
        errors: [],
        warnings: [],
      },
      {
        attemptId: "legacy-attempt-2",
        revision: "r2",
        state: "EXPORTED",
        proposal: {
          title: "Actividad legada exportada",
          objective: "Comparar fracciones.",
          referenceId: "aulion-sep-f5-q5-fracciones-equivalentes",
        },
        errors: [],
        warnings: [],
      },
    ],
  };
}

test("R5 inicializa un snapshot v2 visible cuando no existe estado previo", async () => {
  const client = createClient();
  const storage = createStorageApi(client, { legacyCompatibility: false });

  const snapshot = await storage.loadState();

  assert.equal(snapshot.schemaVersion, SNAPSHOT_SCHEMA_VERSION);
  assert.deepEqual(snapshot, createEmptySnapshot());
  assert.deepEqual(client.value(STORAGE_KEY), snapshot);
  assert.deepEqual(
    client.calls.filter((call) => call.operation === "set").map((call) => call.key),
    [STORAGE_KEY],
  );
});

test("R5 migra stateVersion 1 a v2 y conserva el original y su evidencia", async () => {
  const legacy = makeLegacyState();
  const client = createClient({ [STORAGE_KEY]: legacy });
  const storage = createStorageApi(client, {
    legacyCompatibility: false,
    now: () => "2026-12-11T16:00:00.000Z",
  });

  const snapshot = await storage.loadState();
  const recovery = client.value(RECOVERY_KEY);

  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(snapshot.profile.origin, "legacy");
  assert.equal(snapshot.profile.confirmed, false);
  assert.equal(snapshot.activeRequestId, legacy.requestId);
  assert.equal(snapshot.requests.length, 1);
  assert.equal(snapshot.requests[0].readOnly, true);
  assert.equal(snapshot.requests[0].confirmed, false);
  assert.equal(snapshot.requests[0].revision, "r0");
  assert.equal(snapshot.requests[0].acceptsAgentResponses, false);
  assert.equal(snapshot.requests[0].attempts.length, 2);
  assert.equal(snapshot.requests[0].legacyEvidence.approvedRevision, "r2");
  assert.equal(snapshot.requests[0].legacyEvidence.exportedRevision, "r2");
  assert.equal(snapshot.revisions.length, 2);
  assert.equal(snapshot.activities.length, 1);
  assert.equal(recovery.reason, "legacy_migration");
  assert.deepEqual(recovery.previous, legacy);
  assert.equal(recovery.entries.length, 1);
  assert.deepEqual(client.value(STORAGE_KEY), snapshot);

  const writesBeforeReload = client.calls.filter(
    (call) => call.operation === "set",
  ).length;
  const reloaded = await storage.loadState();
  const writesAfterReload = client.calls.filter(
    (call) => call.operation === "set",
  ).length;

  assert.deepEqual(reloaded, snapshot);
  assert.equal(writesAfterReload, writesBeforeReload);
});

test("R5 archiva un snapshot v2 inválido y acumula sin perder recovery previo", async () => {
  const existingRecovery = {
    reason: "older_recovery",
    previous: { marker: "older" },
    entries: [{ reason: "older_recovery" }],
  };
  const invalid = {
    schemaVersion: 2,
    profile: null,
    subjects: [],
    groups: [],
    units: [],
    classes: [],
    activities: [],
    materials: [],
    revisions: [],
    requests: "not-an-array",
    activeRequestId: null,
    exportRecords: [],
  };
  const client = createClient({
    [STORAGE_KEY]: invalid,
    [RECOVERY_KEY]: existingRecovery,
  });
  const storage = createStorageApi(client, { legacyCompatibility: false });

  const snapshot = await storage.loadState();
  const recovery = client.value(RECOVERY_KEY);

  assert.deepEqual(snapshot, createEmptySnapshot());
  assert.equal(recovery.reason, "invalid_snapshot");
  assert.deepEqual(recovery.previous, invalid);
  assert.equal(recovery.entries.length, 2);
  assert.equal(recovery.entries[0].reason, "older_recovery");
  assert.equal(recovery.entries[1].reason, "invalid_snapshot");
  assert.deepEqual(client.value(STORAGE_KEY), createEmptySnapshot());
});

test("R5 no reemplaza un estado inválido si recovery no puede leerse", async () => {
  const invalid = {
    schemaVersion: 2,
    profile: null,
    subjects: [],
    groups: [],
    units: [],
    classes: [],
    activities: [],
    materials: [],
    revisions: [],
    requests: "not-an-array",
    activeRequestId: null,
    exportRecords: [],
  };
  const writes = [];
  const client = {
    storage: {
      async get(key) {
        if (key === STORAGE_KEY) {
          return clone(invalid);
        }
        assert.equal(key, RECOVERY_KEY);
        return new Promise(() => {});
      },
      async set(key, value) {
        writes.push({ key, value: clone(value) });
      },
    },
  };
  const storage = createStorageApi(client, {
    legacyCompatibility: false,
    writeTimeoutMs: 10,
    confirmTimeoutMs: 10,
  });

  await assert.rejects(
    storage.loadState(),
    /storage\.get recovery did not settle within 10 ms/,
  );
  assert.deepEqual(writes, []);
});

test("R5 valida límites de solicitudes, intentos y ausencia de blobs", () => {
  const requests = Array.from(
    { length: SNAPSHOT_LIMITS.requests + 1 },
    (_, index) => makeRequest({ requestId: `request-${index + 1}` }),
  );
  const tooManyRequests = makeSnapshot({
    requests,
    activeRequestId: "request-1",
  });

  assert.equal(validateSnapshot(tooManyRequests).ok, false);
  assert.equal(
    validateSnapshot(tooManyRequests).errors.some(
      (error) => error.code === "limit_exceeded",
    ),
    true,
  );

  const tooManyAttempts = makeSnapshot({
    requests: [makeRequest({
      attempts: Array.from(
        { length: SNAPSHOT_LIMITS.attemptsPerRequest + 1 },
        (_, index) => ({
          attemptId: `attempt-${index + 1}`,
          revision: `r${index + 1}`,
          state: "VALIDATED",
          proposal: {},
          errors: [],
          warnings: [],
        }),
      ),
    })],
  });

  assert.equal(validateSnapshot(tooManyAttempts).ok, false);

  const blobSnapshot = makeSnapshot({
    profile: {
      id: "profile-1",
      grade: 5,
      phase: 5,
      field: "Saberes",
      defaultMinutes: 30,
      resources: [new Blob(["x"], { type: "image/png" })],
      preferences: [],
      origin: "teacher",
      confirmed: true,
    },
  });
  const blobValidation = validateSnapshot(blobSnapshot);

  assert.equal(blobValidation.ok, false);
  assert.equal(
    blobValidation.errors.some((error) => error.code === "blob_not_allowed"),
    true,
  );

  const badLedger = makeSnapshot({
    exportRecords: [{
      requestId: "request-1",
      revision: "r1",
      kind: "unknown",
      state: "saved",
      createdAt: "2026-12-11T12:00:00.000Z",
    }],
  });
  assert.equal(validateSnapshot(badLedger).ok, false);
});

test("R5 rechaza una escritura v2 inválida antes de tocar storage", async () => {
  const client = createClient();
  const storage = createStorageApi(client, { legacyCompatibility: false });
  const invalid = makeSnapshot({ requests: [null] });

  await assert.rejects(
    storage.saveState(invalid),
    (error) => error.code === "invalid_input",
  );
  assert.equal(
    client.calls.some(
      (call) => call.operation === "set" && call.key === STORAGE_KEY,
    ),
    false,
  );
});

test("R5 serializa commits y rechaza baseRevision obsoleta sin pisar el actual", async () => {
  const client = createClient({ [STORAGE_KEY]: makeSnapshot() });
  const storage = createStorageApi(client, { legacyCompatibility: false });

  const first = await storage.commitState(
    (current) => {
      current.requests[0].revision = "r1";
      current.requests[0].topic = "Primera escritura";
      return current;
    },
    { requestId: "request-1", expectedRevision: "r0" },
  );

  assert.equal(first.requests[0].revision, "r1");

  await assert.rejects(
    storage.commitState(
      (current) => {
        current.requests[0].revision = "r2";
        current.requests[0].topic = "Escritura obsoleta";
        return current;
      },
      { requestId: "request-1", expectedRevision: "r0" },
    ),
    (error) => error.code === "stale_revision",
  );

  const stored = client.value(STORAGE_KEY);
  assert.equal(stored.requests[0].revision, "r1");
  assert.equal(stored.requests[0].topic, "Primera escritura");
});

test("saveState acepta control de revisión explícito y rechaza una base vieja", async () => {
  const initial = makeSnapshot();
  const client = createClient({ [STORAGE_KEY]: initial });
  const storage = createStorageApi(client, { legacyCompatibility: false });
  const next = makeSnapshot();
  next.requests[0].revision = "r1";
  next.requests[0].topic = "Escritura protegida";

  await storage.saveState(next, {
    requestId: "request-1",
    expectedRevision: "r0",
  });
  assert.deepEqual(client.value(STORAGE_KEY), next);

  await assert.rejects(
    storage.saveState(makeSnapshot(), {
      requestId: "request-1",
      expectedRevision: "r0",
    }),
    (error) => error.code === "stale_revision",
  );
  assert.deepEqual(client.value(STORAGE_KEY), next);
});

test("R5 conserva una escritura durable aunque storage.set no resuelva", async () => {
  let stored = null;
  const client = {
    storage: {
      async get(key) {
        assert.equal(key, STORAGE_KEY);
        return stored;
      },
      async set(key, value) {
        assert.equal(key, STORAGE_KEY);
        stored = clone(value);
        return new Promise(() => {});
      },
    },
  };
  const storage = createStorageApi(client, {
    legacyCompatibility: false,
    writeTimeoutMs: 10,
    confirmTimeoutMs: 20,
  });
  const snapshot = makeSnapshot();

  await storage.saveState(snapshot);

  assert.deepEqual(stored, snapshot);
});
