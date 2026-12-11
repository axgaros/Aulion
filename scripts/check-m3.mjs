import { readFileSync } from "node:fs";

const readText = (path) => readFileSync(path, "utf8");
const readJson = (path) => JSON.parse(readText(path));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const contract = readJson("contracts/p0.contract.json");
const manifest = readJson("panel/panel.json");
const index = readText("panel/index.html");
const app = readText("panel/app.js");
const adapter = readText("panel/js/deska-adapter.js");
const core = readText("panel/js/core.js");
const exporter = readText("panel/js/export.js");
const ui = readText("panel/js/ui.js");

assert(manifest.schema === 1, "manifest schema must be 1");
assert(manifest.id === contract.panelId, "manifest panel ID differs from contract");
assert(manifest.version === contract.manifestVersion, "manifest version differs from contract");
assert(manifest.sdk === contract.sdk, "manifest SDK differs from contract");
assert(Array.isArray(manifest.network) && manifest.network.length === 0, "network must be empty");
assert(
  manifest.permissions.length === 1 && manifest.permissions[0] === "agent",
  "manifest must request only agent permission",
);
assert(
  manifest.agent.actions.map((action) => action.name).join(",") ===
    "get_teacher_context,submit_activity,get_activity_status",
  "manifest actions differ from the frozen order",
);

const sdkPosition = index.indexOf('src="/__deska/sdk.js"');
const appPosition = index.indexOf('src="./app.js"');
assert(sdkPosition >= 0, "index must load the host SDK");
assert(appPosition > sdkPosition, "index must load app.js after the host SDK");
assert(!/https?:\/\//i.test(index), "index must not load remote resources");

assert(adapter.includes('client.on("agent.action"'), "adapter must register agent.action");
assert(
  app.indexOf("adapter.registerAgentActions(handlers)") <
    app.indexOf("await deska.ready()"),
  "app must register handlers before ready",
);
assert(core.includes("required_nonempty"), "core must reject empty semantic text");
assert(core.includes("attempt_conflict"), "core must freeze attempt idempotency");
assert(core.includes("stale_revision"), "core must reject stale revisions");
assert(exporter.includes("connect-src 'none'"), "exported HTML must deny network");
assert(exporter.includes("renderActivityHtml"), "activity exporter is missing");
assert(exporter.includes("renderPrintableSheet"), "worksheet exporter is missing");
assert(exporter.includes("renderAnswerKey"), "answer-key exporter is missing");
assert(ui.includes("replaceChildren"), "UI must render with replaceChildren");
assert(ui.includes("proposalRevision"), "UI must distinguish displayed proposal revision");
assert(!ui.includes("innerHTML"), "UI must not use innerHTML for agent content");
assert(!/\blocalStorage\b|\bindexedDB\b|\bfetch\s*\(/i.test(app), "app must not use browser persistence or network");

process.stdout.write(
  `${JSON.stringify(
    {
      manifest: "PASS",
      sdkOrder: "PASS",
      actions: manifest.agent.actions.map((action) => action.name),
      handlerBeforeReady: "PASS",
      semanticValidation: "PASS",
      offlineExports: "PASS",
      uiSafety: "PASS",
      m3StaticGate: "PASS",
      desktopRuntime: "MANUAL_OPERATION_REQUIRED",
    },
    null,
    2,
  )}\n`,
);
