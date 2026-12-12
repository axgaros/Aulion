
import {createAulionApp} from "aulion/app";
const root=document.getElementById('aulion-root'), onboarding=document.getElementById('demo-onboarding'), panel=document.getElementById('demo-panel'), strip=document.querySelector('.preview-strip');
let instance=null, switching=false;
const setHeight=()=>document.documentElement.style.setProperty('--preview-height',strip.offsetHeight+'px');
new ResizeObserver(setHeight).observe(strip);setHeight();
async function switchMode(mode){
 if(switching)return;switching=true;onboarding.disabled=panel.disabled=true;
 try{
   instance?.destroy();instance=null;window.__demoReset(mode);root.setAttribute('aria-busy','true');
   onboarding.setAttribute('aria-pressed',String(mode==='onboarding'));panel.setAttribute('aria-pressed',String(mode==='panel'));
   document.getElementById('demo-message').textContent=mode==='onboarding'?'Primera configuración · demostración local':'Datos ficticios · sin conexión a IA · cambios en memoria';
   instance=await createAulionApp(window.deska,root);window.scrollTo(0,0);
 }catch(error){root.textContent='No se pudo abrir Aulion: '+error.message;root.removeAttribute('aria-busy');console.error(error);}
 finally{switching=false;onboarding.disabled=panel.disabled=false;}
}
onboarding.addEventListener('click',()=>switchMode('onboarding'));panel.addEventListener('click',()=>switchMode('panel'));
window.__demoReopen=async()=>{instance?.destroy();instance=await createAulionApp(window.deska,root);};
window.__demoMode=(empty)=>switchMode(empty?'onboarding':'panel');
await switchMode('onboarding');
