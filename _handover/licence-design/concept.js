(kind=>{
const el=document.getElementById(kind==='price'?'restMenuPane':'restExplorePane')
const data=window.RIFT_DATA, state=__RIFT_TEST__.getState()
const sprite=(x,y,w=36)=>'<i class="stamp" style="width:'+w+'px;height:'+w+'px;background-position:'+x*100/3+'% '+y*100/3+'%"></i>'
const coins=sprite(0,2,21)
const css=document.createElement('style')
css.textContent=`
.mock{font-size:14px;color:#ffedcf;font-weight:600;padding:0 1px 20px;line-height:1.35}
.mock *{box-sizing:border-box}.mock button{font:inherit;color:inherit;cursor:pointer;border:0;background:none}
.mock .stamp{display:inline-block;flex:none;background:url(art/icons.png) 0 0/400% 400% no-repeat;vertical-align:middle}
.mock .row{display:flex;align-items:center;justify-content:space-between;gap:6px}
.mock h2,.mock h3{margin:0;line-height:1.2;font-weight:950}
.mock h2{font-size:22px}.mock h3{font-size:17px}
.mock .paper{background:#ffebc1;color:#482b23;border-radius:14px;border:2px solid #5e3929;box-shadow:0 4px #110f16,inset 0 0 0 3px #ffd88e;overflow:hidden}
.mock .pass{position:relative;isolation:isolate;padding:14px 15px 12px;background:linear-gradient(90deg,#342026 0%,#392126eb 31%,#45221a00 90%),url(art/plate.jpg) center 21% /cover; color:#fff2d9}
.mock .pass .stamp{position:absolute;right:1%;bottom:0;filter:drop-shadow(0 3px 1px #44201c77)}
.mock .pass h2{margin:5px 0 8px;text-shadow:0 2px #392925}
.mock .pass small{color:#ffe1a0;font-size:12px;letter-spacing:2px;font-weight:900}
.mock .exp{width:55%;font-size:12px}.mock .track{height:9px;background:#22191d;border-radius:6px;overflow:hidden}.mock .exp .track{margin:5px 0;border:1px solid #271b18;height:11px}
.mock .track b{display:block;height:100%;border-radius:8px;background:#84e5b0;box-shadow:inset 0 2px #ffffff33}
.mock .tear{border-top:2px dashed #b9874e;position:relative}
.mock .tear:before,.mock .tear:after{position:absolute;content:'';width:16px;height:16px;border-radius:50%;background:#211d25;top:-9px;left:-9px}
.mock .tear:after{left:auto;right:-9px}
.mock .cost{padding:10px 14px;font-size:13px}.mock .cost b{font-size:15px}
.mock .lead{margin:12px 1px 8px}
.mock .link{color:#ffbd73;font-size:13px}
.mock .grade{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.mock .grade button{background:#392f36;border:1px solid #69504a;min-height:42px;border-radius:9px;color:#e1cec2;font-size:14px;font-weight:900}
.mock .grade .picked{background:#ffbc5b;color:#3d231f;border-color:#ffd388;box-shadow:inset 0 -3px #d88839}
.mock .chart{background:#2d2932;border:1px solid #564448;padding:12px;border-radius:13px;margin-top:9px}
.mock .risk{background:#452d33;color:#ffb5a4;border-radius:7px;padding:4px 8px}
.mock .bars{display:grid;grid-template-columns:36px 1fr 52px;align-items:center;gap:5px;margin:9px 0 3px;font-variant-numeric:tabular-nums;text-align:right}
.mock .bars em{text-align:center;border-radius:6px;font-style:normal;background:#211c25;font-weight:900;font-size:13px;padding:1px}
.mock .tabs{display:flex;gap:16px;align-items:end;padding:0 4px 10px;border-bottom:1px solid #75624c}
.mock .tabs button{padding:0;font-size:13px;color:#cdbfb1}
.mock .tabs .active{color:#ffce77;font-size:17px;font-weight:900}
.mock .merchant{background:linear-gradient(100deg,#253e39,#182f30);border:3px solid #996039;box-shadow:inset 0 0 0 2px #42281e,0 3px #100e14;border-radius:12px;padding:12px}
.mock .dish{display:grid;grid-template-columns:24px 1fr auto 48px;align-items:center;gap:7px;width:100%;min-height:48px;text-align:left;border-bottom:1px dashed #ffffff33;font-size:15px;padding:5px 4px}
.mock .dish .status{font-size:12px;color:#92e3b8}.mock .dish .pause{color:#d0bfaa}
.mock .dish b{text-align:right;font-size:18px;font-variant-numeric:tabular-nums}
.mock .dish i{font-size:12px;color:#c6b99f;font-style:normal}
.mock .dish.sel{background:#ffdc9220;box-shadow:inset 3px 0 #ffbc54;color:#ffda8e}
.mock .slip{margin:15px 1px 10px;padding:12px 15px;position:relative}
.mock .tag{display:inline-block;color:#296449;border:2px solid #42815c;border-radius:5px;font-size:13px;transform:rotate(-5deg);padding:3px 7px;font-weight:950}
.mock .dial{display:grid;grid-template-columns:43px 1fr 43px;align-items:center;gap:8px;margin:12px 0 8px}
.mock .dial button{background:#f9cf89;border:2px solid #77432c;box-shadow:0 3px #77432c;border-radius:10px;height:40px;font-size:24px;font-weight:900}
.mock .dial input{background:none;font:900 30px/40px system-ui;border:0;color:#482b23;text-align:center;min-width:0;width:100%;padding:0}
.mock .max{background:#904127;color:#fff5da;font-size:13px;border-radius:7px;padding:7px 11px;font-weight:900}
.mock .note{font-size:13px;color:#7d4d35}
.mock .slip .tear{margin:11px -15px 9px}
.mock .tools{font-size:13px;color:#ffe7c4;padding:6px 4px}
.mock .switch{border-radius:30px;background:#524650;border:1px solid #86716a;width:42px;padding:3px;display:inline-flex}
.mock .switch:before{content:'';width:16px;height:16px;background:#eee2cf;border-radius:50%}
.mock .switch.on{background:#377659;justify-content:end}
.mock .foot{padding:7px 2px;font-size:14px;border-bottom:1px solid #50403d}
.mock .muted{color:#c4ada0;font-size:12px}
`
document.head.append(css)
const root=document.createElement('div');root.className='mock'
if(kind==='license'){
 const rows=[...el.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(c=>c.textContent))
 const cur=state.exploreLv, next=data.getExploreLevelDef(cur+1)
 root.innerHTML=`<div class="paper"><div class="pass">${sprite(3,0,115)}<small>荒原通行证</small><h2>常规探索　Lv.${cur}</h2><div class="exp"><div class="row"><span>升级经验</span><b>${state.exploreXp} / ${next.xpNeed}</b></div><div class="track"><b style="width:${100*state.exploreXp/next.xpNeed}%"></b></div></div></div><div class="tear"></div><div class="row cost"><b>升级至 Lv.${cur+1}</b><span>还差 ${next.xpNeed-state.exploreXp} 经验</span><b>${coins} ${next.licenseCost.toLocaleString()}</b></div></div>
 <div class="row lead"><h3>探索概率预览</h3><button class="link">全部等级对比　›</button></div>
 <div class="grade">${rows.map((r,i)=>'<button>Lv.'+(i+1)+'</button>').join('')}</div><div class="chart"></div>
 <div class="row foot"><b>${sprite(2,1,27)}　收藏菜谱</b><span>0 / 108　›</span></div><div class="row foot"><b>${sprite(2,2,27)}　采集与遇袭规则</b><span>›</span></div>`
 function pick(i){root.querySelectorAll('.grade button').forEach((b,j)=>b.classList.toggle('picked',i===j))
 const r=rows[i]
 root.querySelector('.chart').innerHTML=`<div class="row"><b>洞穴品质分布</b><span class="risk">遇袭　${r[7]}%</span></div><div class="bars">${data.TIERS.map((t,j)=>'<em style="color:'+t.color+'">'+t.tag+'</em><div class="track"><b style="width:'+(+r[j+1]||0)+'%;background:'+t.color+'"></b></div><b>'+r[j+1]+(r[j+1]==='—'?'':'%')+'</b>').join('')}</div><div class="row" style="border-top:1px dashed #675051;margin-top:9px;padding-top:7px;font-size:13px"><span>捕獲领悟菜谱　<b style="color:#ffcf78">'+''+'</b></span></div>`
 root.querySelector('.chart .row:last-child').innerHTML='<span>菜谱领悟　<b style="color:#ffcf78">'+(data.getExploreLevelDef(i+1).urRate*100).toFixed(1)+'%</b></span><span>'+(i<3?'常规探索':data.getSpecialScanCost(i+1)+' 金币 / 次')+'</span>'}
 root.querySelectorAll('.grade button').forEach((b,i)=>b.onclick=()=>pick(i));pick(0)
}else{
 const dishes=[...el.querySelectorAll('[data-price-dish]')].map((x,i)=>({name:state.dishes[i].name,price:+x.value,limit:+x.max,on:state.menu[i+1].active}))
 root.innerHTML=`<div class="merchant"><div class="tabs"><button class="active">全部 ${dishes.length}</button><button>在售 2</button><button>暂停 1</button><span style="margin-left:auto">${coins} 售价</span></div>${dishes.map((d,i)=>'<button class="dish"><i>0'+(i+1)+'</i><strong>'+d.name+'</strong><span class="status '+(d.on?'':'pause')+'">'+(d.on?'● 在售':'暂停')+'</span><b>'+d.price+'</b></button>').join('')}</div><div class="paper slip"></div>
 <div class="row tools"><b>缺料自动停业</b><button class="switch"></button></div><div class="row foot"><span>接单与菜谱管理</span><span>›</span></div>`
 function select(i){
 const d=dishes[i],slip=root.querySelector('.slip')
 root.querySelectorAll('.dish').forEach((b,j)=>b.classList.toggle('sel',i===j))
 slip.innerHTML=`<div class="row"><h3>${sprite(2,1,32)} ${d.name}</h3><button class="tag">${d.on?'贩卖中':'已暂停'}</button></div>
 <div class="dial"><button>−</button><label class="row">${coins}<input value="${d.price}" inputmode="numeric"><span style="white-space:nowrap">/ 份</span></label><button>+</button></div>
 <div class="row"><span class="note">名声限制　最高 ${d.limit} 金币</span><button class="max">设为最高</button></div>
 <div class="tear"></div><div class="row"><span>自动购料　<small>聘请厨师后生效</small></span><button class="switch on"></button></div>
 <div class="row" style="margin-top:10px"><b>配方与库存　›</b><span class="note">烹调 5 秒</span></div>`
 const input=slip.querySelector('input')
 function set(n){d.price=Math.min(d.limit,Math.max(1,Math.floor(n)||1));input.value=d.price;root.querySelectorAll('.dish b')[i].textContent=d.price}
 input.onchange=()=>set(input.value);slip.querySelector('.max').onclick=()=>set(d.limit);slip.querySelectorAll('.dial button').forEach((b,j)=>b.onclick=()=>set(d.price+(j?1:-1)))
 }
 root.querySelectorAll('.dish').forEach((b,i)=>b.onclick=()=>select(i));select(0)
}
el.replaceChildren(root)
})
