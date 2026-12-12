import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  getProfileLevels,
  resolvePreferredOrganization,
} from "../../panel/js/ui.js";

const [ui, html, css] = await Promise.all([
  readFile("panel/js/ui.js", "utf8"),
  readFile("panel/index.html", "utf8"),
  readFile("panel/app.css", "utf8"),
]);
const failures = [];
const checks = {};
const check = (name, pass, evidence = "") => {
  checks[name] = { pass: Boolean(pass), evidence };
  if (!pass) failures.push(name);
};

check(
  "profile:four-levels",
  getProfileLevels({
    levels: ["preschool", "primary", "secondary", "high_school", "university"],
  }).join(",") === "preschool,primary,secondary,high_school",
);
check(
  "organization:primary-groups-first",
  resolvePreferredOrganization({ levels: ["primary"] }) === "groups_first",
);
check(
  "organization:high-school-subjects-first",
  resolvePreferredOrganization({ levels: ["high_school"] }) === "subjects_first",
);
check(
  "organization:secondary-balanced",
  resolvePreferredOrganization({ levels: ["secondary"] }) === "balanced",
);
check("navigation:evaluations", html.includes("Evaluaciones") && ui.includes('id: "evaluations"'));
check("onboarding:no-fraction-example", !/clase de ejemplo de fracciones/i.test(ui));
check(
  "onboarding:profile-fields",
  ["levels", "organization", "grades", "semesters", "subjects", "fields", "groups", "defaultMinutes", "resources", "preferences"]
    .every((name) => ui.includes(`name: "${name}"`)),
);
check(
  "class:explicit-activity-choice",
  ui.includes('name: "includeActivity"')
    && ui.includes('name: "activityBrief"')
    && ui.includes('includeActivity: includesActivity')
    && ui.includes('workflow: "lesson_activity"'),
);
check(
  "activity:natural-language-no-technical-selector",
  !ui.includes("componentType")
    && ui.includes("Describe con tus palabras")
    && ui.includes("No necesitas elegir una familia"),
);
check(
  "request:explicit-context",
  ["classId", "subjectId", "groupIds", "level", "objective"].every((name) => (
    ui.includes(`${name}:`)
  )),
);
check(
  "evaluation:independent-workspace",
  ui.includes("function buildEvaluations")
    && ui.includes('fileInput.multiple = true')
    && ui.includes('fileInput.required = true')
    && ui.includes("onSubmitEvaluation")
    && ui.includes("onRemoveEvidence"),
);
check(
  "evaluation:simplified-context",
  (() => {
    const start = ui.indexOf("function buildEvaluationComposer");
    const end = ui.indexOf("function buildEvaluationListItem");
    const block = start >= 0 && end > start ? ui.slice(start, end) : "";
    return block.includes('section.dataset.r7Form = "evaluation"')
      && !block.includes('name: "purpose"')
      && !block.includes('name: "level"')
      && block.includes('focusKey: "evaluation-subject"')
      && block.includes('focusKey: "evaluation-group"');
  })(),
);
check(
  "evaluation:criteria-and-deliveries-separated",
  ui.includes('criteriaInput.dataset.fileRole = "criteria"')
    && ui.includes('fileInput.dataset.fileRole = "deliveries"')
    && ui.includes("deliveryLabel")
    && ui.includes("MAX_EVALUATION_FILES"),
);
check(
  "evaluation:structured-results",
  ["transcript", "ambiguousFragments", "provisionalScore", "feedback", "reviewState"]
    .every((name) => ui.includes(name)),
);
check(
  "evaluation:human-review-controls",
  ui.includes("Revisión por reactivo")
    && ui.includes("Aprobar resultado revisado")
    && ui.includes("reviewState")
    && ui.includes("data-result-score"),
);
check(
  "responsive:360-600-900",
  css.includes("@media (max-width: 359px)")
    && css.includes("@media (min-width: 600px)")
    && css.includes("@media (min-width: 900px)"),
);

const report = {
  ok: failures.length === 0,
  checks,
  failures,
  boundary:
    "This checker validates the R6 UI contract statically. Edge/runtime regressions are reported separately; native Deska ports and photographic inference require runtime evidence and are not simulated here.",
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
assert.equal(failures.length, 0, `R6 UI failures: ${failures.join(", ")}`);
