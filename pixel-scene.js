// Art sources, key colours and export sizes: docs/art/style-card.md.
(function (global) {
  'use strict';
  const COLS=8, ROWS=6, W=768, H=1152;
  const left=24, top=514, tw=90, th=57, doorX=384, road=1040;
  const tiles = global.RIFT_DATA.FURNITURE.map(f=>f.id);
  const images={};
  const ready=Promise.all(['town','cover','sheet','furn','icons'].map(id=>new Promise((resolve,reject)=>{
    const img=images[id]=new Image();
    img.onload=resolve;
    img.onerror=()=>reject(Error('Missing artwork: '+id));
    img.src='./art/'+id+'.png';
  })));
  const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function sprite(c,name,index,x,y,size){
    const [side,cols]=name==='sheet'?[120,3]:name==='furn'?[96,5]:[96,4];
    c.drawImage(images[name],(index%cols)*side,Math.floor(index/cols)*side,side,side,Math.round(x-size/2),Math.round(y-size),size,size);
  }
  function halo(c,x,y,r,color,alpha){
    c.save();c.globalAlpha=alpha;c.globalCompositeOperation='screen';
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
  }
  function shadow(c,x,y,w){
    c.fillStyle='rgba(30,15,27,.45)';
    c.beginPath();c.ellipse(Math.round(x),Math.round(y)-3,w,w*.24,0,0,Math.PI*2);c.fill();
  }
  function drawCoverArt(canvas){
    let active=true;
    ready.then(()=>{
      if(!active)return;
      canvas.width=540;canvas.height=960;
      canvas.getContext('2d').drawImage(images.cover,0,0);
    });
    return ()=>{active=false;};
  }
  // Every part is sampled from the same atlas frame. Boots overlap the coat hem.
  function person(c,id,x,y,dir,phase,moving,carry=false,scale=1){
    x=Math.round(x);y=Math.round(y);
    shadow(c,x,y,37*scale);
    const stride=moving?Math.sin(phase):0;
    const lift=moving?Math.round(Math.abs(stride)*4):Math.round(Math.sin(phase)*1.2);
    const sx=(id%3)*120,sy=Math.floor(id/3)*120;
    const split=[99,94,91,96,95,95][id];
    c.save();c.translate(x,y);c.scale(dir*scale,scale);
    // Swing just the boot sections, keeping the inner thigh and belt fixed.
    for(let leg=0;leg<2;leg++){
      const d=leg?stride:-stride;
      const up=Math.max(0,Math.round(6*d));
      c.drawImage(images.sheet,sx+leg*60,sy+split,60,120-split,
        -60+leg*60+Math.round(4*d),split-118-up,60,120-split);
    }
    c.drawImage(images.sheet,sx,sy,120,split+5,-60,-118-lift,120,split+5);
    if(carry)sprite(c,'furn',18,40,-42-lift,40);
    c.restore();
  }
  function tileAt(x,y){
    const gx=Math.floor((x-left)/tw),gy=Math.floor((y-top)/th);
    return gx>=0&&gx<COLS&&gy>=0&&gy<ROWS?[gx,gy]:null;
  }
  function origin(node){
    return {x:left+(node.x+.5)*tw,y:top+(node.y+1)*th-4};
  }
  function advance(actor,goal,step){
    const dx=goal.x-actor.x,dy=goal.y-actor.y;
    const length=Math.hypot(dx,dy);
    if(Math.abs(dx)>2)actor.dir=dx>0?1:-1;
    if(length<=step){actor.x=goal.x; actor.y=goal.y;return true;}
    actor.x+=dx/length*step;actor.y+=dy/length*step;return false;
  }
  function createRestaurantRenderer(canvas,getState,onTileClick){
    const c=canvas.getContext('2d');
    canvas.width=W;canvas.height=H;c.imageSmoothingEnabled=false;
    let stopped=false,raf=0,previous=-1,seconds=0,serial=0;
    const actors=new Map(),departing=[];
    const chef={x:406,y:611,dir:-1};
    function handlePointer(e){
      if(!getState().editMode)return;
      const r=canvas.getBoundingClientRect();
      const tile=tileAt((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height);
      if(tile)onTileClick?.(...tile);
    }
    canvas.addEventListener('click',handlePointer);
    function frame(time){
      if(stopped)return;
      raf=requestAnimationFrame(frame);
      if(document.hidden||!canvas.clientWidth){previous=-1;return;}
      if(previous>=0&&time-previous<32)return;
      const dt=previous<0?0:Math.min(.08,(time-previous)/1000);
      previous=time;seconds+=dt;
      const st=getState(),t=reduced?0:seconds;
      c.drawImage(images.town,0,0);
      // Light sources are anchored in the artwork, never in screen coordinates.
      halo(c,656,94,60,'#65faff',.22+.13*Math.sin(t*2));
      halo(c,382,444,62,'#ff8922',.19+.09*Math.sin(t*13));
      halo(c,135,200,54,'#ff8734',.22+.08*Math.cos(t*3));
      if(!reduced){
        c.fillStyle='#ffe7ab';
        for(let k=0;k<18;k++){
          const age=(t*.19+k*.317)%1;
          c.globalAlpha=.65*Math.sin(age*Math.PI);
          c.fillRect(Math.round(118+(k*133)%540+9*Math.sin(t+k)),Math.round(502-age*174),3,3);
        }
        c.globalAlpha=1;
      }

      const layout=st.layout||[], tables=[], objects=[], labels=[];
      let stove=null;
      for(const node of layout){
        const index=tiles.indexOf(node.id),def=st.furnitureMap[node.id];
        if(index<0||!def)continue;
        const {x,y}=origin(node);
        if(def.cat==='table')tables.push({x,y});
        if(def.cat==='stove'&&!stove)stove={x,y};
        const rug=node.id==='f_carpet_rug';
        objects.push({y:rug?0:y,draw(){
          if(!rug)shadow(c,x,y,37);
          sprite(c,'furn',index,x,y,st.editMode?60:90);
          if([4,5,6,7,8,11,14].includes(index))halo(c,x,y-34,48,index===8||index===14?'#5bebff':'#ffb344',.23+.08*Math.sin(5*t+x));
        }});
      }
      const at=i=>tables[i]||{x:110+(i%4)*182,y:top+151+Math.floor(i/4)*142};
      const seats=st.seats||[];
      const door={x:doorX,y:top+th*6-34}, street={x:doorX,y:road};
      // Unrelated pedestrians never occupy a seat or influence orders.
      const crowd=[[1,1,62,1021,50],[2,-1,64,1063,176],[5,1,62,1021,665],[4,-1,64,1063,788]];
      for(const [id,dir,speed,y,start] of crowd){
        const u=(start+t*speed)%1220;
        const x=dir===1?u-80:W+80-u;
        if(x< -58||x>W+58)continue;
        objects.push({y,draw:()=>person(c,id,x,y,dir,t*speed/10+id,!reduced,false,.84)});
      }
      if(!st.editMode){
        const del=st.deliveringSeatIdx;
        const table=at(Math.max(0,del));
        const home=stove||{x:324,y:565};
        const dest=del>=0?{x:table.x+(table.x<110?75:-75),y:table.y+9}:
          {x:home.x+(home.x>635?-76:76),y:home.y+18};
        const arrived=advance(chef,dest,dt*395);
        if(arrived)chef.dir=(del>=0?table.x:home.x)>chef.x?1:-1;
        objects.push({y:chef.y,draw:()=>person(c,0,chef.x,chef.y,chef.dir,t*(arrived?3:11),!arrived,del>=0)});
        for(const [i,a] of actors)if(a.seat!==seats[i]){
          actors.delete(i);
          a.path=a.y>door.y?[street]:[door,street];
          a.path.push({x:a.fromLeft?W+75:-75,y:road});
          departing.push(a);
        }
        for(let i=0;i<seats.length;i++){
          const seat=seats[i];if(!seat)continue;
          const pos=at(i);
          let a=actors.get(i);
          if(!a){
            const fromLeft=serial%2===0;
            a={seat,fromLeft,x:fromLeft?-56:W+56,y:road,dir:fromLeft?1:-1,
              id:seat.isDark?3:[1,2,4,5][serial%4],path:[street,door]};
            serial++;actors.set(i,a);
          }
          const goal={x:pos.x,y:pos.y-34};
          const reached=advance(a,a.path[0]||goal,dt*495);
          const seated=reached&&!a.path.length;
          if(reached&&a.path.length)a.path.shift();
          if(seated)a.dir=pos.x<W/2?1:-1;
          objects.push({y:a.y,draw:()=>person(c,a.id,a.x,a.y,a.dir,t*(seated?2.5:11)+i,!seated,false,.91)});
          if(seated)labels.push(()=>{
            if(seat.phase==='eating')sprite(c,'furn',18,pos.x+12,pos.y-34,36);
            else {
              const pct=Math.max(0,Math.min(1,seat.patienceLeft/Math.max(1,seat.patienceMax)));
              c.fillStyle='#1a151c';c.fillRect(a.x-33,a.y-125,66,10);
              c.fillStyle=pct<.3?'#ff605e':seat.phase==='delivering'?'#ffbd5d':'#64e1dc';
              c.fillRect(a.x-30,a.y-122,Math.round(60*pct),4);
            }
          });
        }
        for(let i=departing.length-1;i>=0;i--){
          const a=departing[i];
          if(advance(a,a.path[0],dt*285))a.path.shift();
          if(!a.path.length)departing.splice(i,1);
          else objects.push({y:a.y,draw:()=>person(c,a.id,a.x,a.y,a.dir,t*10,true,false,.91)});
        }
      }
      objects.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());
      // The roadside barrels and parked bike occlude the near lane.
      c.drawImage(images.town,0,1033,91,119,0,1033,91,119);
      c.drawImage(images.town,630,1035,138,117,630,1035,138,117);
      labels.forEach(draw=>draw());
      if(st.editMode){
        c.strokeStyle='#ffe9bcbb';c.lineWidth=2;
        for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
          const ox=left+x*tw,oy=top+y*th;
          c.fillStyle='rgba(10,17,31,.22)';c.fillRect(ox,oy,tw,th);
          c.strokeRect(ox,oy,tw,th);
        }
      }
      const pops=st.popups||[];
      for(let i=pops.length-1;i>=0;i--){
        const p=pops[i],age=(Date.now()-p.born)/1000;
        if(age>2.2){pops.splice(i,1);continue;}
        const spot=at(p.seatIdx);
        c.font='bold 23px sans-serif';c.textAlign='center';
        const half=c.measureText(p.text).width/2+6;
        const x=Math.min(W-half,Math.max(half,spot.x)),y=spot.y-158-age*30;
        c.lineWidth=5;c.strokeStyle='#1a151c';c.strokeText(p.text,x,y);
        c.fillStyle=p.color||'#ffd987';c.fillText(p.text,x,y);
      }
    }
    ready.then(()=>{if(!stopped)raf=requestAnimationFrame(frame);});
    return {destroy(){stopped=true;cancelAnimationFrame(raf);canvas.removeEventListener('click',handlePointer)}};
  }
  global.RIFT_PIXEL={drawCoverArt,createRestaurantRenderer,COLS,ROWS,ready,tileAt};
})(window);
