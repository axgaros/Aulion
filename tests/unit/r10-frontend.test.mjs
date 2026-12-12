import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAulionApp} from '../../panel/app.js';
import {SAMPLES} from '../../panel/js/activity-examples.js';
import {buildActivityFromTemplate} from '../../panel/js/activity-templates.js';
import {transformActivity,extractQuestionBank,buildAssessmentFromBank} from '../../panel/js/activity-transformers.js';
import {resolveMaterialRevision} from '../../panel/js/material-revisions.js';
import {validReferencePath,validateReferencePaths} from '../../panel/js/reference-paths.js';
const clone=structuredClone;
function host(){let stored=null, ports, canceled=false;const offers=[],saves=[];const sdk={on(){return ()=>{}},async ready(){},storage:{async get(key){return key==='aulion.p0'?clone(stored):null},async set(key,value){if(key==='aulion.p0')stored=clone(value)}},agent:{async respond(){},async offer(x){offers.push(x);return true}},files:{async save(blob,name){if(canceled){canceled=false;return false;}saves.push({name,text:await blob.text()});return true;}}};return {sdk,offers,saves,get stored(){return clone(stored)},get ports(){return ports},cancel(){canceled=true},async open(){return createAulionApp(sdk,{}, {mount(_root,p){ports=p;return{destroy(){},refresh(){}}}})}};}
const profile={levels:['primary'],organizationMode:'groups_first',grades:[5],grade:5,subjectNames:['Matemáticas'],groupNames:['5A'],defaultMinutes:30,onboardingCompleted:true,confirmed:true,resources:['papel'],referencePaths:['libros/mate.pdf','planeaciones/']};
async function setup(){const h=host();let app=await h.open();await h.ports.onSaveProfile(profile);return {h,app};}
for(const ex of SAMPLES)test('R10 local authoring and exact export: '+ex.type,async()=>{
 const data=JSON.parse(await readFile(new URL(`../../skills/aulion/assets/examples/${ex.type}.json`,import.meta.url),'utf8'));const {good,bad,level,why,...canonical}=data;assert.deepEqual(ex,canonical);
 const {h,app}=await setup();const result=await h.ports.onCreateLocalActivity(ex,{durationMinutes:15,level:'primary'});assert.equal(result.ok,true,JSON.stringify(result));assert.equal(h.stored.requests[0].state,'VALIDATED');assert.equal(h.offers.length,0);assert.equal(h.stored.activities[0].componentType,ex.type);assert.equal(h.stored.revisions[0].requestId,result.requestId);
 const approved=await h.ports.onApprove();assert.equal(approved.ok,true,JSON.stringify(approved));assert.equal(h.stored.requests[0].state,'APPROVED');
 for(const method of ['onSaveActivity','onSaveWorksheet','onSaveAnswerKey']){const r=await h.ports[method]();assert.equal(r.ok,true,JSON.stringify(r));}
 assert.equal(h.saves.length,3);assert.equal(h.stored.materials.length,3);for(let i=0;i<3;i++){const m=h.stored.materials[i];assert.equal(resolveMaterialRevision(h.stored,m).request.requestId,result.requestId);const copy=await h.ports.onSaveMaterial(m.id);assert.equal(copy.ok,true);assert.equal(h.saves.at(-1).text,h.saves[i].text);}
 if(ex.type==='geometry')assert.match(h.saves[2].text,/28 cm²/);
 app.destroy();
});
test('R10 profile references validated and persisted on reopen',async()=>{const {h,app}=await setup();assert.deepEqual(h.stored.profile.referencePaths,profile.referencePaths);assert.equal(h.stored.groups[0].grade,5);assert.equal(validateReferencePaths(['../outside']),false);assert.equal(validReferencePath('/private'),false);assert.equal(validReferencePath('C:\\Users\\private'),false);const before=h.stored;await assert.rejects(h.ports.onSaveProfile({...profile,referencePaths:['../outside']}));assert.deepEqual(h.stored,before);app.destroy();const reopened=await h.open();assert.deepEqual(h.stored.profile.referencePaths,profile.referencePaths);reopened.destroy();});
test('R10 reuse exact source revision, independent approval and unchanged source',async()=>{const {h,app}=await setup();const a=SAMPLES.find(x=>x.type==='matching');const source=await h.ports.onCreateLocalActivity(a,{durationMinutes:15,level:'primary'});const before=clone(h.stored.activities[0]);const r=transformActivity({source:a,targetType:'flashcards',metadata:{title:'Repaso',goal:'Recuperar conceptos.',instructions:'Recuerda antes de voltear.'}});assert.equal(r.ok,true,JSON.stringify(r));const newInput={type:r.activity.type,title:r.activity.title,goal:r.activity.goal,instructions:r.activity.instructions,parameters:JSON.parse(r.wire.componentParametersJson)};const derived=await h.ports.onCreateLocalActivity(newInput,{durationMinutes:15,level:'primary',sourceActivityId:source.activityId,sourceRevisionId:before.revisionIds.at(-1)});assert.equal(derived.ok,true);assert.deepEqual(h.stored.activities[0],before);assert.equal(h.stored.requests[1].state,'VALIDATED');assert.equal(h.stored.requests[1].localOrigin.activityId,source.activityId);assert.equal(h.stored.revisions[1].parentRevisionId,before.revisionIds[0]);await assert.rejects(h.ports.onCreateLocalActivity(newInput,{durationMinutes:15,level:'primary',sourceActivityId:source.activityId,sourceRevisionId:'missing'}));assert.equal(h.stored.activities.length,2);app.destroy();});
test('R10 exact material identity across two r1 requests and cancel',async()=>{const {h,app}=await setup();for(const a of [SAMPLES.find(x=>x.type==='matching'),SAMPLES.find(x=>x.type==='assessment')]){const r=await h.ports.onCreateLocalActivity(a,{durationMinutes:15,level:'primary'});assert.equal(r.ok,true);assert.equal((await h.ports.onApprove()).ok,true);assert.equal((await h.ports.onSaveWorksheet()).ok,true);}const [m1,m2]=h.stored.materials;assert.equal(m1.revision,m2.revision);assert.notEqual(m1.requestId,m2.requestId);assert.notEqual(resolveMaterialRevision(h.stored,m1).proposal.title,resolveMaterialRevision(h.stored,m2).proposal.title);const initial=clone(h.stored);await h.ports.onSaveMaterial(m1.id);assert.equal(h.saves.at(-1).text,h.saves[0].text);h.cancel();const r=await h.ports.onSaveMaterial(m2.id);assert.equal(r.cancelled,true);assert.deepEqual(h.stored,initial);assert.equal(resolveMaterialRevision(h.stored,{...m1,requestId:'missing'}),null);app.destroy();});
test('R11 rejects authoring with an inactive subject-group pair',async()=>{
 const {h,app}=await setup();
 const math=h.stored.subjects[0].id;
 const g5a=h.stored.groups[0].id;
 await h.ports.onLinkSubjectGroup({subjectId:math,groupId:g5a});
 const science=await h.ports.onCreateSubject({name:'Ciencias naturales',level:'primary'});
 const sixth=await h.ports.onCreateGroup({name:'6A',level:'primary',grade:6});
 await h.ports.onLinkSubjectGroup({subjectId:science.entity.id,groupId:sixth.entity.id});
 const before=clone(h.stored);
 const activity=SAMPLES.find((item)=>item.type==='matching');
 await assert.rejects(
   h.ports.onCreateLocalActivity(activity,{durationMinutes:15,level:'primary',subjectId:math,groupId:sixth.entity.id}),
   /no están vinculados/,
 );
 assert.deepEqual(h.stored,before);
 app.destroy();
});
test('R11 verifier accepts native and demo entrypoints without weakening the contract',async()=>{
 const source=await readFile(new URL('../../panel/js/ui.js',import.meta.url),'utf8');
 assert.match(source,/\["aulion\/app", "\.\/app\.js"\]\.includes\(scriptSources\[1\]\)/);
 assert.match(source,/Regenerar y guardar esta versión/);
});
