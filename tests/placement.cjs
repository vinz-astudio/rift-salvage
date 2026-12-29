const assert = require('node:assert/strict');
const boot = require('./scene.cjs');
const g = boot(), {D,state:s}=g, fl=D.FLOORS[0];
const tank={id:'f_aquarium',uid:501,x:0,y:0,rot:0};
const counter={id:'f_counter',uid:502,x:3,y:0,rot:0};
for(const {id} of D.FURNITURE) for(let rot=0;rot<4;rot++){
  const n={...tank,id,rot};
  const [w,h]=D.footprint(n);
  s.layout=[n];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    assert.equal(g.pieceAt([x,y]),n);
    // A rug is the bottom layer: a piece on top meets nothing there, another rug does (tests/rugs.cjs).
    if(D.isRug(n)){ assert.equal(D.roomFits({id:'f_cactus',x,y},fl,[n]),D.roomFits({id:'f_cactus',x,y},fl,[])); assert(!D.roomFits({id:'f_rug_sack',x,y},fl,[n])); }
    else assert(!D.roomFits({id:'f_cactus',x,y},fl,[n]));
  }
  assert(!D.roomFits({...n,x:fl.cols-w+1},fl,[]));
  assert(!D.roomFits({...n,y:fl.rows-h+1},fl,[]));
}
s.layout=[tank,counter];
assert(!g.cashierOk(1,1,0,counter));
assert(!g.postFree(0,1,'chef'));
assert(!D.roomFits(tank,fl,[],{chef:{x:0,y:1}}));
assert(!D.roomFits({...tank,x:3},fl,[]));
assert(!D.roomFits({...tank,x:1,rot:1},fl,[counter]));
s.floor=0; s.posts={}; s.furnitureInv={f_aquarium:3};
s.layout=[counter,{...tank,x:0,y:2}];
const migrated=boot(s).state;
assert.deepEqual(Array.from(D.floorCells(migrated.layout.find(a=>a.uid===501)),p=>p.join()),['0,2','1,2']);
assert.equal(JSON.stringify(boot(migrated).state.layout),JSON.stringify(migrated.layout));
s.layout=[counter,tank];
for(let y=0;y<3;y++)for(let x=0;x<4;x++){
  if((!y&&(!x||x>=2))||(x===3&&y===1))continue;
  s.layout.push({id:'f_cactus',x,y,uid:600+x+y*4,rot:0});
}
const packed=boot(s).state;
assert.equal(packed.furnitureInv.f_aquarium,4);
assert.equal(boot(packed).state.furnitureInv.f_aquarium,4);
assert(!packed.layout.some(n=>n.uid===501));
// An old diner whose desk would grow into a wall across the room: it moves so the table and stove stay reachable.
{
  const old=[{uid:1,id:'f_counter',x:2,y:0,rot:2},{uid:2,id:'f_scrap_table',x:1,y:0},{uid:3,id:'f_barrel_stove',x:2,y:2}];
  const front={door:.5,doorSide:'R',style:0}, inv={}, fit=D.fitLargePieces(old,D.FLOORS[0],{},front,inv);
  assert.equal(fit.stored,0); assert.deepEqual(inv,{});
  const taken=new Set(old.flatMap(n=>D.floorCells(n).map(c=>c.join()))), door=D.roomDoor(D.FLOORS[0],front), seen=new Set([door.join()]), todo=[door];
  const around=([x,y])=>[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
  while(todo.length)for(const c of around(todo.pop()))if(c[0]>=0&&c[1]>=0&&c[0]<4&&c[1]<3&&!taken.has(c.join())&&!seen.has(c.join())){seen.add(c.join());todo.push(c);}
  for(const n of old) assert(D.floorCells(n).some(c=>around(c).some(a=>seen.has(a.join()))),n.id+' reachable');
  const again=JSON.stringify(old); D.fitLargePieces(old,D.FLOORS[0],{},front,inv); assert.equal(JSON.stringify(old),again,'a second load moves nothing');
}
console.log('Placement passed: 84 indoor rotations, hit cells, boundaries, reserved tiles, save migration and repeat loads');
