import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createActivityEngine, ACTIVITY_TYPE_NAMES } from '../../panel/js/activity-engine.js';
import { validateProposal, validateEvaluationPlan } from '../../panel/js/core.js';
import { buildOffer } from '../../panel/js/agent.js';
const base=new URL('../../skills/aulion/',import.meta.url);
const engine=createActivityEngine();
const manifest=JSON.parse(await readFile(new URL('../../panel/panel.json',import.meta.url),'utf8'));
const props=manifest.agent.actions.find(a=>a.name==='submit_activity').input.properties;
for(const type of ACTIVITY_TYPE_NAMES) {
  test(`R9 skill: ${type}, ejemplo local, clave, respuesta negativa y propuesta wire`,async()=>{
    const {good,bad,level,why,...input}=JSON.parse(await readFile(new URL(`assets/examples/${type}.json`,base),'utf8'));
    assert.ok(why && level); assert.equal(input.type,type);
    const p=engine.prepare(input); assert.ok(p.ok,JSON.stringify(p.errors));
    for(const method of ['render','reset','printable']) {const result=engine[method](p.activity);assert.ok(result.ok,JSON.stringify(result.errors));}
    const a=engine.evaluate(p.activity,good), b=engine.evaluate(p.activity,bad);
    assert.ok(a.ok,JSON.stringify(a.errors)); assert.ok(b.ok,JSON.stringify(b.errors));
    if(type==='assessment') {assert.equal(a.result.score,a.result.maxScore); assert.ok(b.result.score<a.result.score);assert.equal(a.result.isOfficialGrade,false);}
    else if(type==='flashcards') {assert.equal(a.result.knownCount,2);assert.equal(b.result.knownCount,0);assert.equal(a.result.isLearningScore,false);}
    else {assert.equal(a.result.correct,true,JSON.stringify(a));assert.equal(b.result.correct,false,JSON.stringify(b));}
    const ctx={requestId:`R9-${type}`,workflow:'lesson_activity',durationMinutes:15,reference:null,includeActivity:true};
    const wire={requestId:ctx.requestId,attemptId:`R9-${type}-1`,baseRevision:'r0',kind:'lesson_activity',title:input.title,objective:input.goal,alignmentStatus:'unverified_requires_review',includeActivity:true,segments:[{label:'Práctica y revisión',minutes:15,instruction:input.instructions,resource:'papel y proyector'}],questions:[],componentType:type,componentParametersJson:JSON.stringify(input.parameters)};
    assert.ok(Object.keys(wire).every(k=>Object.hasOwn(props,k)));
    assert.ok(wire.componentParametersJson.length<=props.componentParametersJson.maxLength);
    const local={...wire,componentParameters:JSON.parse(wire.componentParametersJson)};delete local.componentParametersJson;
    const checked=validateProposal(local,ctx);assert.ok(checked.valid,JSON.stringify(checked.errors));
  });
}
test('R9 skill: oferta actual referencia skill y conserva consentimiento',()=>{
  const offer=buildOffer({requestId:'R9-TEST',workflow:'lesson_activity',revision:'r0'},'Crea una actividad de práctica.');
  assert.match(offer.text,/skills\/aulion\/SKILL\.md/);assert.deepEqual(offer.files,[]);
  assert.equal(manifest.agent.actions.length,3);assert.deepEqual(manifest.permissions,['agent']);
});
test('R9 skill: transporte JSON de plan de evaluación admitido',async()=>{
  assert.equal(props.referenceId.type,'string');assert.equal(props.evaluationPlanJson.type,'string');assert.equal(props.evaluationPlanJson.maxLength,4000);
  const rubric={mode:'rubric',criteria:[{id:'p',label:'Procedimiento',levels:[{label:'No presenta procedimiento',points:0},{label:'Procedimiento verificable',points:2}]}]};
  assert.equal(validateEvaluationPlan(rubric).valid,true);
  assert.match(await readFile(new URL('references/OUTPUTS.md',base),'utf8'),/evaluationPlanJson/);
});
test('R9 skill: clase sin actividad, sin referencia, sin componente',()=>{
 const ctx={requestId:'R9-PLAN',workflow:'lesson_activity',durationMinutes:15,reference:null,includeActivity:false};
 const proposal={requestId:ctx.requestId,attemptId:'R9-PLAN-1',baseRevision:'r0',kind:'lesson_activity',title:'Explicar el ciclo del agua',objective:'Distinguir evaporación y condensación.',includeActivity:false,alignmentStatus:'unverified_requires_review',segments:[{label:'Explicación',minutes:15,instruction:'Explicar ambos cambios con un dibujo y sintetizar sus diferencias.',resource:'pizarrón'}],questions:[]};
 assert.equal(validateProposal(proposal,ctx).valid,true);
 assert.equal(validateProposal({...proposal,componentType:'cloze',componentParameters:{}},ctx).valid,false);
});
