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
// Focused check map: every business src/app partition and non-core runtime file runs only relevant checks
// (plus tests/code.cjs & tests/impact.cjs). Only FULL_ONLY (shared core, save migration, sync, CI harness)
// and unknown files or hand-edited app.js return null -> full-suite fallback.
// Numbers and save conversions: every unit test, the art checks and the old saves, without the browser playthroughs (the owner's choice, 2027-01-01).
export const DATA_SAVE = [
 'data.js','items-extra.js','recipes-ur.js','src/app/05-defaults-migration.js','src/app/15-save-sync-marks.js'
];
const dataSaveSet = new Set(DATA_SAVE);
export const FULL_ONLY = [
 'cloud-sync.js','src/app/C5-cloud-sync.js',
 'tools/check.mjs','tools/impact.mjs','tools/parts.mjs','tools/smoke.mjs','tools/smoke-saves.mjs',
 'tools/screens/cdp.mjs','tools/screens/serve.mjs','tools/screens/mock-cloud.js','tools/screens/drive-all.mjs',
 '.github/workflows/check.yml',
 'tests/saves/older.cjs'
];
const fullOnlySet = new Set(FULL_ONLY);
const focus = {
 'src/app/00-start-screen-fit.js':['screen','scroll','install','i18n'],
 'src/app/10-ambush.js':['adventure','exploration','controls'],
 'src/app/20-helpers-daily.js':['daily','quests','codex','i18n'],
 'src/app/25-camera.js':['camera','controls','exploration','screen'],
 'src/app/30-scan-rift.js':['exploration','adventure','rarity','rares'],
 'src/app/32-radar.js':['radar','exploration','guide','controls'],
 'src/app/35-ring-effects.js':['adventure','bossgifts','exploration'],
 'src/app/40-ring-fight.js':['adventure','bossgifts','exploration'],
 'src/app/45-grid-loot-merchant.js':['exploration','economy','rares','rarity'],
 'src/app/50-bag-crafting.js':['exploration','menu','plating','collection'],
 'src/app/55-kitchen-walls.js':['placement','furniture','scene','rugs'],
 'src/app/60-lab.js':['lab','menu','dark-cuisine','plating'],
 'src/app/65-diner-kitchen.js':['menu','guests','staff','scene','rating','economy'],
 'src/app/70-staff-books.js':['staff','staff-special','books','economy'],
 'src/app/75-guests-service.js':['guests','scene','rating','street','specials','ledger'],
 'src/app/80-buying.js':['economy','stock','furniture','furniture-values','menu'],
 'src/app/85-staff-pages.js':['staff','staff-special','i18n','scroll'],
 'src/app/90-menu-market-pages.js':['menu','economy','plating','i18n','scroll'],
 'src/app/92-stock-page.js':['stock','economy','i18n','scroll'],
 'src/app/95-codex-daily.js':['codex','collection','daily','rares','i18n','scroll'],
 'src/app/A0-build.js':['placement','furniture','front','rugs','scene','screen'],
 'src/app/A5-clock-hud.js':['idle','screen','ticker','i18n'],
 'src/app/A7-quests.js':['quests','daily','guide','lessons','talk','scene','main-story','cloud'],
 'src/app/B0-factory.js':['farm','economy','rares','i18n'],
 'src/app/B5-modes-windows.js':['screen','scroll','controls','unlocks','i18n'],
 'src/app/C0-account-gm.js':['social','cloud','diner-name','i18n'],
 'src/app/D0-looks-diner-view.js':['scene','placement','front','i18n'],
 'src/app/D3-live-log.js':['ticker','visit','scene','cloud'],
 'src/app/D5-dots-api.js':['dots','quests','daily','social','lessons','guide','codex'],
 'boards.js':['boards','honors','fun','duel','events','i18n'],
 'dish-notes.js':['codex','collection','menu','i18n'],
 'duel-stage.js':['duel','i18n'],
 'i18n.js':['i18n','version'],
 'install.js':['install','version','i18n'],
 'manifest.webmanifest':['install','version'],
 'plating-data.js':['plating','menu','collection'],
 'talk-diner.js':['talk','story','main-story','quests','i18n'],
 'talk-people.js':['talk','story','main-story','quests','i18n'],
 'talk-stories.js':['talk','story','main-story','quests','i18n'],
 'firestore.rules':['cloud','social'],
 'firebase.json':['cloud','social'],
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
const DOC_FILES = new Set(['README.md','AGENTS.md','CLAUDE.md','INDEX.md','.gitignore','music/CREDITS.md','fonts/OFL.txt']);
const STANDALONE_TOOLS = new Set(['tools/pan-balance.cjs','tools/event-sim.cjs','tools/event-kits.cjs','tools/fun-sim.cjs','tools/i18n-keys.cjs','tools/build-bosses.cjs','tools/pull-feedback.mjs','tools/site.mjs','wrangler.jsonc']);
const ART_TESTS = ['tests/art.py','tests/angles.py','tests/art-consistency.py','tests/version.cjs'];
const isArtFile = f => f.startsWith('art/') || f === 'art-sums.json' || f === 'icon-192.png' || f === 'icon-512.png'
 || /^tests\/(art|angles|art-consistency|footprint|pack)\.py$/.test(f)
 || f === 'tools/art-sums.py' || /^tools\/build-.*\.py$/.test(f) || /^tools\/pack.*\.py$/.test(f)
 || f.startsWith('tools/pack/') || f.startsWith('tools/furniture-base/')
 || /^tools\/(cut-sheets|harmonize-art|level-tones|lower-tables|plating_.*|split-feet|story-thumbs)\.py$/.test(f);
function testsFor(f){
 if(fullOnlySet.has(f))return null;
 if(Object.hasOwn(focus,f))return focus[f].map(n=>'tests/'+n+'.cjs');
 if(DOC_FILES.has(f) || f.startsWith('docs/'))return [];
 if(isArtFile(f))return ART_TESTS;
 if(f.startsWith('music/') || f.startsWith('tools/music/'))return ['tests/feedback.cjs','tests/version.cjs'];
 if(f.startsWith('fonts/'))return ['tests/version.cjs','tests/install.cjs'];
 if(/^tests\/[\w-]+\.cjs$/.test(f) && fs.existsSync(f))return [f];
 if(/^tests\/rules\/[\w-]+\.mjs$/.test(f))return ['tests/duel.cjs'];
 if(/^tests\/saves\/[\w.-]+\.json$/.test(f))return ['tests/v12.cjs','tools/smoke-saves.mjs'];
 if(f.startsWith('tools/screens/') || STANDALONE_TOOLS.has(f))return [];
 return null;
}
export function focused(diff){
 if(!diff.length)return null;
 const input=diff.filter(f=>f!=='app.js'&&!Object.hasOwn(pagesCache,f));
 if(!input.length)return diff.includes('app.js')?null:['tests/code.cjs','tests/impact.cjs'];
 if(diff.includes('app.js')&&!input.some(f=>f.startsWith('src/app/')))return null;
 const out=new Set(['tests/code.cjs','tests/impact.cjs']);
 for(const f of input){
  const mapped=dataSaveSet.has(f)?[...suites,...ART_TESTS,'tools/smoke-saves.mjs']:testsFor(f);
  if(mapped===null)return null;
  for(const t of mapped)out.add(t);
 }
 return [...out].sort();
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
   const tests=focused(diff), py=process.platform==='win32'?'python':'python3';
   for(const file of tests)execFileSync(file.endsWith('.py')?py:process.execPath,[file],{stdio:'inherit'});
   console.log('READY (focused): '+tests.length+' checks.');
  }
  else if(args.includes('--run') || args.includes('--focus')) {
   execFileSync(process.execPath,['tools/parts.mjs','--check'],{stdio:'inherit'});
   execFileSync(process.execPath,[result.mode==='docs'?'tests/impact.cjs':'tools/check.mjs'],{stdio:'inherit'});
  }
 }
}
