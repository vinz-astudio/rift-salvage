// Weekly event, simulated player: node tools/event-sim.cjs <runs>, from the repository root. Compares with REACH in events.js (v13.71).
const fs=require('fs'),vm=require('vm');const noop=()=>{};
const c=vm.createContext({window:{},console,performance,localStorage:{getItem:()=>null,setItem:noop},document:{getElementById:()=>null,addEventListener:noop},navigator:{}});c.globalThis=c;c.window=c;c.addEventListener=noop;
let src={};for(const f of['data','items-extra','recipes-ur','adventure','honors','fun','events'])src[f]=fs.readFileSync(f+'.js','utf8');
src.events=src.events.replace("const EARLY =","global.__RUN = RUN; const EARLY =");
for(const f in src)vm.runInContext(src[f],c,{filename:f});
const E=c.RIFT_EVENTS,A=c.RIFT_ADVENTURE,RUN=c.__RUN,R=Math.random,bt=(a,b)=>a+R()*(b-a);
const gauss=()=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.2832*R());
function run(ev,third,P){
  const {boss,battle:b}=E.setUp(ev,third,E.advise(ev));let t=0,clock=0,hits=0,phase=b.phase,breakNow=false;
  const has=g=>A.plays(boss,g),span=()=>Math.min(98,(boss.arc-(boss.shrink||0)+Math.min(b.combo,4)*2)*b.arc());
  const rush=()=>{breakNow=false;t+=.5;A.foeBreak(b,boss);for(let i=0;i<P.taps*2.2;i++)b.rushHit((i+1)%4===0);t+=2.2;};
  let alt=0,lastR=null;
  while(t<120&&b.lives>0){
    boss.grow(t);if(b.phase!==phase){phase=b.phase;breakNow=true;}
    const w=span(),cl=clock*(boss.flow||1),tide=1+boss.tide*(has('wild')?.62*Math.sin(cl*2.1)+.38*Math.sin(cl*5.3+1.7):Math.sin(cl*2.6));
    const v=boss.speed*boss.pace*tide*b.speed()*115;
    let gap=bt(...boss.gap(hits));gap=Math.min(350-w,Math.max(gap,v*boss.see-w/2));
    const leap=has('counter')&&R()<(boss.hop||0),twin=!leap&&has('decoy')&&R()<(boss.twin||0);
    if(leap)gap=Math.min(bt(215,240),350-w-64)+(R()<.5?bt(42,64):-w*.35);
    if(twin&&R()<.5)gap+=w+bt(34,58);
    const dtm=(gap+w/2)/v,z=R(),zone=z<.25?'purple':z<.625?'left':'right';   // the side is drawn anew for every target
    let sig=P.sig;if(leap)sig*=1.5;if(has('wild'))sig*=1.25;if(twin)sig*=1.2;if(has('colour'))sig*=1.1;
    // The later half of the arc is open too when the pointer comes round, so the error is that of the hand alone.
    const err=gauss()*sig*v,lapse=R()<P.lapse;t+=dtm;clock+=dtm;
    if(A.venomTick(b,dtm)&&b.lives<=0)break;
    const slip=R()<P.wrong,right=zone==='purple'?R()<.5:(zone==='right')!==slip,hit=!lapse&&Math.abs(err)<=w/2,sharp=hit&&Math.abs(err)<=w*b.core()/2;
    const r=A.foePress(b,boss,{hit,sharp,right,zone,decoy:twin&&!hit&&R()<.3});
    if(r.hit&&(zone==='purple'||(zone==='right')===right))b.hurt(A.ATTACK.side);
    alt=r.hit?(lastR!==right?alt+1:1):0;lastR=right;if(alt===3){b.hurt(A.ATTACK.weave);alt=0;}
    if(r.hit)hits++;const h=r.crit||r.fired.length?.072:.048;t+=h;if(r.chargeFull||breakNow)rush();
  }
  return[b.total,t];
}
function week(n,P,N){const ev=E.eventOf(E.FIRST+n);let best=[0,0];for(const th of ev.picks){let s=0,q=0;for(let i=0;i<N;i++){const r=run(ev,th,P);s+=r[0];q+=r[1];}if(s/N>best[0])best=[s/N,q/N];}return best;}
module.exports={E,RUN,week};
if(require.main===module){
  const N=+process.argv[2]||60,REACH=[45,38,41,36,37,42,39,34,42,36,46,36,39,39,35,39,45,37,42,34,43,38,37,38,39,43,43,33,42,36,42,38,41,39,36,37,44,38,39,36];
  const corr=(a,b)=>{const m=x=>x.reduce((s,v)=>s+v)/x.length,A=m(a),B=m(b);return a.reduce((s,v,i)=>s+(v-A)*(b[i]-B),0)/Math.sqrt(a.reduce((s,v)=>s+(v-A)**2,0)*b.reduce((s,v)=>s+(v-B)**2,0));};
  for(const sig of[.025,.032,.04])for(const lapse of[.005,.02]){const P={sig,lapse,wrong:.01,taps:7},x=[],l=[];
    for(let n=1;n<40;n++){const r=week(n,P,N);x.push(r[0]/1000);l.push(r[1]);}const w1=week(0,P,N*4);
    const mean=a=>a.reduce((s,v)=>s+v)/a.length;console.log('sig',sig,'lapse',lapse,'week1',(w1[0]/1000).toFixed(1),'(48) mean',mean(x).toFixed(1),'(39) corr',corr(x,REACH.slice(1)).toFixed(2),'lasts s',mean(l).toFixed(0));}
}
