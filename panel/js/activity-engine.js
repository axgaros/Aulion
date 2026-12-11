/*
 * Aulion activity engine
 *
 * The agent supplies JSON-like parameters. This module owns normalization,
 * structural validation, deterministic rendering, objective evaluation, reset
 * state and printable data. It never evaluates agent-authored JavaScript and
 * never reads or writes the network.
 */

const SCHEMA_VERSION = 1;
const MAX_DIAGNOSTICS = 40;
const MAX_SAFE_NODES = 5000;

const ACTIVITY_TYPE_NAMES = Object.freeze([
  "fraction-lab",
  "number-line",
  "geometry",
  "charts",
  "matching",
  "classification",
  "timeline",
  "ordering",
  "cloze",
  "assessment",
  "diagram",
  "flashcards",
]);

const TYPE_TOKEN = /^[a-z][a-z0-9-]{1,39}$/;
const UNSAFE_TEXT_PATTERNS = Object.freeze([
  /<\/?[a-z][^>]*>/i,
  /<!--|<!doctype|<!\[cdata\[|\?>/i,
  /\b(?:https?|ftp|data|file|javascript|vbscript|mailto):/i,
  /(?:^|[\s"'(])(?:www\.|\/\/)[^\s]+/i,
  /\b(?:[a-z0-9-]+\.)+(?:com|org|net|mx|edu|gov|io|dev)(?:\/[^\s]*)?\b/i,
  /\bon[a-z]+\s*=/i,
  /\b(?:eval|fetch|xmlhttprequest|websocket)\s*\(/i,
  /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);/i,
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonemptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function addIssue(errors, field, code, message) {
  if (errors.length >= MAX_DIAGNOSTICS) return;
  errors.push({
    field,
    code,
    message: String(message).slice(0, 300),
  });
}

function unsafeTextReason(value) {
  for (const pattern of UNSAFE_TEXT_PATTERNS) {
    if (pattern.test(value)) {
      return "markup_or_external_content";
    }
  }
  return null;
}

function readText(
  value,
  field,
  errors,
  {
    min = 1,
    max = 300,
    fallback,
    allowEmpty = false,
    unsafe = true,
  } = {},
) {
  if (value === undefined || value === null) {
    if (fallback !== undefined) return fallback;
    if (allowEmpty) return "";
    addIssue(errors, field, "required", "El campo es obligatorio.");
    return "";
  }

  if (typeof value !== "string") {
    addIssue(errors, field, "type", "El campo debe ser texto.");
    return fallback ?? "";
  }

  const normalized = value.trim();

  if (allowEmpty && normalized.length === 0) {
    return "";
  }

  if (normalized.length < min) {
    addIssue(
      errors,
      field,
      min === 1 ? "required" : "too_short",
      min === 1
        ? "El campo no puede estar vacío."
        : `El campo debe tener al menos ${min} caracteres.`,
    );
  }

  if (normalized.length > max) {
    addIssue(
      errors,
      field,
      "too_long",
      `El campo no puede superar ${max} caracteres.`,
    );
  }

  if (unsafe && unsafeTextReason(normalized)) {
    addIssue(
      errors,
      field,
      "unsafe_text",
      "El texto no puede incluir marcado, scripts, entidades ni URLs.",
    );
  }

  return normalized;
}

function readInteger(
  value,
  field,
  errors,
  { min = -Number.MAX_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER, fallback } = {},
) {
  if (value === undefined || value === null) {
    if (fallback !== undefined) return fallback;
    addIssue(errors, field, "required", "El campo es obligatorio.");
    return 0;
  }

  if (!Number.isInteger(value)) {
    addIssue(errors, field, "integer", "El campo debe ser un entero.");
    return fallback ?? 0;
  }

  if (value < min || value > max) {
    addIssue(
      errors,
      field,
      "range",
      `El campo debe estar entre ${min} y ${max}.`,
    );
  }

  return value;
}

function readBoolean(value, field, errors, fallback) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") {
    addIssue(errors, field, "boolean", "El campo debe ser booleano.");
    return fallback;
  }
  return value;
}

function readEnum(value, field, errors, allowed, fallback) {
  if (value === undefined || value === null) return fallback;
  if (!allowed.includes(value)) {
    addIssue(
      errors,
      field,
      "enum",
      `El campo debe ser uno de: ${allowed.join(", ")}.`,
    );
    return fallback;
  }
  return value;
}

function readArray(
  value,
  field,
  errors,
  { min = 0, max = 100, fallback = [] } = {},
) {
  if (value === undefined || value === null) {
    if (min === 0) return fallback;
    addIssue(errors, field, "required", "La colección es obligatoria.");
    return fallback;
  }

  if (!Array.isArray(value)) {
    addIssue(errors, field, "array", "El campo debe ser una lista.");
    return fallback;
  }

  if (value.length < min || value.length > max) {
    addIssue(
      errors,
      field,
      "length",
      `La lista debe contener entre ${min} y ${max} elementos.`,
    );
  }

  return value;
}

function ensureRecord(value, field, errors) {
  if (!isRecord(value)) {
    addIssue(errors, field, "record", "El campo debe ser un objeto.");
    return {};
  }
  return value;
}

function hasDuplicates(values) {
  return new Set(values).size !== values.length;
}

function hasSameMembers(values, expected) {
  return (
    values.length === expected.length &&
    new Set(values).size === values.length &&
    values.every((value) => expected.includes(value))
  );
}

function compareCodePoints(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function hashText(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicOrder(items, salt, selector = (item) => String(item)) {
  return items
    .map((item, index) => ({
      item,
      index,
      rank: hashText(`${salt}:${selector(item)}`),
    }))
    .sort(
      (left, right) =>
        left.rank - right.rank ||
        compareCodePoints(selector(left.item), selector(right.item)) ||
        left.index - right.index,
    )
    .map(({ item }) => item);
}

function gcd(left, right) {
  let a = Math.abs(left);
  let b = Math.abs(right);
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a || 1;
}

function reduceFraction(fraction) {
  const divisor = gcd(fraction.numerator, fraction.denominator);
  return {
    numerator: fraction.numerator / divisor,
    denominator: fraction.denominator / divisor,
  };
}

function compareFractions(left, right) {
  const difference =
    left.numerator * right.denominator -
    right.numerator * left.denominator;
  if (difference === 0) return 0;
  return difference < 0 ? -1 : 1;
}

function relationSymbol(comparison) {
  if (comparison === 0) return "=";
  return comparison < 0 ? "<" : ">";
}

function relationText(comparison) {
  if (comparison === 0) return "las fracciones son equivalentes";
  return comparison < 0
    ? "la primera fracción es menor"
    : "la primera fracción es mayor";
}

function formatFraction(fraction) {
  return `${fraction.numerator}/${fraction.denominator}`;
}

function normalizeFraction(value, field, errors, { max = 12 } = {}) {
  const record = ensureRecord(value, field, errors);
  const numerator = readInteger(record.numerator, `${field}.numerator`, errors, {
    min: 0,
    max,
  });
  const denominator = readInteger(
    record.denominator,
    `${field}.denominator`,
    errors,
    { min: 1, max },
  );

  if (denominator === 0) {
    addIssue(
      errors,
      `${field}.denominator`,
      "zero_denominator",
      "El denominador debe ser mayor que cero.",
    );
  } else if (numerator > denominator) {
    addIssue(
      errors,
      `${field}.numerator`,
      "fraction_domain",
      "El numerador debe estar entre 0 y el denominador.",
    );
  }

  return { numerator, denominator };
}

function fractionBar(fraction, { blank = false } = {}) {
  return {
    label: formatFraction(fraction),
    numerator: fraction.numerator,
    denominator: fraction.denominator,
    segments: Array.from(
      { length: fraction.denominator },
      (_, index) => !blank && index < fraction.numerator,
    ),
  };
}

function activityView(type, activity, blocks, accessibilitySummary) {
  return {
    schemaVersion: SCHEMA_VERSION,
    kind: "activity-view",
    type,
    title: activity.title,
    goal: activity.goal,
    instructions: activity.instructions,
    blocks,
    accessibility: {
      language: "es-MX",
      summary: accessibilitySummary,
      keyboardOperable: true,
      networkRequired: false,
    },
  };
}

function printableView(type, activity, blocks) {
  return {
    schemaVersion: SCHEMA_VERSION,
    kind: "printable-activity",
    type,
    title: activity.title,
    goal: activity.goal,
    instructions: activity.instructions,
    blocks,
    containsAnswerKey: false,
    networkRequired: false,
  };
}

function invalidResponse(errors) {
  return {
    ok: false,
    code: "invalid_response",
    errors,
  };
}

function invalidActivity(errors) {
  return {
    ok: false,
    code: "invalid_activity",
    errors,
  };
}

function readResponse(value, errors) {
  return ensureRecord(value, "response", errors);
}

function validateCanonicalActivity(typeDefinition, activity) {
  const errors = [];

  if (!isRecord(activity)) {
    addIssue(errors, "activity", "record", "La actividad debe ser un objeto.");
    return invalidActivity(errors);
  }

  if (activity.type !== typeDefinition.type) {
    addIssue(
      errors,
      "type",
      "type_mismatch",
      `La actividad debe ser de tipo ${typeDefinition.type}.`,
    );
  }

  readText(activity.title, "title", errors, { max: 120 });
  readText(activity.goal, "goal", errors, { max: 500 });
  readText(activity.instructions, "instructions", errors, { max: 1000 });

  const parameters = ensureRecord(activity.parameters, "parameters", errors);
  const normalized = typeDefinition.normalize(parameters, errors);

  if (errors.length > 0) return invalidActivity(errors);
  return { ok: true, value: normalized, errors: [] };
}

function defineActivityType(definition) {
  return Object.freeze({
    ...definition,
    implemented: definition.implemented === true,
  });
}

function builtinActivityType(definition) {
  const typeDefinition = defineActivityType({
    ...definition,
    implemented: true,
  });

  return Object.freeze({
    ...typeDefinition,
    validate(activity) {
      return validateCanonicalActivity(typeDefinition, activity);
    },
  });
}

function normalizeFractionLab(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const left = normalizeFraction(record.left, "parameters.left", errors);
  const right = normalizeFraction(record.right, "parameters.right", errors);
  const prompt = readText(record.prompt, "parameters.prompt", errors, {
    max: 240,
    fallback: "¿Qué relación hay entre las dos fracciones?",
  });
  return { left, right, prompt };
}

const fractionLab = builtinActivityType({
  type: "fraction-lab",
  label: "Laboratorio de fracciones",
  goal: "Comparar fracciones mediante representaciones y productos cruzados.",
  instructions:
    "Predice la relación, observa las barras y comprueba con productos cruzados. Explica después cómo lo sabes.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        left: { kind: "fraction", range: "0..12 / 1..12" },
        right: { kind: "fraction", range: "0..12 / 1..12" },
        prompt: { kind: "text", max: 240, required: false },
      },
    },
  },
  normalize: normalizeFractionLab,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const prediction = readEnum(
      record.prediction,
      "response.prediction",
      errors,
      ["<", "=", ">"],
    );
    if (errors.length > 0) return invalidResponse(errors);

    const comparison = compareFractions(
      activity.parameters.left,
      activity.parameters.right,
    );
    const relation = relationSymbol(comparison);

    return {
      ok: true,
      result: {
        kind: "fraction-lab-evaluation",
        prediction,
        relation,
        correct: prediction === relation,
        left: formatFraction(activity.parameters.left),
        right: formatFraction(activity.parameters.right),
        leftReduced: formatFraction(reduceFraction(activity.parameters.left)),
        rightReduced: formatFraction(reduceFraction(activity.parameters.right)),
        explanation: `Por productos cruzados: ${activity.parameters.left.numerator}×${activity.parameters.right.denominator} ${relation} ${activity.parameters.right.numerator}×${activity.parameters.left.denominator}; ${relationText(comparison)}.`,
        asksForExplanation: true,
        isLearningScore: false,
      },
    };
  },
  render(activity) {
    const parameters = activity.parameters;
    return activityView(
      "fraction-lab",
      activity,
      [
        {
          kind: "fraction-bars",
          prompt: parameters.prompt,
          left: fractionBar(parameters.left),
          right: fractionBar(parameters.right),
        },
        {
          kind: "prediction",
          options: ["<", "=", ">"],
          resultHiddenUntilEvaluation: true,
        },
      ],
      "Compara dos barras divididas en partes iguales; la relación también se expresa en texto.",
    );
  },
  reset() {
    return { prediction: null, evaluated: false };
  },
  printable(activity) {
    return printableView("fraction-lab", activity, [
      {
        kind: "fraction-bars-worksheet",
        left: fractionBar(activity.parameters.left, { blank: true }),
        right: fractionBar(activity.parameters.right, { blank: true }),
        responseLine: "Relación: ______   Justificación: ______________________________",
      },
    ]);
  },
});

function normalizeNumberLine(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const min = readInteger(record.min, "parameters.min", errors, {
    min: -1000,
    max: 1000,
  });
  const max = readInteger(record.max, "parameters.max", errors, {
    min: -1000,
    max: 1000,
  });
  const step = readInteger(record.step, "parameters.step", errors, {
    min: 1,
    max: 1000,
  });
  const target = readInteger(record.target, "parameters.target", errors, {
    min: -1000,
    max: 1000,
  });
  const prompt = readText(record.prompt, "parameters.prompt", errors, {
    max: 240,
    fallback: "Ubica el valor indicado en la recta numérica.",
  });

  if (max <= min) {
    addIssue(
      errors,
      "parameters.max",
      "interval",
      "El máximo debe ser mayor que el mínimo.",
    );
  }

  if (step > 0 && max > min) {
    if ((max - min) / step > 30) {
      addIssue(
        errors,
        "parameters.step",
        "too_many_ticks",
        "La recta puede mostrar como máximo 31 marcas.",
      );
    }
    if ((max - min) % step !== 0) {
      addIssue(
        errors,
        "parameters.step",
        "unaligned_interval",
        "El paso debe dividir exactamente el intervalo.",
      );
    }
    if (target < min || target > max) {
      addIssue(
        errors,
        "parameters.target",
        "out_of_range",
        "El valor debe pertenecer al intervalo.",
      );
    } else if ((target - min) % step !== 0) {
      addIssue(
        errors,
        "parameters.target",
        "not_on_tick",
        "El valor debe coincidir con una marca de la recta.",
      );
    }
  }

  return { min, max, step, target, prompt };
}

const numberLine = builtinActivityType({
  type: "number-line",
  label: "Recta numérica",
  goal: "Representar y localizar valores en una recta graduada.",
  instructions:
    "Lee las marcas de la recta, escribe el valor solicitado y comprueba su posición.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        min: { kind: "integer" },
        max: { kind: "integer" },
        step: { kind: "integer", min: 1 },
        target: { kind: "integer" },
        prompt: { kind: "text", max: 240, required: false },
      },
    },
  },
  normalize: normalizeNumberLine,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const value = readInteger(record.value, "response.value", errors, {
      min: activity.parameters.min,
      max: activity.parameters.max,
    });
    if (errors.length > 0) return invalidResponse(errors);

    return {
      ok: true,
      result: {
        kind: "number-line-evaluation",
        value,
        expected: activity.parameters.target,
        correct: value === activity.parameters.target,
        position:
          (activity.parameters.target - activity.parameters.min) /
          activity.parameters.step,
      },
    };
  },
  render(activity) {
    const { min, max, step, target, prompt } = activity.parameters;
    const ticks = [];
    for (let value = min; value <= max; value += step) {
      ticks.push(value);
    }
    return activityView(
      "number-line",
      activity,
      [
        {
          kind: "number-line",
          prompt,
          min,
          max,
          step,
          target,
          ticks,
          direction: "left-to-right",
        },
        { kind: "short-answer", input: "integer", answerHidden: true },
      ],
      "Recta horizontal con marcas equidistantes; usa también las etiquetas numéricas.",
    );
  },
  reset() {
    return { value: null, evaluated: false };
  },
  printable(activity) {
    const { min, max, step, target, prompt } = activity.parameters;
    return printableView("number-line", activity, [
      {
        kind: "number-line-worksheet",
        prompt,
        min,
        max,
        step,
        target,
        responseLine: "Valor: __________",
      },
    ]);
  },
});

function normalizeGeometry(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const shape = readEnum(
    record.shape,
    "parameters.shape",
    errors,
    ["rectangle", "square", "triangle"],
    "rectangle",
  );
  const question = readEnum(
    record.question,
    "parameters.question",
    errors,
    ["area", "perimeter"],
    "area",
  );
  const unit = readText(record.unit, "parameters.unit", errors, {
    max: 12,
    fallback: "u",
  });
  const width =
    shape === "triangle"
      ? readInteger(record.width, "parameters.width", errors, {
          min: 1,
          max: 1000,
          fallback: 1,
        })
      : readInteger(record.width, "parameters.width", errors, {
          min: 1,
          max: 1000,
        });
  const height = readInteger(record.height, "parameters.height", errors, {
    min: 1,
    max: 1000,
    fallback: shape === "square" ? width : undefined,
  });
  const base =
    shape === "triangle"
      ? readInteger(record.base ?? record.width, "parameters.base", errors, {
          min: 1,
          max: 1000,
        })
      : readInteger(record.base, "parameters.base", errors, {
          min: 1,
          max: 1000,
          fallback: 1,
        });
  if (shape === "square" && height !== width) {
    addIssue(
      errors,
      "parameters.height",
      "square_side_mismatch",
      "Un cuadrado debe tener lados iguales.",
    );
  }
  if (shape === "triangle" && question === "perimeter") {
    addIssue(
      errors,
      "parameters.question",
      "unsupported_measure",
      "El triángulo requiere todas sus longitudes para medir perímetro.",
    );
  }

  return {
    shape,
    question,
    width,
    height,
    base,
    unit,
  };
}

function geometryMeasure(parameters) {
  if (parameters.shape === "triangle") {
    return (parameters.base * parameters.height) / 2;
  }
  if (parameters.question === "perimeter") {
    return 2 * (parameters.width + parameters.height);
  }
  return parameters.width * parameters.height;
}

const geometry = builtinActivityType({
  type: "geometry",
  label: "Geometría",
  goal: "Calcular una medida geométrica a partir de dimensiones dadas.",
  instructions:
    "Identifica las dimensiones, realiza el cálculo y expresa el resultado con su unidad.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        shape: { kind: "enum", values: ["rectangle", "square", "triangle"] },
        question: { kind: "enum", values: ["area", "perimeter"] },
        width: { kind: "integer", min: 1 },
        height: { kind: "integer", min: 1 },
        base: { kind: "integer", min: 1 },
        unit: { kind: "text", max: 12, required: false },
      },
    },
  },
  normalize: normalizeGeometry,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const answer = record.answer;
    if (typeof answer !== "number" || !Number.isFinite(answer)) {
      addIssue(
        errors,
        "response.answer",
        "number",
        "La respuesta debe ser un número finito.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    const expected = geometryMeasure(activity.parameters);
    return {
      ok: true,
      result: {
        kind: "geometry-evaluation",
        answer,
        expected,
        unit: activity.parameters.unit,
        correct: answer === expected,
      },
    };
  },
  render(activity) {
    const parameters = activity.parameters;
    return activityView(
      "geometry",
      activity,
      [
        {
          kind: "geometry-figure",
          shape: parameters.shape,
          dimensions: {
            width: parameters.width,
            height: parameters.height,
            base: parameters.base,
            unit: parameters.unit,
          },
          question: parameters.question,
          answerHidden: true,
        },
        { kind: "number-answer", unit: parameters.unit },
      ],
      "Figura geométrica con dimensiones etiquetadas y una incógnita.",
    );
  },
  reset() {
    return { answer: null, evaluated: false };
  },
  printable(activity) {
    const parameters = activity.parameters;
    return printableView("geometry", activity, [
      {
        kind: "geometry-worksheet",
        shape: parameters.shape,
        dimensions: {
          width: parameters.width,
          height: parameters.height,
          base: parameters.base,
          unit: parameters.unit,
        },
        question: parameters.question,
        responseLine: `Resultado: ______ ${parameters.unit}`,
      },
    ]);
  },
});

function normalizeCharts(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const chartType = readEnum(
    record.chartType,
    "parameters.chartType",
    errors,
    ["bar", "table"],
    "bar",
  );
  const question = readEnum(
    record.question,
    "parameters.question",
    errors,
    ["max", "min", "value"],
    "max",
  );
  const rawCategories = readArray(
    record.categories,
    "parameters.categories",
    errors,
    { min: 2, max: 12 },
  );
  const categories = rawCategories.map((value, index) => {
    const category = ensureRecord(
      value,
      `parameters.categories[${index}]`,
      errors,
    );
    return {
      label: readText(
        category.label,
        `parameters.categories[${index}].label`,
        errors,
        { max: 80 },
      ),
      value: readInteger(
        category.value,
        `parameters.categories[${index}].value`,
        errors,
        { min: 0, max: 1000000 },
      ),
    };
  });
  const labels = categories.map(({ label }) => label);
  if (hasDuplicates(labels)) {
    addIssue(
      errors,
      "parameters.categories",
      "duplicate_label",
      "Las categorías deben tener etiquetas únicas.",
    );
  }
  const target = readText(record.target, "parameters.target", errors, {
    max: 80,
    allowEmpty: true,
  });
  if (question === "value" && !target) {
    addIssue(
      errors,
      "parameters.target",
      "required",
      "La pregunta de valor requiere una categoría objetivo.",
    );
  } else if (target && !labels.includes(target)) {
    addIssue(
      errors,
      "parameters.target",
      "unknown_category",
      "La categoría objetivo debe existir en los datos.",
    );
  }
  return { chartType, question, categories, target };
}

function chartAnswer(parameters) {
  if (parameters.question === "value") {
    return parameters.categories.find(
      ({ label }) => label === parameters.target,
    ).value;
  }

  return parameters.categories.reduce((selected, category) => {
    if (!selected) return category;
    if (parameters.question === "max" && category.value > selected.value) {
      return category;
    }
    if (parameters.question === "min" && category.value < selected.value) {
      return category;
    }
    return selected;
  }, null).label;
}

const charts = builtinActivityType({
  type: "charts",
  label: "Gráficas y tablas",
  goal: "Leer información cuantitativa presentada en una gráfica o tabla.",
  instructions:
    "Consulta los datos, identifica la categoría o el valor solicitado y responde.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        chartType: { kind: "enum", values: ["bar", "table"] },
        question: { kind: "enum", values: ["max", "min", "value"] },
        categories: {
          kind: "array",
          item: {
            kind: "record",
            fields: {
              label: { kind: "text", max: 80 },
              value: { kind: "integer", min: 0 },
            },
          },
        },
        target: { kind: "text", max: 80, required: false },
      },
    },
  },
  normalize: normalizeCharts,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const expected = chartAnswer(activity.parameters);
    let answer;

    if (activity.parameters.question === "value") {
      answer = readInteger(record.value, "response.value", errors, {
        min: 0,
        max: 1000000,
      });
    } else {
      answer = readText(record.label, "response.label", errors, { max: 80 });
      if (
        answer &&
        !activity.parameters.categories.some(
          ({ label }) => label === answer,
        )
      ) {
        addIssue(
          errors,
          "response.label",
          "unknown_category",
          "La respuesta debe identificar una categoría existente.",
        );
      }
    }

    if (errors.length > 0) return invalidResponse(errors);
    return {
      ok: true,
      result: {
        kind: "chart-evaluation",
        answer,
        expected,
        correct: answer === expected,
      },
    };
  },
  render(activity) {
    const { chartType, question, categories, target } = activity.parameters;
    return activityView(
      "charts",
      activity,
      [
        {
          kind: "chart",
          chartType,
          categories,
          target: question === "value" ? target : null,
          question,
          answerHidden: true,
        },
        {
          kind: question === "value" ? "number-answer" : "choice-answer",
        },
      ],
      "Datos disponibles como barras y como lista textual de categorías y valores.",
    );
  },
  reset() {
    return { label: null, value: null, evaluated: false };
  },
  printable(activity) {
    const { chartType, question, categories, target } = activity.parameters;
    return printableView("charts", activity, [
      {
        kind: "chart-worksheet",
        chartType,
        categories,
        target: question === "value" ? target : null,
        question,
        responseLine: "Respuesta: ______________________",
      },
    ]);
  },
});

function normalizePairs(parameters, errors, field = "parameters.pairs") {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawPairs = readArray(record.pairs, field, errors, {
    min: 2,
    max: 12,
  });
  const pairs = rawPairs.map((value, index) => {
    const pair = ensureRecord(value, `${field}[${index}]`, errors);
    return {
      left: readText(pair.left, `${field}[${index}].left`, errors, {
        max: 160,
      }),
      right: readText(pair.right, `${field}[${index}].right`, errors, {
        max: 160,
      }),
    };
  });
  const leftValues = pairs.map(({ left }) => left);
  const rightValues = pairs.map(({ right }) => right);
  if (hasDuplicates(leftValues)) {
    addIssue(errors, field, "duplicate_left", "Los elementos izquierdos deben ser únicos.");
  }
  if (hasDuplicates(rightValues)) {
    addIssue(errors, field, "duplicate_right", "Los elementos derechos deben ser únicos.");
  }
  return pairs;
}

const matching = builtinActivityType({
  type: "matching",
  label: "Relacionar columnas",
  goal: "Relacionar dos conjuntos usando criterios explícitos.",
  instructions:
    "Une cada elemento de la primera columna con una sola correspondencia de la segunda.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        pairs: {
          kind: "array",
          min: 2,
          max: 12,
          item: {
            kind: "record",
            fields: {
              left: { kind: "text", max: 160 },
              right: { kind: "text", max: 160 },
            },
          },
        },
      },
    },
  },
  normalize(parameters, errors) {
    return { pairs: normalizePairs(parameters, errors) };
  },
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawMatches = readArray(record.matches, "response.matches", errors, {
      min: activity.parameters.pairs.length,
      max: activity.parameters.pairs.length,
    });
    const seenLeft = [];
    const seenRight = [];
    const matches = rawMatches.map((value, index) => {
      const match = ensureRecord(value, `response.matches[${index}]`, errors);
      const left = readText(match.left, `response.matches[${index}].left`, errors, {
        max: 160,
      });
      const right = readText(
        match.right,
        `response.matches[${index}].right`,
        errors,
        { max: 160 },
      );
      seenLeft.push(left);
      seenRight.push(right);
      return { left, right };
    });
    if (hasDuplicates(seenLeft) || hasDuplicates(seenRight)) {
      addIssue(
        errors,
        "response.matches",
        "duplicate_match",
        "Cada elemento debe usarse exactamente una vez.",
      );
    }
    const expectedPairs = new Map(
      activity.parameters.pairs.map(({ left, right }) => [left, right]),
    );
    const rightValues = activity.parameters.pairs.map(({ right }) => right);
    if (
      matches.some(
        ({ left, right }) =>
          !expectedPairs.has(left) || !rightValues.includes(right),
      )
    ) {
      addIssue(
        errors,
        "response.matches",
        "unknown_match",
        "Cada correspondencia debe usar elementos de las listas.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    const correct = matches.every(
      ({ left, right }) => expectedPairs.get(left) === right,
    );
    return {
      ok: true,
      result: {
        kind: "matching-evaluation",
        correct,
        matches,
        incorrectCount: matches.filter(
          ({ left, right }) => expectedPairs.get(left) !== right,
        ).length,
      },
    };
  },
  render(activity) {
    const left = activity.parameters.pairs.map(({ left: value }) => value);
    const right = deterministicOrder(
      activity.parameters.pairs.map(({ right }) => right),
      "matching",
    );
    return activityView(
      "matching",
      activity,
      [
        { kind: "matching", left, right },
        { kind: "connection-input", source: "left", target: "right" },
      ],
      "Dos listas de texto; cada elemento izquierdo admite una conexión con uno derecho.",
    );
  },
  reset() {
    return { matches: [], evaluated: false };
  },
  printable(activity) {
    return printableView("matching", activity, [
      {
        kind: "matching-worksheet",
        left: activity.parameters.pairs.map(({ left }) => left),
        right: deterministicOrder(
          activity.parameters.pairs.map(({ right }) => right),
          "matching-print",
        ),
        instruction: "Escribe la letra correspondiente junto a cada elemento.",
      },
    ]);
  },
});

function normalizeClassification(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawCategories = readArray(
    record.categories,
    "parameters.categories",
    errors,
    { min: 2, max: 6 },
  );
  const categories = rawCategories.map((value, index) =>
    readText(value, `parameters.categories[${index}]`, errors, { max: 80 }),
  );
  if (hasDuplicates(categories)) {
    addIssue(
      errors,
      "parameters.categories",
      "duplicate_category",
      "Las categorías deben ser únicas.",
    );
  }

  const rawItems = readArray(record.items, "parameters.items", errors, {
    min: 2,
    max: 20,
  });
  const items = rawItems.map((value, index) => {
    const item = ensureRecord(value, `parameters.items[${index}]`, errors);
    const category = readText(
      item.category,
      `parameters.items[${index}].category`,
      errors,
      { max: 80 },
    );
    if (!categories.includes(category)) {
      addIssue(
        errors,
        `parameters.items[${index}].category`,
        "unknown_category",
        "La categoría del elemento debe existir en la lista.",
      );
    }
    return {
      text: readText(item.text, `parameters.items[${index}].text`, errors, {
        max: 160,
      }),
      category,
    };
  });
  if (hasDuplicates(items.map(({ text }) => text))) {
    addIssue(
      errors,
      "parameters.items",
      "duplicate_item",
      "Los elementos a clasificar deben ser únicos.",
    );
  }
  return { categories, items };
}

const classification = builtinActivityType({
  type: "classification",
  label: "Clasificación",
  goal: "Agrupar elementos según categorías definidas.",
  instructions:
    "Asigna cada elemento a una categoría y revisa que todas las asignaciones sean coherentes.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        categories: { kind: "array", min: 2, max: 6, item: "text" },
        items: {
          kind: "array",
          min: 2,
          max: 20,
          item: {
            kind: "record",
            fields: {
              text: { kind: "text", max: 160 },
              category: { kind: "text", max: 80 },
            },
          },
        },
      },
    },
  },
  normalize: normalizeClassification,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawAssignments = readArray(
      record.assignments,
      "response.assignments",
      errors,
      { min: activity.parameters.items.length, max: activity.parameters.items.length },
    );
    const assignments = rawAssignments.map((value, index) => {
      const assignment = ensureRecord(
        value,
        `response.assignments[${index}]`,
        errors,
      );
      return {
        item: readText(
          assignment.item,
          `response.assignments[${index}].item`,
          errors,
          { max: 160 },
        ),
        category: readText(
          assignment.category,
          `response.assignments[${index}].category`,
          errors,
          { max: 80 },
        ),
      };
    });
    if (hasDuplicates(assignments.map(({ item }) => item))) {
      addIssue(
        errors,
        "response.assignments",
        "duplicate_assignment",
        "Cada elemento debe clasificarse exactamente una vez.",
      );
    }
    const expected = new Map(
      activity.parameters.items.map(({ text, category }) => [text, category]),
    );
    if (
      assignments.some(
        ({ item, category }) =>
          !expected.has(item) ||
          !activity.parameters.categories.includes(category),
      )
    ) {
      addIssue(
        errors,
        "response.assignments",
        "unknown_assignment",
        "Cada asignación debe usar un elemento y una categoría existentes.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    const correct = assignments.every(
      ({ item, category }) => expected.get(item) === category,
    );
    return {
      ok: true,
      result: {
        kind: "classification-evaluation",
        correct,
        incorrectCount: assignments.filter(
          ({ item, category }) => expected.get(item) !== category,
        ).length,
        assignments,
      },
    };
  },
  render(activity) {
    return activityView(
      "classification",
      activity,
      [
        {
          kind: "classification",
          categories: activity.parameters.categories,
          items: deterministicOrder(
            activity.parameters.items.map(({ text }) => text),
            "classification",
          ),
        },
        { kind: "group-input", categories: activity.parameters.categories },
      ],
      "Categorías y elementos textuales; cada elemento tiene un único selector de categoría.",
    );
  },
  reset() {
    return { assignments: [], evaluated: false };
  },
  printable(activity) {
    return printableView("classification", activity, [
      {
        kind: "classification-worksheet",
        categories: activity.parameters.categories,
        items: deterministicOrder(
          activity.parameters.items.map(({ text }) => text),
          "classification-print",
        ),
      },
    ]);
  },
});

function normalizeTimeline(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawEvents = readArray(record.events, "parameters.events", errors, {
    min: 2,
    max: 12,
  });
  const events = rawEvents.map((value, index) => {
    const event = ensureRecord(value, `parameters.events[${index}]`, errors);
    return {
      label: readText(event.label, `parameters.events[${index}].label`, errors, {
        max: 160,
      }),
      date: readText(event.date, `parameters.events[${index}].date`, errors, {
        max: 80,
        allowEmpty: true,
      }),
    };
  });
  if (hasDuplicates(events.map(({ label }) => label))) {
    addIssue(
      errors,
      "parameters.events",
      "duplicate_event",
      "Los eventos deben tener etiquetas únicas.",
    );
  }
  return { events };
}

const timeline = builtinActivityType({
  type: "timeline",
  label: "Línea del tiempo",
  goal: "Ordenar acontecimientos en una secuencia temporal.",
  instructions:
    "Ordena los acontecimientos del más antiguo al más reciente y justifica los cambios.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        events: {
          kind: "array",
          min: 2,
          max: 12,
          item: {
            kind: "record",
            fields: {
              label: { kind: "text", max: 160 },
              date: { kind: "text", max: 80, required: false },
            },
          },
        },
      },
    },
  },
  normalize: normalizeTimeline,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawOrder = readArray(record.order, "response.order", errors, {
      min: activity.parameters.events.length,
      max: activity.parameters.events.length,
    });
    const order = rawOrder.map((value, index) =>
      readText(value, `response.order[${index}]`, errors, { max: 160 }),
    );
    if (hasDuplicates(order)) {
      addIssue(
        errors,
        "response.order",
        "duplicate_event",
        "Cada evento debe aparecer una sola vez.",
      );
    }
    const expected = activity.parameters.events.map(({ label }) => label);
    if (!hasSameMembers(order, expected)) {
      addIssue(
        errors,
        "response.order",
        "unknown_event",
        "El orden debe contener todos los eventos y ninguno externo.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    return {
      ok: true,
      result: {
        kind: "timeline-evaluation",
        correct: order.every((value, index) => value === expected[index]),
        order,
        expectedOrder: expected,
        correctPositions: order.filter(
          (value, index) => value === expected[index],
        ).length,
      },
    };
  },
  render(activity) {
    const events = deterministicOrder(
      activity.parameters.events,
      "timeline",
      ({ label }) => label,
    );
    return activityView(
      "timeline",
      activity,
      [
        {
          kind: "timeline-order",
          events,
          expectedDirection: "oldest-to-newest",
        },
        { kind: "sequence-input", items: events.map(({ label }) => label) },
      ],
      "Lista de acontecimientos con fecha visible y controles para ordenarlos.",
    );
  },
  reset() {
    return { order: [], evaluated: false };
  },
  printable(activity) {
    return printableView("timeline", activity, [
      {
        kind: "timeline-worksheet",
        events: deterministicOrder(
          activity.parameters.events,
          "timeline-print",
          ({ label }) => label,
        ),
        responseLines: Array.from(
          { length: activity.parameters.events.length },
          (_, index) => `${index + 1}. ______________________________`,
        ),
      },
    ]);
  },
});

function normalizeOrdering(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawItems = readArray(record.items, "parameters.items", errors, {
    min: 2,
    max: 12,
  });
  const items = rawItems.map((value, index) =>
    readText(value, `parameters.items[${index}]`, errors, { max: 160 }),
  );
  if (hasDuplicates(items)) {
    addIssue(
      errors,
      "parameters.items",
      "duplicate_item",
      "Los elementos deben ser únicos.",
    );
  }
  return { items };
}

const ordering = builtinActivityType({
  type: "ordering",
  label: "Ordenamiento",
  goal: "Ordenar una colección según un criterio definido.",
  instructions:
    "Reordena todos los elementos y revisa el criterio antes de comprobar.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        items: { kind: "array", min: 2, max: 12, item: "text" },
      },
    },
  },
  normalize: normalizeOrdering,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawOrder = readArray(record.order, "response.order", errors, {
      min: activity.parameters.items.length,
      max: activity.parameters.items.length,
    });
    const order = rawOrder.map((value, index) =>
      readText(value, `response.order[${index}]`, errors, { max: 160 }),
    );
    if (hasDuplicates(order)) {
      addIssue(
        errors,
        "response.order",
        "duplicate_item",
        "Cada elemento debe aparecer exactamente una vez.",
      );
    }
    if (!hasSameMembers(order, activity.parameters.items)) {
      addIssue(
        errors,
        "response.order",
        "unknown_item",
        "El orden debe contener todos los elementos y ninguno externo.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    return {
      ok: true,
      result: {
        kind: "ordering-evaluation",
        correct: order.every(
          (value, index) => value === activity.parameters.items[index],
        ),
        order,
        correctPositions: order.filter(
          (value, index) => value === activity.parameters.items[index],
        ).length,
      },
    };
  },
  render(activity) {
    const items = deterministicOrder(activity.parameters.items, "ordering");
    return activityView(
      "ordering",
      activity,
      [
        { kind: "ordering", items },
        { kind: "sequence-input", items },
      ],
      "Lista reordenable con botones equivalentes para mover cada elemento.",
    );
  },
  reset() {
    return { order: [], evaluated: false };
  },
  printable(activity) {
    return printableView("ordering", activity, [
      {
        kind: "ordering-worksheet",
        items: deterministicOrder(
          activity.parameters.items,
          "ordering-print",
        ),
        responseLines: Array.from(
          { length: activity.parameters.items.length },
          (_, index) => `${index + 1}. ______________________________`,
        ),
      },
    ]);
  },
});

function tokenizeCloze(template) {
  const tokens = [];
  const pattern = /\{\{(\d+)\}\}/g;
  let cursor = 0;
  let match;

  while ((match = pattern.exec(template)) !== null) {
    if (match.index > cursor) {
      tokens.push({ kind: "text", text: template.slice(cursor, match.index) });
    }
    tokens.push({ kind: "blank", index: Number(match[1]) });
    cursor = pattern.lastIndex;
  }

  if (cursor < template.length) {
    tokens.push({ kind: "text", text: template.slice(cursor) });
  }

  return tokens;
}

function normalizeCloze(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const template = readText(record.template, "parameters.template", errors, {
    max: 3000,
  });
  const rawAnswers = readArray(record.answers, "parameters.answers", errors, {
    min: 1,
    max: 12,
  });
  const answers = rawAnswers.map((value, index) =>
    readText(value, `parameters.answers[${index}]`, errors, { max: 120 }),
  );
  const caseSensitive = readBoolean(
    record.caseSensitive,
    "parameters.caseSensitive",
    errors,
    false,
  );
  const tokens = tokenizeCloze(template);
  const blankIndexes = tokens
    .filter(({ kind }) => kind === "blank")
    .map(({ index }) => index);
  const escapedTemplate = template.replace(/\{\{\d+\}\}/g, "");

  if (escapedTemplate.includes("{{") || escapedTemplate.includes("}}")) {
    addIssue(
      errors,
      "parameters.template",
      "invalid_blank_syntax",
      "Los espacios deben escribirse como {{1}}, {{2}}, etcétera.",
    );
  }

  const expectedIndexes = Array.from(
    { length: answers.length },
    (_, index) => index + 1,
  );
  if (
    blankIndexes.length !== expectedIndexes.length ||
    hasDuplicates(blankIndexes) ||
    expectedIndexes.some((value) => !blankIndexes.includes(value))
  ) {
    addIssue(
      errors,
      "parameters.template",
      "blank_count",
      "La plantilla debe contener una vez cada espacio numerado del 1 al total de respuestas.",
    );
  }
  return { template, answers, caseSensitive, tokens };
}

function comparableText(value, caseSensitive) {
  return caseSensitive ? value : value.toLocaleLowerCase("es-MX");
}

const cloze = builtinActivityType({
  type: "cloze",
  label: "Texto con espacios",
  goal: "Completar un texto con términos coherentes con el contenido.",
  instructions:
    "Completa cada espacio numerado; conserva la idea del texto y revisa tus respuestas.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        template: { kind: "text", max: 3000, blanks: "{{1}}..{{12}}" },
        answers: { kind: "array", min: 1, max: 12, item: "text" },
        caseSensitive: { kind: "boolean", required: false },
      },
    },
  },
  normalize: normalizeCloze,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawAnswers = readArray(record.answers, "response.answers", errors, {
      min: activity.parameters.answers.length,
      max: activity.parameters.answers.length,
    });
    const answers = rawAnswers.map((value, index) =>
      readText(value, `response.answers[${index}]`, errors, {
        max: 120,
        allowEmpty: true,
      }),
    );
    if (errors.length > 0) return invalidResponse(errors);

    const details = answers.map((answer, index) => {
      const expected = activity.parameters.answers[index];
      return {
        index: index + 1,
        answer,
        expected,
        correct:
          comparableText(answer, activity.parameters.caseSensitive) ===
          comparableText(expected, activity.parameters.caseSensitive),
      };
    });

    return {
      ok: true,
      result: {
        kind: "cloze-evaluation",
        correct: details.every(({ correct }) => correct),
        correctCount: details.filter(({ correct }) => correct).length,
        total: details.length,
        details,
      },
    };
  },
  render(activity) {
    return activityView(
      "cloze",
      activity,
      [
        {
          kind: "cloze",
          segments: activity.parameters.tokens,
          caseSensitive: activity.parameters.caseSensitive,
        },
      ],
      "Texto con campos numerados que también pueden completarse en papel.",
    );
  },
  reset(activity) {
    return {
      answers: Array.from(
        { length: activity.parameters.answers.length },
        () => "",
      ),
      evaluated: false,
    };
  },
  printable(activity) {
    return printableView("cloze", activity, [
      {
        kind: "cloze-worksheet",
        segments: activity.parameters.tokens,
      },
    ]);
  },
});

function normalizeAssessment(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawQuestions = readArray(
    record.questions,
    "parameters.questions",
    errors,
    { min: 1, max: 20 },
  );
  const questions = rawQuestions.map((value, index) => {
    const question = ensureRecord(
      value,
      `parameters.questions[${index}]`,
      errors,
    );
    const id = readText(question.id, `parameters.questions[${index}].id`, errors, {
      max: 80,
    });
    const rawOptions = readArray(
      question.options,
      `parameters.questions[${index}].options`,
      errors,
      { min: 2, max: 6 },
    );
    const options = rawOptions.map((option, optionIndex) =>
      readText(
        option,
        `parameters.questions[${index}].options[${optionIndex}]`,
        errors,
        { max: 160 },
      ),
    );
    if (hasDuplicates(options)) {
      addIssue(
        errors,
        `parameters.questions[${index}].options`,
        "duplicate_option",
        "Las opciones de una pregunta deben ser únicas.",
      );
    }
    const answer = readInteger(
      question.answer,
      `parameters.questions[${index}].answer`,
      errors,
      { min: 0, max: Math.max(0, rawOptions.length - 1) },
    );
    return {
      id,
      prompt: readText(
        question.prompt,
        `parameters.questions[${index}].prompt`,
        errors,
        { max: 300 },
      ),
      options,
      answer,
      points: readInteger(
        question.points,
        `parameters.questions[${index}].points`,
        errors,
        { min: 1, max: 10, fallback: 1 },
      ),
      explanation: readText(
        question.explanation,
        `parameters.questions[${index}].explanation`,
        errors,
        { max: 500, fallback: "Revisa el razonamiento con el grupo." },
      ),
    };
  });
  if (hasDuplicates(questions.map(({ id }) => id))) {
    addIssue(
      errors,
      "parameters.questions",
      "duplicate_id",
      "Los identificadores de pregunta deben ser únicos.",
    );
  }
  return { questions };
}

const assessment = builtinActivityType({
  type: "assessment",
  label: "Evaluación objetiva",
  goal: "Aplicar preguntas de práctica con clave y retroalimentación.",
  instructions:
    "Responde todas las preguntas; la puntuación describe esta práctica y no representa una nota oficial.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        questions: {
          kind: "array",
          min: 1,
          max: 20,
          item: {
            kind: "record",
            fields: {
              id: { kind: "text", max: 80 },
              prompt: { kind: "text", max: 300 },
              options: { kind: "array", min: 2, max: 6, item: "text" },
              answer: { kind: "integer", min: 0, max: 5 },
              points: { kind: "integer", min: 1, max: 10 },
              explanation: { kind: "text", max: 500, required: false },
            },
          },
        },
      },
    },
  },
  normalize: normalizeAssessment,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawAnswers = readArray(record.answers, "response.answers", errors, {
      min: 0,
      max: activity.parameters.questions.length,
    });
    const answers = rawAnswers.map((value, index) => {
      const answer = ensureRecord(value, `response.answers[${index}]`, errors);
      return {
        questionId: readText(
          answer.questionId,
          `response.answers[${index}].questionId`,
          errors,
          { max: 80 },
        ),
        optionIndex: readInteger(
          answer.optionIndex,
          `response.answers[${index}].optionIndex`,
          errors,
          { min: 0, max: 5 },
        ),
      };
    });
    if (hasDuplicates(answers.map(({ questionId }) => questionId))) {
      addIssue(
        errors,
        "response.answers",
        "duplicate_answer",
        "Cada pregunta admite una respuesta en esta práctica.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    const answerMap = new Map(
      answers.map(({ questionId, optionIndex }) => [questionId, optionIndex]),
    );
    const knownIds = new Set(
      activity.parameters.questions.map(({ id }) => id),
    );
    for (const questionId of answerMap.keys()) {
      if (!knownIds.has(questionId)) {
        addIssue(
          errors,
          "response.answers",
          "unknown_question",
          "La respuesta contiene una pregunta desconocida.",
        );
      }
    }
    if (errors.length > 0) return invalidResponse(errors);

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let answeredCount = 0;
    const details = activity.parameters.questions.map((question) => {
      const selected = answerMap.get(question.id);
      const answered = Number.isInteger(selected);
      const correct = answered && selected === question.answer;
      maxScore += question.points;
      if (answered) answeredCount += 1;
      if (correct) {
        score += question.points;
        correctCount += 1;
      }
      return {
        questionId: question.id,
        answered,
        selected: answered ? selected : null,
        expected: question.answer,
        correct,
        points: question.points,
        explanation: question.explanation,
      };
    });

    return {
      ok: true,
      result: {
        kind: "assessment-evaluation",
        score,
        maxScore,
        proportion: maxScore > 0 ? score / maxScore : 0,
        correctCount,
        answeredCount,
        total: details.length,
        missingQuestionIds: details
          .filter(({ answered }) => !answered)
          .map(({ questionId }) => questionId),
        details,
        isOfficialGrade: false,
      },
    };
  },
  render(activity) {
    return activityView(
      "assessment",
      activity,
      [
        {
          kind: "assessment",
          questions: activity.parameters.questions.map(
            ({ id, prompt, options, points }) => ({
              id,
              prompt,
              options,
              points,
            }),
          ),
          answerHidden: true,
        },
      ],
      "Preguntas con opciones únicas; la clave y explicaciones se reservan para evaluación.",
    );
  },
  reset() {
    return { answers: [], evaluated: false };
  },
  printable(activity) {
    return printableView("assessment", activity, [
      {
        kind: "assessment-worksheet",
        questions: activity.parameters.questions.map(
          ({ id, prompt, options, points }) => ({
            id,
            prompt,
            options,
            points,
          }),
        ),
        answerLines: true,
      },
    ]);
  },
});

function normalizeDiagram(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawNodes = readArray(record.nodes, "parameters.nodes", errors, {
    min: 1,
    max: 20,
  });
  const nodes = rawNodes.map((value, index) => {
    const node = ensureRecord(value, `parameters.nodes[${index}]`, errors);
    return {
      id: readText(node.id, `parameters.nodes[${index}].id`, errors, {
        max: 80,
      }),
      prompt: readText(node.prompt, `parameters.nodes[${index}].prompt`, errors, {
        max: 160,
      }),
      answer: readText(node.answer, `parameters.nodes[${index}].answer`, errors, {
        max: 120,
      }),
    };
  });
  if (hasDuplicates(nodes.map(({ id }) => id))) {
    addIssue(
      errors,
      "parameters.nodes",
      "duplicate_id",
      "Los identificadores de nodo deben ser únicos.",
    );
  }
  const nodeIds = nodes.map(({ id }) => id);
  const rawLinks = readArray(record.links, "parameters.links", errors, {
    min: 0,
    max: 30,
  });
  const links = rawLinks.map((value, index) => {
    const link = ensureRecord(value, `parameters.links[${index}]`, errors);
    const from = readText(link.from, `parameters.links[${index}].from`, errors, {
      max: 80,
    });
    const to = readText(link.to, `parameters.links[${index}].to`, errors, {
      max: 80,
    });
    if (!nodeIds.includes(from) || !nodeIds.includes(to)) {
      addIssue(
        errors,
        `parameters.links[${index}]`,
        "unknown_node",
        "Las conexiones deben referirse a nodos existentes.",
      );
    }
    return {
      from,
      to,
      label: readText(link.label, `parameters.links[${index}].label`, errors, {
        max: 120,
        allowEmpty: true,
      }),
    };
  });
  return { nodes, links };
}

const diagram = builtinActivityType({
  type: "diagram",
  label: "Diagrama para etiquetar",
  goal: "Interpretar relaciones de un diagrama y completar sus etiquetas.",
  instructions:
    "Examina las conexiones y escribe una etiqueta breve para cada nodo.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        nodes: {
          kind: "array",
          min: 1,
          max: 20,
          item: {
            kind: "record",
            fields: {
              id: { kind: "text", max: 80 },
              prompt: { kind: "text", max: 160 },
              answer: { kind: "text", max: 120 },
            },
          },
        },
        links: {
          kind: "array",
          min: 0,
          max: 30,
          item: {
            kind: "record",
            fields: {
              from: { kind: "text", max: 80 },
              to: { kind: "text", max: 80 },
              label: { kind: "text", max: 120, required: false },
            },
          },
        },
      },
    },
  },
  normalize: normalizeDiagram,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawLabels = readArray(record.labels, "response.labels", errors, {
      min: activity.parameters.nodes.length,
      max: activity.parameters.nodes.length,
    });
    const labels = rawLabels.map((value, index) => {
      const label = ensureRecord(value, `response.labels[${index}]`, errors);
      return {
        id: readText(label.id, `response.labels[${index}].id`, errors, {
          max: 80,
        }),
        label: readText(label.label, `response.labels[${index}].label`, errors, {
          max: 120,
        }),
      };
    });
    if (hasDuplicates(labels.map(({ id }) => id))) {
      addIssue(
        errors,
        "response.labels",
        "duplicate_label",
        "Cada nodo debe etiquetarse una sola vez.",
      );
    }
    const expected = new Map(
      activity.parameters.nodes.map(({ id, answer }) => [id, answer]),
    );
    if (labels.some(({ id }) => !expected.has(id))) {
      addIssue(
        errors,
        "response.labels",
        "unknown_node",
        "Cada etiqueta debe referirse a un nodo existente.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    const normalizedLabels = labels.map(({ id, label }) => ({
      id,
      label,
      correct:
        comparableText(label, false) === comparableText(expected.get(id) ?? "", false),
    }));
    return {
      ok: true,
      result: {
        kind: "diagram-evaluation",
        correct: normalizedLabels.every(({ correct }) => correct),
        correctCount: normalizedLabels.filter(({ correct }) => correct).length,
        total: normalizedLabels.length,
        labels: normalizedLabels,
      },
    };
  },
  render(activity) {
    const nodes = activity.parameters.nodes.map(({ id, prompt }, index) => ({
      id,
      prompt,
      column: index % 3,
      row: Math.floor(index / 3),
    }));
    return activityView(
      "diagram",
      activity,
      [
        {
          kind: "diagram-label",
          nodes,
          links: activity.parameters.links,
          answerHidden: true,
        },
        { kind: "label-input", nodeIds: nodes.map(({ id }) => id) },
      ],
      "Diagrama de nodos con una descripción textual y campos de etiqueta.",
    );
  },
  reset() {
    return { labels: [], evaluated: false };
  },
  printable(activity) {
    return printableView("diagram", activity, [
      {
        kind: "diagram-worksheet",
        nodes: activity.parameters.nodes.map(({ id, prompt }) => ({
          id,
          prompt,
          responseLine: "Etiqueta: ______________________",
        })),
        links: activity.parameters.links,
      },
    ]);
  },
});

function normalizeFlashcards(parameters, errors) {
  const record = ensureRecord(parameters, "parameters", errors);
  const rawCards = readArray(record.cards, "parameters.cards", errors, {
    min: 1,
    max: 30,
  });
  const cards = rawCards.map((value, index) => {
    const card = ensureRecord(value, `parameters.cards[${index}]`, errors);
    return {
      id: readText(card.id, `parameters.cards[${index}].id`, errors, {
        max: 80,
      }),
      front: readText(card.front, `parameters.cards[${index}].front`, errors, {
        max: 300,
      }),
      back: readText(card.back, `parameters.cards[${index}].back`, errors, {
        max: 500,
      }),
    };
  });
  if (hasDuplicates(cards.map(({ id }) => id))) {
    addIssue(
      errors,
      "parameters.cards",
      "duplicate_id",
      "Los identificadores de tarjeta deben ser únicos.",
    );
  }
  return { cards };
}

const flashcards = builtinActivityType({
  type: "flashcards",
  label: "Tarjetas de estudio",
  goal: "Practicar recuperación mediante preguntas y respuestas breves.",
  instructions:
    "Intenta responder antes de voltear la tarjeta y marca solo las que ya puedes explicar.",
  schema: {
    parameters: {
      kind: "record",
      fields: {
        cards: {
          kind: "array",
          min: 1,
          max: 30,
          item: {
            kind: "record",
            fields: {
              id: { kind: "text", max: 80 },
              front: { kind: "text", max: 300 },
              back: { kind: "text", max: 500 },
            },
          },
        },
      },
    },
  },
  normalize: normalizeFlashcards,
  evaluate(activity, response) {
    const errors = [];
    const record = readResponse(response, errors);
    const rawKnownIds = readArray(
      record.knownCardIds,
      "response.knownCardIds",
      errors,
      { min: 0, max: activity.parameters.cards.length },
    );
    const knownCardIds = rawKnownIds.map((value, index) =>
      readText(value, `response.knownCardIds[${index}]`, errors, { max: 80 }),
    );
    if (hasDuplicates(knownCardIds)) {
      addIssue(
        errors,
        "response.knownCardIds",
        "duplicate_id",
        "Cada tarjeta puede marcarse una sola vez.",
      );
    }
    const knownIds = new Set(activity.parameters.cards.map(({ id }) => id));
    if (knownCardIds.some((id) => !knownIds.has(id))) {
      addIssue(
        errors,
        "response.knownCardIds",
        "unknown_card",
        "La respuesta contiene una tarjeta desconocida.",
      );
    }
    if (errors.length > 0) return invalidResponse(errors);

    return {
      ok: true,
      result: {
        kind: "flashcards-evaluation",
        knownCardIds,
        knownCount: knownCardIds.length,
        total: activity.parameters.cards.length,
        selfReported: true,
        isLearningScore: false,
      },
    };
  },
  render(activity) {
    return activityView(
      "flashcards",
      activity,
      [
        {
          kind: "flashcards",
          cards: activity.parameters.cards,
          revealMode: "explicit-button",
          keyboardOperable: true,
        },
      ],
      "Tarjetas con frente y reverso; la acción de revelar debe ser explícita.",
    );
  },
  reset() {
    return { revealedCardIds: [], knownCardIds: [], evaluated: false };
  },
  printable(activity) {
    return printableView("flashcards", activity, [
      {
        kind: "flashcards-worksheet",
        cards: activity.parameters.cards.map(({ id, front, back }) => ({
          id,
          front,
          back,
          cutLine: true,
        })),
      },
    ]);
  },
});

const BUILTIN_ACTIVITY_TYPES = Object.freeze([
  fractionLab,
  numberLine,
  geometry,
  charts,
  matching,
  classification,
  timeline,
  ordering,
  cloze,
  assessment,
  diagram,
  flashcards,
]);

function deepFreeze(value) {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

function validateDefinition(definition) {
  const errors = [];
  if (!isRecord(definition)) {
    addIssue(errors, "definition", "record", "La definición debe ser un objeto.");
    return errors;
  }
  if (typeof definition.type !== "string" || !TYPE_TOKEN.test(definition.type)) {
    addIssue(errors, "type", "token", "El tipo debe ser un token local estable.");
  }
  if (!isNonemptyString(definition.label)) {
    addIssue(errors, "label", "required", "La familia requiere un nombre visible.");
  }
  if (!isNonemptyString(definition.goal)) {
    addIssue(errors, "goal", "required", "La familia requiere un objetivo.");
  }
  if (!isNonemptyString(definition.instructions)) {
    addIssue(
      errors,
      "instructions",
      "required",
      "La familia requiere instrucciones.",
    );
  }
  if (!isRecord(definition.schema)) {
    addIssue(errors, "schema", "record", "La familia requiere un schema declarado.");
  }

  for (const operation of [
    "normalize",
    "validate",
    "evaluate",
    "reset",
    "printable",
    "render",
  ]) {
    if (typeof definition[operation] !== "function") {
      addIssue(
        errors,
        operation,
        "required_function",
        `La familia está incompleta: falta ${operation}.`,
      );
    }
  }
  if (definition.implemented !== true) {
    addIssue(
      errors,
      "implemented",
      "incomplete_type",
      "Solo se exponen familias implementadas y probadas.",
    );
  }
  return errors;
}

function typeManifest(definition) {
  return deepFreeze({
    type: definition.type,
    label: definition.label,
    goal: definition.goal,
    instructions: definition.instructions,
    schema: definition.schema,
    implemented: definition.implemented === true,
  });
}

class ActivityRegistry {
  #types = new Map();

  constructor(initialTypes = []) {
    for (const definition of initialTypes) {
      const registered = this.register(definition);
      if (!registered.ok) {
        throw new TypeError(
          `Tipo de actividad inválido ${definition?.type ?? "(sin tipo)"}: ` +
            registered.errors.map(({ message }) => message).join(" "),
        );
      }
    }
  }

  register(definition, { replace = false } = {}) {
    const errors = validateDefinition(definition);
    if (errors.length > 0) {
      return {
        ok: false,
        code: "invalid_activity_type",
        errors,
      };
    }
    if (this.#types.has(definition.type) && !replace) {
      return {
        ok: false,
        code: "duplicate_activity_type",
        errors: [
          {
            field: "type",
            code: "duplicate",
            message: "El tipo ya está registrado.",
          },
        ],
      };
    }

    const registered = deepFreeze({
      ...definition,
      implemented: true,
    });
    this.#types.set(registered.type, registered);
    return {
      ok: true,
      code: "registered",
      type: registered.type,
      manifest: typeManifest(registered),
    };
  }

  get(type) {
    return this.#types.get(type) ?? null;
  }

  has(type) {
    return this.#types.has(type);
  }

  list() {
    return Object.freeze([...this.#types.keys()]);
  }

  manifests() {
    return Object.freeze(
      [...this.#types.values()].map((definition) => typeManifest(definition)),
    );
  }
}

function validateSafeOutput(value) {
  const errors = [];
  let nodes = 0;
  const stack = [{ value, path: "output", depth: 0 }];

  while (stack.length > 0) {
    const current = stack.pop();
    nodes += 1;
    if (nodes > MAX_SAFE_NODES) {
      addIssue(errors, current.path, "too_large", "La salida excede el límite seguro.");
      break;
    }
    if (current.depth > 16) {
      addIssue(errors, current.path, "too_deep", "La salida excede la profundidad segura.");
      break;
    }
    const item = current.value;
    if (
      item === null ||
      typeof item === "boolean" ||
      typeof item === "number"
    ) {
      if (typeof item === "number" && !Number.isFinite(item)) {
        addIssue(errors, current.path, "finite", "La salida contiene un número inválido.");
      }
      continue;
    }
    if (typeof item === "string") {
      if (unsafeTextReason(item)) {
        addIssue(
          errors,
          current.path,
          "unsafe_output",
          "La salida contiene marcado o contenido externo.",
        );
      }
      continue;
    }
    if (Array.isArray(item)) {
      item.forEach((child, index) => {
        stack.push({
          value: child,
          path: `${current.path}[${index}]`,
          depth: current.depth + 1,
        });
      });
      continue;
    }
    if (isRecord(item)) {
      for (const [key, child] of Object.entries(item)) {
        if (unsafeTextReason(key)) {
          addIssue(errors, `${current.path}.${key}`, "unsafe_key", "La salida contiene una clave insegura.");
        }
        stack.push({
          value: child,
          path: `${current.path}.${key}`,
          depth: current.depth + 1,
        });
      }
      continue;
    }
    addIssue(
      errors,
      current.path,
      "unsupported_type",
      "La salida no es un dato JSON seguro.",
    );
  }
  return errors;
}

function cloneSafeOutput(value) {
  const errors = validateSafeOutput(value);
  if (errors.length > 0) {
    return {
      ok: false,
      code: "unsafe_renderer_output",
      errors,
    };
  }
  return {
    ok: true,
    value: structuredClone(value),
  };
}

function normalizeActivityMetadata(raw, definition, errors) {
  if (raw.schemaVersion !== undefined && raw.schemaVersion !== SCHEMA_VERSION) {
    addIssue(
      errors,
      "schemaVersion",
      "unsupported_version",
      `La versión de actividad debe ser ${SCHEMA_VERSION}.`,
    );
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    type: definition.type,
    title: readText(raw.title, "title", errors, {
      max: 120,
      fallback: definition.label,
    }),
    goal: readText(raw.goal, "goal", errors, {
      max: 500,
      fallback: definition.goal,
    }),
    instructions: readText(raw.instructions, "instructions", errors, {
      max: 1000,
      fallback: definition.instructions,
    }),
  };
}

function createActivityEngine(extraTypes = []) {
  const registry = new ActivityRegistry(BUILTIN_ACTIVITY_TYPES);

  for (const definition of extraTypes) {
    registry.register(definition);
  }

  function prepare(input) {
    if (!isRecord(input)) {
      return {
        ok: false,
        code: "invalid_input",
        errors: [
          {
            field: "activity",
            code: "record",
            message: "La actividad debe ser un objeto.",
          },
        ],
      };
    }
    const definition = registry.get(input.type);
    if (!definition) {
      return {
        ok: false,
        code: "unknown_activity_type",
        errors: [
          {
            field: "type",
            code: "unknown",
            message: "El tipo de actividad no está implementado.",
          },
        ],
      };
    }

    const errors = [];
    const metadata = normalizeActivityMetadata(input, definition, errors);
    const rawParameters = ensureRecord(input.parameters, "parameters", errors);
    const normalizedParameters = definition.normalize(rawParameters, errors);
    if (errors.length > 0) return invalidActivity(errors);

    const activity = deepFreeze({
      ...metadata,
      parameters: normalizedParameters,
    });
    const validation = definition.validate(activity);
    if (!validation.ok) return validation;
    return { ok: true, activity };
  }

  function ensure(input) {
    return prepare(input);
  }

  function validate(input) {
    const prepared = ensure(input);
    if (!prepared.ok) return prepared;
    return { ok: true, errors: [] };
  }

  function render(input) {
    const prepared = ensure(input);
    if (!prepared.ok) return prepared;
    return operate("render", prepared.activity, (definition) => ({
      ok: true,
      structure: definition.render(prepared.activity),
    }));
  }

  function evaluate(input, response) {
    const prepared = ensure(input);
    if (!prepared.ok) return prepared;
    return operate("evaluate", prepared.activity, (definition) =>
      definition.evaluate(prepared.activity, response),
    );
  }

  function reset(input) {
    const prepared = ensure(input);
    if (!prepared.ok) return prepared;
    return operate("reset", prepared.activity, (definition) => ({
      ok: true,
      state: definition.reset(prepared.activity),
    }));
  }

  function printable(input) {
    const prepared = ensure(input);
    if (!prepared.ok) return prepared;
    return operate("printable", prepared.activity, (definition) => ({
      ok: true,
      printable: definition.printable(prepared.activity),
    }));
  }

  function operate(operation, activity, callback) {
    const definition = registry.get(activity.type);
    if (!definition) {
      return {
        ok: false,
        code: "unknown_activity_type",
        errors: [],
      };
    }

    let result;
    try {
      result = callback(definition);
    } catch {
      return {
        ok: false,
        code: "activity_engine_error",
        errors: [
          {
            field: operation,
            code: "exception",
            message: "La familia no pudo completar la operación.",
          },
        ],
      };
    }

    if (!isRecord(result) || result.ok !== true) {
      const safe = cloneSafeOutput(result);
      if (
        safe.ok &&
        isRecord(safe.value) &&
        safe.value.ok === false &&
        Array.isArray(safe.value.errors)
      ) {
        return safe.value;
      }
      return {
        ok: false,
        code: "invalid_operation_result",
        errors: [
          {
            field: operation,
            code: "result",
            message: "La familia devolvió un resultado inválido.",
          },
        ],
      };
    }

    const { ok: _ok, ...payload } = result;
    const safe = cloneSafeOutput(payload);
    if (!safe.ok) return safe;
    return { ok: true, ...safe.value };
  }

  return Object.freeze({
    prepare,
    normalize: prepare,
    validate,
    render,
    evaluate,
    reset,
    printable,
    get: (type) => registry.get(type),
    has: (type) => registry.has(type),
    list: () => registry.list(),
    describe: (type) => {
      const definition = registry.get(type);
      return definition ? typeManifest(definition) : null;
    },
    manifests: () => registry.manifests(),
    register: (definition, options) => registry.register(definition, options),
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function stableStringify(value) {
  const seen = new WeakSet();

  function encode(current) {
    if (
      current === null ||
      typeof current === "string" ||
      typeof current === "boolean"
    ) {
      return JSON.stringify(current);
    }
    if (typeof current === "number") {
      return Number.isFinite(current) ? JSON.stringify(current) : "null";
    }
    if (typeof current !== "object") {
      throw new TypeError("Unsupported output value");
    }
    if (seen.has(current)) throw new TypeError("Cyclic output value");

    seen.add(current);
    let encoded;
    if (Array.isArray(current)) {
      encoded = `[${current.map((item) => encode(item)).join(",")}]`;
    } else {
      encoded = `{${Object.keys(current)
        .sort(compareCodePoints)
        .map((key) => `${JSON.stringify(key)}:${encode(current[key])}`)
        .join(",")}}`;
    }
    seen.delete(current);
    return encoded;
  }

  return encode(value);
}

function renderActivityHtml(input, engine = defaultEngine) {
  const rendered = engine.render(input);
  if (!rendered.ok) return rendered;

  const title = rendered.structure.title;
  const goal = rendered.structure.goal;
  const instructions = rendered.structure.instructions;
  const data = stableStringify(rendered.structure);
  const html =
    "<!doctype html>" +
    '<html lang="es-MX"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<title>${escapeHtml(title)}</title></head>` +
    '<body><main class="aulion-activity">' +
    `<h1>${escapeHtml(title)}</h1>` +
    `<p>${escapeHtml(goal)}</p>` +
    `<p>${escapeHtml(instructions)}</p>` +
    `<pre>${escapeHtml(data)}</pre>` +
    "</main></body></html>";

  return { ok: true, html };
}

const PARAMETERIZED_MATH_OPERATIONS = Object.freeze([
  "addition",
  "subtraction",
  "multiplication",
  "division",
]);

const MATH_OPERATION_LABELS = Object.freeze({
  addition: "sumas",
  subtraction: "restas",
  multiplication: "multiplicaciones",
  division: "divisiones",
});

const MATH_OPERATION_SYMBOLS = Object.freeze({
  addition: "+",
  subtraction: "−",
  multiplication: "×",
  division: "÷",
});

function seededRandom(seed) {
  let state = hashText(seed) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function integerBetween(source, min, max) {
  return min + Math.floor(source() * (max - min + 1));
}

function buildParameterizedMathActivity(input) {
  const errors = [];
  const record = ensureRecord(input, "input", errors);
  const operation = readEnum(
    record.operation,
    "operation",
    errors,
    PARAMETERIZED_MATH_OPERATIONS,
    "multiplication",
  );
  const questionCount = readInteger(
    record.questionCount,
    "questionCount",
    errors,
    { min: 1, max: 20, fallback: 4 },
  );
  const minOperand = readInteger(
    record.minOperand,
    "minOperand",
    errors,
    { min: 0, max: 1000, fallback: 1 },
  );
  const maxOperand = readInteger(
    record.maxOperand,
    "maxOperand",
    errors,
    { min: 0, max: 1000, fallback: 10 },
  );
  const pointsPerQuestion = readInteger(
    record.pointsPerQuestion,
    "pointsPerQuestion",
    errors,
    { min: 1, max: 10, fallback: 1 },
  );
  const seed = readText(record.seed, "seed", errors, {
    max: 120,
    fallback: "aulion-matematicas",
  });

  if (maxOperand < minOperand) {
    addIssue(
      errors,
      "maxOperand",
      "range_invalid",
      "maxOperand debe ser mayor o igual que minOperand.",
    );
  }
  if (operation === "division" && minOperand < 1) {
    addIssue(
      errors,
      "minOperand",
      "division_by_zero",
      "Las divisiones requieren operandos mayores que cero.",
    );
  }
  if (errors.length > 0) return invalidActivity(errors);

  const random = seededRandom(`${seed}:${operation}`);
  const prompts = new Set();
  const questions = [];

  for (
    let attempt = 0;
    attempt < questionCount * 80 && questions.length < questionCount;
    attempt += 1
  ) {
    let left = integerBetween(random, minOperand, maxOperand);
    let right = integerBetween(random, minOperand, maxOperand);

    if (operation === "subtraction" && right > left) {
      [left, right] = [right, left];
    }
    if (operation === "division" && right === 0) {
      right = 1;
    }

    let result;
    let dividend = left;
    let divisor = right;
    if (operation === "addition") {
      result = left + right;
    } else if (operation === "subtraction") {
      result = left - right;
    } else if (operation === "multiplication") {
      result = left * right;
    } else {
      dividend = left * right;
      divisor = right;
      result = left;
    }

    const prompt =
      operation === "division"
        ? `¿Cuánto es ${dividend} ÷ ${divisor}?`
        : `¿Cuánto es ${left} ${MATH_OPERATION_SYMBOLS[operation]} ${right}?`;
    if (prompts.has(prompt)) continue;
    prompts.add(prompt);

    const distractors = [];
    for (const delta of [1, -1, 2, -2, 3, -3, 10, -10]) {
      const candidate = result + delta;
      if (
        Number.isInteger(candidate) &&
        candidate >= 0 &&
        candidate !== result &&
        !distractors.includes(candidate)
      ) {
        distractors.push(candidate);
      }
      if (distractors.length === 3) break;
    }
    if (distractors.length < 3) {
      return invalidActivity([
        {
          field: "operation",
          code: "generation_exhausted",
          message: "No se pudieron construir cuatro opciones distintas.",
        },
      ]);
    }

    const id = `q${questions.length + 1}`;
    const optionValues = deterministicOrder(
      [String(result), ...distractors.map(String)],
      `${seed}:${id}:options`,
    );
    const expression =
      operation === "division"
        ? `${dividend} ÷ ${divisor} = ${result}`
        : `${left} ${MATH_OPERATION_SYMBOLS[operation]} ${right} = ${result}`;

    questions.push({
      id,
      prompt,
      options: optionValues,
      answer: optionValues.indexOf(String(result)),
      points: pointsPerQuestion,
      explanation: `El cálculo es ${expression}.`,
    });
  }

  if (questions.length !== questionCount) {
    return invalidActivity([
      {
        field: "questionCount",
        code: "generation_exhausted",
        message:
          "El rango no permite generar la cantidad solicitada de ejercicios distintos.",
      },
    ]);
  }

  const activity = {
    type: "assessment",
    title: `Práctica de ${MATH_OPERATION_LABELS[operation]}`,
    goal: `Resolver ${MATH_OPERATION_LABELS[operation]} con procedimiento verificable.`,
    instructions:
      "Resuelve cada ejercicio y comprueba tu procedimiento antes de revisar la clave.",
    parameters: { questions },
  };
  const prepared = defaultEngine.prepare(activity);
  if (!prepared.ok) return prepared;

  return {
    ok: true,
    provider: "deterministic",
    activity: prepared.activity,
    answerKey: questions.map(({ id, answer, options, explanation }) => ({
      questionId: id,
      correctIndex: answer,
      correctValue: options[answer],
      explanation,
    })),
    totalPoints: questionCount * pointsPerQuestion,
    isOfficialGrade: false,
  };
}

const defaultEngine = createActivityEngine();

function registerActivityType(definition, options) {
  return defaultEngine.register(definition, options);
}

function getActivityType(type) {
  return defaultEngine.get(type);
}

function listActivityTypes() {
  return defaultEngine.list();
}

function describeActivityTypes() {
  return defaultEngine.manifests();
}

function prepareActivity(input) {
  return defaultEngine.prepare(input);
}

function validateActivity(input) {
  return defaultEngine.validate(input);
}

function renderActivity(input) {
  return defaultEngine.render(input);
}

function evaluateActivity(input, response) {
  return defaultEngine.evaluate(input, response);
}

function resetActivity(input) {
  return defaultEngine.reset(input);
}

function printableActivity(input) {
  return defaultEngine.printable(input);
}

export {
  ACTIVITY_TYPE_NAMES,
  PARAMETERIZED_MATH_OPERATIONS,
  ActivityRegistry,
  buildParameterizedMathActivity,
  createActivityEngine,
  compareFractions,
  defineActivityType,
  describeActivityTypes,
  deterministicOrder,
  escapeHtml,
  evaluateActivity,
  formatFraction,
  getActivityType,
  listActivityTypes,
  normalizeFraction,
  prepareActivity,
  printableActivity,
  reduceFraction,
  registerActivityType,
  renderActivity,
  renderActivityHtml,
  resetActivity,
  stableStringify,
  tokenizeCloze,
  validateActivity,
};
