import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";

import {
  approveProposal,
  createInitialState,
  submitProposal,
} from "../../panel/js/core.js";
import {
  renderActivityHtml,
  renderAnswerKey,
  renderPrintableSheet,
} from "../../panel/js/export.js";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const DEBUG_PORT = 19375;
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
const clone = (value) => structuredClone(value);

const proposal = JSON.parse(
  await readFile(new URL("../../examples/proposal-syn-f5-frac-001.json", import.meta.url), "utf8"),
);

const context = {
  requestId: proposal.requestId,
  contextId: "context-typed-qa",
  workflow: "lesson_activity",
  topic: "Componentes tipados",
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
    sha256: "EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90",
  },
  revision: "r0",
};

const fixtures = {
  "fraction-lab": {
    prompt: "Compara las fracciones.",
    left: { numerator: 3, denominator: 5 },
    right: { numerator: 2, denominator: 3 },
  },
  "number-line": {
    prompt: "Ubica el valor en la recta.",
    min: 0,
    max: 10,
    step: 2,
    target: 6,
  },
  geometry: {
    shape: "rectangle",
    question: "area",
    width: 4,
    height: 3,
    unit: "cm",
  },
  charts: {
    chartType: "bar",
    question: "max",
    categories: [
      { label: "Azul", value: 4 },
      { label: "Rojo", value: 9 },
    ],
  },
  matching: {
    pairs: [
      { left: "1/2", right: "0.5" },
      { left: "1/4", right: "0.25" },
    ],
  },
  classification: {
    categories: ["Par", "Impar"],
    items: [
      { text: "8", category: "Par" },
      { text: "7", category: "Impar" },
    ],
  },
  timeline: {
    events: [
      { label: "Planteamiento", date: "Paso 1" },
      { label: "Desarrollo", date: "Paso 2" },
    ],
  },
  ordering: {
    items: ["Inicio", "Práctica", "Cierre"],
  },
  cloze: {
    template: "Una fracción tiene {{1}} y {{2}}.",
    answers: ["numerador", "denominador"],
  },
  assessment: {
    questions: [{
      id: "q1",
      prompt: "¿Cuánto es 1/2 + 1/2?",
      options: ["1", "1/2"],
      answer: 0,
      points: 2,
      explanation: "Dos mitades forman un entero.",
    }],
  },
  diagram: {
    nodes: [
      { id: "n1", prompt: "Término superior", answer: "numerador" },
      { id: "n2", prompt: "Término inferior", answer: "denominador" },
    ],
    links: [{ from: "n1", to: "n2", label: "relación" }],
  },
  flashcards: {
    cards: [
      { id: "c1", front: "1/2", back: "Una de dos partes iguales" },
    ],
  },
};

const profile = await mkdtemp(join(tmpdir(), "aulion-typed-qa-"));
const htmlFiles = new Map();

for (const [type, parameters] of Object.entries(fixtures)) {
  const typedProposal = {
    ...clone(proposal),
    attemptId: `attempt-${type}`,
    title: `Actividad ${type}`,
    objective: "Resolver una tarea sintética de QA.",
    componentType: type,
    componentParameters: parameters,
  };
  const submitted = submitProposal(createInitialState(context), typedProposal, context);
  assert(submitted.ok && submitted.valid, `${type} proposal did not validate: ${JSON.stringify(submitted.errors)}`);
  const approved = approveProposal(submitted.state, submitted.revision);
  assert(approved.ok, `${type} proposal did not approve`);

  const activityHtml = renderActivityHtml(approved.state);
  const worksheetHtml = renderPrintableSheet(approved.state);
  const keyHtml = renderAnswerKey(approved.state);
  assert(!worksheetHtml.includes('id="aulion-typed-feedback"'), `${type} worksheet contains interactive feedback`);
  assert(keyHtml.includes("Respuestas y explicaciones"), `${type} answer key is missing`);

  const activityPath = join(profile, `${type}-activity.html`);
  await writeFile(activityPath, activityHtml, "utf8");
  htmlFiles.set(type, activityPath);
}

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
    `--user-data-dir=${join(process.env.TEMP, `aulion-typed-edge-${Date.now()}`)}`,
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
  `http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent("about:blank")}`,
  { method: "PUT" },
);
await new Promise((resolveWait) => setTimeout(resolveWait, 300));
const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
const target = targets.find((item) => item.type === "page");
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
const networkRequests = [];

socket.addEventListener("message", async (event) => {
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
    networkRequests.push(message.params.request.url);
  }
  for (const listener of listeners.get(message.method) ?? []) {
    listener(message.params);
  }
});

function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolveSend, rejectSend) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      rejectSend(new Error(`timeout waiting for CDP ${method}`));
    }, 10000);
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

function waitForEvent(method, timeout = 10000) {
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

function fillExpression(type, parameters) {
  const data = JSON.stringify(parameters);
  return `(() => {
    const type = ${JSON.stringify(type)};
    const parameters = ${data};
    const form = document.getElementById("aulion-activity");
    const setValue = (selector, value) => {
      const input = form.querySelector(selector);
      if (!input) throw new Error("Missing control " + selector);
      input.value = String(value);
    };
    if (type === "fraction-lab") {
      const left = parameters.left.numerator * parameters.right.denominator;
      const right = parameters.right.numerator * parameters.left.denominator;
      const symbol = left === right ? "=" : left < right ? "<" : ">";
      const input = form.querySelector('input[name="aulion-prediction"][value="' + symbol + '"]');
      input.checked = true;
    } else if (type === "number-line") {
      setValue('[name="aulion-number-answer"]', parameters.target);
    } else if (type === "geometry") {
      const answer = parameters.shape === "triangle"
        ? (parameters.base * parameters.height) / 2
        : parameters.question === "perimeter"
          ? 2 * (parameters.width + parameters.height)
          : parameters.width * parameters.height;
      setValue('[name="aulion-geometry-answer"]', answer);
    } else if (type === "charts") {
      const maximum = parameters.categories.reduce((selected, item) => (
        !selected || item.value > selected.value ? item : selected
      ), null);
      const select = form.querySelector('[name="aulion-chart-label"]');
      const option = Array.from(select.options).find((item) => item.textContent.trim() === maximum.label);
      select.value = option.value;
    } else if (type === "matching") {
      parameters.pairs.forEach((pair, index) => {
        const select = form.querySelector('[name="aulion-match"][data-source-index="' + index + '"]');
        const option = Array.from(select.options).find((item) => item.textContent.trim() === pair.right);
        select.value = option.value;
      });
    } else if (type === "classification") {
      parameters.items.forEach((item, index) => {
        const select = form.querySelector('[name="aulion-classify"][data-source-index="' + index + '"]');
        select.value = String(parameters.categories.indexOf(item.category));
      });
    } else if (type === "timeline" || type === "ordering") {
      form.querySelectorAll('[name="aulion-order"]').forEach((select) => {
        select.value = String(Number(select.dataset.sourceIndex) + 1);
      });
    } else if (type === "cloze") {
      form.querySelectorAll('[name="aulion-cloze"]').forEach((input) => {
        input.value = parameters.answers[Number(input.dataset.sourceIndex)];
      });
    } else if (type === "assessment") {
      parameters.questions.forEach((question, index) => {
        const input = form.querySelector(
          'input[name="aulion-assessment-' + index + '"][value="' + question.answer + '"]'
        );
        input.checked = true;
      });
    } else if (type === "diagram") {
      form.querySelectorAll('[name="aulion-diagram"]').forEach((input) => {
        input.value = parameters.nodes[Number(input.dataset.sourceIndex)].answer;
      });
    } else if (type === "flashcards") {
      form.querySelectorAll('[name="aulion-known"]').forEach((input) => {
        input.checked = true;
      });
    }
    form.requestSubmit();
    return true;
  })()`;
}

const results = [];

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");

  for (const [type, parameters] of Object.entries(fixtures)) {
    const loaded = waitForEvent("Page.loadEventFired");
    await send("Page.navigate", {
      url: pathToFileURL(htmlFiles.get(type)).href,
    });
    await loaded;

    const initial = await evaluate(`(() => ({
      form: Boolean(document.getElementById("aulion-activity")),
      print: Boolean(document.getElementById("aulion-print")),
      feedbackHidden: document.getElementById("aulion-typed-feedback")?.hidden ?? false,
      typedData: Boolean(document.getElementById("aulion-typed-data")),
    }))()`);
    assert(initial.form && initial.print && initial.typedData, `${type} runtime is incomplete`);
    assert(initial.feedbackHidden, `${type} showed feedback before submission`);

    await evaluate(fillExpression(type, parameters));
    await new Promise((resolveWait) => setTimeout(resolveWait, 80));
    const submitted = await evaluate(`(() => {
      const feedback = document.getElementById("aulion-typed-feedback");
      return {
        text: feedback?.textContent ?? "",
        className: feedback?.className ?? "",
        hidden: feedback?.hidden ?? true,
        marks: document.querySelectorAll(".item-mark:not([hidden])").length,
      };
    })()`);
    assert(!submitted.hidden, `${type} did not show feedback`);
    assert(submitted.marks > 0, `${type} did not mark any result`);
    assert(
      type === "flashcards"
        ? submitted.text.includes("Autoevaluacion")
        : submitted.className.includes("correct"),
      `${type} did not report a correct local result: ${submitted.text}`,
    );

    await evaluate(`document.getElementById("aulion-reset").click()`);
    const reset = await evaluate(`(() => ({
      feedbackHidden: document.getElementById("aulion-typed-feedback").hidden,
      marks: document.querySelectorAll(".item-mark:not([hidden])").length,
      checked: document.querySelectorAll('#aulion-activity input:checked').length,
    }))()`);
    assert(reset.feedbackHidden && reset.marks === 0 && reset.checked === 0, `${type} did not reset`);
    results.push({ type, feedback: submitted.text, reset: "PASS" });
  }

  const externalRequests = networkRequests.filter((url) => /^https?:/i.test(url));
  assert(exceptions.length === 0, `browser exceptions: ${exceptions.join(" | ")}`);
  assert(externalRequests.length === 0, `typed exports requested network: ${externalRequests.join(", ")}`);

  process.stdout.write(`${JSON.stringify({
    components: results,
    count: results.length,
    browserExceptions: exceptions.length,
    externalRequests: externalRequests.length,
    typedBrowserGate: "PASS",
  }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error.stack}\n${browserError}\n`);
  throw error;
} finally {
  socket.close();
  browser.kill();
  try {
    await rm(profile, { recursive: true, force: true });
  } catch {
    // The OS temporary directory owns files Edge may keep open briefly.
  }
}
