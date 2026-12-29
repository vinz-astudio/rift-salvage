// The story of the diner (餐厅故事): told as cards, a painted picture on top and a few lines under it, one tap for each line.
// A scene waits for its moment (a new game, a finished set of the main quest, a floor, a recipe) and plays once, when the scene is calm.
// Several waiting play one after another in script order. guide.js asks busy(), so no card, talk or bar of the quest comes in between.
// state.story = { seen: [ids read], held: [ids a save from before the story had reached: only in the list], old: not sorted yet }.
(function () {
  'use strict';
  const G = window.RIFT_GAME, Q = window.RIFT_GUIDE;
  if (!G || !Q) return;
  const { D } = G, $ = id => document.getElementById(id), S = () => G.state, has = sel => document.querySelector(sel);

  // ---- The script. Who speaks: '' the narrator (no name), a, y, m, o, c, k below. Each picture is ./art/story/<name>.webp (3:2, 720 x 480).
  const WHO = { a: _t('阿禾'), y: _t('你'), m: _t('商人'), o: _t('老人'), c: _t('信使'), k: _t('老厨师') };
  const level = () => S().floor + 1, floor = n => Object.assign(() => level() >= n, { lv: n }), upTo = n => _t`扩建到 ${n} 级`;
  const done = ch => () => Q.over(ch), learned = id => Object.assign(() => S().urUnlocked.includes(id), { dish: id }), found = _t('找到某一道奇珍菜');
  const SCENES = [
    { id: 'open', title: _t('他没开成的店'), when: _t('故事的开头'), reach: () => true, pics: [
      ['rumor', [['', _t('世界崩坏以后，干净的食物越来越少，会做饭的人变得比黄金还珍贵。')],
        ['', _t('高墙里的贵族派出士兵，把各个村子的厨师都抓走，只准他们给贵族做饭。')],
        ['', _t('听说有一位冒险者路过一个村子，正好看见士兵带走一位厨师，只留下她的孩子。')],
        ['', _t('大家都说，他就是看了那一幕才下定决心，要让每个人都能吃上一顿好饭。')]]],
      ['road', [['', _t('这位冒险者是废土上最强的一个。没有人知道他的名字，大家就叫他「无名冒险者」。')],
        ['', _t('他本来不会做饭，就从头开始学。可是废土上的东西哪些能吃，从来没有人知道。')],
        ['', _t('他只好每一样都自己先尝。中了毒就记下来，提醒后面的人不要吃。')]]],
      ['pages', [['', _t('他用一辈子的时间，把能吃的做法写成一本食谱，一共一百零八道。')],
        ['', _t('他还找到一间旧餐厅，想在那里开店，让每个路过的人都能坐下来吃饭。')],
        ['', _t('可是他中过太多次毒，身体早就坏了。开张前的一个晚上，他睡着以后，没有再醒来。')],
        ['', _t('消息传开，大家都来抢那本食谱。本子被撕成一页一页，散到废土各处，店也一直没有开。')]]],
      ['offer', [['a', _t('你好，我叫阿禾，是研究种地的。他还在的时候，我答应过帮他种菜。')],
        ['a', _t('你前几天捡到的这间旧餐厅，就是他当年没有开成的那一间。')],
        ['a', _t('我会种地，可是完全不会做饭。所以我一直在找一个愿意当厨师的人。')],
        ['a', _t('土地和种子由我来出，你来做菜，我们一起把这间店开起来，好吗？')]]]] },
    { id: 'diner', title: _t('空盘子'), when: _t('完成主线任务「餐厅经营」'), reach: done(1), pics: [
      ['plates', [['a', _t('你看，今天端出去的盘子，全部都是空着回来的，连酱汁都没有剩下。')],
        ['a', _t('他以前跟我说过，客人把盘子吃空，比付多少金币都让他高兴。')],
        ['y', _t('你这么喜欢这间店，怎么不自己也学着做一道菜？')],
        ['a', _t('我试过一次，只是想煮一锅水。结果我忘了时间，水烧干了，连锅底都烧糊了。')]]]] },
    { id: 'trip', title: _t('先舔一下'), when: _t('完成主线任务「废土探险」'), reach: done(2), pics: [
      ['lick', [['a', _t('你跟首领打架的时候，我一直躲在箱子后面。我太害怕了，只好数数，数到了三百多。')],
        ['a', _t('他以前也是这样，打赢以后先不休息，马上去看附近有什么东西可以吃。')],
        ['a', _t('找到没见过的东西，他会先舔一下。要是舌头麻了，就在本子上写「有毒」。')],
        ['a', _t('你千万不要学他。哪些有毒，他都替我们试过了，你看图鉴就知道。')]]]] },
    { id: 'farm', title: _t('发芽'), when: _t('完成主线任务「培育工厂」'), reach: done(3), pics: [
      ['sprout', [['a', _t('你快来看，种子真的发芽了！我就说过，这片土地还能种出东西来。')],
        ['a', _t('以前他到处去找食材，我就留在家里试种子。我试了很多年，一直没有成功。')],
        ['a', _t('如果我早一点种出干净的菜，他就不用吃那么多有毒的东西，也许现在还在。')],
        ['a', _t('所以这一次我会好好种。你需要什么食材就告诉我，不要自己去冒险试毒。')]]]] },
    { id: 'f3', title: _t('满街都是店'), when: upTo(3), reach: floor(3), pics: [
      ['street', [['a', _t('你有没有发现，这条街上又多了几间新开的餐厅？')],
        ['a', _t('那些老板以前都是冒险者。是我一个一个去找他们，劝他们改行当厨师的。')],
        ['y', _t('冒险者习惯了打打杀杀，他们怎么会愿意留下来做饭？')],
        ['a', _t('我答应帮他们开垦土地。有了自己的菜地，就不用每天拿命去换吃的。')],
        ['a', _t('最难劝的那一位，我劝了三年。他连巨兽都不怕，却很怕炉子里的火。')]]]] },
    { id: 'f5', title: _t('抄来的食谱'), when: upTo(5), reach: floor(5), pics: [
      ['copies', [['', _t('一位商人走进店里，神秘地打开大衣，里面塞满了发黄的旧纸。')],
        ['m', _t('这是最强冒险者亲手写的食谱！全世界只有这一张，便宜卖给你！')],
        ['y', _t('可是隔壁那间店的墙上，也贴着一张一模一样的。')],
        ['m', _t('……好吧，这是抄的。当年大家抢到一页，就抄很多份拿去卖，我也是跟别人买的。')],
        ['m', _t('所以现在到处都找得到他的食谱，每一间餐厅都有机会把一百零八道收齐。')],
        ['a', _t('这样很好啊。他写食谱，本来就是想让所有人都能吃到好吃的东西。')]]]] },
    { id: 'f7', title: _t('先喝一口'), when: upTo(7), reach: floor(7), pics: [
      ['elder', [['', _t('一位老人点了一碗汤。汤端上来以后，他没有喝，先低头闻了很久。')],
        ['o', _t('我年轻的时候，跟那位无名冒险者一起赶过路。每天晚上都是他煮饭给大家吃。')],
        ['o', _t('每次煮好，他都不准我们动，一定要自己先喝一口，等一会儿没事，才分给我们。')],
        ['o', _t('我问他为什么。他说，万一有毒，只倒下他一个人就够了。')],
        ['o', _t('所以我们吃到的每一碗，都是安全的。你这碗汤的味道，让我想起了他。')]]]] },
    { id: 'f9', title: _t('还给他的店'), when: upTo(9), reach: floor(9), pics: [
      ['return', [['', _t('过了一阵子，那位老人又来了。这一次，他手里拿着一把旧锅铲。')],
        ['o', _t('上次有件事我没敢说。他走了以后，大家都跑来抢他的东西，我也抢了。')],
        ['o', _t('食谱被撕成很多页，每个人手上只有一点点，谁也做不出完整的菜。')],
        ['o', _t('其实大家都后悔，可是谁也不好意思第一个拿出来还，就这样拖了二十年。')],
        ['o', _t('这把锅铲是他每天用的。现在店终于开了，我想把它还给这间店。')]]]] },
    { id: 'f11', title: _t('有人敲门'), when: upTo(11), reach: floor(11), pics: [
      ['seeds', [['a', _t('今天早上有个年轻人来敲门，问我可不可以分一些种子给他。')],
        ['a', _t('他说在你这里吃过饭以后，也想自己种菜，做给家里的人吃。')],
        ['a', _t('以前都是我抱着种子到处求人，求他们拿回去种。这是第一次有人自己来要。')],
        ['y', _t('真替你高兴。不过，你帽子上怎么又多长了一棵小苗？')],
        ['a', _t('可能是种子掉进去了。你不要拔，就让它住在那里吧。')]]]] },
    { id: 'f13', title: _t('高墙里的信'), when: upTo(13), reach: floor(13), pics: [
      ['letter', [['c', _t('你好，我从高墙那边来。墙里有一位厨师，偷偷托我带一封信给你。')],
        ['c', _t('信上说，墙里什么食材都有，可是贵族吃完就走，从来没有人跟他们说一声好吃。')],
        ['c', _t('他们听说墙外有人开了餐厅，想知道这件事是不是真的。')],
        ['a', _t('他们一定很想出来看看。我们回信写什么好呢？')],
        ['y', _t('把今天的菜单寄给他们吧，再写上一句：随时欢迎你们来吃饭。')],
        ['', _t('信使把菜单小心地折好，放进大衣最里面的口袋，骑着车往高墙去了。')]]]] },
    { id: 'f15', title: _t('还没画的圈'), when: upTo(15), reach: floor(15), pics: [
      ['circles', [['a', _t('我整理他的笔记本，在最后面找到一张单子，标题是「我还没找到的食材」。')],
        ['a', _t('每找到一样，他就在旁边画一个红圈。可是还有好几样，一直是空着的。')],
        ['a', _t('我拿你的收获对了一下，里面有几样，他找了一辈子都没找到，你却找到了！')],
        ['a', _t('我已经替你把圈画上去了。剩下的那些，我们以后一起慢慢找吧。')]]]] },
    { id: 'f19', title: _t('水没有糊'), when: upTo(19), reach: floor(19), pics: [
      ['water', [['', _t('这天下午客人不多，阿禾一个人站在炉子前面，盯着一口锅看了很久。')],
        ['a', _t('水开了！你快来看，这次水没有烧干，锅也没有糊！')],
        ['y', _t('恭喜你，终于学会煮水了。接下来想学什么？')],
        ['a', _t('我想学煮蛋。你放心，我会一直看着，绝对不会走开。')],
        ['', _t('她真的一直看着，却忘了关火。那天晚上，全店的人都在吃煮得很硬的蛋。')]]]] },
    { id: 'f23', title: _t('放假的厨师'), when: upTo(23), reach: floor(23), pics: [
      ['dayoff', [['', _t('店里来了三位客人。他们坐下以后没有看菜单，先一直看着厨房里的炉子。')],
        ['k', _t('我们是高墙里的厨师。大家吵了很久，贵族才答应让我们每个月放一天假。')],
        ['k', _t('你们寄来的那张菜单，我们贴在厨房墙上，每个人都说，放假一定要来吃一次。')],
        ['k', _t('教我做饭的师傅，也是从墙外被抓来的。她每天晚上收工以后，都会炒一碗蛋炒饭。')],
        ['k', _t('她把饭放在窗边，说是留给儿子的，怕他哪一天找来了，肚子会饿。')],
        ['a', _t('蛋炒饭？无名冒险者也常常炒，可是总说味道不对。请问，你师傅的食谱还在吗？')]]]] },
    { id: 'f26', title: _t('妈妈的蛋炒饭'), when: upTo(26), reach: floor(26), gift: 'ur_rice', pics: [
      ['halves', [['', _t('餐厅完成了最后一次扩建。那位老厨师又来了，这次带着半张很旧的纸。')],
        ['k', _t('我回去找了很久，才在师傅的围裙里找到这个。可惜只有半张。')],
        ['a', _t('等一下，无名冒险者的笔记本里，也一直夹着半张纸！')],
        ['', _t('两张纸拼在一起，边缘完全吻合。这是一道完整的食谱，叫「妈妈的蛋炒饭」。')],
        ['k', _t('师傅说过，被带走那天，她把食谱撕成两半，另一半塞进了儿子的手里。')],
        ['a', _t('那么，一直拿着另一半的无名冒险者，就是她的儿子……')]]],
      ['taken', [['', _t('原来大家的传说只说对了一半。那一天，他并不是刚好路过的冒险者。')],
        ['', _t('他就是那个被留下来的孩子，手里还端着妈妈刚刚炒好的蛋炒饭。')]]],
      ['mom', [['', _t('他长大以后当冒险者，是为了找妈妈。他学做饭，是想再吃一次那碗饭。')],
        ['a', _t('他从来没有亲口告诉我。他只说，自己炒的饭，味道总是差一点点。')],
        ['', _t('妈妈那半张的最后写着：「最重要的一步，是炒给你喜欢的人，看着他吃完。」')]]],
      ['full', [['', _t('那天晚上，你照着完整的食谱炒了一大锅蛋炒饭，请所有人一起来吃。')],
        ['', _t('墙里的厨师和士兵，墙外的老人和商人，第一次坐在同一张桌子旁边。')],
        ['a', _t('他以前跟我说过，想开一间谁都可以进来吃饭的店。我想，就是这个样子。')],
        ['a', _t('不过他的食谱还没有找齐呢。明天开始，你还愿意继续找吗？')],
        ['y', _t('当然愿意。明天一早，我们继续开店。')]]]] },
    { id: 'all', title: _t('空白的一页'), when: _t`收齐 ${D.COLLECTION.length} 道菜谱`, reach: () => D.COLLECTION.every(r => S().urUnlocked.includes(r.id)), pics: [
      ['blank', [['a', _t('我数了三遍，真的是一百零八道。他写过的食谱，你全部找齐了！')],
        ['', _t('你把笔记本翻到最后，发现还有第一百零九页，上面什么菜都没有写。')],
        ['', _t('只有页角留着一行小字：「下一道菜，由找到这本食谱的人来写。」')],
        ['a', _t('我以前看到这一页，还以为他是忘了写。原来他是特意留给你的。')],
        ['a', _t('所以，把你自己想出来的菜写上去吧。以后的人，也会照着你的食谱做菜。')]]]] },
    { id: 'r_lobster', title: _t('宴席的菜单'), when: found, reach: learned('ur_04'), pics: [
      ['menu', [['', _t('这道菜写在一张很旧的菜单背面。菜单是高墙里的贵族办宴席时用的。')],
        ['', _t('听说无名冒险者曾经一个人翻过高墙，在贵族的厨房里到处找人。')],
        ['', _t('可惜厨房里已经没有人了。他盯着这张菜单上的字看了很久，把它折好带走了。')],
        ['', _t('菜单最下面有一行小字：「如果你看到这个，要记得好好吃饭。」不知道是写给谁的。')]]]] },
    { id: 'r_soup', title: _t('没喝到'), when: found, reach: learned('ur_03'), pics: [
      ['snow', [['', _t('有一年冬天下大雪，无名冒险者躲进一间小屋，里面已经挤满了又冷又饿的人。')],
        ['', _t('他把身上所有的食材都放进锅里。那是他第一次煮出一锅完全没有毒的汤。')],
        ['', _t('他很高兴，给屋里每个人都盛了一碗，叫大家不要客气，多喝一点。')],
        ['', _t('等轮到他自己的时候，锅里已经一滴都不剩了。')],
        ['', _t('那天他在本子上写着：「这锅汤成功了！大家都说好喝。可惜我自己没有喝到。」')]]]] },
    { id: 'r_cure', title: _t('给下一个人'), when: found, reach: learned('ur_30'), pics: [
      ['cure', [['', _t('这一页的字写得歪歪斜斜，看得出来，他写的时候手一直在发抖。')],
        ['', _t('上面写着：「这锅汤能解大部分的毒。我用不上了，留给下一个试菜的人。」')],
        ['a', _t('这是他写的最后一道菜。写完的时候，他已经没有力气站起来煮了。')],
        ['a', _t('以后你要试没吃过的东西，一定先喝一碗这个汤。答应我，好不好？')]]]] },
    { id: 'r_cake', title: _t('等到开张那天'), when: found, reach: learned('ur_cake'), pics: [
      ['cake', [['', _t('你在旧餐厅的柜子里，找到一个盖得很紧的盒子，里面放着一块蛋糕。')],
        ['', _t('盒子上贴着他的字条：「这可能是旧世界最后一块蛋糕，等餐厅开张那天，大家一起吃。」')],
        ['a', _t('上面还插着一根蜡烛，从来没有点过。不知道本来是要给谁过生日的。')],
        ['a', _t('那我们就当作是这间餐厅的生日吧。你来许愿，我来切蛋糕。')]]]] }
  ];
  // The set of the main quest that each of the first scenes belongs to (index = set, the opening has none).
  const SET_ID = ['', 'diner', 'trip', 'farm'];

  // ---- What is read, what waits.
  const tale = () => S().story ||= { seen: [] };
  function seen(id) { return tale().seen.includes(id); }
  // Plays by itself: reached and not read. What a save from before the story had reached waits in the list, except what has a gift in it.
  const wants = s => s.reach() && !seen(s.id) && (!(tale().held || []).includes(s.id) || !!s.gift);
  const unread = () => SCENES.filter(s => s.reach() && !seen(s.id)).map(s => s.id);
  // A save from before the story: only the opening plays. Everything its progress has reached is in the list, unread.
  function settle() {
    const st = tale();
    if (!st.old) return;
    delete st.old;
    const held = SCENES.filter(s => s.id !== 'open' && s.reach() && !seen(s.id)).map(s => s.id);
    if (held.length) st.held = held;
    G.save();
  }
  // Two saves put together: what was read on either side stays read.
  function merge(a, b) {
    const list = (x, k) => Array.isArray(x?.[k]) ? x[k].filter(v => typeof v === 'string') : [];
    const read = [...new Set([...list(a, 'seen'), ...list(b, 'seen')])], held = [...new Set([...list(a, 'held'), ...list(b, 'held')])].filter(id => !read.includes(id));
    return { seen: read, ...(held.length ? { held } : {}), ...(a?.old || b?.old ? { old: true } : {}) };
  }

  // ---- The scene is calm: the diner, the expedition or the factory, and nothing else open that the player has to answer first.
  const lit = sel => [...document.querySelectorAll(sel)].some(x => x.offsetParent);
  // Nothing on the screen that the player has to answer first. A scene that is due (see below) asks no more than this: it covers a page or the camera.
  const clear = () => !document.hidden && $('coverScreen').classList.contains('hidden') && !G.fighting && !G.visiting && !G.editMode
    && $('awayCard').hidden && $('advCard').hidden && $('farmSheet').hidden && $('duelStage').hidden && $('traderCall').hidden && $('guideTalk').hidden
    && !has('.merchant-modal.open') && !has('.ask-modal.open') && !lit('.loot-card');
  const calm = () => clear() && ['rest', 'hub', 'map', 'farm'].includes(G.mainMode) && !G.window;

  // ---- The card. One scene is on it at a time: cur = { s: scene, p: picture, i: line, then: what comes after }.
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const url = name => `./art/story/${name}.webp`;
  let cur = null;
  const thens = {};   // a closing card of the quest that waits for a scene to be told first
  const box = document.createElement('div');
  box.id = 'storyModal'; box.className = 'merchant-modal story-modal';
  box.innerHTML = `<div class="merchant-sheet story-sheet" role="dialog" aria-labelledby="storyTitle"><span id="storyTitle" hidden></span><div class="story-pic" id="storyPic" aria-hidden="true"></div>`
    + `<div class="story-text" id="storyText"><div class="story-past" id="storyPast"></div><div class="story-who" id="storyWho"></div><p class="story-line" id="storyLine"></p></div>`
    + `<button class="craft-btn" id="storyNext"></button><div class="guide-keys story-keys"><button class="text-key" id="storySkip"></button></div></div>`;
  $('app').appendChild(box);
  $('storySkip').textContent = _t('跳过');

  // The picture is fetched when its scene opens, and the next one of the scene right after. Until it is there (or when it is missing) a plain warm backdrop stands in its place.
  const preload = name => { const img = new Image(); img.src = url(name); };
  function paint(name) {
    const pic = $('storyPic'); pic.textContent = ''; pic.dataset.pic = name; pic.classList.remove('shown');
    const img = new Image(); img.alt = ''; img.decoding = 'async';
    img.onload = () => { if (pic.dataset.pic !== name) return; pic.appendChild(img); requestAnimationFrame(() => pic.classList.add('shown')); };
    img.src = url(name);
  }
  function show() {
    const { s, p, i } = cur, [name, lines] = s.pics[p], [who, text] = lines[i], last = p === s.pics.length - 1 && i === lines.length - 1;
    if (cur.pic !== name) { cur.pic = name; paint(name); if (s.pics[p + 1]) preload(s.pics[p + 1][0]); }
    $('storyTitle').textContent = s.title;
    $('storyPast').innerHTML = lines.slice(0, i).map(([w, t]) => `<p>${w ? `<b>${esc(WHO[w])}</b>` : ''}${esc(t)}</p>`).join('');
    $('storyWho').innerHTML = who ? `<b>${esc(WHO[who])}</b>` : '';
    $('storyLine').textContent = text;
    $('storyNext').textContent = last ? _t('完') : _t('下一步');
    $('storySkip').style.visibility = last ? 'hidden' : '';
    // Earlier lines stay only while they fit: the card keeps its height.
    const past = $('storyPast');
    while (past.firstChild && past.firstChild.getBoundingClientRect().top < past.getBoundingClientRect().top - 1) past.firstChild.remove();   // they stand at the bottom: what is too much sticks out at the top
  }
  function play(id, then = null) {
    const s = SCENES.find(x => x.id === id);
    if (!s || cur) return false;
    cur = { s, p: 0, i: 0, then: thens[id] || then }; delete thens[id];
    $('toast').classList.remove('show');
    show(); box.classList.add('open');
    return true;
  }
  function next() {
    if (!cur) return;
    const { s, p, i } = cur;
    if (i + 1 < s.pics[p][1].length) cur.i++;
    else if (p + 1 < s.pics.length) { cur.p++; cur.i = 0; }
    else { close(); return; }
    show();
  }
  // Read, or skipped. The first time, a scene with a gift gives it.
  function close() {
    if (!cur) return;
    const { s, then } = cur, st = tale(), first = !seen(s.id);
    cur = null; box.classList.remove('open');
    if (first) { st.seen.push(s.id); if (st.held) { st.held = st.held.filter(x => x !== s.id); if (!st.held.length) delete st.held; } }
    if (first && s.gift) G.giveRare(s.gift);
    G.save();
    then?.();
  }
  $('storyNext').onclick = next; $('storySkip').onclick = close;
  $('storyPic').onclick = next; $('storyText').onclick = next;

  // ---- When. A scene plays by itself when the screen is calm, the first one waiting in script order. One whose cause has just happened (the diner
  // grew, a rare recipe was found) is told at once, wherever the player is, and the scenes of the diner's growth always come before those of the recipes.
  const due = new Set(), held = new Set();   // ids to tell as soon as the screen is clear, and ids that wait for the news of their recipe to be closed
  const ready = s => wants(s) && !held.has(s.id);
  const dueNow = () => SCENES.find(s => due.has(s.id) && ready(s));
  const pick = () => {
    const now = dueNow();
    if (now && clear()) return SCENES.find(s => s.reach.lv && ready(s)) || now;
    return calm() ? SCENES.find(ready) : null;
  };
  function tick() {
    if (document.hidden || cur) return;
    settle();
    const s = pick();
    if (s) play(s.id);
  }
  // True while a story plays or is about to: the quest keeps its cards, talks and bar back.
  const busy = () => !!cur || !!pick();
  // A set of the quest was just finished: its story comes before the closing card. False when there is none to tell.
  function before(ch, after) {
    const s = SCENES.find(x => x.id === SET_ID[ch]);
    if (!s || !wants(s)) return false;
    thens[s.id] = after;
    return true;
  }

  // The diner has just grown to this level (app.js): its scenes are told at once, and `after` follows them. False when there is none to tell.
  // Closed before the end, a scene is not read, and tick() tells it again.
  function grown(lv, after) {
    settle();
    const list = SCENES.filter(s => s.reach.lv === lv && ready(s)), from = i => i < list.length ? play(list[i].id, () => from(i + 1)) : after?.();
    if (!list.length || cur) return false;
    from(0);
    return true;
  }
  // A rare dish has just been found (app.js): its scene waits while the news of it is up, then comes at once.
  const holdDish = dish => SCENES.forEach(s => { if (s.reach.dish === dish) held.add(s.id); });
  function foundDish(dish) {
    SCENES.forEach(s => { if (s.reach.dish === dish) { held.delete(s.id); due.add(s.id); } });
    tick();
  }

  // ---- The page: every scene, the read ones to read again, the others as a question mark and what opens them.
  function rowOf(s) {
    if (!s.reach()) return `<button class="story-row locked" disabled><span class="story-thumb" aria-hidden="true">${_t('？')}</span><span><b>${_t('？')}</b><small>${s.when}</small></span></button>`;
    const fresh = !seen(s.id);
    return `<button class="story-row${fresh ? ' new' : ''}" data-story="${s.id}"><span class="story-thumb" aria-hidden="true"><img src="${url(s.pics[0][0])}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`
      + `<span><b>${s.title}</b><small>${fresh ? `<em>${_t('新')}</em> ` : ''}${s.when}</small></span></button>`;
  }
  function openPage() {
    Q.tools.sheet('last', _t`已读 ${SCENES.filter(s => seen(s.id)).length}/${SCENES.length}`, _t('餐厅故事'), SCENES.map(rowOf).join(''), _t('关上'), Q.tools.close);
    $('guideBody').querySelectorAll('[data-story]').forEach(b => { b.onclick = () => replay(b.dataset.story); });
  }
  // From the page: the scene again, and back to the page where it was left.
  function replay(id) {
    const at = $('guideBody').scrollTop;
    play(id, () => { openPage(); $('guideBody').scrollTop = at; });
  }
  // The scene that tells of one of the five ultra-rare dishes (the codex has no note for them, only a key). The rice is the end of the story:
  // whoever found it by luck in an old version has no key until the last scene was read, so the end is not given away.
  const OF_DISH = { ur_rice: () => seen('f26') ? 'f26' : null, ur_04: () => 'r_lobster', ur_03: () => 'r_soup', ur_30: () => 'r_cure', ur_cake: () => 'r_cake' };
  const sceneOf = dish => OF_DISH[dish]?.() || null;
  // From the codex: the scene on a card over it. `back` is called when it is closed. False when there is none, or another is on the card.
  function tell(dish, back) {
    const id = sceneOf(dish);
    return !!id && play(id, back);
  }
  // The row on the pages of the quest, and in Settings.
  const row = () => `<button class="quest-row story-entry" id="storyRow"><span><b>${_t('餐厅故事')}</b><small>${unread().length ? _t('有新的故事可以看') : _t('读过的故事，可以再看一遍')}</small></span><i>${SCENES.filter(s => seen(s.id)).length}/${SCENES.length} ›</i></button>`;
  document.addEventListener('click', e => {
    if (!e.target.closest?.('#storyRow')) return;
    $('accountModal').classList.remove('open');
    openPage();
  });

  settle();
  setInterval(tick, 250);
  window.RIFT_STORY = { row, busy, before, grown, holdDish, foundDish, unread, merge, open: openPage, sceneOf, tell, waiting: () => !!cur || !!SCENES.find(wants), get ids() { return SCENES.map(s => s.id); },
    _test: { SCENES, WHO, SET_ID, wants, calm, play, next, close, tick, settle, thens, get cur() { return cur; }, skipAll() { const st = tale(); st.seen = SCENES.map(s => s.id); delete st.held; delete st.old; G.save(); } } };
})();
