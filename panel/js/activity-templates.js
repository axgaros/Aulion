/* Aulion R9 — internal authoring helpers, no UI, I/O or external runtime.
 * The existing registry remains the authority for rendering and scoring.
 */
import { describeActivityTypes, prepareActivity, buildParameterizedMathActivity, deterministicOrder } from './activity-engine.js';

export const TEMPLATE_VERSION = 1;
export const PARAMETER_WIRE_LIMIT = 4000;
const own = (obj, key) => Object.hasOwn(obj, key);
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const clone = v => JSON.parse(JSON.stringify(v));
export const failure = (field, code, message) => ({ok:false, code:'invalid_template_input', errors:[{field,code,message}]});
const manifests = new Map(describeActivityTypes().map(m => [m.type,m]));
const rules = {
  'fraction-lab': ['Comparar fracciones de un mismo entero.', 'Denominador 1–12 y numerador 0–denominador; una comparación por recurso.', 'Verificar por productos cruzados; no revelar el signo en la consigna.'],
  'number-line': ['Localizar enteros e interpretar escalas.', 'Intervalo -1000..1000; paso positivo; máximo 31 marcas; extremo y objetivo alineados.', 'No usar decimales ni fracciones directas.'],
  geometry: ['Calcular área o perímetro a partir de dimensiones.', 'Rectángulo: width y height; cuadrado: width (height igual si se da); triángulo: base y height, sólo área. Dimensiones 1–1000.', 'Usar unidades coherentes; no prometer perímetro triangular.'],
  charts: ['Leer e interpretar una tabla o gráfica de barras.', '2–12 categorías, valores enteros 0–1000000. Para value, target existente; para min/max, extremo único.', 'Etiquetar datos sintéticos como tales; comprobar fuente para datos reales.'],
  matching: ['Relacionar conceptos con una única correspondencia.', '2–12 pares; cada lado único; textos hasta 160 caracteres.', 'Evitar polisemia y parejas intercambiables.'],
  classification: ['Clasificar casos bajo un criterio explícito.', '2–6 categorías y 2–20 elementos; cada categoría debe existir.', 'Usar categorías excluyentes para los elementos elegidos.'],
  timeline: ['Ordenar acontecimientos en una cronología.', '2–12 eventos en orden correcto, fecha opcional.', 'Verificar hechos y cronología; no exigir orden arbitrario de sucesos simultáneos.'],
  ordering: ['Ordenar pasos o elementos con un criterio verificable.', '2–12 textos distintos en orden correcto.', 'No utilizar secuencias con más de un orden legítimo.'],
  cloze: ['Recuperar términos dentro de un texto comprensible.', '1–12 respuestas; cada marcador {{n}} exactamente una vez; respuestas hasta 120 caracteres.', 'Redactar para una sola respuesta válida por hueco; no añadir variantes no soportadas.'],
  assessment: ['Practicar mediante reactivos objetivos de respuesta única.', '1–20 preguntas, 2–6 opciones, answer índice desde cero, puntos 1–10, explicación.', 'Comprobar cada clave y distractor; máximo de 4000 caracteres puede limitar cantidad.'],
  diagram: ['Identificar etiquetas y relaciones en una estructura.', '1–20 nodos, 0–30 enlaces entre IDs existentes.', 'No revelar etiqueta en el prompt; verificar relaciones, no simular mapa libre.'],
  flashcards: ['Recuperar conocimientos antes de ver la respuesta.', '1–30 tarjetas con ID, frente y reverso.', 'El autorreporte no es una calificación; comprobar significado del reverso.'],
};

export function listActivityTemplates() {
  return [...manifests.keys()].map(type => describeActivityTemplate(type));
}
export function describeActivityTemplate(type) {
  const m=manifests.get(type); if(!m) return null;
  return {templateVersion:TEMPLATE_VERSION,type,label:m.label,metadata:{title:'text 1–120',goal:'text 1–500',instructions:'text 1–1000'},parameterSchema:clone(m.schema.parameters),rules:[...rules[type]],example:`../examples/${type}.json`,wireLimit:PARAMETER_WIRE_LIMIT};
}
// Strict field allowlist; registry remains responsible for value validation and defaults.
function inspectFields(value,schema,path,errors,depth=0){
  if(errors.length>=40) return;
  if(depth>12){errors.push({field:path,code:'depth',message:'Estructura demasiado profunda.'});return;}
  if(schema==='text') return;
  if(schema.kind==='fraction') schema={kind:'record',fields:{numerator:{kind:'integer'},denominator:{kind:'integer'}}};
  if(schema.kind==='record'){
    if(!record(value)){errors.push({field:path,code:'record',message:'Se requiere un objeto.'});return;}
    for(const key of Object.keys(value)){
      if(!own(schema.fields,key)) errors.push({field:`${path}.${key}`,code:'unknown_field',message:'Campo no admitido; no se ignorará silenciosamente.'});
      else inspectFields(value[key],schema.fields[key],`${path}.${key}`,errors,depth+1);
      if(errors.length>=40) break;
    }
  } else if(schema.kind==='array'){
    if(!Array.isArray(value)){errors.push({field:path,code:'array',message:'Se requiere una lista.'});return;}
    if(value.length>100){errors.push({field:path,code:'array_limit',message:'Lista excesiva.'});return;}
    value.forEach((v,i)=>inspectFields(v,schema.item,`${path}[${i}]`,errors,depth+1));
  } else if(value===null || (schema.kind==='text'||schema.kind==='enum') && typeof value!=='string' || schema.kind==='integer' && !Number.isSafeInteger(value) || schema.kind==='boolean' && typeof value!=='boolean') {
    errors.push({field:path,code:'type',message:'Tipo explícito incorrecto.'});
  }
}
// Remove only engine-derived fields (e.g. cloze.tokens), never user content.
function project(value,schema){
  if(schema==='text') return value;
  if(schema.kind==='fraction') return {numerator:value.numerator,denominator:value.denominator};
  if(schema.kind==='record') return Object.fromEntries(Object.entries(schema.fields).filter(([k])=>own(value,k)).map(([k,s])=>[k,project(value[k],s)]));
  if(schema.kind==='array') return value.map(v=>project(v,schema.item));
  return value;
}
export function buildActivityFromTemplate(input){
  if(!record(input)) return failure('input','record','Se requiere un objeto JSON.');
  const template=describeActivityTemplate(input.type);
  if(!template) return failure('type','unknown','Familia no implementada.');
  const errors=[];
  for(const k of Object.keys(input)) if(!['type','title','goal','instructions','parameters','schemaVersion'].includes(k)) errors.push({field:k,code:'unknown_field',message:'Campo no admitido.'});
  for(const k of ['title','goal','instructions']) if(typeof input[k]!=='string'||!input[k].trim()) errors.push({field:k,code:'required',message:'Metadato docente explícito obligatorio.'});
  if(record(input.parameters)){
    const p=input.parameters;
    // These fields have registry defaults but authoring must state the pedagogical choice.
    const required={geometry:['shape','question','unit'],charts:['chartType','question'],assessment:[]}[input.type]||[];
    for(const k of required) if(!own(p,k)) errors.push({field:`parameters.${k}`,code:'required',message:'Decisión explícita requerida.'});
    if(input.type==='geometry' && p.shape==='triangle' && !own(p,'base')) errors.push({field:'parameters.base',code:'required',message:'Especifica la base del triángulo.'});
    if(input.type==='assessment' && Array.isArray(p.questions)) p.questions.forEach((q,i)=>{if(!record(q)||!own(q,'points')||typeof q.explanation!=='string'||!q.explanation.trim()) errors.push({field:`parameters.questions[${i}]`,code:'required',message:'Puntos y explicación explícitos obligatorios.'});});
  }
  inspectFields(input.parameters,template.parameterSchema,'parameters',errors);
  if(errors.length) return {ok:false,code:'invalid_template_input',errors:errors.slice(0,40)};
  const checked=prepareActivity(input);
  if(!checked.ok) return checked;
  const activity=checked.activity, p=activity.parameters;
  if(activity.type==='charts' && p.question!=='value'){
    const values=p.categories.map(c=>c.value), extreme=(p.question==='max'?Math.max:Math.min)(...values);
    if(values.filter(v=>v===extreme).length!==1) return failure('parameters.categories','ambiguous_extreme','El extremo debe ser único; cambia el criterio o los datos de práctica.');
  }
  if(activity.type==='assessment'){
    const prompts=p.questions.map(q=>q.prompt.normalize('NFC').toLocaleLowerCase('es'));
    if(new Set(prompts).size!==prompts.length) return failure('parameters.questions','duplicate_prompt','Hay preguntas con el mismo enunciado.');
  }
  if(activity.type==='flashcards' && new Set(p.cards.map(c=>c.front)).size!==p.cards.length) return failure('parameters.cards','duplicate_front','No repitas un frente con respuestas potencialmente distintas.');
  const parameters=project(p,template.parameterSchema);
  const componentParametersJson=JSON.stringify(parameters);
  if(componentParametersJson.length>PARAMETER_WIRE_LIMIT) return failure('componentParametersJson','wire_limit',`El recurso ocupa ${componentParametersJson.length} caracteres UTF-16; máximo ${PARAMETER_WIRE_LIMIT}. No se recortó contenido.`);
  // Prove the exact serialized output is consumable again by the existing engine.
  const roundtrip=prepareActivity({...activity,parameters:JSON.parse(componentParametersJson)});
  if(!roundtrip.ok) return roundtrip;
  return {ok:true,templateVersion:TEMPLATE_VERSION,activity:roundtrip.activity,wire:{componentType:activity.type,componentParametersJson},requiresTeacherReview:true};
}

// Preserve the existing generator; enrich distractors with computable operation-specific errors.
export function buildMathFromParameters(input){
  if(!record(input)) return failure('input','record','Se requiere un objeto JSON.');
  const allowed=['operation','questionCount','minOperand','maxOperand','pointsPerQuestion','seed','title','goal','instructions'];
  for(const k of Object.keys(input)) if(!allowed.includes(k)) return failure(k,'unknown_field','Parámetro no admitido.');
  for(const k of allowed) if(!own(input,k)) return failure(k,'required','Parámetro explícito requerido.');
  const {title,goal,instructions,...math}=input;
  for(const k of ['questionCount','minOperand','maxOperand','pointsPerQuestion']) if(!Number.isSafeInteger(math[k])) return failure(k,'type','Se requiere un entero explícito.');
  if(typeof math.seed!=='string'||!math.seed.trim()||typeof math.operation!=='string') return failure('seed/operation','type','Operación y semilla de texto explícitas.');
  const generated=buildParameterizedMathActivity(math);
  if(!generated.ok) return generated;
  let fallbackCount=0;
  const questions=generated.activity.parameters.questions.map(q=>{
    const m=q.prompt.match(/^¿Cuánto es (\d+) ([+\-−×÷]) (\d+)\?$/u);
    if(!m) throw new Error('Formato inesperado del generador matemático existente.');
    const a=Number(m[1]), b=Number(m[3]), op=math.operation;
    const answer=op==='addition'?a+b:op==='subtraction'?a-b:op==='multiplication'?a*b:a/b;
    if(!Number.isSafeInteger(answer)||String(answer)!==q.options[q.answer]) throw new Error('Inconsistencia en clave matemática.');
    const candidates=op==='addition'?[Math.abs(a-b),a*b,answer-10,answer+10]:op==='subtraction'?[a+b,b,answer-10,answer+10]:op==='multiplication'?[a+b,a*(b+1),a*(b-1),(a+1)*b,(a-1)*b]:[a-b,a*b,Math.floor(a/(b+1)),b,answer+1,answer-1];
    const distractors=[];
    const add=(v)=>{if(Number.isSafeInteger(v)&&v>=0&&v!==answer&&!distractors.includes(v)&&distractors.length<3)distractors.push(v);};
    candidates.forEach(add);
    if(distractors.length<3){fallbackCount++;q.options.filter((_,i)=>i!==q.answer).map(Number).forEach(add);}
    if(distractors.length!==3) throw new Error('No se pudieron conservar cuatro opciones distintas.');
    const options=deterministicOrder([answer,...distractors].map(String),`${math.seed}:${q.id}:r9-options`);
    const explanation=op==='addition'?`Suma ${a} y ${b}: ${answer}. Comprueba restando ${b} al total.`:op==='subtraction'?`Resta ${b} de ${a}: ${answer}. Comprueba que ${answer} + ${b} = ${a}.`:op==='multiplication'?`${a} × ${b} = ${answer}. Comprueba con ${a} grupos de ${b}.`:`${a} ÷ ${b} = ${answer}. Comprueba que ${answer} × ${b} = ${a}.`;
    return {...q,options,answer:options.indexOf(String(answer)),explanation};
  });
  const built=buildActivityFromTemplate({type:'assessment',title,goal,instructions,parameters:{questions}});
  if(!built.ok) return built;
  return {...built,provider:'deterministic',generation:{operation:math.operation,seed:math.seed,questionCount:questions.length,numericFallbackQuestions:fallbackCount},totalPoints:questions.reduce((s,q)=>s+q.points,0),isOfficialGrade:false};
}
