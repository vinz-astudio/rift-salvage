"""Check projected contact supports, centering and reflection on real atlas masks."""
from pathlib import Path
import json
import subprocess
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
probe = r"""
const pixels=JSON.parse(require('fs').readFileSync(0,'utf8'));
function canvas(original) {
  let data;
  const ctx = {};
  ctx.drawImage=(img,x,y)=> {
    const key=img.file+':'+x+':'+y;
    if(!pixels[key]) return;
    const mask=Buffer.from(pixels[key],'base64');
    data=new Uint8Array(240*240*4);
    for(let i=0;i<240*240;i++) data[i*4+3]=(mask[i>>3] & (128>>(i%8))) ? 255:0;
  };
  ctx.getImageData=()=>({data});
  const proxy = new Proxy(ctx,{get:(t,k)=> k in t?t[k]:original.getContext()[k]});
  return {getContext:()=>proxy};
}
const game = require('./tests/scene.cjs')(undefined,canvas);
(async () => {
  await game.open();
  const {state:s, D, S} = game, results = [];
  const sprites = new Set(['furn.png','furn-back.webp','outdoor.png','details.webp','trophies-left.webp','asym-left.webp']);
  for (const outside of [false,true]) {
    const defs = outside ? [...D.OUTDOOR_ITEMS,...D.FURNITURE.filter(f=>f.outdoor)] : D.FURNITURE.filter(f=>f.rug==null);   // rugs of rugs.webp are flat textures, not sprites (tests/rugs.cjs)
    for (const {id} of defs) for (let rot=0;rot<4;rot++) {
      const n={uid:123,id,rot,...(outside ? game.slots()[0] : {x:1,y:1})};
      s.layout=outside?[]:[n];
      s.front.items=outside?[n]:[];
      game.frames(2);
      const calls=game.calls.filter(a=>sprites.has(a[0]));
      if(calls.length!==1) throw Error(id+' draw count '+calls.length);
      const [w,h]=D.footprint(n);
      results.push([outside,id,rot,w,h,S.px(n.x+w/2,n.y+h/2),calls[0],calls[0].at]);
    }
  }
  console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1});
"""
import base64
images, masks = {}, {}
for file in ('furn.png','furn-back.webp','outdoor.png','details.webp','trophies-left.webp','asym-left.webp'):
    im = images[file] = np.asarray(Image.open(root/'art'/file).convert('RGBA'))[:,:,3]
    for y in range(0, im.shape[0], 240):
        for x in range(0, im.shape[1], 240):
            alpha = np.packbits(im[y:y+240, x:x+240] > 140)
            masks[f'{file}:{x}:{y}'] = base64.b64encode(alpha).decode()
rows = json.loads(subprocess.check_output(['node','-e',probe], cwd=root, input=json.dumps(masks).encode()))
assert len(rows)==260
violations = {}
for outside, name, rot, cols, rows_n, center, draw, at in rows:
    file, sx, sy, sw, sh, dx, dy, w, h = draw
    y,x = np.where(images[file][sy:sy+sh,sx:sx+sw] > 140)
    # Mirrored draws translate to the anchor before horizontal reflection.
    u = dx + (x+.5)*w/sw
    mirror = dx<0
    if mirror: assert abs(at[0]-center['x'])<.001, (name,at,center)
    u = -u if mirror else u-center['x']
    v = dy + (y+.5)*h/sh-center['y']
    excess = max((v+u/2).max()-25*cols,(v-u/2).max()-25*rows_n)
    reversed_face = name == 'f_water_fountain' or (rot>=2 and name in ('o_menu','o_planter','o_arrow','f_counter'))
    asym_left = {'f_counter','f_rust_cat','o_clock','f_holo_menu','o_menu','o_sign','f_coffee','f_gas_range','f_fridge_display','f_aquarium','f_neon_sign','f_water_fountain','f_barrel_stove','o_postbox','f_wok','f_steamer','f_fryer','f_grill','f_solar','f_pulse'}
    assert mirror == (bool(rot%2) != reversed_face and not (name=='f_trophy_shelf' and rot==1) and not (name in asym_left and rot==1)), (name,rot)
    # Independent bottom silhouette in screen coordinates. Rear contact on
    # opaque furniture is inferred by symmetry. Rugs expose all four edges.
    rug = name == 'f_carpet_rug'
    narrow = name in 'f_neon_sign f_holo_menu o_arrow o_lantern o_clock o_postbox f_shroom_lamp f_potted_moss f_cactus f_fan f_lampjar f_tyre f_manhole'.split()
    feet = u[v >= v.max() - (1 if rug else .125 if narrow else .34)*np.ptp(v)]
    assert abs(feet.min()+feet.max()) < .01, (name,rot)
    assert abs(u).max()<25*(cols+rows_n)
    if rug:
        assert abs(v.max()+v.min())<.01
        excess=max(excess,abs(v+u/2).max()-25*cols,abs(v-u/2).max()-25*rows_n)
    else:
        depth = np.ptp(feet)+w/sw
        if name in 'f_barrel_stove f_water_fountain f_neon_sign f_shroom_lamp f_potted_moss f_cactus f_spool f_tyre f_manhole f_fan f_lampjar f_tireflower o_clock o_lantern'.split():
            offset=v.max()+h/sh/2-depth*.21
        else:
            offset=((v+u/2).max()+(v-u/2).max())/2+.75*h/sh-depth/4
        assert abs(offset)<.01, (name,rot,offset)
    if excess > 0:
        key = ('street' if outside else 'room',name)
        violations.setdefault(key,{})[rot]=round(excess,2)
for key, errors in violations.items():
    print(*key,errors)
print(len(rows),'placements,',len(violations),'item/area failures')
raise SystemExit(bool(violations))
