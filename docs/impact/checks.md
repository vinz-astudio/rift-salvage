# 验收与并行规则

1. 开工前记录基线提交，列允许写的准确路径、只读依赖与另一批的写入路径。生成物也要列入。不要用实际 diff 反推许可。
2. 改分区后用 node tools/parts.mjs 重建。源码与测试变化后用 node tools/impact.mjs --write 刷新五个系统页。复查索引差异，不要手改生成页。
3. 从仓库根运行下例。换成已记录的基线和路径。输出含已提交、暂存、工作区和未跟踪改动。越界、冲突或过期索引会停止。保留输出作回执。

    node tools/impact.mjs --base=origin/main --allow=README.md --other=story.js

4. 只跑下表列出的检查；改界面时只拍受影响页面。名单在 `tools/impact.mjs`，`tests/impact.cjs` 会扫描全部跟踪文件，出现未登记文件直接报错。
5. 分支可独立开发。写同一路径或双方都涉及运行时，先核对双方读写集合，串行集成并在新基线重测。版本、缓存和部署不要并写。

系统页用标识符和文件名匹配推测联系，优先测试仅供定位。短名、动态访问、别名和同名变量可能漏报或误报。完整检查自动比对生成页。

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
