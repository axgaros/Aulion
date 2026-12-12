import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";

import {
  approveProposal,
  createInitialState,
  submitProposal,
} from "../panel/js/core.js";
import {
  renderActivityHtml,
  renderAnswerKey,
  renderPrintableSheet,
} from "../panel/js/export.js";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 22000 + (process.pid % 1000);
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const context = {
  requestId: "D0-SYN-F5-FRAC-001",
  contextId: "D0-SYN-CONTEXT-001",
  workflow: "lesson_activity",
  topic: "Fracciones equivalentes, comparacion y orden",
  phase: 5,
  grade: 5,
  field: "Saberes y Pensamiento Cientifico",
  durationMinutes: 30,
  resources: ["papel", "proyector", "pizarra"],
  preferences: ["actividad interactiva", "ficha imprimible", "clave separada"],
  reference: {
    id: "aulion-sep-f5-q5-fracciones-equivalentes",
    pdaText:
      "Resuelve situaciones problematicas que implican comparar y ordenar fracciones.",
    locator: "PDF p. 49 / impresa p. 49",
    sha256:
      "EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90",
  },
  revision: "r0",
};

const proposal = await readJson("examples/proposal-syn-f5-frac-001.json");
const submitted = submitProposal(
  createInitialState(context),
  proposal,
  context,
);
assert(submitted.ok && submitted.valid, "D0 proposal must submit as valid");
const approved = approveProposal(submitted.state, submitted.revision);
assert(approved.ok, "D0 proposal must be approvable by the human-only boundary");

const profile = await mkdtemp(join(tmpdir(), "aulion-edge-"));
const activityPath = join(profile, "actividad.html");
const worksheetPath = join(profile, "ficha.html");
const answerKeyPath = join(profile, "clave.html");
await writeFile(activityPath, renderActivityHtml(approved.state), "utf8");
await writeFile(worksheetPath, renderPrintableSheet(approved.state), "utf8");
await writeFile(answerKeyPath, renderAnswerKey(approved.state), "utf8");

let browserError = "";
const browser = spawn(
  EDGE,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"], windowsHide: true },
);
browser.stderr.setEncoding("utf8");
browser.stderr.on("data", (chunk) => {
  browserError += chunk;
});

let debuggerUrl = "";
for (let attempt = 0; attempt < 60; attempt += 1) {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    const version = await response.json();
    debuggerUrl = version.webSocketDebuggerUrl;
    break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
assert(debuggerUrl, "headless Edge debugger did not start");

const targetResponse = await fetch(
  `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(pathToFileURL(activityPath).href)}`,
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
const requests = [];

socket.addEventListener("message", async (event) => {
  let text;
  try {
    text = typeof event.data === "string"
      ? event.data
      : await event.data.text();
  } catch (error) {
    console.error("WebSocket message decode failed:", error.message);
    return;
  }

  let message;
  try {
    message = JSON.parse(text);
  } catch (error) {
    console.error("WebSocket JSON parse failed:", error.message);
    return;
  }
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
    return;
  }

  if (message.method === "Network.requestWillBeSent") {
    requests.push(message.params.request.url);
  }

  for (const listener of listeners.get(message.method) ?? []) {
    listener(message.params);
  }
});
socket.addEventListener("close", () => {
  for (const { reject } of pending.values()) {
    reject(new Error(`CDP socket closed: ${browserError.trim()}`));
  }
  pending.clear();
});

function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`timeout waiting for CDP ${method}`));
    }, 30000);
    pending.set(id, {
      resolve(value) {
        clearTimeout(timer);
        resolve(value);
      },
      reject(error) {
        clearTimeout(timer);
        reject(error);
      },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

function waitForEvent(method, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), timeout);
    const listener = (params) => {
      clearTimeout(timer);
      const values = listeners.get(method) ?? [];
      listeners.set(method, values.filter((item) => item !== listener));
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
    throw new Error(result.exceptionDetails.text);
  }
  return result.result.value;
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  const loaded = waitForEvent("Page.loadEventFired");
  await send("Page.navigate", { url: pathToFileURL(activityPath).href });
  await loaded;

  const correctResult = await evaluate(`(() => {
    const form = document.getElementById("aulion-activity");
    for (const question of form.querySelectorAll(".question")) {
      question.querySelector('input[data-correct="true"]').checked = true;
    }
    form.requestSubmit();
    return {
      score: document.getElementById("aulion-score").textContent,
      correct: Array.from(form.querySelectorAll(".feedback.correct")).length,
      incorrect: Array.from(form.querySelectorAll(".feedback.incorrect")).length,
      print: Boolean(document.getElementById("aulion-print")),
    };
  })()`);
  assert(correctResult.score.includes("4 de 4"), "correct answers did not score 4/4");
  assert(correctResult.correct === 4 && correctResult.incorrect === 0, "correct feedback failed");
  assert(correctResult.print === true, "activity print control is missing");

  const wrongAndReset = await evaluate(`(() => {
    const form = document.getElementById("aulion-activity");
    document.getElementById("aulion-reset").click();
    for (const question of form.querySelectorAll(".question")) {
      const wrong = Array.from(question.querySelectorAll("input")).find(
        (input) => input.dataset.correct !== "true",
      );
      wrong.checked = true;
    }
    form.requestSubmit();
    const wrongScore = document.getElementById("aulion-score").textContent;
    const wrongFeedback = form.querySelectorAll(".feedback.incorrect").length;
    document.getElementById("aulion-reset").click();
    return {
      wrongScore,
      wrongFeedback,
      resetScore: document.getElementById("aulion-score").textContent,
      hiddenFeedback: Array.from(form.querySelectorAll(".feedback")).every((item) => item.hidden),
    };
  })()`);
  assert(wrongAndReset.wrongScore.includes("0 de 4"), "wrong answers did not score 0/4");
  assert(wrongAndReset.wrongFeedback === 4, "incorrect feedback failed");
  assert(wrongAndReset.resetScore === "", "reset did not clear the score");
  assert(wrongAndReset.hiddenFeedback, "reset did not clear feedback");

  const worksheetLoaded = waitForEvent("Page.loadEventFired");
  await send("Page.navigate", { url: pathToFileURL(worksheetPath).href });
  await worksheetLoaded;
  const worksheet = await evaluate(`(() => ({
    title: document.querySelector("h1")?.textContent ?? "",
    hasKey: document.body.textContent.includes("Respuesta correcta"),
    hasPrint: Boolean(document.getElementById("aulion-print")),
  }))()`);
  assert(worksheet.title.includes("Fracciones equivalentes"), "worksheet title missing");
  assert(worksheet.hasKey === false, "worksheet leaked the answer key");
  assert(worksheet.hasPrint === true, "worksheet print control is missing");

  const keyLoaded = waitForEvent("Page.loadEventFired");
  await send("Page.navigate", { url: pathToFileURL(answerKeyPath).href });
  await keyLoaded;
  const answerKey = await evaluate(`(() => ({
    title: document.querySelector("h1")?.textContent ?? "",
    keys: document.querySelectorAll(".answer").length,
    points: document.body.textContent.includes("Puntuación total: 4 puntos"),
  }))()`);
  assert(answerKey.title.includes("Clave de respuestas"), "answer-key title missing");
  assert(answerKey.keys === 4, "answer key must contain four answers");
  assert(answerKey.points === true, "answer key total is missing");

  const networkRequests = requests.filter((url) => /^https?:/i.test(url));
  assert(networkRequests.length === 0, `offline export requested network: ${networkRequests.join(", ")}`);

  process.stdout.write(`${JSON.stringify({
    activity: "PASS",
    correctAnswers: correctResult.score,
    wrongAnswers: wrongAndReset.wrongScore,
    reset: "PASS",
    worksheetWithoutKey: "PASS",
    answerKey: "PASS",
    offlineNetworkRequests: networkRequests.length,
    browser: "Microsoft Edge headless 158.0.4370.61",
    exportBrowserGate: "PASS",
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
    // Edge can keep a crashpad file open briefly; the OS temp cleanup owns it.
  }
}
