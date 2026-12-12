/* Pure, loss-aware transformations. Never writes or edits saved activities. */
import { buildActivityFromTemplate, failure } from './activity-templates.js';
import { printableActivity } from './activity-engine.js';
const own=(o,k)=>Object.hasOwn(o,k);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const clone=v=>JSON.parse(JSON.stringify(v));
function checkKeys(v,keys,field){
  if(!record(v))return failure(field,'record','Objeto requerido.');
  const unknown=Object.keys(v).find(k=>!keys.includes(k));
  return unknown===undefined?null:failure(`${field}.${unknown}`,'unknown_field','Campo no admitido.');
}
function metaError(meta){
  const bad=checkKeys(meta,['title','goal','instructions'],'metadata');if(bad)return bad;
  for(const k of ['title','goal','instructions']) if(typeof meta[k]!=='string'||!meta[k].trim())return failure(`metadata.${k}`,'required','Define el nuevo objetivo e instrucciones.');
  return null;
}
function provenanceError(origin){
  if(origin===undefined)return null;
  const bad=checkKeys(origin,['sourceId','sourceRevision'],'origin');if(bad)return bad;
  for(const k of ['sourceId','sourceRevision']) if(typeof origin[k]!=='string'||!/^[\p{L}\p{N}_.:-]{1,120}$/u.test(origin[k]))return failure(`origin.${k}`,'invalid_id','Usa un identificador y revisión existentes, sin rutas ni datos personales.');
  return null;
}
export function transformActivity(input){
  const invalid=checkKeys(input,['source','targetType','metadata','origin'],'input');if(invalid)return invalid;
  const bad=metaError(input.metadata)||provenanceError(input.origin);if(bad)return bad;
  const source=buildActivityFromTemplate(input.source);if(!source.ok)return source;
  const a=source.activity;const to=input.targetType;
  let parameters,mapping;
  if(a.type==='matching'&&to==='flashcards'){
    parameters={cards:a.parameters.pairs.map((p,i)=>({id:`c${i+1}`,front:p.left,back:p.right}))};
    mapping=parameters.cards.map((c,i)=>({sourceIndex:i,targetId:c.id}));
  }else if(a.type==='flashcards'&&to==='matching'){
    parameters={pairs:a.parameters.cards.map(c=>({left:c.front,right:c.back}))};
    mapping=a.parameters.cards.map((c,i)=>({sourceId:c.id,targetIndex:i}));
  }else return failure('targetType','unsupported_transform','Sólo se admite correspondencias ↔ tarjetas; usa el banco para reactivos objetivos.');
  const result=buildActivityFromTemplate({type:to,...input.metadata,parameters});if(!result.ok)return result;
  return {...result,conversion:{from:a.type,to,origin:input.origin?clone(input.origin):null,mapping,contentPreserved:true,interactionChanged:true,requiresTeacherReview:true,notice:'Cambia la evidencia: reconocer correspondencias y recuperar una respuesta no son la misma habilidad. No traslades puntuaciones ni progreso.'}};
}
// A bank is an ephemeral, versioned data object, not a new persisted entity or UI.
export function extractQuestionBank(input){
  const invalid=checkKeys(input,['source','origin'],'input');if(invalid)return invalid;
  const bad=provenanceError(input.origin);if(bad)return bad;
  const source=buildActivityFromTemplate(input.source);if(!source.ok)return source;
  const a=source.activity;if(a.type!=='assessment')return failure('source.type','unsupported_bank','Sólo reactivos objetivos de respuesta única.');
  return {ok:true,bank:{version:1,origin:input.origin?clone(input.origin):null,questions:clone(a.parameters.questions)},requiresTeacherReview:true};
}
export function buildAssessmentFromBank(input){
  const invalid=checkKeys(input,['bank','questionIds','metadata'],'input');if(invalid)return invalid;
  const bad=metaError(input.metadata);if(bad)return bad;
  const bankBad=checkKeys(input.bank,['version','origin','questions'],'bank');if(bankBad)return bankBad;
  const b=input.bank;
  if(b.version!==1)return failure('bank.version','unsupported_version','Versión de banco no soportada.');
  const originBad=provenanceError(b.origin===null?undefined:b.origin);if(originBad)return originBad;
  if(!Array.isArray(b.questions)||b.questions.length<1||b.questions.length>20)return failure('bank.questions','size','El banco local admite de 1 a 20 reactivos.');
  // Validate all entries independently (even unselected ones) without altering any keys.
  const byId=new Map();
  for(const q of b.questions){
    const checked=buildActivityFromTemplate({type:'assessment',...input.metadata,parameters:{questions:[q]}});if(!checked.ok)return checked;
    const canonical=checked.activity.parameters.questions[0];
    if(byId.has(canonical.id))return failure('bank.questions','duplicate_id','Identificadores repetidos.');
    byId.set(canonical.id,canonical);
  }
  const ids=input.questionIds;
  if(!Array.isArray(ids)||ids.length===0||ids.length>20||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!byId.has(id)))return failure('questionIds','invalid_selection','Selecciona IDs existentes, sin duplicados, en el orden deseado.');
  const questions=ids.map(id=>clone(byId.get(id)));
  const result=buildActivityFromTemplate({type:'assessment',...input.metadata,parameters:{questions}});if(!result.ok)return result;
  const printable=printableActivity(result.activity);if(!printable.ok)return printable;
  return {...result,selection:{origin:b.origin?clone(b.origin):null,selectedIds:[...ids],omittedIds:[...byId.keys()].filter(id=>!ids.includes(id)),totalPoints:questions.reduce((sum,q)=>sum+q.points,0),contentPreserved:true},printable,requiresTeacherReview:true,isOfficialGrade:false};
}
