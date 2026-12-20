// Single Source of Truth for Wasteland Rift Bistro (v5)
(function (global) {
  const TIERS = [
    { id: 0, name: '废土级', color: '#9daab8', tag: 'N', hits: 2, arcDeg: 78, speed: 1.4 },
    { id: 1, name: '精良级', color: '#57d8dc', tag: 'R', hits: 3, arcDeg: 58, speed: 1.8 },
    { id: 2, name: '异变珍品', color: '#b08cff', tag: 'SR', hits: 4, arcDeg: 44, speed: 2.2 },
    { id: 3, name: '旧世遗珍', color: '#ffb648', tag: 'SSR', hits: 5, arcDeg: 34, speed: 2.55 },
  ];

  const BOX_TELEPORT_COST = 4;

  const DARK_CUSTOMER_TYPES = [
    { id: 'dark_gourmet', name: '暗黑老饕',   ico: '☠️', isDarkLover: true },
    { id: 'toxin_critic', name: '剧毒鉴赏家', ico: '🧪', isDarkLover: true },
    { id: 'abyss_guest',  name: '渊底食客',   ico: '🦇', isDarkLover: true },
  ];

  const UPGRADES = {
    chef: {
      name: '厨师厨艺', ico: '👨‍🍳', max: 10,
      baseCost: 50, mult: 1.55,
      desc: lv => `每级缩短 8% 烹饪耗时（当前耗时 ${Math.round(Math.max(0.4, 1 - (lv - 1) * 0.08) * 100)}%）`
    },
    seats: {
      name: '餐厅座位', ico: '🪑', max: 4,
      baseCost: 120, mult: 2.0,
      desc: lv => `同时接待上限：${2 + lv} 位客人（仍受仓库器皿数制约）`
    },
    decor: {
      name: '餐厅装潢', ico: '🛋️', max: 6,
      baseCost: 80, mult: 1.65,
      desc: lv => `降低 ${Math.min(65, lv * 12)}% 客人耐心消耗速度，每单额外 +1 名声`
    },
    gatherSpeed: {
      name: '自采频率', ico: '⚡', max: 6,
      baseCost: 70, mult: 1.6,
      desc: lv => `缺料时自动采集间隔：${Math.max(4, 12 - (lv - 1) * 1.6).toFixed(1)} 秒/次`
    },
    gatherQty: {
      name: '自采数量', ico: '📦', max: 5,
      baseCost: 95, mult: 1.75,
      desc: lv => `每次自动采集带回 ${lv} 份紧缺素材`
    }
  };

  // 42 Wasteland Materials: Meat, Seafood, Fungi/Plants, Seasonings (Liquid/Powder), Junk/Vessels/Utensil Raw Parts
  // Note: pollution (0..100) and edibleRange [minChar, maxChar] are HIDDEN from the player during gameplay!
  const ITEMS = {
    // ---- 1. 肉类多阶谱系 (6) ----
    rotten_beef:   { name: '腐烂牛碎肉', ico: '🥩', cat: 'meat', tier: 0, shape: [[0,0],[1,0]], charLimit: 450, edibleRange: [260, 410], ediblePeak: 330, pollution: 62, desc: '散发酸臭的碎肉，必须充分高温杀菌才能勉强入口。' },
    mutant_rat:    { name: '变异鼠腿',   ico: '🍗', cat: 'meat', tier: 0, shape: [[0,0],[0,1],[1,1]], charLimit: 500, edibleRange: [220, 440], ediblePeak: 340, pollution: 42, desc: 'L型带骨鼠腿，焦脆后意外还行。' },
    jerky_beef:    { name: '风干废土牛肉', ico: '🥓', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[2,0]], charLimit: 580, edibleRange: [120, 500], ediblePeak: 300, pollution: 18, desc: '盐腌风干的坚韧肉条，容错较高。' },
    monster_loin:  { name: '未知怪物里脊', ico: '🍖', cat: 'meat', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 680, edibleRange: [280, 560], ediblePeak: 420, pollution: 38, desc: '带着紫色筋膜的厚切异兽肉，火候刚好时鲜美惊人。' },
    mutant_wagyu:  { name: '霜降突变和牛', ico: '🥩', cat: 'meat', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 640, edibleRange: [180, 480], ediblePeak: 320, pollution: 14, desc: '辐射催生出大理石纹脂肪的珍稀牛肉。' },
    pure_wagyu:    { name: '纯净旧时代和牛', ico: '🥩', cat: 'meat', tier: 3, shape: [[0,0],[1,0]], charLimit: 720, edibleRange: [80, 620], ediblePeak: 300, pollution: 2, desc: '封存于冷库胶囊的旧世界顶级和牛，几乎零污染。' },
    // +12 肉类
    roach_skewer:  { name: '烤巨蟑肉串',   ico: '🪳', cat: 'meat', tier: 0, shape: [[0,0],[1,0],[2,0]], charLimit: 390, edibleRange: [210, 360], ediblePeak: 280, pollution: 54, desc: '3×1 串烤甲虫肉，嘎嘣脆但别想来源。' },
    canned_spam:   { name: '过期午餐肉块', ico: '🥫', cat: 'meat', tier: 0, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 520, edibleRange: [90, 460], ediblePeak: 260, pollution: 28, desc: '保质期写着 2019 年的方罐头肉。' },
    dog_rib:       { name: '废土野犬排',   ico: '🦴', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[1,1]], charLimit: 560, edibleRange: [180, 480], ediblePeak: 330, pollution: 25, desc: 'L型带骨肋排，啃起来很有韧劲。' },
    boar_belly:    { name: '辐射野猪腩',   ico: '🥓', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[2,0]], charLimit: 610, edibleRange: [170, 520], ediblePeak: 340, pollution: 21, desc: '三层肥瘦相间的长条五花腩。' },
    deer_tongue:   { name: '奇异鹿舌',     ico: '👅', cat: 'meat', tier: 1, shape: [[0,0],[1,0]], charLimit: 490, edibleRange: [150, 410], ediblePeak: 270, pollution: 16, desc: '软嫩滑弹，切片煎烤极佳。' },
    crow_wing:     { name: '双头鸦翅尖',   ico: '🍗', cat: 'meat', tier: 0, shape: [[0,0],[0,1]], charLimit: 440, edibleRange: [190, 380], ediblePeak: 290, pollution: 37, desc: '小巧 1×2 翅尖，容易烤焦。' },
    sludge_liver:  { name: '浊泥兽肝',     ico: '🫀', cat: 'meat', tier: 1, shape: [[0,0],[0,1],[1,1]], charLimit: 470, edibleRange: [160, 360], ediblePeak: 250, pollution: 46, desc: '粉嫩但毒素较高，建议配黑蒜汁或腌制。' },
    chitin_wing:   { name: '甲壳虫翅肉',   ico: '🦗', cat: 'meat', tier: 1, shape: [[0,0],[1,0],[2,0],[1,1]], charLimit: 530, edibleRange: [220, 450], ediblePeak: 330, pollution: 29, desc: 'T型带翼肌腱，油炸后像薯片。' },
    titan_bone:    { name: '巨兽骨髓段',   ico: '🦴', cat: 'meat', tier: 2, shape: [[0,0],[0,1],[0,2]], charLimit: 740, edibleRange: [260, 620], ediblePeak: 430, pollution: 19, desc: '1×3 粗壮骨段，烤化骨髓满屋飘香。' },
    cyber_bacon:   { name: '合成培根片',   ico: '🥓', cat: 'meat', tier: 2, shape: [[0,0],[1,0]], charLimit: 550, edibleRange: [110, 460], ediblePeak: 280, pollution: 9, desc: '旧时代细胞培养培根，低污染。' },
    frost_venison: { name: '极地奇鹿排',   ico: '🥩', cat: 'meat', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 650, edibleRange: [140, 500], ediblePeak: 310, pollution: 11, desc: '零下冰层冻存的鹿肉排。' },
    phoenix_egg:   { name: '双黄变异巨蛋', ico: '🥚', cat: 'meat', tier: 3, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 580, edibleRange: [60, 480], ediblePeak: 220, pollution: 4, desc: '传说级 2×2 巨蛋，几乎零污染且极香。' },

    // ---- 2. 水产多阶谱系 (6) ----
    rad_fish:      { name: '辐射烂鱼',   ico: '🐟', cat: 'sea', tier: 0, shape: [[0,0],[1,0],[2,0]], charLimit: 420, edibleRange: [240, 390], ediblePeak: 310, pollution: 68, desc: '眼珠发绿的腐败鱼，直接吃极危险。' },
    rust_loach:    { name: '铁锈泥鳅',   ico: '🪱', cat: 'sea', tier: 0, shape: [[0,0],[1,0]], charLimit: 460, edibleRange: [180, 410], ediblePeak: 290, pollution: 35, desc: '钻在废水沟里的泥鳅，带一点铁腥味。' },
    glow_shrimp:   { name: '荧光河虾',   ico: '🦐', cat: 'sea', tier: 1, shape: [[0,0],[1,0],[1,1]], charLimit: 500, edibleRange: [150, 420], ediblePeak: 270, pollution: 22, desc: '外壳微发光的 L 型河虾，快煎或水煮皆可。' },
    mutant_squid:  { name: '变异深海鱿', ico: '🦑', cat: 'sea', tier: 2, shape: [[0,0],[0,1],[0,2]], charLimit: 560, edibleRange: [190, 460], ediblePeak: 310, pollution: 26, desc: '弹牙的 1×3 长鱿鱼。' },
    crystal_crab:  { name: '结晶帝王蟹', ico: '🦀', cat: 'sea', tier: 2, shape: [[0,0],[2,0],[0,1],[1,1],[2,1]], charLimit: 660, edibleRange: [240, 540], ediblePeak: 380, pollution: 20, desc: 'U 型 5 格大蟹，甲壳含矿物质但蟹肉甘甜。' },
    pure_salmon:   { name: '净水白银鲑', ico: '🐟', cat: 'sea', tier: 3, shape: [[0,0],[1,0]], charLimit: 620, edibleRange: [40, 520], ediblePeak: 240, pollution: 3, desc: '极地地下水脉幸存的纯净鲑鱼。' },
    // +12 水产
    acid_jelly:    { name: '酸液水母',     ico: '🪼', cat: 'sea', tier: 0, shape: [[0,0],[1,0],[1,1]], isLiquid: true, charLimit: 360, edibleRange: [170, 310], ediblePeak: 240, pollution: 58, desc: 'L型半透明水母，化开自带汁水。' },
    oil_clam:      { name: '油污河蚬',     ico: '🐚', cat: 'sea', tier: 0, shape: [[0,0]], charLimit: 430, edibleRange: [200, 370], ediblePeak: 280, pollution: 49, desc: '1×1 河蚬，开口才算熟。' },
    rust_snail:    { name: '铁壳田螺',     ico: '🐌', cat: 'sea', tier: 0, shape: [[0,0]], charLimit: 480, edibleRange: [220, 420], ediblePeak: 320, pollution: 41, desc: '1×1 硬壳螺，耐烤。' },
    neon_eel:      { name: '荧光鳗鱼',     ico: '🐍', cat: 'sea', tier: 1, shape: [[0,0],[1,0],[2,0],[3,0]], charLimit: 540, edibleRange: [180, 450], ediblePeak: 310, pollution: 24, desc: '4×1 超长鳗鱼，十分考验收纳箱排布。' },
    wire_octopus:  { name: '电线章鱼须',   ico: '🐙', cat: 'sea', tier: 1, shape: [[0,0],[1,0],[2,0],[1,1]], charLimit: 520, edibleRange: [160, 430], ediblePeak: 290, pollution: 27, desc: 'T型弹牙触须，烤焦前都很脆。' },
    mud_frog:      { name: '废水牛蛙腿',   ico: '🐸', cat: 'sea', tier: 1, shape: [[0,0],[0,1],[1,1]], charLimit: 500, edibleRange: [170, 430], ediblePeak: 300, pollution: 29, desc: '肉质紧实的 L 型蛙腿。' },
    salt_kelp:     { name: '盐沼海带结',   ico: '🌿', cat: 'sea', tier: 0, shape: [[0,0],[0,1]], charLimit: 410, edibleRange: [80, 340], ediblePeak: 200, pollution: 17, desc: '1×2 咸海带，炖汤鲜度极佳。' },
    glass_prawn:   { name: '琉璃盲虾',     ico: '🦐', cat: 'sea', tier: 2, shape: [[0,0],[1,0]], charLimit: 490, edibleRange: [120, 390], ediblePeak: 240, pollution: 12, desc: '地下暗河的 2×1 晶莹虾。' },
    steel_turtle:  { name: '铁甲泥龟肉',   ico: '🐢', cat: 'sea', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 690, edibleRange: [260, 580], ediblePeak: 420, pollution: 23, desc: '2×2 厚实龟肉，适合炖煮。' },
    abyss_scallop: { name: '深渊巨扇贝',   ico: '🦪', cat: 'sea', tier: 2, shape: [[0,0],[1,0],[0,1]], charLimit: 530, edibleRange: [130, 410], ediblePeak: 260, pollution: 14, desc: '三角贝柱，鲜甜弹嫩。' },
    amber_caviar:  { name: '琥珀鱼子酱',   ico: '🟠', cat: 'sea', tier: 3, shape: [[0,0]], charLimit: 420, edibleRange: [0, 260], ediblePeak: 90, pollution: 2, desc: '传说 1×1 珍馐，轻涂或低温极鲜。' },
    glacier_uni:   { name: '冰川海胆黄',   ico: '🦔', cat: 'sea', tier: 3, shape: [[0,0]], charLimit: 400, edibleRange: [0, 240], ediblePeak: 80, pollution: 3, desc: '入口即化的 1×1 顶级海胆。' },

    // ---- 3. 菌植多阶谱系 (6) ----
    mold_moss:     { name: '发霉苔藓',   ico: '🦠', cat: 'plant', tier: 0, shape: [[0,0]], charLimit: 320, edibleRange: [180, 290], ediblePeak: 230, pollution: 52, desc: '潮湿墙角刮下的绿苔，不烤透会拉肚子。' },
    acid_herb:     { name: '酸雨苦菜',   ico: '🥬', cat: 'plant', tier: 0, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 380, edibleRange: [100, 320], ediblePeak: 200, pollution: 30, desc: '被酸雨洗礼过的 2×2 苦菜。' },
    deer_mushroom: { name: '奇异鹿香绒菇', ico: '🍄', cat: 'plant', tier: 1, shape: [[0,0],[1,0],[2,0],[1,1]], charLimit: 520, edibleRange: [140, 440], ediblePeak: 280, pollution: 19, desc: '长在奇异鹿背上的 T 型香菇，自带奇异奶香。' },
    glow_spore_cap:{ name: '荧光孢子伞', ico: '🍄', cat: 'plant', tier: 2, shape: [[0,0],[0,1]], charLimit: 480, edibleRange: [160, 380], ediblePeak: 260, pollution: 44, desc: '致幻又鲜美的高毒菌类，需要精准火候。' },
    sweet_tuber:   { name: '突变甜根薯', ico: '🍠', cat: 'plant', tier: 1, shape: [[0,0],[1,0]], charLimit: 600, edibleRange: [180, 540], ediblePeak: 350, pollution: 8, desc: '地下生长的低污染块茎，烤熟极甜。' },
    ruin_truffle:  { name: '废墟白松露', ico: '🧄', cat: 'plant', tier: 3, shape: [[0,0]], charLimit: 540, edibleRange: [20, 400], ediblePeak: 180, pollution: 1, desc: '占 1 格的传说级芳香菌。' },
    // +12 菌植
    rad_turnip:    { name: '辐射大萝卜',   ico: '🥕', cat: 'plant', tier: 0, shape: [[0,0],[0,1],[0,2]], charLimit: 510, edibleRange: [130, 440], ediblePeak: 280, pollution: 22, desc: '1×3 粗萝卜，煮汤抗饿。' },
    thorn_cactus:  { name: '刺梨仙人掌',   ico: '🌵', cat: 'plant', tier: 0, shape: [[0,0],[0,1],[1,1]], charLimit: 460, edibleRange: [150, 390], ediblePeak: 260, pollution: 19, desc: 'L型多汁仙人掌，火烤去刺后微酸。' },
    ash_bamboo:    { name: '灰烬竹笋',     ico: '🎋', cat: 'plant', tier: 1, shape: [[0,0],[0,1]], charLimit: 540, edibleRange: [160, 470], ediblePeak: 310, pollution: 13, desc: '1×2 脆笋，切片炒肉一绝。' },
    smog_onion:    { name: '毒雾洋葱',     ico: '🧅', cat: 'plant', tier: 0, shape: [[0,0]], charLimit: 430, edibleRange: [110, 360], ediblePeak: 230, pollution: 28, desc: '1×1 呛鼻洋葱，能压住腐肉味。' },
    rust_potato:   { name: '铁皮土豆',     ico: '🥔', cat: 'plant', tier: 0, shape: [[0,0],[1,0]], charLimit: 580, edibleRange: [190, 510], ediblePeak: 350, pollution: 14, desc: '2×1 耐烤块茎，烤熟绵密。' },
    blue_corn:     { name: '荧光玉米棒',   ico: '🌽', cat: 'plant', tier: 1, shape: [[0,0],[1,0],[2,0]], charLimit: 520, edibleRange: [140, 440], ediblePeak: 290, pollution: 16, desc: '3×1 玉米棒，烤至金黄甜香。' },
    spore_lotus:   { name: '废池莲藕',     ico: '🪷', cat: 'plant', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], charLimit: 560, edibleRange: [170, 470], ediblePeak: 310, pollution: 20, desc: '2×2 多孔莲藕，炖炸皆宜。' },
    ember_pepper:  { name: '余烬灯笼椒',   ico: '🫑', cat: 'plant', tier: 1, shape: [[0,0]], charLimit: 450, edibleRange: [90, 370], ediblePeak: 220, pollution: 12, desc: '1×1 甜脆彩椒。' },
    velvet_ear:    { name: '黑木绒耳',     ico: '🍄', cat: 'plant', tier: 2, shape: [[0,0],[1,0],[1,1]], charLimit: 490, edibleRange: [120, 400], ediblePeak: 250, pollution: 15, desc: 'L型胶质菌耳，滑嫩爽口。' },
    crystal_melon: { name: '水晶冰瓜',     ico: '🍈', cat: 'plant', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], isLiquid: true, charLimit: 410, edibleRange: [0, 310], ediblePeak: 120, pollution: 7, desc: '2×2 清甜多汁瓜，切开自带果露。' },
    star_berry:    { name: '星尘莓果串',   ico: '🍇', cat: 'plant', tier: 2, shape: [[0,0],[0,1]], isLiquid: true, charLimit: 380, edibleRange: [0, 290], ediblePeak: 110, pollution: 5, desc: '1×2 紫晶莓果，微甜低毒。' },
    golden_matsutake:{ name: '旧世金松茸', ico: '🍄', cat: 'plant', tier: 3, shape: [[0,0],[0,1]], charLimit: 550, edibleRange: [40, 420], ediblePeak: 200, pollution: 1, desc: '传说级 1×2 芳香松茸，几近零污染。' },

    // ---- 4. 液体 & 粉粒调味素材 (10, isSeasoning: true) ----
    acid_rain:     { name: '浑浊酸雨水', ico: '💧', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 300, edibleRange: [120, 260], ediblePeak: 200, pollution: 48, desc: '带酸度的末日雨水，能去腥但有污染。' },
    waste_oil:     { name: '废机油滴',   ico: '🛢️', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 700, edibleRange: [280, 320], ediblePeak: 300, pollution: 85, desc: '工业机油！油炸桶原料，极高污染。' },
    rust_powder:   { name: '生锈铁粉',   ico: '🟤', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 999, edibleRange: [400, 440], ediblePeak: 420, pollution: 58, desc: '铁锈磨成的粉，暗黑料理常客。' },
    ash_salt:      { name: '骨灰粗盐',   ico: '🧂', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 900, edibleRange: [0, 800], ediblePeak: 200, pollution: 15, desc: '提鲜必备粗盐，安全区间很宽。' },
    rad_chili:     { name: '辐射辣粉',   ico: '🌶️', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 620, edibleRange: [80, 520], ediblePeak: 280, pollution: 22, desc: '火辣提味粉，遮盖腐味神器。' },
    black_garlic:  { name: '发酵黑蒜汁', ico: '🧄', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 550, edibleRange: [40, 450], ediblePeak: 220, pollution: 10, desc: '浓郁蒜香汁液，还能降一点食材浊气。' },
    old_soy:       { name: '旧时代酱油', ico: '🍾', cat: 'season', tier: 2, shape: [[0,0],[0,1]], isSeasoning: true, isLiquid: true, charLimit: 600, edibleRange: [20, 500], ediblePeak: 240, pollution: 4, desc: '珍藏的 1×2 瓶装酱油，零腥增鲜。' },
    wild_honey:    { name: '野花蜜露',   ico: '🍯', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 480, edibleRange: [0, 380], ediblePeak: 160, pollution: 3, desc: '末日蜂巢产出的甘甜蜜露。' },
    monster_broth: { name: '浓缩怪物高汤', ico: '🥣', cat: 'season', tier: 2, shape: [[0,0],[1,0]], isSeasoning: true, isLiquid: true, charLimit: 680, edibleRange: [120, 580], ediblePeak: 340, pollution: 24, desc: '浓稠鲜汤，入锅即成汤菜。' },
    stardust_sugar:{ name: '星尘糖霜',   ico: '✨', cat: 'season', tier: 3, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 500, edibleRange: [0, 420], ediblePeak: 150, pollution: 0, desc: '纯净甜味结晶粉，几乎无污染。' },
    // +12 调味 (液体 & 粉粒)
    vinegar_dregs: { name: '工业醋精液',   ico: '🧪', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 420, edibleRange: [60, 340], ediblePeak: 190, pollution: 44, desc: '刺鼻酸醋液，能勉强压制腐臭。' },
    coal_ash:      { name: '草木黑灰粉',   ico: '⬛', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 999, edibleRange: [150, 700], ediblePeak: 350, pollution: 34, desc: '烤炉刮下的灰粉，吸附少许异味。' },
    rust_brine:    { name: '锈水卤汁',     ico: '🪣', cat: 'season', tier: 0, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 500, edibleRange: [120, 420], ediblePeak: 260, pollution: 52, desc: '偏咸带铁锈的废卤水。' },
    spore_oil:     { name: '荧光菇油',     ico: '🫒', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 620, edibleRange: [80, 520], ediblePeak: 280, pollution: 20, desc: '菌伞榨出的香油，煎烤增香。' },
    smoked_paprika:{ name: '烟熏红椒粉',   ico: '🌶️', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 580, edibleRange: [40, 480], ediblePeak: 240, pollution: 11, desc: '烟熏干椒研磨的红粉。' },
    cheese_dust:   { name: '陈年奶酪粉',   ico: '🧀', cat: 'season', tier: 1, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 520, edibleRange: [20, 420], ediblePeak: 200, pollution: 8, desc: '咸香浓郁的芝士粉末。' },
    rice_wine:     { name: '地窖浑米酒',   ico: '🍶', cat: 'season', tier: 1, shape: [[0,0],[0,1]], isSeasoning: true, isLiquid: true, charLimit: 460, edibleRange: [40, 380], ediblePeak: 190, pollution: 9, desc: '1×2 瓶装米酒，去腥提鲜。' },
    wasabi_paste:  { name: '变异山葵泥',   ico: '🟢', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 440, edibleRange: [0, 320], ediblePeak: 130, pollution: 14, desc: '冲鼻辛辣泥，配海鲜极佳。' },
    truffle_oil:   { name: '黑松露油',     ico: '🍾', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 560, edibleRange: [0, 440], ediblePeak: 180, pollution: 3, desc: '1×1 高级香油，点滴提魂。' },
    bone_marrow_oil:{ name: '精炼骨髓膏',  ico: '🧈', cat: 'season', tier: 2, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 600, edibleRange: [60, 500], ediblePeak: 260, pollution: 7, desc: '浓香动物油脂膏。' },
    nectar_glaze:  { name: '黄金焦糖露',   ico: '🍯', cat: 'season', tier: 3, shape: [[0,0]], isSeasoning: true, isLiquid: true, charLimit: 510, edibleRange: [40, 410], ediblePeak: 210, pollution: 1, desc: '传说级亮面糖浆。' },
    pure_sea_salt: { name: '纯净海晶盐',   ico: '🧂', cat: 'season', tier: 3, shape: [[0,0]], isSeasoning: true, isLiquid: false, charLimit: 950, edibleRange: [0, 880], ediblePeak: 220, pollution: 0, desc: '零污染晶盐，百搭提鲜。' },

    // ---- 5. 末日杂物 / 器皿 / 厨具原素材 (14) ----
    rotten_boot:   { name: '烂靴子',     ico: '🥾', cat: 'junk', tier: 0, shape: [[0,0],[0,1],[1,1]], holdsLiquid: true, charLimit: 620, edibleRange: [410, 435], ediblePeak: 422, pollution: 74, desc: 'L型破皮靴！可盛液体，也勉强能啃出一点焦香。' },
    cracked_bowl:  { name: '破瓷碗',     ico: '🥣', cat: 'junk', tier: 0, shape: [[0,0],[1,0]], holdsLiquid: true, charLimit: 950, edibleRange: [880, 900], ediblePeak: 890, pollution: 65, desc: '带缺口的瓷碗，能盛汤，也是研钵/陶罐材料。' },
    guitar_case:   { name: '残旧吉他箱', ico: '🎸', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[2,0],[0,1]], holdsLiquid: false, charLimit: 540, edibleRange: [390, 410], ediblePeak: 400, pollution: 68, desc: '4 格大琴箱，适合干菜大拼盘器皿。' },
    rust_plate:    { name: '生锈铁板',   ico: '🔩', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: false, charLimit: 999, edibleRange: [950, 960], ediblePeak: 955, pollution: 82, desc: '2×2 厚铁板，打造煎板、煮锅与烘烤机的关键材料。' },
    tough_leather: { name: '干硬牛皮革', ico: '🟫', cat: 'junk', tier: 0, shape: [[0,0],[1,0]], holdsLiquid: false, charLimit: 580, edibleRange: [380, 415], ediblePeak: 398, pollution: 48, desc: '硬皮料，烧到特定焦度像超硬肉干。' },
    wet_mud:       { name: '湿泥土块',   ico: '🪨', cat: 'junk', tier: 0, shape: [[0,0]], holdsLiquid: false, charLimit: 800, edibleRange: [510, 530], ediblePeak: 520, pollution: 70, desc: '泥块，可做叫花鸡式裹泥（或直接当暗黑食材）。' },
    old_cloth:     { name: '旧棉布',     ico: '🧶', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[0,1]], holdsLiquid: false, charLimit: 360, edibleRange: [290, 305], ediblePeak: 298, pollution: 55, desc: '不锁水的布垫，摆液体菜会自动渗干。' },
    banana_leaf:   { name: '大芭蕉叶',   ico: '🍃', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[2,0]], holdsLiquid: false, charLimit: 340, edibleRange: [150, 220], ediblePeak: 185, pollution: 16, desc: '天然叶盘！不锁液，但清香且微可食。' },
    scrap_wire:    { name: '废电线',     ico: '🔌', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[1,1]], holdsLiquid: false, charLimit: 920, edibleRange: [890, 900], ediblePeak: 895, pollution: 92, desc: '电路废线，制作烘烤机与冰柜的必备配件。' },
    broken_glass:  { name: '碎玻璃片',   ico: '🪟', cat: 'junk', tier: 0, shape: [[0,0],[0,1]], holdsLiquid: false, charLimit: 980, edibleRange: [960, 965], ediblePeak: 962, pollution: 96, desc: '极危险尖锐物，冰柜隔热窗素材。' },
    char_wood:     { name: '烧焦木块',   ico: '🪵', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[2,0]], holdsLiquid: false, charLimit: 400, edibleRange: [240, 260], ediblePeak: 250, pollution: 44, desc: '3×1 燃料木块，制作铁板和研钵的手柄材料。' },
    old_battery:   { name: '旧电池',     ico: '🔋', cat: 'junk', tier: 2, shape: [[0,0],[0,1]], holdsLiquid: false, charLimit: 880, edibleRange: [850, 860], ediblePeak: 855, pollution: 98, desc: '高污染电池，用于组装温控烘烤机与冰柜。' },
    pot_bottom:    { name: '破铁锅底',   ico: '🍳', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1],[2,1]], holdsLiquid: true, charLimit: 999, edibleRange: [940, 955], ediblePeak: 948, pollution: 78, desc: '带柄 5 格锅底，可作器皿，也是煮锅/油炸桶核心。' },
    empty_can:     { name: '空罐头盒',   ico: '🥫', cat: 'junk', tier: 0, shape: [[0,0],[0,1]], holdsLiquid: true, charLimit: 960, edibleRange: [920, 930], ediblePeak: 925, pollution: 72, desc: '小巧金属罐，可以直接拿来装热汤。' },
    // +12 末日杂物 / 器皿 / 原料
    rust_helmet:   { name: '生锈钢盔',     ico: '🪖', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: true, charLimit: 999, edibleRange: [950, 960], ediblePeak: 955, pollution: 80, desc: '2×2 军用钢盔！倒扣过来能装一大锅汤。' },
    broken_kettle: { name: '缺口铝水壶',   ico: '🫖', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[1,1]], holdsLiquid: true, charLimit: 940, edibleRange: [900, 910], ediblePeak: 905, pollution: 75, desc: 'L型旧水壶，能盛液体。' },
    tin_lunchbox:  { name: '瘪掉铁饭盒',   ico: '🍱', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[2,0]], holdsLiquid: true, charLimit: 950, edibleRange: [910, 920], ediblePeak: 915, pollution: 68, desc: '3×1 长饭盒，方便装长条食材。' },
    beast_pelvis:  { name: '巨兽骨盆皿',   ico: '🦴', cat: 'junk', tier: 2, shape: [[0,0],[2,0],[0,1],[1,1],[2,1]], holdsLiquid: true, charLimit: 880, edibleRange: [820, 840], ediblePeak: 830, pollution: 42, desc: 'U型 5 格大骨盆，废土豪华汤盆！' },
    cracked_pot:   { name: '裂纹砂锅',     ico: '🍲', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: true, charLimit: 920, edibleRange: [860, 875], ediblePeak: 868, pollution: 45, desc: '2×2 砂锅，保温且可盛汤。' },
    plastic_bottle:{ name: '切半塑料瓶',   ico: '🧴', cat: 'junk', tier: 0, shape: [[0,0],[0,1]], holdsLiquid: true, charLimit: 320, edibleRange: [260, 270], ediblePeak: 265, pollution: 88, desc: '1×2 廉价盛液器皿，别拿去火烤！' },
    oil_drum_lid:  { name: '油桶铁圆盖',   ico: '🛞', cat: 'junk', tier: 1, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: false, charLimit: 999, edibleRange: [950, 958], ediblePeak: 954, pollution: 86, desc: '2×2 扁平铁盖，适合干菜大拼盘。' },
    porcelain_plate:{ name: '缺角白瓷盘',  ico: '🍽️', cat: 'junk', tier: 2, shape: [[0,0],[1,0],[0,1],[1,1]], holdsLiquid: false, charLimit: 960, edibleRange: [910, 920], ediblePeak: 915, pollution: 18, desc: '旧时代白瓷平盘，干干净净的摆菜器皿。' },
    rust_nail:     { name: '弯铁钉堆',     ico: '📌', cat: 'junk', tier: 0, shape: [[0,0]], holdsLiquid: false, charLimit: 999, edibleRange: [980, 985], ediblePeak: 982, pollution: 94, desc: '1×1 尖锐废钉，暗黑料理界传闻能补铁。' },
    rubber_tire:   { name: '焦黑轮胎皮',   ico: '⚫', cat: 'junk', tier: 0, shape: [[0,0],[1,0],[2,0]], holdsLiquid: false, charLimit: 660, edibleRange: [480, 500], ediblePeak: 490, pollution: 90, desc: '3×1 橡胶条，咬起来像无限耐嚼的口香糖。' },
    cardboard_box: { name: '湿塌纸板片',   ico: '📦', cat: 'junk', tier: 0, shape: [[0,0],[1,0]], holdsLiquid: false, charLimit: 310, edibleRange: [220, 235], ediblePeak: 228, pollution: 52, desc: '2×1 纸板，烧透了全成灰。' },
    copper_coil:   { name: '废旧铜丝团',   ico: '➰', cat: 'junk', tier: 1, shape: [[0,0],[0,1]], holdsLiquid: false, charLimit: 970, edibleRange: [930, 940], ediblePeak: 935, pollution: 84, desc: '1×2 导电铜丝。' },
  };

  // Utensils crafted strictly from raw materials in warehouse
  const UTENSILS = [
    {
      id: 'torch', name: '原始火把', ico: '🔥', starter: true,
      desc: '初始厨具：点一次开始直火炙烤（300焦/秒），再点一次停止。',
      cost: {},
      methods: [{ id: 'flame', name: '直火炙烤', kind: 'manual_heat', rate: 300, limitMult: 1.0, setsLiquid: false }]
    },
    {
      id: 'hands', name: '徒手处理', ico: '🧤', starter: true,
      desc: '初始手法：直接涂抹酱料或简易腌渍，不产生焦化。',
      cost: {},
      methods: [
        { id: 'coat', name: '徒手涂抹', kind: 'instant', charDelta: 0, pollMult: 1.0, widen: 10 },
        { id: 'quick_cure', name: '简易腌制', kind: 'instant', charDelta: 25, pollMult: 0.9, widen: 20 }
      ]
    },
    {
      id: 'iron_plate', name: '破铁煎板', ico: '🍳', starter: false,
      desc: '生锈铁板+烧焦木块：中速铁板煎制（140焦/秒），更好控火。',
      cost: { rust_plate: 1, char_wood: 1 },
      methods: [{ id: 'pan_sear', name: '铁板煎制', kind: 'manual_heat', rate: 140, limitMult: 1.1, setsLiquid: false }]
    },
    {
      id: 'boil_pot', name: '拼装煮锅', ico: '🍲', starter: false,
      desc: '破铁锅底+生锈铁板：水煮炖煮（90焦/秒），耐焦上限 ×1.3 且产出带汤汁。',
      cost: { pot_bottom: 1, rust_plate: 1 },
      methods: [{ id: 'boil', name: '水煮炖煮', kind: 'manual_heat', rate: 90, limitMult: 1.3, setsLiquid: true }]
    },
    {
      id: 'fry_drum', name: '废土油炸桶', ico: '🛢️', starter: false,
      desc: '破铁锅底+废机油滴：高温油炸（220焦/秒），大幅拓宽酥脆可食区间但微增浊气。',
      cost: { pot_bottom: 1, waste_oil: 1 },
      methods: [{ id: 'deep_fry', name: '高温油炸', kind: 'manual_heat', rate: 220, limitMult: 1.15, pollAdd: 6, widen: 45, setsLiquid: false }]
    },
    {
      id: 'oven', name: '温控烘烤机', ico: '♨️', starter: false,
      desc: '铁板+旧电池+废电线：可设定精确目标焦度，自动停火！',
      cost: { rust_plate: 1, old_battery: 1, scrap_wire: 1 },
      methods: [{ id: 'precision_bake', name: '精准烘烤', kind: 'target_heat', limitMult: 1.2 }]
    },
    {
      id: 'freezer', name: '旧时代冰柜', ico: '❄️', starter: false,
      desc: '旧电池+废电线+碎玻璃：急速冷冻，使食材耐焦上限 ×1.5 并降温。',
      cost: { old_battery: 1, scrap_wire: 1, broken_glass: 1 },
      methods: [{ id: 'freeze', name: '急速冷冻', kind: 'instant', charDelta: -80, limitMult: 1.5, pollMult: 0.92, widen: 15 }]
    },
    {
      id: 'mortar', name: '研钵搅拌器', ico: '🥣', starter: false,
      desc: '破瓷碗+烧焦木块：把固体主材磨成粉粒，变为可无限添加的调味素材！',
      cost: { cracked_bowl: 1, char_wood: 1 },
      methods: [{ id: 'grind', name: '研磨粉碎', kind: 'instant', charDelta: 15, makesSeasoning: true, setsLiquid: false, widen: 25 }]
    },
    {
      id: 'jar', name: '腌渍陶罐', ico: '🏺', starter: false,
      desc: '破瓷碗+旧棉布：深度腌制去毒，降低 25% 污染值并软化怪异素材。',
      cost: { cracked_bowl: 1, old_cloth: 1 },
      methods: [{ id: 'deep_pickle', name: '深度腌制', kind: 'instant', charDelta: 40, pollMult: 0.75, widen: 40 }]
    }
  ];

  const SIM_SCENES = [
    { id: 'neon_puddle', name: '积水冷光', bg: ['#133c55', '#1d6b7d', '#091826'], mode: 'smooth_cool' },
    { id: 'moss_wall',   name: '苔藓砖墙', bg: ['#214e35', '#466d3e', '#122117'], mode: 'rough_green' },
    { id: 'rust_scrap',  name: '锈铁废墟', bg: ['#5e3322', '#7a4928', '#221512'], mode: 'high_contrast' },
    { id: 'dark_alley',  name: '暗巷黑角', bg: ['#1a162b', '#12131f', '#07080d'], mode: 'dark_noise' },
    { id: 'chalk_table', name: '灰白石桌', bg: ['#8b929a', '#63686f', '#383c42'], mode: 'matte_mid' },
    { id: 'bright_sun',  name: '强光白墙', bg: ['#dce2e8', '#b8c0c8', '#89929c'], mode: 'bright_glare' }
  ];

  const CUSTOMER_TYPES = [
    { id: 'scavenger', name: '拾荒老兵', ico: '🪖' },
    { id: 'courier',   name: '废土信使', ico: '🧥' },
    { id: 'mutant',    name: '荧光旅人', ico: '🧪' },
    { id: 'mechanic',  name: '机甲技师', ico: '🔧' },
    { id: 'hermit',    name: '荒原隐士', ico: '🕯️' },
  ];

  function getItemBasePrice(id) {
    const def = ITEMS[id];
    if (!def) return 10;
    const tierBase = [12, 28, 65, 150][def.tier] || 12;
    const catMult = def.cat === 'junk' ? 0.85 : (def.cat === 'season' ? 0.9 : 1.1);
    return Math.round(tierBase * catMult);
  }

  function calcSuggestedPrice(edibleStars, steps, isUR) {
    return 15 + edibleStars * 22 + edibleStars * edibleStars * 8 + steps * 4 + (isUR ? 60 : 0);
  }

  function getMaxAcceptablePrice(rep) {
    return 35 + Math.round(rep * 2.5);
  }

  function getRepTitle(rep) {
    if (rep >= 160) return '末日米其林';
    if (rep >= 110) return '次元名厨馆';
    if (rep >= 70)  return '裂隙人气店';
    if (rep >= 35)  return '废土小馆';
    return '荒原路边摊';
  }
  function getStackCap(itemId) {
    const def = ITEMS[itemId];
    if (!def) return 1;
    if (def.isSeasoning) return 99;
    if (def.cat === 'meat' || def.cat === 'sea' || def.cat === 'plant') return 32;
    return 1;
  }

  function isVessel(itemId) {
    const def = ITEMS[itemId];
    if (!def) return false;
    return !!def.holdsLiquid || !!def.isDryVessel || itemId === 'guitar_case' || itemId === 'banana_leaf' || itemId === 'old_cloth' || itemId === 'oil_drum_lid' || itemId === 'porcelain_plate';
  }

  function normalizeShape(cells) {
    let minX = Infinity, minY = Infinity;
    for (const [x, y] of cells) { if (x < minX) minX = x; if (y < minY) minY = y; }
    const out = cells.map(([x, y]) => [x - minX, y - minY]);
    out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    return out;
  }
  function rotateShape(cells) { return normalizeShape(cells.map(([x, y]) => [-y, x])); }
  function flipShape(cells)   { return normalizeShape(cells.map(([x, y]) => [-x, y])); }
  function shapeBounds(cells) {
    let w = 0, h = 0;
    for (const [x, y] of cells) { if (x + 1 > w) w = x + 1; if (y + 1 > h) h = y + 1; }
    return { w, h };
  }

  function stepsToLevel(steps) {
    if (steps <= 3) return 1;
    if (steps <= 5) return 2;
    if (steps <= 7) return 3;
    return 4;
  }

  function analyzeFrameData(rgba32, jitter = 0) {
    const W = 32, H = 32;
    const lum = new Float32Array(W * H);
    let sumR = 0, sumG = 0, sumB = 0, sumL = 0;
    for (let i = 0; i < W * H; i++) {
      const idx = i * 4;
      const r = rgba32[idx], g = rgba32[idx + 1], b = rgba32[idx + 2];
      sumR += r; sumG += g; sumB += b;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      lum[i] = l;
      sumL += l;
    }
    const N = W * H;
    const meanR = sumR / N, meanG = sumG / N, meanB = sumB / N, meanL = sumL / N;

    let gradSum = 0, gradCnt = 0;
    for (let y = 0; y < H - 1; y++) {
      for (let x = 0; x < W - 1; x++) {
        const i = y * W + x;
        gradSum += Math.abs(lum[i] - lum[i + 1]) + Math.abs(lum[i] - lum[i + W]);
        gradCnt += 2;
      }
    }
    const T = Math.min(100, Math.round((gradSum / gradCnt) * 1.4));

    let varSum = 0, centerL = 0, centerN = 0, borderL = 0, borderN = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const l = lum[y * W + x];
        varSum += (l - meanL) * (l - meanL);
        if (x >= 8 && x < 24 && y >= 8 && y < 24) { centerL += l; centerN++; }
        else { borderL += l; borderN++; }
      }
    }
    const D = Math.min(100, Math.round(Math.sqrt(varSum / N) * 1.3));
    const V = Math.min(100, Math.round(Math.abs((centerL / centerN) - (borderL / borderN)) * 1.8));
    const C = Math.round(meanR * 0.31 + meanG * 0.43 + meanB * 0.26);
    const L = Math.round(meanL);
    const score = ((C * 3 + L * 2 + T * 5 + D * 7 + V * 11 + jitter) % 100 + 100) % 100;

    return {
      r: Math.round(meanR), g: Math.round(meanG), b: Math.round(meanB),
      C, L, T, D, V, jitter, score
    };
  }

  function chooseCategoriesFromMath(feat) {
    const weights = { meat: 16, sea: 16, plant: 16, season: 18, junk: 18 };
    if (feat.b > feat.r + 12 && feat.T < 28) weights.sea += 34;
    if (feat.g > feat.r + 8 && feat.T >= 18) weights.plant += 34;
    if (feat.r > feat.b + 15 && feat.L > 65) weights.meat += 32;
    if (feat.D > 26 || feat.V > 22) weights.junk += 34;
    if (feat.L < 68 || feat.L > 200) weights.season += 32;
    return weights;
  }

  function evaluateDish(dishProducts) {
    let edibleSum = 0;
    let pollSum = 0;
    for (const p of dishProducts) {
      const def = ITEMS[p.baseId];
      if (!def) continue;
      const widen = p.widen || 0;
      const minC = Math.max(0, def.edibleRange[0] - widen);
      const maxC = def.edibleRange[1] + widen;
      const c = p.char;
      let itemEdible = 0;
      if (c >= minC && c <= maxC) {
        const half = Math.max(10, (maxC - minC) / 2);
        const dist = Math.abs(c - def.ediblePeak);
        const ratio = Math.max(0.25, 1 - dist / (half * 1.4));
        const baseEdible = def.cat === 'junk' ? 12 : (def.tier >= 2 ? 36 : 26);
        itemEdible = Math.round(baseEdible * ratio);
      }
      edibleSum += itemEdible;
      pollSum += Math.max(0, Math.round(p.pollution));
    }

    const edibleStars = Math.max(0, Math.min(5, Math.round(edibleSum / 22)));
    const darkStars = Math.max(0, Math.min(5, Math.round(pollSum / 28)));
    return { edibleSum, pollSum, edibleStars, darkStars };
  }

  global.RIFT_DATA = {
    TIERS, ITEMS, UTENSILS, SIM_SCENES, CUSTOMER_TYPES, DARK_CUSTOMER_TYPES, UPGRADES,
    UR_RECIPES: [], BOX_TELEPORT_COST,
    getStackCap, isVessel, getItemBasePrice, calcSuggestedPrice, getMaxAcceptablePrice, getRepTitle,
    normalizeShape, rotateShape, flipShape, shapeBounds,
    stepsToLevel, analyzeFrameData, chooseCategoriesFromMath, evaluateDish
  };
})(typeof window !== 'undefined' ? window : globalThis);
