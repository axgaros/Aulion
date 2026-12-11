export const STORAGE_KEY = "aulion.p0";
export const RECOVERY_KEY = "aulion.p0.recovery";
const DEFAULT_WRITE_TIMEOUT_MS = 2000;
const DEFAULT_CONFIRM_TIMEOUT_MS = 3000;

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

function withTimeout(promise, timeoutMs, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(
        Object.assign(
          new Error(`${label} did not settle within ${timeoutMs} ms`),
          { code: "internal_error" },
        ),
      );
    }, timeoutMs);
  });

  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
  });
}

function sameStoredValue(left, right) {
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
}

export function createStorageApi(client = getDefaultClient(), options = {}) {
  assertClient(client);

  let writeTail = Promise.resolve();
  const writeTimeoutMs =
    Number.isInteger(options.writeTimeoutMs) && options.writeTimeoutMs > 0
      ? options.writeTimeoutMs
      : DEFAULT_WRITE_TIMEOUT_MS;
  const confirmTimeoutMs =
    Number.isInteger(options.confirmTimeoutMs) && options.confirmTimeoutMs > 0
      ? options.confirmTimeoutMs
      : DEFAULT_CONFIRM_TIMEOUT_MS;

  async function loadState() {
    const state = await client.storage.get(STORAGE_KEY);
    return state ?? null;
  }

  async function saveState(state) {
    if (state === undefined) {
      throw new TypeError("state must not be undefined");
    }

    const write = client.storage.set(STORAGE_KEY, state);
    try {
      await withTimeout(write, writeTimeoutMs, "storage.set");
      return;
    } catch (error) {
      if (error?.message?.startsWith("storage.set did not settle")) {
        const observed = await withTimeout(
          client.storage.get(STORAGE_KEY),
          confirmTimeoutMs,
          "storage.get confirmation",
        );
        if (sameStoredValue(observed, state)) {
          return;
        }
      }
      throw error;
    }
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
