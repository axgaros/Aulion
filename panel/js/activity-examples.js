// Generated from R9 canonical examples.
export const SAMPLES = [
  {
    "type": "fraction-lab",
    "title": "¿La misma parte de una hoja?",
    "goal": "Comparar dos fracciones de un entero del mismo tamaño.",
    "instructions": "Predice la relación entre las partes de dos hojas iguales. Comprueba con productos cruzados y explica tu predicción.",
    "parameters": {
      "left": {
        "numerator": 2,
        "denominator": 3
      },
      "right": {
        "numerator": 3,
        "denominator": 4
      },
      "prompt": "¿Cuál hoja tiene mayor parte coloreada?"
    }
  },
  {
    "type": "number-line",
    "title": "Temperatura bajo cero",
    "goal": "Interpretar la posición de un entero negativo respecto de cero.",
    "instructions": "Ubica la temperatura de cuatro grados bajo cero. Explica qué significa estar a la izquierda de cero.",
    "parameters": {
      "min": -10,
      "max": 10,
      "step": 2,
      "target": -4,
      "prompt": "Ubica cuatro grados bajo cero."
    }
  },
  {
    "type": "geometry",
    "title": "Papel para cubrir una tarjeta",
    "goal": "Calcular área de un rectángulo a partir de sus dimensiones.",
    "instructions": "Calcula cuántos centímetros cuadrados se necesitan para cubrir una tarjeta de 7 por 4 cm.",
    "parameters": {
      "shape": "rectangle",
      "question": "area",
      "width": 7,
      "height": 4,
      "unit": "cm"
    }
  },
  {
    "type": "charts",
    "title": "Registro de semillas",
    "goal": "Interpretar datos de una tabla y localizar la categoría de mayor valor.",
    "instructions": "Los datos son inventados para practicar. Identifica qué bandeja contiene más semillas germinadas y explica cómo lo sabes.",
    "parameters": {
      "chartType": "bar",
      "question": "max",
      "categories": [
        {
          "label": "Bandeja A",
          "value": 7
        },
        {
          "label": "Bandeja B",
          "value": 11
        },
        {
          "label": "Bandeja C",
          "value": 4
        }
      ]
    }
  },
  {
    "type": "matching",
    "title": "Vocabulario en contexto",
    "goal": "Relacionar expresiones inglesas con su significado en español.",
    "instructions": "Relaciona cada expresión con su traducción. Después usa una en una frase propia.",
    "parameters": {
      "pairs": [
        {
          "left": "Apple in a lunchbox",
          "right": "Manzana en una lonchera"
        },
        {
          "left": "Book on a desk",
          "right": "Libro sobre un escritorio"
        },
        {
          "left": "Water in a bottle",
          "right": "Agua en una botella"
        }
      ]
    }
  },
  {
    "type": "classification",
    "title": "Objetos y formas",
    "goal": "Agrupar objetos conocidos por la forma de su superficie.",
    "instructions": "Con ayuda del docente, señala los objetos que pueden rodar como una pelota y los que tienen caras planas como una caja.",
    "parameters": {
      "categories": [
        "Redondo",
        "Con caras planas"
      ],
      "items": [
        {
          "text": "Pelota",
          "category": "Redondo"
        },
        {
          "text": "Cubo de juguete",
          "category": "Con caras planas"
        },
        {
          "text": "Canica",
          "category": "Redondo"
        },
        {
          "text": "Caja rectangular",
          "category": "Con caras planas"
        }
      ]
    }
  },
  {
    "type": "timeline",
    "title": "Diario de una planta",
    "goal": "Ordenar observaciones registradas en días diferentes.",
    "instructions": "Ordena las observaciones de este diario ficticio desde la más antigua a la más reciente.",
    "parameters": {
      "events": [
        {
          "label": "Inicia la germinación del frijol",
          "date": "Día 2"
        },
        {
          "label": "Aparece el tallo",
          "date": "Día 5"
        },
        {
          "label": "Se observan hojas abiertas",
          "date": "Día 9"
        }
      ]
    }
  },
  {
    "type": "ordering",
    "title": "Resolver y comprobar",
    "goal": "Reconocer una secuencia de resolución de problemas.",
    "instructions": "Ordena estos pasos según el método de cuatro etapas que indica el docente, desde leer hasta comprobar.",
    "parameters": {
      "items": [
        "Leer el enunciado completo",
        "Identificar datos y pregunta",
        "Elegir operación y resolver",
        "Comprobar resultado con los datos"
      ]
    }
  },
  {
    "type": "cloze",
    "title": "Cambios de estado",
    "goal": "Identificar los nombres de cambios de estado del agua.",
    "instructions": "Completa con los términos científicos de cambio de estado que corresponden. Usa evaporación y condensación.",
    "parameters": {
      "template": "Cuando agua líquida pasa a vapor en su superficie ocurre la {{1}}. Cuando el vapor pasa a agua líquida ocurre la {{2}}.",
      "answers": [
        "evaporación",
        "condensación"
      ]
    }
  },
  {
    "type": "assessment",
    "title": "Descuentos y precio original",
    "goal": "Resolver porcentajes directos e inversos con una única respuesta numérica.",
    "instructions": "Resuelve ambas situaciones, registra tus cálculos en papel y comprueba la opción elegida.",
    "parameters": {
      "questions": [
        {
          "id": "q1",
          "prompt": "Una mochila de 240 pesos tiene 25 por ciento de descuento. ¿Cuánto se paga?",
          "options": [
            "60 pesos",
            "215 pesos",
            "180 pesos",
            "300 pesos"
          ],
          "answer": 2,
          "points": 2,
          "explanation": "El descuento es 240 dividido entre 4, igual a 60. Se paga 240 menos 60."
        },
        {
          "id": "q2",
          "prompt": "Un artículo cuesta 120 pesos después de un descuento de 20 por ciento. ¿Cuál era su precio original?",
          "options": [
            "150 pesos",
            "144 pesos",
            "96 pesos",
            "100 pesos"
          ],
          "answer": 0,
          "points": 2,
          "explanation": "120 representa 80 por ciento del precio inicial. Divide 120 entre 0.8 para obtener 150."
        }
      ]
    }
  },
  {
    "type": "diagram",
    "title": "Relación entre materia y energía",
    "goal": "Identificar un proceso vegetal y su fuente de carbono.",
    "instructions": "Escribe el nombre del proceso y del gas descrito. Explica la relación señalada en el diagrama.",
    "parameters": {
      "nodes": [
        {
          "id": "n1",
          "prompt": "Proceso por el que la planta incorpora energía luminosa para producir azúcares",
          "answer": "fotosíntesis"
        },
        {
          "id": "n2",
          "prompt": "Gas del aire que la planta utiliza como fuente de carbono",
          "answer": "dióxido de carbono"
        }
      ],
      "links": [
        {
          "from": "n2",
          "to": "n1",
          "label": "Aporta carbono"
        }
      ]
    }
  },
  {
    "type": "flashcards",
    "title": "Conceptos de estadística",
    "goal": "Recuperar significados de medidas estadísticas antes de comprobarlos.",
    "instructions": "Intenta explicar el frente sin mirar la respuesta. Voltea y compara con tu explicación; marca conocidas sólo si puedes justificarlas.",
    "parameters": {
      "cards": [
        {
          "id": "c1",
          "front": "¿Qué es la mediana?",
          "back": "Valor central de datos ordenados. Si hay dos centrales, se calcula su promedio."
        },
        {
          "id": "c2",
          "front": "¿Qué es la moda?",
          "back": "Valor o valores de mayor frecuencia. Puede haber más de uno."
        }
      ]
    }
  }
];
