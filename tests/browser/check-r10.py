"""Offline Chromium checks of the generated standalone review document."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]; html=Path(sys.argv[1]).read_text(); out=root/'audit/r11/browser';out.mkdir(parents=True,exist_ok=True)
results=[];errors=[];requests=[]
def check(name,fn):
 try: fn();results.append({'case':name,'result':'PASS'});print('PASS',name,flush=True)
 except Exception as e: results.append({'case':name,'result':'FAIL','detail':str(e)[:1800]});print('FAIL',name,str(e)[:500],flush=True)
def state(): return page.evaluate('()=>__demoState()')
def route(name):
 page.locator('.primary-nav').get_by_text(name,exact=True).click();page.wait_for_timeout(60)
def reset(mode='panel'):
 page.locator('#demo-'+mode).click();page.wait_for_timeout(150)
def button(text,scope=None):return (scope or page).get_by_role('button',name=text,exact=True)
def snap(name):page.screenshot(path=str(out/(name+'.png')),animations='disabled')
def assert_nooverflow():
 dims=page.evaluate('()=>[document.documentElement.scrollWidth,innerWidth]');assert dims[0]<=dims[1]+1,dims
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server']);ctx=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True,reduced_motion='reduce',offline=True);page=ctx.new_page();page.set_default_timeout(2500);page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url) if r.url.startswith(('http:','https:')) else None);page.set_content(html);page.wait_for_selector('#aulion-onboarding')
 snap('onboarding-1440');reset();page.wait_for_selector('.primary-nav')
 for w,h in [(1440,900),(1200,720),(960,900),(700,1000),(600,900),(1440,480),(390,844),(320,700)]:
  page.set_viewport_size({'width':w,'height':h})
  for name in ['Inicio','Mis clases','Actividades','Evaluaciones','Materiales','Materias','Grupos','Preferencias']:
   def f(name=name,w=w,h=h):
    route(name);assert_nooverflow();assert page.locator('.primary-nav').get_by_text(name,exact=True).is_visible()
    if (w,h) in [(1440,900),(700,1000),(600,900),(1440,480)]:snap(f'{name.replace(" ","-")}-{w}x{h}')
   check(f'nav {name} {w}x{h}',f)
 page.set_viewport_size({'width':1440,'height':900});reset();route('Actividades')
 def fill_sample(a,which):
  d=page.locator('dialog.at-dialog');p=a['parameters'];r=a[which];t=a['type'];f=d.locator('form');
  if t=='fraction-lab': vals=[r['prediction']]
  elif t=='number-line':vals=[r['value']]
  elif t=='geometry':vals=[r['answer']]
  elif t=='charts':vals=[r.get('label',r.get('value'))]
  elif t=='matching':vals=[x['right'] for x in r['matches']]
  elif t=='classification':vals=[x['category'] for x in r['assignments']]
  elif t in ['timeline','ordering']:vals=r['order']
  elif t=='cloze':vals=r['answers']
  elif t=='diagram':vals=[x['label'] for x in r['labels']]
  elif t=='assessment':vals=[q['options'][ans['optionIndex']] for q,ans in zip(p['questions'],r['answers'])]
  else:
   for i,q in enumerate(p['cards']):f.locator('input[type=checkbox]').nth(i).set_checked(q['id'] in r['knownCardIds'])
   return
  fields=f.locator('select,input:not([type=checkbox])');assert fields.count()==len(vals),(t,fields.count(),vals)
  for i,v in enumerate(vals):
   n=fields.nth(i)
   if n.evaluate('(el)=>el.tagName')=='SELECT':
    group=n.locator('..').get_by_role('button',name=str(v),exact=True)
    if group.count():group.click()
    else:n.select_option(str(v))
   else:n.fill(str(v))
 for path in sorted((root/'skills/aulion/assets/examples').glob('*.json')):
  a=json.loads(path.read_text());t=a['type']
  def f(a=a,t=t):
   page.locator(f'.at-resource[data-family="{t}"]').first.click();d=page.locator('dialog.at-dialog');assert d.is_visible();fill_sample(a,'bad');button('Comprobar',d).click();txt=d.locator('.at-feedback').inner_text();assert ('Revisa' in txt or (t=='flashcards' and 'registrada' in txt)),txt;button('Reiniciar',d).click();fill_sample(a,'good');button('Comprobar',d).click();txt=d.locator('.at-feedback').inner_text();assert ('correcta' in txt or (t=='flashcards' and 'registrada' in txt)),txt;snap('example-'+t);button('Cerrar ×',d).click()
  check('example good/bad/reset '+t,f)
  page.evaluate("()=>document.querySelectorAll('dialog.at-dialog[open]').forEach(d=>d.close())")
 def math():
  reset();route('Actividades');m=page.locator('#r10-math');button('Generar vista previa',m).click();text=m.locator('.r10-preview').inner_text();assert 'Clave docente' in text;button('Generar vista previa',m).click();assert m.locator('.r10-preview').inner_text()==text;m.locator('[name=maxOperand]').fill('2');button('Generar vista previa',m).click();assert button('Guardar propuesta para revisar',m).is_disabled();m.locator('[name=maxOperand]').fill('35');button('Generar vista previa',m).click();before=state();button('Guardar propuesta para revisar',m).click();page.wait_for_timeout(250);s=state();assert len(s['activities'])==len(before['activities'])+1;assert s['requests'][-1]['state']=='VALIDATED';assert page.evaluate('()=>__demoOffer()') is None;button('Aprobar propuesta').click();page.wait_for_timeout(150);assert state()['requests'][-1]['state']=='APPROVED';snap('math-approved')
 check('math reproducibility, invalid range, save + human approve',math)
 def material():
  reset();route('Materiales');cards=page.locator('[data-at-material]');assert cards.count()>=6;assert 'Revisión no localizada' not in cards.first.inner_text();card=cards.first;before=len(state()['materials']);button('Regenerar y guardar esta versión',card).click();page.wait_for_timeout(250);saves=page.evaluate('()=>__demoSaves()');assert saves and len(state()['materials'])==before;assert len(saves[-1]['text'])>1000;page.evaluate('()=>__demoCancelSave()');button('Regenerar y guardar esta versión',card).click();page.wait_for_timeout(150);assert len(page.evaluate('()=>__demoSaves()'))==len(saves);button('Lista').click();assert page.locator('.library-grid').get_attribute('data-layout')=='list';button('Cuadrícula').click();snap('materiales-copias')
 check('material regeneration, cancel, layout',material)
 def reopen():
  before=state();page.evaluate('()=>__demoReopen()');page.wait_for_timeout(200);assert state()==before;assert page.locator('.primary-nav').is_visible()
 check('reopen stored snapshot',reopen)
 def references():
  reset('onboarding');page.get_by_text('Desde mis materiales',exact=True).click();page.wait_for_timeout(100);page.locator('[name=referencePaths]').fill('materiales/matematicas.pdf\nplaneaciones/');page.get_by_label('Seleccionar documentos de referencia').set_input_files({'name':'notas.txt','mimeType':'text/plain','buffer':b'Matematicas, 5 grado, 30 minutos.'});page.wait_for_timeout(100);assert 'Matematicas' in page.get_by_label('Texto leído de los documentos').input_value();button('Preparar solicitud para Deska').click();assert 'materiales/matematicas.pdf' in page.get_by_label('Solicitud para configurar el perfil con el asistente').input_value();snap('onboarding-sources')
 check('onboarding source text and relative path handoff',references)
 def onboard_save(mode):
  reset('onboarding');page.get_by_text(mode,exact=True).click();page.locator('input[name=levels][value=primary]').check();
  if mode=='Configuración completa':
   page.locator('[name=subjects]').fill('Matemáticas');page.locator('[name=groups]').fill('5A')
  if mode=='Desde mis materiales':page.locator('[name=referencePaths]').fill('materiales/matematicas.pdf')
  button('Guardar perfil y entrar').click();page.wait_for_selector('.primary-nav');assert state()['profile']['confirmed'];assert 'primary' in state()['profile']['levels'];
  if mode=='Desde mis materiales':assert state()['profile']['referencePaths']==['materiales/matematicas.pdf'];route('Materiales');assert 'materiales/matematicas.pdf' in page.locator('body').inner_text();page.evaluate('()=>__demoReopen()');page.wait_for_timeout(100);assert state()['profile']['referencePaths']==['materiales/matematicas.pdf']
 for mode in ['Inicio rápido','Configuración completa','Desde mis materiales']:check('onboarding save '+mode,lambda mode=mode:onboard_save(mode))
 def reuse():
  reset();route('Actividades');before=state();a=next(a for a in before['activities'] if a['componentType']=='matching');page.locator('[data-focus-key="activity-'+a['id']+'"]').click();ed=page.locator('details.r10-authoring');ed.locator('summary').click();button('Generar vista previa',ed).click();assert button('Guardar propuesta para revisar',ed).is_enabled();button('Guardar propuesta para revisar',ed).click();page.wait_for_timeout(250);s=state();assert len(s['activities'])==len(before['activities'])+1;assert next(x for x in s['activities'] if x['id']==a['id'])==a;assert s['activities'][-1]['componentType']=='flashcards';assert s['requests'][-1]['localOrigin']['activityId']==a['id'];assert s['requests'][-1]['state']=='VALIDATED'
 check('matching to flashcards through UI, provenance and original',reuse)
 def subset():
  reset();route('Actividades');m=page.locator('#r10-math');button('Generar vista previa',m).click();button('Guardar propuesta para revisar',m).click();page.wait_for_timeout(200);before=state();a=before['activities'][-1];page.locator('[data-focus-key="activity-'+a['id']+'"]').click();ed=page.locator('details.r10-authoring');ed.locator('summary').click();checks=ed.locator('.r10-question-picker input[type=checkbox]');checks.nth(0).uncheck();button('Generar vista previa',ed).click();assert button('Guardar propuesta para revisar',ed).is_enabled();button('Guardar propuesta para revisar',ed).click();page.wait_for_timeout(200);s=state();assert len(s['activities'][-1]['parameters']['questions'])==4;assert next(x for x in s['activities'] if x['id']==a['id'])==a;assert s['requests'][-1]['localOrigin']['activityId']==a['id']
 check('question subset through UI, no mutation',subset)
 def evaluation():
  reset();route('Evaluaciones');page.locator('[data-focus-key="evaluation-eval-frac"]').click();photo=page.locator('.evidence-card[data-at-delivery="demo-delivery-2"]');button('Ver fotografía',photo).click();photo.locator('img').wait_for();assert photo.locator('img').evaluate('(img)=>img.naturalWidth>0');result=page.locator('.result-card[data-at-delivery="demo-delivery-2"]');result.locator('[name=review-score-q2]').fill('');button('Marcar como revisado',result).click();page.wait_for_timeout(200);r=next(x for x in state()['evaluationResults'] if x['id']=='demo-result-2');assert r['items'][1]['awardedScore'] is None;assert r['pendingItems']==1;assert '50% de cobertura' in result.inner_text();assert button('Aprobar resultado revisado',result).count()==0;result.locator('[name=review-score-q2]').fill('0');button('Guardar correcciones',result).click();page.wait_for_timeout(200);r=next(x for x in state()['evaluationResults'] if x['id']=='demo-result-2');assert r['items'][1]['awardedScore']==0;assert r['pendingItems']==0;button('Aprobar resultado revisado',result).click();page.wait_for_timeout(150);assert next(x for x in state()['evaluationResults'] if x['id']=='demo-result-2')['reviewState']=='approved';button('Guardar concentrado CSV').first.click();page.wait_for_timeout(150);assert page.evaluate('()=>__demoSaves()')[-1]['name'].endswith('.csv');snap('review-approved')
 check('evaluation evidence, pending not zero, explicit zero, approval and CSV',evaluation)
 def batch_retry():
  reset();s=state();ev=next(x for x in s['evaluations'] if x['id']=='eval-frac');ev.update({'batchTotal':1,'batchCursor':0,'batchState':'offered','pendingBatchRequestId':'browser-retry','pendingBatchEvidenceIds':ev['evidenceIds']});page.evaluate("(value)=>window.deska.storage.set('aulion.p0',value)",s);page.evaluate('()=>__demoReopen()');page.wait_for_selector('.primary-nav');route('Evaluaciones');page.locator('[data-focus-key="evaluation-eval-frac"]').click();before=len(errors);button('Reintentar lote pendiente').click();page.wait_for_timeout(500);assert page.locator('#aulion-status').inner_text().strip();assert not any('selectedBatchEvaluation' in item for item in errors[before:])
 check('evaluation batch retry reaches host without ReferenceError',batch_retry)
 def evaluation_draft():
  reset();route('Evaluaciones');before=len(state()['evaluations']);page.locator('[name=title]').fill('Evaluación sintética completa');page.locator('[name=subjectId]').select_option('math');page.locator('[name=groupId]').select_option('g5a');page.locator('[name=criteria]').fill('Respuesta completa y procedimiento visible.');page.locator('[name=criteriaConfirmed]').click();page.wait_for_timeout(150);assert page.locator('[name=title]').input_value()=='Evaluación sintética completa';assert page.locator('[name=criteria]').input_value()=='Respuesta completa y procedimiento visible.';assert page.locator('[name=subjectId]').input_value()=='math';assert page.locator('[name=groupId]').input_value()=='g5a';page.locator('[name=evidenceFiles]').set_input_files(str(root/'tests/fixtures/vision-fractions-synthetic.png'));page.wait_for_timeout(300);assert page.evaluate("()=>({files:document.querySelector('[name=evidenceFiles]').files.length,required:document.querySelector('[name=evidenceFiles]').required,valid:document.querySelector('[name=evidenceFiles]').validity.valid})")=={'files':0,'required':False,'valid':True};assert 'vision-fractions-synthetic.png' in page.locator('.evidence-selection-list').inner_text();before_errors=len(errors);page.locator('[name=criteria]').fill('Criterio sintético actualizado.');page.locator('[name=title]').click();page.wait_for_timeout(100);assert not page.locator('[name=criteriaConfirmed]').is_checked();assert not any('criteriaConfirmed' in item for item in errors[before_errors:]);page.locator('[name=criteriaConfirmed]').click();page.locator('[name=consent]').click();assert not page.locator('[data-focus-key="evaluation-submit"]').is_disabled();page.locator('[data-focus-key="evaluation-submit"]').click();page.wait_for_timeout(800);assert len(state()['evaluations'])==before+1;assert page.evaluate('()=>__demoOffer()') is not None
 check('evaluation draft survives render and submits complete context',evaluation_draft)
 def academic_context():
  reset();page.locator('[data-focus-key="context-g5a-math"]').click();page.wait_for_timeout(150);route('Actividades');assert page.locator('[data-r6-form="activity-generator"] select[name=subjectId]').input_value()=='math';assert page.locator('[data-r6-form="activity-generator"] select[name=groupId]').input_value()=='g5a';assert page.locator('#r10-math select[name=subjectId]').input_value()=='math';assert page.locator('#r10-math select[name=groupId]').input_value()=='g5a';assert page.locator('#r10-math select[name=groupId] option').all_inner_texts()==['Sin grupo','5A']
 check('activities inherit academic context and filter incompatible groups',academic_context)
 def sidebar_state():
  page.set_viewport_size({'width':600,'height':900});reset();tree=page.locator('details.folio-tree-wrap');assert tree.get_attribute('open') is None;tree.locator('summary').click();assert tree.get_attribute('open')=='';page.locator('[data-focus-key="context-g5a-math"]').click();page.wait_for_timeout(200);assert page.locator('details.folio-tree-wrap').get_attribute('open')==''
 check('sidebar tree keeps teacher expansion after navigation',sidebar_state)
 def accessibility_smoke():
  reset();route('Evaluaciones');missing=page.evaluate("""()=>[...document.querySelectorAll('button,input:not([type=hidden]),select,textarea')].filter(el=>el.offsetWidth||el.offsetHeight||el.getClientRects().length).filter(el=>{if(el.getAttribute('aria-label'))return false;const labelled=el.getAttribute('aria-labelledby');if(labelled&&labelled.split(/\\s+/).some(id=>document.getElementById(id)?.textContent.trim()))return false;if(el.labels&&[...el.labels].some(label=>label.textContent.trim()))return false;return !el.textContent.trim()}).map(el=>({tag:el.tagName,name:el.name||'',type:el.type||''}))""");assert missing==[],missing;page.locator('.skip-link').focus();assert page.evaluate('()=>document.activeElement?.classList.contains("skip-link")') is True;page.keyboard.press('Enter');assert page.url.endswith('#aulion-main')
 check('keyboard entry and visible-control accessible names',accessibility_smoke)
 def dark_mode():
  page.emulate_media(color_scheme='dark');assert page.evaluate('()=>getComputedStyle(document.body).backgroundColor')=='rgb(17, 24, 39)';assert page.evaluate('()=>getComputedStyle(document.documentElement).colorScheme')=='dark';snap('r11-dark-900');page.emulate_media(color_scheme='light');assert page.evaluate('()=>getComputedStyle(document.body).backgroundColor')=='rgb(237, 241, 248)'
 check('light and dark color schemes both render',dark_mode)
 check('zero javascript errors',lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
 check('zero external network requests',lambda: (_ for _ in ()).throw(AssertionError(requests)) if requests else None)
 b.close()
(out/'results.json').write_text(json.dumps({'results':results,'pageerrors':errors,'externalRequests':requests},ensure_ascii=False,indent=2));print('TOTAL',sum(r['result']=='PASS' for r in results),'PASS',sum(r['result']=='FAIL' for r in results),'FAIL',flush=True)
sys.exit(int(any(r['result']=='FAIL' for r in results)))
