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
    assert(!D.roomFits({id:'f_cactus',x,y},fl,[n]));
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
console.log('Placement passed: 84 indoor rotations, hit cells, boundaries, reserved tiles, save migration and repeat loads');
