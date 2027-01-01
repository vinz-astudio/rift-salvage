# 验收与并行规则

1. 开工前记录基线提交，列允许写的准确路径、只读依赖与另一批的写入路径。生成物也要列入。不要用实际 diff 反推许可。
2. 改分区后用 node tools/parts.mjs 重建。源码与测试变化后用 node tools/impact.mjs --write 刷新五个系统页。复查索引差异，不要手改生成页。
3. 从仓库根运行下例。换成已记录的基线和路径。输出含已提交、暂存、工作区和未跟踪改动。越界、冲突或过期索引会停止。保留输出作回执。

    node tools/impact.mjs --base=origin/main --allow=README.md --other=story.js --focus

4. 只跑受影响的检查。小改动与局部修复在本地跑受影响模块的检查（加 `i18n`、`code`、`version`），改界面时只拍受影响页面。整套只用于云同步、检查工具（下列名单）和大版本发布。

   文档变更仅跑 `code` 与 `impact`；美术资源与切图工具仅跑 `art.py`、`angles.py`、`art-consistency.py`、`version.cjs`（加 `code`、`impact`）；全部业务 `src/app/*.js` 分区、非核心 `.js`、音乐、字体、规则/存档测试及独立截图/模拟脚本均走 `--focus` 精简检查。数值与存档迁移（`data.js`、`items-extra.js`、`recipes-ur.js`、`src/app/05-defaults-migration.js`、`src/app/15-save-sync-marks.js`）跑全部单项、美术检查和旧存档读取（`tools/smoke-saves.mjs`），不跑浏览器走查。只有以下云同步/门禁文件（及无 `src/app/` 改动的 `app.js`、未知文件）才回退全量检查：
   - 云同步：`cloud-sync.js`、`src/app/C5-cloud-sync.js`
   - 门禁与共享测试底座：`tools/check.mjs`、`tools/impact.mjs`、`tools/parts.mjs`、`tools/smoke.mjs`、`tools/smoke-saves.mjs`、`tools/screens/cdp.mjs`、`tools/screens/serve.mjs`、`tools/screens/mock-cloud.js`、`tools/screens/drive-all.mjs`、`.github/workflows/check.yml`、`tests/saves/older.cjs`

      `tests/impact.cjs` 会全量扫描 `git ls-files -z`，出现未登记文件直接报错拦截。上线前仍按项目要求对界面改动执行受影响页面的截图验收。
5. 分支可独立开发。写同一路径或双方都涉及运行时，先核对双方读写集合，串行集成并在新基线重测。版本、缓存和部署不要并写。

系统页用标识符和文件名匹配推测联系，优先测试仅供定位。短名、动态访问、别名和同名变量可能漏报或误报。完整检查自动比对生成页。

## 按影响范围检查（`--focus`）
本地与 GitHub Actions 均支持：

    node tools/check.mjs --focus --base=origin/main

`tools/check.mjs` 同时支持运行 `.js`/`.cjs`/`.mjs` 与 `.py` 精选检查。改动仅命中非 `FULL_ONLY` 文件时只跑对应检查及 `code`、`impact`；涉及上述云同步/底座文件、手改 `app.js` 或未知文件时，自动回退全量检查。手动全量可在 GitHub Actions 触发 `workflow_dispatch` 或本地不加 `--focus`。
