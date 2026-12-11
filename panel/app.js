import {
  createInitialState,
  createAdaptedProposal,
  approveProposal,
  submitProposal,
  transitionToExported,
} from "./js/core.js";
import { createDeskaAdapter } from "./js/deska-adapter.js";
import { createStorageApi } from "./js/storage.js";
import { prepareAgentOffer } from "./js/agent.js";
import { mount } from "./js/ui.js";
import {
  renderActivityHtml,
  renderAnswerKey,
  renderPrintableSheet,
} from "./js/export.js";

const REQUEST_ID = "D0-SYN-F5-FRAC-001";
const REQUEST_TEXT =
  "Mañana tengo 30 minutos para reforzar fracciones en quinto, papel y proyector. Haz una clase y una actividad interactiva e imprimible con clave.";
const REFERENCE = Object.freeze({
  id: "aulion-sep-f5-q5-fracciones-equivalentes",
  pdaText:
    "Resuelve situaciones problemáticas que implican comparar y ordenar fracciones a partir de construir fracciones equivalentes al multiplicar o dividir al numerador y al denominador por un mismo número.",
  locator: "PDF p. 49 / impresa p. 49, columna Quinto grado, contenido Estudio de los números",
  sha256:
    "EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90",
});

const CONTEXT = Object.freeze({
  requestId: REQUEST_ID,
  contextId: "D0-SYN-CONTEXT-001",
  workflow: "lesson_activity",
  topic: "Fracciones equivalentes, comparación y orden",
  phase: 5,
  grade: 5,
  field: "Saberes y Pensamiento Científico",
  durationMinutes: 30,
  resources: ["papel", "proyector", "pizarra"],
  preferences: [
    "actividad interactiva",
    "ficha imprimible",
    "clave separada",
  ],
  reference: REFERENCE,
  revision: "r0",
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function makeError(code, message) {
  return Object.assign(new Error(message), { code });
}

function requireInputText(input, field) {
  if (!isRecord(input) || typeof input[field] !== "string" || !input[field].trim()) {
    throw makeError("invalid_input", `${field} must be a non-empty string`);
  }

  return input[field].trim();
}

function attemptFor(state, input) {
  if (!isRecord(input)) {
    throw makeError("invalid_input", "input must be an object");
  }

  const requestId = requireInputText(input, "requestId");
  const attemptId = requireInputText(input, "attemptId");

  if (requestId !== state.requestId) {
    throw makeError("request_not_found", "requestId does not match the active request");
  }

  const attempt = state.attempts.find((item) => item.attemptId === attemptId);
  if (!attempt) {
    throw makeError("invalid_input", "attemptId is unknown");
  }

  return attempt;
}

function snapshot(state) {
  const showingLastValid =
    state.state === "INVALID" &&
    isRecord(state.lastValidProposal) &&
    typeof state.lastValidRevision === "string";
  const displayedProposal = showingLastValid
    ? state.lastValidProposal
    : state.proposal;
  const displayedRevision = showingLastValid
    ? state.lastValidRevision
    : state.revision;

  return {
    ...state,
    proposal: displayedProposal,
    proposalRevision: displayedRevision,
    request: {
      requestId: REQUEST_ID,
      text: REQUEST_TEXT,
    },
    requestText: REQUEST_TEXT,
    validation: {
      state: state.state,
      revision: state.revision,
      errors: state.errors ?? [],
      warnings: state.warnings ?? [],
    },
  };
}

function filename(revision, suffix) {
  const safeRevision = String(revision).replace(/[^a-z0-9_-]/gi, "-");
  return `aulion-${safeRevision}-${suffix}.html`;
}

function isValidPersistedState(stored) {
  return (
    isRecord(stored) &&
    stored.stateVersion === 1 &&
    stored.requestId === REQUEST_ID &&
    isRecord(stored.context) &&
    isRecord(stored.context.reference) &&
    Array.isArray(stored.attempts) &&
    stored.attempts.every((attempt) => (
      isRecord(attempt) &&
      typeof attempt.attemptId === "string" &&
      typeof attempt.revision === "string" &&
      typeof attempt.state === "string" &&
      isRecord(attempt.proposal) &&
      Array.isArray(attempt.errors) &&
      Array.isArray(attempt.warnings)
    )) &&
    Array.isArray(stored.errors) &&
    Array.isArray(stored.warnings) &&
    typeof stored.revision === "string" &&
    typeof stored.state === "string" &&
    Object.hasOwn(stored, "proposal") &&
    (stored.proposal === null || isRecord(stored.proposal)) &&
    (stored.currentAttemptId === null || typeof stored.currentAttemptId === "string") &&
    (stored.lastValidRevision === null || typeof stored.lastValidRevision === "string")
  );
}

export async function createAulionApp(deska, root, options = {}) {
  if (!deska || !root) {
    throw new TypeError("createAulionApp requires Deska and a root element");
  }

  const adapter = createDeskaAdapter(deska);
  const storage = createStorageApi(deska, options.storageOptions);
  const listeners = new Set();
  let state = null;
  let mounted = null;

  const notify = () => {
    const value = snapshot(state);
    for (const listener of listeners) {
      listener(value);
    }
  };

  const queuePersist = (snapshot) =>
    storage.withWriteQueue(() => storage.saveState(snapshot));

  const persist = async () => {
    await queuePersist(state);
    notify();
  };

  const ensureState = async () => {
    if (state) return state;

    const stored = await storage.loadState();
    const validStored = isValidPersistedState(stored);

    if (validStored) {
      state = stored;
    } else {
      if (stored !== null && stored !== undefined) {
        await storage.saveRecovery({
          reason: "invalid_persisted_state",
          previous: stored,
        });
      }
      state = createInitialState(CONTEXT);
      if (stored !== null && stored !== undefined) {
        state.warnings = [{
          field: "storage",
          code: "state_recovered",
          message: "El estado local incompatible se conservó en la copia de recuperación y se inició una solicitud segura.",
        }];
      }
      await persist();
    }

    return state;
  };

  const executeSave = async (render, suffix) => {
    await ensureState();

    if (!["APPROVED", "EXPORTED"].includes(state.state)) {
      return { ok: false, message: "La propuesta todavía no está aprobada." };
    }

    const html = render(state);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const saved = await adapter.saveBlob(blob, filename(state.revision, suffix));

    if (!saved) {
      return {
        ok: false,
        cancelled: true,
        message: "El guardado fue cancelado; la revisión no se marca como exportada.",
      };
    }

    const transition = transitionToExported(state, state.revision);
    if (!transition.ok) {
      return { ok: false, message: transition.message ?? "No se pudo actualizar el estado." };
    }

    state = transition.state;
    await persist();
    return { ok: true, saved: true, message: "Archivo guardado." };
  };

  const handlers = {
    async get_teacher_context(input) {
      const requestId = requireInputText(input, "requestId");
      await ensureState();

      if (requestId !== state.requestId) {
        throw makeError("request_not_found", "requestId does not match the active request");
      }

      return {
        ...state.context,
        requestId: state.requestId,
        revision: state.revision,
      };
    },

    async submit_activity(input) {
      await ensureState();
      const result = submitProposal(state, input, state.context);

      if (!result.ok) {
        throw makeError(result.code, result.message);
      }

      state = result.state;
      const snapshot = state;
      queuePersist(snapshot).catch(() => {
        if (state !== snapshot) return;
        state = {
          ...state,
          state: "ERROR",
          errors: [{
            field: "storage",
            code: "storage_unconfirmed",
            message: "No se pudo confirmar el guardado local después de registrar el intento.",
          }],
        };
        notify();
      });
      notify();
      return {
        ok: true,
        revision: result.revision,
        attemptId: result.attemptId,
      };
    },

    async get_activity_status(input) {
      await ensureState();
      const attempt = attemptFor(state, input);

      return {
        requestId: state.requestId,
        attemptId: attempt.attemptId,
        revision: attempt.revision,
        state: attempt.state,
        errors: attempt.errors ?? [],
        warnings: attempt.warnings ?? [],
      };
    },
  };

  adapter.registerAgentActions(handlers);
  await deska.ready();
  await ensureState();

  const ports = {
    getState: () => snapshot(state),
    subscribe(listener) {
      if (typeof listener !== "function") {
        throw new TypeError("listener must be a function");
      }

      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onReview: async () => ({
      ok: true,
      message: "La propuesta puede revisarse antes de aprobarla.",
    }),
    async onApprove(current) {
      await ensureState();
      const revision = current?.revision ?? current?.validation?.revision;
      const result = approveProposal(state, revision);

      if (!result.ok) {
        return { ok: false, message: result.message };
      }

      state = result.state;
      await persist();
      return { ok: true, message: "Propuesta aprobada por el docente." };
    },
    onSaveHtml: () => executeSave(renderActivityHtml, "actividad"),
    onSaveWorksheet: () => executeSave(renderPrintableSheet, "ficha"),
    onSaveAnswerKey: () => executeSave(renderAnswerKey, "clave"),
    async onOfferAdaptation() {
      await ensureState();

      if (!isRecord(state.proposal) || !["VALIDATED", "APPROVED", "EXPORTED"].includes(state.state)) {
        return { ok: false, message: "La revisión actual todavía no puede adaptarse." };
      }

      const adapted = createAdaptedProposal(state.proposal, {
        attemptId: `adapt-${state.revision}-${Date.now()}`,
        baseRevision: state.revision,
        durationMinutes: 20,
      });

      if (!adapted.ok) {
        return { ok: false, message: adapted.message };
      }

      try {
        await prepareAgentOffer(
          state.context,
          [
            "Prepara una adaptación D0 de 20 minutos a partir del material validado.",
            "No modifiques el original y no apruebes ni exportes.",
            "Usa el siguiente objeto como base, con baseRevision vigente y un attemptId nuevo.",
            JSON.stringify(adapted.proposal),
          ].join("\n"),
          undefined,
          deska,
        );
        return {
          ok: true,
          offered: true,
          message: "Oferta de adaptación preparada. Pulsa Send to task/Enviar a tarea en Deska.",
        };
      } catch (error) {
        return {
          ok: false,
          message: `No se pudo preparar la adaptación: ${error.message}`,
        };
      }
    },
    async onSelectImage(file) {
      if (!(file instanceof Blob)) {
        return { ok: false, message: "La imagen seleccionada no es válida." };
      }

      try {
        return await adapter.putFile(file);
      } catch (error) {
        return {
          ok: false,
          message: `No se pudo guardar la imagen en el panel: ${error.message}`,
        };
      }
    },
    onRemoveImage: async () => ({ ok: true }),
    async onOfferImage({ file, fileId, consent }) {
      await ensureState();

      if (!consent) {
        return { ok: false, message: "Falta el consentimiento para ofrecer la imagen." };
      }

      try {
        const savedFileId = fileId || (await adapter.putFile(file));
        await prepareAgentOffer(
          state.context,
          [
            "Revisa provisionalmente la fotografía adjunta con fines docentes.",
            "Transcribe solo lo legible, marca expresamente lo incierto o ilegible y no inventes contenido.",
            "No asignes notas oficiales, no apruebes y no exportes.",
            "Devuelve una propuesta estructurada para submit_activity y después consulta get_activity_status.",
          ].join("\n"),
          { files: [savedFileId] },
          deska,
        );
        return {
          ok: true,
          offered: true,
          message: "Oferta visual preparada. Pulsa Send to task/Enviar a tarea en Deska.",
        };
      } catch (error) {
        return {
          ok: false,
          message: `No se pudo preparar la oferta visual: ${error.message}`,
        };
      }
    },
  };

  if (typeof deska.files?.put !== "function") {
    delete ports.onSelectImage;
    delete ports.onRemoveImage;
    delete ports.onOfferImage;
  }

  const mountView = typeof options.mount === "function" ? options.mount : mount;
  mounted = mountView(root, ports);
  return Object.freeze({
    destroy() {
      mounted?.destroy();
      listeners.clear();
    },
    getState: () => snapshot(state),
  });
}

if (typeof window !== "undefined" && globalThis.deska) {
  const root = document.getElementById("aulion-root");
  createAulionApp(globalThis.deska, root).catch((error) => {
    const status = document.getElementById("aulion-status");
    if (status) {
      status.textContent = `No se pudo iniciar Aulion: ${error.message}`;
      status.dataset.tone = "danger";
    }
    root?.setAttribute("aria-busy", "false");
  });
}
