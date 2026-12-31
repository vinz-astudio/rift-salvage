const assert=require('node:assert/strict');
(async()=>{
 const {verify,plan,conflicts,focused}=await import('../tools/impact.mjs');
 assert.deepEqual(verify(),[]);
 const subset=focused(['app.js','src/app/A7-quests.js']);
 assert(subset.includes('tests/quests.cjs') && subset.includes('tests/cloud.cjs') && subset.length<30);
 assert.equal(focused(['app.js','story.js']),null);
 assert.equal(focused(['quests.js','src/app/05-defaults-migration.js']),null);
 assert.equal(focused(['unknown.js']),null);
 for(const file of ['story.js','lessons.js','talk.js','iso-scene.js','src/app/D3-live-log.js','quests.js','adventure.js','styles.css','lang-en.js','sw.js','index.html','guide.js','tests/adventure.cjs']){
   const selected=focused([file]);
   assert(selected.length>2 && selected.every(f=>require('node:fs').existsSync(f)),file);
 }
 const uiPatch=focused(['adventure.js','styles.css','lang-en.js','sw.js','index.html','tests/adventure.cjs']);
 assert(uiPatch && uiPatch.includes('tests/adventure.cjs') && uiPatch.includes('tests/i18n.cjs') && uiPatch.includes('tests/version.cjs') && uiPatch.length<15);
 assert.equal(focused(['data.js']),null);
 assert.equal(focused(['tools/check.mjs']),null);
 assert.equal(plan(['README.md']).mode,'docs');
 assert.equal(plan(['README.md'],true).mode,'full');
 for(const f of ['app.js','new.js','art/items.webp','src/app/A7-quests.js','sw.js','tests/quests.cjs'])
   assert.equal(plan(['README.md',f]).mode,'full');
 assert(plan(['quests.js']).affected.includes('src/app/A7-quests.js'));
 assert(plan(['src/app/A7-quests.js']).first.includes('tests/quests.cjs'));
 assert(conflicts(['app.js'],['app.js']).length);
 assert(conflicts(['story.js'],['lessons.js']).length);
 assert.deepEqual(conflicts(['README.md'],['story.js']),[]);
 console.log('impact index ok');
})().catch(e=>{console.error(e);process.exitCode=1});
