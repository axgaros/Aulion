import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { createAulionApp } from "../../panel/app.js";
import { createInitialState } from "../../panel/js/core.js";
import { createDefaultProfile } from "../../panel/js/domain.js";

async function readJson(relativeUrl) {
  return JSON.parse(
    await readFile(new URL(relativeUrl, import.meta.url), "utf8"),
  );
}

const proposal = await readJson("../../examples/proposal-syn-f5-frac-001.json");
const clone = (value) => structuredClone(value);

function contextFor(requestId = proposal.requestId) {
  return {
    requestId,
    contextId: `context-${requestId}`,
    workflow: "lesson_activity",
    topic: "Fracciones equivalentes, comparación y orden",
    phase: 5,
    grade: 5,
    field: "Saberes y Pensamiento Científico",
    durationMinutes: 30,
    resources: ["papel", "proyector"],
    preferences: ["actividad interactiva"],
    reference: {
      id: proposal.referenceId,
      pdaText: "Comparar y ordenar fracciones.",
      locator: "PDF p. 49",
      sha256: "hash",
    },
    revision: "r0",
  };
}

function seedSnapshot(requestId = proposal.requestId) {
  const context = contextFor(requestId);
  const request = {
    ...context,
    parentRequestId: null,
    classId: null,
    activityId: null,
    requestText: "Preparar una clase de fracciones.",
    confirmed: true,
    createdAt: new Date().toISOString(),
    state: "REQUESTED",
    attempts: [],
    proposal: null,
    errors: [],
    warnings: [],
    workflowState: createInitialState(context),
  };
  return {
    schemaVersion: 3,
    profile: {
      ...createDefaultProfile({
        levels: ["primary"],
        grade: 5,
        confirmed: true,
      }),
      id: "profile-test",
    },
    subjects: [],
    groups: [],
    units: [],
    classes: [],
    activities: [],
    materials: [],
    revisions: [],
    requests: [request],
    activeRequestId: requestId,
    exportRecords: [],
    evaluations: [],
    attachments: [],
    evidence: [],
    evaluationResults: [],
  };
}

function createFakeDeska(initialStored = null, options = {}) {
  let stored = initialStored === null ? null : clone(initialStored);
  let readyCalls = 0;
  let listener = null;
  const responses = [];
  const saves = [];
  const offers = [];
  const uploadedFiles = [];
  const removedFiles = [];
  const recovery = [];

  const client = {
    on(event, handler) {
      assert.equal(event, "agent.action");
      listener = handler;
      return () => {
        listener = null;
      };
    },
    async ready() {
      readyCalls += 1;
      assert.ok(listener);
    },
    agent: {
      async respond(callId, payload) {
        responses.push({ callId, payload });
      },
      async offer(offer) {
        offers.push(offer);
        return true;
      },
    },
    files: {
      async save(blob, name) {
        saves.push({ blob, name });
        return true;
      },
      async put(file) {
        uploadedFiles.push(file);
        return { id: `file-image-${uploadedFiles.length}`, type: file.type, size: file.size, createdAt: 1 };
      },
      async remove(fileId) {
        removedFiles.push(fileId);
        return true;
      },
    },
    storage: {
      async get(key) {
        if (key === "aulion.p0.recovery") return recovery.at(-1) ?? null;
        assert.equal(key, "aulion.p0");
        return stored === null ? null : clone(stored);
      },
      async set(key, value) {
        if (key === "aulion.p0.recovery") {
          recovery.push(clone(value));
          return;
        }
        assert.equal(key, "aulion.p0");
        stored = clone(value);
        if (options.hangingSet) return new Promise(() => {});
      },
    },
  };

  return {
    client,
    saves,
    offers,
    uploadedFiles,
    removedFiles,
    responses,
    recovery,
    getStored: () => (stored === null ? null : clone(stored)),
    getReadyCalls: () => readyCalls,
    async call(callId, action, input) {
      assert.ok(listener);
      await listener({ callId, action, input });
      return responses.at(-1);
    },
  };
}

function mountRecorder() {
  let ports = null;
  const root = {};
  return {
    root,
    mount(rootValue, suppliedPorts) {
      assert.equal(rootValue, root);
      ports = suppliedPorts;
      return { destroy() {}, refresh() {} };
    },
    getPorts: () => ports,
  };
}


import { buildActivityFromTemplate, listActivityTemplates, buildMathFromParameters } from '../../panel/js/activity-templates.js';
import { buildOffer } from '../../panel/js/agent.js';
const manifest = await readJson('../../panel/panel.json');
const actionMap = new Map(manifest.agent.actions.map(a=>[a.name,a]));
function schemaIssues(s,v,p='$') {
 const e=[]; const bad=m=>e.push(`${p}: ${m}`);
 if(s.type==='object') {
  if(v===null || typeof v!=='object'||Array.isArray(v)){bad('object required');return e;}
  for(const k of s.required??[])if(!Object.hasOwn(v,k))bad('missing '+k);
  for(const [k,x] of Object.entries(v)){if(!Object.hasOwn(s.properties,k))bad('unknown '+k);else e.push(...schemaIssues(s.properties[k],x,p+'.'+k));}
 } else if(s.type==='array'){if(!Array.isArray(v)){bad('array required');return e;}if(v.length>s.maxItems)bad('maxItems');v.forEach((x,i)=>e.push(...schemaIssues(s.items,x,p+'['+i+']')));}
 else if(s.type==='string'){if(typeof v!=='string')bad('string required');else {if(v.length>s.maxLength)bad('maxLength');if(s.enum&&!s.enum.includes(v))bad('enum');}}
 else if(s.type==='integer'){if(!Number.isInteger(v))bad('integer required');}
 else if(s.type==='number'){if(typeof v!=='number'||!Number.isFinite(v))bad('number required');}
 else if(s.type==='boolean'&&typeof v!=='boolean')bad('boolean required');
 return e;
}
function writeIssues(x){return x.ok===true && typeof x.revision==='string' ? [] : x.ok===false&&['invalid','conflict','not_found','failed'].includes(x.error)?[]:['invalid write response: '+JSON.stringify(x)];}
for(const t of listActivityTemplates()) test('independent closed-wire roundtrip '+t.type, async()=>{
 const ex=await readJson('../../skills/aulion/assets/examples/'+t.type+'.json');
 const {good,bad,level,why,...data}=ex;
 const r=buildActivityFromTemplate(data);assert.equal(r.ok,true,JSON.stringify(r));
 const initial=seedSnapshot(); const req=initial.requests[0]; Object.assign(req,{reference:null,alignmentStatus:'unverified_requires_review',includeActivity:true,level:'primary',explicitContext:true,contextConfirmed:true,objective:data.goal});req.workflowState=createInitialState(req);
 const fake=createFakeDeska(initial);const view=mountRecorder();const app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const requestId=req.requestId, attemptId='audit-'+t.type;
 const ctx=(await fake.call('context','get_teacher_context',{requestId})).payload;assert.deepEqual(schemaIssues(actionMap.get('get_teacher_context').output,ctx),[]);
 const wire={requestId,attemptId,baseRevision:ctx.revision,kind:'lesson_activity',title:r.activity.title,objective:r.activity.goal,includeActivity:true,alignmentStatus:'unverified_requires_review',segments:[{label:'Práctica',minutes:30,instruction:r.activity.instructions,resource:'papel'}],questions:[],...r.wire};
 assert.deepEqual(schemaIssues(actionMap.get('submit_activity').input,wire),[]);
 const out=(await fake.call('write','submit_activity',wire)).payload;assert.deepEqual(writeIssues(out),[]);assert.equal(out.ok,true,JSON.stringify(out));
 const status=(await fake.call('status','get_activity_status',{requestId,attemptId})).payload;assert.deepEqual(schemaIssues(actionMap.get('get_activity_status').output,status),[]);assert.equal(status.state,'VALIDATED',JSON.stringify(status));
 const retry=(await fake.call('retry','submit_activity',wire)).payload;assert.deepEqual(retry,out);
 assert.equal(view.getPorts().getState().domain.activities.length,1);
 assert.equal((await view.getPorts().onApprove()).ok,true);
 for(const f of ['onSaveActivity','onSaveWorksheet','onSaveAnswerKey'])assert.equal((await view.getPorts()[f]()).ok,true);
 const persisted=fake.getStored();app.destroy();
 const reopened=createFakeDeska(persisted),view2=mountRecorder(),app2=await createAulionApp(reopened.client,view2.root,{mount:view2.mount});
 assert.equal(view2.getPorts().getState().domain.activities.length,1);assert.equal(view2.getPorts().getState().validation.state,'EXPORTED');app2.destroy();
});
for(const t of listActivityTemplates()) test('control explicit empty reference roundtrip '+t.type, async()=>{
 const ex=await readJson('../../skills/aulion/assets/examples/'+t.type+'.json');
 const {good,bad,level,why,...data}=ex;
 const r=buildActivityFromTemplate(data);assert.equal(r.ok,true,JSON.stringify(r));
 const initial=seedSnapshot(); const req=initial.requests[0]; Object.assign(req,{reference:null,alignmentStatus:'unverified_requires_review',includeActivity:true,level:'primary',explicitContext:true,contextConfirmed:true,objective:data.goal});req.workflowState=createInitialState(req);
 const fake=createFakeDeska(initial);const view=mountRecorder();const app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const requestId=req.requestId, attemptId='audit-'+t.type;
 const ctx=(await fake.call('context','get_teacher_context',{requestId})).payload;assert.deepEqual(schemaIssues(actionMap.get('get_teacher_context').output,ctx),[]);
 const wire={requestId,attemptId,referenceId:'',baseRevision:ctx.revision,kind:'lesson_activity',title:r.activity.title,objective:r.activity.goal,includeActivity:true,alignmentStatus:'unverified_requires_review',segments:[{label:'Práctica',minutes:30,instruction:r.activity.instructions,resource:'papel'}],questions:[],...r.wire};
 assert.deepEqual(schemaIssues(actionMap.get('submit_activity').input,wire),[]);
 const out=(await fake.call('write','submit_activity',wire)).payload;assert.deepEqual(writeIssues(out),[]);assert.equal(out.ok,true,JSON.stringify(out));
 const status=(await fake.call('status','get_activity_status',{requestId,attemptId})).payload;assert.deepEqual(schemaIssues(actionMap.get('get_activity_status').output,status),[]);assert.equal(status.state,'VALIDATED',JSON.stringify(status));
 const retry=(await fake.call('retry','submit_activity',wire)).payload;assert.deepEqual(retry,out);
 assert.equal(view.getPorts().getState().domain.activities.length,1);
 assert.equal((await view.getPorts().onApprove()).ok,true);
 for(const f of ['onSaveActivity','onSaveWorksheet','onSaveAnswerKey'])assert.equal((await view.getPorts()[f]()).ok,true);
 const persisted=fake.getStored();app.destroy();
 const reopened=createFakeDeska(persisted),view2=mountRecorder(),app2=await createAulionApp(reopened.client,view2.root,{mount:view2.mount});
 assert.equal(view2.getPorts().getState().domain.activities.length,1);assert.equal(view2.getPorts().getState().validation.state,'EXPORTED');app2.destroy();
});
test('negative write conforms to documented error enum',async()=>{
 const fake=createFakeDeska(seedSnapshot());const view=mountRecorder();const app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const x={requestId:proposal.requestId,attemptId:'malformed-json',baseRevision:'r0',kind:'lesson_activity',componentType:'fraction-lab',componentParametersJson:'{'};
 assert.deepEqual(schemaIssues(actionMap.get('submit_activity').input,x),[]);
 const out=(await fake.call('malformed','submit_activity',x)).payload;app.destroy();assert.deepEqual(writeIssues(out),[]);
});
test('missing read follows its declared output schema',async()=>{
 const fake=createFakeDeska(seedSnapshot());const view=mountRecorder();const app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const out=(await fake.call('missing','get_teacher_context',{requestId:'missing'})).payload;app.destroy();assert.deepEqual(schemaIssues(actionMap.get('get_teacher_context').output,out),[]);
});
test('documented listing fits 8 KiB before get_activity_status',()=>{
 const compact=manifest.agent.actions.map(({name,description,kind,input,output})=>({name,description,kind,input,...(output?{output}:{})}));
 const bytes=Buffer.byteLength(JSON.stringify(compact));console.log('LISTING_BYTES',bytes,compact.map(x=>[x.name,Buffer.byteLength(JSON.stringify(x))]));assert.ok(bytes<=8192,`actions alone ${bytes} bytes`);
});
test('rubric input advertised by app is available in manifest',()=>assert.ok(Object.hasOwn(actionMap.get('submit_activity').input.properties,'evaluationPlanJson')));
test('offer boundaries: seven images, duplicate, 8001 chars rejected',()=>{
 const ctx={requestId:'T'};assert.throws(()=>buildOffer(ctx,'x',{files:['1','2','3','4','5','6','7']}));assert.throws(()=>buildOffer(ctx,'x',{files:['1','1']}));assert.throws(()=>buildOffer(ctx,'x'.repeat(8001)));assert.equal(buildOffer(ctx,'x',{files:['1','2','3','4','5','6']}).files.length,6);
});
test('offer rejects invisible control characters before host',()=>assert.throws(()=>buildOffer({requestId:'T'},'hidden\u200Btext')));
test('stress arithmetic 4 operations x 40 seeds x 3 ranges',()=>{
 let valid=0,limited=0; const limits={};
 for(const operation of ['addition','subtraction','multiplication','division'])for(let seed=0;seed<40;seed++)for(const [minOperand,maxOperand,questionCount] of [[operation==='division'?1:0,9,5],[12,35,10],[90,1000,12]]){
  const x={operation,minOperand,maxOperand,questionCount,pointsPerQuestion:2,seed:'audit-'+seed,title:'Práctica',goal:'Resolver operaciones enteras.',instructions:'Resuelve y comprueba.'};const a=buildMathFromParameters(x);if(!a.ok){limited++;for(const e of a.errors??[])limits[e.code]=(limits[e.code]??0)+1;continue;}valid++;assert.equal(a.activity.parameters.questions.length,questionCount);assert.equal(a.totalPoints,questionCount*2);assert.deepEqual(a,buildMathFromParameters(x));
  for(const q of a.activity.parameters.questions){const m=q.prompt.match(/(\d+) ([+−×÷]) (\d+)/u);assert.ok(m);const n=+m[1],k=+m[3],op=m[2],ans=op==='+'?n+k:op==='−'?n-k:op==='×'?n*k:n/k;assert.equal(+q.options[q.answer],ans);assert.equal(new Set(q.options).size,4);}
 }
 console.log('STRESS',JSON.stringify({valid,limited,limits}));assert.equal(valid+limited,480);assert.ok(valid>0);
});

test('fresh independent activity via real app port and reference omission',async()=>{
 const fake=createFakeDeska(seedSnapshot());const view=mountRecorder();const app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const prepared=await view.getPorts().onPrepareRequest({requestText:'Cinco multiplicaciones',topic:'Multiplicaciones',objective:'Resolver productos.',durationMinutes:15,resources:['papel'],level:'primary',grade:4,includeActivity:true,workflow:'activity_generation',confirmed:true});assert.equal(prepared.ok,true);
 const request=view.getPorts().getState().domain.requests.at(-1);assert.equal(request.reference,null);
 const data=buildMathFromParameters({operation:'multiplication',minOperand:12,maxOperand:35,questionCount:5,pointsPerQuestion:1,seed:'fresh-audit',title:'Productos',goal:'Resolver productos.',instructions:'Calcula y comprueba.'});assert.equal(data.ok,true);
 const wire={requestId:request.requestId,attemptId:'fresh-audit',baseRevision:request.revision,kind:'lesson_activity',title:data.activity.title,objective:data.activity.goal,includeActivity:true,alignmentStatus:'unverified_requires_review',segments:[{label:'Práctica',minutes:15,instruction:'Calcula y comprueba.',resource:'papel'}],questions:[],...data.wire};assert.deepEqual(schemaIssues(actionMap.get('submit_activity').input,wire),[]);
 const out=(await fake.call('fresh-write','submit_activity',wire)).payload;console.log('FRESH_WRITE',JSON.stringify(out));assert.equal(out.ok,true);app.destroy();
});

import {createFileLifecycle} from '../../panel/js/file-lifecycle.js';
import {createDeskaAdapter} from '../../panel/js/deska-adapter.js';
test('SDK documented files.put metadata is accepted by lifecycle',async()=>{
 const fake=createFakeDeska(seedSnapshot());fake.client.files.put=async file=>({id:'file-test-id',type:file.type,size:file.size,createdAt:1});
 const adapter=createDeskaAdapter(fake.client);const lifecycle=createFileLifecycle({putFile:file=>adapter.putFile(file),removeFile:id=>adapter.removeFile(id)});
 const added=await lifecycle.addFiles([new File([new Uint8Array([1,2,3])],'sintetica.png',{type:'image/png'})],{evaluationId:'ev-audit',requestId:'req-audit'});assert.equal(added.ok,true);lifecycle.setConsent(added.added,'synthetic audit');const stored=await lifecycle.storeConsented(added.added);console.log('FILES_PUT_OBJECT',JSON.stringify(stored));assert.equal(stored.ok,true);assert.equal(lifecycle.list()[0].fileId,'file-test-id');
});
async function setupVisual({offerFalse=false,criteriaFile=false}={}){
 const fake=createFakeDeska(seedSnapshot());const view=mountRecorder();const app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 if(offerFalse)fake.client.agent.offer=async o=>{fake.offers.push(o);return false;};
 const subject=await view.getPorts().onCreateSubject({name:'Matemáticas',level:'primary'});const group=await view.getPorts().onCreateGroup({name:'5A',grade:5,level:'primary',subjectIds:[subject.entity.id]});
 const files=Array.from({length:8},(_,index)=>new File([new Uint8Array([index+1])],`pagina-${index+1}.png`,{type:'image/png'}));
 const result=await view.getPorts().onSubmitEvaluation({requestId:'audit-batch-request',title:'Lotes visuales',purpose:'assess_with_key',subjectId:subject.entity.id,groupIds:[group.entity.id],level:'primary',criteria:'Respuesta correcta.',criteriaConfirmed:true,consent:true,files,criteriaFiles:criteriaFile?[new File([new Uint8Array([1])],'clave.png',{type:'image/png'})]:[],deliveries:[{id:'delivery-audit-a',label:'Trabajo 01',fileIndexes:[0,1,2,3]},{id:'delivery-audit-b',label:'Trabajo 02',fileIndexes:[4,5,6,7]}]});return {fake,view,app,result};
}
test('a false offer is not reported as offered and must not advance batch cursor',async()=>{
 const {fake,view,app,result}=await setupVisual({offerFalse:true});const ev=view.getPorts().getState().domain.evaluations.at(-1);app.destroy();console.log('FALSE_OFFER',JSON.stringify({result,cursor:ev?.batchCursor}));assert.equal(result.offered===true,false);assert.equal(ev.batchCursor,0);
});
test('next batch must not replace an unconfirmed first offer silently',async()=>{
 const {fake,view,app,result}=await setupVisual();assert.equal(result.ok,true);const next=await view.getPorts().onPrepareNextEvaluationBatch(result.evaluationId);app.destroy();console.log('NO_SEND_NEXT',JSON.stringify({first:result.batchCursor,second:next.batchCursor,offers:fake.offers.length}));assert.equal(next.batchCursor,0);assert.deepEqual(fake.offers[1].files,fake.offers[0].files);
});
test('attached image criteria is actually delivered as a reference or has explicit unresolved gate',async()=>{
 const {fake,view,app,result}=await setupVisual({criteriaFile:true});assert.equal(result.ok,true);const d=view.getPorts().getState().domain;const criterion=d.attachments.find(a=>a.role==='criteria');app.destroy();assert.ok(criterion);console.log('CRITERIA_DELIVERY',JSON.stringify({fileId:criterion.hostFileId,offered:fake.offers.flatMap(o=>o.files),result}));assert.equal(result.offered,true);assert.ok(fake.offers[0].files.includes(criterion.hostFileId));assert.match(fake.offers[0].text,/CRITERIO/);
});

test('complete lot required; no foreign pages; result survives reload and next batch',async()=>{
 const {fake,view,app,result}=await setupVisual({criteriaFile:true});assert.equal(result.offered,true);
 const ctx=(await fake.call('ctx1','get_teacher_context',{requestId:result.requestId})).payload;assert.equal(ctx.evidenceIds.length,4);assert.equal(ctx.deliveries.length,1);
 const base={requestId:result.requestId,baseRevision:ctx.revision,kind:'photo_evaluation',evaluationId:result.evaluationId};
 const make=(c)=>c.deliveries.map(d=>({deliveryId:d.id,evidenceIdsText:d.pageEvidenceIdsText,itemsJson:JSON.stringify([{id:'q1',prompt:'2+2',response:'4',expected:'4',status:'correct',maxScore:1,awardedScore:1}]),reviewState:'provisional',isOfficialGrade:false}));
 const wrong=make(ctx);wrong[0].evidenceIdsText=ctx.evidenceIds[0];
 const rejected=(await fake.call('incomplete','submit_activity',{...base,attemptId:'wrong',deliveryResults:wrong})).payload;assert.equal(rejected.ok,false);assert.equal(view.getPorts().getState().domain.evaluations.at(-1).batchCursor,0);
 const first={...base,attemptId:'lot-a',deliveryResults:make(ctx)};
 assert.equal((await fake.call('first','submit_activity',first)).payload.ok,true);assert.equal((await fake.call('retry','submit_activity',first)).payload.ok,true);
 assert.equal(view.getPorts().getState().domain.evaluationResults.length,1);assert.equal(view.getPorts().getState().domain.evaluations.at(-1).batchCursor,1);
 const snap=fake.getStored();app.destroy();const f2=createFakeDeska(snap),v2=mountRecorder(),a2=await createAulionApp(f2.client,v2.root,{mount:v2.mount});
 assert.equal((await v2.getPorts().onPrepareNextEvaluationBatch(result.evaluationId)).offered,true);
 const c2=(await f2.call('ctx2','get_teacher_context',{requestId:result.requestId})).payload;assert.equal(c2.evidenceIds.length,4);assert.ok(c2.evidenceIds.every(x=>!ctx.evidenceIds.includes(x)));
 const w2={...base,baseRevision:c2.revision,attemptId:'lot-b',deliveryResults:make(c2)};assert.equal((await f2.call('second','submit_activity',w2)).payload.ok,true);
 const state=v2.getPorts().getState().domain;assert.equal(state.evaluationResults.length,2);assert.equal(state.evaluations.at(-1).batchCursor,2);assert.equal(state.evaluations.at(-1).batchState,'complete');assert.equal((await v2.getPorts().onPrepareNextEvaluationBatch(result.evaluationId)).complete,true);a2.destroy();
});

test('35 synthetic deliveries / 70 pages: batch plan remains one evaluation',async()=>{
 const fake=createFakeDeska(seedSnapshot()),view=mountRecorder(),app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const subject=await view.getPorts().onCreateSubject({name:'Matemáticas',level:'primary'});const group=await view.getPorts().onCreateGroup({name:'5A',grade:5,level:'primary',subjectIds:[subject.entity.id]});
 const files=Array.from({length:70},(_,i)=>new File([new Uint8Array([i+1])],`pagina-${i+1}.png`,{type:'image/png'}));
 const deliveries=Array.from({length:35},(_,i)=>({id:`delivery-${i+1}`,label:`Trabajo ${i+1}`,fileIndexes:[2*i,2*i+1]}));
 const result=await view.getPorts().onSubmitEvaluation({requestId:'class-70',title:'Grupo sintético',subjectId:subject.entity.id,groupIds:[group.entity.id],level:'primary',criteria:'Comprueba el resultado.',criteriaConfirmed:true,consent:true,files,deliveries});assert.equal(result.offered,true,JSON.stringify(result));assert.equal(result.batchTotal,12);
 for(let i=0;i<12;i++){
  const c=(await fake.call('context-'+i,'get_teacher_context',{requestId:result.requestId})).payload;assert.ok(c.evidenceIds.length<=6);assert.ok(c.deliveries.every(d=>d.pageEvidenceIdsText.split(',').length===2));
  const w={requestId:result.requestId,baseRevision:c.revision,attemptId:'batch-'+i,kind:'photo_evaluation',evaluationId:result.evaluationId,deliveryResults:c.deliveries.map(d=>({deliveryId:d.id,evidenceIdsText:d.pageEvidenceIdsText,itemsJson:JSON.stringify([{id:'q1',status:'correct',maxScore:1,awardedScore:1}]),reviewState:'provisional',isOfficialGrade:false}))};
  const r=(await fake.call('result-'+i,'submit_activity',w)).payload;assert.equal(r.ok,true,JSON.stringify(r));
  if(i<11)assert.equal((await view.getPorts().onPrepareNextEvaluationBatch(result.evaluationId)).offered,true);
 }
 const d=view.getPorts().getState().domain;assert.equal(d.evaluations.length,1);assert.equal(d.evidence.length,70);assert.equal(d.evaluationResults.length,35);assert.equal(d.evaluations[0].batchCursor,12);app.destroy();
});

test('PDF criteria and oversized single delivery fail before any upload',async()=>{
 const fake=createFakeDeska(seedSnapshot()),view=mountRecorder(),app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const subject=await view.getPorts().onCreateSubject({name:'Matemáticas',level:'primary'});const group=await view.getPorts().onCreateGroup({name:'5A',grade:5,level:'primary',subjectIds:[subject.entity.id]});
 const files=Array.from({length:7},(_,i)=>new File([new Uint8Array([i+1])],`p-${i+1}.png`,{type:'image/png'}));
 const base={requestId:'safe-load',title:'Grupo sintético',subjectId:subject.entity.id,groupIds:[group.entity.id],level:'primary',criteria:'Comprueba el resultado.',criteriaConfirmed:true,consent:true};
 const a=await view.getPorts().onSubmitEvaluation({...base,files:files.slice(0,1),criteriaFiles:[new File(['%PDF'],'clave.pdf',{type:'application/pdf'})]});assert.equal(a.ok,false);assert.match(a.message,/PDF/);assert.equal(fake.uploadedFiles.length,0);
 const b=await view.getPorts().onSubmitEvaluation({...base,files});assert.equal(b.ok,false);assert.match(b.message,/páginas/);assert.equal(fake.uploadedFiles.length,0);app.destroy();
});

test('partial upload failure reports unconfirmed removal, never registers partial pages',async()=>{
 const fake=createFakeDeska(seedSnapshot()),view=mountRecorder(),app=await createAulionApp(fake.client,view.root,{mount:view.mount});
 const subject=await view.getPorts().onCreateSubject({name:'Matemáticas',level:'primary'});const group=await view.getPorts().onCreateGroup({name:'5A',grade:5,level:'primary',subjectIds:[subject.entity.id]});
 const put=fake.client.files.put;let calls=0;fake.client.files.put=async file=>{if(++calls===2)throw Error('synthetic failure');return put(file)};fake.client.files.remove=async()=>false;
 const files=[1,2].map(i=>new File([new Uint8Array([i])],`p-${i}.png`,{type:'image/png'}));
 const r=await view.getPorts().onSubmitEvaluation({requestId:'failed-import',title:'Grupo sintético',subjectId:subject.entity.id,groupIds:[group.entity.id],level:'primary',criteria:'Comprueba el resultado.',criteriaConfirmed:true,consent:true,files});assert.equal(r.ok,false);assert.deepEqual(r.cleanupPendingFileIds,['file-image-1']);assert.equal(view.getPorts().getState().domain.evidence.length,0);assert.equal(fake.offers.length,0);app.destroy();
});
