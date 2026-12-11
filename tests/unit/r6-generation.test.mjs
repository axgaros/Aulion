import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import * as core from "../../panel/js/core.js";
import * as engineModule from "../../panel/js/activity-engine.js";

const proposal = JSON.parse(
  await readFile(
    new URL("../../examples/proposal-syn-f5-frac-001.json", import.meta.url),
    "utf8",
  ),
);
const curriculum = JSON.parse(
  await readFile(
    new URL("../../panel/knowledge/curriculum.json", import.meta.url),
    "utf8",
  ),
);
const reference = curriculum.references[0];
const engine = engineModule.createActivityEngine();

function context(overrides = {}) {
  return {
    requestId: proposal.requestId,
    contextId: "R6-CONTEXT-001",
    workflow: "lesson_activity",
    topic: "Fracciones equivalentes",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel", "proyector"],
    preferences: [],
    reference: { id: reference.id },
    includeActivity: true,
    revision: "r0",
    ...overrides,
  };
}

function candidate(mutator = () => {}) {
  const next = structuredClone(proposal);
  mutator(next);
  return next;
}

function codes(validation) {
  return new Set(validation.errors.map(({ code }) => code));
}

function warnings(validation) {
  return new Set(validation.warnings.map(({ code }) => code));
}

test("D0 con fracciones conserva compatibilidad y no exige cambios", () => {
  const result = core.validateProposal(candidate(), context());
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("una clase sin actividad usa un segmento y cero preguntas", () => {
  const classContext = context({
    durationMinutes: 20,
    includeActivity: false,
    reference: null,
  });
  const lesson = candidate((next) => {
    next.includeActivity = false;
    next.referenceId = null;
    next.alignmentStatus = "unverified_requires_review";
    next.segments = [
      {
        label: "Secuencia de clase",
        minutes: 20,
        instruction:
          "Presentar el propósito, modelar un ejemplo y cerrar con una síntesis colectiva.",
        resource: "pizarrón",
      },
    ];
    next.questions = [];
    delete next.componentType;
    delete next.componentParameters;
  });

  const result = core.validateProposal(lesson, classContext);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(warnings(result).has("alignment_requires_review"), true);
});

test("includeActivity=false rechaza preguntas o componente interactivo", () => {
  const classContext = context({ includeActivity: false });
  const withQuestions = candidate((next) => {
    next.includeActivity = false;
  });
  const withComponent = candidate((next) => {
    next.includeActivity = false;
    next.questions = [];
    next.componentType = "fraction-lab";
    next.componentParameters = {
      left: { numerator: 1, denominator: 2 },
      right: { numerator: 2, denominator: 4 },
    };
  });

  assert.equal(
    codes(core.validateProposal(withQuestions, classContext)).has(
      "activity_not_requested",
    ),
    true,
  );
  assert.equal(
    codes(core.validateProposal(withComponent, classContext)).has(
      "activity_not_requested",
    ),
    true,
  );
});

test("una actividad abierta puede tener un segmento y cero preguntas", () => {
  const openContext = context({
    durationMinutes: 15,
    reference: null,
  });
  const openActivity = candidate((next) => {
    next.referenceId = null;
    next.alignmentStatus = "unverified_requires_review";
    next.segments = [
      {
        label: "Exploración",
        minutes: 15,
        instruction:
          "Plantear una pregunta abierta, dar tiempo de exploración y recoger explicaciones.",
        resource: "cuaderno",
      },
    ];
    next.questions = [];
    delete next.componentType;
    delete next.componentParameters;
  });

  const result = core.validateProposal(openActivity, openContext);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
});

test("acepta componentType y componentParameters de una familia interna", () => {
  const typed = candidate((next) => {
    next.questions = [];
    next.segments = next.segments.slice(0, 1);
    next.segments[0].minutes = 30;
    next.componentType = "fraction-lab";
    next.componentParameters = {
      left: { numerator: 3, denominator: 5 },
      right: { numerator: 2, denominator: 3 },
    };
  });

  const result = core.validateProposal(typed, context());
  assert.equal(result.valid, true, JSON.stringify(result.errors));

  const legacyNested = candidate((next) => {
    next.questions = [];
    next.componentType = "fraction-lab";
    next.componentParameters = undefined;
    next.component = {
      type: "fraction-lab",
      parameters: {
        left: { numerator: 1, denominator: 2 },
        right: { numerator: 1, denominator: 2 },
      },
    };
  });
  assert.equal(
    core.validateProposal(legacyNested, context()).valid,
    true,
  );

  const unknown = candidate((next) => {
    next.questions = [];
    next.componentType = "Free HTML";
    next.componentParameters = {};
  });
  assert.equal(
    codes(core.validateProposal(unknown, context())).has(
      "component_type_invalid",
    ),
    true,
  );
});

test("sin referencia oficial permite generar con alineación no verificada", () => {
  const unverifiedContext = context({ reference: null });
  const valid = candidate((next) => {
    next.referenceId = null;
    next.alignmentStatus = "unverified_requires_review";
  });
  const falselyVerified = candidate((next) => {
    next.referenceId = null;
    next.alignmentStatus = "verified";
  });
  const inventedReference = candidate((next) => {
    next.referenceId = "referencia-inventada";
    next.alignmentStatus = "unverified_requires_review";
  });

  const result = core.validateProposal(valid, unverifiedContext);
  assert.equal(result.valid, true);
  assert.equal(warnings(result).has("alignment_requires_review"), true);
  assert.equal(
    codes(core.validateProposal(falselyVerified, unverifiedContext)).has(
      "reference_unknown",
    ),
    true,
  );
  assert.equal(
    codes(core.validateProposal(inventedReference, unverifiedContext)).has(
      "reference_unknown",
    ),
    true,
  );
});

test("workflow de refuerzo y evaluación acepta kinds específicos", () => {
  for (const [workflow, kind] of [
    ["reinforcement", "reinforcement"],
    ["reinforce", "reinforcement"],
    ["evaluation", "evaluation"],
    ["evaluate", "evaluation"],
  ]) {
    const workflowContext = context({
      workflow,
      durationMinutes: 20,
      reference: null,
    });
    const result = core.validateProposal(
      candidate((next) => {
        next.kind = kind;
        next.referenceId = null;
        next.alignmentStatus = "unverified_requires_review";
        next.segments = [
          {
            label: "Práctica focalizada",
            minutes: 20,
            instruction:
              "Presentar ejemplos vinculados a la necesidad observada y revisar el cierre.",
            resource: "pizarrón",
          },
        ];
        next.questions = [];
      }),
      workflowContext,
    );
    assert.equal(result.valid, true, `${workflow}: ${JSON.stringify(result.errors)}`);
  }
});

test("kind genérico se conserva por compatibilidad pero produce advertencia", () => {
  const result = core.validateProposal(
    candidate((next) => {
      next.kind = "lesson_activity";
    }),
    context({ workflow: "evaluation" }),
  );
  assert.equal(result.valid, true);
  assert.equal(warnings(result).has("generic_kind_for_workflow"), true);
});

test("workflow rechaza combinations incoherentes", () => {
  const result = core.validateProposal(
    candidate((next) => {
      next.kind = "reinforcement";
    }),
    context({ workflow: "evaluation" }),
  );
  assert.equal(result.valid, false);
  assert.equal(codes(result).has("workflow_kind_mismatch"), true);
});

test("rúbricas, cotejo y claves validan criterios deterministas", () => {
  const rubric = {
    mode: "rubric",
    criteria: [
      {
        id: "procedure",
        label: "Procedimiento",
        levels: [
          { label: "Inicial", points: 0 },
          { label: "En proceso", points: 1 },
          { label: "Logrado", points: 2 },
        ],
      },
    ],
  };
  const checklist = {
    mode: "checklist",
    criteria: [
      { id: "name", label: "Escribe el título", required: true },
      { id: "steps", label: "Incluye pasos", required: true },
    ],
  };
  const key = {
    mode: "answer_key",
    criteria: [
      { id: "q1", label: "Multiplicación 1", expected: "12", points: 2 },
    ],
  };

  assert.equal(core.validateEvaluationPlan(rubric).valid, true);
  assert.equal(core.validateEvaluationPlan(rubric).maxPoints, 2);
  assert.equal(core.validateEvaluationPlan(checklist).valid, true);
  assert.equal(core.validateEvaluationPlan(key).valid, true);
  assert.equal(core.validateEvaluationPlan(key).maxPoints, 2);

  const invalid = structuredClone(rubric);
  invalid.criteria[0].levels[2].points = 0;
  assert.equal(core.validateEvaluationPlan(invalid).valid, false);
});

test("evaluationPlan puede acompañar la propuesta sin imponer preguntas", () => {
  const classContext = context({
    workflow: "evaluation",
    durationMinutes: 20,
    reference: null,
  });
  const evaluated = candidate((next) => {
    next.kind = "evaluation";
    next.referenceId = null;
    next.alignmentStatus = "unverified_requires_review";
    next.segments = [
      {
        label: "Observación de desempeño",
        minutes: 20,
        instruction:
          "Presentar una tarea auténtica y registrar evidencia observable por criterio.",
        resource: "cuaderno",
      },
    ];
    next.questions = [];
    next.evaluationPlan = {
      mode: "checklist",
      criteria: [
        { id: "objective", label: "Cumple el propósito", required: true },
      ],
    };
  });

  const result = core.validateProposal(evaluated, classContext);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
});

test("límites de estructura conservan el techo y eliminan mínimos artificiales", () => {
  const none = candidate((next) => {
    next.segments = [];
  });
  const tooManySegments = candidate((next) => {
    while (next.segments.length < 7) {
      next.segments.push(structuredClone(next.segments[0]));
    }
  });
  const tooManyQuestions = candidate((next) => {
    while (next.questions.length < 6) {
      next.questions.push(structuredClone(next.questions[0]));
    }
  });

  assert.equal(core.validateProposal(none, context()).valid, false);
  assert.equal(core.validateProposal(tooManySegments, context()).valid, false);
  assert.equal(core.validateProposal(tooManyQuestions, context()).valid, false);
});

test("matemáticas parametrizadas son deterministas y tienen clave verificable", () => {
  const parameters = {
    operation: "multiplication",
    questionCount: 5,
    minOperand: 2,
    maxOperand: 9,
    pointsPerQuestion: 2,
    seed: "r6-multiplicaciones",
  };
  const first = engineModule.buildParameterizedMathActivity(parameters);
  const second = engineModule.buildParameterizedMathActivity(parameters);

  assert.equal(first.ok, true, JSON.stringify(first.errors));
  assert.deepEqual(first, second);
  assert.equal(first.activity.type, "assessment");
  assert.equal(first.answerKey.length, 5);
  assert.equal(first.totalPoints, 10);

  const responses = first.answerKey.map(({ questionId, correctIndex }) => ({
    questionId,
    optionIndex: correctIndex,
  }));
  const correct = engine.evaluate(first.activity, { answers: responses });
  assert.equal(correct.ok, true);
  assert.equal(correct.result.score, 10);

  const wrongResponses = responses.map((response, index) => {
    if (index !== 0) return response;
    const question = first.activity.parameters.questions[0];
    return {
      questionId: response.questionId,
      optionIndex:
        response.optionIndex === 0 ? 1 : 0,
    };
  });
  const wrong = engine.evaluate(first.activity, { answers: wrongResponses });
  assert.equal(wrong.ok, true);
  assert.ok(wrong.result.score < 10);
});

test("generación parametrizada rechaza rangos imposibles", () => {
  const result = engineModule.buildParameterizedMathActivity({
    operation: "division",
    minOperand: 0,
    maxOperand: 0,
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, "invalid_activity");
  assert.ok(result.errors.some(({ code }) => code === "division_by_zero"));
});

test("diagrama y línea del tiempo conservan familias internas evaluables", () => {
  const diagram = {
    type: "diagram",
    title: "Ciclo del agua",
    goal: "Etiquetar procesos.",
    instructions: "Completa las etiquetas.",
    parameters: {
      nodes: [
        { id: "n1", prompt: "Agua en la atmósfera", answer: "vapor" },
        { id: "n2", prompt: "Agua que cae", answer: "lluvia" },
      ],
      links: [{ from: "n1", to: "n2", label: "condensación" }],
    },
  };
  const timeline = {
    type: "timeline",
    title: "Proceso histórico",
    goal: "Ordenar hechos.",
    instructions: "Ordena los hechos.",
    parameters: {
      events: [
        { label: "Inicio", date: "1900" },
        { label: "Consolidación", date: "1950" },
      ],
    },
  };

  assert.equal(engine.prepare(diagram).ok, true);
  assert.equal(engine.prepare(timeline).ok, true);
  assert.equal(
    engine.evaluate(diagram, {
      labels: [
        { id: "n1", label: "vapor" },
        { id: "n2", label: "lluvia" },
      ],
    }).result.correct,
    true,
  );
  assert.equal(
    engine.evaluate(timeline, {
      order: ["Inicio", "Consolidación"],
    }).result.correct,
    true,
  );
});
