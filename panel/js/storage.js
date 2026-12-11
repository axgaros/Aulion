export const STORAGE_KEY = "aulion.p0";
export const RECOVERY_KEY = "aulion.p0.recovery";

function getDefaultClient() {
  const client = globalThis.deska;

  if (!client) {
    throw new Error("Deska SDK is not available");
  }

  return client;
}

function assertClient(client) {
  if (
    !client ||
    !client.storage ||
    typeof client.storage.get !== "function" ||
    typeof client.storage.set !== "function"
  ) {
    throw new TypeError(
      "Deska client must provide storage.get(key) and storage.set(key, value)",
    );
  }
}

export function createStorageApi(client = getDefaultClient()) {
  assertClient(client);

  let writeTail = Promise.resolve();

  async function loadState() {
    const state = await client.storage.get(STORAGE_KEY);
    return state ?? null;
  }

  async function saveState(state) {
    if (state === undefined) {
      throw new TypeError("state must not be undefined");
    }

    await client.storage.set(STORAGE_KEY, state);
  }

  async function loadRecovery() {
    return client.storage.get(RECOVERY_KEY);
  }

  async function saveRecovery(value) {
    if (value === undefined) {
      throw new TypeError("recovery value must not be undefined");
    }

    await client.storage.set(RECOVERY_KEY, value);
  }

  function withWriteQueue(task) {
    if (typeof task !== "function") {
      throw new TypeError("task must be a function");
    }

    const run = writeTail.then(() => task());
    writeTail = run.then(
      () => undefined,
      () => undefined,
    );

    return run;
  }

  return Object.freeze({
    loadState,
    saveState,
    loadRecovery,
    saveRecovery,
    withWriteQueue,
  });
}

let defaultStorage = null;

function getDefaultStorage() {
  if (defaultStorage === null) {
    defaultStorage = createStorageApi(getDefaultClient());
  }

  return defaultStorage;
}

export function loadState() {
  return getDefaultStorage().loadState();
}

export function saveState(state) {
  return getDefaultStorage().saveState(state);
}

export function withWriteQueue(task) {
  return getDefaultStorage().withWriteQueue(task);
}
