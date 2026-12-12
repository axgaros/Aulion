const EXPORTABLE_STATES = new Set(["APPROVED", "EXPORTED"]);
const OPTION_KEYS = ["optionA", "optionB", "optionC", "optionD"];
const OPTION_LABELS = {
  A: "optionA",
  B: "optionB",
  C: "optionC",
  D: "optionD",
};

const DOCUMENT_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; " +
  "script-src 'nonce-aulion-fixed'; img-src data:; connect-src 'none'; " +
  "form-action 'none'; base-uri 'none'";

const PAGE_STYLE = `
:root {
  color-scheme: light dark;
  --ink: #211c1e;
  --muted: #655c60;
  --paper: #fffdf7;
  --surface: #f3efeb;
  --line: #cfc4bd;
  --accent: #7a1f35;
  --accent-ink: #ffffff;
  --ok: #25533c;
  --ok-bg: #e3eee7;
  --bad: #8b2e25;
  --bad-bg: #f9e2df;
  --focus: #a35a12;
}
@media (prefers-color-scheme: dark) {
  :root {
    --ink: #f1edef;
    --muted: #c4b9bd;
    --paper: #211d1f;
    --surface: #2b2528;
    --line: #66575e;
    --accent: #e19aac;
    --accent-ink: #2b1018;
    --ok: #9ed7b4;
    --ok-bg: #263e30;
    --bad: #ffb0a6;
    --bad-bg: #4a241f;
    --focus: #ffc266;
  }
}
* { box-sizing: border-box; }
html { background: var(--surface); }
body {
  margin: 0;
  color: var(--ink);
  background: var(--surface);
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: 16px;
  line-height: 1.5;
}
.sheet {
  width: min(880px, calc(100% - 32px));
  margin: 24px auto;
  padding: 32px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 12px 32px rgb(20 35 26 / 12%);
}
h1, h2, h3, p { margin-top: 0; }
h1 { font-size: clamp(1.75rem, 4vw, 2.45rem); line-height: 1.15; }
h2 { margin-top: 28px; font-size: 1.3rem; }
h3 { margin-bottom: 8px; font-size: 1.08rem; }
.eyebrow {
  margin-bottom: 8px;
  color: var(--accent);
  font-size: .78rem;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
}
.lead { color: var(--muted); font-size: 1.05rem; }
.meta, .reference {
  padding: 12px 14px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  font-size: .9rem;
}
.meta { display: flex; flex-wrap: wrap; gap: 6px 18px; }
.reference { margin-top: 12px; overflow-wrap: anywhere; }
.segments { padding-left: 1.4rem; }
.segments li { margin-bottom: 12px; }
.resource { color: var(--muted); font-size: .9rem; }
.question {
  margin: 18px 0;
  padding: 18px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.question legend {
  max-width: 100%;
  padding: 0 6px;
  font-weight: 750;
}
.options { display: grid; gap: 8px; }
.option {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
  cursor: pointer;
}
.option:hover { border-color: var(--accent); }
.option input { margin-top: .25rem; accent-color: var(--accent); }
.feedback {
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  font-weight: 700;
}
.feedback.correct { color: var(--ok); background: var(--ok-bg); }
.feedback.incorrect { color: var(--bad); background: var(--bad-bg); }
.feedback.pending { color: var(--muted); background: var(--surface); }
.solution {
  margin-top: 10px;
  padding: 12px;
  color: var(--muted);
  background: var(--surface);
  border-left: 4px solid var(--accent);
}
.score { min-height: 1.5em; margin: 12px 0; font-weight: 800; }
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 20px 0 4px;
}
button {
  min-height: 42px;
  padding: 9px 16px;
  color: var(--accent-ink);
  background: var(--accent);
  border: 1px solid var(--accent);
  border-radius: 9px;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
}
button.secondary {
  color: var(--ink);
  background: transparent;
  border-color: var(--line);
}
button:focus-visible, .option:focus-within {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.note {
  margin-top: 24px;
  padding-top: 16px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: .86rem;
}
.lines { height: 2.4rem; border-bottom: 1px solid var(--line); }
.answer {
  margin: 12px 0;
  padding: 12px 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 9px;
}
.answer strong { color: var(--accent); }
.student-fields {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 20px;
  margin: 18px 0;
}
.student-fields div { border-bottom: 1px solid var(--line); min-height: 2rem; }
@media (max-width: 600px) {
  .sheet { width: 100%; margin: 0; padding: 20px; border: 0; border-radius: 0; }
  .student-fields { grid-template-columns: 1fr; }
}
@media print {
  :root {
    --ink: #000000;
    --muted: #333333;
    --paper: #ffffff;
    --surface: #ffffff;
    --line: #777777;
    --accent: #000000;
  }
  html, body { background: #ffffff; }
  .sheet {
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  .controls { display: none !important; }
  .question, .answer { break-inside: avoid; }
}
`;

const ACTIVITY_SCRIPT = `
(() => {
  const form = document.getElementById("aulion-activity");
  if (!form) return;

  const score = document.getElementById("aulion-score");
  const getQuestions = () => Array.from(form.querySelectorAll(".question"));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let correctCount = 0;
    let answeredCount = 0;

    getQuestions().forEach((section) => {
      const selected = section.querySelector('input[type="radio"]:checked');
      const feedback = section.querySelector(".feedback");
      const solution = section.querySelector(".solution");
      feedback.hidden = false;
      feedback.classList.remove("correct", "incorrect", "pending");

      if (!selected) {
        feedback.classList.add("pending");
        feedback.textContent = "Selecciona una respuesta.";
        solution.hidden = true;
        return;
      }

      answeredCount += 1;
      const isCorrect = selected.dataset.correct === "true";
      feedback.classList.add(isCorrect ? "correct" : "incorrect");
      feedback.textContent = isCorrect
        ? "Correcto."
        : "Incorrecto. Revisa la explicación.";
      solution.hidden = false;
      if (isCorrect) correctCount += 1;
    });

    const total = getQuestions().length;
    score.textContent = answeredCount === 0
      ? "Aún no hay respuestas seleccionadas."
      : \`Resultado: \${correctCount} de \${total} respuestas correctas. Contestadas: \${answeredCount}.\`;
  });

  const reset = document.getElementById("aulion-reset");
  reset.addEventListener("click", () => {
    form.reset();
    score.textContent = "";
    getQuestions().forEach((section) => {
      const feedback = section.querySelector(".feedback");
      const solution = section.querySelector(".solution");
      feedback.hidden = true;
      feedback.textContent = "";
      feedback.classList.remove("correct", "incorrect", "pending");
      solution.hidden = true;
    });
  });

  const print = document.getElementById("aulion-print");
  print.addEventListener("click", () => window.print());
})();
`;

const PRINT_SCRIPT = `
(() => {
  const button = document.getElementById("aulion-print");
  if (button) button.addEventListener("click", () => window.print());
})();
`;

async function loadActivityEngineModule() {
  try {
    return await import(
      new URL("./activity-engine.js", import.meta.url).href
    );
  } catch {
    if (typeof process === "undefined" || !process.cwd) return null;
    const root = process.cwd().replaceAll("\\", "/").replace(/^\/+/, "");
    try {
      return await import(
        `file:///${root}/panel/js/activity-engine.js`
      );
    } catch {
      return null;
    }
  }
}

const ACTIVITY_ENGINE_MODULE = await loadActivityEngineModule();
const ACTIVITY_ENGINE = ACTIVITY_ENGINE_MODULE?.createActivityEngine?.() ?? null;

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

function htmlDocument(title, body, script) {
  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${DOCUMENT_CSP}">
  <title>${escapeHtml(title)}</title>
  <style>${PAGE_STYLE}${TYPED_PAGE_STYLE}</style>
</head>
<body>
${body}
  <script nonce="aulion-fixed">${script}</script>
</body>
</html>`;
}

function hasTypedComponentDeclaration(proposal) {
  if (!proposal || typeof proposal !== "object") return false;
  const component =
    proposal.component &&
    typeof proposal.component === "object" &&
    !Array.isArray(proposal.component)
      ? proposal.component
      : null;
  return (
    Object.prototype.hasOwnProperty.call(proposal, "componentType") ||
    Object.prototype.hasOwnProperty.call(proposal, "componentParameters") ||
    Boolean(component && Object.prototype.hasOwnProperty.call(component, "parameters"))
  );
}

function exportableProposal(state) {
  if (
    !state ||
    typeof state !== "object" ||
    !EXPORTABLE_STATES.has(state.state)
  ) {
    throw new Error("EXPORT_REQUIRES_APPROVED_PROPOSAL");
  }

  if (
    !state.proposal ||
    typeof state.proposal !== "object" ||
    state.proposalRevision !== state.revision ||
    state.lastValidRevision !== state.revision ||
    state.approvedRevision !== state.revision ||
    !Array.isArray(state.proposal.segments) ||
    (!Array.isArray(state.proposal.questions) &&
      !hasTypedComponentDeclaration(state.proposal))
  ) {
    throw new Error("EXPORT_REVISION_MISMATCH");
  }

  if (
    state.state === "EXPORTED" &&
    state.exportedRevision !== state.revision
  ) {
    throw new Error("EXPORT_REVISION_MISMATCH");
  }

  return state.proposal;
}

function contextMeta(state) {
  const context = state.context && typeof state.context === "object"
    ? state.context
    : {};
  const fields = [];

  if (context.grade !== undefined) {
    fields.push(`<span><strong>Grado:</strong> ${escapeHtml(context.grade)}</span>`);
  }
  if (context.phase !== undefined) {
    fields.push(`<span><strong>Fase:</strong> ${escapeHtml(context.phase)}</span>`);
  }
  if (context.field) {
    fields.push(`<span><strong>Campo:</strong> ${escapeHtml(context.field)}</span>`);
  }
  if (context.durationMinutes !== undefined) {
    fields.push(
      `<span><strong>Duración:</strong> ${escapeHtml(context.durationMinutes)} min</span>`,
    );
  }
  fields.push(`<span><strong>Revisión:</strong> ${escapeHtml(state.revision)}</span>`);

  return `<div class="meta">${fields.join("")}</div>`;
}

function referenceBlock(state, proposal) {
  const reference =
    state.context &&
    typeof state.context === "object" &&
    state.context.reference &&
    typeof state.context.reference === "object"
      ? state.context.reference
      : {};

  const parts = [
    `<strong>Referencia:</strong> ${escapeHtml(proposal.referenceId)}`,
  ];
  if (reference.locator) {
    const locator = typeof reference.locator === "string"
      ? reference.locator
      : [
          Number.isInteger(reference.locator.pdfPage)
            ? `PDF p. ${reference.locator.pdfPage}`
            : "",
          Number.isInteger(reference.locator.printedPage)
            ? `impresa p. ${reference.locator.printedPage}`
            : "",
          reference.locator.column,
          reference.locator.content,
        ].filter(Boolean).join(", ");
    parts.push(escapeHtml(locator));
  }
  if (reference.sha256) {
    parts.push(`SHA-256 ${escapeHtml(reference.sha256)}`);
  }

  return `<p class="reference">${parts.join(" · ")}</p>`;
}

function renderSegments(proposal) {
  const items = proposal.segments
    .map(
      (segment) => `<li>
  <strong>${escapeHtml(segment.label)} · ${escapeHtml(segment.minutes)} min</strong>
  <div>${escapeHtml(segment.instruction)}</div>
  <div class="resource">Recurso: ${escapeHtml(segment.resource)}</div>
</li>`,
    )
    .join("\n");

  return `<ol class="segments">${items}</ol>`;
}

function renderActivityQuestions(proposal) {
  return proposal.questions
    .map((question, questionIndex) => {
      const options = OPTION_KEYS.map((key, optionIndex) => {
        const optionKey = String.fromCharCode(65 + optionIndex);
        const isCorrect = question.correctOption === optionKey;
        return `<label class="option">
  <input type="radio" name="q${questionIndex + 1}" value="${optionKey}" data-correct="${isCorrect ? "true" : "false"}">
  <span><strong>${optionKey}.</strong> ${escapeHtml(question[key])}</span>
</label>`;
      }).join("\n");

      const answerKey = OPTION_LABELS[question.correctOption];
      const correctText = answerKey ? question[answerKey] : "";

      return `<fieldset class="question">
  <legend>${questionIndex + 1}. ${escapeHtml(question.question)}</legend>
  <div class="options">${options}</div>
  <p class="feedback" aria-live="polite" hidden></p>
  <div class="solution" hidden>
    <p><strong>Respuesta:</strong> ${escapeHtml(question.correctOption)}. ${escapeHtml(correctText)}</p>
    <p>${escapeHtml(question.explanation)}</p>
  </div>
</fieldset>`;
    })
    .join("\n");
}

function renderPrintableQuestions(proposal) {
  return proposal.questions
    .map((question, questionIndex) => {
      const options = OPTION_KEYS.map((key, optionIndex) => {
        const optionKey = String.fromCharCode(65 + optionIndex);
        return `<li><span aria-hidden="true">☐</span> <strong>${optionKey}.</strong> ${escapeHtml(question[key])}</li>`;
      }).join("\n");

      return `<section class="question">
  <h3>${questionIndex + 1}. ${escapeHtml(question.question)}</h3>
  <ul class="options">${options}</ul>
</section>`;
    })
    .join("\n");
}

function renderAnswerKeyEntries(proposal) {
  return proposal.questions
    .map((question, questionIndex) => {
      const answerKey = OPTION_LABELS[question.correctOption];
      const answerText = answerKey ? question[answerKey] : "";
      return `<section class="answer">
  <h3>${questionIndex + 1}. ${escapeHtml(question.question)}</h3>
  <p><strong>Respuesta correcta: ${escapeHtml(question.correctOption)}.</strong> ${escapeHtml(answerText)}</p>
  <p>${escapeHtml(question.explanation)}</p>
  <p class="resource">Puntos: ${escapeHtml(question.points)}</p>
</section>`;
    })
    .join("\n");
}

function totalPoints(proposal) {
  return proposal.questions.reduce(
    (sum, question) =>
      sum + (Number.isInteger(question.points) ? question.points : 0),
    0,
  );
}

const TYPED_PAGE_STYLE = `
.activity-intro {
  margin: 0 0 18px;
  padding: 16px 18px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.activity-intro p:last-child { margin-bottom: 0; }
.typed-panel {
  margin: 18px 0;
  padding: 18px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.typed-panel fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.typed-panel legend {
  width: 100%;
  margin-bottom: 14px;
  padding: 0;
  font-size: 1.08rem;
  font-weight: 800;
}
.typed-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}
.typed-item {
  padding: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.typed-item > :last-child { margin-bottom: 0; }
.typed-item label,
.typed-field label {
  display: block;
  margin-bottom: 6px;
  font-weight: 700;
}
.typed-item select,
.typed-item input[type="text"],
.typed-item input[type="number"],
.typed-field input {
  width: 100%;
  min-height: 42px;
  padding: 8px 10px;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 8px;
  font: inherit;
}
.typed-item input:focus-visible,
.typed-item select:focus-visible,
.typed-field input:focus-visible,
.card-reveal:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.fraction-compare {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 16px;
  align-items: end;
}
.fraction-card {
  min-width: 0;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.fraction-label {
  margin-bottom: 8px;
  text-align: center;
  font-size: 1.15rem;
  font-weight: 800;
}
.fraction-bar {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  min-height: 54px;
  overflow: hidden;
  background: var(--paper);
  border: 2px solid var(--accent);
  border-radius: 7px;
}
.fraction-segment { border-left: 1px solid var(--accent); }
.fraction-segment:first-child { border-left: 0; }
.fraction-segment.is-filled { background: var(--accent); }
.fraction-symbol { font-size: 1.5rem; font-weight: 900; }
.prediction-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}
.prediction-options label {
  min-width: 64px;
  padding: 10px 14px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 9px;
  cursor: pointer;
  font-size: 1.15rem;
  font-weight: 800;
}
.number-line {
  position: relative;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  margin: 42px 12px 20px;
  padding-top: 24px;
  border-top: 3px solid var(--accent);
}
.number-line span {
  position: relative;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.number-line span::before {
  position: absolute;
  top: -30px;
  left: 50%;
  width: 2px;
  height: 18px;
  background: var(--accent);
  content: "";
  transform: translateX(-50%);
}
.geometry-figure {
  display: grid;
  place-items: center;
  min-height: 150px;
  margin-bottom: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.geometry-shape {
  width: 130px;
  height: 90px;
  border: 3px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
.geometry-shape.square { width: 100px; height: 100px; }
.geometry-shape.triangle {
  width: 0;
  height: 0;
  background: transparent;
  border-right: 65px solid transparent;
  border-bottom: 100px solid var(--accent);
  border-left: 65px solid transparent;
}
.dimension-list,
.plain-list {
  margin: 0;
  padding-left: 1.3rem;
}
.dimension-list li,
.plain-list li { margin-bottom: 7px; }
.chart {
  display: grid;
  gap: 10px;
  margin-bottom: 16px;
}
.chart-row {
  display: grid;
  grid-template-columns: minmax(70px, .45fr) minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
}
.chart-track {
  height: 22px;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
}
.chart-bar {
  width: var(--bar-size);
  min-width: 4px;
  height: 100%;
  background: var(--accent);
}
.data-table {
  width: 100%;
  border-collapse: collapse;
}
.data-table th,
.data-table td {
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid var(--line);
}
.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
}
.chip {
  padding: 5px 10px;
  color: var(--accent);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-weight: 700;
}
.cloze-copy {
  font-size: 1.08rem;
  line-height: 2.4;
}
.cloze-copy input {
  display: inline-block;
  width: min(180px, 24vw);
  margin: 0 3px;
}
.assessment-question + .assessment-question {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.item-mark {
  display: inline-block;
  margin-top: 8px;
  font-size: .88rem;
  font-weight: 750;
}
.item-mark.correct { color: var(--ok); }
.item-mark.incorrect { color: var(--bad); }
.diagram-node {
  position: relative;
  border-top: 4px solid var(--accent);
}
.flashcard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.flashcard {
  padding: 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
}
.card-back {
  margin: 10px 0;
  padding: 10px;
  background: var(--paper);
  border-left: 3px solid var(--accent);
}
.card-reveal {
  min-height: 38px;
  padding: 6px 11px;
}
.known-toggle {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 10px;
  font-weight: 650;
}
.typed-feedback { min-height: 1.5em; }
.practice-note { color: var(--muted); font-size: .9rem; }
.print-answer-line {
  min-height: 2rem;
  margin-top: 8px;
  border-bottom: 1px solid var(--line);
}
@media (max-width: 600px) {
  .fraction-compare { grid-template-columns: 1fr; }
  .fraction-symbol { text-align: center; }
  .chart-row { grid-template-columns: 90px minmax(0, 1fr) 42px; }
}
@media print {
  .typed-panel, .typed-item, .fraction-card, .flashcard { break-inside: avoid; }
  .typed-panel { padding: 0; border: 0; }
  .typed-item, .fraction-card, .flashcard { background: #fff; }
  .fraction-segment.is-filled { background: #444 !important; }
  .chart-bar { background: #444 !important; }
}
`;

function typedExportError(message, result = null) {
  const error = new Error(message);
  error.code = "EXPORT_INVALID_COMPONENT";
  if (result?.errors) error.activityErrors = result.errors;
  return error;
}

function typedComponentInput(proposal) {
  const component =
    proposal.component &&
    typeof proposal.component === "object" &&
    !Array.isArray(proposal.component)
      ? proposal.component
      : {};
  const type =
    typeof proposal.componentType === "string"
      ? proposal.componentType
      : typeof component.componentType === "string"
        ? component.componentType
        : null;
  const hasFlatParameters = Object.prototype.hasOwnProperty.call(
    proposal,
    "componentParameters",
  );
  const hasNestedParameters = Object.prototype.hasOwnProperty.call(
    component,
    "parameters",
  );
  const parameters = hasFlatParameters
    ? proposal.componentParameters
    : hasNestedParameters
      ? component.parameters
      : undefined;

  if (!type || parameters === undefined) {
    throw typedExportError("EXPORT_INVALID_COMPONENT");
  }

  const input = {
    type,
    title: proposal.title,
    goal: proposal.objective,
    parameters,
  };
  const instructions =
    typeof component.instructions === "string"
      ? component.instructions
      : typeof proposal.componentInstructions === "string"
        ? proposal.componentInstructions
        : typeof proposal.instructions === "string"
          ? proposal.instructions
          : null;
  if (instructions) input.instructions = instructions;
  return input;
}

function resolveTypedProposal(proposal) {
  if (!hasTypedComponentDeclaration(proposal)) return null;
  if (!ACTIVITY_ENGINE) {
    throw typedExportError("EXPORT_ENGINE_UNAVAILABLE");
  }

  const input = typedComponentInput(proposal);
  const validation = ACTIVITY_ENGINE.validate(input);
  if (!validation.ok) {
    throw typedExportError("EXPORT_INVALID_COMPONENT", validation);
  }
  const prepared = ACTIVITY_ENGINE.prepare(input);
  if (!prepared.ok) {
    throw typedExportError("EXPORT_INVALID_COMPONENT", prepared);
  }
  const rendered = ACTIVITY_ENGINE.render(prepared.activity);
  const printable = ACTIVITY_ENGINE.printable(prepared.activity);
  if (!rendered.ok || !printable.ok) {
    throw typedExportError(
      "EXPORT_INVALID_COMPONENT",
      rendered.ok ? printable : rendered,
    );
  }
  return {
    activity: prepared.activity,
    view: rendered.structure,
    printable: printable.printable,
  };
}

function evaluateTypedActivity(activity, response) {
  const type = activity?.type;
  const parameters = activity?.parameters ?? {};
  const answers = response && typeof response === "object" ? response : {};
  const details = [];
  const add = (key, correct, expected, actual) => {
    details.push({ key, correct: Boolean(correct), expected, actual });
  };
  const finish = (extra = {}) => ({
    correctCount: details.filter(({ correct }) => correct).length,
    total: details.length,
    correct: details.length > 0 && details.every(({ correct }) => correct),
    details,
    ...extra,
  });

  if (type === "fraction-lab") {
    const difference =
      parameters.left.numerator * parameters.right.denominator -
      parameters.right.numerator * parameters.left.denominator;
    const expected = difference === 0 ? "=" : difference < 0 ? "<" : ">";
    add("primary", answers.prediction === expected, expected, answers.prediction ?? null);
    return finish({ expected });
  }

  if (type === "number-line") {
    const expected = parameters.target;
    add("primary", answers.value === expected, expected, answers.value ?? null);
    return finish({ expected });
  }

  if (type === "geometry") {
    const expected =
      parameters.shape === "triangle"
        ? (parameters.base * parameters.height) / 2
        : parameters.question === "perimeter"
          ? 2 * (parameters.width + parameters.height)
          : parameters.width * parameters.height;
    add("primary", answers.answer === expected, expected, answers.answer ?? null);
    return finish({ expected });
  }

  if (type === "charts") {
    let expected;
    if (parameters.question === "value") {
      expected = parameters.categories.find(
        ({ label }) => label === parameters.target,
      )?.value;
      add("primary", answers.value === expected, expected, answers.value ?? null);
    } else {
      expected = parameters.categories.reduce((selected, category) => {
        if (!selected) return category;
        if (parameters.question === "max" && category.value > selected.value) {
          return category;
        }
        if (parameters.question === "min" && category.value < selected.value) {
          return category;
        }
        return selected;
      }, null)?.label;
      add("primary", answers.label === expected, expected, answers.label ?? null);
    }
    return finish({ expected });
  }

  if (type === "matching") {
    const expected = new Map(
      parameters.pairs.map(({ left, right }) => [left, right]),
    );
    const matches = Array.isArray(answers.matches) ? answers.matches : [];
    parameters.pairs.forEach(({ left }, index) => {
      const actual = matches[index]?.right ?? null;
      add(`item-${index}`, actual === expected.get(left), expected.get(left), actual);
    });
    return finish();
  }

  if (type === "classification") {
    const expected = new Map(
      parameters.items.map(({ text, category }) => [text, category]),
    );
    const assignments = Array.isArray(answers.assignments)
      ? answers.assignments
      : [];
    parameters.items.forEach(({ text }, index) => {
      const actual = assignments[index]?.category ?? null;
      add(`item-${index}`, actual === expected.get(text), expected.get(text), actual);
    });
    return finish();
  }

  if (type === "timeline") {
    const expected = parameters.events.map(({ label }) => label);
    const order = Array.isArray(answers.order) ? answers.order : [];
    expected.forEach((label, index) => {
      add(`item-${index}`, order[index] === label, label, order[index] ?? null);
    });
    return finish();
  }

  if (type === "ordering") {
    const expected = parameters.items;
    const order = Array.isArray(answers.order) ? answers.order : [];
    expected.forEach((label, index) => {
      add(`item-${index}`, order[index] === label, label, order[index] ?? null);
    });
    return finish();
  }

  if (type === "cloze") {
    const comparable = (value) =>
      parameters.caseSensitive ? value : String(value).toLocaleLowerCase("es-MX");
    const supplied = Array.isArray(answers.answers) ? answers.answers : [];
    parameters.answers.forEach((expected, index) => {
      const actual = supplied[index] ?? "";
      add(
        `item-${index}`,
        comparable(actual) === comparable(expected),
        expected,
        actual,
      );
    });
    return finish();
  }

  if (type === "assessment") {
    const supplied = Array.isArray(answers.answers) ? answers.answers : [];
    const answerMap = new Map(
      supplied.map(({ questionId, optionIndex }) => [questionId, optionIndex]),
    );
    parameters.questions.forEach((question, index) => {
      const actual = answerMap.get(question.id);
      add(
        `item-${index}`,
        actual === question.answer,
        question.options[question.answer],
        Number.isInteger(actual) ? question.options[actual] : null,
      );
    });
    return finish();
  }

  if (type === "diagram") {
    const supplied = Array.isArray(answers.labels) ? answers.labels : [];
    const labelMap = new Map(
      supplied.map(({ id, label }) => [id, label]),
    );
    parameters.nodes.forEach((node, index) => {
      const actual = labelMap.get(node.id) ?? "";
      add(
        `item-${index}`,
        actual.toLocaleLowerCase("es-MX") ===
          node.answer.toLocaleLowerCase("es-MX"),
        node.answer,
        actual,
      );
    });
    return finish();
  }

  if (type === "flashcards") {
    const known = Array.isArray(answers.knownCardIds)
      ? new Set(answers.knownCardIds)
      : new Set();
    parameters.cards.forEach((card, index) => {
      const isKnown = known.has(card.id);
      details.push({
        key: `item-${index}`,
        correct: isKnown,
        expected: "Autoevaluacion",
        actual: isKnown ? "La se conoce" : "Pendiente",
      });
    });
    return finish({
      selfReported: true,
      correct: false,
      correctCount: known.size,
    });
  }

  return {
    correct: false,
    correctCount: 0,
    total: 0,
    details: [],
    unsupported: true,
  };
}

function typedComparable(type, value, caseSensitive = false) {
  const text = value === null || value === undefined ? "" : String(value);
  if (type === "diagram") return text.toLocaleLowerCase("es-MX");
  if (type === "cloze" && !caseSensitive) {
    return text.toLocaleLowerCase("es-MX");
  }
  return text;
}

function typedDigest(value) {
  let hash = 2166136261;
  const text = String(value);
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function typedRuntimeData(activity) {
  const parameters = activity.parameters;
  if (activity.type === "fraction-lab") {
    return { left: parameters.left, right: parameters.right };
  }
  if (activity.type === "number-line") {
    return {};
  }
  if (activity.type === "geometry") {
    return {};
  }
  if (activity.type === "charts") {
    return {
      categories: parameters.categories,
      question: parameters.question,
      target: parameters.target,
    };
  }
  if (activity.type === "matching") {
    return {
      lefts: parameters.pairs.map(({ left }) => left),
      rights: parameters.pairs.map(({ right }) => right),
    };
  }
  if (activity.type === "classification") {
    return {
      categories: parameters.categories,
      items: parameters.items.map(({ text }) => text),
    };
  }
  if (activity.type === "timeline") {
    return {
      items: typedOrder(
        parameters.events.map((event, index) => ({
          label: event.label,
          date: event.date,
          sourceIndex: index,
        })),
        "timeline-export",
        ({ label }) => label,
      ),
    };
  }
  if (activity.type === "ordering") {
    return {
      items: typedOrder(
        parameters.items.map((label, index) => ({
          label,
          sourceIndex: index,
        })),
        "ordering-export",
        ({ label }) => label,
      ),
    };
  }
  if (activity.type === "cloze") {
    return {
      caseSensitive: parameters.caseSensitive,
      blanks: parameters.answers.length,
    };
  }
  if (activity.type === "assessment") {
    return {
      questions: parameters.questions.map(
        ({ id, prompt, options, points }) => ({
          id,
          prompt,
          options,
          points,
        }),
      ),
    };
  }
  if (activity.type === "diagram") {
    return {
      nodes: parameters.nodes.map(({ id, prompt }) => ({ id, prompt })),
    };
  }
  if (activity.type === "flashcards") {
    return { cards: parameters.cards };
  }
  throw typedExportError("EXPORT_INVALID_COMPONENT");
}

function typedEvaluationManifest(activity) {
  const evaluated = evaluateTypedActivity(activity, {});
  return {
    selfReported: evaluated.selfReported === true,
    checks: evaluated.details.map(({ key, expected }) => ({
      key,
      digest: typedDigest(
        typedComparable(
          activity.type,
          expected,
          activity.parameters.caseSensitive,
        ),
      ),
    })),
  };
}

function evaluateTypedManifest(type, data, manifest, values) {
  function comparable(value) {
    const text = value === null || value === undefined ? "" : String(value);
    if (type === "diagram") return text.toLocaleLowerCase("es-MX");
    if (type === "cloze" && data.caseSensitive !== true) {
      return text.toLocaleLowerCase("es-MX");
    }
    return text;
  }

  function digest(value) {
    let hash = 2166136261;
    const text = String(value);
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  const selfReported = manifest.selfReported === true;
  const details = manifest.checks.map((check) => {
    const actual = values[check.key] ?? null;
    return {
      key: check.key,
      actual,
      correct: selfReported
        ? actual === "La se conoce"
        : digest(comparable(actual)) === check.digest,
    };
  });
  return {
    selfReported,
    correctCount: details.filter(({ correct }) => correct).length,
    total: details.length,
    correct:
      !selfReported &&
      details.length > 0 &&
      details.every(({ correct }) => correct),
    details,
  };
}

function typedOrder(items, salt, selector = (item) => String(item)) {
  if (ACTIVITY_ENGINE_MODULE?.deterministicOrder) {
    return ACTIVITY_ENGINE_MODULE.deterministicOrder(items, salt, selector);
  }
  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) =>
      `${salt}:${selector(left.item)}`.localeCompare(
        `${salt}:${selector(right.item)}`,
      ) || left.index - right.index,
    )
    .map(({ item }) => item);
}

function responseMark(key) {
  return `<span class="item-mark" data-result-for="${escapeHtml(key)}" hidden></span>`;
}

function fractionVisual(fraction, { blank = false, label = "" } = {}) {
  const segments = Array.from(
    { length: fraction.denominator },
    (_, index) =>
      `<span class="fraction-segment${
        !blank && index < fraction.numerator ? " is-filled" : ""
      }"></span>`,
  ).join("");
  return `<div class="fraction-card">
  <div class="fraction-label">${escapeHtml(label || `${fraction.numerator}/${fraction.denominator}`)}</div>
  <div class="fraction-bar" role="img" aria-label="${escapeHtml(
    `${fraction.numerator} de ${fraction.denominator} partes sombreadas`,
  )}">${segments}</div>
</div>`;
}

function renderTypedActivityIntro(activity) {
  return `<div class="activity-intro">
  <p><strong>Objetivo:</strong> ${escapeHtml(activity.goal)}</p>
  <p><strong>Indicaciones:</strong> ${escapeHtml(activity.instructions)}</p>
</div>`;
}

function renderFractionInteractive(activity) {
  const parameters = activity.parameters;
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">${escapeHtml(parameters.prompt)}</legend>
    <div class="fraction-compare">
      ${fractionVisual(parameters.left, { label: `${parameters.left.numerator}/${parameters.left.denominator}` })}
      <span class="fraction-symbol" aria-hidden="true">?</span>
      ${fractionVisual(parameters.right, { label: `${parameters.right.numerator}/${parameters.right.denominator}` })}
    </div>
    <div class="prediction-options" role="radiogroup" aria-label="Relacion entre fracciones">
      ${["<", "=", ">"].map(
        (symbol) => `<label><input type="radio" name="aulion-prediction" value="${symbol}" required> ${escapeHtml(symbol)}</label>`,
      ).join("")}
    </div>
    ${responseMark("primary")}
  </fieldset>
</section>`;
}

function renderNumberLineInteractive(activity) {
  const parameters = activity.parameters;
  const ticks = [];
  for (let value = parameters.min; value <= parameters.max; value += parameters.step) {
    ticks.push(value);
  }
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">${escapeHtml(
      `${parameters.prompt} Valor solicitado: ${parameters.target}.`,
    )}</legend>
    <div class="number-line" role="img" aria-label="Recta de ${escapeHtml(parameters.min)} a ${escapeHtml(parameters.max)}">${ticks
      .map((value) => `<span>${escapeHtml(value)}</span>`)
      .join("")}</div>
    <div class="typed-item">
      <label for="aulion-number-answer">Valor ubicado</label>
      <input id="aulion-number-answer" name="aulion-number-answer" type="number" step="1" required>
    </div>
    ${responseMark("primary")}
  </fieldset>
</section>`;
}

function renderGeometryInteractive(activity) {
  const parameters = activity.parameters;
  const shapeLabel =
    parameters.shape === "triangle"
      ? "Triangulo"
      : parameters.shape === "square"
        ? "Cuadrado"
        : "Rectangulo";
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">${escapeHtml(
      parameters.question === "perimeter"
        ? "Calcula el perimetro."
        : "Calcula el area.",
    )}</legend>
    <div class="geometry-figure">
      <div class="geometry-shape ${escapeHtml(parameters.shape)}" role="img" aria-label="${escapeHtml(shapeLabel)}"></div>
    </div>
    <ul class="dimension-list">
      ${
        parameters.shape === "triangle"
          ? `<li>Base: ${escapeHtml(parameters.base)} ${escapeHtml(parameters.unit)}</li>
             <li>Altura: ${escapeHtml(parameters.height)} ${escapeHtml(parameters.unit)}</li>`
          : `<li>Ancho: ${escapeHtml(parameters.width)} ${escapeHtml(parameters.unit)}</li>
             <li>Alto: ${escapeHtml(parameters.height)} ${escapeHtml(parameters.unit)}</li>`
      }
    </ul>
    <div class="typed-item">
      <label for="aulion-geometry-answer">Resultado en ${escapeHtml(parameters.unit)}${parameters.question === "area" ? "²" : ""}</label>
      <input id="aulion-geometry-answer" name="aulion-geometry-answer" type="number" step="any" required>
    </div>
    ${responseMark("primary")}
  </fieldset>
</section>`;
}

function chartVisual(parameters) {
  const maximum = Math.max(1, ...parameters.categories.map(({ value }) => value));
  return `<div class="chart" role="img" aria-label="Grafica de barras de las categorias">${parameters.categories
    .map(
      ({ label, value }) => `<div class="chart-row">
        <span>${escapeHtml(label)}</span>
        <span class="chart-track"><span class="chart-bar" style="--bar-size:${escapeHtml(
          Math.max(3, Math.round((value / maximum) * 100)),
        )}%"></span></span>
        <strong>${escapeHtml(value)}</strong>
      </div>`,
    )
    .join("")}</div>
  <table class="data-table">
    <caption>Datos de la tabla</caption>
    <thead><tr><th scope="col">Categoria</th><th scope="col">Valor</th></tr></thead>
    <tbody>${parameters.categories
      .map(
        ({ label, value }) => `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`,
      )
      .join("")}</tbody>
  </table>`;
}

function renderChartsInteractive(activity) {
  const parameters = activity.parameters;
  const prompt =
    parameters.question === "value"
      ? `Que valor corresponde a ${parameters.target}?`
      : parameters.question === "min"
        ? "Que categoria tiene el menor valor?"
        : "Que categoria tiene el mayor valor?";
  const response =
    parameters.question === "value"
      ? `<div class="typed-item">
          <label for="aulion-chart-value">Valor</label>
          <input id="aulion-chart-value" name="aulion-chart-value" type="number" min="0" step="1" required>
        </div>`
      : `<div class="typed-item">
          <label for="aulion-chart-label">Categoria</label>
          <select id="aulion-chart-label" name="aulion-chart-label" required>
            <option value="">Selecciona una categoria</option>
            ${parameters.categories
              .map(
                ({ label }, index) => `<option value="${index}">${escapeHtml(label)}</option>`,
              )
              .join("")}
          </select>
        </div>`;
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">${escapeHtml(prompt)}</legend>
    ${parameters.chartType === "table" ? "" : chartVisual(parameters)}
    ${
      parameters.chartType === "table"
        ? `<table class="data-table"><caption>Datos de la tabla</caption><thead><tr><th scope="col">Categoria</th><th scope="col">Valor</th></tr></thead><tbody>${parameters.categories
            .map(
              ({ label, value }) => `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`,
            )
            .join("")}</tbody></table>`
        : ""
    }
    ${response}
    ${responseMark("primary")}
  </fieldset>
</section>`;
}

function renderMatchingInteractive(activity) {
  const parameters = activity.parameters;
  const rightItems = typedOrder(
    parameters.pairs.map(({ right }, index) => ({ right, sourceIndex: index })),
    "matching-export",
    ({ right }) => right,
  );
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">Relaciona cada elemento con una correspondencia.</legend>
    <div class="typed-grid">${parameters.pairs
      .map(
        ({ left }, index) => `<div class="typed-item">
          <label for="aulion-match-${index}">${escapeHtml(left)}</label>
          <select id="aulion-match-${index}" name="aulion-match" data-source-index="${index}" required>
            <option value="">Selecciona una correspondencia</option>
            ${rightItems
              .map(
                (item, optionIndex) => `<option value="${optionIndex}">${escapeHtml(item.right)}</option>`,
              )
              .join("")}
          </select>
          ${responseMark(`item-${index}`)}
        </div>`,
      )
      .join("")}</div>
  </fieldset>
</section>`;
}

function renderClassificationInteractive(activity) {
  const parameters = activity.parameters;
  const items = typedOrder(
    parameters.items.map((item, index) => ({ ...item, sourceIndex: index })),
    "classification-export",
    ({ text }) => text,
  );
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">Asigna una categoria a cada elemento.</legend>
    <ul class="chip-list">${parameters.categories
      .map((category) => `<li class="chip">${escapeHtml(category)}</li>`)
      .join("")}</ul>
    <div class="typed-grid">${items
      .map(
        ({ text, sourceIndex }) => `<div class="typed-item">
          <label for="aulion-classify-${sourceIndex}">${escapeHtml(text)}</label>
          <select id="aulion-classify-${sourceIndex}" name="aulion-classify" data-source-index="${sourceIndex}" required>
            <option value="">Selecciona una categoria</option>
            ${parameters.categories
              .map(
                (category, index) => `<option value="${index}">${escapeHtml(category)}</option>`,
              )
              .join("")}
          </select>
          ${responseMark(`item-${sourceIndex}`)}
        </div>`,
      )
      .join("")}</div>
  </fieldset>
</section>`;
}

function renderSequenceInteractive(activity, type) {
  const parameters = activity.parameters;
  const rawItems =
    type === "timeline"
      ? parameters.events.map((event, index) => ({
          text: event.label,
          detail: event.date,
          sourceIndex: index,
        }))
      : parameters.items.map((text, index) => ({
          text,
          detail: "",
          sourceIndex: index,
        }));
  const items = typedOrder(rawItems, `${type}-export`, ({ text }) => text);
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">${
      type === "timeline"
        ? "Asigna la posicion de cada acontecimiento del mas antiguo al mas reciente."
        : "Asigna la posicion correcta de cada elemento."
    }</legend>
    <div class="typed-grid">${items
      .map(
        ({ text, detail, sourceIndex }) => `<div class="typed-item">
          <label for="aulion-order-${sourceIndex}">${escapeHtml(text)}${
            detail ? ` <small>(${escapeHtml(detail)})</small>` : ""
          }</label>
          <select id="aulion-order-${sourceIndex}" name="aulion-order" data-source-index="${sourceIndex}" required>
            <option value="">Posicion</option>
            ${rawItems
              .map(
                (_, index) => `<option value="${index + 1}">${index + 1}</option>`,
              )
              .join("")}
          </select>
          ${responseMark(`item-${sourceIndex}`)}
        </div>`,
      )
      .join("")}</div>
  </fieldset>
</section>`;
}

function renderClozeInteractive(activity) {
  const parameters = activity.parameters;
  const content = parameters.tokens
    .map((token) => {
      if (token.kind === "text") return escapeHtml(token.text);
      const index = token.index;
      return `<label class="sr-only" for="aulion-cloze-${index}">Espacio ${index}</label><input id="aulion-cloze-${index}" name="aulion-cloze" data-source-index="${index - 1}" type="text" aria-label="Espacio ${index}" required>`;
    })
    .join("");
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">Completa los espacios.</legend>
    <div class="cloze-copy">${content}</div>
    <div class="typed-grid">${parameters.answers
      .map(
        (_, index) => `<div>${responseMark(`item-${index}`)}</div>`,
      )
      .join("")}</div>
  </fieldset>
</section>`;
}

function renderAssessmentInteractive(activity) {
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <h2 id="typed-family-title">Preguntas</h2>
  ${activity.parameters.questions
    .map(
      (question, questionIndex) => `<fieldset class="assessment-question">
        <legend>${questionIndex + 1}. ${escapeHtml(question.prompt)}</legend>
        <div class="options">${question.options
          .map(
            (option, optionIndex) => `<label class="option">
              <input type="radio" name="aulion-assessment-${questionIndex}" value="${optionIndex}" required>
              <span><strong>${String.fromCharCode(65 + optionIndex)}.</strong> ${escapeHtml(option)}</span>
            </label>`,
          )
          .join("")}</div>
        ${responseMark(`item-${questionIndex}`)}
      </fieldset>`,
    )
    .join("")}
</section>`;
}

function renderDiagramInteractive(activity) {
  const parameters = activity.parameters;
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <fieldset>
    <legend id="typed-family-title">Completa las etiquetas del diagrama.</legend>
    <div class="typed-grid">${parameters.nodes
      .map(
        (node, index) => `<div class="typed-item diagram-node">
          <label for="aulion-diagram-${index}">${escapeHtml(node.prompt)}</label>
          <input id="aulion-diagram-${index}" name="aulion-diagram" data-source-index="${index}" type="text" required>
          ${responseMark(`item-${index}`)}
        </div>`,
      )
      .join("")}</div>
    ${
      parameters.links.length > 0
        ? `<h3>Relaciones</h3><ul class="plain-list">${parameters.links
            .map(
              ({ from, to, label }) => `<li>${escapeHtml(
                parameters.nodes.find((node) => node.id === from)?.prompt ?? from,
              )} -> ${escapeHtml(
                parameters.nodes.find((node) => node.id === to)?.prompt ?? to,
              )}${label ? ` (${escapeHtml(label)})` : ""}</li>`,
            )
            .join("")}</ul>`
        : ""
    }
  </fieldset>
</section>`;
}

function renderFlashcardsInteractive(activity) {
  const cards = activity.parameters.cards;
  return `<section class="typed-panel" aria-labelledby="typed-family-title">
  <h2 id="typed-family-title">Tarjetas de estudio</h2>
  <div class="flashcard-grid">${cards
    .map(
      (card, index) => `<article class="flashcard">
        <h3>${escapeHtml(card.front)}</h3>
        <button type="button" class="secondary card-reveal" data-reveal="${index}" aria-controls="aulion-card-back-${index}" aria-expanded="false">Mostrar reverso</button>
        <div class="card-back" id="aulion-card-back-${index}" hidden>${escapeHtml(card.back)}</div>
        <label class="known-toggle"><input type="checkbox" name="aulion-known" value="${index}"> Ya puedo explicarlo</label>
        ${responseMark(`item-${index}`)}
      </article>`,
    )
    .join("")}</div>
</section>`;
}

function renderTypedInteractive(activity) {
  switch (activity.type) {
    case "fraction-lab":
      return renderFractionInteractive(activity);
    case "number-line":
      return renderNumberLineInteractive(activity);
    case "geometry":
      return renderGeometryInteractive(activity);
    case "charts":
      return renderChartsInteractive(activity);
    case "matching":
      return renderMatchingInteractive(activity);
    case "classification":
      return renderClassificationInteractive(activity);
    case "timeline":
      return renderSequenceInteractive(activity, "timeline");
    case "ordering":
      return renderSequenceInteractive(activity, "ordering");
    case "cloze":
      return renderClozeInteractive(activity);
    case "assessment":
      return renderAssessmentInteractive(activity);
    case "diagram":
      return renderDiagramInteractive(activity);
    case "flashcards":
      return renderFlashcardsInteractive(activity);
    default:
      throw typedExportError("EXPORT_INVALID_COMPONENT");
  }
}

function renderTypedPrintableBody(activity) {
  const parameters = activity.parameters;
  if (activity.type === "fraction-lab") {
    return `<section class="typed-panel">
  <fieldset>
    <legend>${escapeHtml(parameters.prompt)}</legend>
    <div class="fraction-compare">
      ${fractionVisual(parameters.left, {
        blank: true,
        label: `${parameters.left.numerator}/${parameters.left.denominator}`,
      })}
      <span class="fraction-symbol" aria-hidden="true">?</span>
      ${fractionVisual(parameters.right, {
        blank: true,
        label: `${parameters.right.numerator}/${parameters.right.denominator}`,
      })}
    </div>
    <p class="print-answer-line">Relacion: ______</p>
    <p class="print-answer-line">Justificacion:</p>
  </fieldset>
</section>`;
  }

  if (activity.type === "number-line") {
    const ticks = [];
    for (let value = parameters.min; value <= parameters.max; value += parameters.step) {
      ticks.push(value);
    }
    return `<section class="typed-panel">
  <fieldset>
    <legend>${escapeHtml(
      `${parameters.prompt} Valor solicitado: ${parameters.target}.`,
    )}</legend>
    <div class="number-line" role="img" aria-label="Recta de ${escapeHtml(parameters.min)} a ${escapeHtml(parameters.max)}">${ticks
      .map((value) => `<span>${escapeHtml(value)}</span>`)
      .join("")}</div>
    <p class="print-answer-line">Valor: __________</p>
  </fieldset>
</section>`;
  }

  if (activity.type === "geometry") {
    return `<section class="typed-panel">
  <fieldset>
    <legend>${escapeHtml(
      parameters.question === "perimeter" ? "Calcula el perimetro." : "Calcula el area.",
    )}</legend>
    <div class="geometry-figure">
      <div class="geometry-shape ${escapeHtml(parameters.shape)}" role="img" aria-label="${escapeHtml(
        parameters.shape === "triangle"
          ? "Triangulo"
          : parameters.shape === "square"
            ? "Cuadrado"
            : "Rectangulo",
      )}"></div>
    </div>
    <ul class="dimension-list">
      ${
        parameters.shape === "triangle"
          ? `<li>Base: ${escapeHtml(parameters.base)} ${escapeHtml(parameters.unit)}</li>
             <li>Altura: ${escapeHtml(parameters.height)} ${escapeHtml(parameters.unit)}</li>`
          : `<li>Ancho: ${escapeHtml(parameters.width)} ${escapeHtml(parameters.unit)}</li>
             <li>Alto: ${escapeHtml(parameters.height)} ${escapeHtml(parameters.unit)}</li>`
      }
    </ul>
    <p class="print-answer-line">Resultado: ______ ${escapeHtml(parameters.unit)}${parameters.question === "area" ? "²" : ""}</p>
  </fieldset>
</section>`;
  }

  if (activity.type === "charts") {
    const prompt =
      parameters.question === "value"
        ? `Que valor corresponde a ${parameters.target}?`
        : parameters.question === "min"
          ? "Que categoria tiene el menor valor?"
          : "Que categoria tiene el mayor valor?";
    return `<section class="typed-panel">
  <fieldset>
    <legend>${escapeHtml(prompt)}</legend>
    ${
      parameters.chartType === "table"
        ? `<table class="data-table"><caption>Datos de la tabla</caption><thead><tr><th scope="col">Categoria</th><th scope="col">Valor</th></tr></thead><tbody>${parameters.categories
            .map(
              ({ label, value }) => `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`,
            )
            .join("")}</tbody></table>`
        : chartVisual(parameters)
    }
    <p class="print-answer-line">Respuesta: ______________________</p>
  </fieldset>
</section>`;
  }

  if (activity.type === "matching") {
    const rightItems = typedOrder(
      parameters.pairs.map(({ right }) => right),
      "matching-print-export",
    );
    return `<section class="typed-panel">
  <fieldset>
    <legend>Escribe la letra correspondiente junto a cada elemento.</legend>
    <table class="data-table">
      <thead><tr><th scope="col">Elemento</th><th scope="col">Respuesta</th></tr></thead>
      <tbody>${parameters.pairs
        .map(
          ({ left }) => `<tr><th scope="row">${escapeHtml(left)}</th><td>______</td></tr>`,
        )
        .join("")}</tbody>
    </table>
    <h3>Opciones</h3>
    <ol class="plain-list">${rightItems
      .map((right) => `<li>${escapeHtml(right)}</li>`)
      .join("")}</ol>
  </fieldset>
</section>`;
  }

  if (activity.type === "classification") {
    const items = typedOrder(parameters.items, "classification-print-export", ({ text }) => text);
    return `<section class="typed-panel">
  <fieldset>
    <legend>Asigna una categoria a cada elemento.</legend>
    <ul class="chip-list">${parameters.categories
      .map((category) => `<li class="chip">${escapeHtml(category)}</li>`)
      .join("")}</ul>
    <ol class="plain-list">${items
      .map(
        ({ text }) => `<li>${escapeHtml(text)}: ______________________</li>`,
      )
      .join("")}</ol>
  </fieldset>
</section>`;
  }

  if (activity.type === "timeline") {
    const events = typedOrder(
      parameters.events,
      "timeline-print-export",
      ({ label }) => label,
    );
    return `<section class="typed-panel">
  <fieldset>
    <legend>Escribe el numero de orden del mas antiguo al mas reciente.</legend>
    <ol class="plain-list">${events
      .map(
        ({ label, date }) => `<li>${escapeHtml(label)}${
          date ? ` (${escapeHtml(date)})` : ""
        }: ______</li>`,
      )
      .join("")}</ol>
  </fieldset>
</section>`;
  }

  if (activity.type === "ordering") {
    const items = typedOrder(parameters.items, "ordering-print-export");
    return `<section class="typed-panel">
  <fieldset>
    <legend>Escribe el numero de orden de cada elemento.</legend>
    <ol class="plain-list">${items
      .map((item) => `<li>${escapeHtml(item)}: ______</li>`)
      .join("")}</ol>
  </fieldset>
</section>`;
  }

  if (activity.type === "cloze") {
    const copy = parameters.tokens
      .map((token) =>
        token.kind === "text"
          ? escapeHtml(token.text)
          : `<span class="print-answer-line" aria-label="Espacio ${token.index}">______</span>`,
      )
      .join("");
    return `<section class="typed-panel"><div class="cloze-copy">${copy}</div></section>`;
  }

  if (activity.type === "assessment") {
    return `<section class="typed-panel">${parameters.questions
      .map(
        (question, index) => `<fieldset class="assessment-question">
          <legend>${index + 1}. ${escapeHtml(question.prompt)}</legend>
          <ol class="plain-list">${question.options
            .map(
              (option, optionIndex) => `<li><strong>${String.fromCharCode(65 + optionIndex)}.</strong> ${escapeHtml(option)}</li>`,
            )
            .join("")}</ol>
          <p class="print-answer-line">Respuesta: ______</p>
        </fieldset>`,
      )
      .join("")}</section>`;
  }

  if (activity.type === "diagram") {
    return `<section class="typed-panel">
  <fieldset>
    <legend>Completa una etiqueta para cada nodo.</legend>
    <div class="typed-grid">${parameters.nodes
      .map(
        (node) => `<div class="typed-item diagram-node">
          <strong>${escapeHtml(node.prompt)}</strong>
          <p class="print-answer-line">Etiqueta: ______________________</p>
        </div>`,
      )
      .join("")}</div>
    ${
      parameters.links.length > 0
        ? `<h3>Relaciones</h3><ul class="plain-list">${parameters.links
            .map(
              ({ from, to, label }) => `<li>${escapeHtml(
                parameters.nodes.find((node) => node.id === from)?.prompt ?? from,
              )} -> ${escapeHtml(
                parameters.nodes.find((node) => node.id === to)?.prompt ?? to,
              )}${label ? ` (${escapeHtml(label)})` : ""}</li>`,
            )
            .join("")}</ul>`
        : ""
    }
  </fieldset>
</section>`;
  }

  if (activity.type === "flashcards") {
    return `<section class="typed-panel">
  <div class="flashcard-grid">${parameters.cards
    .map(
      (card) => `<article class="flashcard">
        <h3>${escapeHtml(card.front)}</h3>
        <p class="print-answer-line">Reverso: ______________________________</p>
      </article>`,
    )
    .join("")}</div>
</section>`;
  }

  throw typedExportError("EXPORT_INVALID_COMPONENT");
}

function typedFractionAnswer(parameters) {
  const difference =
    parameters.left.numerator * parameters.right.denominator -
    parameters.right.numerator * parameters.left.denominator;
  return {
    value: difference === 0 ? "=" : difference < 0 ? "<" : ">",
    explanation: `Productos cruzados: ${parameters.left.numerator} x ${parameters.right.denominator} ${
      difference === 0 ? "=" : difference < 0 ? "<" : ">"
    } ${parameters.right.numerator} x ${parameters.left.denominator}.`,
  };
}

function renderTypedAnswerKeyBody(activity) {
  const parameters = activity.parameters;
  const answerSection = (title, body, extra = "") => `<section class="answer">
  <h3>${escapeHtml(title)}</h3>
  ${body}
  ${extra}
</section>`;

  if (activity.type === "fraction-lab") {
    const answer = typedFractionAnswer(parameters);
    return answerSection(
      "Relacion entre fracciones",
      `<p><strong>Respuesta: ${escapeHtml(answer.value)}</strong></p>`,
      `<p>${escapeHtml(answer.explanation)}</p>`,
    );
  }

  if (activity.type === "number-line") {
    return answerSection(
      "Valor en la recta",
      `<p><strong>Respuesta: ${escapeHtml(parameters.target)}</strong></p>`,
      `<p>El valor solicitado coincide con la marca ${escapeHtml(
        (parameters.target - parameters.min) / parameters.step + 1,
      )} de la recta.</p>`,
    );
  }

  if (activity.type === "geometry") {
    const result =
      parameters.shape === "triangle"
        ? (parameters.base * parameters.height) / 2
        : parameters.question === "perimeter"
          ? 2 * (parameters.width + parameters.height)
          : parameters.width * parameters.height;
    const formula =
      parameters.shape === "triangle"
        ? `(${parameters.base} x ${parameters.height}) / 2`
        : parameters.question === "perimeter"
          ? `2 x (${parameters.width} + ${parameters.height})`
          : `${parameters.width} x ${parameters.height}`;
    return answerSection(
      parameters.question === "perimeter" ? "Perimetro" : "Area",
      `<p><strong>Respuesta: ${escapeHtml(result)} ${escapeHtml(parameters.unit)}${parameters.question === "area" ? "²" : ""}</strong></p>`,
      `<p>Calculo: ${escapeHtml(formula)}.</p>`,
    );
  }

  if (activity.type === "charts") {
    const answer =
      parameters.question === "value"
        ? parameters.categories.find(({ label }) => label === parameters.target)?.value
        : parameters.categories.reduce((selected, category) => {
            if (!selected) return category;
            if (parameters.question === "max" && category.value > selected.value) {
              return category;
            }
            if (parameters.question === "min" && category.value < selected.value) {
              return category;
            }
            return selected;
          }, null)?.label;
    return answerSection(
      "Lectura de datos",
      `<p><strong>Respuesta: ${escapeHtml(answer)}</strong></p>`,
      `<p>La clave se obtuvo de la tabla de categorias y valores.</p>`,
    );
  }

  if (activity.type === "matching") {
    return answerSection(
      "Correspondencias",
      `<ul class="plain-list">${parameters.pairs
        .map(
          ({ left, right }) => `<li>${escapeHtml(left)} -> ${escapeHtml(right)}</li>`,
        )
        .join("")}</ul>`,
    );
  }

  if (activity.type === "classification") {
    return answerSection(
      "Clasificacion",
      `<ul class="plain-list">${parameters.items
        .map(
          ({ text, category }) => `<li>${escapeHtml(text)} -> ${escapeHtml(category)}</li>`,
        )
        .join("")}</ul>`,
    );
  }

  if (activity.type === "timeline") {
    return answerSection(
      "Orden cronologico",
      `<ol class="plain-list">${parameters.events
        .map(
          ({ label, date }) => `<li>${escapeHtml(label)}${
            date ? ` (${escapeHtml(date)})` : ""
          }</li>`,
        )
        .join("")}</ol>`,
    );
  }

  if (activity.type === "ordering") {
    return answerSection(
      "Orden correcto",
      `<ol class="plain-list">${parameters.items
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ol>`,
    );
  }

  if (activity.type === "cloze") {
    return answerSection(
      "Respuestas de los espacios",
      `<ol class="plain-list">${parameters.answers
        .map((answer) => `<li>${escapeHtml(answer)}</li>`)
        .join("")}</ol>`,
      `<p>Comparacion ${parameters.caseSensitive ? "sensible" : "insensible"} a mayusculas.</p>`,
    );
  }

  if (activity.type === "assessment") {
    return parameters.questions
      .map(
        (question, index) => answerSection(
          `${index + 1}. ${question.prompt}`,
          `<p><strong>Respuesta correcta: ${escapeHtml(
            String.fromCharCode(65 + question.answer),
          )}. ${escapeHtml(question.options[question.answer])}</strong></p>`,
          `<p>${escapeHtml(question.explanation)}</p><p class="resource">Puntos: ${escapeHtml(question.points)}</p>`,
        ),
      )
      .join("\n");
  }

  if (activity.type === "diagram") {
    return answerSection(
      "Etiquetas del diagrama",
      `<ul class="plain-list">${parameters.nodes
        .map(
          ({ prompt, answer }) => `<li>${escapeHtml(prompt)} -> ${escapeHtml(answer)}</li>`,
        )
        .join("")}</ul>`,
    );
  }

  if (activity.type === "flashcards") {
    return answerSection(
      "Frentes y reversos",
      `<ul class="plain-list">${parameters.cards
        .map(
          ({ front, back }) => `<li><strong>${escapeHtml(front)}</strong>: ${escapeHtml(back)}</li>`,
        )
        .join("")}</ul>`,
      `<p>La marca de tarjetas conocidas es una autoevaluacion, no una calificacion.</p>`,
    );
  }

  throw typedExportError("EXPORT_INVALID_COMPONENT");
}

function safeJsonForHtml(value) {
  return JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (character) =>
      ({
        "<": "\\u003c",
        ">": "\\u003e",
        "&": "\\u0026",
        "\u2028": "\\u2028",
        "\u2029": "\\u2029",
      })[character],
  );
}

function typedActivityScript() {
  return `
(() => {
  const evaluateManifest = ${evaluateTypedManifest.toString()};
  const form = document.getElementById("aulion-activity");
  const dataElement = document.getElementById("aulion-typed-data");
  if (!form || !dataElement) return;
  let activity;
  try {
    activity = JSON.parse(dataElement.textContent);
  } catch {
    return;
  }
  const feedback = document.getElementById("aulion-typed-feedback");
  const data = activity.data;
  const checks = activity.checks;
  const requiredNumber = (value, integer = false) => {
    if (value === null || value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return integer ? Math.trunc(number) : number;
  };
  const clearResults = () => {
    if (feedback) {
      feedback.hidden = true;
      feedback.textContent = "";
      feedback.classList.remove("correct", "incorrect", "pending");
    }
    form.querySelectorAll(".item-mark").forEach((mark) => {
      mark.hidden = true;
      mark.textContent = "";
      mark.classList.remove("correct", "incorrect");
    });
  };
  const collectValues = () => {
    const type = activity.type;
    if (type === "fraction-lab") {
      return {
        primary:
          form.querySelector('input[name="aulion-prediction"]:checked')?.value ??
          null,
      };
    }
    if (type === "number-line") {
      return {
        primary: requiredNumber(
          form.querySelector('[name="aulion-number-answer"]')?.value ?? "",
          true,
        ),
      };
    }
    if (type === "geometry") {
      return {
        primary: requiredNumber(
          form.querySelector('[name="aulion-geometry-answer"]')?.value ?? "",
        ),
      };
    }
    if (type === "charts") {
      const categories = Array.from(
        form.querySelectorAll('[name="aulion-chart-label"] option'),
      );
      const selected = form.querySelector('[name="aulion-chart-label"]');
      return data.question === "value"
        ? {
            primary: requiredNumber(
              form.querySelector('[name="aulion-chart-value"]')?.value ?? "",
              true,
            ),
          }
        : {
            primary:
              selected?.value === ""
                ? null
                : categories.find(
                    (option) => option.value === selected?.value,
                  )?.textContent ?? null,
          };
    }
    if (type === "matching") {
      const values = {};
      form
        .querySelectorAll('[name="aulion-match"]')
        .forEach((select) => {
          const sourceIndex = Number(select.dataset.sourceIndex);
          values["item-" + sourceIndex] =
            select.value === ""
              ? null
              : Array.from(select.options).find(
                  (option) => option.value === select.value,
                )?.textContent ?? null;
        });
      return values;
    }
    if (type === "classification") {
      const values = {};
      form
        .querySelectorAll('[name="aulion-classify"]')
        .forEach((select) => {
          const sourceIndex = Number(select.dataset.sourceIndex);
          values["item-" + sourceIndex] =
            select.value === ""
              ? null
              : data.categories[Number(select.value)] ?? null;
        });
      return values;
    }
    if (type === "timeline" || type === "ordering") {
      const order = [];
      form.querySelectorAll('[name="aulion-order"]').forEach((select) => {
        if (select.value === "") return;
        const sourceIndex = Number(select.dataset.sourceIndex);
        const item = data.items.find(
          (candidate) => candidate.sourceIndex === sourceIndex,
        );
        order[Number(select.value) - 1] = item?.label;
      });
      return Object.fromEntries(
        order.map((label, index) => ["item-" + index, label]),
      );
    }
    if (type === "cloze") {
      return Object.fromEntries(
        Array.from(form.querySelectorAll('[name="aulion-cloze"]'))
          .sort(
            (left, right) =>
              Number(left.dataset.sourceIndex) -
              Number(right.dataset.sourceIndex),
          )
          .map((input, index) => ["item-" + index, input.value]),
      );
    }
    if (type === "assessment") {
      return data.questions.reduce((values, question, index) => {
        const selected = form.querySelector(
          'input[name="aulion-assessment-' + index + '"]:checked',
        );
        values["item-" + index] = selected
          ? question.options[Number(selected.value)] ?? null
          : null;
        return values;
      }, {});
    }
    if (type === "diagram") {
      return Object.fromEntries(
        Array.from(form.querySelectorAll('[name="aulion-diagram"]')).map(
          (input) => {
            const sourceIndex = Number(input.dataset.sourceIndex);
            return ["item-" + sourceIndex, input.value];
          },
        ),
      );
    }
    if (type === "flashcards") {
      const known = new Set(
        Array.from(
          form.querySelectorAll('[name="aulion-known"]:checked'),
        ).map((input) => Number(input.value)),
      );
      return Object.fromEntries(
        data.cards.map((card, index) => [
          "item-" + index,
          known.has(index) ? "La se conoce" : "Pendiente",
        ]),
      );
    }
    return {};
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearResults();
    const values = collectValues();
    const result = evaluateManifest(
      activity.type,
      data,
      { checks, selfReported: activity.selfReported },
      values,
    );
    result.details.forEach((detail) => {
      const mark = form.querySelector(
        '[data-result-for="' + detail.key + '"]',
      );
      if (!mark) return;
      mark.hidden = false;
      if (result.selfReported) {
        mark.textContent = detail.actual;
      } else {
        mark.textContent = detail.correct ? "Correcto." : "Revisa.";
        mark.classList.add(detail.correct ? "correct" : "incorrect");
      }
    });
    if (!feedback) return;
    feedback.hidden = false;
    feedback.classList.remove("correct", "incorrect", "pending");
    if (result.selfReported) {
      feedback.classList.add("pending");
      feedback.textContent =
        "Autoevaluacion: marcaste " +
        result.correctCount +
        " de " +
        result.total +
        " tarjetas como conocidas.";
    } else if (result.correct) {
      feedback.classList.add("correct");
      feedback.textContent =
        "Correcto. Completaste correctamente " +
        result.correctCount +
        " de " +
        result.total +
        " elementos.";
    } else {
      feedback.classList.add("incorrect");
      feedback.textContent =
        "Revisa los elementos marcados. Resultado local: " +
        result.correctCount +
        " de " +
        result.total +
        ".";
    }
  });

  form.querySelectorAll("[data-reveal]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = button.dataset.reveal;
      const target = document.getElementById("aulion-card-back-" + index);
      if (!target) return;
      const willShow = target.hidden;
      target.hidden = !willShow;
      button.setAttribute("aria-expanded", String(willShow));
      button.textContent = willShow ? "Ocultar reverso" : "Mostrar reverso";
    });
  });

  document.getElementById("aulion-reset")?.addEventListener("click", () => {
    form.reset();
    clearResults();
    form.querySelectorAll(".card-back").forEach((card) => {
      card.hidden = true;
    });
    form.querySelectorAll("[data-reveal]").forEach((button) => {
      button.setAttribute("aria-expanded", "false");
      button.textContent = "Mostrar reverso";
    });
  });
  document.getElementById("aulion-print")?.addEventListener("click", () => {
    window.print();
  });
})();
`;
}

function renderLessonPlan(state) {
  const proposal = exportableProposal(state);
  if (state.context?.includeActivity !== false) {
    throw new Error("PLAN_EXPORT_REQUIRES_INCLUDE_ACTIVITY_FALSE");
  }
  const title = proposal.title || "Planeación de clase";
  const body = `<main class="sheet">
  <p class="eyebrow">Planeación sin actividad</p>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">${contextMeta(state)}</div>
  <p class="lead"><strong>Objetivo:</strong> ${escapeHtml(proposal.objective)}</p>
  ${referenceBlock(state, proposal)}
  <h2>Secuencia de clase</h2>
  ${renderSegments(proposal)}
  <p class="reference">Esta planeación no incluye cuestionario, ficha de ejercicios, clave ni componente interactivo.</p>
</main>`;
  return htmlDocument(title, body, "");
}

function renderEvaluationPlan(state) {
  const proposal = exportableProposal(state);
  const plan = proposal.evaluationPlan;
  if (!plan || typeof plan !== "object" || !Array.isArray(plan.criteria)) {
    throw new Error("EVALUATION_PLAN_REQUIRED");
  }
  const modeLabels = {
    answer_key: "Clave de respuestas",
    rubric: "Rúbrica",
    checklist: "Lista de cotejo",
  };
  const criteria = plan.criteria.map((criterion, index) => {
    const levels = Array.isArray(criterion.levels)
      ? `<ul>${criterion.levels.map((level) =>
          `<li><strong>${escapeHtml(level.label)} · ${escapeHtml(level.points)} pts</strong> ${escapeHtml(level.description)}</li>`,
        ).join("")}</ul>`
      : "";
    return `<li>
  <strong>${index + 1}. ${escapeHtml(criterion.label)}</strong>
  ${criterion.expected ? `<p><strong>Esperado:</strong> ${escapeHtml(criterion.expected)}</p>` : ""}
  ${Number.isInteger(criterion.points) ? `<p><strong>Ponderación:</strong> ${escapeHtml(criterion.points)}</p>` : ""}
  ${criterion.required !== undefined ? `<p><strong>Obligatorio:</strong> ${criterion.required ? "Sí" : "No"}</p>` : ""}
  ${levels}
</li>`;
  }).join("");
  const title = proposal.title || "Evaluación";
  const body = `<main class="sheet">
  <p class="eyebrow">${escapeHtml(modeLabels[plan.mode] || "Evaluación")}</p>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">${contextMeta(state)}</div>
  <p class="lead"><strong>Objetivo:</strong> ${escapeHtml(proposal.objective)}</p>
  ${referenceBlock(state, proposal)}
  <h2>Criterios de evaluación</h2>
  <ol>${criteria}</ol>
  <p class="reference">Documento de práctica. Las puntuaciones requieren revisión docente y no son una calificación escolar oficial.</p>
</main>`;
  return htmlDocument(title, body, "");
}

function renderActivityHtml(state) {
  const proposal = exportableProposal(state);
  const typed = resolveTypedProposal(proposal);
  if (typed) {
    const activity = typed.activity;
    const body = `<main class="sheet">
  <p class="eyebrow">Aulion - actividad interactiva</p>
  <h1>${escapeHtml(activity.title)}</h1>
  <p class="lead">${escapeHtml(activity.goal)}</p>
  ${contextMeta(state)}
  ${referenceBlock(state, proposal)}
  <h2>Plan breve</h2>
  ${renderSegments(proposal)}
  <h2>Actividad</h2>
  ${renderTypedActivityIntro(activity)}
  <form id="aulion-activity">
    ${renderTypedInteractive(activity)}
    <p class="score typed-feedback" id="aulion-typed-feedback" aria-live="polite" hidden></p>
    <div class="controls">
      <button type="submit">Comprobar respuestas</button>
      <button type="button" class="secondary" id="aulion-reset">Reiniciar</button>
      <button type="button" class="secondary" id="aulion-print">Imprimir</button>
    </div>
  </form>
  <script id="aulion-typed-data" type="application/json" nonce="aulion-fixed">${safeJsonForHtml({
    type: activity.type,
    data: typedRuntimeData(activity),
    ...typedEvaluationManifest(activity),
  })}</script>
  <p class="note">Actividad autocorregible de uso docente. Funciona sin red; el resultado describe esta practica y no constituye una nota oficial.</p>
</main>`;
    return htmlDocument(activity.title, body, typedActivityScript());
  }

  const body = `<main class="sheet">
  <p class="eyebrow">Aulion · actividad interactiva</p>
  <h1>${escapeHtml(proposal.title)}</h1>
  <p class="lead">${escapeHtml(proposal.objective)}</p>
  ${contextMeta(state)}
  ${referenceBlock(state, proposal)}
  <h2>Plan breve</h2>
  ${renderSegments(proposal)}
  <h2>Actividad</h2>
  <form id="aulion-activity">
    ${renderActivityQuestions(proposal)}
    <p class="score" id="aulion-score" aria-live="polite"></p>
    <div class="controls">
      <button type="submit">Comprobar respuestas</button>
      <button type="button" class="secondary" id="aulion-reset">Reiniciar</button>
      <button type="button" class="secondary" id="aulion-print">Imprimir</button>
    </div>
  </form>
  <p class="note">Actividad autocorregible de uso docente. Esta página funciona sin red y no constituye un examen seguro de alto impacto.</p>
</main>`;

  return htmlDocument(proposal.title, body, ACTIVITY_SCRIPT);
}

function renderPrintableSheet(state) {
  const proposal = exportableProposal(state);
  const typed = resolveTypedProposal(proposal);
  if (typed) {
    const activity = typed.activity;
    const body = `<main class="sheet">
  <p class="eyebrow">Aulion - hoja de trabajo</p>
  <h1>${escapeHtml(activity.title)}</h1>
  <p class="lead">${escapeHtml(activity.goal)}</p>
  ${contextMeta(state)}
  ${referenceBlock(state, proposal)}
  <div class="student-fields">
    <div>Nombre</div>
    <div>Fecha</div>
  </div>
  <div class="controls">
    <button type="button" id="aulion-print">Imprimir ficha</button>
  </div>
  <h2>Actividad</h2>
  ${renderTypedActivityIntro(activity)}
  ${renderTypedPrintableBody(activity)}
  <p class="note">Ficha sin clave. Conserva la clave de respuestas por separado.</p>
</main>`;
    return htmlDocument(`Ficha: ${activity.title}`, body, PRINT_SCRIPT);
  }

  const body = `<main class="sheet">
  <p class="eyebrow">Aulion · hoja de trabajo</p>
  <h1>${escapeHtml(proposal.title)}</h1>
  <p class="lead">${escapeHtml(proposal.objective)}</p>
  ${contextMeta(state)}
  ${referenceBlock(state, proposal)}
  <div class="student-fields">
    <div>Nombre</div>
    <div>Fecha</div>
  </div>
  <div class="controls">
    <button type="button" id="aulion-print">Imprimir ficha</button>
  </div>
  <h2>Actividad</h2>
  ${renderPrintableQuestions(proposal)}
  <p class="note">Ficha sin clave. Conserva la clave de respuestas por separado.</p>
</main>`;

  return htmlDocument(`Ficha: ${proposal.title}`, body, PRINT_SCRIPT);
}

function renderAnswerKey(state) {
  const proposal = exportableProposal(state);
  const typed = resolveTypedProposal(proposal);
  if (typed) {
    const activity = typed.activity;
    const total =
      activity.type === "assessment"
        ? activity.parameters.questions.reduce(
            (sum, question) => sum + question.points,
            0,
          )
        : null;
    const body = `<main class="sheet">
  <p class="eyebrow">Aulion - documento docente</p>
  <h1>Clave de respuestas: ${escapeHtml(activity.title)}</h1>
  <p class="lead">${escapeHtml(activity.goal)}</p>
  ${contextMeta(state)}
  ${referenceBlock(state, proposal)}
  <div class="controls">
    <button type="button" id="aulion-print">Imprimir clave</button>
  </div>
  <h2>Respuestas y explicaciones</h2>
  ${renderTypedAnswerKeyBody(activity)}
  <p class="note">${
    total === null
      ? "Documento docente separado de la ficha del alumno."
      : `Puntuacion total: ${escapeHtml(total)} puntos. Documento docente separado de la ficha del alumno.`
  }</p>
</main>`;
    return htmlDocument(`Clave: ${activity.title}`, body, PRINT_SCRIPT);
  }

  const body = `<main class="sheet">
  <p class="eyebrow">Aulion · documento docente</p>
  <h1>Clave de respuestas: ${escapeHtml(proposal.title)}</h1>
  <p class="lead">${escapeHtml(proposal.objective)}</p>
  ${contextMeta(state)}
  ${referenceBlock(state, proposal)}
  <div class="controls">
    <button type="button" id="aulion-print">Imprimir clave</button>
  </div>
  <h2>Respuestas y explicaciones</h2>
  ${renderAnswerKeyEntries(proposal)}
  <p class="note">Puntuación total: ${totalPoints(proposal)} puntos. Documento separado de la ficha del alumno.</p>
</main>`;

  return htmlDocument(`Clave: ${proposal.title}`, body, PRINT_SCRIPT);
}

export {
  evaluateTypedActivity,
  evaluateTypedManifest,
  renderActivityHtml,
  renderAnswerKey,
  renderEvaluationPlan,
  renderLessonPlan,
  renderPrintableSheet,
};
