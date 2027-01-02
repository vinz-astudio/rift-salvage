  // Diner life. Only read the ledger at a decision, never on a timer.
  const dinerLife = (() => {
    const people = [1, 2, 3, 14];
    const signatures = {
      1: [_t('老矿工'), 'meat', _t('老板，我下工了。'), _t('工帽里夹了张纸条。')],
      2: [_t('粉发姑娘'), 'sea', _t('我给你留了张明信片。'), _t('今天从海边绕了点路。')],
      3: [_t('白机器人'), 'plant', _t('用餐日志，手写副本。'), _t('这封信没用自动填字。')],
      14: [_t('披肩奶奶'), 'plant', _t('孩子，听我唠叨两句。'), _t('写完家书，还有半页纸。')]
    };
    const hour = () => Math.floor(dinerNow() / 3600000);
    const ledger = () => state.streetLife ||= { guests: {}, trade: {}, recent: [], sent: {} };
    const visitor = id => ledger().guests[id] ||= { meals: [], misses: {}, pulls: 0 };
    const current = (x, age) => x && hour() >= x.day && hour() - x.day < age;
    // Variants advance only when a player can see them. Independent cursors survive reload.
    const bank = window.RIFT_LIFE_LINES || {};
    function line(id,slot,kind='word',args=[]) {
      const rows=bank[id+'.'+slot] || bank['*.'+slot];
      if (!rows) return '';
      const seq=ledger().sequence ||= {}, key=id+'/'+kind+'/'+slot;
      const i=seq[key] || 0;
      seq[key]=(i+1)%rows.length;
      return rows[i].replace(/\{(\d+)\}/g,(_,n)=>args[n]??'');
    }
    // Keep tap dialogue independent. Each story supplies its own context and ending.
    function storyParts(id,slot,args) {
      const ending=bank[id+'.'+slot+'End'] ? slot+'End' : slot.replace(/^again_/,'')+'End';
      return [line(id,slot+'Fact','fact',args),line(id,ending,'letter',args)];
    }
    const mailHour=3600000;
    const routineMail=new Set(['try','smooth','rise','saving','streak','breadth','switch','stock','favorite','slow','rest','recover']);
    function write(from,author,topic,subject,lines,names=[]) {
      const l=ledger(), day=hour(), key=from+'/'+topic;
      const now=Date.now();
      if (away || day!==Math.floor(now/mailHour) || !window.RIFT_SOCIAL?.postLocal) return false;
      // A rolling gap across all diner senders. Older saves kept only the game day.
      if(l.lastMailAt==null){
        const old=state.social?.mail?.find(m=>m.kind==='diner' && m.at<=now);
        const prior=l.recent.at(-1);
        l.lastMailAt=prior && current(prior,2) && (!old || Math.floor(old.at/mailHour)<prior.day)
          ? Math.min(now,(prior.day+1)*mailHour-1) : old?.at || 0;
      }
      if(l.lastMailAt>0 && l.lastMailAt<=now && now-l.lastMailAt<mailHour)return false;
      l.recent=l.recent.filter(x=>current(x,12));
      if(l.recent.some(x=>x.key===key || (x.topic===topic && current(x,topic==='smooth'?5:2)) ||
        (routineMail.has(topic) && routineMail.has(x.topic) && now-(x.at??x.day*mailHour)<4*mailHour)))return false;
      const count=l.sent[from]||0;
      const title=bank[from+'.'+topic+'Title'] ? line(from,topic+'Title','subject') : bank['*.'+topic] ? line('*',topic,'subject') : subject;
      const details=typeof lines==='function'?lines():lines;
      const body=details.filter(Boolean).join('\n');
      if (!body || !window.RIFT_SOCIAL.postLocal(author+' · '+title,body,names)) return false;
      l.lastMailAt=now;
      l.recent.push({day,at:now,from,key,topic}); l.sent[from]=count+1;
      return true;
    }
    function thought(id,topic,text) {
      const p=visitor(id);
      if (away || p.spoke===hour() || current(p.thought,1)) return;
      if (p.heard?.[topic]!=null && hour()-p.heard[topic]<3) return;
      p.thought={topic,text,day:hour()};
    }
    function note(id,topic,title,text,spoken,names) {
      thought(id,topic,spoken);
      return write(id,signatures[id][0],topic,title,text,names);
    }
    // One-off links from completed quests. People know only what was passed along.
    function relay(id,d,day) {
      const done=state.quests?.done;
      if (!done || away || !window.RIFT_LIFE_LINES) return;
      const l=ledger(), links=l.links ||= {};
      if (id===2 && !links.sea && done.includes('sea') && hasFood(d,'sea')) {
        if (write(5,_t('草帽爷爷'),'sea','',()=>[line(5,'sea','letter',[d.name]),line(5,'seaThanks','letter')],[d.name])) {
          links.sea=true; thought(5,'word','');
        }
      }
      if (!done.includes('blank') || links.flight || links.lastCheck===day) return;
      links.lastCheck=day;
      if (links.mapDay!=null) {
        if (day>links.mapDay && write(8,_t('飞行员'),'route','',()=>[line(8,'route','letter'),line(8,'routeEnd','letter')])) {
          links.flight=true; thought(8,'word','');
        }
      } else {
        const mentions=people.filter(k=>current(l.guests[k]?.mention,6));
        if (mentions.length>=2 && write(17,_t('地图机器人'),'route','',()=>[line(17,'route','letter',mentions.slice(0,2).map(k=>signatures[k][0])),line(17,'routeSend','letter')])) {
          links.mapDay=day; thought(17,'word','');
        }
      }
    }
    // A wish counts only when a real diner leaves for this reason, never when service closes.
    function missed(s) {
      if (s.special || !people.includes(s.spriteId) || !D.GUESTS.wishes.includes(s.wish)) return;
      const p = visitor(s.spriteId), cat = s.wish, name = D.GUESTS.names[cat];
      if(cat===signatures[s.spriteId][1] && state.quests?.done?.includes("blank")) vote(p,hour(),false);
      const old = p.misses[cat];
      const days=(old?.days||[]).filter(d=>d>hour()-8 && d<hour());
      const m = p.misses[cat] = { n: current(old, 6) ? old.n + 1 : 1, day: hour(), days:[...days,hour()] };
      if (m.n < 2) return;
      p.pulls = Math.max(-2, (current(p,8) ? p.pulls : 0) - 1);
      p.day = hour();
      if (!old?.told || !current(old, 6)) {
        m.told = note(s.spriteId, 'miss', _t('没点到的那道菜'),
          ()=>[m.days.length>1 ? line(s.spriteId,'days','fact',[m.days.length,name]) : m.n>2 ? line(s.spriteId,'longMiss','fact',[name]) : _t`我有 ${m.n} 回想吃点${name}，最后都空着肚子走了。`,
           _t('再有这类菜时，我想回来试试。')],
          _t('今天还有我上回没点到的菜吗？'));
      } else m.told = true;
    }
    // One vote per business day. A fulfilled preference supersedes an earlier miss.
    function vote(p,day,ok) {
      p.days=(p.days||[]).filter(x=>current(x,5));
      if(p.days[0]?.day!==day)p.days.unshift({day,ok});
      else if(ok)p.days[0].ok=true;
    }
    // A promise survives menu changes, but only a real, satisfactory meal fulfils it.
    function purpose(id,p,d,day,name) {
      const done=state.quests?.done;
      if(away || !bank['*.knocks'] || !done)return;
      const plan=p.plan;
      if(current(plan,7)) {
        if(day===plan.day || plan.id!==d.id || p.meals[0].slow)return;
        const topic=plan.end, slot=(plan.again?'again_':'')+topic;
        plan.tried=day;
        if(!write(id,signatures[id][0],topic,'',()=>storyParts(id,slot,[plan.first,name,p.meals[0].price,5*p.meals[0].price]),[plan.first,name]))return;
        delete p.plan;
        thought(id,slot,'');
        if(topic==='oil')visitor(3).finished='draft';
        else if(topic!=='ink' && topic!=='table')p.finished=plan.start;
        if(topic==='shiftBell')p.crew={day,id:d.id};
        if(topic==='coast'){
          const grandpa=visitor(5);
          grandpa.thought={day,topic:'shore',text:''};
        }
        if(topic==='ink')visitor(14).plan={day,id:d.id,first:name,again:plan.again,end:'table'};
        if(topic==='table')visitor(3).plan={day,id:d.id,first:name,again:plan.again,end:'oil'};
        return;
      }
      if(current(p.promise,14) || !state.menu[d.id]?.active || p.meals[0].slow)return;
      let topic,end,target=d;
      if(id===1 && hasFood(d,'meat') && p.days?.filter(x=>current(x,5)&&x.ok).length>=3){
        topic='knocks';end='shiftBell';
      }else if(id===2 && done.includes('sea') && hasFood(d,'sea')){
        const alternatives=state.dishes.filter(x=>x.id!==d.id && state.menu[x.id]?.active && hasFood(x,'sea'));
        target=alternatives.find(x=>!p.meals.some(m=>m.id===x.id))||alternatives[0];
        if(!target)return;
        topic='sketch';end='coast';
      }else if(id===3 && done.includes('penman') && hasFood(d,'plant') && !current(visitor(14).plan,7)){
        topic='draft';end='ink';
      }else if(id===14 && done.includes('penman') && !hasFood(d,'plant') && !current(visitor(3).plan,7)){
        target=state.dishes.filter(x=>x.id!==d.id && state.menu[x.id]?.active && priceOf(x)<=p.meals[0].price)
          .sort((a,b)=>priceOf(a)-priceOf(b))[0];
        if(!target)return;
        topic='supper';end='portions';
      }else return;
      const again=p.finished===topic, slot=(again?'again_':'')+topic;
      if(write(id,signatures[id][0],topic,'',()=>storyParts(id,slot,[name,target.name,priceOf(target)]),[name,target.name])){
        p.promise={day};p.plan={day,id:target.id,first:name,start:topic,end,again};
        thought(id,slot,'');
      }
    }
    function circle(id,p,d,day,name) {
      if(away || !bank['*.invite'] || !state.quests?.done?.includes('blank'))return;
      const other=({1:2,2:1,3:14,14:3})[id];
      const friend=visitor(other);
      const slip=p.invite;
      if(current(slip,7) && day>slip.day && !slip.detour && !state.menu[slip.id]?.active && slip.id!==d.id) {
        const off=state.dishes.find(x=>x.id===slip.id);
        if(off && write(id,signatures[id][0],'detour','',()=>[line(id,'detourFact','fact',[off.name,name,signatures[other][0]])],[off.name,name])) {
          slip.detour=d.id;
          thought(id,'detour','');
          return;
        }
      }
      if(current(slip,7) && day>slip.day && slip.id===d.id) {
        delete p.invite;
        friend.echo={day,id:d.id,by:id};
        const alt=slip.detour && state.dishes.find(x=>x.id===slip.detour);
        const topic=alt?'retry':'sample';
        thought(id,topic,'');
        write(id,signatures[id][0],topic,'',()=>[line(id,topic+'Fact','fact',[signatures[other][0],name,alt?.name])],alt?[name,alt.name]:[name]);
        return;
      }
      if(current(p.echo,6) && day>p.echo.day && p.echo.id===d.id) {
        if(write(id,signatures[id][0],'echo','',()=>[line(id,'echoFact','fact',[signatures[other][0],name])],[name])) {
          delete p.echo; thought(id,'echo','');
        }
        return;
      }
      const cat=signatures[id][1];
      if(!hasFood(d,cat))return;
      vote(p,day,true);
      if(current(p.plan,7) || current(friend.plan,7))return;
      if(p.days.filter(x=>x.ok).length<3)return;
      if(!current(friend.invite,7) && !current(friend.tip,6) && !current(p.echo,6) &&
          !current(p.invite,7) && !current(friend.echo,6) && !current(p.sentInvite,12) &&
          write(id,signatures[id][0],'invite','',()=>[line(id,'inviteFact','fact',[name,signatures[other][0]])],[name])) {
        friend.invite={day,by:id,id:d.id}; p.sentInvite={day}; thought(id,'invite','');
      }
    }
    function paid(g, result) {
      const id = g.spriteId;
      if (g.special || !people.includes(id)) return;
      const d = state.dishes.find(x => x.id === g.dishId);
      if (!d) return;
      const p = visitor(id), day = hour(), bad = result === 'ill' || g.tasteResult === 'broken';
      const name = g.dishName || d.name, amount = g.price;
      const prev = p.meals.find(x => x.id === d.id && current(x, 10));
      const happy = !bad && (result === 'good' || g.tasteResult === 'love');
      const same = p.meals.filter(x => x.id === d.id && x.happy && current(x, 10));
      const addressed = Object.keys(p.misses).find(k => current(p.misses[k], 8) && hasFood(d,k));
      const last = p.meals[0];
      const slow = g.slips?.includes('food') || result==='food';
      p.meals = [{id:d.id,day,happy,bad,slow,price:amount},...p.meals].slice(0,6);
      const delta=bad || slow ? -1 : happy ? 1 : 0;
      p.pulls = Math.max(-2,Math.min(2,(current(p,8)?p.pulls:0)+delta));
      p.day=day;
      const sign=()=>line(id,'receipt','fact',[name,amount]) || _t`今天点了「${name}」，花了 ${amount} 金。`;
      const report=(topic,extra)=>note(id,topic,'',()=>[extra ? sign() : line(id,topic+'Fact','fact',[name]),extra?.(),extra && line(id,topic+'End','letter')],'',[name]);
      if (bad) {
        if (last?.bad && current(last,4)) report('rest');
        else thought(id,'rest',_t('上次那份不太合胃口，今天换一道吧。'));
        return;
      }
      if (happy) { relay(id,d,day); purpose(id,p,d,day,name); circle(id,p,d,day,name); }
      if (addressed) {
        const m = p.misses[addressed];
        delete p.misses[addressed];
        if (m.n >= 2) {
          const food = D.GUESTS.names[addressed];
          note(id,'back',_t('这次吃上了'), ()=>[
            m.told && _t('我写信提过的那件事，有下文了。'),
            m.days?.length>1 ? line(id,'afterDays','fact',[m.days.length,food]) : m.n>2 ? line(id,'longBack','fact',[food]) : _t`还记得我没点到的${food}吗？前头扑空了 ${m.n} 回，今天总算没白跑。`,sign(),
            happy && _t('能把它留在菜单上吗？')],
            _t('上回空着肚子走的，这次吃上了。'),[name]);
          return;
        }
      }
      if (p.tip && current(p.tip, 6) && p.tip.id === d.id) {
        const fromRobot = p.tip.by === 3;
        delete p.tip;
        note(id,'tip',_t('有人推荐了这道菜'),()=>[
          line(id,fromRobot?'fromRobot':'fromGranny','letter'),sign(),
          happy && _t('现在轮到我写信夸它了。')],
          _t('原来这就是信里说的那道菜。'),[name]);
        return;
      }
      if (slow) {
        if (last?.slow && current(last,4)) report('slow');
        else thought(id,'slow','');
        return;
      }
      if (!happy) return;
      const recent = p.meals.filter(x=>current(x,6));
      const labels = new Map(state.dishes.map(x=>[x.id,x.name]));
      const variety = [...new Set(recent.filter(x=>x.happy && labels.has(x.id)).map(x=>x.id))];
      const streak = recent.findIndex(x=>!x.happy || x.id!==d.id);
      const run = streak<0 ? recent.length : streak;
      const old = p.star && labels.get(p.star);
      if (last?.slow && current(last,4) && !g.slips?.length) report('smooth');
      else if (prev?.bad) report('recover');
      else if (prev && prev.price!==amount) {
        report(prev.price>amount?'saving':'rise',()=>line(id,'previous','fact',[prev.price]));
      } else if (old && p.star!==d.id && same.length>=2 && recent.filter(x=>x.id===p.star).length<2) {
        if(note(id,'switch','',()=>[line(id,'instead','fact',[old,name]),line(id,'switchEnd','letter',[name])],'',[old,name]))p.star=d.id;
      } else if (run>=4 && p.star===d.id) {
        note(id,'streak','',()=>[line(id,'run','fact',[run,name]),line(id,'streakEnd','letter')],'',[name]);
      } else if (variety.length>=3 && !prev && recent.some(x=>x.day<day)) {
        const trio=variety.slice(0,3).map(k=>labels.get(k));
        note(id,'breadth','',()=>[line(id,'several','fact',trio),line(id,'breadthEnd','letter')],'',trio);
      } else if (same.length>=2 && same.some(x=>x.day!==day)) {
        const other=id===3?14:id===14?3:0;
        const share=other && state.quests?.done?.includes('penman') && !current(visitor(other).tip,6);
        const posted=note(id,'favorite',_t('老样子'),()=>[
          same.length>=4 ? line(id,'usual','fact',[name]) : line(id,'like','fact',[name,same.length+1]),
          !share && line(id,'favoriteEnd','letter'),share && line(id,id===3?'shareRobot':'shareGranny','letter')],
          _t('今天还点老样子。'),[name]);
        if(posted) { p.star=d.id; p.mention={day}; }
        if(posted && share) visitor(other).tip={id:d.id,by:id,day};
      } else if (last && last.id!==d.id && current(last,4) && !prev) {
        const prior=state.dishes.find(x=>x.id===last.id);
        if (prior) note(id,'try','',()=>[line(id,'tryFact','letter',[prior.name,name])],'',[name,prior.name]);
      }
    }
    function arrival(original, roll) {
      const list = state.streetLife?.guests;
      if (!list || !people.includes(original)) return original;
      const weights = people.map(id => {
        const p=list[id], tip=p?.tip;
        const interested=current(tip,6) && state.menu[tip.id]?.active;
        const ready=p && Object.keys(p.misses).some(k => p.misses[k].n>=2 && current(p.misses[k],8) &&
          state.dishes.some(d=>state.menu[d.id]?.active && hasFood(d,k)));
        const known = p?.meals.find(m => m.happy && current(m,8) && state.menu[m.id]?.active);
        const dish = known && state.dishes.find(d => d.id===known.id);
        const priceChange = dish ? Math.sign(known.price-priceOf(dish)) * (id===1 ? .32 : .12) : 0;
        const loyalty=(p?.days||[]).filter(x=>current(x,5)).reduce((n,x)=>n+(x.ok ? .18:-.09),0);
        const call=current(p?.invite,7) && hour()>p.invite.day && state.menu[p.invite.id]?.active;
        const returnTrip=current(p?.plan,7) && p.plan.tried!==hour() && hour()>p.plan.day && state.menu[p.plan.id]?.active;
        const crew=current(p?.crew,3) && hour()>p.crew.day && state.menu[p.crew.id]?.active;
        return Math.max(.15,1+(crew ? .8:0)+(returnTrip ? .65:0)+loyalty+(call ? .9:0)+priceChange+(current(p,8)?p.pulls*.22:0)+(interested ? .8 : 0)+(ready ? .65 : 0));
      });
      if (weights.every(w=>w===weights[0])) return original;
      let at=(roll??Math.random())*weights.reduce((a,b)=>a+b,0);
      return people.find((_,i)=>(at-=weights[i])<0) || original;
    }
    function wish(id, randomCat) {
      const p=state.streetLife?.guests[id];
      const pending=p && Object.keys(p.misses).find(k=>p.misses[k].n>=2 && current(p.misses[k],8));
      return pending || (signatures[id] && Math.random()<.45 ? signatures[id][1] : randomCat);
    }
    function preference(s,dishes) {
      if (s.special || s.isDark) return null;
      const p=state.streetLife?.guests[s.spriteId];
      if (!p) return null;
      if(current(p.plan,7) && p.plan.tried!==hour() && hour()>p.plan.day && !p.meals.some(m=>m.id===p.plan.id && m.bad && current(m,3))){
        const target=dishes.find(d=>d.id===p.plan.id);
        if(target)return target;
      }
      const a=p.meals.find(m=>current(m,8) && m.happy && dishes.some(d=>d.id===m.id));
      const cue=current(p.invite,7) && hour()>p.invite.day && dishes.some(d=>d.id===p.invite.id) ? p.invite : current(p.tip,6) ? p.tip : a;
      if (!cue || p.meals.some(m=>m.id===cue.id && m.bad && current(m,3))) return null;
      return Math.random() < (cue!==a ? .8 : .48) ? dishes.find(d=>d.id===cue.id) : null;
    }
    function word(id) {
      const p=state.streetLife?.guests[id];
      if (!current(p?.thought,2)) return '';
      const text=(p.thought.topic && line(id,p.thought.topic)) || p.thought.text;
      p.spoke=hour();
      (p.heard ||= {})[p.thought.topic]=p.spoke;
      delete p.thought;
      return text;
    }
    // Sales from the last four encounters, per merchant. Reserve at most one eligible slot.
    function pack(type,pool) {
      const l=ledger(), h=l.trade[type.id] ||= [];
      const scores = new Map();
      for (const trip of h) for (const [id,n] of Object.entries(trip)) {
        if(!pool.includes(id))continue;
        const x=scores.get(id)||{id,n:0,times:0}; x.n+=n; x.times++; scores.set(id,x);
      }
      let best=[...scores.values()].filter(x=>x.times>=2).sort((a,b)=>b.times-a.times||b.n-a.n)[0];
      // Only compete for legal stock. A confirmed local regular keeps priority.
      if(!best) {
        const bids=[];
        for(const [seller,trips] of Object.entries(l.trade)) {
          if(seller===type.id)continue;
          const totals=new Map();
          for(const trip of trips)for(const [id,n] of Object.entries(trip)) {
            if(!pool.includes(id))continue;
            const bid=totals.get(id)||{id,n:0,times:0,seller};
            bid.times++; bid.n+=n; totals.set(id,bid);
          }
          bids.push(...[...totals.values()].filter(x=>x.times>=2));
        }
        best=bids.sort((a,b)=>b.times-a.times||b.n-a.n)[0];
      }
      const contests=l.contests ||= {}, prior=contests[type.id];
      delete contests[type.id];
      if(prior && pool.includes(prior.id)) {
        if(h[0]?.[prior.id]) best={...prior,won:true};
        else if(best?.seller && best.id===prior.id) {
          best=null;
          if(pool.length>1 && pool[0]===prior.id)[pool[0],pool[1]]=[pool[1],pool[0]];
          if(pool[0]!==prior.id) write(type.id,type.name,"pass","",()=>[line(type.id,"passFact","fact",[D.ITEMS[prior.id].name])]);
        }
      }
      if(best?.seller && !best.won) contests[type.id]=best;
      h.unshift({}); h.length=Math.min(4,h.length);
      if (!best) return null;
      const index=pool.indexOf(best.id);
      [pool[0],pool[index]]=[pool[index],pool[0]];
      return best;
    }
    function bought(merchant,id,n) {
      if(merchant.source!=='diner' || n<=0)return;
      const trip=state.streetLife?.trade[merchant.type.id]?.[0];
      if (trip) trip[id]=(trip[id]||0)+n;
    }
    function invoice(merchant) {
      const x=merchant.reserved;
      if(!x)return;
      const product=D.ITEMS[x.id].name;
      if(x.seller) {
        const rival=D.MERCHANT_TYPES.find(t=>t.id===x.seller);
        if(rival)write(merchant.type.id,merchant.type.name,x.won?"won":"bid","",()=>[x.won?line(merchant.type.id,"wonFact","fact",[product]):line(merchant.type.id,"bidFact","fact",[rival.name,product])]);
        return;
      }
      const marked=ledger().lastLoad ||= {}, previous=D.ITEMS[marked[merchant.type.id]]?.name;
      const change=previous && previous!==product;
      marked[merchant.type.id]=x.id;
      write(merchant.type.id,merchant.type.name,change?'shift':'stock',_t('专门给你留了货'),()=>[
        change && line(merchant.type.id,'restock','fact',[previous,product]),
        line(merchant.type.id,'order','fact',[x.times,x.n,product]) || _t`最近有 ${x.times} 趟，你从我这里买走了 ${x.n} 份${product}。`,
        !change && line(merchant.type.id,'stockEnd','letter')]);
    }
    return { missed, paid, arrival, wish, preference, word, pack, bought, invoice };
  })();
  // ---- Guests on their feet ----
  // Nobody books a table. Guests walk to one that is empty now, and whoever touches it first sits down.
  // The others turn to another empty table, or wait where they stand while their patience runs.
  let guestPos = {};      // floor tiles, as the live view last saw them
  // Small things that went wrong for one guest, each counted once. They are settled when the guest pays or walks out: no slip is a satisfied
  // guest, one slip half satisfied, two or more not at all (D.FAME.content), and that goes into the rating.
  function slip(g, what) { if (!(g.slips ||= []).includes(what)) g.slips.push(what); }
  // The people remember this diner: on how many of its days they ate here, and how the last visit went (talk.js).
  // last: a key of SLIPS, 'ill', 'good' (everything right) or 'fine'.
  function meetAgain(g, last, ate) {
    if (!Number.isInteger(g?.spriteId)) return;
    const all = state.regulars, r = all[g.spriteId] ||= { days: 0, day: -1 }, day = Math.floor(dinerNow() / 3600000);
    if (ate && r.day !== day) { r.days++; r.day = day; }
    if (ate) dinerLife.paid(g, last);
    r.last = last; r.dish = g.dishId || null;
  }
  // A fraction becomes the whole number below or above it, by chance.
  const byChance = x => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);
  // ---- The rating (D.FAME) ----
  // What may still be lost today: state.fameDay is { day, base: the reputation the day began with, lost: what the rating and smallFame took today }.
  function fameDay() {
    const day = todayKey(dinerNow()), f = state.fameDay;
    if (!f || typeof f !== 'object' || f.day !== day) state.fameDay = { day, base: state.rep, lost: 0 };
    return state.fameDay;
  }
  const fameLeft = () => { const f = fameDay(); return Math.max(0, Math.floor(f.base * D.FAME.dayShare) - f.lost); };
  const readRating = () => D.FAME.rate(state.ratings, decorSum());
  // One guest goes into the rating: the stars eaten (null: nothing eaten) and how satisfied (1, .5 or 0, D.FAME.content). `why`: the reasons of an
  // unhappy guest (FAME_KEYS), each counted once in the books even when no point moves. Then the reputation moves towards what the rating deserves,
  // never past it, falling only within today's allowance; an old save first collects `rateHold` guests. Returns the points moved: up +, down −.
  // Lost points go under the reason the rating lacks most: dishes or decor 'poor', satisfaction 'wait'.
  function rateGuest(stars, happy, why = []) {
    state.ratings = (typeof state.ratings === 'string' ? state.ratings : '') + D.FAME.mark(stars, happy);
    if (state.ratings.length > D.FAME.guests) state.ratings = state.ratings.slice(-D.FAME.guests);
    for (const k of new Set(why)) countFame(k);
    if (state.rateHold > 0) { state.rateHold--; return 0; }
    const r = readRating(), goal = D.FAME.deserved(r.score), change = D.FAME.pull(state.rep, r.score);
    if (change > 0) return moveFame('up', Math.min(byChance(change), Math.max(0, goal - state.rep)));
    const cost = Math.min(byChance(-change), Math.max(0, state.rep - goal), fameLeft());
    if (cost <= 0) return 0;
    const lost = moveFame(D.FAME.weakest(r) === 'happy' ? 'wait' : 'poor', cost, true);
    fameDay().lost += lost;
    return -lost;
  }
  // A guest who leaves unhappy: not satisfied, with what was eaten (null: nothing). Returns the points moved.
  function displease(text, g, why, stars = null) {
    if (g?.phase === 'thinking' || g?.slips?.length) meetAgain(g, g.phase === 'thinking' ? 'wish' : g.slips.at(-1), false);
    const change = rateGuest(stars, 0, [why]);
    pushEvent(text + (change < 0 ? _t`（名声 ${change}）` : ''), (why === 'wait' ? _t('等得太久') : _t('没有想吃的东西')) + (g?.dishName ? _t`，点的是「${g.dishName}」` : ''));
    return change;
  }
  const tableCount = () => getLayoutBonuses().tables;
  // Only a visible visitor can occupy a stool. The renderer does not advance during offline simulation or editing.
  const tableClear = i => !state.seats[i] && !state.dirtyTables.includes(i) &&
    (away || editMode || visitScene || document.hidden || !dinerSeen() || i !== restRenderer?.visitorSeat);
  const tableVacant = i => Number.isInteger(i) && i >= 0 && i < tableCount() && tableClear(i);
  const vacantTables = () => Array.from({ length: tableCount() }, (_, i) => i).filter(tableClear);
  // Only guests who wait inside the diner count. The queue at the door does not, nor does anyone still out on the pavement or being led out.
  function waitingInside() {
    const { cols, rows } = D.FLOORS[state.floor], watched = performance.now() - lastKitchenFrame < 1500;
    const outside = p => watched && p && (p.x <= -.5 || p.y <= -.5 || p.x >= cols - .5 || p.y >= rows - .5);
    return state.guests.filter(g => g.waited && g.phase !== 'escort' && !outside(guestPos[g.uid])).length;
  }
  function newGuest() {
    const isDark = Math.random() < getDarkDecor().chance, list = isDark ? D.DARK_CUSTOMER_TYPES : D.CUSTOMER_TYPES;
    const cust = list[Math.floor(Math.random() * list.length)], uid = state.nextUid++;
    return { uid, spriteId: pickGuestSprite(!!cust.isDarkLover, uid), custName: cust.name, custIco: cust.ico, isDark: !!cust.isDarkLover,
      patienceMax: 100, patienceLeft: 100, patienceSec: Math.max(4, Math.round(D.getQueuePatienceSec(state.rep) * waitLonger() * (cust.isDarkLover ? D.DARK.guestPatience : 1))), unhappy: false };
  }
  // ---- Special guests (D.SPECIAL_GUESTS, D.SPECIAL_GUEST_RULE): about 1 in 20 guests, one at a time, from the level each opens at (every kind in a save with everything open).
  // They are ordinary guests with a few more fields (special, sign, mate, want, spOk, swap) that every copy of a guest keeps (keepSpecial). Never while the player is away,
  // on a visit or in the first set of the guide. The first of a kind comes within D.SPECIAL_GUEST_RULE.first seconds of an open diner after it opened.
  const SG = D.SPECIAL_GUEST_RULE, guestKind = id => D.SPECIAL_GUESTS.find(k => k.id === id);
  const keepSpecial = x => x.special ? { special: x.special, sign: x.sign, ...(x.mate ? { mate: true } : {}), ...(x.want ? { want: x.want } : {}), ...(x.spOk ? { spOk: true } : {}), ...(x.swap ? { swap: x.swap } : {}) } : {};
  function guestBook() {
    const b = state.specials && typeof state.specials === 'object' && !Array.isArray(state.specials) ? state.specials : (state.specials = {}), day = todayKey(dinerNow());
    if (b.day !== day) { b.day = day; b.energy = 0; b.swap = 0; }
    b.energy = Number(b.energy) || 0; b.swap = Number(b.swap) || 0; b.lure = Number(b.lure) || 0;
    if (!b.due || typeof b.due !== 'object' || Array.isArray(b.due)) b.due = {};
    if (!Array.isArray(b.met)) b.met = [];
    if (!Array.isArray(b.ate)) b.ate = [];
    return b;
  }
  const guestOpen = k => allOpen() || dinerLevel() >= k.level;
  const specialHere = () => [state.guests, state.queue, state.seats, state.checkoutQueue].some(l => l.some(x => x?.special));
  const menuReady = () => getActiveMenuDishes().filter(d => Object.keys(d.materials || {}).length && !missingStations(dishMethods(d)).length);
  const foodsOf = d => Object.keys(d.materials || {});
  const dishTier = d => Math.max(0, ...foodsOf(d).map(id => D.ITEMS[id]?.tier || 0));
  const cleanDish = d => !foodsOf(d).some(id => /[pm]/.test(D.knownTaste(id).traits || ''));
  // The open foods one tier above the best food of a dish made only of foods I to III.
  const swapFood = d => dishTier(d) > SG.swapTop ? [] : Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === dishTier(d) + 1 && D.ITEMS[id].cat !== 'junk' && !D.isVessel(id) && !id.endsWith('__up') && foodOpen(id));
  const freshElder = (d, b) => !b.ate.includes(d.id) && (d.edibleStars || 0) >= D.FAME.expect(state.rep) + 1;
  const fastestCook = (d, lb = getLayoutBonuses()) => kitchenPlan(dishMethods(d), lb).at(-1).end;
  const kindFits = (k, dishes, b) => k.id === 'rush' ? dishes.some(d => fastestCook(d) <= SG.rushFast) : k.id === 'taste' ? dishes.some(cleanDish)
    : k.id === 'swap' ? b.swap < SG.perDay && dishes.some(d => swapFood(d).length) : k.id === 'elder' ? dishes.some(d => freshElder(d, b)) : true;
  // Once a second of an open diner: each kind that is open and not met yet counts down to its first visit.
  function specialClock() {
    if (away) return;
    const b = guestBook();
    for (const k of D.SPECIAL_GUESTS) if (guestOpen(k) && !b.met.includes(k.id)) b.due[k.id] = Math.max(0, (b.due[k.id] ?? 1 + Math.floor(Math.random() * SG.first)) - 1);
  }
  // The kind that comes with the next new guest, or null.
  function specialKind() {
    if (away || visitScene || firstDay() || specialHere()) return null;
    const b = guestBook(), open = D.SPECIAL_GUESTS.filter(k => guestOpen(k)), dishes = menuReady(), fits = open.filter(k => kindFits(k, dishes, b));
    const due = fits.find(k => !b.met.includes(k.id) && b.due[k.id] === 0);
    return due || (fits.length && Math.random() < SG.chance ? fits[Math.floor(Math.random() * fits.length)] : null);
  }
  function makeSpecial(k, g, over = {}) {
    const b = guestBook();
    if (!b.met.includes(k.id)) b.met.push(k.id);
    return Object.assign(g, { special: k.id, sign: k.sign, isDark: false, ...over });
  }
  // The convoy: four guests who order one dish together, or nobody if there are not four free seats and four portions. Nobody is blamed.
  function convoyComes(k, seats) {
    const b = guestBook(), dishes = menuReady().filter(d => portionsOf(d) >= SG.convoySize);
    if (!b.met.includes(k.id)) b.met.push(k.id);
    if (seats < SG.convoySize || getTotalVesselsInVault() < SG.convoySize || !dishes.length) { pushEvent(_t`🚌 ${k.name} 的车队没找到合适的座位，开走了`); return; }
    const dish = pickWeighted(dishes);
    pushEvent(_t`🚌 ${k.name} 带着车队来了`);
    for (let i = 0; i < SG.convoySize; i++) {
      let g = newGuest();
      while (g.isDark) g = newGuest();
      admitGuest(makeSpecial(k, g, i ? { mate: true, want: dish.id } : { spriteId: k.look, custName: k.name, want: dish.id }));
    }
  }
  // What a special guest orders: { dish, ok } (ok: the wish is met), or null for a kind that takes what an ordinary guest takes.
  function specialOrder(s, pool, lb) {
    const b = guestBook();
    if (s.special === 'rush') return { dish: pool.slice().sort((x, y) => fastestCook(x, lb) - fastestCook(y, lb))[0], ok: true };
    const list = s.special === 'taste' ? pool.filter(cleanDish) : s.special === 'swap' ? pool.filter(d => swapFood(d).length) : s.special === 'elder' ? pool.filter(d => freshElder(d, b))
      : s.special === 'convoy' ? pool.filter(d => d.id === s.want) : null;
    if (!list) return null;
    return list.length ? { dish: pickWeighted(list), ok: true } : { dish: null, ok: false };
  }
  // A loss of a little fame within what today may still lose (fameLeft), never below the floor. Returns the points lost; the guest's event is counted by rateGuest.
  function smallFame(cost, why = 'wait') {
    const n = Math.min(cost, fameLeft(), Math.max(0, state.rep - D.FAME.floor));
    if (n <= 0) return 0;
    const lost = moveFame(why, n, true);
    fameDay().lost += lost;
    return lost;
  }
  // 急脚 waited too long: he goes, as if his patience had run out, and loses the diner a little fame on top.
  function rushLeaves(i, s) {
    pushSeatPopup(i, _t('💢 气走了'), '#eb6f7f');
    const raw = s.phase === 'cooking' && !s.elapsed;
    if (raw) for (const [id, n] of Object.entries(s.took || {})) state.vault[id] = (state.vault[id] || 0) + n;
    const lost = smallFame(1) - rateGuest(null, 0, ['wait']);
    pushEvent(_t`🏃 ${s.custName} 等不及「${s.dishName}」走了` + (lost > 0 ? _t`（名声 ${-lost}）` : ''), _t('急性子，等不了太久'));
    if (!raw) noteMeal(true);
    state.seats[i] = null;
  }
  const guestPayMul = f => f.special === 'rush' ? SG.rushPay : f.special === 'taste' ? SG.tastePay : f.special === 'convoy' ? SG.convoyPay : 1;
  // 换货客 pays in food: 3 pieces, no gold.
  function paySwap(f) {
    const b = guestBook(), id = f.swap, name = D.ITEMS[id].name, n = SG.swapPieces;
    b.swap++;
    state.vault[id] = (state.vault[id] || 0) + n; markDiscoveredItem(id);
    receipt(f, _t`+${n} ${name}`, '#72cf82');
    pushEvent(_t`🔁 ${f.custName} 用 ${n} 份「${name}」抵了「${f.dishName}」`);
  }
  // What a special guest leaves when the bill is paid: the gift, or the fine.
  function specialPaid(f, poisoned) {
    const b = guestBook();
    if (f.mate || !guestKind(f.special)) return;
    if (f.special === 'rush' && b.energy < SG.perDay) { b.energy++; giveEnergy(1); pushEvent(_t`⚡ ${f.custName} 送了 1 点能源`); }
    else if (f.special === 'taste' && f.spOk && !poisoned) {
      const dish = state.dishes.find(d => d.id === f.dishId);
      const left = foodsOf(dish || {}).flatMap(id => { const hid = D.hiddenLikes(id), got = D.knownTaste(id).found; return [...hid.f, ...hid.t].filter(l => !got.includes(l)).map(l => [id, l]); });
      if (left.length) {
        const pair = left[Math.floor(Math.random() * left.length)], name = D.ITEMS[pair[0]].name;
        noteFinds([pair]);
        pushEvent(_t`🍃 ${f.custName} 告诉你「${name}」的一个隐藏喜好`);
      }
    } else if (f.special === 'check') {
      const dirty = state.dirtyTables.length;
      if (dirty <= 1) {
        const gain = moveFame('up', Math.max(5, Math.round(state.rep * .02))); b.lure = dinerNow() + SG.lureMs;
        pushEvent(_t`🧹 ${f.custName} 满意店里的干净，名声 +${gain}，一小时内客人更多`);
      } else if (dirty >= 3) {
        const fine = Math.min(Math.floor(state.gold * SG.fineShare), Math.max(5, f.price));
        if (fine > 0) { state.gold -= fine; book('fine', fine); }
        pushEvent(_t`🧹 ${f.custName} 嫌脏桌太多，罚了 ${fine} 金币`);
      }
    } else if (f.special === 'elder') {
      if (!b.ate.includes(f.dishId)) b.ate.push(f.dishId);
      if (b.ate.length > 300) b.ate.shift();
      const gain = f.spOk && f.tasteResult !== 'broken' && !poisoned ? 2 * (D.FAME.newDish[Math.max(0, Math.min(6, f.edibleStars || 0))] || 0) : 0;
      const moved = gain && moveFame('up', gain);
      if (moved) pushEvent(_t`⭐ ${f.custName} 吃到了没吃过的好菜，名声 +${moved}`);
    }
  }
  // The card of a special guest in the live view: who, what they want, what they give, the catch.
  const guestPic = k => `<span class="staff-sprite-thumb" style="background-position:${spriteThumbPos(k.look)};"></span>`;
  const guestRow = (title, html) => `<span class="opens-group"><b>${title}</b><span class="opens-pics"><i class="gift">${html}</i></span></span>`;
  function guestCard(uid) {
    const rec = [state.guests, state.queue, state.seats, state.checkoutQueue].flatMap(l => l).find(x => x?.uid === uid && x.special), k = rec && guestKind(rec.special);
    if (!k) return;
    const text = `<span class="opens">${guestRow(_t('客人'), `${guestPic(k)}<b>${k.name}</b>`) + guestRow(_t('想要'), `<b>${k.wants}</b>`) + guestRow(_t('会给'), `<b>${k.gives}</b>`) + guestRow(_t('要小心'), `<b>${k.catch}</b>`)}</span>`;
    Promise.resolve(ASK.sure({ only: true, html: true, icon: k.sign, cls: 'opens-card', title: k.name, text, yes: _t('好') })).catch(() => {});
  }
  // The small list on the diner page: the special guests that are open, and the level the others wait for.
  function guestListHtml() {
    const b = guestBook(), row = (k, line) => `<li><span aria-hidden="true">${k.sign}</span> <b>${k.name}</b> <small>${line}</small></li>`;
    return `<details class="rule-fold coming-fold" data-fold="guests"><summary>${_t('特殊客人')}</summary><ul>${D.SPECIAL_GUESTS.map(k => row(k, guestOpen(k) || b.met.includes(k.id) ? k.wants : _t`扩建到 ${k.level} 级开放`)).join('')}</ul></details>`;
  }
  function headForTable(g) {
    // A table is only kept for a guest whom a waiter took to the head of the queue.
    const kept = new Set(state.guests.filter(x => x !== g && x.held).map(x => x.target));
    const rivals = i => state.guests.filter(x => x !== g && x.target === i).length;
    const spots = getTableAndStoveCoords().tables, at = guestPos[g.uid];
    const dist = i => at && spots[i] ? Math.abs(at.x - spots[i].x) + Math.abs(at.y - spots[i].y) : 0;
    const best = vacantTables().filter(i => !kept.has(i)).sort((a, b) => (g.held ? 0 : rivals(a) - rivals(b)) || dist(a) - dist(b))[0];
    g.elapsed = 0;
    if (best === undefined) { g.target = null; g.phase = 'waiting'; g.waited = true; return; }
    g.walkSec = g.phase ? 2 : walkInSeconds() + Math.floor(Math.random() * 3) - 1;
    g.target = best; g.phase = 'walking';
    if (g.held) for (const x of state.guests) if (x !== g && x.target === best) headForTable(x);
  }
  function admitGuest(g) {
    const guest = { ...g, phase: '', target: null, waited: false };
    state.guests.push(guest);
    headForTable(guest);
  }
  // The guest has reached the table.
  function touchTable(uid) {
    const g = state.guests.find(x => x.uid === uid);
    if (g?.phase !== 'walking') return;
    const i = g.target;
    if (!tableVacant(i)) { headForTable(g); return; }
    state.guests.splice(state.guests.indexOf(g), 1);
    state.seats[i] = {
      uid, spriteId: g.spriteId, arrivedSeq: uid, custName: g.custName, custIco: g.custIco, isDark: g.isDark, unhappy: !!g.unhappy, slips: g.slips || [], ...keepSpecial(g),
      wish: !g.special && Math.random() < D.GUESTS.wish ? dinerLife.wish(g.spriteId, D.GUESTS.wishes[Math.floor(Math.random() * D.GUESTS.wishes.length)]) : null,
      phase: 'thinking', arrived: true, elapsed: 0, patienceLeft: 100, patienceMax: 100,
      thinkDuration: Math.random() < D.GUESTS.quick ? 0 : 2 + Math.floor(Math.random() * 5)
    };
    for (const x of state.guests) if (x.target === i) headForTable(x);
  }
  function escortDone(uid) {
    const g = state.guests.find(x => x.uid === uid);
    if (g?.phase !== 'escort') return;
    state.guests.splice(state.guests.indexOf(g), 1);
    // The wait goes on where it was: nobody gets new patience for standing outside.
    const { spriteId, custName, custIco, isDark, patienceMax, patienceLeft, patienceSec, unhappy, slips = [] } = g;
    state.queue.unshift({ uid, spriteId, custName, custIco, isDark, patienceMax, patienceLeft, patienceSec, unhappy, slips, held: true, ...keepSpecial(g) });
    pushEvent(_t`🙋 服务员带 ${custName} 回到门口，排在队伍最前面`);
  }
  // One second of waiting inside (at the door: D.DOOR.wait). Returns true when patience has run out.
  function waitOneSecond(g) {
    g.patienceLeft = Math.max(0, g.patienceLeft - 100 / Math.max(1, g.patienceSec));
    if (g.patienceLeft <= g.patienceMax / 3) { g.unhappy = true; slip(g, 'seat'); }
    return g.patienceLeft <= 0;
  }
  function stepGuests(live) {
    for (const g of [...state.guests]) {
      if (!state.guests.includes(g)) continue;
      if (g.waited && g.phase !== 'escort' && waitOneSecond(g)) {
        state.guests.splice(state.guests.indexOf(g), 1);
        displease(_t`😠 ${g.custName} 在店里等不到座位，生气离开了`, g, 'wait');
        continue;
      }
      g.elapsed++;
      // The live view reports the touch itself; the clock decides when nobody is looking, or when someone is stuck.
      if (g.phase === 'escort') { if (g.elapsed >= (live ? 25 : 4)) escortDone(g.uid); }
      else if (g.phase === 'walking') {
        if (!tableVacant(g.target)) headForTable(g);
        else if (g.elapsed >= g.walkSec + (live ? 12 : 0)) touchTable(g.uid);
      } else if (vacantTables().length) headForTable(g);
    }
  }
  const guestsPerHour = () => (paceNow()?.guests || D.FOOTFALL.perHour(state.rep)) * (1 + getFrontLureBonus() + atDoor.lure + (guestBook().lure > dinerNow() ? SG.lure : 0));   // the inspector's lure: 10% more for an hour
  // `room`: how many more guests may be let in; only limited with the switch for closing on.
  function stepArrivals(room = Infinity) {
    specialClock();
    const reserved = () => state.guests.filter(g => g.held).length;
    while (state.queue[0]?.held && vacantTables().length > reserved()) admitGuest(state.queue.shift());
    const free = () => vacantTables().length - state.guests.filter(g => g.phase !== 'escort').length;
    // The head of the queue comes in with a table kept for them: nobody from the street can take it on the way.
    while (state.queue.length && free() > 0) admitGuest({ ...state.queue.shift(), held: true });
    if (room <= 0 || Math.random() >= guestsPerHour() / 3600) return;
    const g = newGuest(), kind = !g.isDark && specialKind();
    if (kind?.id === 'convoy') { convoyComes(kind, free()); return; }
    // Passers-by see a full queue and walk on.
    // With people queuing, a passer-by never goes for a table: they join the end of the line or walk on.
    const sits = !state.queue.length && (free() > 0 || vacantTables().length > reserved() && Math.random() < D.FOOTFALL.rival);
    if (!sits && state.queue.length >= D.FOOTFALL.queueMax(state.rep, tableCount())) return;
    if (kind) { makeSpecial(kind, g, { spriteId: kind.look, custName: kind.name }); pushEvent(_t`🌟 ${kind.name} 来了`); }
    if (!kind && !g.isDark) g.spriteId = dinerLife.arrival(g.spriteId);
    if (sits) admitGuest(g); else state.queue.push(g);
  }

  let wasteSec = 0;
  function stepRestaurantTick(catchUp = false) {
    let changed = false;
    fameDay();   // a new day sets what the rating may take off today
    if (++wasteSec >= 60) {
      wasteSec = 0;
      state.wasted = (state.wasted ?? 0) * .95;     // once a minute: a diner that cooks nothing gets another try
    }
    const activeDishes = getActiveMenuDishes();
    const equipped = d => !missingStations(dishMethods(d)).length;
    const affordableDishes = activeDishes.filter(equipped);
    const lb = getLayoutBonuses();
    const coords = getTableAndStoveCoords();
    const maxSeats = tableCount();
    state.dirtyTables = [...new Set(state.dirtyTables)].filter(idx => Number.isInteger(idx) && idx >= 0 && idx < maxSeats && !state.seats[idx]);
    const vesselCount = getTotalVesselsInVault();
    // A dish needs a bowl from the first second at the stove until the guest has eaten.
    let freeBowls = vesselCount - state.seats.filter(s => s && (s.phase === 'eating' || s.phase === 'delivering' || (s.phase === 'cooking' && s.elapsed > 0))).length;
    const onDutyWaiters = getOnDutyStaff('waiter');
    const hasWaiter = onDutyWaiters.length > 0;
    const fullStaff = hasFullStaff();

    planStaff();
    const job = bossJob();
    const live = !away && !catchUp && dinerSeen() && !editMode && !visitScene && !document.hidden &&
      performance.now() - lastKitchenFrame < 1500;
    const ready = live ? chefReady && chefStation === workStation(job) : !state.returnTrip;
    if (!live && state.returnTrip) state.returnTrip--;

    stepDoor(live);

    // 1. Advance existing seats (entering -> thinking -> cooking -> delivering -> eating)
    // Guests waiting inside for a table make everyone who is being served less patient.
    // Dark decor drain stacks above the 0.25 decor-comfort floor.
    const dk = getDarkDecor();
    const calm = (Math.max(0.25, 1 - state.upgrades.decor * 0.10 - lb.patienceBonus) + dk.drain) * D.CROWD.rush(waitingInside());
    let firstThinkIdx = -1, bestThinkSeq = Infinity;
    for (let j = 0; j < state.seats.length; j++) {
      const sj = state.seats[j];
      if (sj && sj.phase === 'thinking' && !sj.greeted) {
        const seq = sj.arrivedSeq || sj.uid || (j + 1);
        if (seq < bestThinkSeq) { bestThinkSeq = seq; firstThinkIdx = j; }
      }
    }
    for (let i = 0; i < state.seats.length; i++) {
      const s = state.seats[i];
      if (!s) continue;
      changed = true;
      if (s.phase === 'cooking' || s.phase === 'delivering') {
        // Patience ONLY stops draining when the customer actually receives food (eating).
        s.patienceSeconds ??= s.methods?.length
          ? D.patienceSeconds(s.methods.length, state.upgrades.chef, state.rep) * waitLonger() : Math.max(1, s.cookDuration || 1);
        const max = s.patienceMax || 100;
        const remaining = (s.patienceLeft ?? max) - max * calm * (s.isDark ? 1 / D.DARK.guestPatience : 1) / s.patienceSeconds;
        s.patienceLeft = remaining < 1e-8 ? 0 : remaining;
        if (s.patienceLeft <= max / 3) { s.unhappy = true; slip(s, 'food'); }
        if (!s.patienceLeft) {
          pushSeatPopup(i, _t('💢 气走了'), '#eb6f7f');
          // What has not reached the stove yet goes back to the warehouse.
          const raw = s.phase === 'cooking' && !s.elapsed;
          if (raw) for (const [id, n] of Object.entries(s.took || {})) state.vault[id] = (state.vault[id] || 0) + n;
          displease(raw ? _t`😠 ${s.custName} 等不及「${s.dishName}」气走了，还没下锅的食材退回仓库` : _t`😠 ${s.custName} 等不及「${s.dishName}」气走了，食材浪费了`, s, 'wait');
          if (!raw) noteMeal(true);
          state.seats[i] = null;
          continue;
        }
        if (s.special === 'rush' && --s.rushLeft <= 0) { rushLeaves(i, s); continue; }   // 急脚: his dish must be on the table in time
        if (s.phase === 'cooking') {
          // A hired chef cooks once standing at the stove; after 10 s of waiting the work goes on anyway.
          const started = s.elapsed > 0;
          if ((started || freeBowls > 0) && (s.cook === BOSS ? s === job && ready : s.cook && (!live || staffAt.cook.has(i) || ++s.cookWait > 10))) { s.elapsed++; if (!started) freeBowls--; }
          if (s.elapsed >= s.cookDuration) {
            s.phase = 'delivering';
            s.elapsed = 0;
          }
          continue;
        }
        if (!s.carrier || (s.carrier === BOSS && s !== job)) continue;
        s.elapsed += 1;
        if ((!live || !coords.tables[i]) && s.elapsed >= (s.deliverDuration || 2)) serveDish(s);
        else if (live && (hasWaiter || s.carrier !== BOSS) && s.elapsed >= (s.deliverDuration || 2) + 8) serveDish(s);
        continue;
      }
      s.elapsed += 1;
      if (s.phase === 'entering') {
        if (s.arrived || s.elapsed >= (s.enterDuration || 2) + 3) {
          s.phase = 'thinking';
          s.elapsed = 0;
        }
      } else if (s.phase === 'thinking') {
        if (s.greeter && !s.greeted && (!live || s.welcomed) && s.elapsed >= 1 && s.elapsed <= (s.thinkDuration || 0)) {
          s.greeted = true;
          s.greetBonusSec = 3 + skillOf(s.greeter) * (s.greeter === BOSS ? 2 : 1);
          s.greeter = null;
          pushSeatPopup(i, _t('👋 热情招待'), '#7ef0e6');
        }
        if (s.elapsed > (s.thinkDuration || 0)) {
          if (!s.dishName && !takeOrder(i, affordableDishes, lb, coords)) { state.seats[i] = null; continue; }
          if (s.greetBonusSec) s.patienceSeconds += s.greetBonusSec;
          state.lastTicket = (state.lastTicket || 0) + 1;
          s.ticket = state.lastTicket;
          s.phase = 'cooking';
          s.elapsed = 0;
        }
      } else if (s.phase === 'eating' && s.elapsed >= s.eatDuration) {
        if (!state.dirtyTables.includes(i)) state.dirtyTables.push(i);
        const coPatience = Math.max(12, s.patienceSeconds || 12) * (fullStaff ? 1 : 2);
        const cUid = s.uid || state.nextUid++;
        state.checkoutQueue.push({
          uid: cUid,
          spriteId: s.spriteId ?? pickGuestSprite(s.isDark, cUid),
          custName: s.custName, custIco: s.custIco, isDark: !!s.isDark,
          dishId: s.dishId, dishName: s.dishName, price: s.price, edibleStars: s.edibleStars || 0, darkStars: s.darkStars || 0,
          safeDark: !!s.safeDark, unhappy: !!s.unhappy, tasteResult: s.tasteResult, linger: !!s.linger, slips: s.slips || [], ...keepSpecial(s),
          // Everything right: greeted unless ordering at once, food in good time, a dish at least as good as this diner promises.
          perfect: (s.greeted || !s.thinkDuration) && (s.patienceLeft ?? 100) >= (s.patienceMax || 100) / 2 && (s.edibleStars || 0) >= D.FAME.expect(state.rep),
          patienceMax: 100, patienceLeft: 100, patienceSec: coPatience, elapsed: 0, seatIdx: i
        });
        state.seats[i] = null;
      }
    }

    // 1b. Clean dirty tables (Waiters prioritize; else Chef/Boss when not delivering; wait for physical arrival in live mode)
    // Each dirty table is cleared by the worker it was given to, several at once when several waiters are on duty.
    planStaff();
    if (!state.cleanWork || typeof state.cleanWork !== 'object') state.cleanWork = {};
    for (const idx of [...state.dirtyTables]) {
      const who = state.cleaners[idx];
      if (who === undefined) continue;
      const work = state.cleanWork[idx] ||= { done: 0, wait: 0 };
      const need = who === BOSS ? 3 : Math.max(2, 3 - Math.floor(skillOf(who) / 6));
      work.wait++;
      if (!live || (who === BOSS ? cleanerAtTable === idx : staffAt.clean.has(idx)) || work.wait >= 14) work.done++;
      if (work.done >= need) {
        state.dirtyTables.splice(state.dirtyTables.indexOf(idx), 1);
        delete state.cleanWork[idx];
        delete state.cleaners[idx];
      }
      changed = true;
    }
    for (const k of Object.keys(state.cleanWork)) if (!state.dirtyTables.includes(Number(k))) delete state.cleanWork[k];

    // 1c. Counter Checkout Queue (in live mode, wait until customer reaches Counter and Boss is at Counter)
    for (let k = state.checkoutQueue.length - 1; k >= 0; k--) {
      const c = state.checkoutQueue[k];
      c.patienceLeft = Math.max(0, c.patienceLeft - (100 * calm * (c.isDark ? 1 / D.DARK.guestPatience : 1) / Math.max(1, c.patienceSec)));
      if (c.patienceLeft <= c.patienceMax / 3) { c.unhappy = true; slip(c, 'bill'); }
      if (c.patienceLeft <= 0) {
        displease(_t`😠 ${c.custName} 结账等太久，生气逃单了！`, c, 'wait', mealStars(c));
        noteMeal(true);
        state.checkoutQueue.splice(k, 1);
        changed = true;
      }
    }
    if (!catchUp && !away) stepDinerTrader(live);
    if (state.checkoutQueue.length > 0) {
      const front = state.checkoutQueue[0];
      front.elapsed = (front.elapsed || 0) + 1;
      if (live ? front.arrived : front.elapsed >= 1) {
        state.checkoutQueue.shift();
        advanceDailyQuest('serve_customer', 1); if (state.dinerName) noteGuide('serve_named');
        noteMeal(false);
        const base = Math.round(front.price * (front.linger ? D.LINGER.pay : 1) * guestPayMul(front));
        let poisoned = false;
        if (front.special === 'swap' && front.swap) paySwap(front);
        else if (front.isDark && front.darkStars >= 1) {
          const mult = D.DARK.payMult[Math.min(5, front.darkStars)] || 1;
          const pay = Math.round(base * mult);
          state.gold += pay; book('in', pay); dinerCue('coin');
          advanceDailyQuest('earn_gold', pay);
          noteGuide('dark_joy');
          receipt(front, _t`+${pay} 金币 暗黑狂喜`, '#b08cff');
          pushEvent(_t`☠️ ${front.custName} 狂喜「${front.dishName}」(${front.darkStars}💀)，豪付 ${mult}倍 → +${pay} 金币！`, _t`基础 ${base} × ${mult} 倍 = ${pay}`);
        } else if (!front.isDark && front.darkStars >= 2 && !firstDay() && Math.random() < front.darkStars * D.DARK.poisonRate * (front.safeDark ? D.DARK.aduKeep : 1)) {
          poisoned = true;
          const penalty = Math.round(front.price * D.DARK.poisonFine);
          book('fine', Math.min(state.gold, penalty)); state.gold = Math.max(0, state.gold - penalty);
          moveFame('ill', D.POISON_REP);
          receipt(front, _t`☠️ -${penalty} 金币`, '#eb6f7f');
          pushEvent(_t`🤢 ${front.custName} 吃「${front.dishName}」中毒了！赔医药费 -${penalty} 金币，名声 -${D.POISON_REP}`, _t`菜价 ${front.price}，赔了 ${D.DARK.poisonFine} 倍`);
        } else {
          let mult = 1;
          const tipProb = front.edibleStars >= 3 ? Math.min(0.15, (front.edibleStars - 2) * 0.05) : 0;
          if (tipProb > 0 && Math.random() < tipProb) mult = Number((1.1 + Math.random() * .4).toFixed(2));
          const pay = Math.round(base * mult);
          state.gold += pay; book('in', pay); dinerCue('coin');
          advanceDailyQuest('earn_gold', pay);
          receipt(front, mult > 1 ? _t`🔥+${pay} 金币` : _t`+${pay} 金币`, mult > 1 ? '#ffb648' : '#72cf82');
          if (mult > 1) pushEvent(_t`🍊 ${front.custName} 盛赞美味，多付 ${mult}倍小费 → +${pay} 金币`, _t`「${front.dishName}」${base} × 小费 ${mult}倍 = ${pay}`);
          else pushEvent(_t`${front.custName} 结账「${front.dishName}」+${pay} 金币`, _t`吃到 ${mealStars(front)} 星的菜，菜价 ${front.price}`);
        }
        meetAgain(front, poisoned ? 'ill' : front.slips?.at(-1) || (front.perfect ? 'good' : 'fine'), true);
        if (!poisoned && front.linger) pushEvent(_t`🍵 ${front.custName} 慢慢享用了一餐，多付 ${Math.round((D.LINGER.pay - 1) * 100)}%`, _t`菜价 ${front.price}，坐久了多收一点`);
        if (front.special) specialPaid(front, poisoned);
        // Into the rating: the stars eaten, and how satisfied. A poisoned guest ate and is not satisfied (the 10 points were taken above).
        if (poisoned) rateGuest(mealStars(front), 0);
        else {
          // A paid bill cheers the staff a little, a content guest more. Exhausted staff only get capped overwork relief.
          for (const emp of state.staff) if (emp.onDuty) {
            const gain = front.unhappy ? 1 : 3;
            if (emp.stamina > 0) emp.mood = Math.min(100, emp.mood + gain);
            else if (emp.mood > 0) emp.overworkCheer = Math.min(D.DARK.overworkCheerCap, (emp.overworkCheer || 0) + gain);
          }
          const slips = (front.slips || []).length || (front.unhappy ? 1 : 0), stars = mealStars(front), sick = front.tasteResult === 'broken';
          // 老舌头 who did not get what he wanted counts twice, not satisfied.
          const letDown = front.special === 'elder' && !(front.spOk && !sick);
          if (slips || letDown) {
            const why = (front.slips || []).map(k => SLIPS[k]).join(_t('、')), reasons = [...(front.slips || []).map(k => SLIP_WHY[k]), ...(letDown || sick ? ['poor'] : [])];
            let moved = rateGuest(stars, letDown ? 0 : D.FAME.content(slips), reasons.length ? reasons : ['wait']);
            if (letDown) moved += rateGuest(stars, 0);
            pushEvent((why ? _t`😞 ${front.custName} 不满意：${why}` : _t`😞 ${front.custName} 觉得不如这家店的名声`) + (moved < 0 ? _t`（名声 ${moved}）` : ''), _t`吃了「${front.dishName}」，${stars} 星`);
          } else {
            const moved = rateGuest(stars, 1, sick ? ['poor'] : []);
            if (front.perfect) noteGuide('perfect');
            if (moved > 0 && !away && receipts.length) receipts.at(-1).payText += ` ⭐+${moved}`;
            const ate = _t`吃了「${front.dishName}」，${stars} 星`;
            if (sick) pushEvent(_t`🤮 ${front.custName} 觉得菜配不上这家店的名声` + (moved < 0 ? _t`（名声 ${moved}）` : ''), ate);
            else if (moved > 0) pushEvent(front.perfect ? _t`💖 ${front.custName} 样样满意，到处夸奖这家店（名声 +${moved}）` : _t`🙂 ${front.custName} 吃得满意（名声 +${moved}）`, ate);
          }
        }
        changed = true;
      }
    }

    // 1d. Outdoor Queue patience drain
    for (let q = state.queue.length - 1; q >= 0; q--) {
      const w = state.queue[q];
      const gone = D.DOOR.wait(w, atDoor.calm);
      if (w.unhappy) slip(w, 'seat'); else if (w.slips) w.slips = w.slips.filter(x => x !== 'seat');
      if (gone) {
        displease(_t`🚶 ${w.custName} 在门外排队等太久离开了`, w, 'wait');
        state.queue.splice(q, 1);
        changed = true;
      }
    }

    // Deliveries come before the diner decides whether it has to close.
    if (refreshMaterialMarket()) changed = true;
    if (stepShopping(affordableDishes)) changed = true;

    // 2. Guests walk to empty tables, wait inside, or join the queue outside.
    // With nothing on the menu the diner is closed. Missing stock keeps nobody away: guests find out at the table.
    const onMenu = affordableDishes.some(d => Object.keys(d.materials || {}).length);
    const portions = vesselCount ? affordableDishes.reduce((sum, d) => sum + portionsOf(d), 0) : 0;
    // 'manual': closed by the player; 'shop': the boss, with no chef at work, closes the diner to go and buy food.
    const shut = state.closed ? 'manual' : onMenu && state.errand?.who === BOSS ? 'shop' : onMenu && state.autoClose && !portions;
    if (shut !== (state.shut || false)) {
      const shopped = shut === 'shop' || state.shut === 'shop' && !shut;
      const manual = shut === 'manual' || state.shut === 'manual' && !shut;
      state.shut = shut;
      if (onMenu && state.autoClose && !shopped && !manual) pushEvent(shut ? _t('🔒 食材或器皿用完，自动停业') : _t('🔓 又有菜可做，恢复营业'));
      changed = true;
    }
    // Closed for lack of food: guests who would have come still count as lost orders, about as many as the tables could serve.
    if (shut && shut !== 'manual' && Math.random() < Math.min(guestsPerHour() / 3600, maxSeats / D.FOOTFALL.visitSec)) loseOrder(affordableDishes);
    doorOpen = onMenu && !shut;
    if (doorOpen) {
      stepGuests(live);
      // With the switch on, let in only as many guests as there are portions left.
      const undecided = state.queue.length + state.guests.length + state.seats.filter(s => s && !s.dishName).length;
      stepArrivals(state.autoClose ? portions - undecided : Infinity);
      if (state.guests.length || state.queue.length) changed = true;
    } else {
      const choosing = state.seats.some(s => s && !s.dishName);
      if (state.queue.length || state.guests.length || (shut && choosing)) {
        state.queue = [];
        state.guests = [];
        if (shut) state.seats.forEach((s, i) => { if (s && !s.dishName) state.seats[i] = null; });   // no order yet: they go home, no harm done
        changed = true;
        if (!shut) pushEvent(_t('🚪 菜单上没有可做的菜，等位的客人散去了'));
      }
    }

    // 3. Upgraded Slow Auto-Gather
    const sourceDishes = (activeDishes.length ? activeDishes : state.dishes).filter(equipped);
    const gInterval = getGatherIntervalSec();

    // Free gathering starts while there is still something to cook.
    // What the chef orders ahead must not hide a need: gathering is free and goes on above his stock.
    const below = Math.max(GATHER_BELOW, chefOrders() ? 2 * Math.max(...sourceDishes.map(d => stockGoal(d, sourceDishes.length))) : 0);
    if (sourceDishes.some(d => portionsOf(d) < below)) {
      state.autoGatherSec = (state.autoGatherSec || 0) + 1;
      if (state.autoGatherSec >= gInterval) {
        state.autoGatherSec = 0;
        const outOfFood = !affordableDishes.some(canCookDishFromVault), missingIds = [], rare = [];   // gold-tier and rarer items must be found or bought
        for (const d of sourceDishes) {
          for (const [id, need] of Object.entries(d.materials || {})) {
            if ((state.vault[id] || 0) < need * below) (D.ITEMS[id].tier <= GATHER_TOP ? missingIds : rare).push(id);
          }
        }
        const m = state.market, limit = D.gatherLimit(state.upgrades.gatherQty), left = limit - (m.gathered || 0);
        if (missingIds.length && left <= 0) {
          const text = _t`📦 这小时的 ${limit} 份免费采集用完了，可以在「食材市场」订货`;
          if (outOfFood && state.events[0] !== text) pushEvent(text);
        } else if (missingIds.length) {
          const qty = Math.min(left, state.upgrades.gatherQty || 1), found = {};
          m.gathered = (m.gathered || 0) + qty;
          for (let q = 0; q < qty; q++) {
            const pick = missingIds[Math.floor(Math.random() * missingIds.length)];
            state.vault[pick] = (state.vault[pick] || 0) + 1;
            found[pick] = (found[pick] || 0) + 1;
          }
          pushEvent(_t('📦 自动采集带回 ') + Object.entries(found).map(([id, n]) => D.ITEMS[id].name + ' ×' + n).join(_t('、')));
        } else if (rare.length && outOfFood) {
          const text = _t('⚠️ 缺少') + [...new Set(rare)].slice(0, 3).map(id => D.ITEMS[id].name).join(_t('、')) + _t('，请探索、培育或向旅商购买');
          if (state.events[0] !== text) pushEvent(text);
        }
      }
      changed = true;
    } else if (state.autoGatherSec !== 0) {
      state.autoGatherSec = 0;
      changed = true;
    }

    if (changed && !away) {
      saveState();
      updateHUD();
      if (onPage('menu', 'price')) {
        // Replacing a focused price field closes the phone keyboard and drops the typed value.
        if (!document.activeElement?.matches('[data-price-dish]')) renderRestaurantMenu();
      }
      else if (onPage('rest', 'upg')) renderDinerInfo();
      else if (onPage('kitchen', 'market')) renderMaterialMarket();
      else if (onPage('kitchen', 'stock')) renderStock();
      else if (onPage('menu', 'lab')) refreshLabStock();
      else if (mainMode === 'codex') refreshCodex();
    } else if (!away && onPage('kitchen', 'market') && $('marketCountdown')) {
      $('marketCountdown').textContent = formatMMSS(getMarketTimeLeft().leftSec);
      if ($('batchCountdown')) $('batchCountdown').textContent = formatMMSS(batchLeft());
    }
  }

  const hasHiredChef = () => (state.staff || []).some(e => e.role === 'chef');
  function getMarketTimeLeft(nowMs = dinerNow()) {
    return {
      hourIdx: Math.floor(nowMs / 3600000),
      leftSec: 3600 - Math.floor((nowMs % 3600000) / 1000)
    };
  }
  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  const wantsAutoBuy = dish => state.menu[dish.id]?.auto !== false;
  // On sale, ticked in the menu, and with every station it needs.
  const getAutoBuyDishes = () => getActiveMenuDishes().filter(d => wantsAutoBuy(d) && !missingStations(dishMethods(d)).length);
  // What this hour's market can add for the ticked dishes: up to a few portions of each, or everything they use.
  function planRecipeBuy(budget, everything = false) {
    const need = {}, { portions, itemMax } = D.AUTO_BUY;
    for (const d of getAutoBuyDishes()) for (const [id, qty] of Object.entries(d.materials || {})) {
      need[id] = Math.min(itemMax, (need[id] || 0) + (qty || 1) * portions);
    }
    const plan = { lines: [], cost: 0, short: false };
    for (const offer of state.market.offers || []) {
      if (offer.stock <= 0 || !need[offer.id]) continue;
      const want = everything ? offer.stock : Math.min(offer.stock, need[offer.id] - (state.vault[offer.id] || 0));
      if (want <= 0) continue;
      const qty = Math.min(want, Math.floor((budget - plan.cost) / offer.price));
      if (qty < want) plan.short = true;
      if (qty <= 0) continue;
      plan.lines.push({ offer, qty });
      plan.cost += qty * offer.price;
    }
    return plan;
  }
  // Pays for a plan and returns the list of what was bought.
  function buyPlan({ lines, cost }) {
    state.gold -= cost; book('food', cost);
    return lines.map(({ offer, qty }) => {
      offer.stock -= qty;
      state.vault[offer.id] = (state.vault[offer.id] || 0) + qty;
      markDiscoveredItem(offer.id);
      return `${D.ITEMS[offer.id].name}×${qty}`;
    }).join(_t('、'));
  }
