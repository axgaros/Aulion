import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function loadModule(relativeUrl) {
  const source = await readFile(new URL(relativeUrl, import.meta.url), "utf8");
  const dataUrl =
    `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
  return import(dataUrl);
}

const engineModule = await loadModule("../../panel/js/activity-engine.js");
const source = await readFile(
  new URL("../../panel/js/activity-engine.js", import.meta.url),
  "utf8",
);

const engine = engineModule.createActivityEngine();

function activity(type, parameters, extra = {}) {
  return {
    type,
    title: `Actividad ${type}`,
    goal: "Objetivo sintético de prueba.",
    instructions: "Realiza la actividad propuesta.",
    parameters,
    ...extra,
  };
}

const fixtures = {
  "fraction-lab": activity("fraction-lab", {
    left: { numerator: 3, denominator: 5 },
    right: { numerator: 2, denominator: 3 },
  }),
  "number-line": activity("number-line", {
    min: 0,
    max: 10,
    step: 2,
    target: 6,
  }),
  geometry: activity("geometry", {
    shape: "rectangle",
    question: "area",
    width: 4,
    height: 3,
    unit: "cm",
  }),
  charts: activity("charts", {
    chartType: "bar",
    question: "max",
    categories: [
      { label: "Azul", value: 4 },
      { label: "Rojo", value: 9 },
    ],
  }),
  matching: activity("matching", {
    pairs: [
      { left: "1/2", right: "0.5" },
      { left: "1/4", right: "0.25" },
    ],
  }),
  classification: activity("classification", {
    categories: ["Par", "Impar"],
    items: [
      { text: "8", category: "Par" },
      { text: "7", category: "Impar" },
    ],
  }),
  timeline: activity("timeline", {
    events: [
      { label: "Planteamiento", date: "Paso 1" },
      { label: "Desarrollo", date: "Paso 2" },
    ],
  }),
  ordering: activity("ordering", {
    items: ["Inicio", "Práctica", "Cierre"],
  }),
  cloze: activity("cloze", {
    template: "Una fracción tiene {{1}} y {{2}}.",
    answers: ["numerador", "denominador"],
  }),
  assessment: activity("assessment", {
    questions: [
      {
        id: "q1",
        prompt: "¿Cuánto es 1/2 + 1/2?",
        options: ["1", "1/2"],
        answer: 0,
        points: 2,
        explanation: "Dos mitades forman un entero.",
      },
    ],
  }),
  diagram: activity("diagram", {
    nodes: [
      { id: "n1", prompt: "Término superior", answer: "numerador" },
      { id: "n2", prompt: "Término inferior", answer: "denominador" },
    ],
    links: [{ from: "n1", to: "n2", label: "relación" }],
  }),
  flashcards: activity("flashcards", {
    cards: [
      { id: "c1", front: "1/2", back: "Una de dos partes iguales" },
    ],
  }),
};

const positiveResponses = {
  "fraction-lab": { prediction: "<" },
  "number-line": { value: 6 },
  geometry: { answer: 12 },
  charts: { label: "Rojo" },
  matching: {
    matches: [
      { left: "1/2", right: "0.5" },
      { left: "1/4", right: "0.25" },
    ],
  },
  classification: {
    assignments: [
      { item: "8", category: "Par" },
      { item: "7", category: "Impar" },
    ],
  },
  timeline: { order: ["Planteamiento", "Desarrollo"] },
  ordering: { order: ["Inicio", "Práctica", "Cierre"] },
  cloze: { answers: ["numerador", "denominador"] },
  assessment: { answers: [{ questionId: "q1", optionIndex: 0 }] },
  diagram: {
    labels: [
      { id: "n1", label: "Numerador" },
      { id: "n2", label: "denominador" },
    ],
  },
  flashcards: { knownCardIds: ["c1"] },
};

test("expone exactamente las doce familias implementadas y completas", () => {
  assert.deepEqual(engine.list(), engineModule.ACTIVITY_TYPE_NAMES);
  assert.equal(engine.list().length, 12);

  for (const manifest of engine.manifests()) {
    assert.equal(manifest.implemented, true);
    assert.equal(typeof manifest.goal, "string");
    assert.equal(typeof manifest.instructions, "string");
    assert.equal(typeof manifest.schema, "object");
    for (const operation of [
      "normalize",
      "validate",
      "evaluate",
      "reset",
      "printable",
      "render",
    ]) {
      assert.equal(typeof engine.get(manifest.type)[operation], "function");
    }
  }
});

test("no expone una definición incompleta o no implementada", () => {
  const incompleteEngine = engineModule.createActivityEngine();
  const incomplete = {
    type: "incomplete-demo",
    label: "Incompleta",
    goal: "Demostrar el gate.",
    instructions: "No debe registrarse.",
    schema: {},
    implemented: false,
    normalize() {},
    validate() {},
    evaluate() {},
    reset() {},
    printable() {},
    render() {},
  };

  const result = incompleteEngine.register(incomplete);
  assert.equal(result.ok, false);
  assert.equal(result.code, "invalid_activity_type");
  assert.equal(incompleteEngine.has("incomplete-demo"), false);

  const missingReset = {
    ...incomplete,
    type: "missing-reset",
    implemented: true,
    reset: undefined,
  };
  assert.equal(incompleteEngine.register(missingReset).ok, false);
  assert.equal(incompleteEngine.has("missing-reset"), false);
});

test("permite extender el registro sin mutar el registro compartido", () => {
  const customEngine = engineModule.createActivityEngine();
  const custom = {
    type: "synthetic-example",
    label: "Ejemplo sintético",
    goal: "Comprobar extensión.",
    instructions: "Responde con una palabra.",
    schema: { parameters: { kind: "record" } },
    implemented: true,
    normalize(parameters) {
      return { value: parameters.value };
    },
    validate() {
      return { ok: true, errors: [] };
    },
    evaluate(_input, response) {
      return {
        ok: true,
        result: { correct: response.value === "sí" },
      };
    },
    reset() {
      return { value: "" };
    },
    printable(input) {
      return {
        kind: "printable-activity",
        type: input.type,
        title: input.title,
        blocks: [{ kind: "line" }],
      };
    },
    render(input) {
      return {
        kind: "activity-view",
        type: input.type,
        title: input.title,
        blocks: [{ kind: "short-answer" }],
      };
    },
  };

  const registered = customEngine.register(custom);
  assert.equal(registered.ok, true);
  assert.equal(customEngine.has("synthetic-example"), true);
  assert.equal(engine.has("synthetic-example"), false);
  assert.equal(customEngine.list().length, 13);
});

for (const [type, fixture] of Object.entries(fixtures)) {
  test(`${type}: prepara, renderiza, evalúa, reinicia e imprime sin clave`, () => {
    const prepared = engine.prepare(fixture);
    assert.equal(prepared.ok, true, JSON.stringify(prepared.errors));
    assert.equal(Object.isFrozen(prepared.activity), true);

    const rendered = engine.render(prepared.activity);
    assert.equal(rendered.ok, true, JSON.stringify(rendered.errors));
    assert.equal(rendered.structure.type, type);
    assert.equal(rendered.structure.accessibility.networkRequired, false);
    assert.equal(JSON.stringify(rendered.structure).includes('"answer":'), false);
    assert.equal(JSON.stringify(rendered.structure).includes('"expected":'), false);

    const evaluated = engine.evaluate(prepared.activity, positiveResponses[type]);
    assert.equal(evaluated.ok, true, JSON.stringify(evaluated.errors));
    assert.ok("result" in evaluated);

    const reset = engine.reset(prepared.activity);
    assert.equal(reset.ok, true);
    assert.equal(reset.state.evaluated, false);

    const printable = engine.printable(prepared.activity);
    assert.equal(printable.ok, true, JSON.stringify(printable.errors));
    assert.equal(printable.printable.type, type);
    assert.equal(printable.printable.containsAnswerKey, false);
    assert.equal(printable.printable.networkRequired, false);
  });
}

test("fracciones: compara por productos cruzados y reduce de forma exacta", () => {
  const oneHalf = { numerator: 1, denominator: 2 };
  const twoQuarters = { numerator: 2, denominator: 4 };
  const threeFifths = { numerator: 3, denominator: 5 };
  const twoThirds = { numerator: 2, denominator: 3 };

  assert.equal(engineModule.compareFractions(oneHalf, twoQuarters), 0);
  assert.equal(engineModule.compareFractions(threeFifths, twoThirds), -1);
  assert.deepEqual(engineModule.reduceFraction(twoQuarters), oneHalf);
  assert.deepEqual(engineModule.reduceFraction({ numerator: 0, denominator: 5 }), {
    numerator: 0,
    denominator: 1,
  });
});

test("fracciones: dominio exhaustivo 0..12 conserva simetría y transitividad", () => {
  const domain = [];
  for (let denominator = 1; denominator <= 12; denominator += 1) {
    for (let numerator = 0; numerator <= denominator; numerator += 1) {
      domain.push({ numerator, denominator });
    }
  }

  for (const left of domain) {
    for (const right of domain) {
      const forward = engineModule.compareFractions(left, right);
      const reverse = engineModule.compareFractions(right, left);
      assert.equal(forward, reverse === 0 ? 0 : -reverse);
      assert.equal(
        Math.sign(left.numerator * right.denominator - right.numerator * left.denominator),
        forward,
      );
    }
  }

  const sorted = domain
    .slice()
    .sort(engineModule.compareFractions)
    .slice(0, 10);
  for (let left = 0; left < sorted.length; left += 1) {
    for (let middle = left; middle < sorted.length; middle += 1) {
      for (let right = middle; right < sorted.length; right += 1) {
        assert.ok(
          engineModule.compareFractions(sorted[left], sorted[right]) <= 0,
        );
      }
    }
  }
});

test("fracciones: rechaza denominador cero y numerador fuera del dominio", () => {
  const invalid = [
    activity("fraction-lab", {
      left: { numerator: 1, denominator: 0 },
      right: { numerator: 1, denominator: 2 },
    }),
    activity("fraction-lab", {
      left: { numerator: 5, denominator: 2 },
      right: { numerator: 1, denominator: 2 },
    }),
  ];

  for (const fixture of invalid) {
    const result = engine.prepare(fixture);
    assert.equal(result.ok, false);
    assert.equal(result.code, "invalid_activity");
    assert.ok(result.errors.some(({ code }) => code === "range" || code === "fraction_domain"));
  }
});

test("fracciones: una actividad válida no se convierte en puntuación de aprendizaje", () => {
  const result = engine.evaluate(
    fixtures["fraction-lab"],
    { prediction: "=" },
  );
  assert.equal(result.ok, true);
  assert.equal(result.result.correct, false);
  assert.equal(result.result.relation, "<");
  assert.equal(result.result.isLearningScore, false);
  assert.match(result.result.explanation, /3×3 < 2×5/);
});

test("assessment: calcula puntuación ponderada y respuestas pendientes sin nota oficial", () => {
  const fixture = activity("assessment", {
    questions: [
      {
        id: "q1",
        prompt: "Pregunta uno",
        options: ["A", "B"],
        answer: 0,
        points: 2,
      },
      {
        id: "q2",
        prompt: "Pregunta dos",
        options: ["C", "D"],
        answer: 1,
        points: 3,
      },
    ],
  });
  const result = engine.evaluate(fixture, {
    answers: [{ questionId: "q1", optionIndex: 0 }],
  });

  assert.equal(result.ok, true);
  assert.equal(result.result.score, 2);
  assert.equal(result.result.maxScore, 5);
  assert.equal(result.result.proportion, 0.4);
  assert.equal(result.result.answeredCount, 1);
  assert.deepEqual(result.result.missingQuestionIds, ["q2"]);
  assert.equal(result.result.isOfficialGrade, false);
});

test("assessment: rechaza clave fuera de opciones y respuestas duplicadas", () => {
  const invalidActivity = activity("assessment", {
    questions: [
      {
        id: "q1",
        prompt: "Pregunta",
        options: ["A", "B"],
        answer: 2,
        points: 1,
      },
    ],
  });
  assert.equal(engine.prepare(invalidActivity).ok, false);

  const invalidResponse = engine.evaluate(fixtures.assessment, {
    answers: [
      { questionId: "q1", optionIndex: 0 },
      { questionId: "q1", optionIndex: 1 },
    ],
  });
  assert.equal(invalidResponse.ok, false);
  assert.equal(invalidResponse.code, "invalid_response");
});

test("geometría exige dimensiones pertinentes y respuestas ajenas son inválidas", () => {
  assert.equal(
    engine.prepare(
      activity("geometry", {
        shape: "rectangle",
        question: "area",
        width: 4,
      }),
    ).ok,
    false,
  );
  assert.equal(
    engine.prepare(
      activity("geometry", {
        shape: "triangle",
        question: "area",
        height: 3,
      }),
    ).ok,
    false,
  );

  assert.equal(
    engine.evaluate(fixtures.matching, {
      matches: [
        { left: "1/2", right: "0.5" },
        { left: "externo", right: "0.25" },
      ],
    }).code,
    "invalid_response",
  );
  assert.equal(
    engine.evaluate(fixtures.ordering, {
      order: ["Inicio", "Práctica", "externo"],
    }).code,
    "invalid_response",
  );
  assert.equal(
    engine.evaluate(fixtures.diagram, {
      labels: [
        { id: "n1", label: "numerador" },
        { id: "externo", label: "denominador" },
      ],
    }).code,
    "invalid_response",
  );
});

test("cloze: tokeniza espacios numerados y compara sin distinguir mayúsculas por defecto", () => {
  const tokens = engineModule.tokenizeCloze("A {{1}} y B {{2}}.");
  assert.deepEqual(tokens, [
    { kind: "text", text: "A " },
    { kind: "blank", index: 1 },
    { kind: "text", text: " y B " },
    { kind: "blank", index: 2 },
    { kind: "text", text: "." },
  ]);

  const result = engine.evaluate(fixtures.cloze, {
    answers: ["NUMERADOR", "Denominador"],
  });
  assert.equal(result.ok, true);
  assert.equal(result.result.correct, true);
  assert.equal(result.result.correctCount, 2);
});

test("rechaza tipos desconocidos, parámetros mal tipados y respuestas inválidas", () => {
  const cases = [
    [
      { type: "unknown", parameters: {} },
      "unknown_activity_type",
    ],
    [
      activity("matching", { pairs: [{ left: "a", right: "1" }] }),
      "invalid_activity",
    ],
    [
      activity("ordering", { items: ["a", "a"] }),
      "invalid_activity",
    ],
    [
      activity("number-line", {
        min: 0,
        max: 10,
        step: 3,
        target: 5,
      }),
      "invalid_activity",
    ],
  ];

  for (const [input, code] of cases) {
    const result = engine.prepare(input);
    assert.equal(result.ok, false);
    assert.equal(result.code, code);
    assert.ok(Array.isArray(result.errors));
  }

  assert.equal(
    engine.evaluate(fixtures["fraction-lab"], { prediction: "?" }).ok,
    false,
  );
  assert.equal(
    engine.evaluate(fixtures.charts, { label: "Verde" }).code,
    "invalid_response",
  );
});

test("rechaza URLs, marcado y contenido externo en texto del agente", () => {
  const unsafeInputs = [
    {
      ...fixtures["number-line"],
      title: '<img src="x" onerror="alert(1)">',
    },
    {
      ...fixtures["number-line"],
      instructions: "Consulta https://example.com/actividad.",
    },
    {
      ...fixtures["ordering"],
      parameters: { items: ["Seguro", "javascript:alert(1)"] },
    },
  ];

  for (const input of unsafeInputs) {
    const result = engine.prepare(input);
    assert.equal(result.ok, false);
    assert.equal(result.code, "invalid_activity");
    assert.ok(result.errors.some(({ code }) => code === "unsafe_text"));
  }
});

test("la salida HTML escapa todo el texto y es determinista", () => {
  const input = {
    ...fixtures["number-line"],
    title: "Fracciones & decimales",
  };
  const first = engineModule.renderActivityHtml(input);
  const second = engineModule.renderActivityHtml(input);

  assert.equal(first.ok, true);
  assert.equal(first.html, second.html);
  assert.match(first.html, /Fracciones &amp; decimales/);
  assert.doesNotMatch(first.html, /<script/i);
  assert.doesNotMatch(first.html, /https?:/i);
  assert.equal(
    engineModule.escapeHtml('<b onmouseover="x">&"'),
    "&lt;b onmouseover=&quot;x&quot;&gt;&amp;&quot;",
  );
});

test("el motor y sus renderers no contienen red ni scripts libres", () => {
  assert.doesNotMatch(source, /\bfetch\s*\(/);
  assert.doesNotMatch(source, /\bXMLHttpRequest\b/);
  assert.doesNotMatch(source, /\bWebSocket\b/);
  assert.doesNotMatch(source, /\b(?:https?|ftp):\/\//);
  assert.doesNotMatch(source, /<script/i);
  assert.doesNotMatch(source, /\beval\s*\(/);
  assert.doesNotMatch(source, /\bnew\s+Function\b/);

  for (const fixture of Object.values(fixtures)) {
    const result = engine.render(fixture);
    assert.equal(result.ok, true);
    assert.equal(result.structure.accessibility.networkRequired, false);
  }
});

test("el registro no muta la actividad de entrada", () => {
  const input = structuredClone(fixtures.ordering);
  const before = structuredClone(input);
  const prepared = engine.prepare(input);
  assert.equal(prepared.ok, true);
  assert.deepEqual(input, before);

  const rendered = engine.render(input);
  const printable = engine.printable(input);
  assert.equal(rendered.ok, true);
  assert.equal(printable.ok, true);
  assert.deepEqual(input, before);
});
