// Integration test with the production save, mail renderer, game clock and trader.
const assert = require('node:assert/strict');
const boot = require('./scene.cjs');
const files = ['data','items-extra','recipes-ur','talk-people','talk-diner','talk-stories','talk','quests','iso-scene','feedback','adventure','honors','boards','fun','events','duel','app','social'];
const preview={};
const snapshot = g=>letters(g).map(({title,text})=>({title,text})).reverse();
const HOUR=3600000;
let now=Date.parse('2027-01-01T08:00:00Z');
function make(save){
  return boot(save,null,{ files, before:{data:c=>{c.wall=()=>now;}},
    expose: 'life:dinerLife, setAway:n=>{away=n;}, mail:window, setMerchant:m=>{activeMerchant=m;}, meetAgain, generateMerchantOffer, openMerchant, merchant:()=>activeMerchant, setClock:v=>{clockAt=v;}, say:id=>window.RIFT_TALK.say({id,role:"think"}, {}, {talk:()=>({dishes:[]})}).text, ' });
}
const letters=g=>g.state.social?.mail?.filter(m=>m.kind==='diner')||[];
const food={id:9001,name:'矿工的午饭',materials:{mutant_rat:1},edibleStars:3,steps:3};
const meal=(spriteId,price=20)=>({spriteId,dishId:food.id,dishName:food.name,price,tasteResult:'love'});
const seat={spriteId:1,wish:'meat'};
const g=make();
g.state.dishes.push(food);
g.state.menu[food.id]={active:false,price:20};
g.life.missed({...seat,special:'rush'});
g.life.missed(seat);
assert.equal(letters(g).length,0);
g.life.missed(seat);
assert.equal(letters(g).length,1);
assert.match(letters(g)[0].text,/2 回.*肉类/);
assert(g.mail.RIFT_LIFE_LINES['1.miss'].includes(g.say(1)));
assert.equal(g.life.word(1),'');
const spam=make();
for(let i=0;i<20;i++)spam.life.missed(seat);
assert.equal(letters(spam).length,1);
preview.missing=snapshot(g);
const count=()=>Array.from({length:1000},(_,i)=>g.life.arrival(1,i/1000)).filter(id=>id===1).length;
const before=count();
g.state.menu[food.id].active=true;
const after=count();
assert(after>before);
now+=HOUR;
g.meetAgain(meal(1),'good',true);
assert.equal(letters(g).length,2);
assert.match(letters(g)[0].text,/写信提过/);
assert(!g.state.streetLife.guests[1].misses.meat);
preview.served=snapshot(g);
const mail=g.mail.RIFT_SOCIAL._test;
const originalText=letters(g)[0].text;
letters(g)[0].text+='<矿工的午饭>';
letters(g)[0].open=true;
mail.openView('mail');
assert(g.get('socialBody').innerHTML.includes('&lt;矿工的午饭&gt;'));
assert(!g.get('socialTabs').innerHTML.includes('来信'), 'letters of regulars lie under 游戏');
assert(!g.get('socialBody').innerHTML.includes('postDraft'));
assert(!g.get('socialBody').innerHTML.includes('<矿工的午饭>'));
letters(g)[0].text=originalText;
g.state.seenAt=now;
const restored=make(JSON.parse(JSON.stringify(g.state)));
assert.equal(letters(restored).length,2);
assert.equal(restored.state.streetLife.guests[1].meals[0].id,food.id);
now+=HOUR;
restored.meetAgain(meal(1,15),'good',true);
assert.match(letters(restored)[0].text,/上回这道菜要 20/);
for(const done of [false,true]){
  const r=make();
  r.state.dishes.push({...food,name:'黄昏炖肉'});
  const shareMeal=id=>({...meal(id,16),dishName:'黄昏炖肉'});
  if(done)r.state.quests.done.push('penman');
  r.meetAgain(shareMeal(3),'good',true);
  r.meetAgain(shareMeal(3),'good',true);
  now+=HOUR;
  r.meetAgain(shareMeal(3),'good',true);
  assert.equal(!!r.state.streetLife.guests[14]?.tip,done);
  if(done){
    preview.referred=snapshot(r);
    const alternate={...food,id:9002,name:'清汤'};
    r.state.dishes.push(alternate);
    r.meetAgain({...meal(14),dishId:alternate.id,dishName:alternate.name},'fine',true);
    assert.deepEqual(snapshot(r),preview.referred);
    assert.equal(r.life.preference({spriteId:14},[alternate])?.id,undefined);
  } else preview.locked=snapshot(r);
  now+=HOUR; // the recommendation and its follow-up need separate mail slots
  r.meetAgain(shareMeal(14),'good',true);
  if(done) preview.shared=snapshot(r);
  assert.equal(letters(r).some(n=>n.text.includes('放大镜')),done);
  assert(!r.state.streetLife.guests[14]?.tip);
  assert(letters(r).length <= 2);
  if(done) console.log(letters(r).map(n=>n.text));
}
const v=make();
v.state.dishes.push(food);
v.setClock(now-3*HOUR);
v.life.missed(seat);v.life.missed(seat);
assert.equal(letters(v).length,0);
v.setClock(0);
v.setAway(true);
v.life.missed(seat); v.life.missed(seat);
assert.equal(letters(v).length,0);
v.setAway(false);
const type=v.D.MERCHANT_TYPES[0], vendor={source:'diner',type};
const item='mutant_rat';
function stock(){return v.life.pack(type,['rotten_beef',item]);}
assert.equal(stock(),null);
v.life.bought(vendor,item,2); v.life.bought(vendor,item,3);
assert.equal(stock(),null,'two clicks are still one trip');
v.life.bought({...vendor,source:'rift'},item,90);
v.life.bought(vendor,item,1);
const outside=v.generateMerchantOffer(type,2);
assert.equal(outside.reserved,null);
const home=v.generateMerchantOffer(type,2,true);
assert.equal(home.reserved?.n,6);
assert.equal(home.offer[0].id,item);
assert.equal(home.offer[0].price,v.D.getMerchantSellPrice(item,2));
assert.equal(new Set(home.offer.map(x=>x.id)).size,home.offer.length);
v.life.invoice(home);
assert.match(letters(v)[0].text,/6 份变异鼠腿/);
assert.equal(v.life.pack(type,['rotten_beef']),null);
for(let i=0;i<5;i++)stock();
assert.equal(stock(),null);
console.log('Diner life passed. Miner slots out of 1000 before/after restoring menu:',before,after);

const shop = make();
shop.state.gold=10000;
const buyer=shop.D.MERCHANT_TYPES[0];
for(let visit=0;visit<2;visit++){
  shop.life.pack(buyer,[item]);
  const price=shop.D.getMerchantSellPrice(item,2);
  const gold=shop.state.gold, held=shop.state.vault[item]||0;
  shop.setMerchant({type:buyer,lv:2,offer:[{id:item,stock:2,price}],furnOffer:[],source:'diner'});
  shop.get('btnBuyAll').onclick();
  assert.equal(shop.state.gold,gold-2*price);
  assert.equal(shop.state.vault[item],held+2);
}
const once=make();
once.life.pack(once.D.MERCHANT_TYPES[0],[item]);
once.life.bought({source:'diner',type:once.D.MERCHANT_TYPES[0]},item,2);
once.life.bought({source:'diner',type:once.D.MERCHANT_TYPES[0]},item,2);
once.openMerchant({merchantType:once.D.MERCHANT_TYPES[0],merchantLv:2},-1,'diner');
assert.equal(once.merchant().reserved,null);
assert.equal(letters(once).length,0);
preview.once=snapshot(once);
shop.openMerchant({merchantType:buyer,merchantLv:2},-1,'diner');
assert.equal(shop.merchant().offer[0].id,item);
assert.equal(shop.merchant().reserved.n,4);
assert.match(shop.get('merchantDesc').textContent,/变异鼠腿/);
assert.match(letters(shop)[0].text,/4 份变异鼠腿/);
preview.twice=snapshot(shop);
console.log('Verified real purchases, packing, merchant UI and letter:',letters(shop)[0].text);
const fs=require('node:fs');
for(const [key,n] of Object.entries({missing:1,served:2,referred:1,locked:1,shared:2,once:0,twice:1}))assert.equal(preview[key].length,n,key);

// All bank rows have aligned translations, numeric holes and distinct alternatives.
const bilingual = fs.readFileSync('talk-diner.js','utf8').split('g.RIFT_LIFE_LINES = Object.fromEntries(`')[1].split('`.trim()')[0].trim().split(/\r?\n/);
const keys=new Set();
let pairs=0;
for(const row of bilingual){
  const [key,...cells]=row.split('|');
  assert(!keys.has(key) && cells.length && cells.length%2===0,key);
  keys.add(key);
  assert.equal(new Set(cells).size,cells.length,key);
  for(let i=0;i<cells.length;i+=2){
    const [zh,en]=cells.slice(i,i+2);
    assert(/[\u3400-\u9fff]/.test(zh) && /[a-z]/i.test(en) && !/[\u3400-\u9fff]/.test(en),key);
    assert.deepEqual(zh.match(/\{\d+\}/g)?.sort(),en.match(/\{\d+\}/g)?.sort(),key);
    pairs++;
  }
}
assert.equal(pairs,Object.values(g.mail.RIFT_LIFE_LINES).flat().length);
for(const id of [1,2,3,14])for(const slot of ['open','miss','back','favorite','saving','slow','smooth','try','rest','recover','rise','streak','breadth','switch'])
  assert(g.mail.RIFT_LIFE_LINES[id+'.'+slot].length>=3);
for(const open of [true,false]){
  const c=make();
  if(open)c.state.quests.done.push('sea','blank');
  c.state.dishes.push({...food,materials:{rad_fish:1}});
  c.meetAgain(meal(2),'good',true);
  assert.equal(letters(c).some(l=>l.title.includes('草帽爷爷')),open);
  const today=Math.floor(now/HOUR);
  c.state.streetLife.guests[2].mention={day:today};
  c.meetAgain(meal(1),'good',true);
  c.state.streetLife.guests[1].mention={day:today};
  now+=HOUR;
  c.meetAgain(meal(3),'good',true);
  assert.equal(letters(c).some(l=>l.title.includes('地图机器人')),open);
  assert(!letters(c).some(l=>l.title.includes('飞行员')));
  now+=HOUR;
  c.meetAgain(meal(14),'good',true);
  assert(!letters(c).some(l=>l.title.includes('飞行员'))); // route cooldown
  now+=HOUR;
  c.meetAgain(meal(14),'good',true);
  assert.equal(letters(c).some(l=>l.title.includes('飞行员')),open);
}
for(const [reason,topic] of [['food','smooth'],['ill','recover']]){
  const c=make();c.state.dishes.push(food);
  c.meetAgain({...meal(1),tasteResult:'meh'},reason,true);
  now+=HOUR;
  c.meetAgain(meal(1),'good',true);
  assert.equal(c.state.streetLife.recent.at(-1).topic,topic);
}
console.log('Bilingual variants and quest continuity passed:',pairs);
// A map has to travel overnight. Only a matching meal can prompt the return letter.
{
  const c=make(); c.state.quests.done.push('blank'); c.state.dishes.push(food);
  for(let i=0;i<3;i++){
    now+=HOUR;
    c.meetAgain(meal(1),'good',true);
  }
  const a=c.state.streetLife.guests;
  assert.equal(a[2].invite.by,1);
  c.meetAgain(meal(2),'good',true);
  assert(a[2].invite);
  now+=HOUR;
  c.meetAgain(meal(2),'good',true);
  assert(!a[2].invite && a[1].echo);
  assert.equal(c.state.streetLife.recent.at(-1).topic,'sample');
  now+=HOUR;
  c.meetAgain(meal(1),'good',true);
  assert(!a[1].echo);
  assert.equal(c.state.streetLife.recent.at(-1).topic,'echo');
  for(let i=0;i<10;i++)c.meetAgain(meal(1),'good',true);
  assert.equal(a[1].days.length,4);
}
for(const accept of [true,false]){
  const c=make(),seller=c.D.MERCHANT_TYPES[0],rival=c.D.MERCHANT_TYPES[5];
  for(let i=0;i<2;i++){
    c.life.pack(seller,[item]);
    c.life.bought({source:'diner',type:seller},item,3);
  }
  const offer=c.life.pack(rival,['rotten_beef',item]);
  assert.equal(offer.seller,seller.id);
  c.life.invoice({type:rival,reserved:offer});
  if(accept)c.life.bought({source:'diner',type:rival},item,1);
  now+=HOUR;
  const pool=[item,'rotten_beef'];
  const next=c.life.pack(rival,pool);
  if(accept){
    assert(next.won);c.life.invoice({type:rival,reserved:next});
  } else assert.notEqual(pool[0],item);
  assert.equal(c.state.streetLife.recent.at(-1).topic,accept?'won':'pass');
}
{
  const c=make(); c.state.quests.done.push('blank');
  const alt={...food,id:9002,name:'新菜单'};
  c.state.dishes.push(food,alt);
  for(let i=0;i<3;i++){now+=HOUR;c.meetAgain(meal(1),'good',true);}
  now+=HOUR;
  c.state.menu[food.id]={active:false};
  c.meetAgain({...meal(2),dishId:alt.id,dishName:alt.name},'good',true);
  assert.equal(c.state.streetLife.recent.at(-1).topic,'detour');
  now+=HOUR;c.state.menu[food.id].active=true;
  c.meetAgain(meal(2),'good',true);
  assert.equal(c.state.streetLife.recent.at(-1).topic,'retry');
  assert(letters(c)[0].text.includes(alt.name) && letters(c)[0].text.includes(food.name));
}
// Motives change eligible orders. Reaching the next date alone never completes them.
for(const [actor,ingredient,quest,steps] of [
  [2,'rad_fish','sea',['sketch','coast']],
  [3,'mold_moss','penman',['draft','ink','table','oil']],
  [14,'mutant_rat','penman',['supper','portions']],
  [1,'mutant_rat','blank',['knocks','shiftBell']]
]){
  const c=make(),f={...food,materials:{[ingredient]:1}},alt={...f,id:9002,name:'另一份'};
  c.state.quests.done.push(quest);
  c.state.dishes.push(f,alt);
  for(const d of [f,alt])c.state.menu[d.id]={active:true,price:10};
  const eat=(id,d)=>c.meetAgain({...meal(id),dishId:d.id,dishName:d.name},'good',true);
  if(actor===2){eat(actor,f);now+=HOUR;} // Grandpa's first note has priority
  if(actor===1){
    for(let n=0;n<3;n++){eat(actor,f); now+=HOUR;}
  }
  eat(actor,f);
  const life=c.state.streetLife;
  assert.equal(life.recent.at(-1).topic,steps[0]);
  for(const end of steps.slice(1)){
    const who=end==='table'?14:actor;
    const target=[2,14].includes(actor)?alt:f;
    assert.equal(life.guests[who].plan.end,end);
    now+=HOUR;
    assert.equal(c.life.preference({spriteId:who},[f,alt]).id,target.id);
    assert(!c.life.preference({spriteId:who,special:true},[target]));
    eat(who,target);
    assert.equal(life.recent.at(-1).topic,end);
    assert(!life.guests[who].plan);
  }
  if(actor===2) assert.match(c.life.word(5),/两道菜/);
  if(actor===1){
    now+=HOUR;
    const slots=()=>Array.from({length:1000},(_,i)=>c.life.arrival(1,i/1000)).filter(n=>n===1).length;
    const group=slots();delete life.guests[1].crew;assert(group>slots());
  }
}

// Read these in isolation, including the first letter in a fresh English save.
function sampleLetters(lang){
  const en=lang==='en';
  const start=()=>boot(null,null,{files:['lang-en','i18n',...files],db:{rift_lang_v1:lang},
    before:{data:c=>{c.wall=()=>now;c._t=c.window._t;}},
    expose:'meetAgain, life:dinerLife, '});
  const results=[];
  const save=(c,topic)=>{
    const last=letters(c)[0];
    assert(last && c.state.streetLife.recent.at(-1).topic===topic,topic);
    assert(!/undefined|NaN|\{\d+\}/.test(last.text));
    if(en)assert(!/[\u3400-\u9fff]/.test(last.text+last.title),last.text);
    results.push({title:last.title,text:last.text});
  };
  const dish=(name,key,id=9001)=>({...food,id,name,materials:{[key]:1}});
  const serve=(c,id,d,price=36)=>{
    if(!c.state.dishes.includes(d))c.state.dishes.push(d);
    c.state.menu[d.id]={active:true,price};
    c.meetAgain({...meal(id,price),dishId:d.id,dishName:d.name},'good',true);
  };
  const lobster=dish(en?'Boston Crystal Lobster Stew':'波士顿水晶龙虾炖汤','rad_fish');
  const coast=start();coast.state.quests.done.push('sea');
  serve(coast,2,lobster);save(coast,'sea');
  assert(results[0].text.includes(lobster.name));
  assert.match(results[0].text,en?/pink-haired girl.*diner.*\n.*Thank you/:/粉发姑娘.*店里.*\n.*谢谢/);
  assert(!/眼镜|glasses|scale/i.test(results[0].text));
  const moss=dish(en?'Moss Roll':'苔藓卷','mold_moss');
  const pen=start();pen.state.quests.done.push('penman');
  for(const [id,topic] of [[3,'draft'],[3,'ink'],[14,'table'],[3,'oil']]){
    now+=HOUR;serve(pen,id,moss);save(pen,topic);
    assert.match(results.at(-1).text,en?/Granny|white robot/:/披肩奶奶|白机器人/);
  }
  const family=start();family.state.quests.done.push('penman');
  const stew=dish(en?'Miners’ Stew':'矿口炖肉','mutant_rat',9002);
  family.state.dishes.push(stew);family.state.menu[stew.id]={active:true,price:36};
  now+=HOUR;serve(family,14,lobster,45);save(family,'supper');
  now+=HOUR;serve(family,14,stew);save(family,'portions');
  assert(results.at(-1).text.includes('180'));
  const miner=start();
  for(let i=0;i<4;i++){
    now+=HOUR;
    miner.state.quests.done=['blank'];
    serve(miner,1,stew);
  }
  save(miner,'knocks');now+=HOUR;serve(miner,1,stew);save(miner,'shiftBell');
  const route=start();route.state.quests.done.push('blank');
  serve(route,1,moss);serve(route,2,moss);
  for(const id of [1,2])route.state.streetLife.guests[id].mention={day:Math.floor(now/HOUR)};
  now+=HOUR;serve(route,3,moss);save(route,'route');
  now+=HOUR*2;serve(route,14,moss);save(route,'route');
  return results;
}
const samples={en:sampleLetters('en'),zh:sampleLetters('zh')};
if(process.argv.includes('--samples'))console.log(JSON.stringify(samples));
// Same two seconds, opposite sides of a game-day boundary.
{
  const initial=now;
  now+=HOUR-1000;
  const c=make();c.state.quests.done.push('sea');
  c.state.dishes.push({...food,materials:{rad_fish:1}},{...food,id:9002,name:'清汤'});
  c.life.missed(seat);c.life.missed(seat);
  c.meetAgain(meal(2),'good',true);
  now+=2000;
  c.meetAgain({...meal(2),dishId:9002,dishName:'清汤'},'good',true);
  assert.equal(letters(c).length,1,'no burst at the top of the hour');
  const sent=letters(c)[0].at;
  const old=JSON.parse(JSON.stringify(c.state));
  delete old.streetLife.lastMailAt;
  delete old.streetLife.recent[0].at;
  old.seenAt=now;
  const legacy=make(old);
  legacy.meetAgain(meal(2),'good',true);
  assert.equal(letters(legacy).length,1,'respect pre-update mail');
  c.state.social.mail=c.state.social.mail.filter(m=>m.kind!=='diner');
  c.state.seenAt=now;
  const restored=make(JSON.parse(JSON.stringify(c.state)));
  const invoice=()=>restored.life.invoice({type,reserved:{id:item,n:6,times:2}});
  now=sent+HOUR-1;
  invoice();
  assert.equal(letters(restored).length,0,'deleting mail and reloading must not reset the gap');
  now++;
  invoice();
  assert.equal(letters(restored).length,1,'merchant can send after 60 minutes');
  const regular=()=>restored.meetAgain(meal(1,15),'good',true);
  now+=HOUR;
  restored.meetAgain(meal(1,20),'good',true);
  regular();
  assert.equal(letters(restored).length,1,'routine feedback shares a four-hour budget with stock');
  restored.meetAgain(meal(2),'good',true);
  assert.equal(letters(restored).length,2,'story can still follow after one hour');
  now+=3*HOUR;
  restored.meetAgain(meal(1,20),'good',true);
  assert.equal(letters(restored).length,3,'routine feedback resumes after four hours');
  assert.equal(restored.state.streetLife.recent.at(-1).topic,'rise');
  now=initial;
}
