# 改动入口

先看 [验收与并行规则](docs/impact/checks.md)，再进入系统页，按文件名查功能、反向使用者、共享状态与优先测试。具体职责见 [分区表](AGENTS.md)。分区名相对 src/app，其他脚本相对根目录。

- [任务与故事](docs/impact/任务与故事.md) · 委托、引导、教程、对话、图鉴
- [餐厅与实况](docs/impact/餐厅与实况.md) · 经营、员工、客人、布置、镜头、日志
- [探索与制作](docs/impact/探索与制作.md) · 扫描、战斗、收纳、厨房、实验室、培育
- [账户与活动](docs/impact/账户与活动.md) · 存档同步、社交、排行
- [公共基础](docs/impact/公共基础.md) · 数据、迁移、窗口、语言、安装和缓存

委托界面 A7 与实况日志 D3 用闭包限制可见名称。改公开函数时同时核对调用者。其他分区仍共享函数作用域。数据、语言键、DOM、CSS、事件、资源指纹、离线缓存和存档格式须人工核对。

<!-- checks-table -->
## 跑哪些检查

| 改了什么 | 跑什么 |
|---|---|
| 文档、检查名单（`impact.mjs`、`check.mjs`、`statements.cjs`、`check.yml`） | `code`、`impact` |
| 美术 | 三项美术检查、`version` |
| 某个功能分区或脚本 | 名单里它那几项 |
| 数值文件（`data.js`、`items-extra.js`、`recipes-ur.js`） | 读到改动部分的检查；有编号被删时加旧存档读取 |
| 这些文件里只改给玩家看的文字 | `i18n`、`daily`、`codex`、`version` |
| 存档迁移（`05-defaults-migration.js`） | `v12`、`cloud`、旧存档读取 |
| 只改了某个检查本身 | 只跑它 |
| 存档格式没变 | 不加测试存档（`tests/saves`）；加了会停下 |
| 改版面 | 只拍改到的画面，不跑遍历全部物品或全部页面的脚本（如 `swap-check`、`plating-check`、`drive-all`） |
| 云同步、存档同步标记（`15`）、共用测试工具（`FULL_ONLY`）、人类点名 | 全部 |
| 认不出的文件或部分、超过 35 项 | 停下并列出原因，不跑 |

- 名单只由 GitHub 跑，一次。同一个拉取请求里，通过过且相关文件没再变的项目不重跑。
- 本地只跑正在写的那一项（本分支改过的检查），或 GitHub 不跑的项目；GitHub 上失败的那一项用 `--failed` 单独重跑。`--here` 只在 GitHub 不能用时加。
- 看名单和原因：`node tools/check.mjs --focus`（只列出，不运行）。
- 超过 35 项而确实需要：提交说明里写 `Checks-many: 原因`。人类要求全部：写 `Checks-full: 原因`。
<!-- /checks-table -->
