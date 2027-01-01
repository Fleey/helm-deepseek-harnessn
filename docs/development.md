# 开发指南（helm-d）

> 面向在 `ADWMC/helm-d` 仓库内改代码、改 preset、打发布包的人。
> 贡献流程见 [CONTRIBUTING.md](../CONTRIBUTING.md)；安全边界见 [SECURITY.md](../SECURITY.md)；总方案见 [design/MASTER-PLAN-PRO-RE-PENTEST.md](design/MASTER-PLAN-PRO-RE-PENTEST.md)。

## 环境

| 项 | 要求 |
|---|---|
| Node | `>=22.19.0`（`.nvmrc` 钉 22.19.0） |
| pnpm | `11.7.0`（`package.json#packageManager`） |
| 宿主 | dsh 已安装才能跑全部 `test:checks` |

当前宿主 manifest 覆盖 dsh `0.2.0-rc.1`–`0.2.2-rc.5`、`0.2.3-alpha.1`–`.4`、`0.3.0-alpha.1`/`rc.1`–`rc.5`、`0.4.0-alpha.1` 与 `0.4.0-rc.1`、`0.4.0-rc.2` 共 32 个样本（11 份唯一 standard、11 份唯一 token 契约）。上游 v0.7.4 / v0.7.5 已验证的宿主组合见其 CHANGELOG；本 fork 的最新验证环境为 DSH NEXT 2.0.32-next / dsh `0.4.0-rc.2` / Cordis 4.3.0 / Schemastery 3.21.0（Electron 44.11.5 / Node 24.22.3；`0.4.0-rc.1` 在 DSH NEXT 2.0.31-next 上同样验证过），开发编译依赖仍由 `pnpm-workspace.yaml` 固定在历史 cohort。发布包 preset 的目标哈希由当前宿主 standard 生成；其他宿主安装时由指纹校验与自愈重新生成。

```bash
corepack enable
pnpm install
pnpm build
pnpm typecheck
pnpm test:checks
```

> `pnpm test:checks` 依赖 `packages/helmd/dist/*.js`。刚跑过 `repack.ps1` 时先 `pnpm build`。

### DSH 0.2.3-alpha.4 兼容修复

- `0.7.1-fork.2` 的根安装包与主包同时声明 `engines.dsh`，保留历史范围并单独加入 `>=0.2.3-alpha.4 <0.2.3-alpha.5`，不默认准入未经验证的预发布版本。真实运行宿主是 DSH NEXT 2.0.25-next / DSH 0.2.3-alpha.4 / Node 24.22.3。
- alpha.4 使用工具根注册表；`tools.resolve` 已删除，prompt waterfall 不再包含工具列表。当时 fork.2 的 `host-current-contract` 用 `getAll` 包装适配首轮筛选；该脚本随后在 `0.7.3-fork.1` 被上游 `agent.ctx.tools.restrict` 路线替代并删除。现行 `host-prompt-contract` 在真实宿主验证 restrict 生命周期（旧 `tools.resolve` 宿主走兼容分支），`bootstrap-restrict` 是无需宿主的纯 mock，不能替代真实宿主验证。
- Session 类从 `dsh-session` 移到 `dsh-session-store`，新会话通过 `ArraySessionData` + `Session.fromData` 构造；测试定位器优先读取新包，仍保留旧宿主入口。
- 桌面真实宿主检查：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" scripts/checks/run-all.mjs`。普通 Node 无法读取 app.asar，宿主检查的 SKIP 不证明兼容。构建 pnpm 前将所选 Node 24.22.3 的 bin 放到 PATH 前，避免 pnpm 包装器选中旧系统 Node。
- fork.2 使用独立版本化 Release，不复用或覆盖 `0.7.1-fork.1` 历史资产；三个 tgz 为同一份免构建根安装包（`helmd`），历史 `adwmc-helm-d-*` 文件名仅为下载兼容别名。
- 根安装包运行 `pnpm run pack:root <output-directory>` 生成：只复制已封印文件，分发 manifest 移除 scripts / devDependencies / packageManager，无需批准构建脚本。生成后执行 `node scripts/verify-pack.mjs --require-sealed --tarball <file>`；输出目录中同名包已存在时拒绝覆盖。
- 修复包独立冷加载：`ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" scripts/check-fixed-install.mjs <sealed-package-directory>`，验证健康、兼容性、核心工具和首轮目录。脚本使用实际宿主依赖解析 fallback 与纯内存 Session；不创建 live GUI，不替代用户 profile 重启验证。

### DSH 0.3.0-rc.1 兼容修复

- `0.7.1-fork.3` 的根入口和主包在原范围后精确加入 `|| 0.3.0-rc.1`，并准入实际安装的 Cordis `4.2.0` / Schemastery `3.20.0`。不准入其他未经验证的 alpha/rc/stable；不要用版本豁免代替修复。
- 工具枚举优先 `getAll(scope)`，旧 `schemas()` 仅作兼容分支。工作台 `/tools` 是部署级 unscoped root；`toolbox(action=mcp)` 使用执行 Agent 的 scope，枚举错误明确报告，不假装无 MCP。
- 新宿主测试通过真正的 `ctx.plugin` 挂载内存 SessionDataService、SessionStore、SessionProjectionRegistry 与 SystemPrompt；ArraySessionData 绑定创建服务，提示词 Config 由宿主解析，不再用不完整的直接构造替代真实依赖。生产插件没有直接构造 SessionData 或使用被移除的投影状态接口。
- 迁移依据：运行安装的 v0.2.3-alpha.4 `session-data-service-binding`、`session-state-map`、`agent-creation-registry`、`working-directory-context-plugin`。预设从当前 standard 重新生成并继承宿主行；未使用的 Forge、SSH、Computer Use、subagent provider、session panel activities 和 rewind 条目不改。
- 使用 Node 24.22.3 / pnpm 11.7.0 完成 `pnpm build` → `pnpm typecheck` → `pnpm test:checks`，随后以实际 Electron RunAsNode 执行检查。47 份检查文件不变，旧接口的 SKIP 单独报告。开发 cohort 保持原钉版，运行时证明使用 DSH 0.3.0-rc.1 实际包。
- Release 使用 `v0.7.1-fork.3`，三个 tgz 均为同一免构建根包，不覆盖旧资产。根封包脚本同时支持 `npm_execpath` 指向 pnpm.cjs 与独立 @pnpm/exe；本机使用原有 Node 生成器完成 repack.ps1 的生成/封印步骤，未运行 Windows 专用脚本。

### DSH 0.4.0-rc.2 适配（0.7.5-fork.3）

- 触发：DSH NEXT 自动升级到 `2.0.32-next`（dsh `0.4.0-rc.2`）后，`helmd@0.7.5-fork.2` 因 `engines.dsh` 只到 `0.4.0-rc.1` 被宿主 `bundle.skipped`，会话头胶囊/工作台入口不加载（`desktop-next.log` 有 “Plugin helmd@0.7.5-fork.2 is incompatible with dsh 0.4.0-rc.2”）。
- 修复：根入口与主包版本 `0.7.5-fork.3`；`engines.dsh` / `dsh-settings` / `dsh-tools` 追加精确 `0.4.0-rc.2`（`0.4.0-rc.1` 与历史区间保留；Cordis `4.3.0` / Schemastery `3.21.0` 范围不变；`0.4.0-rc.3+`、`0.4.0` 正式版、`0.4.1-*` 仍拒绝）。宿主样本 31 → 32；`0.4.0-rc.2` 的 standard/token 与 `0.4.0-alpha.1`/`0.4.0-rc.1` 逐字节一致，共用 fixture；`peer-range` 的 verified runtime 白名单加入 `0.4.0-rc.2`，并断言 `0.7.5-fork.2` 范围在 rc.2 上仍被真实 evaluator 拒绝。
- 实际验证（2026-12-31，DSH NEXT 2.0.32-next / dsh `0.4.0-rc.2` / Cordis `4.3.0` / Schemastery `3.21.0` / Electron 44.11.5 / Node 24.22.3）：`pnpm build`、`pnpm typecheck`、`pnpm test:preset`、`gen-preset --check` 通过；Electron 宿主检查 **47/47 PASS**；Node 检查 39 PASS + 8 SKIP；`check-sealed` PASS；根包 `pack:root` + `verify-pack --require-sealed` PASS。

### DSH 0.4.0-rc.1 与上游 v0.7.4–v0.7.5 同步（0.7.5-fork.1）

- 根入口和主包更新为 `0.7.5-fork.3`（`0.7.5-fork.2` 为渲染进程 `helmdMarkSeq` 修复版；`0.7.5-fork.3` 为 `0.4.0-rc.2` 准入版，见 CHANGELOG）：`engines.dsh` / `dsh-settings` / `dsh-tools` 在保留历史区间外准入精确 `0.4.0-alpha.1`、`0.4.0-rc.1` 与 `0.4.0-rc.2`；Cordis peer 为 `>=4.2.2-alpha.3 <4.3.0-0 || 4.3.0`，Schemastery 为 `>=3.20.2-alpha.3 <3.21.0-0 || 3.21.0`。`0.4.0-rc.3+` / `0.4.0` 正式版 / `0.4.1-*` 仍拒绝；真实宿主 evaluator 断言旧 fork 范围与仅 `0.4.0-alpha.1` 的旧范围被拒，无版本豁免。
- 跟随上游 v0.7.4 / v0.7.5：Electron asar 改为有界读取（帧 + JSON 头 + 所选条目）并保留 fork `original-fs` 读取与双布局定位；生成 preset 时把 `createRequire(baseUrl)` 改写为 `createRequire(realpath(process.argv[1]) 或 process.argv[1])`；Node CLI 宿主优先使用运行入口旁的兄弟 `dsh-web-app` standard。首轮工具在 `agent.ctx.tools.restrict` 之外，再对最终 `getAll(agent)` 目录应用四工具锚定（仅该 agent，晋升/卸载后恢复）。
- 合并上游 v0.7.5 的 Case 完整性、工作台、流式、安装器、设置与打包门禁修复；参考库只同步 `native/heap-exploitation.md` 的 #19 修订（总正文仍 379、索引 9）。不引入 fork 已删除的 Star gate 相关文件（`gate.ts`、`gate-flow` / `gate-lifecycle` 检查、`.github`、`SECURITY.md`、`DISCLAIMER*.md`、`docs/install-troubleshooting.md`、`probe/*`）。
- 宿主样本 26 → 31（新增 `0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-alpha.1`、`0.4.0-rc.1` 条目；`0.4.0-rc.1` 与 `0.4.0-alpha.1` 的 standard/token 契约逐字节一致，共用 fixture）；新增 `case-integrity` / `client-polling` / `client-interactions` / `review-regressions` / `updater-integrity` / `updater-readonly` / `repack-guard` 辅助，检查文件仍 47 项（`gate-flow` 随 Star gate 移除）。
- 实际验证（2026-12-30，Node 24.22.3 / pnpm 11.7.0）：`pnpm build`、`pnpm typecheck`、`pnpm test:preset`、`gen-preset --check` 通过；Node 检查 39 PASS + 8 SKIP；Electron `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" scripts/checks/run-all.mjs` 为 **47/47 PASS**。`check-sealed` 通过（本机无 pwsh，`repack-guard` 子项 SKIP，其余核验 PASS）。根包 `pack:root` + `verify-pack --require-sealed` PASS（15 文件 / 106 封印 payload 文件 / 391 参考文件），独立冷加载 health OK、无 exemption、首轮四工具、14 工具、`skill_catalog` 3277 bytes、`read_reference(index.md)` 26199 bytes。未验证：实时 GUI 交互、真实模型端到端任务、完整 profile 冷启动、Windows 实机、其他宿主样本逐一冷启动。

### DSH 0.3.0-rc.3 与上游 v0.7.3 同步（0.7.3-fork.1）

- 根入口和主包更新为 `0.7.3-fork.1`，跟随上游宽范围：`engines.dsh` / DSH peers 准入 `0.2.3`、`0.3.0` 线并保留历史范围；Cordis / Schemastery peers 接受实际 rc.3 的 `4.2.1` / `3.20.1`。旧 `0.7.1-fork.4` 仍被真实宿主 evaluator 拒绝，无版本豁免。
- 首轮工具锚定跟随上游改用 `agent.ctx.tools.restrict({ allow })`，在 `agent/created` / `agent/status` / `session/event` 与真实 `ToolStep.capture` 上生效；晋升解除限制，其他 agent 不受影响。fork 保留旧 `tools.resolve` 分支，并用 `ctx.effect` 挂插件卸载释放限制（当前 Cordis 没有保证会触发名为 `dispose` 的普通事件）。
- `GET /api/helmd/tools` 对外保留部署 root 错误传播；带 `sessionId` 时优先取该会话 agent 的 scoped 视图，缺省取最近 live agent，未知会话或无 agents 服务退回 root。工作台客户端轮询携带 sessionId，非 2xx 计为失败。
- 健康自愈与 preset 生成器新增 CLI 入口的 `@deepseek-ai/dsh` 实路径兄弟包定位（npm-flat / pnpm）；纯 Node CLI 宿主优先用其兄弟 standard，Electron 桌面自锚定仍在前面。自愈子进程显式接收已定位的 `DSH_HOST_STANDARD_YML`。
- 合并 v0.7.2/v0.7.3 的证据链与工具修复：E-id 数字排序与合并、hypothesis 的 evidence_ids 校验与最大 id+1、手工证据默认 candidate、case 根围栏、保留 findings/hypotheses 文件、保存证据失败降级为警告、有限重试上界、输入归一化边界、工具清洗层移除。参考库扩至 379 正文 + 9 索引（AI-Security 43 正文），旧 `skill-native` 同步两份修订；保留 fork 五档 profile 与 boost 和两处原生地址脱敏。
- 实际验证（2026-12-16，Node 24.22.3 / pnpm 11.7.0）：`pnpm build`、`pnpm typecheck` 通过；Node 的 `pnpm test:checks` 为 39 PASS + 8 SKIP，Electron `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" scripts/checks/run-all.mjs` 为 47/47 PASS。`host-prompt-contract` 在真实 rc.3 的 `ToolsService` / `ToolStep` / `Session.fromData` / `createScope` 上验证首轮 4 工具、他者完整、scoped session/event 晋升和插件卸载释放；旧 `Session.create` 子断言在当前宿主上只显式跳过，不能算实际 PASS。`host-asar` 新增的 CLI 定位用例覆盖 npm-flat / pnpm 真路径与自愈子进程。免构建根包与冷加载验证结果见 CHANGELOG。

### DSH 0.3.0-rc.2 兼容修复

- `0.7.1-fork.4` 在范围后精确加入 `|| 0.3.0-rc.2`，保留 `0.3.0-rc.1` 与历史范围；不放开其他未验证的预发布/stable 版本。
- `0.3.0-rc.1 → rc.2` 升级索引仅列出 Computer Use 构建清理/内置插件配置；helmd 未引用旧 CUA 包、配置或构建产物。当前实际 `tools` 服务仍提供 `getAll(scope)` 等已适配接口，无新增生产 API 迁移。
- 实际 Electron 44.11.5 / DSH 0.3.0-rc.2 基线仅 `peer-range` 的宿主版本断言失败，其余 46 项宿主检查通过；更新范围与 verified host 后全量检查为 46 PASS + 1 旧工具接口 SKIP。需重新生成当前 standard preset、封印并验包后由插件管理器安装。
- Release 使用 `v0.7.1-fork.4`，三个 tgz 均为同一免构建根包，不覆盖 `v0.7.1-fork.3` 历史资产。

## 单一事实源

| 数据 | 唯一编辑点 | 派生 |
|---|---|---|
| 运行时 persona | `presets/profiles/core.md`（fork 主档，overlay 以 `--- extends: core ---` 头追加；`ds4.1f.md` 为别名） | `build-profiles.mjs` → `profiles.dat` → `persona.ts`（`POST /api/helmd/profile` 热切换） |
| preset 层校验 | `presets/persona.txt` | `gen-preset.mjs` sanity check |
| preset 平台行 | 宿主 `standard.patch.yml` | `gen-preset.mjs` → `preset.generated.patch.yml` |
| 参考知识 | `references/` | `build-sealed.mjs` → `references.dat` |
| 参考索引 | `scripts/gen-references-index.mjs`（正文 + 分类规则 + 任务路由） | `references/index.md`、`references/<domain>/index.md`（禁止手改） |
| 工具清单 | `src/**` 的 `defineTool` | `tool-catalog.check.mjs` |
| 版本号 | `packages/helmd/package.json` | README 安装 URL（版本化）/ Release badge（动态）/ tag / CHANGELOG |

仅修改参考正文时可执行 `node packages/helmd/scripts/build-sealed.mjs --references-only`，只重建 `references.dat`，保留已有 `.real/` 和 `dist-tgz/`；完整发布仍用下方打包流程。

## 参考索引

首次请求可见 `route_task` / `read_reference`；逆向任务由 prompt assembly 提供有限首读预览。预览不计成功读取，`read_reference` 读完所有分页后才发放会话阅读回执，回执随会话持久化；`record_finding` 对当前路由指定文档和分析工具证据分别校验。`route-read:*` 账本按路由指定路径计数。主包打包 `references.dat`；独立 `skill-native` 是历史包，不参与当前 release。

网络调查的 Case `scope` 支持单主机、父域名与 IPv4/IPv6 CIDR；内置 `recon_*` 和 `run_poc` 不再注册。外部专业工具由宿主执行时，插件不自动约束其重定向或请求范围；操作者应在工具配置中限定范围，原始输出用 `save_evidence` 入链。旧 `src/tools/{native,web,recon,poc,...}.ts` 仍为仓库历史源码，不由主插件注册，也不进入主包；独立 `packages/skill-*` 已撤下自写专业分析入口，只保留资料读取（Android 包无注册工具）。历史脚本源码仍在仓库。真实模型端到端任务未验证。

## 宿主运行时契约

- Case 的证据与结论写入分别使用 Case 目录下的 `.evidence.lock/`、`.findings.lock/` 目录锁，等待超过 10 秒返回错误。进程异常退出后，确认没有写入进程再清理残留锁目录；不要在写入过程中删除锁。相同 basename 的样本在建案前拒绝，需先给工作副本使用不同文件名。
- 动态 section 必须通过 `literalSection()` 提供 `name`、有限数值 `order`、`text` 和 `interpolate: false`。关闭或撤回时传空文本；直接省略会使新版宿主继续保留旧指令。用户文本和参考正文不能作为宿主模板求值。
- alpha.4 的 assembly waterfall 不再携带工具，且 `tools.resolve` 已删除；首轮筛选在 `getAll(agent)` / `ToolStep.capture` 前生效。旧式宿主保留 `tools.resolve` 与 assembly 工具路径。Cordis facade 经 `cordis.original` 归一，按原始服务共享包装，通过 effect 在最后一个实例卸载时恢复方法。
- 首轮输入从已消费 inbox 消息或旧版 `user/message` 提取，排除 runtime-context 与取消输入；不能以日志末尾事件名判断用户是否发起任务。
- `host-prompt-contract` 在旧宿主上覆盖 `tools.resolve` 兼容路径；在 0.2.3-alpha.3+ 宿主上走真实的 `ToolStep.capture` / `tools.restrict`、scoped `session/event` 晋升和 `ctx.effect` 插件卸载释放。`bootstrap-restrict` 是无需宿主的 mock，不能替代真实宿主集成；当前起 `host-current-contract` 的旧 getAll 包装已被上游 restrict 方案替代并删除。检查集共 47 项；无对应宿主时明确 SKIP。
- 上游 v0.7.1 发布验证（不代表本 fork 已复测）：隔离 `DSH_HOME` 中通过 `dsh plugin --profile web add <本地 tgz>` 安装，`dsh web --no-open --port 19371` 冷启动；临时诊断插件挂载 helmd 会话并实际执行 `route_task` / `read_reference`，检查首轮 4 工具与动态 assembly；携带该隔离实例自己的浏览器凭据访问 `/api/helmd/health`，结果 HTTP 200 / OK。不复用或输出操作者凭据，不触发模型请求。

保护分流的历史纯函数仍在 `packages/helmd/src/protection-route.ts`，但 `protection_route` 已不注册。逆向决策读取 `native/protection-detection-methodology.md` 与 `native/packer-handling.md`，专业工具在外部执行；Case 中的 E-id 只证明已保存资料，不替代理解验证。

`references/index.md` 与 8 个领域索引是**生成物**，不要手改。新增/删除/重命名正文后：

```bash
pnpm gen:refs    # 重建总索引与领域索引
pnpm check:refs  # 只校验是否漂移（test:checks 也会跑）
```

生成器负责标题/摘要提取、领域子类归类、任务路由；未归类的文件会直接报错，避免静默漏项。`SUMMARY_OVERRIDES` 用于修正首段是导航/技术片段的文档。索引不写时间戳，保证 diff 可复现。

## 更新日志与版本同步

- 单一事实源：根目录 `CHANGELOG.md`。开发中的变更写 `[Unreleased]`，发布时改成 `[<version>] — YYYY-MM-DD`。
- 版本号只在 `packages/helmd/package.json` 改；About 页“检查更新”读取这个版本，与 GitHub Release tag（去掉 `v`）比较。
- README / README.en 的安装与更新命令必须用 `releases/download/v<version>/...`；每次发版同步这两个 URL。禁止把 `releases/latest/download/*` 写进 profile 依赖（Issue #5，pnpm lockfile 的 sha512 会失配）。About 页用当前版本动态拼 URL，不需要手改。
- 每次发布同步三处工具清单：
  - `MAINTENANCE.md` 的“当前计数基准：N 个工具”；
  - `README.md` / `README.en.md` 的工具数与工具表；
  - `scripts/checks/tool-catalog.check.mjs` 的必需工具名。
- GitHub Release 的正文从 `CHANGELOG.md` 当前版本段复制，格式遵循 `docs/release-notes-template.md`（title 统一 `helm-d vX.Y.Z`、正文不重复版本标题，章节用 H2、资产 3 tgz 照实标 sha256）；About 页“更新日志”优先显示 Release body 的 bullet（`/api/helmd/update` 返回 `releaseNotes`），拉不到时回退到内置摘要。
- **发布后不得替换已上传 asset**：GitHub 允许同名单币覆盖且页面 `published_at` 不变，用户无法察觉（v0.5.1 / v0.5.2 / v0.4.0 / v0.4.2 均有静默重传史）。确需修正就发新版本，或在正文顶部保留「覆盖重打」注记。
- 发布顺序：改 CHANGELOG 与版本 → `pnpm build` / `typecheck` / `test:checks` → 提交并创建 `v<version>` tag → `repack.ps1` → `verify-pack --require-sealed` → 隔离安装验收 → 推送 tag 与 Release。

## 打包

本地开发包（仓库根目录，输出到 `dist-tgz/dev/`，不可上传为正式 release）：

```powershell
pwsh -File scripts/repack.ps1 -Development
node scripts/verify-pack.mjs --tarball dist-tgz/dev/helmd.tgz --require-sealed
```

正式包要求当前 checkout 干净，HEAD 等于 `v<version>`。保留历史 tgz，已有的同版本 tgz 拒绝覆盖：

```powershell
node scripts/gen-preset.mjs
.\scripts\repack.ps1
node scripts/verify-pack.mjs --require-sealed
```

主包 tarball 为 12 文件封印形态；fork.2 根安装包另含 LICENSE / README.md / README.en.md，共 15 文件。`payload.dat` 仅含两个入口的运行时依赖闭包与预设/安装脚本，旧领域工具和领域分析模块不进入 tarball 的明文 dist 或 payload，首次导入解压。release 资产为 3 个内容相同的 tgz。

## 发布门禁

1. `git status` 干净
2. `pnpm build` + `typecheck` + `test:checks`
3. 提交版本变更并 `git tag v<version>`，HEAD 必须等于该 tag
4. `repack.ps1`，再执行 `verify-pack --require-sealed`
5. 隔离 profile 安装 + 冷启动
6. 推送提交与 tag；版本合法 SemVer（禁止 `fix` 后缀；prerelease 用 `-alpha.N` 并标 `--prerelease`）
7. Release 上传 3 tgz；title = `helm-d v<version>`，正文照 `docs/release-notes-template.md`
8. 发布后核验：`releases/tags/v<version>` 的 `assets[].updated_at` 贴近 `published_at`（未发生覆盖重传），版本化 URL HEAD 200

## 常见故障

| 症状 | 原因 | 处理 |
|---|---|---|
| `test:checks` ERR_MODULE_NOT_FOUND | 刚 repack，dist 只剩 stub | 先 `pnpm build` |
| preset-heal SKIP | 无 dsh 宿主 | 接受 SKIP |
| gen-preset HOST UPGRADED | 宿主 standard 指纹变 | 重新 gen-preset |
| star 面板卡 | 代理不可达 | 设 `HTTPS_PROXY` |
