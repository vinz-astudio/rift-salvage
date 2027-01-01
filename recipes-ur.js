var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Keep the original 32 IDs stable for existing saves.
(function (global) {
  const UR = [
    // ---- 高可食・旧世奢华系 (8) ----
    {
      id: 'ur_01', name: _t('【UR】旧世星辰和牛塔塔'), steps: 6, reqLevel: 3,
      utensils: [_t('温控烘烤机'), _t('研钵搅拌器')],
      materials: { pure_wagyu: 1, ruin_truffle: 1, z_caviar_salt: 1, z_saffron_oil: 1 },
      vesselId: 'j_crystal_dish', vesselName: _t('水晶棱镜碟'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('零污染纯血和牛配白松露与藏红花金油，末日天花板级美味。')
    },
    {
      id: 'ur_02', name: _t('【UR】极地白银鲑配鱼子酱'), steps: 5, reqLevel: 2,
      utensils: [_t('旧时代冰柜'), _t('破铁煎板')],
      materials: { pure_salmon: 1, amber_caviar: 1, z_lemon_juice: 1, z_herb_salt: 1 },
      vesselId: 'porcelain_plate', vesselName: _t('缺角白瓷盘'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('冰镇后轻煎表皮，鱼子爆浆瞬间令人落泪。')
    },
    {
      id: 'ur_03', rare: true, name: _t('【UR】黄金松茸十全清汤'), steps: 7, reqLevel: 3,
      utensils: [_t('拼装煮锅')],
      materials: { golden_matsutake: 1, z_pure_broth: 1, p_gold_bamboo: 1, pure_sea_salt: 1 },
      vesselId: 'j_silver_bowl', vesselName: _t('旧世银汤碗'), isLiquid: true, edibleStars: 6, darkStars: 0,
      desc: _t('一口下去仿佛回到崩塌前的冬夜暖屋。')
    },
    {
      id: 'ur_04', rare: true, name: _t('【UR】波士顿水晶龙虾烩'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('温控烘烤机')],
      materials: { s_pure_lobster: 1, z_butter_cream: 1, z_truffle_salt: 1, p_saffron_bud: 1 },
      vesselId: 'j_gold_platter', vesselName: _t('镀金宴会大盘'), isLiquid: true, edibleStars: 6, darkStars: 0,
      desc: _t('镀金大盘盛装的纯净龙虾，废土贵族的终极幻想。')
    },
    {
      id: 'ur_05', name: _t('【UR】双黄巨蛋舒芙蕾'), steps: 6, reqLevel: 3,
      utensils: [_t('研钵搅拌器'), _t('温控烘烤机')],
      materials: { phoenix_egg: 1, stardust_sugar: 1, z_coco_milk: 1, z_vanilla_bean: 1 },
      vesselId: 'porcelain_plate', vesselName: _t('缺角白瓷盘'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('蓬松如云的奇迹甜点，毫无辐射杂质。')
    },
    {
      id: 'ur_06', name: _t('【UR】黑松露雪花肋眼'), steps: 5, reqLevel: 2,
      utensils: [_t('破铁煎板')],
      materials: { m_frost_ribeye: 1, p_black_truffle: 1, z_red_wine: 1, pure_sea_salt: 1 },
      vesselId: 'j_stone_slab', vesselName: _t('黑曜石板'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('黑曜石板余温滋滋作响，肉汁与酒香完美交融。')
    },
    {
      id: 'ur_07', name: _t('【UR】蔷薇蜜露水蜜桃冰'), steps: 6, reqLevel: 3,
      utensils: [_t('旧时代冰柜')],
      materials: { p_peach_pure: 1, z_rose_syrup: 1, z_maple_drop: 1 },
      vesselId: 'j_crystal_dish', vesselName: _t('水晶棱镜碟'), isLiquid: true, edibleStars: 5, darkStars: 0,
      desc: _t('冰晶闪烁的纯净果露，夏日绿洲级享受。')
    },
    {
      id: 'ur_08', name: _t('【UR】伊比利亚雪灵芝煲'), steps: 7, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐')],
      materials: { m_pure_ham: 1, p_ice_mushroom: 1, z_pure_broth: 1, m_boar_cheek: 1 },
      vesselId: 'cracked_pot', vesselName: _t('裂纹砂锅'), isLiquid: true, edibleStars: 5, darkStars: 0,
      desc: _t('火腿咸鲜吊出雪灵芝清雅甘甜。')
    },

    // ---- 危险美食・高可食高暗黑双修系 (8) ----
    {
      id: 'ur_09', name: _t('【UR】剧毒刺河豚刺身拼'), steps: 7, reqLevel: 3,
      utensils: [_t('旧时代冰柜'), _t('腌渍陶罐')],
      materials: { s_puffer: 1, p_wasabi_root: 1, old_soy: 1, z_caviar_salt: 1 },
      vesselId: 'j_stone_slab', vesselName: _t('黑曜石板'), isLiquid: false, edibleStars: 4, darkStars: 4,
      desc: _t('舌尖微微发麻的致命极鲜，暗黑客与老饕都疯狂。')
    },
    {
      id: 'ur_10', name: _t('【UR】荧光孢子黑蒜牛肝'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('破铁煎板')],
      materials: { glow_spore_cap: 1, m_frost_liver: 1, black_garlic: 1, z_rad_pepper: 1 },
      vesselId: 'j_steel_tray', vesselName: _t('军用不锈钢餐盘'), isLiquid: false, edibleStars: 4, darkStars: 3,
      desc: _t('吃下去会看见微弱紫光，但香得让人停不下筷子。')
    },
    {
      id: 'ur_11', name: _t('【UR】亚龙尾配魔鬼辣骨髓'), steps: 8, reqLevel: 4,
      utensils: [_t('原始火把'), _t('温控烘烤机')],
      materials: { m_dragon_tail: 1, m_titan_marrow: 1, z_ghost_chili: 1, z_cumin_seed: 1 },
      vesselId: 'beast_pelvis', vesselName: _t('巨兽骨盆皿'), isLiquid: false, edibleStars: 4, darkStars: 3,
      desc: _t('火把直烤锁住龙肉汁水，骨髓滚烫火辣。')
    },
    {
      id: 'ur_12', name: _t('【UR】奇美拉深渊血汤'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐')],
      materials: { m_chimera_chop: 1, monster_broth: 1, m_blood_sausage: 1, rad_chili: 1 },
      vesselId: 'rust_helmet', vesselName: _t('生锈钢盔'), isLiquid: true, edibleStars: 3, darkStars: 4,
      desc: _t('倒扣军用钢盔盛装的滚烫红汤，战地传说。')
    },
    {
      id: 'ur_13', name: _t('【UR】酸液水母琉璃冷面'), steps: 5, reqLevel: 2,
      utensils: [_t('旧时代冰柜'), _t('研钵搅拌器')],
      materials: { s_moon_jelly: 1, acid_jelly: 1, z_toxic_lime: 1, p_wasabi_root: 1 },
      vesselId: 'j_glass_jar', vesselName: _t('缺盖玻璃罐'), isLiquid: true, edibleStars: 3, darkStars: 3,
      desc: _t('冰凉爽脆却带着微弱酸蚀感。')
    },
    {
      id: 'ur_14', name: _t('【UR】火鸟翼蜂蜜焦糖烤'), steps: 7, reqLevel: 3,
      utensils: [_t('原始火把'), _t('温控烘烤机')],
      materials: { m_phoenix_wing: 1, wild_honey: 1, nectar_glaze: 1, z_ghost_chili: 1, z_ember_salt: 1 },
      vesselId: 'j_coal_shovel', vesselName: _t('断柄铁煤铲'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('用铁煤铲端上桌的炙热蜜汁烤翅！')
    },
    {
      id: 'ur_15', name: _t('【UR】结晶帝王蟹蒜香油淋'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('拼装煮锅')],
      materials: { crystal_crab: 1, z_garlic_powder: 1, z_chili_oil: 1, rice_wine: 1 },
      vesselId: 'pot_bottom', vesselName: _t('破铁锅底'), isLiquid: true, edibleStars: 4, darkStars: 2,
      desc: _t('连壳都晶莹酥脆的豪横硬菜。')
    },
    {
      id: 'ur_16', name: _t('【UR】泰坦骨髓松露烩饭'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅')],
      materials: { p_moss_rice: 1, m_titan_marrow: 1, truffle_oil: 1, cheese_dust: 1 },
      vesselId: 'j_iron_kettle', vesselName: _t('铸铁老茶壶'), isLiquid: true, edibleStars: 4, darkStars: 1,
      desc: _t('每一粒黑糯米都裹满金黄骨髓与松露香。')
    },

    // ---- 终极暗黑・高毒奇观系 (10，暗黑客狂喜！) ----
    {
      id: 'ur_17', name: _t('【UR】机油酥炸千年老皮靴'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶'), _t('原始火把')],
      materials: { rotten_boot: 1, waste_oil: 1, rust_powder: 1, z_motor_grease: 1 },
      vesselId: 'j_hubcap', vesselName: _t('生锈轮毂盖'), isLiquid: false, edibleStars: 1, darkStars: 5,
      desc: _t('外酥里韧的废土传奇，普通人吃一口进医院，暗黑老饕付五倍！')
    },
    {
      id: 'ur_18', name: _t('【UR】漏液电池酸雨浓汤'), steps: 4, reqLevel: 2,
      utensils: [_t('拼装煮锅')],
      materials: { old_battery: 1, j_battery_dead: 1, acid_rain: 1, z_boiler_rust: 1 },
      vesselId: 'j_mask_shell', vesselName: _t('防毒面具壳'), isLiquid: true, edibleStars: 0, darkStars: 5,
      desc: _t('闪烁蓝绿色电火花的浓稠液体，剧毒鉴赏家的挚爱。')
    },
    {
      id: 'ur_19', name: _t('【UR】碎玻璃铁钉脆饼'), steps: 6, reqLevel: 3,
      utensils: [_t('废土油炸桶'), _t('研钵搅拌器')],
      materials: { broken_glass: 1, rust_nail: 1, z_chalk_dust: 1, waste_oil: 1 },
      vesselId: 'oil_drum_lid', vesselName: _t('油桶铁圆盖'), isLiquid: false, edibleStars: 0, darkStars: 5,
      desc: _t('咬下去火花四溅的终极硬核点心。')
    },
    {
      id: 'ur_20', name: _t('【UR】焦黑轮胎皮卤双臭'), steps: 5, reqLevel: 2,
      utensils: [_t('腌渍陶罐'), _t('拼装煮锅')],
      materials: { rubber_tire: 1, rotten_beef: 1, rad_fish: 1, z_fish_sauce_bad: 1 },
      vesselId: 'rotten_boot', vesselName: _t('烂靴子'), isLiquid: true, edibleStars: 1, darkStars: 5,
      desc: _t('烂靴子盛装的双倍腐臭卤味，方圆三里鸦雀无声。')
    },
    {
      id: 'ur_21', name: _t('【UR】电路板烩辐射泥汤'), steps: 4, reqLevel: 2,
      utensils: [_t('拼装煮锅')],
      materials: { j_circuit_board: 1, wet_mud: 1, z_dirty_water: 1, rust_brine: 1 },
      vesselId: 'plastic_bottle', vesselName: _t('切半塑料瓶'), isLiquid: true, edibleStars: 0, darkStars: 5,
      desc: _t('硅晶与重金属交织的电子浓汤。')
    },
    {
      id: 'ur_22', retired: true, name: _t('【UR】黑煤灰裹牛皮革卷'), steps: 4, reqLevel: 2,
      utensils: [_t('原始火把'), _t('徒手处理')],
      materials: { tough_leather: 1, z_smoke_soot: 1, z_motor_grease: 1, coal_ash: 1 },
      vesselId: 'guitar_case', vesselName: _t('残旧吉他箱'), isLiquid: false, edibleStars: 1, darkStars: 4,
      desc: _t('吉他箱端出的漆黑皮卷，看着像艺术品。')
    },
    {
      id: 'ur_23', name: _t('【UR】巨蟑虫饼夹生锈铁板'), steps: 5, reqLevel: 2,
      utensils: [_t('破铁煎板'), _t('原始火把')],
      materials: { roach_skewer: 1, m_maggot_cake: 1, rust_powder: 1, z_ghost_chili: 1 },
      vesselId: 'j_brick', vesselName: _t('红砖半块'), isLiquid: false, edibleStars: 2, darkStars: 4,
      desc: _t('铺在半块红砖上的蛋白暴击三明治。')
    },
    {
      id: 'ur_24', name: _t('【UR】毒雾河豚内脏冻'), steps: 6, reqLevel: 3,
      utensils: [_t('旧时代冰柜'), _t('研钵搅拌器')],
      materials: { s_puffer: 1, sludge_liver: 1, m_slime_meat: 1, z_toxic_lime: 1 },
      vesselId: 'j_glass_tube', vesselName: _t('实验室玻璃管'), isLiquid: true, edibleStars: 1, darkStars: 5,
      desc: _t('装在玻璃试管里的翡翠色剧毒果冻。')
    },
    {
      id: 'ur_25', retired: true, name: _t('【UR】湿纸板红烧烂肉'), steps: 4, reqLevel: 2,
      utensils: [_t('拼装煮锅')],
      materials: { cardboard_box: 1, rotten_beef: 1, vinegar_dregs: 1, ash_salt: 1 },
      vesselId: 'tin_lunchbox', vesselName: _t('瘪掉铁饭盒'), isLiquid: true, edibleStars: 1, darkStars: 4,
      desc: _t('以假乱真的废墟纸板肉，吸满了酸醋汁。')
    },
    {
      id: 'ur_26', name: _t('【UR】海星藤壶铁砂大杂烩'), steps: 5, reqLevel: 2,
      utensils: [_t('废土油炸桶')],
      materials: { s_starfish: 1, s_barnacle: 1, m_duck_gizzard: 1, z_boiler_rust: 1 },
      vesselId: 'j_rust_bucket', vesselName: _t('漏底铁水桶'), isLiquid: false, edibleStars: 1, darkStars: 4,
      desc: _t('嘎吱作响的硬壳海鲜桶，牙口不好别点。')
    },

    // ---- 奇幻异星・末日创意风味系 (6) ----
    {
      id: 'ur_27', name: _t('【UR】奇异鹿香绒菇菌皇汤'), steps: 6, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('温控烘烤机')],
      materials: { deer_mushroom: 1, p_morel: 1, p_cloud_ear: 1, monster_broth: 1 },
      vesselId: 'broken_kettle', vesselName: _t('缺口铝水壶'), isLiquid: true, edibleStars: 4, darkStars: 1,
      desc: _t('菌香浓郁到能穿透防毒面具。')
    },
    {
      id: 'ur_28', name: _t('【UR】芭蕉叶泥裹烤异兽肉'), steps: 5, reqLevel: 2,
      utensils: [_t('原始火把'), _t('徒手处理')],
      materials: { monster_loin: 1, banana_leaf: 1, wet_mud: 1, z_cumin_seed: 1 },
      vesselId: 'j_lotus_leaf', vesselName: _t('干枯大荷叶'), isLiquid: false, edibleStars: 4, darkStars: 2,
      desc: _t('废土版叫花鸡！敲开泥壳瞬间肉香炸裂。')
    },
    {
      id: 'ur_29', name: _t('【UR】琉璃盲虾配山葵冰露'), steps: 5, reqLevel: 2,
      utensils: [_t('旧时代冰柜')],
      materials: { glass_prawn: 1, wasabi_paste: 1, z_sake_lees: 1, p_snow_pear: 1 },
      vesselId: 'j_coconut_shell', vesselName: _t('半个干椰壳'), isLiquid: true, edibleStars: 4, darkStars: 1,
      desc: _t('小巧椰壳里的清冽鲜虾冷盘。')
    },
    {
      id: 'ur_30', rare: true, name: _t('【UR】千年参鸡腿暖胃煲'), steps: 7, reqLevel: 3,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐')],
      materials: { p_ginseng: 1, m_duck_confit: 1, p_red_dates: 1, z_pure_broth: 1 },
      vesselId: 'cracked_pot', vesselName: _t('裂纹砂锅'), isLiquid: true, edibleStars: 6, darkStars: 0,
      desc: _t('一口下去辐射值都感觉降了一半的药膳汤。')
    },
    {
      id: 'ur_31', name: _t('【UR】星尘草莓千层冰糕'), steps: 4, reqLevel: 2,
      utensils: [_t('旧时代冰柜'), _t('研钵搅拌器')],
      materials: { star_berry: 1, p_cherry_pure: 1, stardust_sugar: 1, z_butter_cream: 1 },
      vesselId: 'j_brass_tray', vesselName: _t('铜制天平托盘'), isLiquid: false, edibleStars: 5, darkStars: 0,
      desc: _t('仿佛星河凝结而成的甜点杰作。')
    },
    {
      id: 'ur_32', name: _t('【UR】渊海章鱼辣味翅汤'), steps: 8, reqLevel: 4,
      utensils: [_t('拼装煮锅'), _t('腌渍陶罐'), _t('温控烘烤机')],
      materials: { s_octopus_ring: 1, s_abyss_pearl: 1, z_pure_broth: 1, z_ghost_chili: 1 },
      vesselId: 'beast_pelvis', vesselName: _t('巨兽骨盆皿'), isLiquid: true, edibleStars: 5, darkStars: 0,
      desc: _t('8 步工序煮出的弹牙海味，辣得满座皆惊。')
    }
  ];

  const D = global.RIFT_DATA;
  const rare = ['rift_steak', 'nebula_eel', 'moon_bloom'];
  for (const [i, recipe] of UR.entries()) {
    recipe.tier = 5;
    recipe.name = recipe.name.replace(_t('【UR】'), '').trim();
    const main = rare[i % 3];
    recipe.materials[main] = 2;
  }

  // Each row pairs a main ingredient with a different garnish or seasoning.
  const collections = [
    [6, 'canned_spam crow_wing oil_clam', 'smog_onion salt_kelp'],
    [10, 'jerky_beef boar_belly glow_shrimp neon_eel mud_frog', 'ash_bamboo ember_pepper'],
    [14, 'mutant_wagyu cyber_bacon frost_venison crystal_crab glass_prawn abyss_scallop mutant_squid', 'velvet_ear old_soy'],
    [20, 'pure_wagyu phoenix_egg pure_salmon glacier_uni m_sky_pigeon', 'ruin_truffle golden_matsutake pure_sea_salt p_gold_bamboo'],
    [26, 'ember_heart sunfin lava_cap', 'ruin_truffle golden_matsutake pure_sea_salt p_gold_bamboo amber_caviar p_saffron_bud stardust_sugar nectar_glaze phoenix_egg']
  ];
  const methods = [
    [_t('煎板双拼'), _t('破铁煎板'), 'rust_plate'],
    [_t('营火炖盅'), _t('拼装煮锅'), 'cracked_bowl'],
    [_t('烟熏拼盘'), _t('铁皮烟熏箱'), 'porcelain_plate'],
    [_t('清蒸小碟'), _t('多层铝蒸笼'), 'j_crystal_dish'],
    [_t('窑烤盛宴'), _t('耐火砖窑炉'), 'j_silver_bowl']
  ];
  collections.forEach(([count, mains, sides], tier) => {
    const a = mains.split(' '), b = sides.split(' ');
    for (let i = 0; i < count; i++) {
      const main = a[i % a.length], side = b[Math.floor(i / a.length)];
      const [method, tool, vesselId] = methods[(i + tier) % Math.min(5, tier + 2)];
      const first = D.ITEMS[main].name, second = D.ITEMS[side].name;
      UR.push({
        id: 'ur_' + String(UR.length + 1), tier, name: _t`${second}配${first}·${method}`,
        steps: tier + 2, reqLevel: 1 + Math.floor(tier / 2), utensils: [tool],
        materials: { [main]: tier >= 3 ? 2 : 1, [side]: 1 },
        vesselId, vesselName: D.ITEMS[vesselId].name, isLiquid: tool === methods[1][1],
        edibleStars: tier + 1, darkStars: 0, desc: _t`用${tool}烹制${first}，以${second}佐味。`
      });
    }
  });
  // Ultra-rare (D.RARES): never drawn like the others, and not taught in other diners.
  UR.push({ id: 'ur_cake', rare: true, tier: 5, name: _t('【UR】末日前最后一块蛋糕'), steps: 7, reqLevel: 3, utensils: [_t('研钵搅拌器'), _t('温控烘烤机')],
    materials: { phoenix_egg: 2, stardust_sugar: 1, z_butter_cream: 2, z_vanilla_bean: 1 }, vesselId: 'porcelain_plate', vesselName: _t('缺角白瓷盘'), isLiquid: false, edibleStars: 6, darkStars: 0,
    desc: _t('蜡烛还没有吹。没有人知道那天是谁的生日，所以每个人都可以许愿。') },
  // Plain food, two steps, the lowest cooking level, a fair price for what is in it: that is what makes it special (owner, 2026-12-28).
  { id: 'ur_rice', rare: true, tier: 5, name: _t('【UR】妈妈的蛋炒饭'), steps: 2, reqLevel: 1, utensils: [_t('破铁煎板')],
    materials: { p_moss_rice: 1, m_crystal_egg: 1, z_onion_oil: 1, z_sand_salt: 1 }, vesselId: 'cracked_bowl', vesselName: D.ITEMS.cracked_bowl.name, isLiquid: false, edibleStars: 6, darkStars: 0,
    desc: _t('材料很普通，火候也不难。可是谁来炒，都差一点点。只有这一份食谱没有差。') });
  D.UR_RECIPES = UR;
  // The collection: 108 recipes with the five ultra-rare ones (32 of tier 5). `retired` ones (ur_22, ur_25) keep their place in UR_RECIPES,
  // for saves that learned them, but are not drawn, not in the codex and in no count.
  D.COLLECTION = UR.filter(r => !r.retired);
  // One roll per discovery. No duplicate recipes. Finished tiers leave the pool.
  const tierWeights = [44, 30, 14, 7, 3.5, 1.5];
  D.tasteRecipeChance = tier => D.EXPLORE_LEVELS[0].urRate * tierWeights[tier] / 100;
  // open: the game's own question "may this one come out now?" (the diner's level). With it a recipe that is in no level table (the five boss recipes) is never drawn.
  D.drawRecipe = (unlocked, chance, random = Math.random, open = null) => {
    if (random() >= chance) return null;
    const known = new Set(unlocked);
    const pools = D.TIERS.map(t => UR.filter(r => r.tier === t.id && !r.rare && !r.retired && !known.has(r.id) && (!open || D.OPEN_RECIPES[r.id] && open(r.id))));
    const weights = tierWeights.map((w, i) => pools[i].length ? w : 0);
    let n = random() * weights.reduce((sum, w) => sum + w, 0);
    for (const [i, w] of weights.entries()) {
      if (n < w) return pools[i][Math.floor(random() * pools[i].length)];
      n -= w;
    }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);

// What each diner level opens. Level = state.floor + 1. Line 1 is level 1. One place for all of it: change an id's line here and everything follows.
// Settled with the owner on 2026-12-28. Kept true by tests/unlocks.cjs: every id once, and no recipe before its last food.
(global => {
  const D = global.RIFT_DATA, _t = global._t;
  const at = lines => { const out = {}; lines.forEach((line, i) => line.split(' ').forEach(id => { if (id) out[id] = i + 1; })); return out; };
  D.OPEN_FOODS = at([
    'rotten_beef rad_fish acid_rain rust_potato p_ash_sprout s_silver_bait canned_spam smog_onion salt_kelp crow_wing oil_clam deer_mushroom blue_corn ash_salt ash_bamboo neon_eel jerky_beef boar_belly glow_shrimp mud_frog ember_pepper rad_chili mutant_wagyu cyber_bacon crystal_crab glass_prawn velvet_ear old_soy pure_sea_salt m_thunder_drum p_sun_squash p_rift_berry waste_oil rust_powder mold_moss vinegar_dregs mutant_rat rust_loach acid_herb coal_ash roach_skewer dog_rib black_garlic deer_tongue spore_oil wire_octopus sludge_liver smoked_paprika',
    'p_gold_bamboo frost_venison abyss_scallop acid_jelly rad_turnip rust_brine m_rat_tail rust_snail thorn_cactus chitin_wing cheese_dust sweet_tuber s_sea_cucumber m_scorp_tail rice_wine spore_lotus s_ink_cuttle glow_spore_cap wild_honey',
    'ruin_truffle s_dusk_clam m_beast_heart mutant_squid s_rad_crab_s p_rotten_leaf z_dirty_water m_lizard_leg s_sludge_carp p_bitter_root m_spider_leg z_rad_pepper p_rad_cabbage s_razor_clam m_pork_rind z_ginger_juice p_ghost_fern crystal_melon monster_broth s_puffer',
    'rift_steak pure_wagyu phoenix_egg z_boiler_rust m_canned_beef s_rust_oyster p_wild_leek z_smoke_soot m_yak_tongue z_garlic_powder p_moss_rice s_conch m_duck_gizzard z_bean_paste p_honey_fig star_berry wasabi_paste s_eel_fillet monster_loin p_snow_pear',
    'ember_heart glacier_uni nectar_glaze m_ox_tripe s_octopus_ring p_iron_yam m_hound_neck z_vinegar_rice steel_turtle s_sea_bream m_crow_breast s_dead_shrimp p_rust_melon z_sour_whey m_maggot_cake z_onion_oil truffle_oil p_emerald_pea titan_bone bone_marrow_oil',
    'm_sky_pigeon amber_caviar stardust_sugar p_flame_chili s_catfish p_milk_shroom m_goat_chop z_chili_oil p_night_orchid m_boar_cheek z_ghost_chili s_mussel_clump p_sour_plum z_bitter_tea m_blood_sausage s_geoduck s_snow_crab p_purple_okra p_ginseng',
    'nebula_eel z_deep_soy p_saffron_bud s_lamprey p_nettle z_sand_salt m_bat_wing m_deer_shank s_anchovy p_taro_ball z_cumin_seed m_frog_back z_herb_salt s_mantis_shrimp p_amber_ginger m_chimera_chop z_oyster_sauce s_coral_fish s_leviathan_fin m_wagyu_tongue',
    'm_pure_tender m_frost_ribeye p_black_truffle m_mutant_rib s_tuna_belly p_morel m_elk_rib z_red_wine s_starfish p_acorn z_fish_sauce_bad m_snake_steak s_abalone_s p_pumpkin z_lemon_juice p_chestnut s_gold_pomfret',
    'sunfin pure_salmon golden_matsutake z_pure_broth m_pork_jowl s_lobster p_cloud_ear m_lamb_saddle z_miso_paste m_worm_jerky s_barnacle m_slime_meat s_mud_crab p_garlic_sprout z_butter_cream',
    'moon_bloom p_cherry_pure p_ice_mushroom p_sea_buckthorn z_motor_grease z_malt_syrup m_mole_paw s_eel_bone m_amber_ham s_pearl_clam p_red_dates z_curry_block m_frost_liver s_king_oyster z_maple_drop',
    'lava_cap m_pure_ham s_crystal_squid m_hyena_steak p_lotus_seed z_sesame_paste s_cod_cheek p_white_radish z_coco_milk m_crystal_egg s_ray_wing z_truffle_salt',
    'z_ember_salt m_titan_marrow s_whale_fat s_river_shrimp m_crab_meat_m s_clam_meat p_frost_apple z_sake_lees m_duck_confit s_halibut p_blood_orange p_wasabi_root z_rose_syrup',
    'z_void_nectar s_mirror_crab z_vanilla_bean p_kelp_shoot p_taro_stem z_plum_sauce m_bison_hump s_red_snapper p_pine_nut m_dragon_tail s_moon_jelly',
    'z_saffron_oil p_peach_pure z_caviar_salt z_chalk_dust z_toxic_lime z_mustard_seed m_quail_pair s_salmon_roe',
    'm_comet_egg p_frost_lotus s_pure_lobster p_kiwi_mutant z_tea_oil m_phoenix_wing s_abyss_pearl'
  ]);
  D.OPEN_RECIPES = at([
    'ur_33 ur_34 ur_36 ur_38',
    'ur_35 ur_37',
    'ur_39 ur_40 ur_41 ur_42',
    'ur_43 ur_44 ur_45 ur_46',
    'ur_47 ur_48 ur_49 ur_50',
    'ur_51 ur_52 ur_53 ur_54 ur_55 ur_56',
    'ur_57 ur_58 ur_59 ur_60',
    'ur_61 ur_62 ur_63 ur_64',
    'ur_65 ur_66 ur_67 ur_68 ur_69 ur_70',
    'ur_23 ur_71 ur_72 ur_73 ur_74 ur_75',
    'ur_28 ur_76 ur_77 ur_78 ur_79 ur_80',
    'ur_20 ur_81 ur_82 ur_83 ur_84',
    'ur_02 ur_85 ur_86 ur_87 ur_88 ur_89',
    'ur_26 ur_90 ur_91 ur_92 ur_93',
    'ur_27 ur_94 ur_95 ur_96 ur_97 ur_98',
    'ur_06 ur_99 ur_100 ur_101',
    'ur_10 ur_102 ur_103 ur_104',
    'ur_12 ur_105 ur_106 ur_107',
    'ur_15 ur_108 ur_01',
    'ur_17 ur_05 ur_09',
    'ur_18 ur_11 ur_13',
    'ur_21 ur_16 ur_24',
    'ur_31 ur_29'
  ]);
  D.OPEN_FURNITURE = at([
    'f_scrap_table f_crate_table f_barrel_stove f_gas_range f_potted_moss f_tireflower f_counter f_rug_sack f_rug_tyre',
    'f_tyre f_grill f_neon_sign f_rug_flour',
    'f_spool f_cactus f_carpet_rug f_rug_road',
    'f_iron_booth f_shroom_lamp f_fan f_rug_flower f_dark_candles',
    'f_roadsign f_lampjar f_steamer f_rug_army',
    'f_heater f_wok f_rug_red',
    'f_manhole f_rust_cat f_rug_hide',
    'f_bench f_fryer f_rug_grand f_specimen_jar',
    'f_hood f_solar',
    'f_jukebox f_kiln f_reactor_oven',
    'f_vending f_robot f_incense_skull',
    'f_holo_menu f_arcade',
    'f_pulse f_aquarium',
    'f_mosaic',
    'f_fridge_display',
    '',
    'f_coffee',
    'f_bookshelf',
    '',
    'f_water_fountain',
    'f_velvet_booth',
    'f_piano',
    '',
    '',
    '',
    'f_trophy_shelf'
  ]);
  // Since v14.14 the pieces of the upper levels stand there (they stood lower before; a save of then keeps them open: OPEN_BEFORE in app.js, state.open.keep).
  D.OPEN_LOOKS = {
    base: at(['salvage', 'plaster', '', 'wood', '', '', 'brick', '', '', 'tile']),
    paper: at(['none', '', 'stripe', '', 'dot', '', '', 'diamond', '', '', 'star']),
    color: at(['plain', 'cream', '', 'coral', '', 'teal', '', 'mustard', '', 'sage', '', 'navy']),
    item: at(['w_chef w_rift', 'w_lamp w_lantern', '', 'w_window w_porthole w_warning_tape', '', 'w_sign', '', 'w_buswindow w_skull_trophy', '', 'w_portrait', '', 'w_blackmarket_neon', '', '', '', '', '', '', 'w_clock', '', '', '', 'w_sunset', '', 'w_neon']),
    front: at(['wood', '', 'arch', '', '', 'wide', '', '', 'neon', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'rift']),
    outdoor: at(['o_menu', 'o_postbox', 'o_planter', '', 'o_lantern o_sludge_barrel', 'o_clock', '', 'o_sign', 'o_toxic_sign', '', 'o_arrow', '', 'o_purple_mist_sign', '', '', 'o_holo']),
    floor: at(['checker', 'wood', '', 'steel', '', 'retro_red', '', 'sandstone', '', 'neon_dark'])
  };
  // Recipes handed over on reaching a level: a tier (0 to 5) or one recipe. 26 in all. The three of level 1 can be cooked on the first stove, from foods a level 2 factory grows.
  // Diners from before the first levels were paced (state.paced, v14.32) never got those three: they follow LEVEL_GIFTS_BEFORE, also 26.
  D.LEVEL_GIFTS = [['ur_34','ur_36','ur_38'],[0,0],[0,1],[1],[1],[2],[2,2],[2,2],[3,3],[3,3],[3],[3],[4],[4],[4],[4],['ur_27'],['ur_06']];
  D.LEVEL_GIFTS_BEFORE = [[],[0,0],[0,1],[1,1],[1,1],[2,2],[2,2],[2,2],[3,3],[3,3],[3],[3],[4],[4],[4],[4],['ur_27'],['ur_06']];
  // One real thing handed over on reaching a level, once (state.levelThings keeps the levels): 'kind:id', kind furn (furnitureInv), item (a wall piece), outdoor (an outdoor piece)
  // or front (a front style, owned from then on).
  D.LEVEL_THINGS = { 7: 'furn:f_rust_cat', 9: 'furn:f_hood', 15: 'furn:f_fridge_display', 16: 'outdoor:o_holo', 17: 'furn:f_coffee', 18: 'furn:f_bookshelf', 19: 'item:w_clock', 20: 'furn:f_water_fountain',
    21: 'furn:f_velvet_booth', 22: 'furn:f_piano', 23: 'item:w_sunset', 24: 'front:rift', 25: 'item:w_neon', 26: 'furn:f_trophy_shelf' };
  // Ultra-rare finds (D.RARES) that turn up only from a diner level on. The chance stays that of RARES; one found already is kept.
  D.RARE_LEVEL = { x_moonfish: 16, x_hen: 19, x_carousel: 23, x_carrot: 25 };
  // What the first win by hand of each boss gives. foods[0]: first win at 简单, foods[1]: at 普通 (3 foods each; they are opened for good and 2 pieces of each come along).
  // recipe: the boss's own recipe, once, at the first win at 地狱; it is in no other source. Hard and hell also give a title, a frame and a medal (honors.js).
  const foods = line => line.split(' ');
  D.BOSS_GIFTS = {
    boss: { foods: [foods('m_ox_tripe p_flame_chili steel_turtle'), foods('m_frost_ribeye m_mutant_rib m_pork_jowl')], recipe: 'ur_19' },
    boss2: { foods: [foods('s_octopus_ring s_catfish s_sea_bream'), foods('pure_salmon s_tuna_belly s_lobster')], recipe: 'ur_32' },
    boss3: { foods: [foods('p_iron_yam p_milk_shroom p_night_orchid'), foods('golden_matsutake p_morel p_cloud_ear')], recipe: 'ur_07' },
    boss4: { foods: [foods('m_hound_neck m_goat_chop m_boar_cheek'), foods('m_pure_tender m_elk_rib m_lamb_saddle')], recipe: 'ur_08' },
    boss5: { foods: [foods('z_vinegar_rice z_chili_oil z_ghost_chili'), foods('z_pure_broth z_red_wine z_miso_paste')], recipe: 'ur_14' }
  };
  // The features that wait for a diner level (the others wait for boss wins, see FEATURES in app.js). honors.js reads `rank`, duel.js and social.js ask the game.
  // A new diner opens one system per level (owner, 2027-01-01). `kitchen` is the menu with its prices, the market and the stock page; `trip` also has the codex and the daily tasks;
  // `lab` (dishes and utensils) comes at its level once a chef is hired. A diner from before (no state.paced) has all of these, and friends, boards and duels at the levels of then.
  D.FEATURE_LEVEL = { farm: 2, kitchen: 2, trip: 3, staff: 4, lab: 4, friends: 5, rank: 5, duel: 6 };
  D.FEATURE_BEFORE = { friends: 3, rank: 4, duel: 5 };
  D.PACED_FEATURES = ['farm', 'kitchen', 'trip', 'staff', 'lab'];
  D.featureLevel = (st, id) => (!st?.paced && D.FEATURE_BEFORE[id]) || D.FEATURE_LEVEL[id];
  D.FEATURE_IDS = [...D.PACED_FEATURES, 'friends', 'rank', 'duel', 'event', 'shop', 'sweep'];   // in the order the expansion page lists them
  // The first levels of a new diner, where the boss works alone: guests an hour (instead of D.FOOTFALL.perHour) and how much longer they wait. From the level after the last line on, all is as usual.
  D.PACE = [{ guests: 120, patience: 1.8 }, { guests: 160, patience: 1.5 }, { guests: 200, patience: 1.25 }];
  // One small thing to do before the step up from a level, besides the gold: what the lessons count, and how many. So hours away never open several systems at once.
  D.LEVEL_TASKS = { 1: { count: 'serve_customer', need: 15 }, 2: { count: 'harvest', need: 1 }, 3: { count: 'teleport', need: 1 } };
  // What comes along with a system, once, so that it can be tried at once: pieces of food or materials, furniture, gear, energy, gold. `lab`: when the lab opens.
  D.LEVEL_PACKS = {
    1: { items: { crow_wing: 20, smog_onion: 20, canned_spam: 20, oil_clam: 20, salt_kelp: 40, rust_plate: 2, char_wood: 1, wet_mud: 2, j_coconut_shell: 1 } },
    2: { furn: ['f_gas_range'] },
    3: { gear: ['iron_shovel'], energy: 4 },
    4: { gold: 300 },
    lab: { items: { blue_corn: 8, deer_mushroom: 8 } },
    // What comes with each further step of the lab (D.LAB_STEPS).
    lab2: { items: { ash_salt: 8 } },
    lab3: { items: { ash_bamboo: 8 } },
    lab4: { items: { blue_corn: 6, deer_mushroom: 6, ash_bamboo: 6 } },
    lab5: { items: { salt_kelp: 8 } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
