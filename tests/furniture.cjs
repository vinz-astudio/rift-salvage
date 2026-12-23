const assert = require('node:assert/strict');
const boot = require('./scene.cjs');
(async () => {
  const f = boot();
  await f.open();
  const st = f.state, all = [...f.D.FURNITURE, ...f.D.OUTDOOR_ITEMS];
  st.floor = 7;
  st.layout = f.D.FURNITURE.map((d,i)=>({uid:i,id:d.id,x:i%8,y:Math.floor(i/8)}));
  st.front.items = f.D.OUTDOOR_ITEMS.map((d,i)=>({uid:100+i,id:d.id,x:i,y:7}));
  const paired = all.filter(d=>d.pair!=null);
  assert.equal(new Set(paired.map(d=>d.pair)).size,16);
  for (const rot of [0,1,2,3]) {
    [...st.layout,...st.front.items].forEach(n=>n.rot=rot);
    f.frames(2);
    const cells = f.calls.filter(a=>a[0]==='details.webp').map(a=>(4*a[2]+a[1])/240);
    for (const d of paired) {
      if (d.id==='f_trophy_shelf' && rot===1) assert(f.calls.some(a=>a[0]==='trophies-left.webp'));
      else assert(cells.includes(d.pair+Number(rot>=2)), d.id+' rotation '+rot);
    }
    assert(f.calls.some(a=>a[0]==='travelers.webp'));
  }
  st.layout=[]; st.front.items=[];
  f.get('btnEditLayout').onclick();
  f.tab('decor');
  const html=f.get('buildBody').innerHTML;
  for(const d of all.filter(d=>d.cat==='decor'||d.id.startsWith('o_')))
    assert.equal(html.split('data-card="'+d.id+'"').length,2,d.id);
  for(const label of ['仅室内','仅室外','室内外皆可']) assert(html.includes(label));
  for(const d of all.filter(d=>d.outdoor)){
    st.furnitureInv[d.id]=1;
    assert(f.hold(d.id));
    const node=f.hand().from, spot=f.slots()[0];
    f.drag([spot.x,spot.y],'outdoor'); f.drop();
    assert(st.front.items.includes(node)); assert(!st.layout.includes(node));
    f.drag([1,1],'floor'); f.drop();
    assert(st.layout.includes(node)); assert(!st.front.items.includes(node));
    f.store(); assert.equal(st.furnitureInv[d.id],1);
  }
  console.log('Furniture: paired drawings, travelers, catalog and two-way moves passed');
})().catch(e=>{console.error(e);process.exitCode=1});
