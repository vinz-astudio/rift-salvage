// The puffer as the game plays him: the real pointer of fun.js, pictures 60 times a second, the arc put 60-300 degrees ahead, a press judged on the picture shown, 1 s lock after a miss.
// A player: sees the pointer go slow (below thr) for `see` s, decides `motor` s before pressing, error of the finger sig s. Checked against the real fight in the page on 2027-01-02: with the span of 20 degrees the expert won 15 of 109 runs and the keen one 10 of 111. No person was measured.
// node tools/fun-sim.cjs [runs]
const path=require('path');globalThis.window=globalThis;require(path.join(__dirname,'../fun.js'));const F=globalThis.RIFT_FUN,B=F.BOSSES[0];
const R=Math.random,G=()=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.2832*R()),N=+process.argv[2]||20000,FR=1/60;
function run(P){const at=F.tide(B),n=Math.round(B.limit/FR),v=[],x=[0];for(let i=0;i<n;i++){v.push(at((i+1)*FR));x.push(x[i]+v[i]*FR);}
 const ahead=()=>60+R()*240;let edge=ahead(),free=0,hits=0,slow=0,plan=null,chances=0;const need=Math.round(P.see/FR),lead=Math.max(1,Math.round(P.motor/FR));
 for(let i=0;i<n;i++){slow=v[i]<P.thr?slow+1:0;while(x[i+1]>edge+B.span)edge+=360;
  if(plan!==null&&i>=plan){plan=null;if(i>=free){const d=x[i+1]-edge;if(d>=0&&d<=B.span){hits++;if(hits>=B.need)return 3;edge=x[i+1]+ahead();slow=Math.min(slow,need);}else free=i+Math.round(B.lock/FR);}}
  if(plan===null&&i+1>=free&&slow>=need){const t=(edge+B.span/2-x[i+1])/v[i];if(t>=P.motor-FR&&t<=P.motor+FR*1.01&&R()>=P.lapse){plan=Math.max(i+1,Math.round(i+(t+G()*P.sig)/FR));}}
 }return hits;}
const T=(name,P)=>{const h=[0,0,0,0];for(let k=0;k<N;k++)h[run(P)]++;const w=h[3]/N;console.log(name.padEnd(46),'win',(w*100).toFixed(1)+'%','average',w?(1/w).toFixed(1):'-','in 7 runs',((1-(1-w)**7)*100).toFixed(0)+'%','hits 0/1/2/3',h.map(a=>(a/N*100).toFixed(0)).join('/'));};
T('best possible: no delay, no error',{sig:0,lapse:0,see:0,motor:FR,thr:600});
T('machine hand, human delay .26 s',{sig:0,lapse:0,see:.06,motor:.2,thr:600});
T('expert (.06+.20, 22 ms)',{sig:.022,lapse:.005,see:.06,motor:.2,thr:600});
T('expert, notices later (.12+.20, 22 ms)',{sig:.022,lapse:.005,see:.12,motor:.2,thr:600});
T('expert, steadier (.06+.15, 15 ms)',{sig:.015,lapse:.005,see:.06,motor:.15,thr:600});
T('keen (.12+.20, 32 ms)',{sig:.032,lapse:.02,see:.12,motor:.2,thr:450});
T('ordinary (.20+.20, 40 ms)',{sig:.04,lapse:.05,see:.2,motor:.2,thr:320});
// The same players when they also dare to press at a higher speed (a wide target allows it), and one who only hammers: a press every time the keys are free.
for(const thr of[900,1200])for(const[n,P]of[['expert',{sig:.022,lapse:.005,see:.06,motor:.2}],['steadier',{sig:.015,lapse:.005,see:.06,motor:.15}],['keen',{sig:.032,lapse:.02,see:.12,motor:.2}]])T(n+', presses up to '+thr+' degrees a second',{...P,thr});
{let w=0;for(let k=0;k<N;k++){const at=F.tide(B);let x=0,edge=60+R()*240,free=R()*.2,h=0;for(let t=FR;t<B.limit&&h<B.need;t+=FR){x+=at(t)*FR;if(t>=free){const d=((x-edge)%360+360)%360;if(d<=B.span){h++;edge=x+60+R()*240;free=t+.15;}else free=t+B.lock+.05+R()*.1;}}if(h>=B.need)w++;}console.log('hammering blindly'.padEnd(46),'win',(w/N*100).toFixed(1)+'%','average',(N/w).toFixed(1));}
