// Every vessel with random dishes. node tools/screens/serve.mjs . tools/screens/mock-cloud.js   then   node tools/screens/plating-check.mjs <outDir>
// (a dozen stray edge pixels from rounding are not counted)
// Counts food past the two ends of the opening and pixels painted over the front of the vessel, and saves sheets to look at.
import { open, sleep } from './cdp.mjs';
const b = await open({ out: process.argv[2], url: 'http://127.0.0.1:8765/index.html', fresh: false });
await b.s('Emulation.setDeviceMetricsOverride', { width: 1540, height: 1330, deviceScaleFactor: 1, mobile: false });
const run = async code => { await b.js(`window.R='';(async()=>{try{await Plating.load();window.R=await(async()=>{${code}})()}catch(e){window.R='ERROR '+e.stack}})()`); for (let i = 0; i < 400; i++) { const r = await b.js('window.R'); if (r) return r; await sleep(300); } return 'no answer'; };
const setup = `const D=RIFT_DATA,ids=Object.keys(D.ITEMS),food=ids.filter(i=>!D.isSpice(i)&&!D.isVessel(i)),spice=ids.filter(D.isSpice),vessels=ids.filter(D.isVessel),ways=Object.keys(D.LAB_METHODS);
let s=7;const r=()=>{s=Math.imul(s^s>>>15,2246822519)+0x9E3779B9|0;return(s>>>0)/4294967296},pick=a=>a[r()*a.length|0];
const make=(v,i)=>({id:'t'+i,look:r()*1e9|0,vesselId:v,isLiquid:i%2===1&&!!D.ITEMS[v].holdsLiquid,methods:[...Array(i%5)].map(()=>pick(ways)),materials:Object.fromEntries([...Array(1+i%5)].map(()=>[pick(food),1]).concat(i%3?[[pick(spice),1]]:[]))});
const join=d=>(d.cooked=Object.keys(d.materials).map(id=>({id,s:d.methods.map((_,i)=>i).filter(()=>r()<.6),c:r()*100|0})),d);`;
const report = await run(setup + `const G=PLATING_DATA,bad={},S=240,glass={},float={},hollow={};let several=0,n=0,control=0,rims=0;
const px=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
for(const id of vessels){const name=D.ITEMS[id].pic,v=G.vessel[name],[,,vw,vh]=v.at,masks={};
 // one of the (up to three) vessels at a time: what may not change is the same as in a picture of that vessel empty
 const mask=(u,W)=>masks[[u.x,u.y,u.k]]??=(()=>{const m=document.createElement('canvas');m.width=m.height=W;const q=m.getContext('2d');q.scale(W/S,W/S);q.translate(u.x,u.y);q.scale(u.k,u.k);
  const g=v.edge&&!v.glass?v.edge:null;if(g){const chain=()=>{q.beginPath();q.moveTo(-999,g.l[1]);g.front.forEach(p=>q.lineTo(p[0],p[1]));q.lineTo(1999,g.r[1])};chain();q.lineTo(1999,1999);q.lineTo(-999,1999);q.fill();q.globalCompositeOperation='destination-out';q.lineWidth=5;chain();q.stroke()}if(v.glass){q.fillRect(-999,-999,3000,3000);q.globalCompositeOperation='destination-out';q.beginPath();v.glass.forEach((p,i)=>q[i?'lineTo':'moveTo'](p[0],p[1]));q.closePath();q.fill();q.lineWidth=5;q.stroke()}
  return px(m)})();
 const bare=(d,only)=>{const e=document.createElement('canvas');Plating.paint(e,{...d,only,broth:null,sauce:null,bits:null,top:null,empty:1},S);return px(e)};
 const hits=(c,E,M)=>{const d=px(c);let h=0;for(let j=3;j<d.length;j+=4)if(M[j]>250&&(E[j]>250||E[j]<9)&&[3,2,1].reduce((q,z)=>q+Math.abs(d[j-z]*d[j]-E[j-z]*E[j])/255,Math.abs(d[j]-E[j]))>40)h++;return h};
 for(let i=0;i<40;i++){const d=Plating.describe(join(make(id,i)),D),many=Plating.paint(document.createElement('canvas'),d,S).length;n++;many>1&&several++;
  for(let a=0;a<many;a++){const c=document.createElement('canvas'),o=Plating.paint(c,{...d,only:a},S)[a],h=hits(c,bare(d,a),mask(o,c.width));if(!o.placed.length&&d.foods.length)hollow[name]=1;
   if(o.left!=null&&!v.fit&&o.placed.some(f=>f.x-f.w/2<o.left-1||f.x+f.w/2>o.right+1))(bad[name]??=[0,0])[0]++;if(v.rim&&!v.glass&&h>11)(bad[name]??=[0,0])[1]++;if(v.glass&&h>11)glass[name]=(glass[name]||0)+1;
   if(o.deep&&!o.base&&o.placed.some((f,z)=>{const e=v.edge.front.reduce((y,p)=>Math.abs(p[0]-f.x)<Math.abs(y[0]-f.x)?p:y)[1];return f.y<e&&!o.placed.slice(z+1).some(u=>Math.abs(u.x-f.x)<u.w*.75&&u.y-u.h<f.y)}))float[name]=(float[name]||0)+1}}
 if(v.rim||v.glass){const c=document.createElement('canvas'),d={vessel:name,foods:[{n:'potato',look:''}],seed:3},o=Plating.paint(c,d,S)[0],E=bare(d,0),M=mask(o,c.width),x=c.getContext('2d');x.setTransform(c.width/S,0,0,c.width/S,0,0);x.fillStyle='#0f0';v.glass?x.fillRect(o.x-9,o.y+vh*o.k*.4,9,vh*o.k*.3):x.fillRect(o.x+vw*o.k*.4,o.y+vh*o.k*.8,vw*o.k*.2,vh*o.k*.1);rims++;if(hits(c,E,M)>11)control++}}
return n+' dishes, '+several+' in several vessels, empty ones '+JSON.stringify(hollow)+'. Bad [past the ends, over the front]: '+JSON.stringify(bad)+'. A planted fault was seen in '+control+' of '+rims+' vessels with an opening or of glass. Outside the glass: '+JSON.stringify(glass)+'. Dry food with its foot in the air: '+JSON.stringify(float)`);
console.log(report); if (!/empty ones \{\}.*over the front\]: \{\}\..*glass: \{\}\..*air: \{\}$/.test(report)) process.exitCode = 1;
for (const [name, from] of [['a', 0], ['b', 21]]) {
  await run(setup + `let h=document.getElementById('pg');if(!h){h=document.createElement('div');h.id='pg';document.body.append(h)}h.style.cssText='position:fixed;inset:0;z-index:99999;background:#f6d79a;display:grid;align-content:start;grid-template-columns:repeat(7,1fr)';h.innerHTML='';
  vessels.slice(${from},${from}+21).forEach((id,i)=>[2,3].forEach(j=>{const c=document.createElement('canvas');c.style.cssText='width:218px;height:218px';h.append(c);const d=make(id,j+i*2*5%5);d.materials=Object.fromEntries([...Array(j)].map(()=>[pick(food),1]).concat([[pick(spice),1]]));d.isLiquid=j===3&&!!D.ITEMS[id].holdsLiquid;d.methods=[];Plating.paint(c,Plating.describe(d,D),218)}));return 'ok'`);
  await sleep(300); await b.shot('plating-' + name);
}
console.log(b.logs); await b.close();
