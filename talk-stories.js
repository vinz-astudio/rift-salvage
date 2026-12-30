// Small stories, told a piece at a time by the people they belong to. One piece each: Chinese | English.
// id: { who: pictures that tell it, when: times of day it may begin in (any when left out), after: stories that must be
// heard to the end first, text }. talk.js reads this file.
// quest: an errand that goes with a story (quests.js). Writing it here is all it takes to add one. Lines are "Chinese | English".
//   title; start: what brings it, all of: heard (this story), cruise ('fight', 'trader', 'ruin', 'chest', 'catch', 'catch:junk'), item, level, rep,
//   boss, recipes, done (another quest), regular ([picture, days]); found: the line of the cruise card when a cruise brought it;
//   ask: { who, text } what that picture says before the player takes it; steps: { do: 'catch' | 'fight' | 'chest' | 'trader' | 'ruin', cat, n, foe,
//   see: at the marked rift, done: on the result card }; thanks: { who, text }; memory: { picture or staff_chef: lines said from then on };
//   opens: stories that wait until this quest is done (never one that was heard already).
(function (g) {
  g.RIFT_TALK_STORIES = {
    parcel: { who: [11], when: ['day', 'dusk'], text: `
这个包裹我送了十一年了。收件人那一栏只写着：“给最饿的人”。 | I've been carrying this parcel for eleven years. The label only says: “To the hungriest one”.
第一年我送给一个三天没吃的人。他看了看，说隔壁那家五天没吃了。 | The first year I took it to a man who hadn't eaten for three days. He looked at it and said the neighbours hadn't eaten for five.
隔壁说，山上有个孩子更饿。山上的孩子说，他有个妹妹。就这样，我走了十一年。 | The neighbours said there was a hungrier child up the hill. The child said he had a sister. And so I walked for eleven years.
上个月我终于明白了。没有人是最饿的。可是每个人都先想到别人。 | Last month I finally understood. Nobody was ever the hungriest. Everybody thought of someone else first.
所以我自己拆开了。里面是一把汤勺，和一张纸条：“谢谢你走了这么远。换你坐下来吃了。” | So I opened it myself. Inside was a soup spoon and a note: “Thank you for walking so far. Now it's your turn to sit down and eat.”
我没有嘴巴。但是我坐下来了。坐了很久。 | I have no mouth. But I sat down. I sat for a long time.
` },
    letters: { who: [14], when: ['dawn', 'day'], text: `
我每个礼拜写一封信给我儿子。他往北边去了，走的时候说，安顿好就回信。 | I write to my son every week. He went north. When he left he said he'd write back once he was settled.
头两年，一封回信都没有。我想，路远嘛。 | For the first two years, not one letter came. I told myself: well, it's a long way.
第三年开始有回信了！他说那边很好，有地方住，有热饭吃，叫我别担心。 | In the third year the letters started coming! He said all was well up there. A roof, hot meals, don't worry.
信里的字真漂亮，一笔一画，整整齐齐的。 | The handwriting is lovely. Every stroke so neat and careful.
……我儿子的字，像鸡爪子一样。 | ... My son writes like a chicken walked over the page.
我知道的，孩子，我早就知道了。可是写信的那一位，一定也很需要有人回信。所以我还是每个礼拜写。 | I know, dear. I've known for a long time. But whoever is writing must need somebody to write to. So I still send one every week.
` },
    penman: { who: [3], after: ['letters'], text: `
我有一个秘密任务。优先级：最高。请不要告诉别人。 | I have a secret mission. Priority: highest. Please don't tell anyone.
很多年前，我在北边的雪地里找到一个邮包，全是一位母亲写给儿子的信。她的儿子，已经不在了。 | Years ago I found a mailbag in the snow up north. It was full of letters from a mother to her son. Her son was no longer alive.
我的程序说：无法投递，销毁。我读了第一封。我没有销毁。 | My program said: undeliverable, destroy. I read the first letter. I did not destroy it.
我花了两年学写字，然后用她儿子的名字回信。每个字都写得很整齐，怕她看不清楚。 | I spent two years learning to write. Then I answered her in her son's name. I made every letter very neat, so she could read it easily.
后来我才想到，她儿子的字，可能没有这么整齐。 | Only later did it occur to me that her son's handwriting was probably not this neat.
上个礼拜她的信里多了一行：“天冷了，机器也要记得擦油。” | Last week her letter had one extra line: “It's getting cold. Machines need oiling too.”
她早就知道是我了，她还是每个礼拜写。情绪模块没有安装，这一点我已经检查了四十遍。 | She knew it was me all along, and she still writes every week. I have no emotion module installed. I have checked forty times.
`,
      quest: {
        title: `给机器擦油 | Oil for the Machine`,
        start: { heard: true },
        ask: { who: 3, text: `
老板，那封信叫我记得擦油。可是我自己去买油，就等于承认我读到了那一行。你巡航的时候，能不能帮我找一罐好油？ | Boss, the letter told me to remember my oil. But if I buy it myself, I am admitting that I read that line. When you go cruising, could you find me a can of good oil?
` },
        steps: [
        { do: 'fight', foe: 2,
          see: `这伙强盗的车上绑着一个封好的油罐。打赢他们，才拿得到。 | A sealed oil can is strapped to these raiders' cart. You have to beat them to get it.`,
          done: `你把油罐打开，里面只剩一层黑渣。罐底刻着一行字：“好油要问走远路的旅商。” | You open the can and find only black sludge. Scratched on the bottom: “For good oil, ask a trader who walks far.”` },
        { do: 'trader',
          see: `这位旅商的车轴一点声音都没有。进去问问他用的是什么油。 | This trader's axles make no sound at all. Go in and ask what oil he uses.`,
          done: `旅商分给你小半罐缝纫机油。他说这种油很清，天再冷也不会冻住。 | The trader shares half a can of sewing machine oil with you. He says it is very thin and never freezes, however cold it gets.` }
        ],
        thanks: { who: 14, text: `
老板，我儿子来信说，他擦过油了。他还说，那罐油是这家店的老板帮他找到的。 | Boss, my son wrote that he has oiled himself. He also wrote that the boss of this diner found the oil for him.
信上写着：“妈，我右手的关节不响了，写字稳多了。”人的手腕，哪里要擦油呢。 | His letter says: “Mum, my right wrist has stopped squeaking and my writing is much steadier.” A person's wrist does not need oil.
给我回信的那一位，这回忘了装成我儿子那样的人。我看着那一行，又想笑，又想哭。 | Whoever writes to me forgot to be a person this time. I looked at that line and wanted to laugh and cry at once.
我腿脚不好，走不远，买不到好油。天一天比一天冷，我一直担心他会冻僵。 | My legs are bad and I cannot walk far enough to buy good oil. Every day is colder, and I was afraid he would freeze stiff.
谢谢你替我跑这一趟。请别告诉他我来过，他喜欢把这件事当成自己一个人的秘密。 | Thank you for making that trip for me. Please do not tell him I came. He likes to think this secret is his alone.
` },
        memory: {
        14: `
这个礼拜的信里，他问我你好不好。我回他：那家店有热饭，老板人很好。 | In this week's letter he asked how you are. I wrote back that the diner has hot food and the boss is kind.
他的字还是那么整齐，只是信纸角上多画了一个小油罐。我把那一张放在最上面。 | His writing is as neat as ever, only now a little oil can is drawn in the corner. I keep that page on top.
`,
        3: `
缝纫机油还剩三滴。我把它收在最里面的零件盒，标签上写着：老板找来的。 | Three drops of the sewing machine oil are left. I keep them in my innermost parts box, labelled: Found by the boss.
`
        }
      } },
    knock: { who: [1], text: `
有一回塌方，我一个人困在下面。黑漆漆的，我就敲石头，咚，咚，咚。 | There was a cave-in once. I was stuck down there alone in the dark, so I knocked on the rock. Knock, knock, knock.
敲到第二天，石头那边回我了。咚，咚，咚。 | On the second day the rock knocked back. Knock, knock, knock.
我敲两下，它敲两下。我敲《生日快乐》，它把后半段敲完了。 | I knocked twice, it knocked twice. I knocked the start of Happy Birthday, and it knocked the rest.
挖通的那天，墙那边探出一张脸，跟我一样黑，跟我一样哭。他也以为自己被困住了。 | The day we broke through, a face looked out at me. As black as mine, and crying like mine. He'd thought he was the one who was trapped.
我们俩在洞里吵了一架，争是谁救了谁。到今天都没吵完。 | We had a row right there in the tunnel over who saved whom. We're still having it.
他现在是我亲家。那面墙的石头，我们一人留了一块。 | His daughter married my son. We each kept a stone from that wall.
` },
    sea: { who: [2], when: ['dusk'], text: `
我出门是为了找海。小时候有个戴草帽的爷爷跟我说，海一直在动，永远不会睡着。 | I set out to find the sea. When I was little, an old man in a straw hat told me the sea never stops moving and never sleeps.
我照着旧地图走了四个月。海没有了，只剩一片很长的沙滩，和一艘躺着的船。 | I followed an old map for four months. The sea was gone. There was only a long, long beach and a ship lying on its side.
我坐在船边哭了一场。哭完不甘心，就往最低的地方一直走。 | I sat by the ship and cried. When I was done crying I still wasn't ready to give up, so I kept walking downhill.
走到最低最低的地方，有一个水洼，只有澡盆那么大。可是它在动，一下，一下，像在呼吸。 | At the very lowest place there was a pool no bigger than a bathtub. But it was moving. In, out. Like breathing.
海没有死。它只是变小了，在等有人来找它。 | The sea isn't dead. It just got small, and it was waiting for someone to come and find it.
我装了一小瓶，要带去给那个戴草帽的爷爷。你有没有看到他？ | I filled a little bottle to take to the old man in the straw hat. Have you seen him?
`,
      quest: {
        title: `草帽爷爷在哪里 | Where Is the Straw Hat?`,
        start: { heard: true },
        ask: { who: 2, text: `
老板，你常出去巡航。路上要是有人见过戴草帽的爷爷，能不能帮我问问他往哪里走了？ | Boss, you go out cruising a lot. If anybody on the road has seen an old man in a straw hat, could you ask where he went?
` },
        steps: [
        { do: 'trader',
          see: `这位旅商走过很多路。进去问问草帽爷爷的事。 | This trader has walked a lot of roads. Go in and ask about the old man in the straw hat.`,
          done: `旅商说，戴草帽的老人常去干河床捡贝壳，昨天还在那里找眼镜。 | The trader says the old man in the straw hat often picks up shells in the dry riverbed. He was there yesterday, looking for his glasses.` },
        { do: 'catch', cat: 'sea',
          see: `干河床有水产反应。泥地上有一串很新的脚印。 | Something from the water is stirring in the dry riverbed. There are fresh footprints in the mud.`,
          done: `你在泥里捡到一副老花眼镜，镜腿上缠着草绳。脚印往有怪物的方向去了。 | You found a pair of reading glasses in the mud, with straw string wound round one arm. The footprints lead towards the monsters.` },
        { do: 'fight', foe: 0,
          see: `一只怪物把一顶草帽当成了窝。打赢它，把帽子拿回来。 | A monster has made its nest in a straw hat. Beat it and take the hat back.`,
          done: `草帽拿回来了，人不在这里。帽子里缝着一张布条：「丢了就去有饭香的地方问。」 | You have the straw hat, but the old man is not here. A strip of cloth is sewn inside: “If lost, ask where it smells of food.”` }
        ],
        thanks: { who: 5, text: `
老板，听说我的草帽和眼镜都在你这里。我回头找了三趟，原来是被你捡走了。 | Boss, I hear you have my straw hat and my glasses. I went back for them three times. So it was you who picked them up.
帽子里那张布条是我太太缝的。她说我这个人，早晚会把自己也弄丢。 | My wife sewed that strip of cloth into the hat. She said that sooner or later I would lose myself as well.
旅商还告诉我，有个粉红头发的姑娘托你到处打听我。我想了一路，才想起她是谁。 | The trader also told me a girl with pink hair had you asking after me everywhere. I thought about it the whole way here before I remembered who she was.
她小时候，我跟她说过海永远不会睡着。没想到有人会把一个老头的话记这么多年。 | When she was little, I told her the sea never sleeps. I never expected anyone to remember an old man's words for so many years.
谢谢你。走路的人最怕的，就是丢了东西没有地方可以回头问。现在我有了。 | Thank you. What a walking man fears most is losing something and having nowhere to go back and ask. Now I have somewhere.
` },
        memory: {
        5: `
眼镜腿上的草绳我没有拆。那是你捡到它时的样子，我留着当记号。 | I never took the straw string off my glasses. That is how they looked when you found them, so I keep it as a mark.
今天我什么都没丢，老板。我只是绕过来让你看一眼：帽子在，眼镜也在。 | I have not lost anything today, boss. I only came round so you could see for yourself: hat here, glasses here.
`,
        2: `
爷爷说他的眼镜是你捡回来的。那我们算是一起找到他的，对不对？ | The old man says you are the one who brought his glasses back. So we found him together, didn't we?
`
        },
        opens: ['bottle']
      } },
    bottle: { who: [5], when: ['dusk'], after: ['sea'], text: `
昨天有个粉红头发的姑娘塞给我一个小瓶子，说是我托她找的。我哪有托人找东西？ | Yesterday a girl with pink hair pushed a little bottle into my hand. Said it was what I'd asked her to find. I never asked anyone for anything.
我打开闻了一下。……老天，是海。 | I opened it and had a sniff. ... Good heavens. It was the sea.
很多年前，我跟一个小娃娃吹牛，说我见过海。其实我没有，我只是听我太太讲的。 | Years ago I was showing off to a little child and said I'd seen the sea. I hadn't. I only knew it from my wife's stories.
我太太生在海边。她走的那天说，要是能再闻一次就好了。 | My wife was born by the sea. On her last day she said: if only I could smell it once more.
今天早上我把瓶子带去她那里，打开，放了一整个上午。风很轻，她应该闻到了。 | This morning I took the bottle to where she rests, opened it, and left it there till noon. There was hardly any wind. I think she got it.
瓶子空了，我洗干净留着。下次再有孩子问我海是什么样子，我可以说真话了。 | The bottle's empty now. I've washed it and kept it. Next time a child asks me about the sea, I can tell the truth.
` },
    general: { who: [12], when: ['dusk'], text: `
你有没有看到我的猫？它叫将军。它是橘色的，很胖，不听命令。 | Have you seen my cat? She's called the General. She's orange, very fat, and doesn't take orders.
我贴了寻猫启事，上面画了它的脸。有人拿来一个南瓜。 | I put up posters with her face on them. Somebody brought me a pumpkin.
水塔的叔叔说看过它，它在那里叫大福。修车的姐姐说看过它，它在那里叫螺丝。 | The man at the water tower has seen her. There she's called Lucky. The mechanic lady has seen her. There she's called Bolt.
我算了一下，将军一天吃七顿晚饭，在七个地方，有七个名字。 | I worked it out. The General eats seven dinners a day, in seven places, under seven names.
昨天晚上我跟踪它。它把每一家都走了一遍，在每个人的腿上坐一会儿，都是一个人住的人。 | Last night I followed her. She went round every one of them and sat on each lap for a while. They were all people who live alone.
然后它回家，睡在我脚边。所以它不是走丢，它是在上班。 | Then she came home and slept on my feet. So she wasn't lost. She was at work.
` },
    seedling: { who: [16], when: ['dawn', 'day'], text: `
我有一颗种子，圆圆的，黑亮黑亮的，是跟一个包头巾的商人买的。他说很稀有。 | I have a seed. Round, black and shiny. I bought it from a merchant in a turban. Very rare, he told me.
浇了三个月，没有动静。我给它念诗，给它唱歌，还换了一盆更贵的土。 | I watered it for three months. Nothing. I read it poems, I sang to it, I moved it into better soil.
第五个月，我把它挖出来看。……上面有四个小洞。 | In the fifth month I dug it up for a look. ... It had four little holes in it.
它是一颗纽扣。 | It was a button.
我坐在那里笑了好久，然后把它种了回去。都五个月了，有感情了。 | I sat there laughing for ages. Then I planted it again. It had been five months. I'd grown fond of it.
你猜怎么着？上个礼拜那盆土里长出了一棵小苗。土里本来就有种子，只是没人给它浇过水。 | And guess what? Last week a sprout came up in that pot. There'd been a real seed in the soil all along. Nobody had ever watered it.
它就在我背包里。我给它取名叫小绿，姓纽。 | It's in my backpack now. I named it Sprig. Sprig Button.
` },
    button: { who: [10], when: ['day'], text: `
朋友，我教你做生意。我从一颗纽扣开始，黑色的，四个洞。 | My friend, let me teach you business. I started with one button. Black, four holes.
我拿纽扣换了一根针，针换了一件补好的大衣，大衣换了一头羊。 | I traded the button for a needle, the needle for a mended coat, the coat for a goat.
羊换了一辆车，车换了一口井，有井的人就是王！我整整当了一个月的王。 | The goat for a cart, the cart for a well. And a man with a well is a king! I was a king for a whole month.
后来旱灾来了，全镇的人都来我的井边。我收了他们什么呢？……我什么也没收。 | Then the drought came, and the whole town came to my well. What did I charge them? ... I didn't charge them a thing.
井干了，我又什么都没有了。临走的时候，有个小孩给了我一样谢礼。 | The well ran dry, and I had nothing again. As I was leaving, a child gave me something to say thank you.
一颗纽扣。黑色的，四个洞。朋友，这是我做过最好的买卖。 | A button. Black, four holes. My friend, it was the best deal I ever made.
` },
    buttonagain: { who: [10], when: ['day'], after: ['button', 'seedling'], text: `
朋友，我有件事睡不着。那颗纽扣，我后来卖掉了，我跟那位姑娘说……是种子。 | My friend, something's keeping me awake. That button, I sold it in the end. I told the young lady it was... a seed.
那天我三天没吃饭，嘴巴比良心快。 | I hadn't eaten for three days. My mouth was faster than my conscience.
上个礼拜我去找她，想把钱还她。她把我拉到花盆前面，说：你看，长出来了！ | Last week I went to find her and give the money back. She dragged me over to a flower pot and said: look, it's growing!
我看着那棵苗，说不出话。一个卖东西的人，说不出话！ | I looked at that sprout and I couldn't speak. A salesman, lost for words!
从那天起，我口袋里真的放种子了。你看，这颗是真的。……我想是真的。 | Since then I really do carry seeds in my pocket. See, this one's real. ... I think it's real.
` },
    jars: { who: [6], when: ['dawn'], text: `
我在收集声音。用罐子装的。这罐是下雨，这罐是火车，这罐是空的，是安静。 | I collect sounds, in jars. This one's rain, this one's a train, and this one's empty. That's quiet.
我在找一个很难找的声音。妈妈说，以前早上起来的时候，外面会有很多很多鸟。 | I'm looking for one that's really hard to find. Mum says that before, when you woke up, there were lots and lots of birds outside.
我天亮之前就爬到楼顶等。第一天没有。第二天没有。第三天我睡着了。 | I climbed up on the roof before sunrise to wait. First day, nothing. Second day, nothing. Third day I fell asleep.
第四天，那个修东西的姐姐也来了，带了一台收音机。她说，我们一起等。 | On the fourth day the repair lady came too, with a radio. She said, let's wait together.
然后有一只！一只！它叫了三声！我忘记打开罐子了！ | And then there was one! One bird! It sang three times! And I forgot to open the jar!
没关系，我记得。我学给你听：啾，啾，啾——第三声比较长。 | It's all right, I remember it. I'll do it for you: tweet, tweet, tweeeet. The third one's longer.
` },
    radio: { who: [7], when: ['night'], text: `
我手上有一台收音机，什么零件都换过了，它就是只收得到一个台。 | I've got this radio. I've replaced every part in it, and it still only picks up one station.
那个台每天晚上八点播，只有一个人在说话。他念天气，念菜谱，念完说：“有人在听吗？” | It's on at eight every evening. Just one man talking. He reads the weather, he reads a recipe, and then he says: “Is anyone listening?”
我听了一年。每次他问，我都对着收音机说“有”。他当然听不见。 | I listened for a year. Every time he asked, I said “yes” to the radio. He couldn't hear me, of course.
所以我做了一台发报机。用两台微波炉和一个行军床。别问。 | So I built a transmitter. Out of two microwaves and a camp bed. Don't ask.
那天晚上八点，他念完菜谱，说：“有人在听吗？”我按下去，说：“有。盐是不是放太多了？” | That evening at eight he finished his recipe and said: “Is anyone listening?” I pressed the key and said: “Yes. Isn't that a lot of salt?”
收音机里安静了好久好久。然后我听见他在笑，笑到咳嗽。他说：“你等我六年了吗？我等你六年了。” | The radio went quiet for a long, long time. Then I heard him laughing till he coughed. “Six years,” he said. “I've been asking for six years.”
现在每天晚上八点，有两个人在说话。昨天还有第三个人插嘴，说我们俩都不会煮面。 | Now there are two people talking at eight every evening. Yesterday a third one cut in to say neither of us can cook noodles.
` },
    tower: { who: [8], when: ['dusk', 'night'], text: `
我每次降落都对空塔台喊话：“请求降落。”喊了九年，没人回。习惯了。 | Every time I land I call the empty tower: “Requesting permission to land.” Nine years, never an answer. You get used to it.
上个月大雾，什么都看不见，油也快没了。我还是喊了一声。 | Last month there was thick fog. I couldn't see a thing and I was nearly out of fuel. I called anyway.
塔台回我了。是个小孩的声音，闷闷的，像戴着面具：“你往有光的地方来。” | The tower answered. A child's voice, muffled, like someone in a mask: “Come to where the light is.”
地上真的有光，一排，歪歪扭扭的。我就顺着它下来了。 | And there really was a light down there. A whole row of them, all crooked. I followed them down.
落地我才看清楚，那是一整排罐子，里面放着蜡烛。旁边站着一个穿黄雨衣的小不点。 | Once I was on the ground I saw what they were: a row of jars with candles in them. And next to them, a tiny thing in a yellow raincoat.
我问，你怎么知道要放灯？那孩子说：“你每次都问可不可以降落，我觉得应该要有人说可以。” | I asked how they knew to put out lights. The kid said: “You always ask if you can land. I thought somebody should say yes.”
` },
    band: { who: [13], text: `
我以前有个乐队，叫“末日噪音”。四个人，一个鼓，一堆怒气。 | I used to have a band called Doomsday Noise. Four of us, one drum and a lot of anger.
每次演出都只有一个观众。一个老太太，坐第一排，织毛衣。 | At every gig there was exactly one person in the audience. An old lady in the front row, knitting.
我们越吵，她织得越快。有一次我砸了吉他，她抬头说：“小心手，亲爱的。” | The louder we played, the faster she knitted. Once I smashed my guitar and she looked up and said: “Mind your fingers, dear.”
后来乐队散了。最后一场，我问她，你到底为什么来？ | Then the band split up. At the last gig I asked her: why do you even come?
她说：“我耳背，什么都听不见。可是你们看起来好像很需要有人在。” | She said: “I'm deaf as a post, I can't hear a thing. But you looked like you needed somebody to be there.”
她织的那件毛衣是给我的。黑色的，正面有个骷髅，骷髅在笑。 | The jumper she'd been knitting was for me. Black, with a skull on the front. The skull's smiling.
……我就是风吹到眼睛。你走开啦。 | ... It's just the wind in my eyes. Go away.
` },
    space: { who: [15], when: ['night'], text: `
我跟你说实话，你别说出去。我没有上过太空。一次都没有。 | I'll tell you the truth, but keep it to yourself. I've never been to space. Not once.
这套衣服是我爸的。他每天穿着它坐在屋顶上，跟我说他在等通知。 | This suit was my dad's. He sat on the roof in it every day and told me he was waiting for the call.
后来我在他抽屉里找到一封旧信：“很遗憾，您未能入选。” 日期是我出生以前。 | Later I found an old letter in his drawer. “We regret to inform you that you were not selected.” It was dated before I was born.
他没有骗我。信的背面他写了一行字：“孩子问的时候，就说快了。孩子喜欢看星星。” | He wasn't lying to me. On the back he'd written: “When the kid asks, say it'll be soon. That kid loves the stars.”
所以我现在也穿着它走来走去。小孩子问我上面是什么样子，我就讲我爸讲给我的那个版本。 | So now I'm the one walking around in it. When children ask what it's like up there, I tell them the version my dad told me.
昨晚有个小女孩听完，跟我说：“快了，对不对？”我说，对，快了。 | Last night a little girl listened to it all and said: “It'll be soon, right?” I told her yes. Soon.
` },
    lastpatch: { who: [9], when: ['dusk'], text: `
我奶奶给我的披风只有一个颜色。她说：“走到哪里，就跟哪里讨一块布。” | The poncho my grandmother gave me was all one colour. She said: “Wherever you go, ask for a piece of cloth.”
蓝的这块是桥上讨来的，那个人把自己的帐篷剪了一个角。绿的这块是一个很凶的人给的，他给的时候也很凶。 | This blue one's from a bridge. A man cut a corner off his own tent. The green one's from a very grumpy man. He was grumpy about giving it, too.
奇怪的是，从来没有人说不。连没有衣服的人，都给了我一段绳子。 | The strange thing is, nobody ever said no. Even a man with hardly a shirt gave me a length of string.
前年我回家，想给奶奶看。她眼睛已经看不见了。她用手摸，一格，一格，说：“这个人很冷。这个人刚吵完架。这个人想家。” | Two years ago I went home to show her. She'd gone blind by then. She felt it with her fingers, square by square. “This one was cold. This one had just had an argument. This one was homesick.”
摸到最后一格，是空的。她说：“这格不要补，留着。走累了，就从这里回来。” | The last square was empty. “Don't fill that one,” she said. “Leave it. When you're tired of walking, that's the way back in.”
` },
    blank: { who: [17], text: `
我是画地图的。总部说，把整个世界画完，我就可以休息了。 | I make maps. Headquarters said that once I've mapped the whole world, I can rest.
画了八十七年，只剩最后一块空白，在北边的山谷里。我走了三天才到。 | After eighty-seven years there was one blank left, a valley in the north. It took me three days to get there.
谷里有田，有炊烟，有小孩在唱歌。一个老奶奶给我盛了一碗汤，虽然我喝不了。 | The valley had fields, chimney smoke, children singing. An old woman gave me a bowl of soup, even though I can't drink.
二十年前，我把南边一片绿洲画上了地图。第二年，强盗就拿着我的地图找过去了。 | Twenty years ago I put an oasis in the south on the map. The next year, raiders found it using my map.
所以我在那块空白上写了：“此处有雾，不能通行。”这是我第一次在地图上说谎。 | So in that blank I wrote: “Fog. No way through.” It was the first lie I ever put on a map.
地图没画完，我就不能休息。没关系。每年秋天，我都回去端一碗我喝不了的汤。 | The map isn't finished, so I can't rest. That's fine. Every autumn I go back for a bowl of soup I can't drink.
`,
      quest: {
        title: `地图上的雾 | Fog on the Map`,
        start: { cruise: 'fight' },
        found: `强盗身上掉出一张手抄的地图。北边山谷那一块，有一行字被刀刮过。 | A hand-copied map fell out of the raider's coat. In the valley to the north, one line of writing has been scraped with a knife.`,
        ask: { who: 17, text: `
检测到我画的地图。你带回来的那张是抄本，原图的编号我还记得。 | My map detected. The one you brought back is a copy. I still remember the number of the original.
被刮掉的那行字是我写的。它必须留在地图上，原因我现在不能说。 | The line that was scraped off is one I wrote. It has to stay on the map. I cannot tell you why yet.
强盗一共抄了四张。还差三张。请帮我找回来，别让他们查清山谷里有什么。 | The raiders made four copies. Three are still out there. Please find them before the raiders learn what’s in the valley.
` },
        steps: [
        { do: 'fight', foe: 2,
          see: `这伙强盗拿着地图在找路。打赢他们，把抄本拿回来。 | These raiders are finding their way with a map. Beat them and take the copy back.`,
          done: `第一张上写着「此处有雾」，旁边多了个问号。背面记着一笔账：「地图一张，换旅商两壶水。」 | The first copy says “Fog here.” Someone added a question mark. On the back is a note. “One map traded for two flasks of water.”` },
        { do: 'trader',
          see: `旅商的水壶底下压着一角旧纸。露出来的那段山脊，你刚见过。 | A corner of paper sticks out from under the trader’s flask. You recognise the ridge.`,
          done: `旅商把第二张递给你。「那伙人拿它换了水，还问我去北边怎么走。我说有雾，他们就回旧营地去了。」 | The trader hands you the second copy. “They traded it for water and asked the way north. I told them about the fog. They went back to their old camp.”` },
        { do: 'ruin',
          see: `强盗在这座遗迹里扎过营。最后一张抄本应该在里面。 | Raiders made camp in this ruin. The last copy should be inside.`,
          done: `最后一张钉在营地的墙上，有人在山谷上画了一个箭头。你把它撕了下来。 | The last copy was nailed to the camp wall. Somebody had drawn an arrow pointing at the valley. You tore it down.` }
        ],
        thanks: { who: 17, text: `
加上你最早带来的那张，四张都齐了。问号和箭头已擦除。刮掉的那行字，我又写了一遍。 | With the one you brought me first, that makes four. Question mark and arrow erased. I’ve written the missing line back in.
二十年前，我把一片绿洲标在图上。第二年，强盗照着图找到了它。第三年，我去那里改图，擦掉了村子的名字。 | Twenty years ago, I marked an oasis on a map. A year later, raiders followed it there. The year after that, I went back to update the map. I erased the name of the village.
北边那个山谷里住着人，所以我写了有雾。那是我第一次在地图上说谎，你帮我守住了它。 | People live in that valley in the north, so I wrote that there was fog. It was the first lie I ever put on a map, and you helped me keep it.
我在地图上加了一个新的点，就是你这家店。旁边写着：「此处有饭，可以通行。」这一行是真的。 | I have added one new point to the map: your diner. Next to it I wrote: “Food here. Way open.” That line is true.
` },
        memory: {
        17: `
我每到一个路口都会核对地图。你这家店的那个点还在，位置误差为零。 | I check the map at every crossroads. The point for your diner is still there. Position error: zero.
有人问我北边是不是真的有雾。我回答：有。然后我给他指了来你这里的路。 | Somebody asked me if there is really fog in the north. I answered: yes. Then I showed him the way to your diner.
`,
        8: `
画地图的机器人给我看过新图，你这家店在上面。我从天上认路，现在就认那个点。 | The map robot showed me the new map, and your diner is on it. When I find my way from the air, that is the point I look for now.
`
        }
      } },
    club: { who: [4], when: ['night'], text: `
嘘。每逢月黑之夜，我们会在地窖聚会。十三个人，十三件斗篷，十三口锅。 | Shh. On every moonless night we gather in a cellar. Thirteen people, thirteen cloaks, thirteen pots.
外面的人说我们在召唤恶魔。我们没有否认，因为真相更可怕。 | People say we summon demons. We've never denied it, because the truth is worse.
真相是……我们都不会煮饭。这是一个烧焦互助会。 | The truth is... none of us can cook. It's a support group for people who burn things.
我们轮流端出自己的作品，大家必须吃一口，然后说一句好话。昨天有人对着一块炭说：“它很有主见。” | We take turns serving what we made. Everybody has to take one bite and say one nice thing. Yesterday somebody told a lump of coal: “It knows its own mind.”
本来只是客气。后来有一天，我发现我真的爱上那个味道了。那是有人不放弃的味道。 | At first we were only being polite. Then one day I noticed I'd truly come to love that taste. It's what not giving up tastes like.
上个月第七号成功煎了一颗完美的蛋。我们全体起立鼓掌，然后把他开除了。他哭着说谢谢。 | Last month Number Seven fried a perfect egg. We gave a standing ovation, and then we threw him out. He thanked us in tears.
` },
    lunchbox: { who: [1], when: ['day'], after: ['knock'], text: `
我有个铁饭盒，丢在三号矿道里二十年了。老伴给我装的，那天早上我们吵了架，我没打开。 | I had a tin lunchbox. Lost it down shaft three twenty years ago. The wife packed it. We'd had a row that morning, so I never opened it.
后来矿道封了，我老想着，里面到底是什么菜。 | Then they sealed the shaft. I've always wondered what was in it.
我问过她，她说：“你自己不打开，活该。” 问了二十年，都是这一句。 | I asked her. “You should have opened it,” she says. “Serves you right.” Twenty years, same answer.
上个月他们重开了三号矿道，我亲家把饭盒给我捡回来了。我手抖得像筛沙子。 | Last month they reopened shaft three, and my old friend from behind the wall found it for me. My hands were shaking like a sieve.
菜早就成灰了。底下压着一张纸：“晚上早点回来，我也有不对。” | The food had turned to dust long ago. Underneath there was a note: “Come home early tonight. I was wrong, too.”
我拿回去给她看。她脸红了，说：“你看看你，迟到了二十年。” | I took it home and showed her. She went red. “Look at you,” she said. “Twenty years late.”
` },
    lullaby: { who: [13], when: ['night'], after: ['band'], text: `
那个织毛衣的老太太，还有后续。最近每个礼拜天晚上，她家窗外都有人弹吉他。 | There's more about the old lady who knitted. Every Sunday night now, somebody plays guitar outside her window.
弹得很小声，一点都不像玩噪音的人。 | Very softly. Nothing like a noise musician.
可是她耳朵听不见啊。所以那个人把吉他贴在她家的墙上弹，让墙替她听。 | But she's deaf. So whoever it is presses the guitar against her wall, so the wall can hear it for her.
她坐在屋里，手掌贴着墙。她说，这首歌的拍子，跟她织毛衣的拍子一模一样。 | She sits inside with her palm on the wall. She says the song keeps exactly the beat of her knitting.
谁弹的？我怎么知道。……这件骷髅毛衣有点紧了，她说下一件会织大一点。 | Who plays it? How would I know. ... This skull jumper's getting tight. She says the next one will be bigger.
` },
    lantern: { who: [6, 8], when: ['dusk', 'night'], after: ['jars', 'tower'], text: `
你知道吗，飞机场现在有灯了。真的灯，是修东西的姐姐接的电。 | Did you know the airfield has lights now? Real ones. The repair lady wired them up.
塔台里放了一把很高的椅子，椅子上放了一个垫子，因为值班的人有点矮。 | There's a very tall chair in the tower, with a cushion on it, because the person on duty is a bit short.
值班的规则写在墙上：“一，有人问，就要回答。二，下雨天可以带罐子。” | The rules are written on the wall. “One: if somebody asks, answer. Two: on rainy days, jars are allowed.”
上个礼拜有一架从没见过的飞机，从很远的地方来。它问：“请问……还有人吗？” | Last week there was a plane nobody had seen before, from very far away. It asked: “Excuse me... is anybody left?”
塔台说：“有。请降落。这里有饭吃。” | And the tower said: “Yes. Please land. There's food here.”
` },
    emptybowl: { who: [5, 9, 15, 17], when: ['dusk', 'night'], text: `
从前有个客人，每天来一家小店，只点一个空碗。 | There was once a customer who came to a little diner every day and ordered an empty bowl.
老板也不问。他把空碗摆在对面的位子上，坐一会儿，付一枚金币，走了。 | The owner never asked. He'd set the bowl at the empty place across from him, sit a while, pay one gold coin and leave.
有一天厨房剩了一勺汤，老板悄悄倒进那个碗里。他看了很久，第二天没有来。 | One day there was a spoonful of soup left, and the owner quietly poured it into that bowl. The man stared at it for a long time. The next day he didn't come.
老板难过了一个月，以为自己多管闲事了。 | The owner was miserable for a month, thinking he'd stuck his nose in.
一个月后，他牵着一个小女孩回来了。他说：“那个碗是给我太太摆的。她走了以后，我天天陪着一个空位子。” | A month later the man came back holding a little girl's hand. “That bowl was for my wife,” he said. “Since she died, I've spent every day with an empty chair.”
“那天碗里有汤，我才想起来，家里还有一个人在等饭吃。两碗汤，谢谢。” | “When there was soup in it, I remembered someone at home was still waiting to be fed. Two bowls of soup, please.”
` },
    clock: { who: [7, 10, 11, 16], when: ['day'], text: `
东边有座小镇，全镇只有一个钟，而且是坏的，永远停在三点十分。 | There's a little town in the east with only one clock. It's broken. It always says ten past three.
可是镇上的人从来不迟到。你猜他们怎么约时间？ | And yet nobody there is ever late. Guess how they arrange to meet?
他们说：“太阳碰到水塔的时候见。”“面团发起来的时候见。”“我想你的时候见。” | They say “see you when the sun touches the water tower”. “See you when the dough has risen.” “See you when I miss you.”
后来有人好心把钟修好了，全镇乱了三天，每个人都说自己来不及。 | Then some kind soul fixed the clock. The town was in chaos for three days. Everybody was suddenly running out of time.
第四天早上，钟又停在三点十分。没有人承认是谁干的。钟旁边有一把锤子，和一篮谢礼。 | On the fourth morning the clock had stopped at ten past three again. Nobody owned up. Next to it lay a hammer, and a basket of thank-you gifts.
` },
    soup: { who: ['staff_chef'], when: ['night'], text: `
（小声）老板，那锅底汤，我要跟你说件事。它从来没有熄过火。 | (Quietly) Boss, there's something about the stockpot I should tell you. Its fire has never gone out.
我师傅从他师傅那里接过来的，每天舀掉一半，再加一半。算下来，里面还有一滴是一百多年前的。 | My teacher had it from his teacher. Every day you take half out and put half back. If you do the sums, there's still one drop in there from over a hundred years ago.
大崩坏那天，他什么都没拿，就抱着这锅汤跑。路上有人笑他，后来那些人都喝过。 | On the day it all fell apart, he left everything behind and ran with that pot in his arms. People laughed at him on the road. Later, every one of them drank from it.
他跟我说，城会没，路会没，只要锅还热着，人就会自己走回来。 | He told me: cities go, roads go. But as long as the pot's warm, people will find their way back.
所以你叫我下班，我总是最后一个走。我在跟它说晚安。 | So when you tell me to go home, I'm always the last to leave. I'm saying goodnight to it.
` },
    tips: { who: ['staff_waiter'], when: ['day'], text: `
我有一个罐子，专门放客人留在桌上的怪东西。一颗牙，一张车票，一枚外国硬币。 | I keep a jar for the odd things customers leave on the tables. A tooth, a ticket, a foreign coin.
有一次，有人在餐巾上写：“今天本来要离开这里，再也不回来了。后来汤来了。” | Once somebody wrote on a napkin: “I was going to leave this town for good today. Then the soup came.”
没有留名字。我把那张餐巾折好，放在罐子最下面。 | No name. I folded that napkin and put it at the very bottom of the jar.
从那天起，我端每一碗汤都很小心。你不知道哪一碗是那一碗。 | Ever since, I've carried every bowl of soup very carefully. You never know which one is that one.
上个月同一张桌子，又有一张餐巾，同样的字：“今天带朋友来了。汤还是很好。” | Last month there was another napkin, same table, same handwriting: “Brought a friend today. The soup's still good.”
` },
    eggs: { who: [7], when: ['dawn'], text: `
我跟你说，我造过一台闹钟。到点了它不响，它直接煎蛋。闻到香味，人就醒了。 | Listen. I once built an alarm clock. It doesn't ring. It fries an egg. You smell it, you wake up.
第一天早上就成功了。我醒了，隔壁也醒了，整条街都醒了。 | It worked the very first morning. I woke up. So did next door. So did the whole street.
第二天早上，我家门口排了十一个人，每个人手里拿着一个盘子。 | The second morning there were eleven people outside my door, each holding a plate.
我总不能把人赶走吧？我就多放了几颗蛋。 | I couldn't exactly send them away. So I put in a few more eggs.
现在每天早上五点，我起床帮闹钟打蛋。三十个。 | Now I get up at five every morning to crack eggs for the alarm clock. Thirty of them.
我造它，本来是为了多睡一会儿的。 | I built it so I could sleep in.
` },
    jokes: { who: [12], when: ['day'], text: `
我在路口卖冰水。一杯不收钱，要讲一个笑话。 | I sell cold water at the crossroads. A cup costs nothing. You have to tell me a joke.
有个凶巴巴的大叔每天中午都来。他的笑话好难笑，我从来没笑过。 | There's a grumpy man who comes every noon. His jokes are terrible. I've never laughed once.
可是他每天都来，每天都讲新的。一次都没有重复。 | But he comes every day, and every day it's a new one. Never the same joke twice.
昨天他掉了一本小本子。我捡起来一看，里面写满了笑话，每个都划掉了好几次。 | Yesterday he dropped a little notebook. I picked it up. It was full of jokes, each one crossed out and rewritten again and again.
最后一页写着：“孩子没笑。明天再试。” | The last page said: “The kid didn't laugh. Try again tomorrow.”
今天他来的时候，我还没等他开口就笑了。他愣住了，然后也笑了。他笑起来一点都不凶。 | Today when he came, I laughed before he even opened his mouth. He froze, and then he laughed too. He doesn't look grumpy at all when he laughs.
` },
    dinnercall: { who: [14], when: ['dusk'], text: `
我家孩子小时候，每天天快黑，我就站在门口喊：“回家吃饭啦！” | When my children were small, every day at dusk I stood at the door and called: “Dinner! Come home!”
后来他们长大了，一个一个走远了。可是到了这个时候，我还是会站到门口。 | Then they grew up and went far away, one by one. But at this hour I still go and stand at the door.
有一天我没忍住，又喊了一声：“回家吃饭啦！” | One day I couldn't help it. I called out again: “Dinner! Come home!”
巷子那头有个小声音回我：“来了！” | A little voice at the end of the lane called back: “Coming!”
跑过来三个孩子，脏兮兮的，没有大人管。他们说，以为是在叫他们。 | Three children came running, filthy, no grown-ups looking after them. They said they thought I meant them.
我说，就是在叫你们。现在我每天煮五个人的饭，嗓门还是一样大。 | I told them I did. Now I cook for five every day, and my voice is just as loud.
` },
    raccoon: { who: [4], when: ['night'], text: `
嘘。最近每天半夜，有东西偷我冰箱里的菜。 | Shh. Lately, every night at midnight, something has been stealing food from my fridge.
怪的是，好吃的它都不碰。它只偷我烧焦的那几盘。 | The strange thing is, it never touches anything good. It only takes the dishes I burned.
我决定抓住它。我在冰箱前面坐了一整夜，手里拿着锅铲。 | I decided to catch it. I sat in front of the fridge all night with a spatula.
凌晨三点，门开了。是一只浣熊。它看了我一眼，叼起一块焦饼，慢慢地吃完了。 | At three in the morning the door opened. A raccoon. It looked at me, picked up a burnt pancake and ate the whole thing, slowly.
然后它舔了舔爪子，又看了我一眼。好像在说：还有吗？ | Then it licked its paws and looked at me again. As if to say: any more?
全废土只有它说我做的菜好吃。虽然它不会说话。所以现在我每晚多烧焦一盘。 | It's the only one in the whole wasteland who likes my cooking. It can't talk, but still. So now I burn one extra dish every night.
` },
    opening: { who: ['staff_waiter'], when: ['dawn'], text: `
老板，你知道我为什么每天最早来吗？我第一天上班，其实迟到了。 | Boss, do you know why I'm always first in? On my very first day, I was late.
我跑到门口的时候，店还没开。门口坐着一个老爷爷，抱着一个空碗。 | When I ran up, the diner wasn't open yet. An old man was sitting at the door holding an empty bowl.
他说，他每天天一亮就来等，因为第一碗汤最烫，烫的汤能让他暖一整天。 | He said he came at first light every day, because the first bowl of soup is the hottest, and a hot soup keeps him warm all day.
那天因为我迟到，开门晚了。他等了很久，手都冻红了，还跟我说：“没关系，孩子。” | Because I was late, we opened late that day. He waited a long time. His hands were red with cold. He still said: “It's all right, child.”
从那天起，我天没亮就来。开门第一件事，是给门口端一碗最烫的汤。 | Since that day I come in before dawn. The first thing I do when we open is carry the hottest bowl of soup to the door.
他已经好久没来了。可是那碗汤我还是端，现在是谁先到就给谁。 | He hasn't come for a long time now. But I still carry that bowl out. Now it goes to whoever is first.
` }
  };
})(typeof window !== 'undefined' ? window : globalThis);
