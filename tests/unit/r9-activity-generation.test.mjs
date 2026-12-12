import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {listActivityTemplates,describeActivityTemplate,buildActivityFromTemplate,buildMathFromParameters} from '../../panel/js/activity-templates.js';
import {transformActivity,extractQuestionBank,buildAssessmentFromBank} from '../../panel/js/activity-transformers.js';
import {createActivityEngine,describeActivityTypes} from '../../panel/js/activity-engine.js';
import {validateProposal,submitProposal,createInitialState,approveProposal} from '../../panel/js/core.js';
import {renderActivityHtml,renderPrintableSheet,renderAnswerKey} from '../../panel/js/export.js';
const engine=createActivityEngine();
const read=async type=>JSON.parse(await readFile(new URL(`../../skills/aulion/assets/examples/${type}.json`,import.meta.url),'utf8'));
const input=async type=>{const {good,bad,level,why,...x}=await read(type);return x;};
const meta={title:'Actividad de prueba',goal:'Aplicar un conocimiento verificable.',instructions:'Resuelve y comprueba tu respuesta.'};
const math={...meta,operation:'multiplication',questionCount:5,minOperand:12,maxOperand:35,pointsPerQuestion:2,seed:'sintetico-2026'};
const confirm=x=>assert.equal(x.ok,true,JSON.stringify(x.errors));
const reject=(x,code)=>{assert.equal(x.ok,false,JSON.stringify(x));if(code)assert.ok(x.errors.some(e=>e.code===code),JSON.stringify(x.errors));};
const changed={
 'fraction-lab':p=>({...p,left:{numerator:1,denominator:3},right:{numerator:2,denominator:6}}),
 'number-line':p=>({...p,min:0,max:20,step:5,target:15,prompt:'Ubica quince.'}),
 geometry:p=>({...p,width:8,height:5}),
 charts:p=>({...p,chartType:'table',question:'value',target:p.categories[0].label}),
 matching:p=>({...p,pairs:[{left:'Red',right:'Rojo'},{left:'Blue',right:'Azul'}]}),
 classification:p=>({categories:['Par','Impar'],items:[{text:'6',category:'Par'},{text:'9',category:'Impar'}]}),
 timeline:p=>({events:[{label:'Acontecimiento uno',date:'1900'},{label:'Acontecimiento dos',date:'1910'}]}),
 ordering:p=>({items:['Medir','Registrar','Comparar']}),
 cloze:p=>({template:'La Tierra tiene un satélite natural: la {{1}}.',answers:['Luna']}),
 assessment:p=>({questions:[{id:'q-a',prompt:'¿Cuánto es 7 × 8?',options:['54','56','64'],answer:1,points:2,explanation:'Siete grupos de ocho suman 56.'}]}),
 diagram:p=>({nodes:[{id:'a',prompt:'Centro del sistema solar',answer:'Sol'},{id:'b',prompt:'Planeta donde vivimos',answer:'Tierra'}],links:[{from:'b',to:'a',label:'Orbita'}]}),
 flashcards:p=>({cards:[{id:'x',front:'¿Qué mide el perímetro?',back:'Longitud del contorno.'}]})
};
const changedResponses={
 'fraction-lab':{prediction:'='},'number-line':{value:15},geometry:{answer:40},
 matching:{matches:[{left:'Red',right:'Rojo'},{left:'Blue',right:'Azul'}]},classification:{assignments:[{item:'6',category:'Par'},{item:'9',category:'Impar'}]},timeline:{order:['Acontecimiento uno','Acontecimiento dos']},ordering:{order:['Medir','Registrar','Comparar']},cloze:{answers:['Luna']},assessment:{answers:[{questionId:'q-a',optionIndex:1}]},diagram:{labels:[{id:'a',label:'Sol'},{id:'b',label:'Tierra'}]},flashcards:{knownCardIds:['x']}
};
for(const t of listActivityTemplates()){
 test(`R9 plantilla ${t.type}: esquema real, dos contenidos, validación wire y exportaciones`,async()=>{
   const asset=JSON.parse(await readFile(new URL(`../../skills/aulion/assets/templates/${t.type}.json`,import.meta.url),'utf8'));
   assert.deepEqual(asset,t);assert.deepEqual(t.parameterSchema,describeActivityTypes().find(x=>x.type===t.type).schema.parameters);
   const {good,bad,level,why,...original}=await read(t.type);
   const snapshot=JSON.stringify(original);
   const r=buildActivityFromTemplate(original);confirm(r);assert.equal(JSON.stringify(original),snapshot);
   const correct=engine.evaluate(r.activity,good);const wrong=engine.evaluate(r.activity,bad);confirm(correct);confirm(wrong);
   if(t.type==='assessment'){assert.equal(correct.result.score,correct.result.maxScore);assert.ok(wrong.result.score<correct.result.score);}
   else if(t.type==='flashcards'){assert.ok(correct.result.knownCount>wrong.result.knownCount);}
   else {assert.equal(correct.result.correct,true);assert.equal(wrong.result.correct,false);}
   const v=buildActivityFromTemplate({...original,...meta,parameters:changed[t.type](original.parameters)});confirm(v);assert.notEqual(v.wire.componentParametersJson,r.wire.componentParametersJson);
   const resp=t.type==='charts'?{value:original.parameters.categories[0].value}:changedResponses[t.type];
   const evaluated=engine.evaluate(v.activity,resp);confirm(evaluated);
   if(t.type==='assessment')assert.equal(evaluated.result.score,evaluated.result.maxScore);
   else if(t.type==='flashcards')assert.equal(evaluated.result.knownCount,1);
   else assert.equal(evaluated.result.correct,true);
   const ctx={requestId:`GEN-${t.type}`,contextId:'GEN',workflow:'lesson_activity',durationMinutes:15,reference:null,includeActivity:true};
   const proposal={requestId:ctx.requestId,attemptId:`GEN-${t.type}-1`,baseRevision:'r0',kind:'lesson_activity',title:v.activity.title,objective:v.activity.goal,alignmentStatus:'unverified_requires_review',includeActivity:true,segments:[{label:'Práctica',minutes:15,instruction:v.activity.instructions,resource:'papel'}],questions:[],componentType:t.type,componentParameters:JSON.parse(v.wire.componentParametersJson)};
   assert.ok(v.wire.componentParametersJson.length<=4000);assert.equal(validateProposal(proposal,ctx).valid,true);
   const submitted=submitProposal(createInitialState(ctx),proposal,ctx);assert.equal(submitted.ok,true);assert.equal(submitted.valid,true);
   const approved=approveProposal(submitted.state,submitted.revision);assert.equal(approved.ok,true);
   for(const fn of [renderActivityHtml,renderPrintableSheet,renderAnswerKey])assert.match(fn(approved.state),/^<!doctype html>/i);
   const badInput=structuredClone(original);badInput.parameters.unsupported=true;reject(buildActivityFromTemplate(badInput),'unknown_field');
 });
}
for(const operation of ['addition','subtraction','multiplication','division'])test(`R9 cálculo exacto ${operation}: reproducible, clave y puntuación`,()=>{
 const a=buildMathFromParameters({...math,operation});const b=buildMathFromParameters({...math,operation});confirm(a);assert.deepEqual(a,b);
 const c=buildMathFromParameters({...math,operation,seed:'otra-semilla'});confirm(c);assert.notDeepEqual(a.activity.parameters.questions,c.activity.parameters.questions);
 const questions=a.activity.parameters.questions;assert.equal(questions.length,5);assert.equal(a.totalPoints,10);assert.equal(a.isOfficialGrade,false);
 for(const q of questions){const [,x,op,y]=q.prompt.match(/(\d+) ([+−×÷]) (\d+)/u);const l=+x,r=+y;const result=op==='+'?l+r:op==='−'?l-r:op==='×'?l*r:l/r;assert.equal(Number(q.options[q.answer]),result);assert.equal(new Set(q.options).size,4);assert.ok(q.explanation.includes(String(result)));}
 const correct=engine.evaluate(a.activity,{answers:questions.map(q=>({questionId:q.id,optionIndex:q.answer}))});confirm(correct);assert.equal(correct.result.score,10);
});
test('R9 parámetros inválidos y límite de transporte no truncan contenido',async()=>{
 reject(buildMathFromParameters({...math,operation:'division',minOperand:0}));reject(buildMathFromParameters({...math,questionCount:null}),'type');reject(buildMathFromParameters({...math,minOperand:1,maxOperand:1}));
 const a=await input('charts');a.parameters.categories=[{label:'A',value:2},{label:'B',value:2}];a.parameters.question='max';delete a.parameters.target;reject(buildActivityFromTemplate(a),'ambiguous_extreme');
 const bank=await input('assessment');bank.parameters.questions=Array.from({length:20},(_,i)=>({id:`q${i}`,prompt:`Pregunta ${i}: ${'razonamiento '.repeat(15)}`,options:['A','B'],answer:0,points:1,explanation:'Comprueba la evidencia antes de responder. '.repeat(8)}));reject(buildActivityFromTemplate(bank),'wire_limit');
 const q=await input('assessment');q.parameters.questions[0].extra='no permitido';reject(buildActivityFromTemplate(q),'unknown_field');
 const cloze=await input('cloze');const built=buildActivityFromTemplate(cloze);confirm(built);assert.equal(Object.hasOwn(JSON.parse(built.wire.componentParametersJson),'tokens'),false);
 reject(buildActivityFromTemplate({...cloze,title:'<script>alert(1)</script>'}));reject(buildActivityFromTemplate({...cloze,parameters:JSON.parse('{"__proto__":{"x":1}}')}),'unknown_field');
 assert.equal(describeActivityTemplate('crossword'),null);
});
test('R9 correspondencias → tarjetas → correspondencias, conservación y revisión',async()=>{
 const source=await input('matching'), original=JSON.stringify(source);const origin={sourceId:'act-1',sourceRevision:'r3'};
 const cards=transformActivity({source,targetType:'flashcards',metadata:meta,origin});confirm(cards);assert.deepEqual(cards.activity.parameters.cards.map(c=>({left:c.front,right:c.back})),source.parameters.pairs);assert.deepEqual(cards.conversion.origin,origin);assert.equal(cards.requiresTeacherReview,true);assert.equal(cards.conversion.interactionChanged,true);
 const back=transformActivity({source:cards.activity,targetType:'matching',metadata:meta});confirm(back);assert.deepEqual(back.activity.parameters.pairs,source.parameters.pairs);assert.equal(JSON.stringify(source),original);
});
test('R9 conversiones incompatibles no recortan, no inventan ni mezclan identidad',async()=>{
 const a=await input('flashcards');a.parameters.cards[1].back=a.parameters.cards[0].back;reject(transformActivity({source:a,targetType:'matching',metadata:meta}));
 a.parameters.cards=[{id:'x',front:'A',back:'B'.repeat(161)},{id:'y',front:'C',back:'D'}];reject(transformActivity({source:a,targetType:'matching',metadata:meta}));
 const source=await input('assessment');reject(transformActivity({source,targetType:'flashcards',metadata:meta}),'unsupported_transform');
 reject(transformActivity({source:await input('matching'),targetType:'flashcards',metadata:meta,origin:{sourceId:'../private',sourceRevision:'r1'}}),'invalid_id');
});
test('R9 banco → evaluación/ficha: selección, puntos, claves y procedencia',async()=>{
 const source=await input('assessment');const bank=extractQuestionBank({source,origin:{sourceId:'act-2',sourceRevision:'r4'}});confirm(bank);const ids=bank.bank.questions.map(q=>q.id).reverse();
 const b=buildAssessmentFromBank({bank:bank.bank,questionIds:ids,metadata:meta});confirm(b);assert.deepEqual(b.activity.parameters.questions,source.parameters.questions.slice().reverse());assert.equal(b.selection.totalPoints,4);assert.deepEqual(b.selection.origin,bank.bank.origin);assert.equal(b.printable.ok,true);
 const selected=buildAssessmentFromBank({bank:bank.bank,questionIds:[ids[0]],metadata:meta});confirm(selected);assert.equal(selected.selection.totalPoints,2);assert.deepEqual(selected.selection.omittedIds,[ids[1]]);
 reject(buildAssessmentFromBank({bank:bank.bank,questionIds:[ids[0],ids[0]],metadata:meta}),'invalid_selection');reject(buildAssessmentFromBank({bank:bank.bank,questionIds:['missing'],metadata:meta}),'invalid_selection');
 const bad=structuredClone(bank.bank);bad.questions[1].answer=99;reject(buildAssessmentFromBank({bank:bad,questionIds:[ids[1]],metadata:meta}));
});
test('R9 CLI agente: stdin JSON, salida tipada y errores explícitos',()=>{
 const script=fileURLToPath(new URL('../../scripts/activity-generation.mjs',import.meta.url));
 const call=(args,input='')=>spawnSync(process.execPath,[script,...args],{input,encoding:'utf8'});
 const list=call(['list']);assert.equal(list.status,0);assert.equal(JSON.parse(list.stdout).templates.length,12);
 const generated=call(['math'],JSON.stringify(math));assert.equal(generated.status,0);assert.equal(JSON.parse(generated.stdout).ok,true);
 const bad=call(['math'],'{');assert.equal(bad.status,2);assert.equal(JSON.parse(bad.stdout).ok,false);
 const unknown=call(['describe','missing']);assert.equal(unknown.status,2);
 const large=call(['build'],'x'.repeat(128001));assert.equal(large.status,2);
});
