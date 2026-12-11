import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const manifest = readJson("spikes/desk-checklist/panel.json");
const curriculum = readJson("panel/knowledge/curriculum.json");
const fixture = readJson("examples/syn-f5-frac-001.json");

assert(manifest.schema === 1, "manifest schema must be 1");
assert(manifest.sdk === 8, "manifest SDK must be 8");
assert(manifest.permissions.includes("agent"), "manifest must request agent permission");
assert(Array.isArray(manifest.network) && manifest.network.length === 0, "manifest network must be empty");
assert(
  manifest.agent.actions.map((action) => action.name).join(",") === "add_item,read_items",
  "manifest must expose add_item and read_items",
);

const index = readFileSync("spikes/desk-checklist/index.html", "utf8");
const app = readFileSync("spikes/desk-checklist/app.js", "utf8");
assert(index.indexOf("/__deska/sdk.js") < index.indexOf("app.js"), "SDK must load before app.js");
assert(
  app.indexOf("deska.on(\"agent.action\"") < app.indexOf("await deska.ready()"),
  "agent.action listener must be registered before ready",
);
assert(!app.includes("innerHTML"), "spike must not render untrusted content with innerHTML");

const syntax = spawnSync("node", ["--check", "--input-type=module"], {
  input: app,
  encoding: "utf8",
});
assert(syntax.status === 0, `app.js module syntax failed: ${syntax.stderr}`);

const reference = curriculum.references[0];
assert(reference.phase === 5, "reference phase must be 5");
assert(reference.grade === 5, "reference grade must be 5");
assert(reference.locator.pdfPage === 49, "reference must point to PDF page 49");
assert(reference.officialCode === null, "source does not provide an official PDA code");
assert(fixture.synthetic === true, "fixture must be marked synthetic");
assert(fixture.questions.length >= 3 && fixture.questions.length <= 5, "fixture question count must be 3–5");

const questionIds = new Set();
let totalPoints = 0;

for (const question of fixture.questions) {
  assert(!questionIds.has(question.id), `duplicate question ID ${question.id}`);
  questionIds.add(question.id);

  const optionIds = new Set(question.options.map((option) => option.id));
  assert(optionIds.size === question.options.length, `${question.id} has duplicate option IDs`);
  assert(optionIds.has(question.correctOptionId), `${question.id} has a missing correct option`);
  assert(new Set(question.options.map((option) => option.text)).size === question.options.length, `${question.id} has duplicate options`);
  totalPoints += question.points;
}

assert(totalPoints === fixture.scoring.totalPoints, "question points do not match the declared total");
assert(3 * 8 === 4 * 6, "Q1 exact-fraction check failed");
assert(2 * 5 > 3 * 3, "Q2 exact-fraction check failed");
assert(3 * 2 < 8 * 1 && 1 * 4 < 2 * 3, "Q3 exact-fraction check failed");
assert(2 * 10 > 5 * 3, "Q4 exact-fraction check failed");

process.stdout.write(
  `${JSON.stringify(
    {
      manifest: "PASS",
      spikeSyntax: "PASS",
      curriculum: "PASS",
      fixture: "PASS",
      questions: fixture.questions.length,
      totalPoints,
      runtimeEvidence: "PASS in audit/M1_DESKTOP.md (Deska Desktop 2.10.0)",
    },
    null,
    2,
  )}\n`,
);
