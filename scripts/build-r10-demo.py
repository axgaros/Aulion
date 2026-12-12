"""Build a self-contained review copy from the native source tree. No code fetched."""
from pathlib import Path
import json,base64,re,sys
root=Path(__file__).resolve().parents[1]; panel=root/'panel'; out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'AULION_FINAL_R11.html'
enc=lambda content: 'data:text/javascript;base64,'+base64.b64encode(content.encode()).decode()
icon='data:image/svg+xml;base64,'+base64.b64encode((panel/'icon.svg').read_bytes()).decode()
imports={}
for p in [*sorted((panel/'js').glob('*.js')),panel/'app.js']:
    code=p.read_text();code=re.sub(r'''(["'])(?:\./js/|\./)([\w-]+)\.js\1''',lambda m:'"aulion/'+m.group(2)+'"',code)
    code=code.replace('import curriculum from "./knowledge/curriculum.json" with { type: "json" };','const curriculum = '+(panel/'knowledge/curriculum.json').read_text()+';')
    code=code.replace('import manifest from "../panel.json" with { type: "json" };','const manifest = '+(panel/'panel.json').read_text()+';')
    code=code.replace('new URL("aulion/activity-engine", import.meta.url).href','"aulion/activity-engine"')
    code=code.replace('"./icon.svg"',json.dumps(icon))
    # app auto-boots in native panel; standalone demo explicitly initializes once.
    if p.stem=='app':code=code[:code.index('if (typeof window !== "undefined" && globalThis.deska)')]
    imports['aulion/'+p.stem]=enc(code)
html=(panel/'index.html').read_text().replace('<link rel="icon" href="./icon.svg" type="image/svg+xml">',f'<link rel="icon" href="{icon}" type="image/svg+xml">')
style=(panel/'app.css').read_text()+'''\n.preview-strip{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 12px;background:#17233D;color:#fff;font:12px/1.3 system-ui,sans-serif}.preview-strip strong{font-size:11px;white-space:nowrap}.preview-strip span{flex:1;min-width:130px;color:#E0E6FF}.preview-controls{display:flex;gap:5px}.preview-strip button{border:1px solid #8496B1;border-radius:5px;padding:5px 8px;color:#fff!important;background:transparent;font:inherit;white-space:normal}.preview-strip button[aria-pressed=true]{background:#3545D4!important;color:#fff!important;border-color:#E0E6FF}.preview-strip button:focus-visible{outline:2px solid #FFD35A}.preview-strip button:disabled{opacity:.7}'''
html=html.replace('<link rel="stylesheet" href="./app.css">','<style>'+style+'</style><script type="importmap">'+json.dumps({'imports':imports})+'</script>')
html=html.replace('<body>','<body><div class="preview-strip"><strong>AULION · FINAL R11</strong><span id="demo-message">Demostración local · sin conexión a IA</span><div class="preview-controls"><button id="demo-onboarding" type="button" aria-pressed="true">Onboarding</button><button id="demo-panel" type="button" aria-pressed="false">Ver panel de ejemplo</button></div></div>',1)
html=html.replace('src="./icon.svg"','src="'+icon+'"').replace('<script src="/__deska/sdk.js"></script>','<script>'+(root/'tests/browser/fixtures/demo-sdk.js').read_text()+'</script>').replace('<script type="module" src="./app.js"></script>','<script type="module">'+(root/'tests/browser/fixtures/demo-switch.js').read_text()+'</script>')
out.write_text(html);print(out, out.stat().st_size)
