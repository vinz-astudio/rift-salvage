const assert = require('node:assert/strict');
const boot = require('./scene.cjs');
(async () => {
  const f = boot();
  await f.open();
  const st = f.state, all = [...f.D.FURNITURE, ...f.D.OUTDOOR_ITEMS];
  st.floor = 7;
  st.open.all = true;   // this test is about the drawings and the catalog, not about what a level opens
  st.layout = f.D.FURNITURE.map((d,i)=>({uid:i,id:d.id,x:i%8,y:Math.floor(i/8)}));
  st.front.items = f.D.OUTDOOR_ITEMS.map((d,i)=>({uid:100+i,id:d.id,x:i,y:7}));
  const paired = all.filter(d=>d.pair!=null);
  assert.equal(new Set(paired.map(d=>d.pair)).size,48);
  for (const rot of [0,1,2,3]) {
    [...st.layout,...st.front.items].forEach(n=>n.rot=rot);
    f.frames(2);
    const cells = f.calls.filter(a=>a[0]==='details.webp').map(a=>(4*a[2]+a[1])/240);
    const asymLeft = { f_counter: 0, f_rust_cat: 1, o_clock: 2, f_holo_menu: 3, o_menu: 4, o_sign: 5, f_coffee: 6, f_gas_range: 7, f_fridge_display: 8, f_aquarium: 9, f_neon_sign: 10, f_water_fountain: 11, f_barrel_stove: 12, o_postbox: 13, f_wok: 14, f_steamer: 15, f_fryer: 16, f_grill: 17, f_solar: 18, f_pulse: 19, f_specimen_jar: 20, f_incense_skull: 21, o_sludge_barrel: 22, o_toxic_sign: 23, o_purple_mist_sign: 24 };
    const asymBack = { f_counter: 0, f_gas_range: 1, f_holo_menu: 2, f_water_fountain: 3, f_coffee: 4, f_wok: 5, f_aquarium: 6, f_neon_sign: 7, o_arrow: 9, f_specimen_jar: 10, f_incense_skull: 11, o_sludge_barrel: 12, o_toxic_sign: 13, o_purple_mist_sign: 14 };
    const backNative = { o_menu: 3, o_planter: 3, o_arrow: 3, f_water_fountain: 2 };
    const asymCells = f.calls.filter(a=>a[0]==='asym-left.webp').map(a=>(4*a[2]+a[1])/240);
    const asymBackCells = f.calls.filter(a=>a[0]==='asym-back.webp').map(a=>(4*a[2]+a[1])/240);
    for (const d of paired) {
      const native = backNative[d.id] ?? 2;
      if (d.id==='f_trophy_shelf' && rot===1) assert(f.calls.some(a=>a[0]==='trophies-left.webp'));
      else if (d.id==='o_arrow' && rot===1) assert(asymBackCells.includes(8), 'o_arrow asym-back rotation 1');
      else if (d.id in asymLeft && rot===1) assert(asymCells.includes(asymLeft[d.id]), d.id+' asym-left rotation 1');
      else if (rot>=2 && d.id in asymBack && rot!==native) assert(asymBackCells.includes(asymBack[d.id]), d.id+' asym-back rotation '+rot);
      else assert(cells.includes(d.pair+Number(rot>=2 && d.cat!=='table')), d.id+' rotation '+rot);
    }
    assert(f.calls.some(a=>a[0]==='travelers.webp'));
  }
  st.layout=[]; st.front.items=[];
  f.get('btnEditLayout').onclick();
  f.tab('decor');
  const html=f.get('buildBody').innerHTML;
  for(const d of all.filter(d=>d.cat==='decor'||d.id.startsWith('o_')))
    assert.equal(html.split('data-card="'+d.id+'"').length,d.rare?1:2,d.id);   // an ultra-rare piece is on no list until it is found
  for (const cat of ['table','stove','decor']) assert(all.filter(d=>d.cat===cat).length>=10, 'at least ten designs: '+cat);
  assert(f.D.WALL_ITEMS.length>=10);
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
