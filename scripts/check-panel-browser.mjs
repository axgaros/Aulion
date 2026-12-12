import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { spawn } from "node:child_process";

import { createInitialState } from "../panel/js/core.js";
import { createDefaultProfile } from "../panel/js/domain.js";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PANEL_ROOT = resolve("panel");
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const proposal = await readJson("examples/proposal-syn-f5-frac-001.json");
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const requestContext = {
  requestId: proposal.requestId,
  contextId: "context-d0",
  workflow: "lesson_activity",
  topic: "Fracciones equivalentes, comparación y orden",
  phase: 5,
  grade: 5,
  field: "Saberes y Pensamiento Científico",
  durationMinutes: 30,
  resources: ["papel", "proyector"],
  preferences: ["actividad interactiva"],
  reference: {
    id: proposal.referenceId,
    pdaText: "Comparar y ordenar fracciones.",
    locator: "PDF p. 49",
    sha256: "hash",
  },
  revision: "r0",
};

const initialSnapshot = {
  schemaVersion: 2,
  profile: createDefaultProfile({
    levels: ["primary"],
    grade: 5,
    organizationMode: "groups_first",
    confirmed: true,
    onboardingCompleted: true,
  }),
  subjects: [],
  groups: [],
  units: [],
  classes: [],
  activities: [],
  materials: [],
  revisions: [],
  requests: [{
    ...requestContext,
    parentRequestId: null,
    classId: null,
    activityId: null,
    requestText: "Preparar una clase de fracciones.",
    confirmed: true,
    createdAt: "2026-12-11T00:00:00.000Z",
    state: "REQUESTED",
    attempts: [],
    errors: [],
    warnings: [],
    workflowState: createInitialState(requestContext),
  }],
  activeRequestId: proposal.requestId,
  exportRecords: [],
};
const onboardingSnapshot = {
  schemaVersion: 4,
  profile: createDefaultProfile(),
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

const fakeSdk = `(() => {
  const listeners = new Map();
  const responses = [];
  const saved = [];
  const offers = [];
  const uploads = [];
  let stored = ${JSON.stringify(initialSnapshot)};
  const onboarding = new URLSearchParams(location.search).has("onboarding");
  let onboardingStored = ${JSON.stringify(onboardingSnapshot)};
  const failures = [];

  window.deska = {
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(handler);
      return () => {
        const next = (listeners.get(event) || []).filter((item) => item !== handler);
        listeners.set(event, next);
      };
    },
    async ready() {
      window.__readySawListener = (listeners.get("agent.action") || []).length === 1;
    },
    agent: {
      async respond(callId, payload) {
        responses.push({ callId, payload });
      },
      async offer(offer) {
        offers.push(offer);
        return true;
      },
    },
    files: {
      async save(blob, name) {
        saved.push({ name, text: await blob.text() });
        return true;
      },
      async put(file) {
        uploads.push({ name: file.name, size: file.size, type: file.type });
        return { id: "file-image-test-1", type: file.type, size: file.size, createdAt: 1 };
      },
    },
    storage: {
      async get(key) {
        return key === "aulion.p0"
          ? (onboarding ? onboardingStored : stored)
          : null;
      },
      async set(key, value) {
        if (key === "aulion.p0") {
          if (onboarding) onboardingStored = value;
          else stored = value;
        }
      },
    },
  };

  window.__emitAction = async (callId, action, input) => {
    const handlers = listeners.get("agent.action") || [];
    if (handlers.length !== 1) throw new Error("agent.action listener count is not one");
    await handlers[0]({ callId, action, input });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return responses.find((item) => item.callId === callId) || null;
  };
  window.__saved = saved;
  window.__offers = offers;
  window.__uploads = uploads;
  window.__failures = failures;
})();`;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

const server = createServer(async (request, response) => {
  try {
    if (request.url === "/__deska/sdk.js") {
      response.writeHead(200, { "content-type": contentTypes[".js"] });
      response.end(fakeSdk);
      return;
    }

    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = resolve(join(PANEL_ROOT, relative));
    if (!filePath.startsWith(`${PANEL_ROOT}\\`)) {
      response.writeHead(403);
      response.end();
      return;
    }
    const body = await readFile(filePath);
    response.writeHead(200, {
      "content-type": contentTypes[extname(filePath)] ?? "application/octet-stream",
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const debugPort = 21000 + (process.pid % 1000);
let browserError = "";
const browser = spawn(
  EDGE,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${join(process.env.TEMP, `aulion-panel-edge-${Date.now()}`)}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"], windowsHide: true },
);
browser.stderr.setEncoding("utf8");
browser.stderr.on("data", (chunk) => {
  browserError += chunk;
});

let websocketUrl = "";
for (let attempt = 0; attempt < 60; attempt += 1) {
  try {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    websocketUrl = (await response.json()).webSocketDebuggerUrl;
    break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
assert(websocketUrl, "headless Edge debugger did not start");

const targetResponse = await fetch(
  `http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/`)}`,
  { method: "PUT" },
);
const target = await targetResponse.json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let sequence = 0;
const pending = new Map();
const listeners = new Map();
const exceptions = [];
const requests = [];

socket.addEventListener("message", async (event) => {
  const text = typeof event.data === "string" ? event.data : await event.data.text();
  const message = JSON.parse(text);
  if (message.id && pending.has(message.id)) {
    const item = pending.get(message.id);
    pending.delete(message.id);
    clearTimeout(item.timer);
    if (message.error) item.reject(new Error(message.error.message));
    else item.resolve(message.result);
    return;
  }

  if (message.method === "Runtime.exceptionThrown") {
    exceptions.push(message.params.exceptionDetails.text);
  }
  if (message.method === "Network.requestWillBeSent") {
    requests.push(message.params.request.url);
  }
  for (const listener of listeners.get(message.method) ?? []) {
    listener(message.params);
  }
});

function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`timeout waiting for CDP ${method}`));
    }, 30000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

function waitForEvent(method, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), timeout);
    const listener = (params) => {
      clearTimeout(timer);
      listeners.set(
        method,
        (listeners.get(method) ?? []).filter((item) => item !== listener),
      );
      resolve(params);
    };
    listeners.set(method, [...(listeners.get(method) ?? []), listener]);
  });
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  }
  return result.result.value;
}

async function capture(name) {
  const screenshot = await send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  const directory = resolve("audit", "r7-visual");
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, name),
    Buffer.from(screenshot.data, "base64"),
  );
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  const loaded = waitForEvent("Page.loadEventFired");
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/` });
  await loaded;
  await new Promise((resolve) => setTimeout(resolve, 100));

  const initial = await evaluate(`(() => ({
    readySawListener: window.__readySawListener === true,
    state: document.querySelector(".state-badge")?.textContent?.trim() ?? "",
    text: document.body.textContent ?? "",
    context: document.getElementById("aulion-context")?.textContent ?? "",
    request: document.getElementById("aulion-request")?.textContent ?? "",
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }))()`);
  assert(initial.readySawListener, "listener was not registered before ready");
  assert(initial.text.includes("Aulion"), "workspace did not render");
  assert(initial.text.includes("Primaria"), "profile level did not render");
  assert(initial.overflow <= 1, "initial desktop layout overflows horizontally");

  const contextResponse = await evaluate(`window.__emitAction(
    "ctx-1",
    "get_teacher_context",
    { requestId: ${JSON.stringify(proposal.requestId)} }
  )`);
  assert(contextResponse.payload.revision === "r0", "context revision is not r0");

  const submitResponse = await evaluate(`window.__emitAction(
    "submit-1",
    "submit_activity",
    ${JSON.stringify(proposal)}
  )`);
  assert(submitResponse.payload.ok === true, "MCP submit did not succeed");
  const validated = await evaluate(`(() => ({
    status: document.getElementById("aulion-status")?.textContent ?? "",
    proposal: document.getElementById("aulion-proposal")?.textContent ?? "",
    approveDisabled: document.querySelector('[data-action="approve"]')?.disabled ?? true,
    saveDisabled: document.querySelector('[data-action="saveHtml"]')?.disabled ?? true,
  }))()`);
  assert(validated.proposal.includes(proposal.title), "validated proposal did not render");
  assert(validated.approveDisabled === false, "approve did not enable after validation");
  assert(validated.saveDisabled === true, "save enabled before approval");

  await evaluate(`(() => {
    document.querySelector('[data-action="approve"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const approved = await evaluate(`(() => ({
    saveDisabled: document.querySelector('[data-action="saveHtml"]')?.disabled ?? true,
    status: document.getElementById("aulion-status")?.textContent ?? "",
  }))()`);
  assert(approved.saveDisabled === false, "save did not enable after approval");

  await evaluate(`(() => {
    document.querySelector('[data-action="saveHtml"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const saved = await evaluate(`(() => ({
    count: window.__saved.length,
    name: window.__saved[0]?.name ?? "",
    hasActivity: window.__saved[0]?.text.includes("Comprobar respuestas") ?? false,
    exportedBadge: document.querySelector(".state-badge")?.textContent?.trim() ?? "",
    saveDisabled: document.querySelector('[data-action="saveHtml"]')?.disabled ?? true,
  }))()`);
  assert(saved.count >= 1, "HTML was not saved through the SDK");
  assert(saved.name.includes("-activity.html"), "saved filename is incorrect");
  assert(saved.hasActivity, "saved HTML is not the activity");

  await evaluate(`(() => {
    document.querySelector('[data-action="saveWorksheet"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  await evaluate(`(() => {
    document.querySelector('[data-action="saveAnswerKey"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const completePackage = await evaluate(`({
    exported: document.body.textContent.includes("Exportación confirmada"),
    exportedBadge: Array.from(document.querySelectorAll(".state-badge"))
      .map((item) => item.textContent?.trim() ?? "")
      .find((text) => text.includes("Exportación confirmada")) ?? "",
    status: document.getElementById("aulion-status")?.textContent?.trim() ?? "",
    text: document.body.textContent.slice(-1200),
    saves: window.__saved.length,
  })`);
  assert(completePackage.saves === 3, "three package files were not saved separately");
  assert(
    completePackage.exported,
    `state did not become EXPORTED after all package files: ${JSON.stringify(completePackage)}`,
  );

  const invalidImage = await evaluate(`(async () => {
    const input = document.getElementById("aulion-image-input");
    const transfer = new DataTransfer();
    transfer.items.add(new File(["not an image"], "not-image.txt", { type: "text/plain" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 80));
    return {
      error: document.getElementById("aulion-image-error")?.textContent ?? "",
      uploads: window.__uploads.length,
      multiple: document.getElementById("aulion-image-input")?.multiple ?? null,
    };
  })()`);
  assert(invalidImage.error.length > 0, "invalid MIME was not rejected visibly");
  assert(invalidImage.uploads === 0, "invalid MIME reached files.put");
  assert(invalidImage.multiple === false, "image input must accept one file only");

  const oversizedImage = await evaluate(`(async () => {
    const input = document.getElementById("aulion-image-input");
    const transfer = new DataTransfer();
    transfer.items.add(new File(
      [new Uint8Array(10 * 1024 * 1024 + 1)],
      "oversized.png",
      { type: "image/png" },
    ));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 80));
    return {
      error: document.getElementById("aulion-image-error")?.textContent ?? "",
      uploads: window.__uploads.length,
    };
  })()`);
  assert(oversizedImage.error.length > 0, "oversized image was not rejected visibly");
  assert(oversizedImage.uploads === 0, "oversized image reached files.put");

  await evaluate(`(() => {
    const input = document.getElementById("aulion-image-input");
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array([1,2,3])], "fractions.png", { type: "image/png" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert(
    (await evaluate(`window.__uploads.length`)) === 0,
    "selecting an image uploaded before consent",
  );
  await evaluate(`(() => {
    document.querySelector('[data-extension-action="removeImage"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const removed = await evaluate(`({
    hasInput: Boolean(document.getElementById("aulion-image-input")),
    hasPreview: Boolean(document.querySelector(".image-preview")),
    offers: window.__offers.length,
  })`);
  assert(removed.hasInput, "image input did not return after removal");
  assert(!removed.hasPreview, "image preview remained after removal");
  assert(removed.offers === 0, "removal created an offer");

  await evaluate(`(() => {
    const input = document.getElementById("aulion-image-input");
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array([1,2,3])], "fractions.png", { type: "image/png" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  await evaluate(`(() => {
    const consent = document.getElementById("aulion-image-consent");
    consent.checked = true;
    consent.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 50));
  await evaluate(`(() => {
    document.querySelector('[data-extension-action="offerImage"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const vision = await evaluate(`({
    uploads: window.__uploads,
    offers: window.__offers.length,
    imageFiles: window.__offers.at(-1)?.files ?? [],
    text: window.__offers.at(-1)?.text ?? "",
  })`);
  assert(vision.uploads.length === 1, "the offered image was not put into Deska files exactly once");
  assert(vision.uploads[0].type === "image/png", "image MIME was not preserved");
  assert(vision.offers >= 1, `image offer was not prepared: ${JSON.stringify(vision)}`);
  assert(vision.imageFiles.includes("file-image-test-1"), "image offer is missing the file ID");
  assert(vision.text.includes("ilegible"), "image offer lacks uncertainty instruction");

  await evaluate(`(() => {
    document.querySelector('[data-extension-action="adaptation"]').click();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const adaptation = await evaluate(`({
    offers: window.__offers.length,
    text: window.__offers.at(-1)?.text ?? "",
    files: window.__offers.at(-1)?.files ?? [],
  })`);
  assert(adaptation.offers >= 2, "adaptation did not prepare an offer");
  assert(adaptation.text.includes("adaptada a 20 min"), "adaptation offer is not 20 minutes");
  assert(adaptation.files.length === 0, "adaptation unexpectedly attached a file");

  await send("Emulation.setDeviceMetricsOverride", {
    width: 900,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await evaluate(`(() => {
    const button = [...document.querySelectorAll("button")]
      .find((item) => item.textContent.trim() === "Evaluaciones");
    button?.click();
    return Boolean(button);
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 80));
  await capture("r7-evaluations-light-900.png");
  await evaluate(`(() => {
    const button = [...document.querySelectorAll("button")]
      .find((item) => item.textContent.trim() === "Inicio");
    button?.click();
    return Boolean(button);
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 80));

  const responsive = [];
  for (const width of [360, 600, 900]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await new Promise((resolve) => setTimeout(resolve, 80));
    await capture(`r7-home-light-${width}.png`);
    responsive.push(await evaluate(`({
      width: ${width},
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      visible: document.querySelectorAll("button").length,
    })`));
  }
  assert(responsive.every((item) => item.overflow <= 1), "responsive layout overflows horizontally");
  assert(responsive.every((item) => item.visible > 0), "controls disappeared at a tested width");

  const onboardingLoaded = waitForEvent("Page.loadEventFired");
  await send("Page.navigate", {
    url: `http://127.0.0.1:${port}/?onboarding=1`,
  });
  await onboardingLoaded;
  await new Promise((resolve) => setTimeout(resolve, 100));
  const onboardingState = await evaluate(`(() => ({
    present: Boolean(document.querySelector("#aulion-onboarding")),
    state: document.querySelector("#aulion-onboarding")?.dataset.profileState ?? "",
    sidebar: Boolean(document.querySelector(".workspace-sidebar")),
    headings: [...document.querySelectorAll("h1, h2")].map((item) => item.textContent.trim()),
  }))()`);
  assert(onboardingState.present, "onboarding is not present on a clean workspace");
  assert(onboardingState.state === "new", "clean onboarding state is incorrect");
  assert(!onboardingState.sidebar, "workspace sidebar is visible before onboarding");
  const stageStates = await evaluate(`(() => {
    const form = document.querySelector("#aulion-onboarding form");
    const grades = form?.querySelector('[data-profile-stage="grades"]');
    const semesters = form?.querySelector('[data-profile-stage="semesters"]');
    if (!form || !grades || !semesters) return null;
    const initial = { grades: !grades.hidden, semesters: !semesters.hidden };
    const primary = form.querySelector('input[name="levels"][value="primary"]');
    const highSchool = form.querySelector('input[name="levels"][value="high_school"]');
    primary.checked = true;
    primary.dispatchEvent(new Event("change", { bubbles: true }));
    const basic = { grades: !grades.hidden, semesters: !semesters.hidden };
    primary.checked = false;
    primary.dispatchEvent(new Event("change", { bubbles: true }));
    highSchool.checked = true;
    highSchool.dispatchEvent(new Event("change", { bubbles: true }));
    const high = { grades: !grades.hidden, semesters: !semesters.hidden };
    primary.checked = true;
    primary.dispatchEvent(new Event("change", { bubbles: true }));
    return { initial, basic, high, both: { grades: !grades.hidden, semesters: !semesters.hidden } };
  })()`);
  assert(
    stageStates &&
      !stageStates.initial.grades &&
      !stageStates.initial.semesters &&
      stageStates.basic.grades &&
      !stageStates.basic.semesters &&
      !stageStates.high.grades &&
      stageStates.high.semesters &&
      stageStates.both.grades &&
      stageStates.both.semesters,
    "profile stage fields do not follow the selected education levels",
  );
  const scrollState = await evaluate(`(() => {
    const scroller = document.scrollingElement;
    const before = scroller.scrollHeight - scroller.clientHeight;
    scroller.scrollTop = Math.min(500, before);
    return {
      before,
      after: scroller.scrollTop,
      bodyOverflow: getComputedStyle(document.body).overflowY,
    };
  })()`);
  assert(
    scrollState.before > 0 &&
      scrollState.after > 0 &&
      scrollState.bodyOverflow === "auto",
    "onboarding content does not scroll vertically",
  );
  const onboardingResponsive = [];
  for (const width of [360, 600, 900]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await new Promise((resolve) => setTimeout(resolve, 60));
    await evaluate(`(() => {
      document.scrollingElement.scrollTop = 0;
      return document.scrollingElement.scrollTop;
    })()`);
    await capture(`r7-onboarding-light-${width}.png`);
    onboardingResponsive.push(await evaluate(`({
      width: ${width},
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      onboarding: Boolean(document.querySelector("#aulion-onboarding")),
    })`));
  }
  assert(
    onboardingResponsive.every((item) => item.overflow <= 1 && item.onboarding),
    "onboarding responsive gate failed",
  );
  const onboardingExit = await evaluate(`(() => {
    const form = document.querySelector("#aulion-onboarding form");
    if (!form) return false;
    const primary = form.querySelector('input[name="levels"][value="primary"]');
    const highSchool = form.querySelector('input[name="levels"][value="high_school"]');
    primary.checked = true;
    primary.dispatchEvent(new Event("change", { bubbles: true }));
    highSchool.checked = false;
    highSchool.dispatchEvent(new Event("change", { bubbles: true }));
    form.querySelector('select[name="organization"]').value = "groups_first";
    form.querySelector('input[name="grades"]').value = "5";
    form.querySelector('input[name="subjects"]').value = "Matemáticas";
    form.querySelector('input[name="groups"]').value = "5A";
    form.requestSubmit();
    return true;
  })()`);
  await new Promise((resolve) => setTimeout(resolve, 250));
  const completedOnboarding = await evaluate(`({
    submitted: ${onboardingExit},
    onboarding: Boolean(document.querySelector("#aulion-onboarding")),
    workspace: Boolean(document.querySelector(".workspace-sidebar")),
  })`);
  assert(
    completedOnboarding.submitted &&
      !completedOnboarding.onboarding &&
      completedOnboarding.workspace,
    "onboarding cannot be completed with a valid profile",
  );
  const onboardingEntities = await evaluate(`(() => {
    const clickView = (label) => {
      const button = [...document.querySelectorAll("button")]
        .find((item) => item.textContent.trim() === label);
      button?.click();
      return Boolean(button);
    };
    clickView("Materias");
    return new Promise((resolve) => setTimeout(() => {
      const subjects = document.querySelector("main")?.textContent ?? "";
      clickView("Grupos");
      setTimeout(() => resolve({
        subjectCreated: subjects.includes("Matemáticas"),
        groupCreated: (document.querySelector("main")?.textContent ?? "").includes("5A"),
      }), 120);
    }, 120));
  })()`);
  assert(
    onboardingEntities.subjectCreated && onboardingEntities.groupCreated,
    "profile names were not materialized as subjects and groups",
  );
  assert(exceptions.length === 0, `browser exceptions: ${exceptions.join(" | ")}`);

  const externalRequests = requests.filter(
    (url) => /^https?:/i.test(url) && !url.startsWith(`http://127.0.0.1:${port}/`)
      && !url.startsWith(`http://127.0.0.1:${debugPort}/`),
  );
  assert(externalRequests.length === 0, `unexpected external requests: ${externalRequests.join(", ")}`);

  process.stdout.write(`${JSON.stringify({
    mount: "PASS",
    listenerBeforeReady: "PASS",
    contextAction: "PASS",
    submitAction: "PASS",
    humanApprovalBoundary: "PASS",
    sdkFileSave: "PASS",
    adaptationOffer: "PASS",
    visionUploadAndOffer: "PASS",
    onboarding: onboardingState,
    onboardingStages: stageStates,
    onboardingScroll: scrollState,
    onboardingCompleted: completedOnboarding,
    onboardingEntities,
    onboardingResponsive,
    responsive: responsive,
    browserExceptions: exceptions.length,
    externalRequests: externalRequests.length,
    panelBrowserGate: "PASS",
  }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error.stack}\n${browserError}\n`);
  throw error;
} finally {
  socket.close();
  browser.kill();
  await new Promise((resolve) => server.close(resolve));
}
