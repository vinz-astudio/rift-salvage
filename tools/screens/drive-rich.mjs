// The screens a new game does not have yet: staff, dishes, gear, farm sheets, orders, lessons, ranks, results. Same use as drive-all.mjs.
// node tools/screens/drive-rich.mjs <outDir> <zh|en> [width] [height]   writes <lang>-r-*.png, <lang>-rich-report.json and <lang>-rich-geo.json
import fs from 'node:fs'; import { open, sleep } from './cdp.mjs';
const [out, lang = 'en', w = '390', h = '844'] = process.argv.slice(2), src = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), probe = src('./layout-probe.js'), geoProbe = src('./geo-probe.js'), spillProbe = src('./spill-probe.js'), spill = {};
const p = await open({ out, lang, width: +w, height: +h, ios: true }), { js, click } = p, geo = {}, report = {};
const shot = async name => { report['r-' + name] = await js(probe); geo['r-' + name] = await js(geoProbe); spill['r-' + name] = await js(spillProbe); await p.shot('r-' + name); };
const S = '__RIFT_TEST__.getState()', page = async (key, id, ms = 500) => { await js(`(document.querySelector('[data-page="${id}"]')?.offsetWidth ? null : document.getElementById('${key}'))?.click()`); await sleep(400); await click(`[data-page="${id}"]`, ms); };
try {
  await p.enter();
  await js(`(() => { const s = ${S}, D = RIFT_DATA; s.gold = 5e6; s.guide.done = s.open.all = true; s.rep = 900; for (const id in D.ITEMS) if (!id.endsWith('__up')) s.vault[id] = 12; s.discoveredItems = Object.keys(D.ITEMS);
    const m = (uid, role, i, look, skill) => ({ uid, id: uid, role, name: D.STAFF_NAMES[i][0], ico: 'x', spriteId: look, trait: _t('细心周到'), desc: _t('精力充沛，越晚越精神'), skill, staminaMax: 90, stamina: 60, mood: 90, loyalty: 90, wage: 30, hireFee: 1, hired: true, onDuty: true, shiftMorning: true, shiftEvening: true, greetBonus: .4 });
    s.staff.push(m('c1', 'chef', 0, 0, 6), m('c2', 'chef', 1, 1, 3), m('w1', 'waiter', 2, 2, 3)); s.floor = 10; s.farmLv = 5; s.farmHalls = 2; s.exploreLv = 3;
    [['荧光玉米沙拉', { blue_corn: 1 }], ['炭烤牛肉', { rotten_beef: 1 }], ['霜火莲镜蟹锅', { p_frost_lotus: 1, s_mirror_crab: 1 }]].forEach(([name, materials], i) => { s.dishes.push({ id: i + 1, name: _t.any(name), isUR: false, reqLevel: 1, steps: 1, edibleStars: 3, darkStars: 0, methods: ['flame'], utensils: [], materials }); s.menu[i + 1] = { active: true, price: 60 }; });
    s.dishes.push({ id: 'u1', ...D.UR_RECIPES[0], isUR: true }); for (const id of Object.keys(D.EQUIP_ITEMS).slice(0, 9)) s.adv.gearInv[id] = 1; s.adv.sp = 9; })()`);
  await p.quiet();   // floor 10 has reached scenes of the diner's story (story.js): none may lie over the pages
  await page('btnRest', 'rest:upg'); await shot('upg'); await page('btnRest', 'rest:hire'); await shot('hire'); await page('btnRest', 'rest:crew'); await shot('crew'); await js(`document.querySelector('#restCrewPane .staff-card')?.click()`); await sleep(400); await shot('crew-one');
  await page('btnMenu', 'menu:price'); await shot('menu'); await page('btnKitchen', 'kitchen:tools'); await shot('tools'); await page('btnKitchen', 'kitchen:market'); await shot('market'); await click('[data-order-tab="1"]', 500); await shot('order'); await click('closeDrawer', 500);
  await sleep(2500); await shot('diner'); await click('btnLessons', 700); await shot('lessons');
  for (let i = 0; i < 14; i++) { if (!await js(`(() => { const b = document.querySelectorAll('[data-lessons]')[${i}]; b?.click(); return !!b; })()`)) break; await sleep(350); await shot('lesson-' + i); await js(`[...document.querySelectorAll('#guideModal button')].find(b => /back|‹/i.test(b.id + b.textContent))?.click()`); await sleep(300); if (!await js(`!!document.querySelector('[data-lessons]')`)) { await js(`document.querySelector('#guideModal [id^=close]')?.click()`); await sleep(300); await click('btnLessons', 500); } }
  await js(`[...document.querySelectorAll('button')].filter(b => b.offsetWidth && /^(Close|关闭|关上)$/.test(b.textContent.trim())).forEach(b => b.click())`); await sleep(400);
  await click('btnRankDiner', 1200); await shot('ranks'); await js(`document.querySelectorAll('[id^=close]').forEach(b => b.offsetWidth && b.click())`); await sleep(400);
  await click('btnFarm', 900); await shot('farm'); for (const k of ['farmOrders', 'farmHalls', 'farmHelpers']) { await click(k, 600); await shot(k); if (k === 'farmOrders') { await click('orderTab-swap', 500); await shot('farm-swap'); } await click('closeFarm', 300); }
  await click('plot1', 500); for (const t of ['plant', 'sea', 'meat', 'spice']) { await click('farmTab-' + t, 400); await shot('grow-' + t); } await click('closeFarm', 300);
  await click('btnModeMap', 700); await page('btnTrip', 'trip:stats'); await shot('stats'); await page('btnTrip', 'trip:gear'); await shot('gear'); await page('btnTrip', 'trip:store'); await shot('store'); await page('btnCamp', 'skills:slots'); await shot('slots'); await click('closeDrawer', 400);
  await js(`document.getElementById('raidTry')?.click()`); await sleep(3500); await shot('battle');
  console.log('done rich', lang);
} catch (e) { console.log('ERR', e.message); }
finally { fs.writeFileSync(`${out}/${lang}-rich-report.json`, JSON.stringify(report, null, 1)); fs.writeFileSync(`${out}/${lang}-rich-geo.json`, JSON.stringify(geo)); fs.writeFileSync(`${out}/${lang}-rich-spill.json`, JSON.stringify(spill, null, 1)); console.log(p.logs.join('\n')); await p.close(); }
