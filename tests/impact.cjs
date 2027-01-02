const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
(async()=>{
 const {verify,plan,conflicts,focused,select,parts,FULL_ONLY,DATA,SAVES,wordless}=await import('../tools/impact.mjs');
 assert.deepEqual(verify(),[]);
 const subset=focused(['app.js','src/app/A7-quests.js']);
 assert(subset.includes('tests/quests.cjs') && subset.includes('tests/cloud.cjs') && subset.length<30);
 assert.equal(focused(['app.js','story.js']),null);
 assert.equal(focused(['app.js']),null);
 // Numbers are told apart by the part that changed; only the checks that read it come along, and never everything.
 const game=body=>`(function (global) {\n const ITEMS = { a_one: { v: 1 } };\n const TAX = 2;\n const FRONTS = [{ id: 'f_old', v: 1 }];\n const RATE = { n: 1 };\n const total = () => TAX;\n ${body}\n global.RIFT_DATA = { ITEMS, FRONTS, RATE, total };\n})(window);`;
 const p=parts('data.js',game(''),game("for (const x of FRONTS) x.window = true;").replace('n: 1','n: 2').replace('const TAX = 2','const TAX = 3'));
 assert.deepEqual([p.names.sort(),p.marks,p.gone,p.unknown],[['RATE','total'],[['FRONTS','window']],[],[]]);
 assert.deepEqual(parts('data.js',game(''),game('').replace("id: 'f_old'","id: 'f_new'")).gone,['f_old']);
 assert.equal(parts('data.js',game(''),game('startUp();')).unknown.length,1);
 const odd=select(['data.js'],{texts:()=>[game(''),game('startUp();')]});
 assert(odd.stop.length===1 && !odd.full.length && odd.tests.length<5,'an unknown part stops and says why');
 assert(select(['unknown.js']).stop.length && !select(['unknown.js']).full.length);
 assert.deepEqual(focused([SAVES,'app.js']),['tests/cloud.cjs','tests/code.cjs','tests/impact.cjs','tests/v12.cjs','tools/smoke-saves.mjs']);
 const save='tests/saves/v99.json',added=new Set([save]);
 assert(select([save,'src/app/B0-factory.js'],{added}).stop.length,'a new test save without a change to what is saved stops');
 assert(!select([save,SAVES],{added}).stop.length && !select([save],{}).stop.length);
 for(const f of FULL_ONLY)assert.deepEqual(select([f]).full,[f],f);
 assert.equal(focused(['unknown.js']),null);
 const uiPatch=focused(['adventure.js','styles.css','lang-en.js','sw.js','index.html','tests/adventure.cjs']);
 assert(uiPatch && uiPatch.includes('tests/adventure.cjs') && uiPatch.includes('tests/i18n.cjs') && uiPatch.includes('tests/version.cjs') && uiPatch.length<15);
 const taskLive=focused(['src/app/A7-quests.js','src/app/D5-dots-api.js','app.js','iso-scene.js','story.js','lessons.js','guide.js','talk.js','styles.css','lang-en.js','sw.js','index.html','tools/screens/task-layout.mjs','tests/quests.cjs','tests/main-story.cjs','tests/scene.cjs']);
 assert(taskLive && taskLive.length<=30,'taskLive='+taskLive?.length);
 assert.deepEqual(focused(['art/items.webp','art-sums.json']),['tests/angles.py','tests/art-consistency.py','tests/art.py','tests/code.cjs','tests/impact.cjs','tests/version.cjs']);
 assert.deepEqual(focused(['README.md','docs/impact/任务与故事.md']),['tests/code.cjs','tests/impact.cjs']);
 // Exhaustive Class-A check: every tracked file must be scoped EXCEPT app.js and FULL_ONLY.
 const all=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
 // The list itself and its runner never bring in unrelated checks, and new words in a file of numbers bring in only those that read words.
 for(const f of ['tools/impact.mjs','tools/check.mjs'])assert.deepEqual(focused([f]),['tests/code.cjs','tests/impact.cjs'],f);
 assert(!focused(['data.js','app.js','src/app/32-radar.js'],new Set(['data.js'])).includes('tests/duel.cjs'));
 assert.equal(wordless("a(_t('一'), 3)"),wordless("a(_t('二'), 3)"));
 assert.notEqual(wordless("a(_t('一'), 3)"),wordless("a(_t('一'), 4)"));
 // Files of numbers are scoped by their text (above), so the name alone says nothing about them.
 const fullSet=new Set(['app.js',...FULL_ONLY,...DATA]);
 const unexpectedFull=[], unexpectedScoped=[], missingTest=[];
 for(const f of all){
  const res=focused([f]);
  if(res===null && !fullSet.has(f))unexpectedFull.push(f);
  if(res!==null && fullSet.has(f))unexpectedScoped.push(f);
  if(res!==null)for(const t of res)if(!fs.existsSync(t))missingTest.push(f+' -> '+t);
 }
 assert.deepEqual(unexpectedFull,[],'unexpected full fallback: '+unexpectedFull.join(', '));
 assert.deepEqual(unexpectedScoped,[],'FULL_ONLY unexpectedly scoped: '+unexpectedScoped.join(', '));
 assert.deepEqual(missingTest,[],'missing test path: '+missingTest.join(', '));
 // The table of which checks run is the same in both places.
 const table=f=>fs.readFileSync(f,'utf8').replaceAll('\r','').match(/<!-- checks-table -->[\s\S]*<!-- \/checks-table -->/)[0];
 assert.equal(table('INDEX.md'),table('docs/impact/checks.md'));
 // Here, what GitHub runs is refused.
 const here=(...a)=>require('node:child_process').spawnSync(process.execPath,['tools/check.mjs',...a],{env:{...process.env,GITHUB_ACTIONS:''},encoding:'utf8'}).status;
 assert.equal(here('--full'),2); assert.equal(here('--quick'),2); assert.equal(here(),2);
 assert.equal(plan(['README.md']).mode,'docs');
 assert.equal(plan(['README.md'],true).mode,'full');
 for(const f of ['app.js','new.js','art/items.webp','src/app/A7-quests.js','sw.js','tests/quests.cjs'])
   assert.equal(plan(['README.md',f]).mode,'full');
 assert(plan(['quests.js']).affected.includes('src/app/A7-quests.js'));
 assert(plan(['src/app/A7-quests.js']).first.includes('tests/quests.cjs'));
 assert(conflicts(['app.js'],['app.js']).length);
 assert(conflicts(['story.js'],['lessons.js']).length);
 assert.deepEqual(conflicts(['README.md'],['story.js']),[]);
 console.log(`impact index ok (${all.length} files: ${all.length-fullSet.size} scoped, ${FULL_ONLY.length} FULL_ONLY + app.js + numbers)`);
})().catch(e=>{console.error(e);process.exitCode=1});
