  // ---- Dish Lab: one pot on one page. Put food in, pick a technique, heat it, repeat, serve. ----
  // The pot lives in the save (state.labDraft), so a half-done dish survives leaving the page or closing the game.
  // Entries marked raw are only picked: they still belong to the warehouse and can be taken back.
  // Entries marked off are set aside: the next step passes them by. `s` holds the places in `steps` of those an entry went through.
  const LAB_UTENSIL = Object.fromEntries(D.UTENSILS.flatMap(u => u.methods.map(m => [m.id, u])));
  const newDraft = () => ({ pot: [], steps: [], main: '', name: '', vessel: '' });
  // What has opened (D.LAB_STEPS): seasonings from step 2, heating techniques and textures from 3, several steps and the rest from 4, traits from 5.
  const opened = step => labStep() >= step;
  const rulesNow = () => D.labRules(labStep());
  const airOf = pot => D.labAir(pot, rulesNow());
  const maxSteps = () => opened(4) ? D.LAB.maxSteps : 1;
  // Textures of a pot saved before there was an outside and an inside go to the side where they count.
  function cleanTex(it) {
    const old = typeof it.gone !== 'string', own = D.tasteOf(it.id).own;
    const x = Object.fromEntries(Object.entries(it.x || {}).filter(([k]) => D.TEXTURES[k.toLowerCase()]).map(([k, v]) => [old ? D.texHome(it.id, k.toLowerCase()) : k, Math.max(0, Math.min(99, Number(v) || 0))]));
    return { x, gone: [...own].filter(t => old ? x[D.TEX_OPPOSITE[t]] : it.gone.includes(t)).join('') };
  }
  function cleanDraft(d) {
    const num = (v, max) => Math.max(0, Math.min(max, Number(v) || 0)), known = list => (Array.isArray(list) ? list : []).filter(m => D.LAB_METHODS[m]);
    const steps = known(d?.steps).slice(0, D.LAB.maxSteps);
    const pot = (Array.isArray(d?.pot) ? d.pot : []).filter(it => D.ITEMS[it?.id]).slice(0, 200)
      .map(it => ({ ...D.labItem(it.id, Math.max(1, Math.trunc(num(it.n, D.LAB.maxFood)))), h: num(it.h, 9999), k: num(it.k, 99) || 1, p: Number.isFinite(it.p) ? num(it.p, 9) : 1, a: num(it.a, 999),
        s: (Array.isArray(it.s) ? [...new Set(it.s)].filter(i => Number.isInteger(i) && i >= 0 && i < steps.length).sort((a, b) => a - b) : it.raw ? [] : steps.map((_, i) => i)),   // a pot saved before v13.57: all of it took every step
        ...cleanTex(it), ...(typeof it.t === 'string' ? { t: [...it.t].filter(t => D.TRAITS[t]).join('') } : {}), ...(typeof it.f === 'string' ? { f: [...it.f].filter(f => D.FLAVORS[f]).join('') } : {}), ...(it.raw ? { raw: true } : it.off ? { off: true } : {}) }));
    return { pot, steps, main: D.ITEMS[d?.main] ? d.main : '', name: plainName(d?.name || ''), vessel: D.isVessel(d?.vessel) ? d.vessel : '' };
  }
  const wip = () => state.labDraft ||= newDraft();
  const ownMethods = () => D.UTENSILS.filter(u => state.unlockedUtensils.includes(u.id)).flatMap(u => u.methods)
    .filter(m => opened(4) || (opened(3) ? m.kind !== 'instant' : m.id === 'flame'));
  // With one step to a dish, the technique that began it is the one it keeps.
  const labMethod = () => { const first = !opened(4) && wip().steps[0]; return (first && D.LAB_METHODS[first]) || ownMethods().find(m => m.id === lab.method) || ownMethods()[0]; };
  const pickedFood = () => wip().pot.reduce((n, it) => n + (it.raw && !D.isSpice(it.id) ? it.n : 0), 0);
  // One main ingredient gives the dish its name and leads its recipe: the first food that went in, until the player picks another.
  // Everything else is a side ingredient or a seasoning. Main and side count the same for the stars.
  const mainOf = d => { const food = d.pot.filter(it => !D.isSpice(it.id)); return (food.find(it => it.id === d.main) || food[0])?.id || ''; };
  const byRole = d => { const main = mainOf(d), role = it => D.isSpice(it.id) ? 2 : it.id === main ? 0 : 1; return [...d.pot].sort((a, b) => role(a) - role(b)); };
  const potMaterials = () => { const out = {}; for (const it of byRole(wip())) out[it.id] = (out[it.id] || 0) + it.n; return out; };
  // For the picture of the dish: which steps each food took (places in `methods`), and how charred it is (0-100).
  const potCooked = () => byRole(wip()).filter(it => !D.isSpice(it.id)).slice(0, 40).map(it => ({ id: it.id, s: it.s || [], c: Math.round(Math.min(1, it.h / D.labLimit(it)) * 100) }));
  // What the next step works on: everything that is not set aside.
  const inStep = (pot = wip().pot) => pot.filter(it => !it.off);
  const rawOf = id => wip().pot.find(it => it.raw && it.id === id);
  const labStock = id => Math.max(0, (state.vault[id] || 0) - (rawOf(id)?.n || 0));
  // Lighting the same fire again under the same food goes on with the last step instead of starting another one.
  // Other food under the same fire is a new step, and so is a fire that still has a texture to give: its first one only cancelled the opposite. After the last step it only heats.
  const goesOn = id => { const { pot, steps } = wip(), last = steps.length - 1; return D.LAB_METHODS[id].kind === 'manual_heat' && steps[last] === id && (steps.length >= D.LAB.maxSteps || !D.labChanges(inStep(), id)) && pot.every(it => !it.raw && !it.off === !!it.s?.includes(last)); };
  function stopHeating() {
    if (!heatTimer) return;
    clearInterval(heatTimer); heatTimer = null;
    saveState();
  }

  // Takes the picked food out of the warehouse. The restaurant cooks from the same stock, so some may be gone by now.
  function takeRaw() {
    const raw = wip().pot.filter(it => it.raw), gone = raw.filter(it => (state.vault[it.id] || 0) < it.n);
    if (gone.length) {
      toast(gone.map(it => D.ITEMS[it.id].name).join(_t('、')) + _t('已被餐厅用掉，请重新选料'));
      wip().pot = wip().pot.filter(it => !gone.includes(it));
      saveState(); renderLab();
      return false;
    }
    for (const it of raw) { state.vault[it.id] -= it.n; delete it.raw; it.s = []; }
    return true;
  }
  // Starts a step with the chosen technique; heat from a flame or a set temperature follows.
  function beginStep(m) {
    // With one step to a dish, food added later joins that step on the same fire.
    const d = wip(), join = !opened(4) && d.steps[0] === m.id, more = join || goesOn(m.id);
    if (!d.pot.length) { toast(_t('先放入食材')); return false; }
    if (!inStep().length) { toast(_t('全部放在一旁了，先选要加工的')); return false; }
    if (!more && d.steps.length >= maxSteps()) { toast(_t`最多 ${maxSteps()} 步，可以出菜了`); return false; }
    if (!takeRaw()) return false;
    if (join) for (const it of d.pot) { delete it.off; if (!it.s?.length) it.s = [0]; }
    if (!more) { for (const it of inStep()) (it.s ||= []).push(d.steps.length); d.steps.push(m.id); const tex = opened(3) && texClash(m), gone = cancelWords(D.labApply(inStep(), m.id)), words = [opened(5) && gone, tex].filter(Boolean).join(_t('、')); if (words) toast(_t`已抵消：${words}`); }
    return true;
  }
  function runMethod() {
    const m = labMethod();
    if (heatTimer) { stopHeating(); renderLab(); return; }
    if (!beginStep(m)) return;
    if (m.kind !== 'manual_heat') {
      if (m.kind === 'target_heat') for (const it of inStep()) D.labHeat(it, lab.target);
      saveState(); renderLab();
      return;
    }
    const ms = 50;
    heatTimer = setInterval(() => {
      const pot = inStep();
      for (const it of pot) D.labHeat(it, m.rate * ms / 1000);
      if (pot.every(it => it.h >= D.labLimit(it) + D.LAB.over)) { stopHeating(); renderLab(); return; }
      paintLab();
    }, ms);
    saveState(); renderLab();
  }
  // Words for flavours, textures and traits. Only what the codex shows is ever named; the rest is found by cooking.
  const tasteWords = (letters, words) => [...letters].map(x => words[x]).join(_t('、'));
  const TRAIT_KEYS = { p: 'bad', n: 'bad', m: 'bad' };
  const tag = (word, cls = '') => `<i class="tag ${cls}">${word}</i>`;
  const traitTags = it => { if (!opened(5)) return ''; const now = D.labTraits(it), fresh = it.h === undefined || D.labFresh(it); return [...new Set(D.tasteOf(it.id).traits + now)].map(t => tag(D.TRAITS[t], !now.includes(t) || D.REMOVES[t] && !fresh ? 'gone' : TRAIT_KEYS[t] || 'fix')).join(''); };
  // What cancelled each other, or would, in words.
  const cancelWords = pairs => pairs.map(([x, by]) => `${D.FLAVORS[x] || D.TRAITS[x]} × ${D.TRAITS[by]}`).join(_t('、'));
  // What the food in the pot is known to like, to light up the seasonings and techniques that suit it.
  // Textures by side: one word for both, such as 外脆里糯.
  const texJoin = list => list.join(window.RIFT_I18N?.lang === 'en' ? ' & ' : '');
  const sideWords = (out, inn) => out && inn ? _t`外${out}里${inn}` : out ? _t`外${out}` : inn ? _t`里${inn}` : '';
  const texNow = it => { if (!opened(3)) return ''; const now = D.labTextures(it), word = list => texJoin(list.map(t => D.TEXTURES[t])); return sideWords(word(now.out), word(now.inn)); };
  // The known likes of a food in textures; `has`: what it has gained, to light them up. A pair is one word, and each half lights up by itself.
  function texLikes(id, has = {}) {
    if (!opened(3)) return '';
    const pair = D.texPair(id), half = t => has[t] ? `<b class="got">${D.TEXTURES[t]}</b>` : D.TEXTURES[t];
    return (pair && tag(sideWords(half(pair[0]), half(pair[1])), has[pair[0]] && has[pair[1]] ? 'yes' : ''))
      + [...D.knownTaste(id).tex].filter(t => !pair.includes(t)).map(t => tag(D.TEXTURES[t], has[t] ? 'yes' : '')).join('');
  }
  const texClash = m => D.labClash(inStep(), m.id).map(x => x.map(t => D.TEXTURES[t]).join(' × ')).join(_t('、'));
  const potLikes = (key, pot = wip().pot) => new Set(pot.filter(it => !D.isSpice(it.id)).flatMap(it => [...D.knownTaste(it.id)[key]]));
  // Where the char will be after this step, for techniques with a known heat. It says nothing about the hidden range.
  function afterStep() {
    const m = labMethod(), d = wip();
    if (m.kind === 'manual_heat' || !d.pot.length || heatTimer || d.steps.length >= D.LAB.maxSteps) return null;
    const pot = d.pot.map(it => ({ ...it, x: { ...it.x } }));
    D.labApply(inStep(pot), m.id);
    if (m.kind === 'target_heat') for (const it of inStep(pot)) D.labHeat(it, lab.target);
    return pot;
  }

  // Only what a cook can see: how charred it looks. The edible range stays hidden.
  function doneness(it) {
    const r = it.h / D.labLimit(it);
    return r >= 1 ? ['burnt', _t('完全烧焦')] : r < .15 ? ['', _t('生鲜')] : r < .42 ? ['', _t('微熟')] : r < .68 ? ['near', _t('香熟')] : r < D.LAB.burnt ? ['near', _t('微焦')] : ['burnt', _t('焦黑')];
  }
  // One short line about what to do next.
  const willCancel = () => D.labCancel(inStep().map(it => ({ ...it })));
  // On the technique key: its heat, and what it would cancel. Relighting the same fire cancels nothing.
  function wayTip(m) {
    const fresh = inStep().length && !goesOn(m.id), words = fresh ? [opened(5) && m.cancels && cancelWords(willCancel()), opened(3) && texClash(m)].filter(Boolean).join(_t('、')) : '';
    return words ? `<span class="way-cancel">${_t`会抵消：${words}`}</span>` : m.id === 'meld' && inStep().length ? _t('这些素材没有可以抵消的特性') : heatWord(m);
  }
  const labTip = (d, hot) => hot ? _t('看准火候，香熟就停火') : d.pot.some(it => it.off) ? inStep().length ? _t`这一步只加工 ${inStep().length} 样，放一旁的不受影响` : _t('全部放在一旁了，先选要加工的') : opened(5) && !labMethod().cancels && willCancel().length ? _t('锅里有相反的特性，用带「抵消」的手法就能去掉') : d.pot.some(it => it.raw) ? opened(3) ? _t('喜欢的味道和口感越多，越容易做好') : opened(2) ? _t('加对味道，菜更好吃') : _t('点开火，变成「香熟」就停火') : opened(4) ? _t('可以加料、换手法，或直接出菜') : _t('熟了就出菜');
  // What the next step of the lab takes, on the lab page.
  const labGoal = () => ['', _t('做出 2 颗橘子的菜，就能学调味'), _t('做出 3 颗橘子的菜，就能学新手法'), _t('用水煮做出 3 颗橘子的菜，就能学分步加工'), _t('做出 4 颗橘子的菜，就能学处理毒和腥')][labStep()] || '';
  // The eight steps a dish can have, with the tools used so far.
  const stepsHtml = d => `<div class="lab-steps" role="img" aria-label="${_t`${d.steps.length}/${D.LAB.maxSteps} 步`}">${Array.from({ length: D.LAB.maxSteps }, (_, i) => `<i${i === d.steps.length ? ' class="next"' : ''}>${d.steps[i] ? wayPic(d.steps[i]) : i + 1}</i>`).join('')}</div>
    <small>${_t`${d.steps.length}/${D.LAB.maxSteps} 步`} · ${_t`需厨艺 Lv.${D.stepsToLevel(Math.max(1, d.steps.length))}`}</small>`;
  const potSpot = (it, h) => Math.max(0, Math.min(100, h / D.labLimit(it) * 100)).toFixed(1);
  const charText = it => `${Math.round(it.h)}/${D.labLimit(it)}`;
  // The known likes of one item: green once the pot has them. Those the codex keeps back are only counted.
  const likeTags = (it, air) => `<span class="pot-likes">${likeWords(it, air)}</span>`;
  function likeWords(it, air) {
    if (!opened(2)) return '';
    const k = D.knownTaste(it.id), now = texNow(it), meets = D.labMeets(it.id, air);
    return (k.flav + (opened(3) ? k.tex : '') ? `<span>${_t('喜欢')}</span>` : '')
      + [...k.flav].map(f => tag(D.FLAVORS[f], meets[f] ? 'yes' : '')).join('') + texLikes(it.id, D.labGained(it))
      + (k.hidden && opened(3) ? tag('?×' + k.hidden, 'secret') : '') + (now ? `<span>${_t`现在${now}`}</span>` : '');
  }
  const wayPic = id => D.bookPic('u_' + LAB_UTENSIL[id].id);
  // The picture of an item on a plate in the colour of its rarity, with how many there are.
  const labPic = (id, n = 1) => `<span class="lab-pic" style="--fc:${D.TIERS[D.ITEMS[id].tier].color}">${itemIco(D.ITEMS[id])}${n > 1 ? `<em>×${n}</em>` : ''}</span>`;
  // Raw food can be taken out again. Food that is in the pot joins the next step or is set aside for it.
  const potKey = (it, i) => it.raw ? `<button class="pot-out" data-out="${it.id}" aria-label="${_t('拿出来')}">✕</button>`
    : opened(4) && (wip().pot.length > 1 || it.off) ? `<button class="pot-in" data-in="${i}" aria-pressed="${!it.off}" aria-label="${D.ITEMS[it.id].name} ${_t('这一步加工')}" ${heatTimer ? 'disabled' : ''}>${it.off ? _t('放一旁') : '✓ ' + _t('参加')}</button>` : '';
  // The steps one entry went through, as small pictures.
  const waysOf = (s, steps) => s?.length ? `<span class="own-ways" role="img" aria-label="${s.map(i => D.LAB_METHODS[steps[i]]?.name).filter(Boolean).join(' › ')}">${s.map(i => steps[i] ? wayPic(steps[i]) : '').join('')}</span>` : '';
  const potState = it => { const [cls, word] = doneness(it); return it.raw ? '<b class="pot-state">' + _t('待下锅') + '</b>' : `<b class="pot-state ${cls}">${word}</b>`; };
  // Food gets darker the closer it is to burning, as the bar says too.
  const charred = it => Math.min(1, it.h / D.labLimit(it)).toFixed(2);
  // Seasonings only lend flavour, so they stand apart in a short list of their own.
  const flavTags = it => { const now = D.labFlavors(it); return [...D.tasteOf(it.id).flav].map(f => tag(D.FLAVORS[f], now.includes(f) && D.labFresh(it) ? 'flav' : 'gone')).join(''); };
  function spiceChip(it, i) {
    return `<div class="spice-chip${it.raw ? ' raw' : it.off ? ' off' : ''}" data-pot="${i}" style="--char:${charred(it)}">${labPic(it.id, it.n)}<div><b class="pot-name">${D.ITEMS[it.id].name}</b><span class="tags">${flavTags(it)}${traitTags(it)}</span></div>${potState(it)}${potKey(it, i)}</div>`;
  }
  function potRow(it, i, next, air, side, hot) {
    return `<div class="pot-row${it.raw ? ' raw' : it.off ? ' off' : ''}" data-pot="${i}" style="--char:${charred(it)}">${labPic(it.id, it.n)}
      <div class="pot-line"><b class="pot-name">${D.ITEMS[it.id].name}</b><span class="tags">${traitTags(it)}</span>${waysOf(it.s, wip().steps)}${potState(it)}</div>${potKey(it, i)}
      <div class="pot-heat"><div class="pot-bar">${next && !it.off ? `<i class="ghost" style="left:${potSpot(next, next.h)}%"></i>` : ''}<i class="now" style="left:${potSpot(it, it.h)}%"></i></div><span class="pot-char">${charText(it)}</span></div>
      <div class="tags">${likeTags(it, air)}${side && opened(2) ? `<button class="pot-lead" data-main="${it.id}" ${hot ? 'disabled' : ''}>${_t('设为主材')}</button>` : ''}</div>
    </div>`;
  }
  // While the fire burns only numbers and markers move. A rebuilt page would swallow the tap that stops it.
  let labFreshNow = '';
  const freshKey = () => wip().pot.map(it => +D.labFresh(it)).join('');
  function paintLab() {
    // Something has just burnt: its flavour or remover is gone, and what liked it is no longer lit.
    const turned = labFreshNow !== (labFreshNow = freshKey()), air = turned && airOf(wip().pot);
    wip().pot.forEach((it, i) => {
      const row = $('labRoot').querySelector(`[data-pot="${i}"]`);
      if (!row) return;
      const [cls, word] = doneness(it), st = row.querySelector('.pot-state');
      const now = row.querySelector('.now'), char = row.querySelector('.pot-char');
      if (now) now.style.left = potSpot(it, it.h) + '%';
      st.className = 'pot-state ' + cls; st.textContent = word; row.style.setProperty('--char', charred(it));
      if (char) char.textContent = charText(it);
      if (!turned) return;
      row.querySelector('.tags').innerHTML = (D.isSpice(it.id) ? flavTags(it) : '') + traitTags(it);
      const likes = row.querySelector('.pot-likes'); if (likes) likes.innerHTML = likeWords(it, air);
    });
  }
  const heatWord = m => m.kind === 'manual_heat' ? _t`每秒 ${m.rate} 焦` : m.kind === 'target_heat' ? _t('可设焦度，自动停') : m.charDelta ? _t`${(m.charDelta > 0 ? '+' : '') + m.charDelta} 焦` : _t('不加焦度');
  const methodPerks = m => [opened(5) && m.cancels && _t('相反特性抵消'), opened(5) && m.pollMult < 1 && _t`污染 -${Math.round((1 - m.pollMult) * 100)}%`, opened(5) && m.pollAdd && _t`污染 +${m.pollAdd}`, m.limitMult > 1 && _t`耐焦 ×${m.limitMult}`, m.setsLiquid && _t('出汤')].filter(Boolean).join(' · ');

  // A technique gives its textures only to what joins the step.
  function texTags(m) {
    if (!opened(3)) return '';
    const pot = inStep().filter(it => !D.isSpice(it.id)), key = t => m.out ? t.toUpperCase() : t;
    if (m.tex === '?') return !pot.length || pot.some(it => D.labGives(it, m).length) ? tag(_t('补一种已知喜欢的口感'), 'yes') : tag(_t('没有已知的口感可补'));
    return [...m.tex].map(t => tag('+' + (m.out ? sideWords(D.TEXTURES[t], '') : sideWords('', D.TEXTURES[t])), pot.some(it => D.knownTaste(it.id).tex.includes(t) && D.texFits(it.id, key(t))) ? 'yes' : '')).join('');
  }

  function setLabView(view) {
    stopHeating(); lab.view = view;
    lab.look = null;
    renderLab();
  }
  function renderLab() {
    const root = $('labRoot');
    if (onPage('menu', 'lab')) pageTop($('tabMenu'), 'lab ' + lab.view);
    if (lab.view === 'result' && !lab.last) lab.view = 'pot';
    ({ pot: renderLabPot, pick: renderLabPick, method: renderLabMethods, serve: renderLabServe, result: renderLabResult })[lab.view](root);
  }
  function renderLabPot(root) {
    const d = wip(), m = labMethod(), hot = !!heatTimer, next = afterStep(), air = airOf(d.pot);
    labFreshNow = freshKey();
    const full = !goesOn(m.id) && d.steps.length >= maxSteps() && !(!opened(4) && d.steps[0] === m.id);
    const act = hot ? _t('停火') : full ? _t('步数用完了') : m.kind === 'manual_heat' ? _t('开火') : m.name;
    const main = mainOf(d), rows = { main: '', side: '', spice: '' };
    d.pot.forEach((it, i) => { if (D.isSpice(it.id)) rows.spice += spiceChip(it, i); else rows[it.id === main ? 'main' : 'side'] += potRow(it, i, next?.[i], air, it.id !== main, hot); });
    const group = (name, html) => html && `<div class="pot-group"><h4>${name}</h4>${html}</div>`;
    root.innerHTML = `
      <div class="lab-stove${hot ? ' hot' : ''}">
        <div class="stove-head"><div>${opened(4) ? stepsHtml(d) : ''}${labGoal() ? `<small class="lab-goal">${labGoal()}</small>` : ''}</div>
          <button class="pill-btn" id="btnLabReset" ${hot || !d.steps.length && !d.pot.length ? 'disabled' : ''}>${_t('重来')}</button></div>
        ${d.pot.length ? `${opened(2) ? group(_t('主材'), rows.main) + group(_t('副材'), rows.side) : group(_t('食材'), rows.main + rows.side)}${group(_t('调味'), rows.spice)}
        <button class="lab-add" id="btnLabAdd" ${hot ? 'disabled' : ''}>${opened(2) ? _t('＋ 再加副材或调味') : _t('＋ 再加食材')}</button>
        <div class="lab-tip">${labTip(d, hot)}</div>`
          : `<button class="pot-empty" id="btnLabAdd">${D.bookPic('u_boil_pot')}<b>${_t('＋ 点这里放食材')}</b><small>${opened(2) ? _t('先放主材，再加副材和调味') : _t('放好食材，就能开火')}</small></button>`}
      </div>
      <div class="lab-dock">
        ${opened(3) ? `<button class="lab-method" id="btnLabMethod" ${hot || !opened(4) && d.steps.length ? 'disabled' : ''}>${wayPic(m.id)}<span><b>${m.name}</b><small>${wayTip(m)} <span class="tags">${texTags(m)}</span></small></span><em>${_t('换手法')} ›</em></button>` : ''}
        ${m.kind === 'target_heat' ? `<div class="lab-target"><input type="range" id="labTarget" min="10" max="500" step="5" value="${lab.target}" aria-label="${_t('加多少焦度')}" /><b id="labTargetTxt">+${lab.target}</b></div>` : ''}
        <div class="lab-keys"><button class="heat-btn fire ${hot ? 'running' : ''}" id="btnLabRun" ${inStep().length && !full ? '' : 'disabled'}>${act}</button>
          <button class="heat-btn serve" id="btnLabServe" ${canServe() && !hot ? '' : 'disabled'}>${_t('出菜')}</button></div>
      </div>`;
    $('btnLabReset').onclick = () => {
      const used = d.pot.reduce((n, it) => n + (it.raw ? 0 : it.n), 0);
      if (used && !tapTwice('lab', _t`已下锅的 ${used} 份食材不会退回。3 秒内再点一次「重来」`)) return;
      state.labDraft = newDraft(); saveState(); renderLab();
    };
    root.querySelectorAll('[data-out]').forEach(b => { b.onclick = () => { d.pot = d.pot.filter(it => !(it.raw && it.id === b.dataset.out)); saveState(); renderLab(); }; });
    root.querySelectorAll('[data-main]').forEach(b => { b.onclick = () => { d.main = b.dataset.main; saveState(); renderLab(); }; });
    root.querySelectorAll('[data-in]').forEach(b => { b.onclick = () => { const it = d.pot[b.dataset.in]; if (it.off) delete it.off; else it.off = true; saveState(); renderLab(); }; });
    $('btnLabAdd').onclick = () => setLabView('pick');
    if ($('btnLabMethod')) $('btnLabMethod').onclick = () => setLabView('method');
    $('btnLabRun').onclick = runMethod;
    $('btnLabServe').onclick = () => setLabView('serve');
    // The slider stays in place while it is dragged; only the forecast follows.
    if ($('labTarget')) $('labTarget').oninput = e => {
      lab.target = Number(e.target.value); $('labTargetTxt').textContent = '+' + lab.target;
      const n = afterStep();
      if (!n) return;
      n.forEach((it, i) => { const g = root.querySelector(`[data-pot="${i}"] .ghost`); if (g) g.style.left = potSpot(it, it.h) + '%'; });
    };
  }

  // ---- Lab: picking food ----
  const CAT_ORDER = ['meat', 'sea', 'plant', 'season', 'junk'];
  // Filters and orders use the traits, flavours and likes on the cards, never what the codex keeps back.
  const isFix = t => !!D.REMOVES[t], letters = words => Object.entries(words);
  const LAB_TRAITS = [['', _t('全部特性')], ['meet', _t('能和锅里抵消')], ['fix', _t('有祛味')], ['bad', _t('带毒、带麻或味重')], ...letters(D.TRAITS)];
  const LAB_TASTES = [['', _t('全部味道')], ['like', _t('合锅里口味')], ...letters(D.FLAVORS).map(([f, w]) => ['f' + f, _t`味道：${w}`]), ...letters(D.TEXTURES).map(([t, w]) => ['t' + t, _t`口感：${w}`])];
  const LAB_COUNTS = [['', _t('全部数量')], ...[2, 5, 10, 50].map(n => [String(n), _t`${n} 份以上`])];
  const LAB_SORTS = [['', _t('默认顺序')], ['count-down', _t('数量多→少')], ['count-up', _t('数量少→多')], ['tier-down', _t('品质高→低')], ['tier-up', _t('品质低→高')],
    ['meet-down', _t('能抵消的在前')], ['like-down', _t('合口味的在前')], ['fix-down', _t('祛味多的在前')], ['bad-down', _t('毒麻味重在前')]];
  // The drop-downs of the pick list, with the choices that have opened.
  const pickFilters = () => [opened(5) && ['trait', LAB_TRAITS, _t('特性')],
    opened(2) && ['taste', opened(3) ? LAB_TASTES : LAB_TASTES.filter(([v]) => v[0] !== 't'), opened(3) ? _t('味道和口感') : _t('味道')], ['least', LAB_COUNTS, _t('数量')],
    ['sort', LAB_SORTS.filter(([v]) => /^(meet|fix|bad)/.test(v) ? opened(5) : !v.startsWith('like') || opened(2)), _t('排序')]].filter(Boolean);
  // The pot and the stock as they were when the list was opened or filtered: the list must not change while the player picks from it.
  const lookNow = () => ({ pot: wip().pot.map(it => ({ ...it })), likes: potLikes('flav'), air: airOf(wip().pot), had: { ...state.vault }, top: new Set(wip().pot.map(it => it.id)) });
  const LAB_SCORE = {
    count: id => lab.look.had[id] ?? state.vault[id] ?? 0,
    tier: id => D.ITEMS[id].tier,
    meet: id => +lab.look.pot.some(it => it.id !== id && D.labOpposed(D.labItem(id), it)),
    like: id => [...D.knownTaste(id).flav].filter(f => D.isSpice(id) ? lab.look.likes.has(f) : D.labMeets(id, lab.look.air)[f]).length,
    fix: id => [...D.tasteOf(id).traits].filter(isFix).length,
    bad: id => [...D.tasteOf(id).traits].filter(t => !isFix(t)).length
  };
  function fitsPick(id) {
    const { trait, taste, least } = labFilter, k = D.knownTaste(id);
    return passes(labFilter, D.ITEMS[id]) && LAB_SCORE.count(id) >= Number(least)
      && (!trait || (LAB_SCORE[trait] ? LAB_SCORE[trait](id) > 0 : k.traits.includes(trait)))
      && (!taste || (taste === 'like' ? LAB_SCORE.like(id) > 0 : (taste[0] === 'f' ? k.flav : k.tex).includes(taste[1])));
  }
  // Seasonings that food in the pot is known to like come first, unless the player chose another order.
  function labPool() {
    const [by, way] = labFilter.sort.split('-'), score = LAB_SCORE[by] || (id => +(D.isSpice(id) && LAB_SCORE.like(id) > 0)), turn = way === 'up' ? -1 : 1;
    return Object.keys(state.vault).filter(id => D.ITEMS[id] && (state.vault[id] > 0 || rawOf(id)) && (opened(2) || !D.isSpice(id)) && fitsPick(id))
      .sort((a, b) => turn * (score(b) - score(a)) || CAT_ORDER.indexOf(D.ITEMS[a].cat) - CAT_ORDER.indexOf(D.ITEMS[b].cat) || D.ITEMS[b].tier - D.ITEMS[a].tier);
  }
  // Seasonings show the flavour they bring, food its known likes. Green: it suits what is in the pot.
  function pickTags(id, likes, air) {
    const k = D.knownTaste(id), spice = D.isSpice(id), meets = D.labMeets(id, air);
    if (!opened(2)) return '';
    return `<span class="tags">${spice ? `<span>${_t('调味')}</span>` : k.flav + (opened(3) ? k.tex : '') ? `<span>${_t('喜欢')}</span>` : ''}${[...k.flav].map(f => tag(D.FLAVORS[f], (spice ? likes.has(f) : meets[f]) ? 'yes' : spice ? 'flav' : '')).join('')}${spice ? '' : texLikes(id)}${traitTags({ id })}</span>`;
  }
  let labShown = '';
  function renderLabPick(root) {
    lab.look ||= lookNow();
    const pool = labPool(), main = mainOf(wip()), raw = byRole(wip()).filter(it => it.raw), tray = $('labTray')?.scrollLeft || 0;
    labShown = pool.join(' ');
    const likes = potLikes('flav'), air = airOf(wip().pot);
    const card = id => {
      const n = rawOf(id)?.n || 0, cooked = wip().pot.reduce((sum, it) => sum + (it.id === id && !it.raw ? it.n : 0), 0);
      return `<button class="pick-card pick-add${n ? ' on' : ''}" data-pick="${id}">${labPic(id)}<span><b>${D.ITEMS[id].name}</b><em data-left="${id}">${_t`余 ${labStock(id)}`}</em>${cooked ? `<em> · ${_t`锅里 ${cooked}`}</em>` : ''}</span>${n ? `<i class="pick-n">${n}</i>` : ''}${pickTags(id, likes, air)}</button>`;
    };
    // What is chosen stands on top, whatever the filter says. A card picked just now also keeps its place below until the list
    // is opened or filtered again, so that a second tap on the same spot takes the same thing.
    const top = [...new Set(byRole(wip()).map(it => it.id))], rest = pool.filter(id => !(top.includes(id) && lab.look.top.has(id)));
    root.innerHTML = `<div class="filter-bar" id="labFilter"></div>
      ${top.length ? `<div class="pool-head">${_t('已选')} <small>${top.length}</small></div><div class="lab-pool" id="labTop">${top.map(card).join('')}</div><div class="pool-head">${_t('全部素材')} <small>${rest.length}</small></div>` : ''}
      <div class="lab-pool" id="labList">${rest.map(card).join('') || `<div class="filter-note">${_t('没有符合筛选的素材')}</div>`}</div>
      <div class="lab-dock"><div class="lab-tray" id="labTray">${raw.map(it => `<button data-less="${it.id}" aria-label="${_t('少放一份')} ${D.ITEMS[it.id].name}">${labPic(it.id, it.n)}${it.id === main ? `<b>${_t('主材')}</b>` : ''}</button>`).join('') || `<span>${!opened(2) ? _t('点一下，放食材') : main ? _t('点一下，加副材或调味') : _t('先选主材，再加副材和调味')}</span>`}</div>
        <button class="heat-btn serve" id="btnPickDone">${_t('放好了')}<small>${opened(2) ? _t`食材 ${pickedFood()}/${D.LAB.maxFood} · 调味不限` : _t`食材 ${pickedFood()}/${D.LAB.maxFood}`}</small></button></div>`;
    $('labTray').scrollLeft = tray;
    const again = () => { lab.look = null; renderLab(); pageTop($('tabMenu')); };
    renderFilter($('labFilter'), labFilter, again, `<div class="pick-keys">${pickFilters()
      .map(([key, list, name]) => PICK.key({ list, value: labFilter[key], name, attr: `data-lab-key="${key}"` })).join('')}</div>`);
    root.querySelectorAll('[data-lab-key]').forEach(b => { b.onchange = () => { labFilter[b.dataset.labKey] = b.value; again(); }; });
    root.querySelectorAll('[data-pick]').forEach(b => { b.onclick = () => pickFood(b.dataset.pick, 1); });
    root.querySelectorAll('[data-less]').forEach(b => { b.onclick = () => pickFood(b.dataset.less, -1); });
    $('btnPickDone').onclick = () => setLabView('pot');
  }
  function pickFood(id, by) {
    const d = wip(), it = rawOf(id), spice = D.isSpice(id);
    if (by > 0) {
      if (labStock(id) <= 0) { toast(_t('该素材仓库余量不足')); return; }
      if (!spice && pickedFood() >= D.LAB.maxFood) { toast(_t`一步最多放 ${D.LAB.maxFood} 份食材`); return; }
      if (it) it.n++; else d.pot.push({ ...D.labItem(id), raw: true });
    } else if (it && --it.n <= 0) d.pot = d.pot.filter(x => x !== it);
    // The chosen ones on top may take another row, or one less: the list under the finger stays where it is.
    const at = () => $('labList')?.getBoundingClientRect().top || 0, was = at();
    saveState(); renderLab();
    $('tabMenu').scrollTop += at() - was;
  }
  // The kitchen uses the same warehouse while the player picks. Only the numbers follow it, unless something new came in.
  function refreshLabStock() {
    if (lab.view !== 'pick') return;
    const known = new Set(labShown.split(' '));
    if (labPool().some(id => !known.has(id))) { renderLab(); return; }
    $('labRoot').querySelectorAll('[data-left]').forEach(e => { const text = _t`余 ${labStock(e.dataset.left)}`; if (e.textContent !== text) e.textContent = text; });
  }

  // ---- Lab: picking a technique ----
  function renderLabMethods(root) {
    const now = labMethod();
    root.innerHTML = `<div class="lab-line"><b>${_t('选手法')}</b><button class="pill-btn" id="btnMethodBack">${_t('返回')}</button></div>
      <div class="lab-ways">${ownMethods().map(m => {
        const lacks = missingStations([m.id]);
        return `<button class="way-card${m.id === now.id ? ' on' : ''}" data-way="${m.id}">${wayPic(m.id)}<span><b>${m.name}</b><small>${heatWord(m)}</small></span><span class="tags">${texTags(m)}</span>${methodPerks(m) && `<small>${methodPerks(m)}</small>`}${lacks.length ? `<small class="lack">${_t`开卖前要摆放：${lacks.join(_t('；'))}`}</small>` : ''}</button>`;
      }).join('')}</div>
      <div class="lab-tip">${_t('在「后厨管理」打造更多厨具，就有更多手法。')}${opened(4) ? '' : `<br>${_t('不生火的手法，学会分步加工后出现。')}`}</div>`;
    $('btnMethodBack').onclick = () => setLabView('pot');
    root.querySelectorAll('[data-way]').forEach(b => { b.onclick = () => { lab.method = b.dataset.way; setLabView('pot'); }; });
  }

  // ---- Lab: serving ----
  const canServe = () => wip().steps.length > 0 && wip().pot.length > 0;
  const isWet = d => d.steps.some(id => D.LAB_METHODS[id].setsLiquid) || d.pot.some(it => D.ITEMS[it.id].isLiquid);
  function autoName(d) {
    const top = byRole(d)[0];
    const food = D.ITEMS[top.id].name, last = d.steps[top.s?.at(-1)], full = last ? D.LAB_METHODS[last].name + '·' + food : food;   // named after what was done to that food
    return plainName(full.length <= 24 ? full : food).slice(0, 24);
  }
  function renderLabServe(root) {
    const d = wip(), wet = isWet(d);
    if (!canServe()) { lab.view = 'pot'; renderLab(); return; }
    const own = Object.keys(state.vault).filter(k => state.vault[k] > 0 && D.isVessel(k)).sort((a, b) => !!D.ITEMS[b].holdsLiquid - !!D.ITEMS[a].holdsLiquid || state.vault[b] - state.vault[a]);
    if (!own.length) own.push('cracked_bowl');
    if (!own.includes(d.vessel)) d.vessel = own[0];
    const holds = !!D.ITEMS[d.vessel].holdsLiquid;
    root.innerHTML = `
      <div class="lab-card">
        <div class="lab-foods">${byRole(d).map(it => labPic(it.id, it.n)).join('')}</div>
        <label class="card-head" for="dishNameInput">${_t('菜名')}</label>
        <input class="lab-input" id="dishNameInput" maxlength="24" placeholder="${autoName(d)}" value="${d.name}" />
        <div class="card-head">${_t('器皿（不消耗）')}</div>
        <div class="vessel-now${wet && !holds ? ' bad' : ''}"><b>${D.ITEMS[d.vessel].name}</b><small>${wet ? holds ? _t('装得住汤，做成汤菜') : _t('装不住汤，会变成干菜') : _t('做成干菜')}</small></div>
        <div class="vessel-pool" id="vesselPool">${own.map(k => `<button class="${d.vessel === k ? 'on' : ''}${wet && !D.ITEMS[k].holdsLiquid ? ' dry' : ''}" aria-pressed="${d.vessel === k}" aria-label="${D.ITEMS[k].name}" data-vid="${k}">${itemIco(D.ITEMS[k])}</button>`).join('')}</div>
      </div>
      <div class="lab-dock"><div class="lab-keys"><button class="heat-btn back" id="btnServeBack">${_t('再加工')}</button><button class="heat-btn serve" id="btnServeDish">${_t('出菜，收进菜单')}</button></div></div>`;
    root.querySelectorAll('[data-vid]').forEach(b => { b.onclick = () => { d.vessel = b.dataset.vid; renderLab(); }; });
    $('dishNameInput').oninput = e => { d.name = plainName(e.target.value); };
    $('btnServeBack').onclick = () => setLabView('pot');
    $('btnServeDish').onclick = plateDish;
  }
  // Keeps what a dish found: [food, letter] pairs that were not known before. Each is written once, and marked new until the codex entry was looked at.
  function noteFinds(list) {
    if (!state.finds || typeof state.finds !== 'object' || Array.isArray(state.finds)) state.finds = {};
    for (const [id, l] of list) {
      const hid = D.hiddenLikes(id), k = hid.f.includes(l) ? 'f' : hid.t.includes(l) ? 't' : '';
      if (!k) continue;
      const r = state.finds[id] ||= {};
      if (typeof r[k] === 'string' && r[k].includes(l)) continue;
      r[k] = (typeof r[k] === 'string' ? r[k] : '') + l; r.n = (typeof r.n === 'string' ? r.n : '') + l;
    }
  }
  function plateDish() {
    const d = wip();
    if (!canServe() || !takeRaw()) return;
    const r = D.evaluateDish(d.pot, d.steps, rulesNow()), vessel = D.ITEMS[d.vessel] ? d.vessel : 'cracked_bowl';
    _t.own?.(plainName(d.name));
    const dish = {
      id: Date.now(), name: plainName(d.name).trim() || autoName(d), isUR: false,
      steps: d.steps.length, reqLevel: D.stepsToLevel(d.steps.length),
      utensils: [...new Set(d.steps.map(id => LAB_UTENSIL[id].name))], methods: d.steps.slice(),
      materials: potMaterials(), cooked: potCooked(),
      vesselId: vessel, vesselName: D.ITEMS[vessel].name,
      isLiquid: !!D.ITEMS[vessel].holdsLiquid && isWet(d),
      edibleStars: r.edibleStars, darkStars: r.darkStars
    };
    lab.fame = fameForNew(dish);
    noteFinds(r.fit.finds);
    state.dishes.unshift(dish);
    state.menu[dish.id] = { active: true, price: D.calcSuggestedPrice(dish.edibleStars, dish.steps, false, dish.materials) };
    state.labDraft = newDraft();
    advanceDailyQuest('cook_dish', 1);
    const at = labStep(), learnt = labLearn(dish), pack = learnt && handOutPack('lab' + learnt);
    cue('cook'); lab.last = { dish, fit: r.fit, almost: r.almost, at }; lab.view = 'result';
    saveState(); updateHUD(); renderLab();
    if (learnt) tellLabStep(learnt, pack);
  }
  // The card of a step of the lab just opened: one line on what is new, and what comes with it.
  function tellLabStep(step, pack) {
    const [name, about] = { 2: [_t('加调味'), _t('加对味道，菜更好吃。')], 3: [_t('手法和口感'), _t('换个手法，口感就变了。')], 4: [_t('分步加工'), _t('一道菜可以分几步做。')], 5: [_t('特性和污染'), _t('有的食材带毒、味重，要想办法去掉。')] }[step];
    cue('upgrade');
    ASK.sure({ only: true, html: true, icon: '🔥', cls: 'opens-card', title: _t`学会了：${name}`, text: `<span class="opens"><span class="opens-group"><b>${about}</b></span>${pack ? packGroup([pack]).map(groupHtml).join('') : ''}</span>`, yes: _t('好的') });
  }
  // What the stars mean, in words.
  const dishWord = d => [_t('正常客人吃不下，换个火候再试'), _t('勉强能吃，还能更好'), _t('味道还行，再调一调'), _t('不错，客人会喜欢'), _t('很拿手的一道菜'), _t('完美！招牌菜就是它'), _t('传说中的 6 星！原来真的有人做得出来')][Math.max(0, Math.min(6, d.edibleStars || 0))] + (d.darkStars > 2 ? _t('。暗黑食客会喜欢') : '');
  // The finished dish as it is served, with a key for another way to lay it out (plating.js). The chosen way is kept with the dish.
  // zoom: the picture is a key that shows it large (price page).
  const plateHtml = (dish, size, zoom = false) => {
    const cv = `<canvas data-plate="${dish.id}" data-size="${size}" style="width:${size}px;height:${size}px" role="img" aria-label="${dish.name}"></canvas>`;
    return `<div class="plate-pic">${zoom ? `<button class="plate-zoom" data-zoom-dish="${dish.id}" aria-label="${_t('放大看')}">${cv}</button>` : cv}<button class="pill-btn" data-replate="${dish.id}">${_t('换一版摆法')}</button></div>`;
  };
  // A recipe is a page of paper with the dish drawn on it in coloured pencil: made from the picture of the served dish, so the page and the plate always agree.
  // size: height of the page. The caller paints it with wirePlates, or paintPages for a card that is about to open.
  const recipePage = (dish, size) => `<span class="recipe-page" style="--s:${size}px"><canvas class="vault-dish" data-sketch data-plate="${dish.id}" data-size="${Math.round(size * .4)}" aria-hidden="true"></canvas></span>`;
  const paintPages = () => setTimeout(() => document.querySelectorAll('.opens-card, .ask-modal, .first-gifts').forEach(box => wirePlates(box)), 0);
  // The large view of one dish picture: painted from the plating source at its own size, not a small picture made bigger.
  let dishView = null;
  function closeDishPic() { dishView?.remove(); dishView = null; }
  function zoomDish(id) {
    const dish = state.dishes.find(d => String(d.id) === id);
    if (dish) showDishPic(dish, dishMethods(dish));
  }
  // Also for a dish of another diner (social.js): its name was written by another player, so it is never put in as HTML.
  function showDishPic(dish, methods) {
    closeDishPic();
    const view = dishView = document.createElement('div');
    view.className = 'dish-pic-view';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-modal', 'true');
    view.setAttribute('aria-label', dish.name);
    view.innerHTML = `<div class="dish-pic-card"><canvas data-plate="${Number(dish.id) || 0}" role="img"></canvas></div><button class="dish-pic-x" aria-label="${_t('关闭')}">✕</button>`;
    view.onclick = closeDishPic;
    $('app').appendChild(view);
    const cv = view.querySelector?.('canvas'), room = Math.min(view.clientWidth || 340, view.clientHeight || 340), size = Math.max(200, Math.min(640, room - 64));
    if (cv) { cv.ariaLabel = dish.name; cv.dataset.size = String(size); cv.style.width = cv.style.height = size + 'px'; }
    window.Plating?.fill(view, () => ({ ...dish, methods }));
    view.querySelector?.('.dish-pic-x')?.focus();
  }
  function wirePlates(root) {
    const find = id => state.dishes.find(d => String(d.id) === id) || D.UR_RECIPES.find(r => r.id === id);
    const draw = el => window.Plating?.fill(el, id => { const d = find(id); return d && { ...d, methods: dishMethods(d) }; });
    draw(root);
    root.querySelectorAll('[data-replate]').forEach(b => { b.onclick = () => { Plating.next(find(b.dataset.replate)); saveState(); draw(b.parentElement); }; });
  }
  // The new finds of a dish, one short line per food: the food, then each flavour or texture it was found to like.
  function findsHtml(finds) {
    const by = new Map();
    for (const [id, l] of finds || []) if (D.ITEMS[id]) by.set(id, [...(by.get(id) || []), D.FLAVORS[l] ? _t`味道：${D.FLAVORS[l]}` : _t`口感：${D.TEXTURES[l]}`]);
    return by.size ? `<ul class="done-finds">${[...by].map(([id, words]) => `<li><b>${D.ITEMS[id].name}</b>${words.map(w => `<span>${w}</span>`).join('')}</li>`).join('')}</ul>` : '';
  }
  function renderLabResult(root) {
    const { dish, fit, almost, at = D.LAB_ALL } = lab.last, lacks = missingStations(dish.methods);
    const lead = Object.keys(dish.materials).find(k => !D.isSpice(k)), roleTag = k => at > 1 && `<em>${D.isSpice(k) ? _t('调味') : k === lead ? _t('主材') : _t('副材')}</em>` || '';
    const fact = (v, k, cls = '') => `<div class="${cls}"><b>${v}</b><small>${k}</small></div>`;
    root.innerHTML = `
      <div class="lab-card lab-done">
        <div class="done-name">${starCorner(dish)}<small>${_t('已收进菜单')}</small><b>${dish.name}</b></div>
        <div class="done-plate">${plateHtml(dish, 220)}<span>${almost ? _t('这道菜，好像还差一口气。') : dishWord(dish)}</span></div>
        <div class="done-facts">${fact(`${priceOf(dish)} ${COIN}`, _t('卖价'))}${at > 1 ? fact(fit.good, _t('合口味'), 'good') + fact(fit.bad, _t('不合口味'), 'bad') + fact(fit.secret, _t('新发现'), 'secret') : ''}</div>
        ${findsHtml(fit.finds)}
        <div class="card-head">${_t('做法')}<small>${_t`需厨艺 Lv.${dish.reqLevel}`}</small></div>
        <div class="done-ways">${dish.methods.map(id => `<span>${wayPic(id)}${D.LAB_METHODS[id].name}</span>`).join('')}</div>
        <div class="card-head">${_t('每份用料')}</div>
        <div class="lab-foods named">${Object.entries(dish.materials).map(([k, n]) => `<div>${labPic(k, n)}<small>${D.ITEMS[k].name}</small>${roleTag(k)}${dish.cooked?.filter(c => c.id === k).map(c => waysOf(c.s, dish.methods)).join('') || ''}</div>`).join('')}</div>
        <div class="card-head">${_t('器皿')}<small>${dish.vesselName + (dish.isLiquid ? _t('（汤菜）') : _t('（干菜）'))}</small></div>
        ${lacks.length ? `<div class="done-lack">${_t`开卖前要摆放：${lacks.join(_t('；'))}`}</div>` : ''}
      </div>
      <div class="lab-dock"><div class="lab-keys"><button class="heat-btn drop" id="btnLabDrop">${_t('遗忘')}</button><button class="heat-btn back" id="btnNewCook">${_t('再做一道')}</button><button class="heat-btn serve" id="btnLabPrice">${_t('去定价')}</button></div></div>`;
    wirePlates(root);
    $('btnLabPrice').onclick = () => { lab.last = null; lab.view = 'pot'; openMenuDish(dish.id); };
    $('btnNewCook').onclick = () => { lab.last = null; setLabView('pot'); };
    $('btnLabDrop').onclick = async () => {
      if (!await ASK.sure({ title: _t`遗忘「${dish.name}」？`, text: _t('遗忘后无法恢复菜谱，用掉的食材也不会退回。'), yes: _t('遗忘'), no: _t('保留'), danger: true })) return;
      if (lab.last?.dish.id !== dish.id) return;
      dropDish(String(dish.id)); setLabView('pot');
    };
  }

