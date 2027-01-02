// Lessons: small tasks for every feature of the game, in three levels, each with a reward.
// They are open to every player at any time and in any order. The main quest of a new player (guide.js) is a line of its own.
// One lesson at a time is shown in the bar above the dock, with the ring on the key to press. The pages use the quest sheet of guide.js.
// app.js counts what was done (noteGuide, state.lessons.n) from the start, so a task may also be done without choosing it first.
(function () {
  'use strict';
  const G = window.RIFT_GAME, Q = window.RIFT_GUIDE?.tools;
  if (!G || !Q) return;
  const { D, COIN } = G, $ = id => document.getElementById(id), S = () => G.state, A = window.RIFT_ADVENTURE;
  const { has, toPage, toScene, leaveWindow, DINER, TRIP, FARM } = Q;
  const n = type => S().lessons.n[type] || 0;

  // ---- Where to press next, on top of those of the main quest. Each gives a function that returns [selector or '', what to do].
  const at = (sel, text) => [sel && has(sel) ? sel : '', text];
  const page = (scene, key, win, tab, winName, tabName, sel, text) => () => toPage(scene, key, win, tab, winName, tabName) || at(sel, text);
  const upgrades = (sel, text) => page('rest', 'btnRest', 'rest', 'upg', _t('运作经营'), _t('餐厅升级'), sel, text);
  const crew = (sel, text) => page('rest', 'btnRest', 'rest', 'crew', _t('运作经营'), _t('人员管理'), sel, text);
  const prices = (sel, text) => page('rest', 'btnMenu', 'menu', 'price', _t('菜单设计'), _t('菜单定价'), sel, text);
  // Before the lab opens, a dish comes from the recipes one has: switched on in the price list.
  const cook = text => () => G.featureOpen('lab') ? page('rest', 'btnMenu', 'menu', 'lab', _t('菜单设计'), _t('菜品实验'), '', text)() : prices(S().dishes.some(d => !S().menu[d.id]?.active) ? '[data-toggle-dish]' : '', _t('把还没卖的菜谱打开，扩建后会有更多'))();
  const tools = (sel, text) => page('rest', 'btnKitchen', 'kitchen', 'tools', _t('后厨管理'), _t('厨具管理'), sel, text);
  const stock = (sel, text) => page('rest', 'btnKitchen', 'kitchen', 'stock', _t('后厨管理'), _t('素材库存'), sel, text);
  const gear = (tab, name, sel, text) => page('trip', 'btnTrip', 'trip', tab, _t('装备属性'), name, sel, text);
  const slots = (sel, text) => page('trip', 'btnCamp', 'skills', 'slots', _t('技能配置'), _t('技能设定'), sel, text);
  const permit = page('trip', 'btnProbTable', 'explore', '', _t('探索执照'), '', '#btnUpExplore:not(:disabled)', _t('经验和金币都够了就点「升级」'));
  const toDiner = () => G.editMode ? leaveWindow() : G.mainMode !== 'rest' ? toScene('btnModeRest', DINER) : leaveWindow();
  const diner = text => () => toDiner() || ['', text];
  // A piece stays selected after a drop and shows its own card; only a ready card of stock is dragged, and the list card is pressed otherwise.
  // One that was picked but not owned is made or bought, before the next card is asked for.
  const build = (tab, name, sel, text) => () => {
    if (!G.editMode) return toDiner() || ['#btnEditLayout', _t('点右下角的「布置」')];
    return tab && !has(`[data-build="${tab}"].active`) ? [`[data-build="${tab}"]`, _t`点「${name}」`] : !tab ? at(sel, text)
      : has('#buildTray .ready') ? ['#buildTray .ready', _t('按住这张卡片，拖进餐厅')] : has('#buildPlace:not(:disabled)') ? ['#buildPlace', _t('点「摆放」')] : has('#buildGet:not(:disabled)') ? ['#buildGet', _t('点这里做一件或买一件')] : at(sel, text);
  };
  const farm = (key, text) => () => G.editMode ? leaveWindow() : G.mainMode !== 'farm' ? toScene('btnFarm', FARM) : at($('farmSheet').hidden ? key : '', text);
  const order = () => {
    const way = toPage('rest', 'btnKitchen', 'kitchen', 'market', _t('后厨管理'), _t('食材市场'));
    if (way) return way;
    if (!has('[data-order-tab="1"].on')) return ['[data-order-tab="1"]', _t('点「指定订货」')];
    return at('[data-order-id]:not(:disabled)', _t('选一样买得起的食材'));
  };
  const bag = (sel, text) => () => G.window === 'bag' ? at(sel, text) : Q.toCruise() || ['#btnBag', _t('点「收纳」')];
  const portal = (kind, text) => () => Q.toCruise() || (G.radar ? has('.echo-' + kind) ? has(`#btnExploreHole[data-kind="${kind}"]:not(:disabled)`) ? ['#btnExploreHole', _t('点「开过去」')] : ['.echo-' + kind, _t('就是这道回音')] : ['#mainScanPad', _t('点「扫描」。没有出现就再扫一次')] : has('.portal-' + kind) ? at(has(`#btnExploreHole[data-kind="${kind}"]:not(:disabled)`) ? '#btnExploreHole' : '.portal-' + kind, text) : ['#mainScanPad', _t('点「扫描」。没有出现就再扫一次')]);
  const toChest = portal('chest', _t('把金色裂隙转到中间，再点进去'));
  const codex = (sel, text) => () => G.editMode ? leaveWindow() : G.mainMode !== 'codex' ? toScene('btnCodex', _t('图鉴')) : at(sel, text);
  const hub = (sel, text) => () => { const go = Q.toBoss(); return go[0] === '.raid-keys' ? at(sel, text) : go; };
  const raid = text => hub('.raid-keys', text);
  // The keys are there for everybody. Without an account they open a page that leads to Google and back (social.js).
  const social = (sel, text) => has('#joinGo') ? ['#joinGo', _t('先登录 Google')] : toDiner() || at(sel, text);
  const toDuel = text => () => social('#btnDuel', text);
  const stroll = text => () => G.visiting ? ['', text] : social('#btnStroll', _t('点左下角的「逛街」'));
  const craft = () => gear('make', _t('装备制作'), has('[data-craft]:not(:disabled)') ? '[data-craft]:not(:disabled)' : has('.store-tile[data-new]:not(.dim)') ? '.store-tile[data-new]:not(.dim)' : '[data-new]', has('[data-craft]:not(:disabled)') ? _t('点「制作」') : _t('选一件材料够的装备。缺的杂物可以去巡航找，或订货'))();
  const wear = () => { const way = Q.toGear(); return /data-(new|craft)/.test(way[0]) ? craft() : way; };
  // Two skills in the slots first, then a fight.
  const els = ids => new Set(ids.map(id => A.SKILLS[id]?.el).filter(Boolean)).size;
  const react = () => els(Object.keys(S().adv.tree).filter(id => S().adv.tree[id] > 0)) < 2 ? Q.toSkill()
    : els(S().adv.skills.flatMap(k => k.ids)) < 2 ? slots(has('[data-put]') ? '' : '[data-slotpick]', _t('先装上两种不同属性的技能'))() : raid(_t('进「练习」，让两种属性的技能都发动'))();

  // ---- What the save tells by itself.
  const mine = () => S().dishes.filter(d => !d.isUR);   // cooked by the player, not found as a recipe
  const stars = k => Math.max(0, ...mine().map(d => d[k] || 0)), some = fit => mine().some(fit) ? 1 : 0;
  const onSale = () => S().dishes.filter(d => S().menu[d.id]?.active).length;
  // What runs out first can only be told for food that the menu uses, in a list that is sorted by it and hides nothing.
  const firstOut = () => {
    if (!onSale()) return (S().dishes.length ? prices('[data-toggle-dish]', _t('先让 1 道菜开卖，才知道哪样先用完')) : cook(_t('先做出 1 道菜，出菜后会自动加进菜单')))();
    const way = stock('', '')();
    if (way[0] || way[1]) return way;
    if (has('.drop-list')) return ['', _t('选「最快用完」')];
    if (has('[data-stock-key="sort"]') && $('restStockPane').querySelector('[data-stock-key="sort"]').value !== 'soon') return ['[data-stock-key="sort"]', _t('点这里，选「最快用完」')];
    return has('.stock-list .stock-row:first-child em:not(.off)') ? ['.stock-list .stock-row:first-child [data-stock]', _t('点开第一项，看看还够用多久')] : ['', _t('筛选都选「全部」，第一项就是最先用完的')];
  };
  const foods = d => Object.keys(d.materials || {}).filter(id => D.ITEMS[id] && !D.isSpice(id)).length;
  const tables = () => S().layout.filter(f => D.FURNITURE.find(x => x.id === f.id)?.cat === 'table').length;
  // A piece that stands on a rug now (rugs are the floor's bottom layer, D.isRug).
  const onRug = () => S().layout.some(n => !D.isRug(n) && S().layout.some(r => D.isRug(r) && D.floorCells(n).some(([x, y]) => D.covers(r, x, y)))) ? 1 : 0;
  const kinds = () => S().discoveredItems.filter(id => D.ITEMS[id] && !id.endsWith('__up') && !D.ITEMS[id].curio).length;
  const pots = () => S().unlockedUtensils.filter(id => D.UTENSILS.some(u => u.id === id && !u.starter)).length;
  const GRADES = ['C', 'B', 'A', 'S', 'SS', 'SSS'];
  const rated = grade => Object.values(S().bestGrades || {}).some(g => GRADES.indexOf(g) >= GRADES.indexOf(grade)) ? 1 : 0;
  const beaten = grade => A.BOSSES.some(b => A.bossBeaten(S().bestTimes, b.key, grade)) ? 1 : 0;
  const learned = () => Object.entries(S().adv.tree || {}).filter(([id, x]) => x > 0 && !['torch', 'hands'].includes(id)).length;   // these two are there from the start
  const worn = () => Object.keys(S().adv.equip || {}).length;

  // ---- The lessons: id, title, how to, what counts, how many, where to press next. The ids of the topics are those of help.js.
  // art: a picture of guide.js. pack: materials on top when the third level is finished.
  const LEVELS = [{ name: _t('入门'), gold: 40, energy: 1 }, { name: _t('进阶'), gold: 80, energy: 1 }, { name: _t('精通'), gold: 160, energy: 2 }];
  const TOPICS = [
    { id: 'diner', title: _t('餐厅'), art: 'guest', pack: { monster_loin: 3, glow_spore_cap: 3 }, levels: [[
      ['talk', _t('和店里的人说话'), _t('点一点客人、员工或街上的路人，他们会回应。'), () => n('talk'), 1, diner(_t('点一个店里或街上的人'))],
      ['serve', _t('招待 5 位客人'), _t('客人会自己进门、点菜、付钱。菜单上要有做得出的菜。'), () => n('serve_customer'), 5, diner(_t('客人正在过来，看看店里'))],
      ['name', _t('给餐馆起个名字'), _t('点餐厅画面左上方的招牌，写上名字。'), () => S().dinerName ? 1 : 0, 1, () => toDiner() || ['#dinerSign', _t('点招牌，写上名字')]]
    ], [
      ['named', _t('挂着招牌招待 30 位客人'), _t('先给餐馆起个名字，之后来的客人才算。'), () => n('serve_named'), 30, () => toDiner() || (S().dinerName ? ['', _t('餐厅会自己营业，去忙别的也行')] : ['#dinerSign', _t('点招牌，写上名字')])],
      ['story', _t('听人把话说完'), _t('气泡右下角有「下一步」，就是还没说完。点气泡接着听。'), () => n('talk_next'), 2, diner(_t('点一个人，再点气泡里的「下一步」'))],
      ['perfect', _t('让 1 位客人样样满意'), _t('等得短、菜好吃，又是客人想吃的，这位客人就完全满意，评分更高。'), () => n('perfect'), 1, diner(_t('菜的星级越高、等得越短，越容易做到'))]
    ], [
      ['serve2', _t('招待 60 位客人'), _t('多摆桌子、多请人，客人就不用等。'), () => n('serve_customer'), 60, diner(_t('餐厅会自己营业，去忙别的也行'))],
      ['fame', _t('名声达到 100'), _t('名声越高，客人越多。名声像餐厅评分，看最近 300 位客人。'), () => S().rep, 100, diner(_t('让菜的星级更高，名声涨得更快'))],
      ['known', _t('让招牌出名：名声达到 300'), _t('餐馆要有名字才算。'), () => S().dinerName ? S().rep : 0, 300, () => toDiner() || (S().dinerName ? ['', _t('让菜的星级更高，名声涨得更快')] : ['#dinerSign', _t('点招牌，写上名字')])]
    ]] },
    { id: 'manage', title: _t('运作经营'), art: 'hire', pack: { rust_plate: 4, scrap_wire: 4 }, levels: [[
      ['hire', _t('聘请 1 位员工'), _t('厨师做菜，服务员端菜和收拾桌子。先请厨师。'), () => S().staff.length, 1, Q.toHire],
      ['shift', _t('改一次员工的班次'), _t('可以排早班和晚班。两班都排会很累。'), () => n('shift'), 1, () => S().staff.length ? crew('[data-s-morn]', _t('点一位员工的早班或晚班'))() : Q.toHire()]
    ], [
      ['both', _t('厨师和服务员都有'), _t('厨师加快出菜，服务员加快上菜。'), () => ['chef', 'waiter'].filter(r => S().staff.some(x => x.role === r)).length, 2, Q.toHire],
      ['chef', _t('厨艺升到 Lv.3'), _t('厨艺越高，能做步数更多的菜。'), () => S().upgrades.chef, 3, upgrades('[data-upg="chef"]', _t('升级厨艺'))]
    ], [
      ['crew', _t('同时有 4 位员工'), _t('日薪每小时付一次，先看收入够不够。'), () => S().staff.length, 4, Q.toHire],
      ['floor', _t('扩建 2 次店面'), _t('店面变大，才放得下更多桌子和炉灶。'), () => S().floor, 2, upgrades('#btnExpand', _t('点「扩建」'))]
    ]] },
    { id: 'menu', title: _t('菜单定价'), art: 'upgrade', pack: { ash_salt: 6, rad_chili: 4 }, levels: [[
      ['price', _t('改一次菜价'), _t('点一道菜，在价格格里输入新的价钱。点「设为最高」就回到最高价。'), () => n('price'), 1, () => prices(has('[data-price-dish]') ? '[data-price-dish]' : '', _t('点一道菜，在价格格里输入新的价钱'))()],
      ['pause', _t('暂停或恢复一道菜'), _t('缺食材或赚得少的菜，可以先停卖。'), () => n('menu_toggle'), 1, prices('[data-toggle-dish]', _t('点菜旁边的「贩卖中」'))]
    ], [
      ['three', _t('同时卖 3 道菜'), _t('菜单越丰富，客人越容易点到想吃的。'), onSale, 3, cook(_t('多做几道菜，出菜后会自动加进菜单'))],
      ['close', _t('试一次「缺料自动停业」'), _t('打开后，没有菜可做时就不接客，没人空着肚子走，评分不受影响。'), () => n('autoclose'), 1, prices('#btnAutoClose', _t('点「缺料自动停业」旁边的键'))],
      ['rename', _t('给自己研发的菜改名'), _t('出菜以后也能改。收藏菜谱和在别家学来的菜不能改。'), () => n('rename_dish'), 1, prices('[data-rename-dish]', _t('选一道自己研发的菜，点菜名旁边的「改名」'))]
    ], [
      ['six', _t('同时卖 6 道菜'), _t('有厨师时，卖着的菜会自动买材料。'), onSale, 6, cook(_t('多做几道菜，出菜后会自动加进菜单'))],
      ['earn', _t('卖菜赚 3000 金币'), _t('菜的星级越高，卖价上限越高。'), () => n('earn_gold'), 3000, diner(_t('餐厅会自己营业，去忙别的也行'))]
    ]] },
    { id: 'lab', title: _t('菜品实验'), art: 'soup', pack: { titan_bone: 2, velvet_ear: 2, mutant_squid: 2 }, levels: [[
      ['cook', _t('做出 1 道菜'), _t('放食材，开火，变成「香熟」就停火，再点「出菜」。'), () => n('cook_dish'), 1, cook(_t('放食材，点「开火」，「香熟」时停火，再出菜'))],
      ['two', _t('做一道有两样食材的菜'), _t('先放的是主材，后放的是副材。难熟的先下锅。调味不算。'), () => some(d => foods(d) > 1), 1, cook(_t('放两样食材，一起做熟再出菜'))]
    ], [
      ['ways', _t('一道菜用两种手法'), _t('点「换手法」，一道菜最多做 8 步。手法会改变外层或里层的口感。'), () => some(d => new Set(d.methods || []).size > 1), 1, cook(_t('做完一步，点「换手法」再做一步'))],
      ['star3', _t('做出 3 颗橘子的菜'), _t('越接近食材最好吃的焦度，合上的「喜欢」越多，星级越高。'), () => stars('edibleStars'), 3, cook(_t('换个停火的时间再试，食材旁有它的「喜欢」'))]
    ], [
      ['star5', _t('做出 5 颗橘子的菜'), _t('每样食材都要刚好，再合上 3 样「喜欢」。熟得不一样快时，用「放一旁」分开处理。'), () => stars('edibleStars'), 5, cook(_t('换个停火的时间再试，食材旁有它的「喜欢」'))],
      ['dark3', _t('做出 3 颗骷髅的菜'), _t('暗黑星级来自污染。暗黑食客专门来吃这种菜。'), () => stars('darkStars'), 3, cook(_t('用污染高的食材，不要去掉它的毒和腥'))]
    ]] },
    { id: 'workshop', title: _t('后厨管理'), art: 'pot', pack: { pot_bottom: 3, copper_coil: 3 }, levels: [[
      ['pot', _t('打造 1 样厨具'), _t('每样厨具都带来新手法。点「可打造」只看材料够的。'), pots, 1, tools('[data-make]:not(:disabled)', _t('材料够了就点「打造」，缺的可以在「食材市场」订'))],
      ['buy', _t('补 1 次食材'), _t('「食材市场」每小时换一批，也可以按菜谱一次买齐。'), () => n('recipe_buy'), 1, Q.toBuy],
      ['look', _t('查看 1 样素材的库存'), _t('「素材库存」写着每样还有几份、多久会用完。点开就看得到去哪里找。'), () => n('stock_look'), 1, Q.toStock]
    ], [
      ['batch', _t('等厨师进一次货'), _t('有厨师时，每 10 分钟到一批货。中途快没料，厨师会喊出来，自己出门买。'), () => n('shop_batch'), 1, () => S().staff.some(x => x.role === 'chef') ? toPage('rest', 'btnKitchen', 'kitchen', 'market', _t('后厨管理'), _t('食材市场')) || ['', _t('这里写着下次进货的时间')] : Q.toHire()],
      ['order', _t('用一次「指定订货」'), _t('想要什么就订什么。订得越多越贵，每小时恢复原价。'), () => n('order_food'), 1, order],
      ['find', _t('筛选或排序 1 次库存'), _t('可以按类别、等级筛选，也可以只看快用完的。点上面的分类也算。'), () => n('stock_sort'), 1, stock('[data-stock-cat]', _t('点一个分类，只看那一类'))],
      ['pots', _t('打造 3 样厨具'), _t('厨具也会解锁战斗技能。'), pots, 3, tools('[data-make]:not(:disabled)', _t('材料够了就点「打造」'))]
    ], [
      ['full', _t('查看最先用完的食材'), _t('在「素材库存」按「最快用完」排序，点开第一项。厨师会补的食材排在后面。'), () => n('stock_first') || (S().lessons.n.stock_min >= 60 ? 1 : 0), 1, firstOut],
      ['pots2', _t('打造 6 样厨具'), _t('有些手法要先摆出对应的炉灶，才能卖那种菜。'), pots, 6, tools('[data-make]:not(:disabled)', _t('材料够了就点「打造」'))]
    ]] },
    { id: 'decorate', title: _t('布置餐厅'), art: 'table', pack: { char_wood: 6, rust_plate: 4 }, levels: [[
      ['move', _t('移动一件家具'), _t('长按店里的家具就能拖动。'), () => n('move'), 1, build('', '', '', _t('长按一件家具，拖到别的格子'))],
      ['turn', _t('把一件家具转向'), _t('点一下家具，再点「转向」。'), () => n('turn'), 1, build('', '', '#buildKeys:not([hidden]) #draftTurn:not([hidden])', _t('点一件家具，再点「转向」'))],
      ['zoom', _t('放大或缩小一次画面'), _t('布置时，双指张开或捏合。用电脑时滚动鼠标滚轮。'), () => n('zoom'), 1, build('', '', '', _t('在餐厅画面上张开双指，或滚动滚轮'))]
    ], [
      ['closeup', _t('放大后摆好一件家具'), _t('放大了，格子更好对准。拖到画面边上，画面会跟着走。'), () => n('zoom_move'), 1, build('', '', '', _t('先放大画面，再长按一件家具，拖到别的格子'))],
      ['place', _t('添 1 件新家具'), _t('选一件家具，点「制作」，再点「摆放」，把卡片拖进餐厅。有库存的，直接按住列表里的卡片拖进去。'), () => n('place_furniture'), 1, build('table', _t('餐桌'), '#buildBody [data-card]:not(:disabled)', _t('点一件材料够的家具'))],
      ['style', _t('换一次墙面、地面或门面'), _t('「墙与地」和「门面」里有免费的颜色可以换。'), () => n('restyle'), 1, build('front', _t('门面'), '[data-fcolor]:not(.on)', _t('点一个颜色，换掉大门的漆'))],
      ['rug', _t('在地毯上摆 1 件家具'), _t('「地毯」里的地毯铺在地上，桌子、炉灶和摆设都能压在上面。'), onRug, 1, () => (S().layout.some(D.isRug)
        ? build('', '', '', _t('长按一件家具，拖到地毯上')) : build('rug', _t('地毯'), '#buildBody [data-card]:not(:disabled)', _t('选一张材料够的地毯，铺进餐厅')))()]
    ], [
      ['tables', _t('店里摆 5 张餐桌'), _t('桌子越多，同时用餐的客人越多。要留走道。'), tables, 5, build('table', _t('餐桌'), '#buildBody [data-card]:not(:disabled)', _t('摆桌子，放不下时先扩建店面'))],
      ['hang', _t('摆 1 件挂饰或店外摆设'), _t('挂饰在「墙饰」，店外摆设在「摆设」。店外摆设能招来更多客人。'), () => n('hang') + n('outdoor'), 1, () => build(has('[data-build="wall"].active') ? 'wall' : 'decor', _t('摆设'), has('[data-build="wall"].active') ? '#buildBody [data-card]:not(:disabled)' : D.OUTDOOR_ITEMS.map(x => `#buildBody [data-card="${x.id}"]:not(:disabled)`).join(), _t('选一件挂饰，或标着「招客」的店外摆设'))()],
      ['dark', _t('摆 1 件暗黑招客摆设'), _t('带「暗黑客」的摆设能提高暗黑食客上门率，但会加快客人耐心消耗。'), () => n('place_dark'), 1, build('decor', _t('摆设'), '#buildBody [data-card]:not(:disabled)', _t('选一件带「暗黑客」的摆设放进餐厅'))]
    ]] },
    { id: 'farm', title: _t('培育工厂'), art: 'reap', pack: { scrap_wire: 6, copper_coil: 3, old_battery: 2 }, levels: [[
      ['plant', _t('种下 2 批作物'), _t('点空地，选一样食材。土豆、豆芽、小银鱼和午餐肉只要 15 秒。'), () => n('plant'), 2, () => Q.toSow('rust_potato')],
      ['reap', _t('收获 3 次'), _t('熟了不会枯萎。收获直接进仓库。'), () => n('harvest'), 3, Q.toReap]
    ], [
      ['swap', _t('完成 1 张交换订单'), _t('用养料换种不出来的零件。'), () => n('swap'), 1, Q.toSwap],
      ['tier', _t('种一次 III 级食材'), _t('工厂 Lv.2 开放。要 1 份样本，或 3 份同类的 II 级食材。'), () => n('plant_tier') >= 2 ? 1 : 0, 1, () => S().farmLv > 1 ? farm('.plot.fallow', _t('点空地，选一样 III 级食材'))() : Q.toFarmUp()],
      ['helper', _t('请 1 位帮手'), _t('工厂 Lv.2 开放。帮手自动收获、再种，离开游戏也会做。'), () => S().farmHelpers, 1, () => S().farmLv > 1 ? Q.toHelper() : Q.toFarmUp()]
    ], [
      ['make', _t('用加工坊做 1 次'), _t('加工坊把 III 级食材做成 IV 级以上。工厂 Lv.2 起，先到「设备扩建」盖好它。'), () => n('make'), 1, () => S().farmLv < 2 ? Q.toFarmUp() : farm(S().farmHalls ? '[id^="make"]' : '#farmHalls', S().farmHalls ? _t('点空着的机器') : _t('点「设备扩建」，先盖加工坊'))()],
      ['level', _t('工厂升到 Lv.3'), _t('等级越高，长得越快，能种的越稀有。'), () => S().farmLv, 3, Q.toFarmUp]
    ]] },
    { id: 'map', title: _t('首领挑战'), art: 'boss', pack: { titan_bone: 2, crystal_crab: 3 }, levels: [[
      ['drill', _t('练习 1 场首领战'), _t('练习不花传送能源，也没有战利品，适合先认战环。'), () => n('practice'), 1, hub('#raidTry', _t('点「练习」'))],
      ['boss', _t('挑战 1 次首领'), _t('花 1 点传送能源。打输也能按打掉的血量拿到一部分。'), () => n('boss'), 1, raid(_t('选「简单」，再点「挑战」'))]
    ], [
      ['easy', _t('打赢一位「简单」首领'), _t('五位首领各掉一类素材，先挑缺的打。'), () => beaten(0), 1, raid(_t('穿好装备，再点「挑战」'))],
      ['rateA', _t('拿到 A 级评级'), _t('打得快、连击高、少按空，评级就高，掉得也多。'), () => rated('A'), 1, raid(_t('先练习几次，再点「挑战」'))]
    ], [
      ['normal', _t('打赢一位「普通」首领'), _t('普通最好掉到 IV 级。左右滑动卡片换难度。'), () => beaten(1), 1, raid(_t('左右滑动卡片，换成「普通」'))],
      ['rateS', _t('拿到 S 级评级'), _t('S 级以上才会掉装备。'), () => rated('S'), 1, raid(_t('先练习几次，再点「挑战」'))]
    ]] },
    { id: 'fight', title: _t('战斗打法'), art: 'win', pack: { rad_chili: 4, glow_spore_cap: 4 }, levels: [[
      ['combo', _t('连击达到 8'), _t('指针转到彩色区时按「左击」或「右击」。按空会断连击。练习也算。'), () => n('combo'), 8, raid(_t('进「练习」，连续按中 8 次'))]
    ], [
      ['break', _t('触发 1 次破防'), _t('按中会累积破防蓄力。满了就快速连点，六下可以回一颗心并得到护盾。'), () => n('break'), 1, raid(_t('进「练习」，按中到蓄力满'))],
      ['skill', _t('让技能发动 5 次'), _t('格子里的技能满足条件就自动放出来。'), () => n('skill_fire'), 5, raid(_t('带着技能进「练习」'))]
    ], [
      ['combo2', _t('连击达到 20'), _t('按亮心所在的那一侧，伤害更高。左右交替会再加一击。'), () => n('combo'), 20, raid(_t('进「练习」，连续按中 20 次'))],
      ['react', _t('触发 1 次属性反应'), _t('热、冷、油、电，两种碰在一起就会反应。例如热加油是爆燃。'), () => n('react'), 1, react]
    ]] },
    { id: 'ar', title: _t('巡航探索'), art: 'catch', pack: { crystal_crab: 3, mutant_squid: 2 }, levels: [[
      ['scan', _t('扫描 3 次'), G.radar ? _t('先选想找哪一类，扫到它的机会更大。') : _t('不开相机也能玩。画面的颜色会影响扫到哪一类。'), () => n('explore_scan'), 3, () => Q.toCruise() || ['#mainScanPad', _t('点「扫描」，找附近的次元洞')]],
      ['catch', _t('抓到 3 份素材'), _t('指针转到亮色区时按「抓住！」，抓到后快速连点会得到更多。'), () => n('capture'), 3, Q.toCatch]
    ], [
      ['ruin', _t('进入 1 次遗迹'), G.radar ? _t('紫色的回音是遗迹，里面有搜索、垂钓、撬锁和战斗。走到一半也可以收队。') : _t('🏛️ 是遗迹，里面有搜索、垂钓、撬锁和战斗。走到一半也可以收队。'), () => n('ruin'), 1, portal('ruin', _t('把 🏛️ 转到中间，再点「进入遗迹」'))],
      ['permit', _t('探索执照升到 Lv.2'), _t('探索经验满了，花金币升级，能找到更好的素材。'), () => S().exploreLv, 2, permit]
    ], [
      ['catch2', _t('抓到 20 份素材'), _t('越稀有的素材越难按中。'), () => n('capture'), 20, Q.toHaul],
      ['permit3', _t('探索执照升到 Lv.3'), _t('点 Lv.1 到 Lv.5，可以先看每一级的概率。'), () => S().exploreLv, 3, permit]
    ]] },
    { id: 'chest', title: _t('裂隙宝箱'), art: 'chest', pack: { old_battery: 2, titan_bone: 2, velvet_ear: 2 }, levels: [[
      ['open', _t('打开 1 个宝箱'), G.radar ? _t('金色的回音是宝箱，按中 3 次就打开。开出宝箱怪也算。') : _t('金色裂隙里是宝箱，按中 3 次就打开。开出宝箱怪也算。'), () => n('chest_open'), 1, toChest]
    ], [
      ['core', _t('一个宝箱按中 2 次亮心'), _t('亮心在目标正中间，很细。指针走得慢，等它转到再按。'), () => n('chest_core'), 2, toChest],
      ['open2', _t('打开 5 个宝箱'), _t('连续五次没有宝箱，下次扫描必有。'), () => n('chest_open'), 5, toChest]
    ], [
      ['sharp', _t('达成 1 次全精准'), _t('三次都按在亮心里，中途没有按空，就能连点多拿素材。'), () => n('chest_sharp'), 1, toChest]
    ]] },
    { id: 'storage', title: _t('收纳与传送'), art: 'home', pack: { broken_glass: 4, scrap_wire: 4 }, levels: [[
      ['send', _t('传送 1 次'), _t('把箱子里的东西全部送回仓库，花 2 点传送能源。'), () => n('teleport'), 1, Q.toHome],
      ['sort', _t('自动整理 1 次'), _t('整理后空出更多格子。长按物品也能自己拖。'), () => n('sort'), 1, bag('#btnAutoSort', _t('箱子里有东西时，点「自动整理」'))]
    ], [
      ['haul', _t('一次传送 20 件'), _t('传送的花费不看数量，多抓一些再送更省。'), () => n('haul'), 20, Q.toHaul]
    ], [
      ['wide', _t('把箱子加宽 2 列'), _t('越大的东西占越多格。箱子越宽，一趟带得越多。'), () => S().bagCols - 8, 2, bag('#btnAddCol', _t('点「加 1 列」'))]
    ]] },
    { id: 'trader', title: _t('次元旅商'), art: 'stock', pack: { old_battery: 2, copper_coil: 3 }, levels: [[
      ['meet', _t('向旅商买 1 样东西'), G.radar ? _t('橙色的回音是旅商。他偶尔也会走进餐厅，只等 15 秒。') : _t('巡航时找 🧳。旅商偶尔也会走进餐厅，只等 15 秒。'), () => n('trader_buy'), 1, portal('merchant', _t('把 🧳 转到中间，再点「进店交易」'))]
    ], [
      ['sell', _t('卖 1 样东西给旅商'), _t('收纳箱里用不到的素材可以换金币。'), () => n('trader_sell'), 1, portal('merchant', _t('箱子里带着素材，再点「进店交易」'))]
    ], [
      ['deals', _t('和旅商交易 5 次'), _t('旅商等级越高，货越多。离开后这批货就没了。'), () => n('trade_merchant'), 5, portal('merchant', _t('把 🧳 转到中间，再点「进店交易」'))]
    ]] },
    { id: 'gear', title: _t('装备与技能'), art: 'gear', pack: { pot_bottom: 3, rust_plate: 4, copper_coil: 2 }, levels: [[
      ['wear', _t('穿上 1 件装备'), _t('点一个部位，选一件，再点「装备」。'), worn, 1, wear],
      ['learn', _t('学会 1 个技能'), _t('战斗每升 1 级给 5 点技能点。学错了可以免费重置。'), learned, 1, Q.toSkill]
    ], [
      ['craft', _t('制作 1 件装备'), _t('在「装备制作」用杂物制作。'), () => n('craft'), 1, craft],
      ['trigger', _t('换一次技能的触发条件'), _t('条件越难，技能的威力越大。'), () => n('trigger'), 1, () => slots(has('[data-on]') ? '[data-on]' : '[data-trigger]', _t('点格子上面的条件，选另一个'))()],
      ['salvage', _t('拆解 1 件装备'), _t('用不上的装备拆掉，拿回材料。'), () => n('salvage'), 1, () => gear('store', _t('装备仓库'), has('[data-salvage]') ? '[data-salvage]' : '[data-own]', _t('选一件多余的装备，点「拆解」'))()]
    ], [
      ['full', _t('同时穿 5 件装备'), _t('一共有 10 个部位，每件都会加属性。'), worn, 5, wear],
      ['preset', _t('记录 1 套装备预设'), _t('记下整套，之后一点就换上。'), () => (S().adv.presets || []).length, 1, gear('gear', _t('装备配置'), '#btnSavePreset', _t('在「装备预设」点保存'))]
    ]] },
    { id: 'codex', title: _t('图鉴'), art: 'haul', pack: { glow_spore_cap: 3, velvet_ear: 2 }, levels: [[
      ['open', _t('查看 1 样东西'), _t('点开就能看说明、用途和获得方法。'), () => n('codex_open'), 1, codex('[data-entry]', _t('点一样东西'))],
      ['find', _t('搜索 1 次'), _t('输入名字的一部分就行。'), () => n('codex_search'), 1, codex('#codexSearch', _t('点搜索栏，输入一个字'))]
    ], [
      ['kinds', _t('发现 30 种素材'), _t('探索、首领、旅商和培育都能找到新素材。'), kinds, 30, codex('', _t('去别处找新素材，这里会自动记下'))]
    ], [
      ['kinds2', _t('发现 60 种素材'), _t('还没发现的显示为「未发现」。'), kinds, 60, codex('', _t('去别处找新素材，这里会自动记下'))]
    ]] },
    { id: 'daily', title: _t('每日'), art: 'daily', pack: { blue_corn: 8, deer_mushroom: 8 }, levels: [[
      ['one', _t('领 1 次每日奖励'), _t('每天有 4 个任务，平常玩就会完成。没领的过了当天就换掉。'), () => n('daily'), 1, Q.toDaily]
    ], [
      ['four', _t('一共领 4 次每日奖励'), _t('不用同一天领完。'), () => n('daily'), 4, Q.toDaily]
    ], [
      ['twelve', _t('一共领 12 次每日奖励'), _t('每日奖励也会补传送能源。'), () => n('daily'), 12, Q.toDaily]
    ]] },
    { id: 'social', title: _t('逛街与好友'), art: 'done0', pack: { monster_loin: 3, crystal_crab: 3 }, levels: [[
      ['look', _t('换一次老板造型'), _t('点左上角的头像，再点「更换造型」。'), () => n('look'), 1, () => G.editMode ? leaveWindow() : ['#btnMe', _t('点左上角的头像，再点「更换造型」')]],
      ['visit', _t('参观 1 家别人的餐厅'), _t('要先登录 Google。'), () => n('visit'), 1, stroll(_t('你已经在别人的店里'))]
    ], [
      ['eat', _t('在别人的店点 1 道菜'), _t('每家店每天最多点 3 次。吃得够多，有机会学会那道菜。'), () => n('visit_order'), 1, stroll(_t('打开这家店的菜单，点一道菜'))],
      ['review', _t('写 1 次评价'), _t('点完菜就能写，店主会在「信息」里收到。'), () => n('review'), 1, stroll(_t('点一道菜，再写评价'))]
    ], [
      ['friend', _t('加 1 位好友'), _t('输入对方的 ID，或逛街时向店主申请。'), () => S().social?.friends?.length || 0, 1, () => social('#btnFriends', _t('点左下角的「好友」'))]
    ]] },
    // Practice counts for the cuts, so only three of them need another player.
    { id: 'duel', title: _t('踢馆'), art: 'duel', pack: { crystal_crab: 3, copper_coil: 3 }, levels: [[
      ['try', _t('练习 1 场踢馆'), _t('一步步教你出刀和丢豆腐。不算次数，名声不变。要先登录 Google。'), () => n('duel_try'), 1, toDuel(_t('点「踢馆」，再点「练习」'))],
      ['cut', _t('一刀切到 60 分'), _t('越接近切成两半，分越高。练习也算。'), () => n('duel_cut'), 60, toDuel(_t('点「踢馆」，再点「练习」'))]
    ], [
      ['go', _t('正式踢馆 1 次'), _t('选一家店，押上名声，每天 3 次。双方的名声都要在 30 以上。'), () => n('duel_go'), 1, toDuel(_t('点「踢馆」，选一家可以踢的店'))],
      ['set', _t('亲手设一次守馆'), _t('9 刀和 9 块豆腐，不想全部自己来，就点「随机补完」。随时可以改回自动。'), () => n('duel_set'), 1, toDuel(_t('点「踢馆」，再点「亲手设」'))]
    ], [
      ['cut2', _t('一刀切到 90 分'), _t('自动守馆常把豆腐丢在边上，别总是切正中间。练习也算。'), () => n('duel_cut'), 90, toDuel(_t('点「踢馆」，再点「练习」'))],
      ['win', _t('正式踢馆赢 2 次'), _t('平分算对方守住。'), () => n('duel_win'), 2, toDuel(_t('点「踢馆」，选一家可以踢的店'))]
    ]] },
    { id: 'event', title: _t('每周活动'), art: 'done2', pack: { titan_bone: 2, old_battery: 2 }, levels: [[
      ['try', _t('练习 1 场活动首领'), _t('活动首领打不死，比 2 分钟内的总伤害。练习不限次数。'), () => n('event_try'), 1, hub('#raidEvent', _t('点最上面的活动卡，再点「练习」'))]
    ], [
      ['go', _t('正式挑战 1 次活动首领'), _t('每天 3 次，取本周最高一场。'), () => n('event'), 1, hub('#raidEvent', _t('点最上面的活动卡，再点「挑战」'))]
    ], [
      ['go6', _t('正式挑战 6 次活动首领'), _t('每周六中午结算，按最高一档和名次发奖励，再换新的首领。'), () => n('event'), 6, hub('#raidEvent', _t('点最上面的活动卡，再点「挑战」'))]
    ]] }
  ];
  const ALL = [];
  for (const t of TOPICS) t.levels = t.levels.map((list, lv) => list.map(([id, title, how, count, goal, next]) => {
    const task = { id: t.id + '.' + id, topic: t, lv, title, how, count, goal, next, gold: LEVELS[lv].gold };
    ALL.push(task);
    return task;
  }));
  const byId = Object.fromEntries(ALL.map(t => [t.id, t])), topicOf = Object.fromEntries(TOPICS.map(t => [t.id, t]));

  // A lesson of a feature that is still closed (app.js, featureOpen) waits: it has no key that leads in, nothing to claim and no bar. A topic or one task of it.
  const FEATURE_OF = { social: 'friends', duel: 'duel', event: 'event', 'farm.make': 'shop', menu: 'kitchen', 'menu.rename': 'lab', lab: 'lab', workshop: 'kitchen', farm: 'farm',
    'workshop.pot': 'lab', 'workshop.pots': 'lab', 'workshop.pots2': 'lab', 'workshop.batch': 'staff', 'manage.hire': 'staff', 'manage.shift': 'staff', 'manage.both': 'staff', 'manage.crew': 'staff',
    ...Object.fromEntries(['map', 'fight', 'ar', 'chest', 'storage', 'trader', 'gear', 'codex', 'daily'].map(id => [id, 'trip'])) };
  // The pages do not show it at all. A task may need its own feature besides that of its topic.
  const featureOf = t => [FEATURE_OF[t.id], FEATURE_OF[t.topic?.id]].find(f => f && G.featureOpen?.(f) === false);
  // A lab task waits for the step of the lab that it needs (D.LAB_STEPS).
  const LAB_AT = { 'lab.star3': 2, 'lab.ways': 4, 'lab.star5': 4, 'lab.dark3': 5 };
  const early = t => (G.labStep?.() ?? D.LAB_ALL) < (LAB_AT[t.id] || 0), closed = t => !!featureOf(t) || early(t);
  const need = t => featureOf(t) ? G.featureNeed(featureOf(t)) : _t('做菜实验学到这一步后开放');
  const got = t => S().lessons.got.includes(t.id), reached = t => t.count() >= t.goal, ready = t => !got(t) && reached(t) && !closed(t);
  const shownTasks = () => ALL.filter(t => got(t) || !closed(t));
  const tasks = topic => topic.levels.flat(), full = list => list.every(got), taken = list => list.filter(got).length;
  const current = () => { const t = byId[S().lessons.on]; return t && !got(t) ? t : null; };

  // ---- Rewards. The last task of a level also pays the level: energy, and after the third the materials of the topic.
  const levelGift = (topic, lv) => ({ gold: 0, energy: LEVELS[lv].energy, ...(lv === LEVELS.length - 1 ? { items: topic.pack } : {}) });
  function pay(t) {
    const mine = S().lessons, gifts = [{ gold: t.gold }];
    mine.got.push(t.id);
    if (mine.on === t.id) delete mine.on;
    if (full(t.topic.levels[t.lv])) gifts.push(levelGift(t.topic, t.lv));
    gifts.forEach(Q.give);
    return gifts;
  }
  const paid = () => { G.cue('coin'); G.touch(); G.save(); G.hud(); };
  // Everything that is ready in one go. The page stays (the hub, or the topic it was pressed on) and lists the sum of it.
  function claimAll(topic = null) {
    const list = (topic ? tasks(topic) : ALL).filter(ready);
    if (!list.length) return;
    const sum = { gold: 0, energy: 0, items: {} };
    for (const g of list.flatMap(pay)) {
      sum.gold += g.gold; sum.energy += g.energy || 0;
      for (const [id, k] of Object.entries(g.items || {})) sum.items[id] = (sum.items[id] || 0) + k;
    }
    paid();
    const news = _t`领取了 ${list.length} 项奖励` + `<span class="lesson-sum"><b>${COIN}+${D.money(sum.gold)}</b>${giftLine(sum)}</span>`;
    if (topic) openTopic(topic.id, news); else openHub(news, 'lessons');
  }
  function claim(t) {
    if (!t || !ready(t)) return;
    const list = t.topic.levels[t.lv];
    pay(t); paid();
    // The page is drawn again, but the row that was claimed stays where it was on screen: no jump back to the top.
    const box = $('guideBody'), row = () => box.querySelector(`[data-row="${t.id}"]`), was = $('guideModal').classList.contains('open') ? row()?.getBoundingClientRect().top : undefined;   // claimed from the bar: the closed page has no place to keep
    const news = full(list) ? _t`「${LEVELS[t.lv].name}」全部完成，奖励都收下了` : _t`收下 ${t.gold} 金币`;
    openTopic(t.topic.id, news);
    if (was !== undefined && row()) { box.scrollTop += row().getBoundingClientRect().top - was; G.toast('✓ ' + news); }   // the line on top is out of sight
  }
  function start(t) {
    if (closed(t)) return void G.toast(need(t));
    if (ready(t)) return claim(t);
    S().lessons.on = t.id; G.quests?.drop(); G.save();
    $('accountModal').classList.remove('open');
    window.RIFT_HELP?.close();
    Q.close();
  }
  function stop() { delete S().lessons.on; G.save(); Q.close(); }

  // ---- Pages
  function rowOf(t) {
    const done = got(t), ok = ready(t), on = current() === t;
    const part = !done && !ok && t.goal > 1 ? ` <small>${Math.max(0, Math.min(t.goal, Math.floor(t.count())))}/${t.goal}</small>` : '';
    const key = done ? `<span>✓ ${_t('已领取')}</span>` : `<button class="pill-btn ${ok ? 'ok' : 'amber'}" data-lesson="${t.id}">${ok ? _t('领取') : on ? _t('继续') : _t('去做')}</button>`;
    return `<li class="${done ? 'done' : on ? 'now' : ''}" data-row="${t.id}"><div><b>${t.title}${part}</b><p>${t.how}</p></div><div class="lesson-pay"><em>${COIN}${t.gold}</em>${key}</div></li>`;
  }
  const giftLine = g => (g.energy && G.featureOpen?.('trip') !== false ? `<b><i class="coin energy"></i>+${g.energy}</b>` : '') + Object.entries(g.items || {}).map(([id, k]) => `<span>${G.itemIco(D.ITEMS[id])}${D.ITEMS[id].name} ×${k}</span>`).join('');
  const allKey = k => _t`一键领取 ${k} 项奖励`;
  function levelLine(topic, lv) {
    const more = giftLine(levelGift(topic, lv));
    return !more ? '' : `<p class="lesson-bonus ${full(topic.levels[lv]) ? 'done' : ''}"><span>${_t('全部完成再送')}</span>${more}</p>`;
  }
  function openTopic(id, news = '') {
    const topic = topicOf[id];
    if (!topic) return openHub('', 'lessons');
    if (closed(topic)) return void G.toast(need(topic));
    const list = tasks(topic).filter(t => !closed(t)), later = tasks(topic).length - list.length, many = list.filter(ready).length, on = current(), next = list.find(ready) || (on?.topic === topic ? on : list.find(t => !got(t)));
    Q.sheet(topic.art, _t`教程任务 · 已完成 ${taken(list)}/${list.length}`, topic.title, (news ? `<div class="lesson-news">✓ ${news}</div>` : '')
      + topic.levels.map((tier, lv) => tier.every(closed) ? '' : `<section class="lesson-level"><h3><span>${LEVELS[lv].name}</span><small>${taken(tier)}/${tier.length}</small></h3><ul>${tier.filter(t => !closed(t)).map(rowOf).join('')}</ul>${levelLine(topic, lv)}</section>`).join('') + (later ? `<p class="exp-note">${topic.id === 'lab' ? _t`做菜实验学到新东西后，这里还会多 ${later} 项。` : _t`餐厅升级后，这里还会多 ${later} 项。`}</p>` : ''),
      many > 1 ? allKey(many) : next ? ready(next) ? _t`领取「${next.title}」` : _t`去做「${next.title}」` : _t('看别的功能'), many > 1 ? () => claimAll(topic) : next ? () => start(next) : () => openHub('', 'lessons'), on ? _t('先不做任务') : _t('关上'), () => openHub('', 'lessons'), on ? stop : Q.close);
    $('guideBody').querySelectorAll('[data-lesson]').forEach(b => { b.onclick = () => start(byId[b.dataset.lesson]); });
  }
  function cardOf(t) {
    const list = tasks(t), pay = list.some(ready);
    return `<button class="lesson-card ${full(list) ? 'over' : ''} ${pay ? 'pay' : ''}" data-lessons="${t.id}">${Q.mini(t.art)}<span><b>${t.title}</b><small>${pay ? _t('可以领奖') : full(list) ? _t('全部完成') : `${taken(list)}/${list.length}`}</small></span><i aria-hidden="true">${t.levels.map(x => `<u class="${full(x) ? 'on' : ''}"></u>`).join('')}</i></button>`;
  }
  // The task page: 主线 · 委托 · 教程. With no tab asked for, it opens on the one with something new, else on the one seen last.
  let hubTab = 'main';
  function openHub(news = '', tab = '') {
    const many = ALL.filter(ready).length, on = current(), quests = G.quests;
    const trips = G.featureOpen?.('trip') !== false, here = TOPICS.filter(t => !closed(t));   // cruise quests come with the cruise
    hubTab = tab || (quests?.news ? 'quest' : many ? 'lessons' : window.RIFT_STORY?.unread().length ? 'main' : hubTab);
    if (hubTab === 'quest' && !trips) hubTab = 'main';
    const tabs = `<div class="subtabs">${[['main', _t('故事')], ['quest', _t('委托')], ['lessons', _t('教程')]].filter(([id]) => id !== 'quest' || trips).map(([id, label]) => `<button class="subtab-btn ${id === hubTab ? 'active' : ''}" data-qtab="${id}">${label}</button>`).join('')}</div>`;
    const body = hubTab === 'main' ? window.RIFT_GUIDE.row() || `<p class="exp-note">${_t('主线任务都完成了。')}</p>`
      : hubTab === 'quest' ? quests?.page() || ''
      : `<p class="lesson-intro">${_t('每个功能一套，分三级，想先学哪个都行。做到了就能领奖。')}</p><div class="lesson-grid">${here.map(cardOf).join('')}</div>${here.length < TOPICS.length ? `<p class="exp-note">${_t('餐厅升级后，会有更多功能的教程。')}</p>` : ''}`;
    const claim = hubTab === 'lessons' && many;
    const hubArt = hubTab === 'main' ? 'last' : hubTab === 'quest' ? 'quest' : 'floor';
    Q.sheet(hubArt, hubTab === 'lessons' ? _t`已完成 ${taken(shownTasks())}/${shownTasks().length}` : '', _t('任务'), tabs + (news ? `<div class="lesson-news">✓ ${news}</div>` : '') + body,
      claim ? allKey(many) : on && hubTab === 'lessons' ? _t`继续「${on.title}」` : _t('继续营业'), claim ? () => claimAll() : Q.close, claim ? _t('关上') : '', null, Q.close);
    const box = $('guideBody');
    box.querySelectorAll('[data-qtab]').forEach(b => { b.onclick = () => openHub('', b.dataset.qtab); });
    if ($('questRow')) $('questRow').onclick = () => window.RIFT_GUIDE.openList();
    box.querySelectorAll('[data-lessons]').forEach(b => { b.onclick = () => openTopic(b.dataset.lessons); });
    box.querySelectorAll('[data-qtrack]').forEach(b => { b.onclick = () => { const at = box.scrollTop; quests.pick(b.dataset.qtrack); openHub('', 'quest'); box.scrollTop = at; }; });
    box.querySelectorAll('[data-qread]').forEach(b => { b.onclick = () => {
      const id = b.dataset.qread, head = quests.header ? quests.header(id) : 'quest';
      const goText = quests.goLabel ? quests.goLabel(id) : '';
      const small = quests.header ? '' : (quests.status ? quests.status(id) : _t('已帮过'));
      if (goText) Q.sheet(head, small, quests.title(id), quests.record(id), goText, () => { Q.close(); quests.go?.(id); }, _t('返回'), null, () => openHub('', 'quest'));
      else Q.sheet(head, small, quests.title(id), quests.record(id), _t('返回'), () => openHub('', 'quest'), '', null, Q.close);
    }; });
    box.querySelectorAll('[data-qvisit]').forEach(b => { b.onclick = () => { Q.close(); quests.summon?.(b.dataset.qvisit); }; });
    if (hubTab === 'quest') quests?.seen();
  }

  // For the "?" pages: the tasks of that feature. For the daily page and Settings: a row that is always there.
  function helpKey(id) {
    const t = topicOf[id], list = t ? tasks(t).filter(x => got(x) || !closed(x)) : shownTasks();
    if (t && closed(t)) return null;
    return { text: t ? _t`这个功能的教程任务 ${taken(list)}/${list.length}` : _t`全部教程任务 ${taken(list)}/${list.length}`, pay: list.some(ready), open: () => openTopic(id) };
  }
  const row = () => `<button class="quest-row lesson-row" id="lessonRow"><span><b>${_t('教程任务')}</b><small>${ALL.some(ready) ? _t('有奖励可以领') : _t('每个功能一套，分三级，都有奖励')}</small></span><i>${taken(shownTasks())}/${shownTasks().length} ›</i></button>`;
  $('btnLessons').onclick = () => openHub();
  window.RIFT_LESSONS = { current, reached, claim, claimAll, openHub, openTopic, helpKey, row, get ready() { return ALL.some(ready); }, _test: { TOPICS, ALL, LEVELS, start, stop, closed } };
})();
