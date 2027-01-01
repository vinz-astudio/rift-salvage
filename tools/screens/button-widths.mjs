// With tools/screens/serve.mjs . tools/screens/mock-cloud.js running:
// node tools/screens/button-widths.mjs out zh 390
// Replace only displayed amounts in the isolated mock, never buy at a simulated price.
import {open, sleep} from './cdp.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
const [dir, lang='zh', width='390'] = process.argv.slice(2);
const page = await open({out:path.resolve(dir),lang,width:+width,height:844,ios:true});
const {js,click}=page;
const failures=[];
function measure(selector, prices) {
  const buttons = [...document.querySelectorAll(selector)].filter(b=>b.offsetWidth);
  if (buttons.length < 1) throw Error('Missing controls: '+selector);
  const before = buttons.map(b=>b.getBoundingClientRect());
  const bad=[];
  buttons.forEach((b,i)=>{
    const walk=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walk.nextNode()) if (/\d/.test(walk.currentNode.data)) nodes.push(walk.currentNode);
    if (!nodes.length) throw Error('Missing amount: '+b.textContent);
    const node=nodes.at(-1);
    node.data=node.data.replace(/[\d,]+/,prices[i%prices.length]);
  });
  const after=buttons.map(b=>b.getBoundingClientRect());
  buttons.forEach((b,i)=>{
    const r=after[i];
    if (Math.abs(r.left-before[i].left)>1 || Math.abs(r.width-before[i].width)>1 || Math.abs(r.height-before[i].height)>1 ||
        Math.abs(r.left-after[0].left)>1 || Math.abs(r.width-after[0].width)>1 ||
        r.right>innerWidth || b.scrollWidth>b.clientWidth+2 ||
        [...b.children].some(c=>c.getBoundingClientRect().right>r.right+1))
      bad.push([i,Math.round(before[i].width),Math.round(r.width),Math.round(r.left),Math.round(r.height)]);
  });
  return bad;
}
async function check(name,selector,prices){
  const result=await js('('+measure.toString()+')('+JSON.stringify(selector)+','+JSON.stringify(prices)+')');
  if(!result || result.length) failures.push([name,result?.slice(0,5)]);
  await page.shot(name);
}
try{
  await page.enter();await sleep(1200);
  await js("guideSkip.click();guideSkip.click();const ss=__RIFT_TEST__.getState();ss.gold=50000000;ss.open.all=true;ss.rep=400;document.getElementById('btnDemoSupply').click()");
  await sleep(2200);await click('btnRest');await click('[data-page="rest:upg"]');
  await check('upgrade','#btnExpand,[data-upg]',['999','1,000','12,345','999,999','1,234,567']);
  await click('btnRest',350);
  await js("ss.dishes.push({id:1,name:document.documentElement.lang==='en'?'Stew':'荒原炖肉',reqLevel:1,steps:2,edibleStars:4,darkStars:1,methods:['flame'],utensils:[],materials:{rotten_beef:2}});ss.menu[1]={active:true,price:20}");
  await click('btnMenu');await click('[data-page="menu:price"]');
  for (const n of ['999','1,000','123,456']) await check('limit-'+n,'[data-price-top]',[n]);
  await click('btnMenu',350);await click('btnKitchen');await click('[data-page="kitchen:market"]');
  await page.shot('actual-market');
  await js("document.querySelector('[data-mkt-buy]').classList.add('todo')");
  await check('market','[data-mkt-buy][data-qty="1"]',['999','1,000','9,999']);
  await check('batch','[data-mkt-buy][data-qty="all"]',['999','1,000','12,345']);
  await click('[data-order-tab="1"]');await click('[data-order-cat=meat]');
  await check('order','[data-order-id][data-qty="10"]',['999','1,000','123,456']);
  const styles = await js(`['[data-order-id][data-qty="1"]','[data-order-id][data-qty="10"]','.market-tabs .on'].map(sel=>getComputedStyle(document.querySelector(sel)).backgroundColor)`);
  assert.equal(new Set(styles).size,3,'single buy, batch and active tab must remain distinct');
  assert.deepEqual(page.logs,[]);
  assert.deepEqual(failures,[]);
} finally { console.log(lang,width,JSON.stringify(failures));await page.close(); }
