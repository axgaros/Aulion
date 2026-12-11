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
  "script-src 'unsafe-inline'; img-src data:; connect-src 'none'; " +
  "form-action 'none'; base-uri 'none'";

const PAGE_STYLE = `
:root {
  color-scheme: light dark;
  --ink: #17211b;
  --muted: #55635a;
  --paper: #fffdf7;
  --surface: #f3f0e7;
  --line: #c9c1ae;
  --accent: #176447;
  --accent-ink: #ffffff;
  --ok: #12613d;
  --ok-bg: #dff4e8;
  --bad: #8b2e25;
  --bad-bg: #f9e2df;
  --focus: #b66b00;
}
@media (prefers-color-scheme: dark) {
  :root {
    --ink: #edf5ef;
    --muted: #b7c4bb;
    --paper: #17201b;
    --surface: #202c25;
    --line: #506158;
    --accent: #61d49c;
    --accent-ink: #10251a;
    --ok: #85e6b5;
    --ok-bg: #173f2d;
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
  <style>${PAGE_STYLE}</style>
</head>
<body>
${body}
  <script>${script}</script>
</body>
</html>`;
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
    !Array.isArray(state.proposal.questions)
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
    parts.push(escapeHtml(reference.locator));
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

function renderActivityHtml(state) {
  const proposal = exportableProposal(state);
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
  renderActivityHtml,
  renderAnswerKey,
  renderPrintableSheet,
};
