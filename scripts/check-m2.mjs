import { readFileSync } from "node:fs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
const nonempty = (value) =>
  typeof value === "string" && value.trim().length > 0;

const contract = readJson("contracts/p0.contract.json");
const proposal = readJson("examples/proposal-syn-f5-frac-001.json");
const fixture = readJson("examples/syn-f5-frac-001.json");
const curriculum = readJson("panel/knowledge/curriculum.json");
const interfaces = readFileSync("contracts/P0_INTERFACES.md", "utf8");

assert(contract.contract === "aulion-p0", "contract name must be aulion-p0");
assert(contract.revision === 3, "P0 contract revision must be 3");
assert(contract.status === "frozen", "P0 contract must be frozen");
assert(contract.panelId === "aulion", "panel ID must be aulion");
assert(contract.sdk === 8, "SDK must be 8");
assert(contract.workflow === "lesson_activity", "P0 workflow must be lesson_activity");
assert(contract.requestId === proposal.requestId, "contract and proposal request IDs differ");
assert(contract.attemptId === proposal.attemptId, "contract and proposal attempt IDs differ");

const actionNames = Object.keys(contract.actions).sort();
assert(
  actionNames.join(",") ===
    "get_activity_status,get_teacher_context,submit_activity",
  "P0 must expose exactly the three frozen actions",
);
assert(
  contract.actions.get_teacher_context.kind === "read",
  "get_teacher_context must be read",
);
assert(
  contract.actions.submit_activity.kind === "write",
  "submit_activity must be write",
);
assert(
  contract.actions.get_activity_status.kind === "read",
  "get_activity_status must be read",
);

for (const state of [
  "DRAFT",
  "REQUESTED",
  "PROPOSED",
  "VALIDATED",
  "APPROVED",
  "EXPORTED",
  "INVALID",
  "CANCELLED",
  "ERROR",
]) {
  assert(contract.states.includes(state), `missing state ${state}`);
}

for (const error of [
  "invalid_input",
  "request_not_found",
  "stale_revision",
  "attempt_conflict",
  "reference_not_found",
  "internal_error",
]) {
  assert(contract.errors.includes(error), `missing error code ${error}`);
}

for (const text of [
  "trim()",
  "required_nonempty",
  "stale_revision",
  "attempt_conflict",
  "No se permiten transiciones a `APPROVED` o `EXPORTED` desde una accion MCP.",
]) {
  assert(interfaces.includes(text), `interface contract is missing: ${text}`);
}

assert(proposal.kind === contract.workflow, "proposal kind differs from workflow");
assert(proposal.referenceId === curriculum.references[0].id, "proposal reference is unknown");
assert(proposal.segments.length >= 2 && proposal.segments.length <= 6, "segment count is outside 2-6");
assert(proposal.questions.length >= 3 && proposal.questions.length <= 5, "question count is outside 3-5");

const segmentMinutes = proposal.segments.reduce((sum, segment) => sum + segment.minutes, 0);
assert(segmentMinutes <= 30, "D0 segment minutes exceed 30");
assert(segmentMinutes === 30, "D0 example should use the complete 30-minute request");

for (const field of ["title", "objective", "referenceId"]) {
  assert(nonempty(proposal[field]), `${field} must be non-empty`);
  assert(
    proposal[field].length <= contract.limits[field],
    `${field} exceeds its contract limit`,
  );
}

for (const [index, segment] of proposal.segments.entries()) {
  for (const field of ["label", "instruction", "resource"]) {
    assert(nonempty(segment[field]), `segments[${index}].${field} must be non-empty`);
  }
  assert(Number.isInteger(segment.minutes) && segment.minutes > 0, `segments[${index}].minutes is invalid`);
}

let totalPoints = 0;
for (const [index, question] of proposal.questions.entries()) {
  for (const field of [
    "question",
    "optionA",
    "optionB",
    "optionC",
    "optionD",
    "explanation",
  ]) {
    assert(nonempty(question[field]), `questions[${index}].${field} must be non-empty`);
  }
  const options = ["optionA", "optionB", "optionC", "optionD"].map(
    (field) => question[field].trim(),
  );
  assert(new Set(options).size === 4, `questions[${index}] options are not distinct`);
  assert(["A", "B", "C", "D"].includes(question.correctOption), `questions[${index}] key is invalid`);
  assert(
    Number.isInteger(question.points) &&
      question.points >= 1 &&
      question.points <= contract.limits.points,
    `questions[${index}] points are invalid`,
  );
  totalPoints += question.points;
}

assert(totalPoints === fixture.scoring.totalPoints, "proposal and fixture point totals differ");
assert(totalPoints === 4, "D0 proposal must keep the verified four-point fixture");
assert(fixture.synthetic === true, "D0 fixture must remain synthetic");

const invalidCases = [
  { ...proposal, title: "   " },
  {
    ...proposal,
    questions: proposal.questions.map((question, index) =>
      index === 0 ? { ...question, optionD: question.optionA } : question,
    ),
  },
  {
    ...proposal,
    segments: proposal.segments.map((segment) => ({ ...segment, minutes: 20 })),
  },
];

assert(!nonempty(invalidCases[0].title), "empty-title negative fixture is not invalid");
assert(
  new Set(
    ["optionA", "optionB", "optionC", "optionD"].map(
      (field) => invalidCases[1].questions[0][field],
    ),
  ).size < 4,
  "duplicate-option negative fixture is not invalid",
);
assert(
  invalidCases[2].segments.reduce((sum, segment) => sum + segment.minutes, 0) > 30,
  "minute-overflow negative fixture is not invalid",
);

process.stdout.write(
  `${JSON.stringify(
    {
      contract: "PASS",
      actions: actionNames,
      states: contract.states.length,
      d0Reference: proposal.referenceId,
      segments: proposal.segments.length,
      segmentMinutes,
      questions: proposal.questions.length,
      totalPoints,
      negativeContractCases: invalidCases.length,
      m2Gate: "PASS",
    },
    null,
    2,
  )}\n`,
);
