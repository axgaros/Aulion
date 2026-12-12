// Local, no-network inspection and optional explicit project-scoped distribution.
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../', import.meta.url));
const canonical = join(root,'skills','aulion');
const distributed = join(root,'.agents','skills','aulion');
const sync = process.argv.includes('--sync');
if (process.argv.slice(2).some(x=>x!=='--sync')) throw Error('Uso: node scripts/check-aulion-skill.mjs [--sync]');
async function walk(dir) {
  const out = [];
  for (const ent of await readdir(dir,{withFileTypes:true})) {
    const p=join(dir,ent.name);
    if (ent.isSymbolicLink()) throw Error(`No se admiten enlaces simbólicos: ${p}`);
    if (ent.isDirectory()) out.push(...await walk(p));
    else if (ent.isFile()) out.push(p);
  }
  return out.sort();
}
const paths=await walk(canonical);
const names=paths.map(p=>relative(canonical,p).replaceAll('\\','/'));
const skill=await readFile(join(canonical,'SKILL.md'),'utf8');
assert.match(skill,/^---\nname: aulion\ndescription: [^\n]{1,1024}\nmetadata:\n  version: "1\.3\.0"\n---\n/);
assert.ok(skill.split('\n').length<=500);
for(const folder of ['pedagogy','research','activities','adaptation','assessment','quality']) assert.ok(names.includes(`references/${folder}/PROCEDURE.md`));
for(const p of paths.filter(p=>p.endsWith('.md'))) {
  const text=await readFile(p,'utf8');
  for(const m of text.matchAll(/\[[^\]\n]+\]\(([^)\s]+)\)/g)) {
    const link=m[1]; if (/^https?:\/\//.test(link)||link.startsWith('#')) continue;
    const target=resolve(dirname(p),link.split('#')[0]);
    assert.ok(paths.includes(target),`Enlace local ausente: ${relative(canonical,p)} -> ${link}`);
  }
}
if(sync) {
  // No borrado ni sobrescritura de una skill no administrada: sólo archivos de esta skill.
  await mkdir(distributed,{recursive:true});
  const existing=await walk(distributed);
  for(const p of existing) assert.ok(names.includes(relative(distributed,p).replaceAll('\\','/')),`Archivo ajeno; sincronización detenida: ${p}`);
  for(const p of existing) {
    const rel=relative(distributed,p);
    // The generated mirror can be refreshed, but only if it identifies itself as Aulion.
    if(rel==='SKILL.md') assert.match(await readFile(p,'utf8'),/^---\r?\nname: aulion\r?\n/);
  }
  for(const p of paths) {const dst=join(distributed,relative(canonical,p)); await mkdir(dirname(dst),{recursive:true}); await writeFile(dst,await readFile(p));}
}
const mirror=await walk(distributed);
assert.deepEqual(mirror.map(p=>relative(distributed,p).replaceAll('\\','/')),names);
const hashes={};
for(const p of paths) {
  const bytes=await readFile(p); const name=relative(canonical,p).replaceAll('\\','/');
  assert.deepEqual(await readFile(join(distributed,name)),bytes,`Copia desactualizada: ${name}`);
  hashes[name]=createHash('sha256').update(bytes).digest('hex');
}
console.log(JSON.stringify({status:'PASS_LOCAL',canonical:'skills/aulion',mirror:'.agents/skills/aulion',files:names.length,hashes},null,2));
