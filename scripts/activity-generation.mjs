// Read-only CLI for the authorized project task. JSON in/out, no external I/O.
import { listActivityTemplates, describeActivityTemplate, buildActivityFromTemplate, buildMathFromParameters, failure } from '../panel/js/activity-templates.js';
import { transformActivity, extractQuestionBank, buildAssessmentFromBank } from '../panel/js/activity-transformers.js';
const [command,...rest]=process.argv.slice(2);
const operations={build:buildActivityFromTemplate,math:buildMathFromParameters,convert:transformActivity,bank:extractQuestionBank,'from-bank':buildAssessmentFromBank};
async function main(){
  if(command==='list'&&rest.length===0)return {ok:true,templates:listActivityTemplates()};
  if(command==='describe'&&rest.length===1){const template=describeActivityTemplate(rest[0]);return template?{ok:true,template}:failure('type','unknown','Familia no implementada.');}
  if(!Object.hasOwn(operations,command)||rest.length)return failure('command','usage','Uso: node scripts/activity-generation.mjs list | describe TIPO | build | math | convert | bank | from-bank. Los últimos cinco leen un único JSON por stdin.');
  let data='',bytes=0;const decoder=new TextDecoder('utf-8',{fatal:true});
  try{for await(const chunk of process.stdin){bytes+=chunk.length;if(bytes>128000)return failure('input','size','Entrada superior a 128000 bytes.');data+=decoder.decode(chunk,{stream:true});} data+=decoder.decode();}catch{return failure('input','encoding','Entrada UTF-8 inválida.');}
  let input;try{input=JSON.parse(data.replace(/^\uFEFF/,''));}catch{return failure('input','json','JSON inválido.');}
  return operations[command](input);
}
try{const result=await main();console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=2;}catch(e){console.error(JSON.stringify({ok:false,code:'internal_error',message:String(e.message).slice(0,300)}));process.exitCode=1;}
