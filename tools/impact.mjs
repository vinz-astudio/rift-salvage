import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r','');
const paths=(dir,ext)=>fs.readdirSync(dir).filter(x=>x.endsWith(ext)).sort().map(x=>dir==='.'?x:dir+'/'+x);
const files=[...paths('src/app','.js'),...paths('.','.js').filter(x=>x!=='app.js')];
const suites=paths('tests','.cjs');
const groups={
 '任务与故事':/^(A7|quests|lessons|story|guide|talk|95)/,
 '探索与制作':/^(10|25|30|35|40|45|50|55|60|B0|adventure|plating|recipes|dish|items)/,
 '餐厅与实况':/^(65|70|75|80|85|90|92|A0|D0|D3|iso|visit)/,
 '账户与活动':/^(C0|C5|cloud|social|boards|duel|fun|events|honors)/,
 '公共基础':/.*/
};
const group=f=>Object.keys(groups).find(g=>groups[g].test(f.split('/').pop()));
// Over-approximate: keep shadowed names, strings and property references too.
// Never use a missing static edge as proof that runtime checks can be omitted.
const ids=s=>new Set(s.match(/[a-zA-Z_$][\w$]*/g)||[]);
const src=new Map([...files,...suites].map(f=>[f,read(f)]));
const uses=new Map([...src].map(([f,s])=>[f,ids(s)]));
const owners=new Map();
for(const f of files){
 const s=src.get(f);
 for(const m of s.matchAll(/(?:\b(?:function|let|const|var|class)\s+|\bwindow\.)([\w$]+)\s*(?=[=(;,\s])|\b(RIFT_\w+)\s*=/g)){
  const name=m[1]||m[2];
  if(name.startsWith("RIFT_") && !new RegExp("[.]"+name+"\\s*=(?!=)").test(s))continue;
  if(!owners.has(name)) owners.set(name,new Set());
  owners.get(name).add(f);
 }
}
const deps=new Map(files.map(f=>[f,new Set()]));
const bindings=JSON.parse(execFileSync(process.execPath,['--expose-internals','tests/code.cjs','--dependencies'],{encoding:'utf8'}));
for(const edge of bindings){
 const [from,to]=edge.split(' ');
 deps.get(from).add(to);
}
for(const f of files) for(const name of uses.get(f)){
 if(!name.startsWith('RIFT_')) continue;
 for(const provider of owners.get(name)||[]) if(provider!==f)deps.get(f).add(provider);
}
const reverse=f=>files.filter(x=>deps.get(x).has(f));
const fields=f=>[...new Set(Array.from(src.get(f).matchAll(/\bstate\??\.([\w$]+)/g),m=>m[1]))].sort();
const related=f=>suites.filter(t=>src.get(t).includes(f.split('/').pop())||[...uses.get(t)].some(k=>k.length>=7&&owners.get(k)?.size===1&&owners.get(k).has(f)));
const list=xs=>[...xs].sort().map(x=>x.replace('src/app/','').replace('tests/','')).join('、')||'未识别';
export function pages(){
 const out={};
 for(const g of Object.keys(groups)){
  const members=files.filter(f=>group(f)===g);
  out['docs/impact/'+g+'.md']='# '+g+'\n\n[返回总索引](../../INDEX.md) · [验收规则](checks.md)\n\n'+members.map(f=>'## '+f+'\n\n[源码](../../'+f+')\n\n- 可能依赖 '+list(deps.get(f))+'\n- 可能调用本文件 '+list(reverse(f))+'\n- 共享状态 '+list(fields(f))+'\n- 优先检查 '+list(related(f))+'\n').join('\n');
 }
 return out;
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd();
const lines=s=>s?s.split('\0').filter(Boolean):[];
function changed(base){
 return [...new Set([...lines(git('diff','--no-renames','--name-only','-z',base,'--')),...lines(git('ls-files','--others','--exclude-standard','-z'))])].sort();
}
// Focused check map: small/scoped edits run only relevant checks (plus code & impact).
// Shared core files (data.js, items-extra.js, recipes-ur.js, cloud-sync.js, 05-defaults-migration.js),
// art/*, tools/*, .github/* and unknown files return null -> full 71-check fallback.
const focus = {
 'src/app/A7-quests.js':['quests','daily','guide','lessons','talk','scene','main-story','cloud'],
 'src/app/D3-live-log.js':['ticker','visit','scene','cloud'],
 'lessons.js':['lessons','quests','guide','i18n','main-story','daily'],
 'story.js':['main-story','collection','codex','guide','lessons','quests','i18n','story'],
 'talk.js':['talk','quests','story','main-story'],
 'iso-scene.js':['scene','visit','placement','guests','staff','staff-special','quests','street','talk','screen'],
 'quests.js':['quests','talk','cloud','daily','lessons','scene','main-story'],
 'adventure.js':['adventure','bossgifts','i18n'],
 'styles.css':['screen','scroll','version'],
 'lang-en.js':['i18n','version'],
 'sw.js':['version','install'],
 'index.html':['version','i18n','install'],
 'guide.js':['guide','lessons','quests','i18n'],
 'help.js':['help','i18n'],
 'honors.js':['honors','fun','boards','i18n'],
 'events.js':['events','adventure','boards','i18n'],
 'duel.js':['duel','boards','adventure','i18n'],
 'social.js':['social','visit','i18n'],
 'visit.js':['visit','social','scene','i18n'],
 'plating.js':['plating','menu','i18n'],
 'fun.js':['fun','honors','i18n'],
 'feedback.js':['feedback','controls']
};
export function focused(diff){
 const input=diff.filter(f=>f!=='app.js'&&!Object.hasOwn(pagesCache,f));
 if(!input.length)return null;
 const isFocusTest=f=>/^tests\/[\w-]+\.cjs$/.test(f)&&fs.existsSync(f);
 if(!input.every(f=>Object.hasOwn(focus,f)||isFocusTest(f)))return null;
 if(diff.includes('app.js')&&!input.some(f=>f.startsWith('src/app/')))return null;
 const mapped=input.flatMap(f=>Object.hasOwn(focus,f)?focus[f].map(n=>'tests/'+n+'.cjs'):[f]);
 const extra=input.filter(f=>Object.hasOwn(focus,f)&&f!=='adventure.js'&&f!=='styles.css'&&f!=='lang-en.js'&&f!=='sw.js'&&f!=='index.html').flatMap(related);
 return [...new Set(['tests/code.cjs','tests/impact.cjs',...mapped,...extra])].sort();
}
const pagesCache=pages();
export function plan(diff,stale=false){
 const touched=new Set(diff.filter(f=>deps.has(f)));
 for(const f of touched) for(const consumer of reverse(f)) touched.add(consumer);
 const docs=diff.length>0&&diff.every(f=>['README.md','INDEX.md','docs/impact/checks.md'].includes(f));
 return {mode:!stale&&docs?'docs':'full',affected:[...touched].sort(),first:[...new Set([...touched].flatMap(related))].sort()};
}
export function conflicts(a,b){
 if(!a.length||!b.length)return [];
 const shared=a.filter(f=>b.includes(f));
 const risk=xs=>xs.some(f=>!['README.md','INDEX.md','docs/impact/checks.md'].includes(f));
 if(risk(a)&&risk(b))shared.push('共享运行时或未确认边界，需核对后串行集成');
 return shared;
}
export function verify(write=false){
 const stale=[];
 for(const [f,body] of Object.entries(pagesCache)){
  if(write)fs.writeFileSync(f,body);
  else if(!fs.existsSync(f)||read(f)!==body)stale.push(f);
 }
 return stale;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2), option=k=>args.find(a=>a.startsWith(k+'='))?.slice(k.length+1);
 const stale=verify(args.includes('--write'));
 if(!args.includes('--write')){
  const base=option('--base')||'origin/main', diff=changed(base);
  const allow=option('--allow')?.split(','), other=option('--other')?.split(',')||[];
  const outside=allow?diff.filter(f=>!allow.includes(f)):diff;
  const collision=conflicts(diff,other), result=plan(diff,stale.length);
  console.log(JSON.stringify({base:git('rev-parse',base),diff,stale,outside,collision,...result},null,2));
  if(stale.length||outside.length||collision.length||!allow)process.exitCode=1;
  else if(args.includes('--focus') && !args.includes('--run') && focused(diff)){
   const tests=focused(diff);
   for(const file of tests)execFileSync(process.execPath,[file],{stdio:'inherit'});
   console.log('READY (focused): '+tests.length+' checks.');
  }
  else if(args.includes('--run') || args.includes('--focus')) {
   execFileSync(process.execPath,['tools/parts.mjs','--check'],{stdio:'inherit'});
   execFileSync(process.execPath,[result.mode==='docs'?'tests/impact.cjs':'tools/check.mjs'],{stdio:'inherit'});
  }
 }
}
