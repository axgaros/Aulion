import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { spawn } from "node:child_process";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PANEL_ROOT = resolve("panel");
const DEBUG_PORT = 20000 + (process.pid % 1000);
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const profile = {
  id: "profile-qa",
  version: 4,
  levels: ["primary"],
  organizationMode: "groups_first",
  academicStructure: [{ level: "primary", stages: ["Grado 5"] }],
  grades: [5],
  semesters: [],
  fields: ["Saberes y Pensamiento Científico"],
  subjectNames: ["Matemáticas"],
  groupNames: ["5A"],
  pedagogicalPreferences: [],
  outputPreferences: [],
  grade: 5,
  phase: 5,
  field: "Saberes y Pensamiento Científico",
  defaultMinutes: 30,
  resources: ["papel", "proyector"],
  preferences: ["ficha imprimible"],
  origin: "explicit",
  confirmed: true,
  editable: true,
  onboardingCompleted: true,
};

const request = {
  requestId: "request-qa",
  contextId: "context-qa",
  workflow: "lesson_activity",
  topic: "Fracciones equivalentes",
  phase: 5,
  grade: 5,
  field: profile.field,
  durationMinutes: 30,
  resources: ["papel"],
  preferences: ["ficha"],
  reference: {
    id: "aulion-sep-f5-q5-fracciones-equivalentes",
    pdaText: "Comparar y ordenar fracciones.",
    locator: "PDF p. 49",
    sha256: "EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90",
  },
  revision: "r1",
  parentRequestId: null,
  classId: "class-1",
  activityId: "activity-frac",
  requestText: "Preparar una clase de fracciones.",
  confirmed: true,
  createdAt: "2026-12-11T12:00:00.000Z",
  state: "VALIDATED",
  attempts: [],
  errors: [],
  warnings: [],
};

const snapshot = {
  schemaVersion: 2,
  profile,
  subjects: [
    {
      id: "subject-math",
      name: "Matemáticas",
      field: profile.field,
      color: "wine",
      createdAt: "2026-12-11T12:00:00.000Z",
    },
  ],
  groups: [
    {
      id: "group-5a",
      name: "5A",
      grade: 5,
      createdAt: "2026-12-11T12:00:00.000Z",
    },
  ],
  units: [],
  classes: [
    {
      id: "class-1",
      title: "Clase de fracciones",
      subjectId: "subject-math",
      groupIds: ["group-5a"],
      unitId: null,
      durationMinutes: 30,
      resources: ["papel"],
      requestIds: ["request-qa"],
      activityIds: ["activity-frac"],
      state: "draft",
    },
  ],
  activities: [
    {
      id: "activity-frac",
      title: "Comparar fracciones",
      objective: "Ordenar fracciones con productos cruzados.",
      subjectId: "subject-math",
      referenceId: "aulion-sep-f5-q5-fracciones-equivalentes",
      componentType: "fraction-lab",
      parameters: {},
      revisionIds: ["revision-1"],
    },
    {
      id: "activity-decimal",
      title: "Decimales en la recta",
      objective: "Ubicar números decimales.",
      subjectId: "subject-math",
      referenceId: "aulion-sep-f5-q5-fracciones-equivalentes",
      componentType: "number-line",
      parameters: {},
      revisionIds: [],
    },
  ],
  materials: [
    {
      id: "material-key",
      activityId: "activity-frac",
      requestId: "request-qa",
      revision: "revision-1",
      kind: "key",
      state: "saved",
      createdAt: "2026-12-11T12:00:00.000Z",
    },
    {
      id: "material-worksheet",
      activityId: "activity-decimal",
      requestId: "request-qa",
      revision: "revision-1",
      kind: "worksheet",
      state: "saved",
      createdAt: "2026-12-11T12:00:00.000Z",
    },
  ],
  revisions: [
    {
      id: "revision-1",
      activityId: "activity-frac",
      requestId: "request-qa",
      attemptId: "attempt-qa",
      parentRevisionId: null,
      state: "VALIDATED",
      proposal: {
        title: "Comparar fracciones",
        objective: "Ordenar fracciones con productos cruzados.",
      },
      changes: [],
      createdAt: "2026-12-11T12:00:00.000Z",
    },
  ],
  requests: [request],
  activeRequestId: "request-qa",
  exportRecords: [],
};

const fakeSdk = `(() => {
  const listeners = new Map();
  let stored = ${JSON.stringify(snapshot)};
  window.deska = {
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(handler);
      return () => {};
    },
    async ready() {},
    agent: {
      async respond() {},
      async offer() { return true; },
    },
    files: {
      async save() { return true; },
      async put() { return "file-qa"; },
      async remove() { return true; },
    },
    storage: {
      async get(key) {
        if (key === "aulion.p0.recovery") return null;
        return stored;
      },
      async set(key, value) {
        if (key === "aulion.p0") {
          stored = value;
          window.__storedSnapshot = value;
        }
      },
    },
  };
  window.__storedSnapshot = stored;
})();`;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

const server = createServer(async (incoming, response) => {
  try {
    if (incoming.url === "/__deska/sdk.js") {
      response.writeHead(200, { "content-type": contentTypes[".js"] });
      response.end(fakeSdk);
      return;
    }

    const pathname = new URL(incoming.url, "http://127.0.0.1").pathname;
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

await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const panelPort = server.address().port;
let browserError = "";
const browser = spawn(
  EDGE,
  [
    "--headless=new",
    "--disable-gpu",
    "--disable-gpu-sandbox",
    "--disable-software-rasterizer",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${join(process.env.TEMP, `aulion-r5-qa-${Date.now()}`)}`,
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
    const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    websocketUrl = (await response.json()).webSocketDebuggerUrl;
    break;
  } catch {
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
}
assert(websocketUrl, "headless Edge debugger did not start");

await fetch(
  `http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent(`http://127.0.0.1:${panelPort}/`)}`,
  { method: "PUT" },
);
await new Promise((resolveWait) => setTimeout(resolveWait, 500));
const targetResponse = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
const targets = await targetResponse.json();
const target = targets.find((item) => (
  item.type === "page" && item.url.startsWith(`http://127.0.0.1:${panelPort}/`)
));
assert(target, "headless Edge did not expose a page target");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolveOpen, rejectOpen) => {
  socket.addEventListener("open", resolveOpen, { once: true });
  socket.addEventListener("error", rejectOpen, { once: true });
});

let sequence = 0;
const pending = new Map();
const listeners = new Map();
const exceptions = [];
const requests = [];

socket.addEventListener("message", async (event) => {
  try {
    let text;
    if (typeof event.data === "string") {
      text = event.data;
    } else if (event.data && typeof event.data.text === "function") {
      text = await event.data.text();
    } else {
      text = Buffer.from(event.data).toString("utf8");
    }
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
  } catch (error) {
    console.error("CDP message handler failed:", error);
  }
});

function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolveSend, rejectSend) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      rejectSend(new Error(`timeout waiting for CDP ${method}`));
    }, 30000);
    pending.set(id, {
      resolve(value) {
        clearTimeout(timer);
        resolveSend(value);
      },
      reject(error) {
        clearTimeout(timer);
        rejectSend(error);
      },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

function waitForEvent(method, timeout = 30000) {
  return new Promise((resolveWait, rejectWait) => {
    const timer = setTimeout(() => rejectWait(new Error(`timeout waiting for ${method}`)), timeout);
    const listener = (params) => {
      clearTimeout(timer);
      listeners.set(method, (listeners.get(method) ?? []).filter((item) => item !== listener));
      resolveWait(params);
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
    throw new Error(result.exceptionDetails.text);
  }
  return result.result.value;
}

const wait = (milliseconds = 100) =>
  new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));

function parseColor(value) {
  const match = String(value).trim().match(/^#([0-9a-f]{6})$/i);
  assert(match, `unsupported color value: ${value}`);
  const number = Number.parseInt(match[1], 16);
  return [
    (number >> 16) & 255,
    (number >> 8) & 255,
    number & 255,
  ];
}

function luminance(color) {
  const values = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}

function contrast(foreground, background) {
  const first = luminance(parseColor(foreground));
  const second = luminance(parseColor(background));
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

const failures = [];
const results = {};

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 900,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: "light" }],
  });
  const loaded = waitForEvent("Page.loadEventFired");
  await send("Page.navigate", { url: `http://127.0.0.1:${panelPort}/` });
  await loaded;
  await wait(250);

  results.mount = await evaluate(`(() => ({
    views: Array.from(document.querySelectorAll("[data-nav-view]")).map((item) => item.textContent.trim()),
    status: document.getElementById("aulion-status")?.textContent ?? "",
  }))()`);
  assert(results.mount.views.length === 7, "seven navigation views were not rendered");

  const routeChecks = [];
  for (const [view, label] of [
    ["classes", "Mis clases"],
    ["activities", "Actividades"],
    ["materials", "Materiales"],
    ["subjects", "Materias"],
    ["groups", "Grupos"],
    ["preferences", "Preferencias"],
    ["home", "Inicio"],
  ]) {
    await evaluate(`document.querySelector('[data-nav-view="${view}"]').click()`);
    await wait(120);
    const route = await evaluate(`(() => ({
      breadcrumb: document.querySelector(".breadcrumb")?.textContent ?? "",
      current: document.querySelector('[data-nav-view="${view}"]')?.getAttribute("aria-current") ?? "",
    }))()`);
    const pass = route.breadcrumb === `Aulion / ${label}` && route.current === "page";
    routeChecks.push({ view, pass, route });
    if (!pass) failures.push(`route ${view}`);
  }
  results.routes = routeChecks;

  await evaluate(`document.querySelector('[data-nav-view="materials"]').click()`);
  await wait(120);
  results.materialFilters = await evaluate(`(() => {
    const kind = document.querySelector('select[name="kind"]');
    const state = document.querySelector('select[name="state"]');
    return {
      categoryLabel: kind?.closest(".select-field")?.querySelector("span")?.textContent ?? "",
      categories: [...(kind?.options ?? [])].map((option) => option.textContent.trim()),
      states: [...(state?.options ?? [])].map((option) => option.textContent.trim()),
    };
  })()`);
  if (
    results.materialFilters.categoryLabel !== "Categoría" ||
    !results.materialFilters.categories.includes("Ficha de trabajo") ||
    !results.materialFilters.categories.includes("Clave de respuestas") ||
    !results.materialFilters.states.includes("Guardado") ||
    results.materialFilters.states.some((state) => state === "saved")
  ) {
    failures.push("material category navigation");
  }

  await evaluate(`document.querySelector('[data-nav-view="classes"]').click()`);
  await wait(120);
  await evaluate(`document.querySelector('[data-focus-key="class-class-1"]').click()`);
  await wait(120);
  results.dynamicClass = await evaluate(`({
    title: document.getElementById("class-detail-title")?.textContent ?? "",
    selected: document.querySelector('[data-focus-key="class-class-1"]')?.getAttribute("aria-pressed") ?? "",
  })`);
  if (results.dynamicClass.title !== "Clase de fracciones" || results.dynamicClass.selected !== "true") {
    failures.push("dynamic class selection");
  }

  await evaluate(`document.querySelector('[data-nav-view="activities"]').click()`);
  await wait(120);
  await evaluate(`document.querySelector('[data-focus-key="activity-activity-decimal"]').click()`);
  await wait(120);
  results.dynamicActivity = await evaluate(`({
    title: document.getElementById("activity-detail-title")?.textContent ?? "",
    selected: document.querySelector('[data-focus-key="activity-activity-decimal"]')?.getAttribute("aria-pressed") ?? "",
  })`);
  if (results.dynamicActivity.title !== "Decimales en la recta" || results.dynamicActivity.selected !== "true") {
    failures.push("dynamic activity selection");
  }

  await evaluate(`document.querySelector('[data-doc-action="evaluate"]').click()`);
  await wait(100);
  results.w04 = await evaluate(`(() => {
    const form = document.querySelector('form[aria-label="Evaluar actividad"]');
    const input = form?.querySelector("textarea, input");
    return {
      text: [form?.textContent ?? "", input?.placeholder ?? ""].join(" ").replace(/\\s+/g, " ").trim(),
    };
  })()`);
  if (!/práctica/i.test(results.w04.text) || !/rúbrica/i.test(results.w04.text)) {
    failures.push("W04 scope disclosure");
  }
  await evaluate(`document.querySelector('form[aria-label="Evaluar actividad"] [data-variant="quiet"]').click()`);
  await wait(100);

  await evaluate(`document.querySelector('[data-doc-action="reinforce"]').click()`);
  await wait(100);
  results.w06 = await evaluate(`(() => {
    const form = document.querySelector('form[aria-label="Reforzar actividad"]');
    const input = form?.querySelector("textarea, input");
    return {
      text: [form?.textContent ?? "", input?.placeholder ?? ""].join(" ").replace(/\\s+/g, " ").trim(),
    };
  })()`);
  if (!/sin diagnósticos/i.test(results.w06.text)) {
    failures.push("W06 scope disclosure");
  }
  await evaluate(`document.querySelector('form[aria-label="Reforzar actividad"] [data-variant="quiet"]').click()`);
  await wait(100);

  await evaluate(`document.querySelector('[data-nav-view="activities"]').click()`);
  await wait(120);
  const activityCountBefore = await evaluate(`document.querySelectorAll(".list-pane .entity-card").length`);
  await evaluate(`(() => {
    const input = document.getElementById("aulion-search");
    input.value = "fracciones";
    input.form.requestSubmit();
  })()`);
  await wait(180);
  const activityCountAfter = await evaluate(`document.querySelectorAll(".list-pane .entity-card").length`);
  results.search = { before: activityCountBefore, after: activityCountAfter, expected: 1 };
  if (activityCountBefore !== 2 || activityCountAfter !== 1) failures.push("activity search");

  await evaluate(`document.querySelector('[data-nav-view="materials"]').click()`);
  await wait(120);
  const materialCountBefore = await evaluate(`document.querySelectorAll(".material-card").length`);
  await evaluate(`(() => {
    const select = document.querySelector('select[name="kind"]');
    select.value = "key";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  await wait(180);
  const materialCountAfter = await evaluate(`document.querySelectorAll(".material-card").length`);
  results.filter = { before: materialCountBefore, after: materialCountAfter, expected: 1 };
  if (materialCountBefore !== 2 || materialCountAfter !== 1) failures.push("material filter");

  await evaluate(`(() => {
    document.activeElement?.blur();
    document.body.tabIndex = -1;
    document.body.focus();
  })()`);
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Tab",
    code: "Tab",
    windowsVirtualKeyCode: 9,
    nativeVirtualKeyCode: 9,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Tab",
    code: "Tab",
    windowsVirtualKeyCode: 9,
    nativeVirtualKeyCode: 9,
  });
  await wait(50);

  const focusCheck = await evaluate(`(() => {
    const tabbed = document.activeElement;
    const tabStyle = tabbed ? getComputedStyle(tabbed) : null;
    const button = document.querySelector('[data-nav-view="home"]');
    button.focus();
    const style = getComputedStyle(button);
    return {
      tabbedTag: tabbed?.tagName ?? "",
      tabbedText: tabbed?.textContent?.trim() ?? "",
      tabbedOutlineStyle: tabStyle?.outlineStyle ?? "none",
      tabbedOutlineWidth: tabStyle?.outlineWidth ?? "0px",
      active: document.activeElement === button,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
    };
  })()`);
  results.keyboard = focusCheck;
  if (
    !focusCheck.active
    || focusCheck.outlineStyle === "none"
    || focusCheck.outlineWidth === "0px"
    || focusCheck.tabbedOutlineStyle === "none"
    || focusCheck.tabbedOutlineWidth === "0px"
  ) {
    failures.push("keyboard focus");
  }

  const controlLabels = await evaluate(`(() => Array.from(
    document.querySelectorAll("button, input, select, textarea")
  ).filter((item) => !item.hidden && item.getClientRects().length > 0).map((item) => ({
    tag: item.tagName,
    name: item.getAttribute("name") ?? "",
    text: item.textContent?.trim() ?? "",
    aria: item.getAttribute("aria-label") ?? "",
    labels: item.labels?.length ?? 0,
  })))()`);
  results.unlabelledControls = controlLabels.filter((item) => (
    item.tag === "BUTTON"
      ? !item.text && !item.aria
      : !item.aria && item.labels === 0
  ));
  if (results.unlabelledControls.length > 0) failures.push("accessible control labels");

  async function palette() {
    return evaluate(`(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        text: style.getPropertyValue("--aulion-text").trim(),
        bg: style.getPropertyValue("--aulion-bg").trim(),
        secondary: style.getPropertyValue("--aulion-text-secondary").trim(),
        surface: style.getPropertyValue("--aulion-surface").trim(),
        muted: style.getPropertyValue("--aulion-text-muted").trim(),
        accent: style.getPropertyValue("--aulion-accent").trim(),
        onAccent: style.getPropertyValue("--aulion-on-accent").trim(),
        warning: style.getPropertyValue("--aulion-warning").trim(),
        warningSoft: style.getPropertyValue("--aulion-warning-soft").trim(),
        danger: style.getPropertyValue("--aulion-danger").trim(),
        dangerSoft: style.getPropertyValue("--aulion-danger-soft").trim(),
      };
    })()`);
  }

  const light = await palette();
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: "dark" }],
  });
  await wait(100);
  const dark = await palette();

  results.contrast = {
    light: {
      text: contrast(light.text, light.bg),
      secondary: contrast(light.secondary, light.surface),
      muted: contrast(light.muted, light.surface),
      onAccent: contrast(light.onAccent, light.accent),
      warning: contrast(light.warning, light.warningSoft),
      danger: contrast(light.danger, light.dangerSoft),
    },
    dark: {
      text: contrast(dark.text, dark.bg),
      secondary: contrast(dark.secondary, dark.surface),
      muted: contrast(dark.muted, dark.surface),
      onAccent: contrast(dark.onAccent, dark.accent),
      warning: contrast(dark.warning, dark.warningSoft),
      danger: contrast(dark.danger, dark.dangerSoft),
    },
  };
  for (const [theme, entries] of Object.entries(results.contrast)) {
    for (const [name, ratio] of Object.entries(entries)) {
      if (ratio < 4.5) failures.push(`${theme} contrast ${name}`);
    }
  }

  const responsive = [];
  for (const width of [360, 600, 900]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await wait(100);
    responsive.push(await evaluate(`({
      width: ${width},
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      controls: document.querySelectorAll("button, input, select, textarea").length,
      offenders: [...document.querySelectorAll("*")]
        .filter((item) => item.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .slice(0, 8)
        .map((item) => ({
          tag: item.tagName,
          className: item.className?.toString() ?? "",
          right: Math.round(item.getBoundingClientRect().right),
        })),
    })`));
  }
  results.responsive = responsive;
  if (responsive.some((item) => item.overflow > 1 || item.controls === 0)) {
    failures.push("responsive");
  }

  await send("Emulation.setDeviceMetricsOverride", {
    width: 900,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await evaluate(`(() => {
    const button = [...document.querySelectorAll("button")]
      .find((item) => item.textContent.trim() === "Preferencias");
    button?.click();
    return Boolean(button);
  })()`);
  await wait(100);
  const beforeOrganization = await evaluate(`(() => {
    const trees = [...document.querySelectorAll(".sidebar-tree")];
    return {
      treeCount: trees.length,
      linkCount: Number(document.querySelector(".workspace-sidebar")?.dataset.academicLinks ?? 0),
      storedSchema: window.__storedSnapshot?.schemaVersion ?? null,
      storedLinks: window.__storedSnapshot?.academicLinks?.length ?? null,
      axis: trees[0]?.dataset.hierarchy ?? "",
      branchKinds: [...(trees[0]?.querySelectorAll(".tree-branch") ?? [])]
        .map((item) => item.dataset.entityKind),
      contexts: trees[0]?.querySelectorAll(".tree-context").length ?? 0,
    };
  })()`);
  const firstCapture = await send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  await mkdir(resolve("audit", "r7-visual"), { recursive: true });
  await writeFile(
    resolve("audit", "r7-visual", "r7-sidebar-groups-first-900.png"),
    Buffer.from(firstCapture.data, "base64"),
  );
  const changedOrganization = await evaluate(`(() => {
    const form = [...document.querySelectorAll("form")]
      .find((item) => item.querySelector('select[name="organization"]'));
    const select = form?.querySelector('select[name="organization"]');
    if (!form || !select) return false;
    select.value = "subjects_first";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    form.requestSubmit();
    return true;
  })()`);
  await wait(180);
  const afterOrganization = await evaluate(`(() => {
    const trees = [...document.querySelectorAll(".sidebar-tree")];
    return {
      treeCount: trees.length,
      linkCount: Number(document.querySelector(".workspace-sidebar")?.dataset.academicLinks ?? 0),
      storedSchema: window.__storedSnapshot?.schemaVersion ?? null,
      storedLinks: window.__storedSnapshot?.academicLinks?.length ?? null,
      axis: trees[0]?.dataset.hierarchy ?? "",
      branchKinds: [...(trees[0]?.querySelectorAll(".tree-branch") ?? [])]
        .map((item) => item.dataset.entityKind),
      contexts: trees[0]?.querySelectorAll(".tree-context").length ?? 0,
    };
  })()`);
  const secondCapture = await send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  await writeFile(
    resolve("audit", "r7-visual", "r7-sidebar-subjects-first-900.png"),
    Buffer.from(secondCapture.data, "base64"),
  );
  results.organization = {
    changed: changedOrganization,
    before: beforeOrganization,
    after: afterOrganization,
  };
  if (
    !changedOrganization ||
    beforeOrganization.linkCount !== 1 ||
    afterOrganization.linkCount !== 1 ||
    beforeOrganization.contexts < 1 ||
    afterOrganization.contexts < 1 ||
    beforeOrganization.axis !== "groups_first" ||
    beforeOrganization.branchKinds[0] !== "group" ||
    afterOrganization.axis !== "subjects_first" ||
    afterOrganization.branchKinds[0] !== "subject"
  ) {
    failures.push("adaptive sidebar hierarchy");
  }

  await evaluate(`(() => {
    const context = document.querySelector(".tree-context");
    context?.click();
    return Boolean(context);
  })()`);
  await wait(150);
  const sharedContext = await evaluate(`(() => ({
    selected: document.querySelector(".tree-context[data-selected='true']")?.textContent.trim() ?? "",
    breadcrumb: document.querySelector(".breadcrumb")?.textContent.trim() ?? "",
    classes: document.querySelectorAll(".class-group .list-item").length,
  }))()`);
  const contextCapture = await send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  await writeFile(
    resolve("audit", "r7-visual", "r7-academic-context-900.png"),
    Buffer.from(contextCapture.data, "base64"),
  );
  results.academicContext = sharedContext;
  if (
    !sharedContext.selected ||
    sharedContext.breadcrumb !== "Aulion / Mis clases" ||
    sharedContext.classes < 1
  ) {
    failures.push("shared academic context");
  }

  await evaluate(`(() => {
    const button = [...document.querySelectorAll("button")]
      .find((item) => item.textContent.trim() === "Evaluaciones");
    button?.click();
    return Boolean(button);
  })()`);
  await wait(120);
  const evaluationForm = await evaluate(`(() => {
    const form = document.querySelector('[data-r7-form="evaluation"] form');
    return {
      present: Boolean(form),
      purpose: Boolean(form?.querySelector('[name="purpose"]')),
      level: Boolean(form?.querySelector('[name="level"]')),
      subject: Boolean(form?.querySelector('[name="subjectId"]')),
      group: Boolean(form?.querySelector('[name="groupId"]')),
      subjectValue: form?.querySelector('[name="subjectId"]')?.value ?? "",
      groupValue: form?.querySelector('[name="groupId"]')?.value ?? "",
      classField: Boolean(form?.querySelector('[name="classId"]')),
      criteriaFileRole: form?.querySelector('[data-file-role="criteria"]')?.dataset.fileRole ?? "",
      deliveryFileRole: form?.querySelector('[data-file-role="deliveries"]')?.dataset.fileRole ?? "",
    };
  })()`);
  const evaluationCapture = await send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  await writeFile(
    resolve("audit", "r7-visual", "r7-evaluation-form-900.png"),
    Buffer.from(evaluationCapture.data, "base64"),
  );
  results.evaluationForm = evaluationForm;
  if (
    !evaluationForm.present ||
    evaluationForm.purpose ||
    evaluationForm.level ||
    !evaluationForm.subject ||
    !evaluationForm.group ||
    !evaluationForm.subjectValue ||
    !evaluationForm.groupValue ||
    !evaluationForm.classField ||
    evaluationForm.criteriaFileRole !== "criteria" ||
    evaluationForm.deliveryFileRole !== "deliveries"
  ) {
    failures.push("evaluation form runtime");
  }

  await evaluate(`(() => {
    const button = [...document.querySelectorAll("button")]
      .find((item) => item.textContent.trim() === "Actividades");
    button?.click();
    return Boolean(button);
  })()`);
  await wait(120);
  const activityLevels = await evaluate(`(() => {
    const form = document.querySelector('[data-r6-form="activity-generator"] form');
    const select = form?.querySelector('select[name="level"]');
    return [...(select?.options ?? [])].map((option) => option.value);
  })()`);
  results.activityLevels = activityLevels;
  if (
    activityLevels.length !== 1 ||
    activityLevels[0] !== "primary"
  ) {
    failures.push("activity level options");
  }

  results.browserExceptions = exceptions;
  results.externalRequests = requests.filter(
    (url) => /^https?:/i.test(url)
      && !url.startsWith(`http://127.0.0.1:${panelPort}/`)
      && !url.startsWith(`http://127.0.0.1:${DEBUG_PORT}/`),
  );
  if (exceptions.length > 0) failures.push("browser exceptions");
  if (results.externalRequests.length > 0) failures.push("external requests");

  results.failures = failures;
  process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
  assert(failures.length === 0, `QA UI failures: ${failures.join(", ")}`);
} catch (error) {
  process.stderr.write(`${error.stack}\n${browserError}\n`);
  throw error;
} finally {
  socket.close();
  browser.kill();
  await new Promise((resolveClose) => server.close(resolveClose));
}
