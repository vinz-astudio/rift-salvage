// 15 s, tiny target, pointer up to 5 turns a second, slows only while the boss breathes.
const R=Math.random,U=(a,b)=>a+R()*(b-a),G=()=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.2832*R()),DT=1/240;
function track(c){const v=[];let t=0;while(t<c.limit+1){const f=U(...c.rush),s=U(...c.slow),b=U(...c.breath),r=c.ramp;
  for(let x=0;x<f;x+=DT)v.push(c.top*(.8+.2*Math.sin(x*9)));for(let x=0;x<r;x+=DT)v.push(c.top*.8+(s-c.top*.8)*x/r);for(let x=0;x<b;x+=DT)v.push(s);for(let x=0;x<r;x+=DT)v.push(s+(c.top*.8-s)*x/r);t+=f+2*r+b;}return v;}
function run(c,P){const v=track(c),n=Math.round(c.limit/DT),q=Math.round(.2/DT),see=Math.round(P.see/DT);let gap=U(60,300),free=0,hits=0,last=0,press=0;
  for(let i=0;i<n;i++){const d=v[i]*DT;gap-=d;
    if(P.mash){if(i>=free){press++;const at=((gap%360)+360)%360;if(at<c.w/2||at>360-c.w/2){hits++;last=i*DT;if(hits>=c.need)return{win:1,last,press};gap=U(60,300);free=i+.1/DT;}else free=i+Math.max(c.lock,1/P.mash)/DT;}if(gap<=-c.w)gap+=360;continue;}
    if(gap<=0){const o=i-q;let ok=o-see>0&&i>=free;for(let k=o-see;ok&&k<=o;k++)if(v[k]>P.thr)ok=false;
      if(ok&&R()>P.lapse){press++;let real=0;for(let k=o;k<i;k++)real+=v[k]*DT;const err=G()*P.sig*v[i]+P.k*(real-v[o]*.2);
        if(Math.abs(err)<=c.w/2){hits++;last=i*DT;if(hits>=c.need)return{win:1,last,press};gap=U(60,300);free=i+.05/DT;continue;}free=i+c.lock/DT;}
      gap+=360;}
  }return{win:0,hits,last,press};}
const PL={ordinary:{sig:.04,lapse:.05,see:.2,thr:320,k:1},keen:{sig:.032,lapse:.02,see:.12,thr:450,k:.7},expert:{sig:.022,lapse:.005,see:.06,thr:600,k:.5},mash5:{mash:5},mash12:{mash:12}};
module.exports={run,PL};
if(require.main===module){const base={limit:15,need:3,top:1800,ramp:.12},opts=[];
 for(const w of[8,10,12])for(const slow of[[60,160],[90,220]])for(const breath of[[.4,.8],[.5,1.1]])for(const rush of[[.5,1.6]])opts.push({...base,w,slow,breath,rush,lock:.8});
 const N=+process.argv[2]||4000;for(const c of opts){let o=`w${c.w} slow${c.slow} breath${c.breath} rush${c.rush} lock${c.lock}:`;for(const[k,P]of Object.entries(PL)){let w=0,h=[0,0,0,0],l=0;for(let i=0;i<N;i++){const r=run(c,P);w+=r.win;h[r.win?3:r.hits]++;}o+=` ${k} ${(w/N*100).toFixed(1)}%`;if(k==='ordinary')o+=`[${h.map(x=>Math.round(x/N*100))}]`;}console.log(o);}}
