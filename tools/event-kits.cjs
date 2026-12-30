// Weekly event: searches the best kits for players who aim and for one who hammers, with the real rules. node tools/event-kits.cjs, from the repository root (minutes).
const fs=require('fs'),vm=require('vm');const noop=()=>{};
const c=vm.createContext({console,performance,localStorage:{getItem:()=>null,setItem:noop},document:{getElementById:()=>null,addEventListener:noop},navigator:{}});c.globalThis=c;c.window=c;c.addEventListener=noop;
for(const f of['data','items-extra','recipes-ur','adventure','honors','fun','events']){let s=fs.readFileSync(f+'.js','utf8');if(f==='events')s=s.replace("const EARLY =","global.__RUN = RUN; const EARLY =");vm.runInContext(s,c);}
const E=c.RIFT_EVENTS,A=c.RIFT_ADVENTURE,RUN=c.__RUN,R=Math.random,bt=(a,b)=>a+R()*(b-a),gauss=()=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.2832*R());
const G={F:1,open:true};
function run(ev,third,kit,P){
  c.__open=G.open;const {boss,battle:b}=E.setUp(ev,third,kit);let t=0,clock=0,hits=0,phase=b.phase,brk=false,alt=0,lastR=null,ptr=0,miss=false;
  const hurt0=b.hurt;b.hurt=n=>hurt0(n*(miss?G.F:1));
  const has=g=>A.plays(boss,g),span=()=>Math.min(98,(boss.arc-(boss.shrink||0)+Math.min(b.combo,4)*2)*b.arc());
  const press=(hit,sharp,right,zone,decoy)=>{miss=!hit||(has('colour')&&zone!=='purple'&&(zone==='right')!==right);const r=A.foePress(b,boss,{hit,sharp,right,zone,decoy});miss=false;
    if(r.hit&&(zone==='purple'||(zone==='right')===right))b.hurt(A.ATTACK.side);alt=r.hit?(lastR!==right?alt+1:1):0;lastR=right;if(alt===3){b.hurt(A.ATTACK.weave);alt=0;}if(r.hit)hits++;
    t+=r.crit||r.fired.length?.072:.048;if(b.lives>0&&(r.chargeFull||brk)){brk=false;t+=.5;A.foeBreak(b,boss);for(let i=0;i<P.taps*2.2;i++)b.rushHit((i+1)%4===0);t+=2.2;}return r;};
  let side=false;
  while(t<120&&b.lives>0){
    boss.grow(t);if(b.phase!==phase){phase=b.phase;brk=true;}
    const tide=()=>{const cl=clock*(boss.flow||1);return 1+boss.tide*(has('wild')?.62*Math.sin(cl*2.1)+.38*Math.sin(cl*5.3+1.7):Math.sin(cl*2.6));};
    const vel=()=>boss.speed*boss.pace*tide()*b.speed()*115;
    let w=span(),v=vel(),gap=Math.min(350-w,Math.max(bt(...boss.gap(hits)),v*boss.see-w/2));
    const leap=has('counter')&&R()<(boss.hop||0),twin=!leap&&has('decoy')&&R()<(boss.twin||0);
    if(leap)gap=Math.min(bt(215,240),350-w-64)+(R()<.5?bt(42,64):-w*.35);let fake=null;
    if(twin){if(R()<.5){fake=gap;gap+=w+bt(34,58);}else fake=gap+w+bt(34,58);}
    const z=R(),zone=has('colour')?(z<.1?'purple':z<.55?'right':'left'):(z<.22?'purple':z<.61?'right':'left');
    if(P.mash){let at=0,done=false;
      while(!done&&t<120&&b.lives>0){const d=P.mash*bt(.85,1.15);v=vel();at+=v*d;clock+=d;t+=d;if(A.venomTick(b,d)&&b.lives<=0)break;boss.grow(t);if(b.phase!==phase){phase=b.phase;brk=true;}w=span();
        const pos=at%360,hit=pos>=gap&&pos<=gap+w,dec=fake!==null&&!hit&&pos>=fake&&pos<=fake+w;side=!side;
        // zone keys: hammering with both thumbs, unless the colours punish it: then the shown key only
        const right=has('colour')&&zone!=='purple'?zone==='right':side;
        const r=press(hit,hit&&Math.abs(pos-gap-w/2)<=w*b.core()/2,right,zone,dec);if(dec)fake=null;if(r.hit)done=true;}
      continue;}
    const d=(gap+w/2)/v;let sig=P.sig;if(leap)sig*=1.5;if(has('wild'))sig*=1.25;if(twin)sig*=1.2;if(has('colour'))sig*=1.1;
    const err=gauss()*sig*v,lapse=R()<P.lapse;t+=d;clock+=d;if(A.venomTick(b,d)&&b.lives<=0)break;
    const slip=R()<P.wrong,right=zone==='purple'?!lastR:(zone==='right')!==slip,hit=!lapse&&Math.abs(err)<=w/2;
    press(hit,hit&&Math.abs(err)<=w*b.core()/2,right,zone,twin&&!hit&&R()<.3);
  }
  return b.total;
}
const mean=(ev,th,kit,P,N)=>{let s=0;for(let i=0;i<N;i++)s+=run(ev,th,kit,P);return s/N;};
const IDS=Object.keys(A.SKILLS),ONS=Object.keys(A.TRIGGERS||{});const ON=ONS.length?ONS:['combo3','combo5','sharp2','sharp3','alt3','crit2','charge100','side4','react1','miss1','low3','start1'];
const pick=l=>l[Math.floor(R()*l.length)],PL={mash:{mash:.09,taps:7},skilled:{sig:.03,lapse:.01,wrong:.01,taps:7},good:{sig:.04,lapse:.02,wrong:.01,taps:7},average:{sig:.05,lapse:.03,wrong:.02,taps:6},weak:{sig:.065,lapse:.05,wrong:.03,taps:6}};
function best(ev,P,ok=()=>true,starts=4,steps=130){let B=[null,0,null];for(let s=0;s<starts;s++){let th=pick(ev.picks),kit;let tries=0;do{const i=[...IDS].sort(()=>R()-.5),o=[...ON].sort(()=>R()-.5);kit=[0,1,2,3].map(k=>({id:i[k],on:o[k]}));if(P.mash&&s%2===0){const m=kit.findIndex(k=>k.on==='miss1');kit[m<0?0:m]={id:kit[m<0?0:m].id,on:'miss1'};}}while(!ok(kit));
    let v=mean(ev,th,kit,P,8);for(let n=0;n<steps;n++){const k2=kit.map(k=>({...k})),i=Math.floor(R()*4);let t2=th;if(R()<.08)t2=pick(ev.picks);else if(R()<.55){const id=pick(IDS),j=k2.findIndex(k=>k.id===id);if(j>=0)k2[j].id=k2[i].id;k2[i].id=id;}else{const on=pick(ON),j=k2.findIndex(k=>k.on===on);if(j>=0)k2[j].on=k2[i].on;k2[i].on=on;}
      if(!ok(k2))continue;const x=mean(ev,t2,k2,P,8);if(x>v){v=mean(ev,t2,k2,P,24);if(v>x*.8){kit=k2;th=t2;}else v=mean(ev,th,kit,P,24);}}
    v=mean(ev,th,kit,P,80);if(v>B[1])B=[kit,v,th];}return B;}
module.exports={G,E,A,RUN,run,mean,best,PL,ON,IDS};
if(require.main===module){const names=k=>k.map(x=>x.on+':'+x.id).join(' ');
  for(const who of Object.keys(PL)){let s=0,l=[];for(const n of[1,2,3]){const r=best(E.eventOf(E.FIRST+n),PL[who]);s+=r[1]/3;l.push((r[1]/1000).toFixed(0)+' '+(r[0]?names(r[0]):''));}console.log(who,(s/1000).toFixed(1),'\n   '+l.join('\n   '));}
}
}
