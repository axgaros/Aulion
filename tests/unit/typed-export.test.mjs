import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

import {
  approveProposal,
  createInitialState,
  submitProposal,
} from "../../panel/js/core.js";
import {
  evaluateTypedActivity,
  evaluateTypedManifest,
  renderActivityHtml,
  renderAnswerKey,
  renderPrintableSheet,
} from "../../panel/js/export.js";

const proposal = JSON.parse(
  await readFile(
    new URL("../../examples/proposal-syn-f5-frac-001.json", import.meta.url),
    "utf8",
  ),
);
const exportSource = await readFile(
  new URL("../../panel/js/export.js", import.meta.url),
  "utf8",
);

const context = {
  requestId: proposal.requestId,
  contextId: "D0-SYN-CONTEXT-001",
  workflow: "lesson_activity",
  topic: "Fracciones equivalentes, comparacion y orden",
  phase: 5,
  grade: 5,
  field: "Saberes y Pensamiento Cientifico",
  durationMinutes: 30,
  resources: ["papel", "proyector"],
  preferences: ["actividad interactiva", "ficha imprimible"],
  reference: {
    id: proposal.referenceId,
    pdaText: "Comparar y ordenar fracciones.",
    locator: "PDF p. 49 / impresa p. 49",
    sha256:
      "EB1F3B146E45B34A715F310EDE78F016B25D991EC32EB8E43AC69A7755F7FB90",
  },
  revision: "r0",
};

const fixtures = {
  "fraction-lab": {
    parameters: {
      left: { numerator: 3, denominator: 5 },
      right: { numerator: 2, denominator: 3 },
    },
    response: { prediction: "<" },
    interactive: "fraction-compare",
    printable: "Relacion: ______",
    key: "Productos cruzados",
  },
  "number-line": {
    parameters: { min: 0, max: 10, step: 2, target: 6 },
    response: { value: 6 },
    interactive: "aulion-number-answer",
    printable: "Valor: __________",
    key: "Valor en la recta",
  },
  geometry: {
    parameters: {
      shape: "rectangle",
      question: "area",
      width: 4,
      height: 3,
      unit: "cm",
    },
    response: { answer: 12 },
    interactive: "geometry-shape",
    printable: "Resultado: ______ cm",
    key: "Calculo: 4 x 3",
  },
  charts: {
    parameters: {
      chartType: "bar",
      question: "max",
      categories: [
        { label: "Azul", value: 4 },
        { label: "Rojo", value: 9 },
      ],
    },
    response: { label: "Rojo" },
    interactive: "chart-track",
    printable: "Datos de la tabla",
    key: "Lectura de datos",
  },
  matching: {
    parameters: {
      pairs: [
        { left: "1/2", right: "0.5" },
        { left: "1/4", right: "0.25" },
      ],
    },
    response: {
      matches: [
        { left: "1/2", right: "0.5" },
        { left: "1/4", right: "0.25" },
      ],
    },
    interactive: 'name="aulion-match"',
    printable: "Opciones",
    key: "Correspondencias",
  },
  classification: {
    parameters: {
      categories: ["Par", "Impar"],
      items: [
        { text: "8", category: "Par" },
        { text: "7", category: "Impar" },
      ],
    },
    response: {
      assignments: [
        { item: "8", category: "Par" },
        { item: "7", category: "Impar" },
      ],
    },
    interactive: 'name="aulion-classify"',
    printable: "Asigna una categoria",
    key: "Clasificacion",
  },
  timeline: {
    parameters: {
      events: [
        { label: "Planteamiento", date: "Paso 1" },
        { label: "Desarrollo", date: "Paso 2" },
      ],
    },
    response: { order: ["Planteamiento", "Desarrollo"] },
    interactive: "mas antiguo al mas reciente",
    printable: "Escribe el numero de orden",
    key: "Orden cronologico",
  },
  ordering: {
    parameters: { items: ["Inicio", "Practica", "Cierre"] },
    response: { order: ["Inicio", "Practica", "Cierre"] },
    interactive: 'name="aulion-order"',
    printable: "Escribe el numero de orden",
    key: "Orden correcto",
  },
  cloze: {
    parameters: {
      template: "Una fraccion tiene {{1}} y {{2}}.",
      answers: ["numerador", "denominador"],
    },
    response: { answers: ["numerador", "denominador"] },
    interactive: "aulion-cloze",
    printable: "______",
    key: "Respuestas de los espacios",
  },
  assessment: {
    parameters: {
      questions: [
        {
          id: "q1",
          prompt: "Cuanto es 1/2 + 1/2?",
          options: ["1", "1/2"],
          answer: 0,
          points: 2,
          explanation: "Dos mitades forman un entero.",
        },
      ],
    },
    response: { answers: [{ questionId: "q1", optionIndex: 0 }] },
    interactive: "assessment-question",
    printable: "Respuesta: ______",
    key: "Respuesta correcta: A.",
  },
  diagram: {
    parameters: {
      nodes: [
        { id: "n1", prompt: "Termino superior", answer: "numerador" },
        { id: "n2", prompt: "Termino inferior", answer: "denominador" },
      ],
      links: [{ from: "n1", to: "n2", label: "relacion" }],
    },
    response: {
      labels: [
        { id: "n1", label: "Numerador" },
        { id: "n2", label: "denominador" },
      ],
    },
    interactive: "diagram-node",
    printable: "Etiqueta: ______________________",
    key: "Etiquetas del diagrama",
  },
  flashcards: {
    parameters: {
      cards: [
        { id: "c1", front: "1/2", back: "Una de dos partes iguales" },
      ],
    },
    response: { knownCardIds: ["c1"] },
    interactive: "card-reveal",
    printable: "Reverso: ______________________________",
    key: "Frentes y reversos",
  },
};

const teacherOnlyMarkers = {
  cloze: "numerador",
  assessment: "Dos mitades forman un entero.",
  diagram: "numerador",
};

function approvedTypedState(type, parameters, { nested = false } = {}) {
  const candidate = structuredClone(proposal);
  candidate.componentType = type;
  if (nested) {
    candidate.component = { parameters };
  } else {
    candidate.componentParameters = parameters;
  }
  const submitted = submitProposal(
    createInitialState(context),
    candidate,
    context,
  );
  assert.equal(submitted.ok, true);
  assert.equal(submitted.valid, true);
  const approved = approveProposal(submitted.state, submitted.revision);
  assert.equal(approved.ok, true);
  return approved.state;
}

function canonicalActivity(type, parameters) {
  return {
    type,
    title: "Actividad tipada",
    goal: "Objetivo sintetico de prueba.",
    instructions: "Realiza la actividad.",
    parameters,
  };
}

function runtimeValues(type, fixture) {
  const response = fixture.response;
  if (type === "fraction-lab") {
    return { primary: response.prediction };
  }
  if (type === "number-line") {
    return { primary: response.value };
  }
  if (type === "geometry") {
    return { primary: response.answer };
  }
  if (type === "charts") {
    return {
      primary: response.label ?? response.value,
    };
  }
  if (type === "matching") {
    return Object.fromEntries(
      response.matches.map(({ right }, index) => [`item-${index}`, right]),
    );
  }
  if (type === "classification") {
    return Object.fromEntries(
      response.assignments.map(
        ({ category }, index) => [`item-${index}`, category],
      ),
    );
  }
  if (type === "timeline" || type === "ordering") {
    return Object.fromEntries(
      response.order.map((label, index) => [`item-${index}`, label]),
    );
  }
  if (type === "cloze") {
    return Object.fromEntries(
      response.answers.map((answer, index) => [`item-${index}`, answer]),
    );
  }
  if (type === "assessment") {
    return Object.fromEntries(
      response.answers.map(({ questionId, optionIndex }, index) => {
        const question = fixture.parameters.questions.find(
          ({ id }) => id === questionId,
        );
        return [`item-${index}`, question.options[optionIndex]];
      }),
    );
  }
  if (type === "diagram") {
    return Object.fromEntries(
      response.labels.map(({ label }, index) => [`item-${index}`, label]),
    );
  }
  if (type === "flashcards") {
    const known = new Set(response.knownCardIds);
    return Object.fromEntries(
      fixture.parameters.cards.map(({ id }, index) => [
        `item-${index}`,
        known.has(id) ? "La se conoce" : "Pendiente",
      ]),
    );
  }
  return {};
}

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  add(...values) {
    values.forEach((value) => this.values.add(value));
  }

  remove(...values) {
    values.forEach((value) => this.values.delete(value));
  }

  contains(value) {
    return this.values.has(value);
  }
}

class FakeElement {
  constructor() {
    this.checked = false;
    this.classList = new FakeClassList();
    this.hidden = true;
    this.listeners = new Map();
    this.textContent = "";
  }

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  click() {
    this.listeners.get("click")?.({ preventDefault() {} });
  }

  reset() {
    this.radios.forEach((radio) => {
      radio.checked = false;
    });
  }

  querySelector(selector) {
    if (selector === 'input[name="aulion-prediction"]:checked') {
      return this.radios.find((radio) => radio.checked) ?? null;
    }
    if (selector === '[data-result-for="primary"]') return this.mark;
    return null;
  }

  querySelectorAll(selector) {
    if (selector === ".item-mark") return [this.mark];
    if (selector === "[data-reveal]" || selector === ".card-back") return [];
    return [];
  }
}

test("exporta las doce familias tipadas con plantilla fija, controles y documentos separados", () => {
  for (const [type, fixture] of Object.entries(fixtures)) {
    const state = approvedTypedState(type, fixture.parameters);
    const activity = renderActivityHtml(state);
    const printable = renderPrintableSheet(state);
    const answerKey = renderAnswerKey(state);

    assert.match(activity, /^<!doctype html>/i, type);
    assert.match(activity, /Content-Security-Policy/, type);
    assert.match(activity, /connect-src 'none'/, type);
    assert.match(activity, /script-src 'nonce-aulion-fixed'/, type);
    assert.match(activity, /id="aulion-activity"/, type);
    assert.match(activity, /id="aulion-typed-feedback"[^>]*aria-live="polite"/, type);
    assert.match(activity, /Comprobar respuestas/, type);
    assert.match(activity, /Reiniciar/, type);
    assert.match(activity, /form\.reset\(\)/, type);
    assert.match(activity, /Correcto\./, type);
    assert.match(activity, /Revisa\./, type);
    assert.match(activity, new RegExp(fixture.interactive), type);
    assert.match(printable, new RegExp(fixture.printable), type);
    assert.match(answerKey, new RegExp(fixture.key), type);

    for (const output of [activity, printable, answerKey]) {
      assert.match(output, /@media print/, type);
      assert.doesNotMatch(output, /<link\b/i, type);
      assert.doesNotMatch(output, /<script[^>]+\bsrc=/i, type);
      assert.doesNotMatch(output, /https?:\/\//i, type);
    }
    for (const output of [activity, printable]) {
      assert.doesNotMatch(output, /class="answer"/, type);
      assert.doesNotMatch(output, /Respuesta correcta:/, type);
      if (teacherOnlyMarkers[type]) {
        assert.doesNotMatch(output, new RegExp(teacherOnlyMarkers[type]), type);
      }
    }
    if (teacherOnlyMarkers[type]) {
      assert.match(answerKey, new RegExp(teacherOnlyMarkers[type]), type);
    }

    const result = evaluateTypedActivity(
      canonicalActivity(type, fixture.parameters),
      fixture.response,
    );
    assert.equal(result.total, type === "matching" || type === "classification"
      ? fixture.parameters.items?.length ?? fixture.parameters.pairs?.length
      : type === "timeline" || type === "ordering"
        ? (fixture.parameters.events ?? fixture.parameters.items).length
        : type === "cloze"
          ? fixture.parameters.answers.length
          : type === "assessment"
            ? fixture.parameters.questions.length
            : type === "diagram"
              ? fixture.parameters.nodes.length
              : type === "flashcards"
                ? fixture.parameters.cards.length
                : 1, type);
    if (type === "flashcards") {
      assert.equal(result.selfReported, true);
      assert.equal(result.correctCount, 1);
    } else {
      assert.equal(result.correct, true, type);
      assert.equal(result.correctCount, result.total, type);
    }

    const runtimeJson =
      /<script id="aulion-typed-data"[^>]*>([\s\S]*?)<\/script>/.exec(
        activity,
      )?.[1];
    assert.equal(typeof runtimeJson, "string", type);
    const runtime = JSON.parse(runtimeJson);
    const runtimeResult = evaluateTypedManifest(
      runtime.type,
      runtime.data,
      runtime,
      runtimeValues(type, fixture),
    );
    if (type === "flashcards") {
      assert.equal(runtimeResult.selfReported, true, type);
      assert.equal(runtimeResult.correctCount, 1, type);
    } else {
      assert.equal(runtimeResult.correct, true, type);
    }
  }
});

test("acepta component.parameters y conserva la salida determinista", () => {
  const state = approvedTypedState(
    "fraction-lab",
    fixtures["fraction-lab"].parameters,
    { nested: true },
  );
  const first = renderActivityHtml(state);
  const second = renderActivityHtml(state);
  assert.equal(first, second);
  assert.match(first, /fraction-compare/);
  assert.match(first, /aulion-typed-data/);
});

test("el feedback tipado calcula respuestas correctas e incorrectas sin nota oficial", () => {
  const fraction = evaluateTypedActivity(
    canonicalActivity("fraction-lab", fixtures["fraction-lab"].parameters),
    { prediction: ">" },
  );
  assert.equal(fraction.correct, false);
  assert.equal(fraction.correctCount, 0);
  assert.equal(fraction.details[0].expected, "<");

  const geometry = evaluateTypedActivity(
    canonicalActivity("geometry", fixtures.geometry.parameters),
    { answer: 12 },
  );
  assert.equal(geometry.correct, true);
  assert.equal(geometry.total, 1);

  const selfReported = evaluateTypedActivity(
    canonicalActivity("flashcards", fixtures.flashcards.parameters),
    { knownCardIds: [] },
  );
  assert.equal(selfReported.selfReported, true);
  assert.equal(selfReported.correct, false);
  assert.equal(selfReported.correctCount, 0);
});

test("el runtime tipado calcula en local, muestra feedback y reinicia", () => {
  const state = approvedTypedState(
    "fraction-lab",
    fixtures["fraction-lab"].parameters,
  );
  const html = renderActivityHtml(state);
  const script = /<script nonce="aulion-fixed">([\s\S]*?)<\/script>/.exec(html)?.[1];
  const runtimeData =
    /<script id="aulion-typed-data"[^>]*>([\s\S]*?)<\/script>/.exec(
      html,
    )?.[1];
  assert.equal(typeof script, "string");
  assert.equal(typeof runtimeData, "string");

  const form = new FakeElement();
  const feedback = new FakeElement();
  const data = new FakeElement();
  const reset = new FakeElement();
  const print = new FakeElement();
  const mark = new FakeElement();
  const radios = ["<", "=", ">"].map((value) => {
    const radio = new FakeElement();
    radio.value = value;
    return radio;
  });
  form.radios = radios;
  form.mark = mark;
  data.textContent = runtimeData;
  const elements = new Map([
    ["aulion-activity", form],
    ["aulion-typed-data", data],
    ["aulion-typed-feedback", feedback],
    ["aulion-reset", reset],
    ["aulion-print", print],
  ]);

  vm.runInNewContext(script, {
    document: {
      getElementById(id) {
        return elements.get(id) ?? null;
      },
    },
    window: { print() {} },
    JSON,
  });

  const submit = form.listeners.get("submit");
  assert.equal(typeof submit, "function");
  radios.find(({ value }) => value === "<").checked = true;
  submit({ preventDefault() {} });
  assert.equal(feedback.hidden, false);
  assert.equal(feedback.classList.contains("correct"), true);
  assert.match(feedback.textContent, /1 de 1/);
  assert.equal(mark.textContent, "Correcto.");

  reset.click();
  assert.equal(feedback.hidden, true);
  assert.equal(radios.some(({ checked }) => checked), false);
  assert.equal(mark.hidden, true);

  radios.find(({ value }) => value === ">").checked = true;
  submit({ preventDefault() {} });
  assert.equal(feedback.classList.contains("incorrect"), true);
  assert.match(feedback.textContent, /0 de 1/);
  assert.equal(mark.textContent, "Revisa.");
});

test("el exportador no contiene red, eval ni generacion dinamica de codigo", () => {
  assert.doesNotMatch(exportSource, /\bfetch\s*\(/);
  assert.doesNotMatch(exportSource, /\bXMLHttpRequest\b/);
  assert.doesNotMatch(exportSource, /\bWebSocket\b/);
  assert.doesNotMatch(exportSource, /\beval\s*\(/);
  assert.doesNotMatch(exportSource, /\bnew\s+Function\b/);
  assert.doesNotMatch(exportSource, /\b(?:https?|ftp):\/\//);

  const state = approvedTypedState("cloze", fixtures.cloze.parameters);
  const activity = renderActivityHtml(state);
  assert.doesNotMatch(activity, /<script(?![^>]*nonce="aulion-fixed")/i);
  assert.doesNotMatch(activity, /data-correct=/i);
  assert.doesNotMatch(activity, /<script[^>]+src=/i);
});

test("escapa texto y atributos derivados de parametros validos", () => {
  const parameters = {
    left: { numerator: 1, denominator: 2 },
    right: { numerator: 1, denominator: 3 },
    prompt: 'Elige <, = o > para "parte" & resto',
  };
  const state = approvedTypedState("fraction-lab", parameters);
  const activity = renderActivityHtml(state);
  assert.match(activity, /&lt;, = o &gt;/);
  assert.match(activity, /&quot;parte&quot; &amp; resto/);
  assert.doesNotMatch(activity, /onerror\s*=/i);
});

test("rechaza componentes desconocidos o parametros invalidos", () => {
  assert.throws(
    () => renderActivityHtml(approvedTypedState("unknown-family", {})),
    (error) =>
      error.code === "EXPORT_INVALID_COMPONENT" &&
      Array.isArray(error.activityErrors),
  );
  assert.throws(
    () =>
      renderActivityHtml(
        approvedTypedState("number-line", {
          min: 0,
          max: 10,
          step: 3,
          target: 5,
        }),
      ),
    (error) => error.code === "EXPORT_INVALID_COMPONENT",
  );
});

test("D0 legacy sin componente conserva el quiz P0 y sus tres salidas", () => {
  const submitted = submitProposal(
    createInitialState(context),
    structuredClone(proposal),
    context,
  );
  const approved = approveProposal(submitted.state, submitted.revision);
  const activity = renderActivityHtml(approved.state);
  const printable = renderPrintableSheet(approved.state);
  const answerKey = renderAnswerKey(approved.state);

  assert.equal((activity.match(/data-correct=/g) ?? []).length, 16);
  assert.match(activity, /id="aulion-score"/);
  assert.match(activity, /id="aulion-reset"/);
  assert.doesNotMatch(activity, /aulion-typed-data/);
  assert.doesNotMatch(activity, /<section class="typed-panel">/);
  assert.doesNotMatch(printable, /Respuesta correcta:/);
  assert.match(printable, /Ficha sin clave/);
  assert.match(answerKey, /total: 4 puntos/i);
});
