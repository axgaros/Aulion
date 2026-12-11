import { FILE_STATES, transitionEvidence } from "./evaluation-engine.js";

export const DEFAULT_FILE_TYPES = Object.freeze([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const DEFAULT_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const DEFAULT_MAX_FILES = 10;

let localSequence = 0;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value, limit = 500) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function createLocalId() {
  if (globalThis.crypto?.randomUUID) {
    return `evidence-${globalThis.crypto.randomUUID()}`;
  }
  localSequence += 1;
  return `evidence-${Date.now().toString(36)}-${localSequence.toString(36)}`;
}

function fileSize(file) {
  return Number.isFinite(file?.size) ? Math.max(0, Number(file.size)) : 0;
}

function fileName(file) {
  return text(file?.name, 180) || "evidencia";
}

function fileType(file) {
  return text(file?.type, 100).toLowerCase();
}

function validateFile(file, config) {
  if (
    file === null ||
    typeof file !== "object" ||
    typeof file.arrayBuffer !== "function"
  ) {
    return { ok: false, message: "El archivo seleccionado no es válido." };
  }
  if (!config.allowedTypes.includes(fileType(file))) {
    return {
      ok: false,
      message: `Formato no admitido. Usa ${config.allowedTypes.join(", ")}.`,
    };
  }
  if (fileSize(file) <= 0) {
    return { ok: false, message: "El archivo está vacío." };
  }
  if (fileSize(file) > config.maxBytes) {
    return {
      ok: false,
      message: `El archivo supera ${Math.floor(config.maxBytes / 1024 / 1024)} MB.`,
    };
  }
  return { ok: true };
}

function publicRecord(item) {
  return {
    id: item.id,
    evaluationId: item.evaluationId,
    fileId: item.fileId,
    name: item.name,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    state: item.state,
    consent: clone(item.consent),
    createdAt: item.createdAt,
    removedAt: item.removedAt,
  };
}

export function createFileLifecycle(options = {}) {
  if (
    options.putFile !== undefined &&
    typeof options.putFile !== "function"
  ) {
    throw new TypeError("putFile must be a function");
  }
  if (
    options.removeFile !== undefined &&
    typeof options.removeFile !== "function"
  ) {
    throw new TypeError("removeFile must be a function");
  }

  const config = {
    allowedTypes: Array.isArray(options.allowedTypes)
      ? options.allowedTypes.map((item) => text(item, 100).toLowerCase()).filter(Boolean)
      : DEFAULT_FILE_TYPES,
    maxBytes:
      Number.isInteger(options.maxBytes) && options.maxBytes > 0
        ? options.maxBytes
        : DEFAULT_MAX_FILE_BYTES,
    maxFiles:
      Number.isInteger(options.maxFiles) && options.maxFiles > 0
        ? Math.min(options.maxFiles, DEFAULT_MAX_FILES)
        : DEFAULT_MAX_FILES,
    putFile: options.putFile,
    removeFile: options.removeFile,
    now: typeof options.now === "function"
      ? options.now
      : () => new Date().toISOString(),
  };
  let entries = [];

  function getEntry(entryId) {
    return entries.find((entry) => entry.id === entryId) ?? null;
  }

  async function addFiles(files, context = {}) {
    const incoming = Array.isArray(files) ? files : [files];
    if (incoming.length === 0) {
      return { ok: false, code: "invalid_input", message: "No se seleccionó ningún archivo." };
    }
    if (entries.length + incoming.length > config.maxFiles) {
      return {
        ok: false,
        code: "limit_exceeded",
        message: `Puedes adjuntar como máximo ${config.maxFiles} archivos.`,
      };
    }

    const accepted = [];
    for (const file of incoming) {
      const validation = validateFile(file, config);
      if (!validation.ok) {
        return {
          ok: false,
          code: "invalid_file",
          message: validation.message,
        };
      }
      accepted.push({
        id: createLocalId(),
        evaluationId: text(context.evaluationId, 80) || null,
        requestId: text(context.requestId, 80) || null,
        fileId: null,
        name: fileName(file),
        mimeType: fileType(file),
        sizeBytes: fileSize(file),
        state: "validated",
        consent: { granted: false, scope: "", grantedAt: null },
        createdAt: config.now(),
        removedAt: null,
        blob: file,
      });
    }

    entries = [...entries, ...accepted];
    return {
      ok: true,
      added: accepted.map((entry) => entry.id),
      entries: entries.map(publicRecord),
    };
  }

  function setConsent(entryIds, scope = "evaluación local") {
    const ids = Array.isArray(entryIds)
      ? new Set(entryIds.map((item) => text(item, 80)).filter(Boolean))
      : null;
    if (ids && ids.size === 0) {
      return { ok: false, code: "invalid_input", message: "No hay archivos seleccionados." };
    }
    const targets = entries.filter((entry) => !ids || ids.has(entry.id));
    if (targets.length === 0) {
      return { ok: false, code: "not_found", message: "No se encontraron evidencias." };
    }
    entries = entries.map((entry) => {
      if (!targets.some((target) => target.id === entry.id)) return entry;
      const transition = transitionEvidence(entry, "consented", {
        consentGranted: true,
        scope,
        now: config.now(),
      });
      return transition.ok ? { ...transition.evidence, blob: entry.blob } : entry;
    });
    return { ok: true, entries: entries.map(publicRecord) };
  }

  async function storeConsented(entryIds = null) {
    if (typeof config.putFile !== "function") {
      return {
        ok: false,
        code: "unsupported",
        message: "El host no ofrece files.put.",
      };
    }
    const ids = Array.isArray(entryIds)
      ? new Set(entryIds.map((item) => text(item, 80)).filter(Boolean))
      : null;
    const targets = entries.filter(
      (entry) =>
        entry.state === "consented" &&
        entry.blob &&
        (!ids || ids.has(entry.id)),
    );
    if (targets.length === 0) {
      return {
        ok: false,
        code: "consent_required",
        message: "No hay archivos consentidos pendientes de envío.",
      };
    }

    const storedIds = [];
    for (const target of targets) {
      try {
        const fileId = text(await config.putFile(target.blob), 120);
        if (!fileId) {
          throw new Error("files.put no devolvió un identificador.");
        }
        const transition = transitionEvidence(target, "stored", {
          consentGranted: true,
          now: config.now(),
        });
        if (!transition.ok) throw new Error(transition.message);
        entries = entries.map((entry) =>
          entry.id === target.id
            ? {
                ...transition.evidence,
                fileId,
                blob: null,
              }
            : entry,
        );
        storedIds.push(target.id);
      } catch (error) {
        return {
          ok: false,
          code: "storage_failed",
          message: `No se pudo almacenar ${target.name}: ${error.message}`,
          storedIds,
        };
      }
    }
    return { ok: true, storedIds, entries: entries.map(publicRecord) };
  }

  function markOffered(entryIds) {
    const ids = new Set(
      (Array.isArray(entryIds) ? entryIds : [entryIds])
        .map((item) => text(item, 80))
        .filter(Boolean),
    );
    if (ids.size === 0) {
      return { ok: false, code: "invalid_input", message: "No hay evidencias para ofrecer." };
    }
    let failed = null;
    entries = entries.map((entry) => {
      if (!ids.has(entry.id) || failed) return entry;
      const transition = transitionEvidence(entry, "offered", { now: config.now() });
      if (!transition.ok) {
        failed = transition;
        return entry;
      }
      return { ...transition.evidence, blob: entry.blob };
    });
    return failed ?? { ok: true, entries: entries.map(publicRecord) };
  }

  function markReviewed(entryIds) {
    const ids = new Set(
      (Array.isArray(entryIds) ? entryIds : [entryIds])
        .map((item) => text(item, 80))
        .filter(Boolean),
    );
    entries = entries.map((entry) => {
      if (!ids.has(entry.id)) return entry;
      const transition = transitionEvidence(entry, "reviewed", { now: config.now() });
      return transition.ok
        ? { ...transition.evidence, blob: entry.blob }
        : entry;
    });
    return { ok: true, entries: entries.map(publicRecord) };
  }

  async function removeEntry(entryOrId) {
    const entryId =
      typeof entryOrId === "string" ? text(entryOrId, 80) : text(entryOrId?.id, 80);
    const entry = getEntry(entryId);
    if (!entry) {
      return { ok: false, code: "not_found", message: "La evidencia no existe." };
    }
    if (entry.state === "removed") {
      return { ok: true, idempotent: true, entry: publicRecord(entry) };
    }

    if (entry.fileId) {
      if (typeof config.removeFile !== "function") {
        return {
          ok: false,
          code: "unsupported",
          message: "El host no ofrece files.remove; la referencia se conserva.",
        };
      }
      try {
        const removed = await config.removeFile(entry.fileId);
        if (removed !== true) {
          return {
            ok: false,
            code: "host_remove_failed",
            message: "El host no confirmó la eliminación del archivo.",
          };
        }
      } catch (error) {
        return {
          ok: false,
          code: "host_remove_failed",
          message: `El host no pudo eliminar el archivo: ${error.message}`,
        };
      }
    }

    const transition = transitionEvidence(entry, "removed", {
      hostRemoveConfirmed: true,
      now: config.now(),
    });
    if (!transition.ok) return transition;
    entries = entries.map((candidate) =>
      candidate.id === entry.id
        ? { ...transition.evidence, blob: null }
        : candidate,
    );
    return {
      ok: true,
      entry: publicRecord(entries.find((candidate) => candidate.id === entry.id)),
    };
  }

  async function removeMany(entryIds) {
    if (!Array.isArray(entryIds) || entryIds.length === 0) {
      return { ok: false, code: "invalid_input", message: "No hay evidencias para eliminar." };
    }
    const removed = [];
    for (const entryId of entryIds) {
      const result = await removeEntry(entryId);
      if (!result.ok) return { ...result, removed };
      removed.push(entryId);
    }
    return { ok: true, removed };
  }

  function restore(records) {
    if (!Array.isArray(records)) {
      return { ok: false, code: "invalid_input", message: "Los registros deben ser una lista." };
    }
    entries = records
      .filter((record) => isRecord(record) && FILE_STATES.includes(record.state))
      .slice(0, config.maxFiles)
      .map((record) => ({
        id: text(record.id, 100) || createLocalId(),
        evaluationId: text(record.evaluationId, 80) || null,
        requestId: text(record.requestId, 80) || null,
        fileId: text(record.fileId, 120) || null,
        name: text(record.name, 180) || "evidencia",
        mimeType: text(record.mimeType, 100),
        sizeBytes: Math.max(0, Number(record.sizeBytes) || 0),
        state: record.state,
        consent: isRecord(record.consent) ? clone(record.consent) : {
          granted: false,
          scope: "",
          grantedAt: null,
        },
        createdAt: text(record.createdAt, 40) || config.now(),
        removedAt: text(record.removedAt, 40) || null,
        blob: null,
      }));
    return { ok: true, entries: entries.map(publicRecord) };
  }

  function clearRemoved() {
    entries = entries.filter((entry) => entry.state !== "removed");
    return { ok: true, entries: entries.map(publicRecord) };
  }

  return Object.freeze({
    addFiles,
    setConsent,
    storeConsented,
    markOffered,
    markReviewed,
    remove: removeEntry,
    removeMany,
    restore,
    clearRemoved,
    list: () => entries.map(publicRecord),
    get: (entryId) => {
      const entry = getEntry(text(entryId, 80));
      return entry ? publicRecord(entry) : null;
    },
    snapshotRecords: () => entries.map(publicRecord),
  });
}
