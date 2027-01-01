# 暗黑料理摆设美术清单（交接给 Claude 主导生图与合图）

> 对应代码 PR 分支：`feat/dark-cuisine`（已完成数值、逻辑、解锁、教程与测试；当前暂用 `artOf` 借图占位，**未改动 `art/` 下任何图集**）。
> 生图前必读：[style-card.md](./style-card.md)（暖废土·二头身粗棕线可爱平涂插画，`#4a2c22` 粗描边、平涂+单层暖阴影、禁止素描/噪点/写实；家具 26.57° 斜角、不对称件必须 2×2 四向真 3D 绘制，禁止纯 2D 镜像）。

---

## 一、需要新画的 10 件暗黑摆设

> 另有 5 件现有摆设（`f_potted_moss`、`f_shroom_lamp`、`f_aquarium`、`o_planter`、`w_rift`）已附带轻量 `+1%` 暗黑客，**无需重画**。

| # | ID | 中文名 | 英文名 | 类别 | 稀有 | 视觉设计要求（暖废土可爱二头身） | 朝向 / 对称性 | 发光色 `GLOW` | 当前临时 `artOf` | 目标图集与格位 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `f_dark_candles` | 黑焰蜡烛台 | Blackflame Candelabra | `decor`（仅室内） | 常规 | 废铁管焊成的三叉烛台，插着融化的暗紫色粗蜡烛，燃着可爱幽紫色小火苗，底座绕一圈细铁丝 | 对称（1×2 格：FR/FL 镜像 + BR/BL 镜像） | `#b08cff` | `f_lampjar` | `art/details.webp` 新增 1 对（2 格） |
| 2 | `f_specimen_jar` | 幽绿实验标本罐 | Eerie Specimen Jar | `decor`（仅室内） | 常规 | 粗铜盖厚玻璃大罐，里面泡着发光荧光绿的呆萌变异小水母/触手，带气泡与压力表 | 不对称（正面带标签与压力表，须真 4 向 F/B/R/L） | `#6de88b` | `f_aquarium` | `art/details.webp` + `asym-left.webp` + `asym-back.webp` |
| 3 | `f_incense_skull` | 骷髅怪味香炉 | Skull Incense Burner | `decor`（仅室内） | 常规 | 废弃小铁锅改造成的歪牙萌系兽骨香炉，头顶冒出卷卷淡紫色怪味烟圈，底座有铜铆钉 | 不对称（正面骷髅眼鼻朝向，须真 4 向 F/B/R/L） | `#b08cff` | `f_heater` | `art/details.webp` + `asym-left.webp` + `asym-back.webp` |
| 4 | `f_abyss_altar` | 渊底黑晶祭坛 | Abyss Crystal Altar | `decor`（仅室内） | **奇珍 (`rare`)** | 须「一眼看出是奇珍」：浮在废土铜座上的多面暗紫黑曜晶簇，绕着微光符文环与小骨饰 | 对称或四向（同 `f_starglobe` 规则） | `#b08cff` | `f_starglobe` | `art/details.webp` 新增 1 对 + `art/rare.webp` **第 19 格（index 18）** |
| 5 | `o_sludge_barrel` | 渗漏酸液桶 | Leaking Acid Drum | `outdoor`（仅室外） | 常规 | 歪斜生锈铁油桶，盖口溢出亮绿色荧光黏液（可爱果冻质感，不恶心），桶身有简易黄黑警戒标 | 不对称（正面警戒标与溢出口，须真 4 向 F/B/R/L） | `#6de88b` | `o_planter` | `art/details.webp` + `asym-left.webp` + `asym-back.webp` |
| 6 | `o_toxic_sign` | 生锈毒气警示牌 | Rusty Gas Warning Sign | `outdoor`（仅室外） | 常规 | 废铁架立式三角牌，黄底黑边画着萌版防毒面具/三叶辐射标，边角带锈迹与小螺钉 | 不对称（牌面正反面不同，须真 4 向 F/B/R/L） | `#88e05a` | `o_sign` | `art/details.webp` + `asym-left.webp` + `asym-back.webp` |
| 7 | `o_purple_mist_sign` | 紫雾暗巷灯牌 | Purple Mist Alley Sign | `outdoor`（仅室外） | 常规 | 废旧路灯杆挂着发光紫色霓虹「骷髅酒杯」小灯牌，底座绕着几根旧电线 | 不对称（灯牌正反与灯杆方向，须真 4 向 F/B/R/L） | `#b08cff` | `o_holo` | `art/details.webp` + `asym-left.webp` + `asym-back.webp` |
| 8 | `w_warning_tape` | 生化警戒条 | Biohazard Tape | `wall`（1 段墙） | 常规 | 贴在墙上的黄黑斜纹旧胶带与迷你警示贴纸，带一点卷边与胶痕 | 墙面 2D 正视（`200×200`） | — | `w_rift` | `art/wallart.png` 新增格位（建议扩为 4×4） |
| 9 | `w_skull_trophy` | 歪斜变异颅骨挂饰 | Crooked Mutant Skull | `wall`（1 段墙） | 常规 | 木盾牌底板上挂着可爱二头身双角变异兽头骨，其中一只角缠着红布条 | 墙面 2D 正视（`200×200`） | — | `w_sign` | `art/wallart.png` 新增格位 |
| 10 | `w_blackmarket_neon` | 裂隙黑市霓虹灯 | Blackmarket Neon | `wall`（1 段墙） | 常规 | 弯管霓虹灯拼成的紫色小蝙蝠/骷髅招牌，带粗糙接电线 | 墙面 2D 正视（`200×200`） | `#b08cff` | `w_neon` | `art/wallart.png` 新增格位 |

---

## 二、合图与验收对接步骤（Claude 生图完成后执行）

1. **写入图集**：
   - 将 7 件地面/室外摆设合入 `art/details.webp`（以及不对称件的 `asym-left.webp`、`asym-back.webp`），并更新 `data.js` 的 `PAIR_ROWS`。
   - 将 3 件墙饰合入 `art/wallart.png`（由 4×3 扩为 4×4，并同步检查 `55-kitchen-walls.js` 中 `wallIcon` 的 `background-size` 与 `--pos` 行高百分比）。
   - 将 `f_abyss_altar` 图标合入 `art/rare.webp` 的 index 18（第 4 行第 4 格，无需扩容，`5×4=20` 格已预留空位）。
2. **移除 `artOf` 临时借图**：
   - 在 `data.js` 为 7 件 `decor`/`outdoor` 填上正式 `pair` 编号，移除全部 10 件的 `artOf`。
   - 在 `src/app/50-bag-crafting.js` 的 `FURN_BOX` 补入 4 件室内 `decor` 的裁切框百分比。
3. **更新测试与指纹**：
   - 更新 `docs/art/attribution.json` 与 `tests/furniture.cjs` 的 `paired` 计数、`asymLeft` / `asymBack` 映射。
   - 跑 `python tools/art-sums.py` 更新指纹。
   - 跑全量验收：`python tests/art.py`、`python tests/angles.py`、`python tests/art-consistency.py`、`node tests/scene.cjs`、`node tools/check.mjs --focus --base=origin/main`，以及四向并排截图验收。
