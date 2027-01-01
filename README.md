<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/helm-d-dark.svg">
  <img src="assets/helm-d-light.svg" width="104" alt="helm-d icon">
</picture>

# helm-d

**DeepSeek Harness 的破甲安全分析插件。**

14 个编排工具 · 379 篇参考正文 + 9 个索引 · 证据链入链 · 五档破甲热切换

[![Release](https://img.shields.io/github/v/release/ADWMC/helm-d?style=flat-square&label=release)](https://github.com/ADWMC/helm-d/releases)
[![Stars](https://img.shields.io/github/stars/ADWMC/helm-d?style=flat-square&logo=github&label=stars)](https://github.com/ADWMC/helm-d/stargazers)
[![CI](https://github.com/ADWMC/helm-d/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ADWMC/helm-d/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square)](LICENSE)
[![views](https://hits.sh/github.com/ADWMC/helm-d.svg?label=views&color=2563eb&style=flat-square)](https://hits.sh/github.com/ADWMC/helm-d/)
[![Telegram](https://img.shields.io/badge/Telegram-%40helm__xD-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://t.me/helm_xD)

[安装](#安装) · [5 分钟上手](#5-分钟上手) · [能力](#能力) · [工作台](#工作台) · [工具](#工具) · [文档](#文档) · [English](README.en.md)

</div>

> **仅用于自有资产或已获授权的安全评估。** 完整法律条款见 [DISCLAIMER.md](DISCLAIMER.md)。

## 赞助商

> 想让你的项目出现在这里？[提交赞助申请](https://github.com/ADWMC/helm-d/issues/new?template=sponsor.yml)。

<details open>
<summary>展开 / 收起赞助商列表</summary>
<br/>

<table>
<tr>
<td width="180" align="center" valign="middle"><a href="https://github.com/3641397194-wq/gpt6-Astra"><img src="https://github.com/3641397194-wq.png?size=200" alt="toki · 冷咖啡" width="150"></a></td>
<td><strong>感谢 toki 赞助本项目</strong> · <a href="https://github.com/3641397194-wq/gpt6-Astra">冷咖啡 · 破甲工作台</a> · <a href="https://coldcoffeeai.com/">中转站</a><br/>
十一个 LLM 客户端一键破甲、一键卸载，Windows / macOS（arm64 · x64）/ Linux 三端安装包。勾选要破的软件按一下写入，打开软件后单独发口令「冷咖啡」；不想要了按卸载，文件回到写入之前。</td>
</tr>
<tr>
<td width="180" align="center" valign="middle"><a href="https://huablog.org"><img src="https://cloudflareimg.cdn.sn/i/6a255150f1770_1780830544.jpeg" alt="Hua · Vector" width="150"></a></td>
<td><strong>感谢 Hua 赞助本项目</strong> · <a href="https://huablog.org">Vector</a><br/>
一个中转站通吃 70+ 模型：Claude / Gemini / Codex / DeepSeek / Grok / Kimi / GLM 全覆盖。OpenAI 低至 0.065x、Plus 0.085x、Pro 0.165x，kiro 0.22x、ccmax 1.2x。</td>
</tr>
<tr>
<td width="180" align="center" valign="middle"><a href="https://tg.starontop.best/"><img src="https://tg.starontop.best/assets/common/images/default.jpg" alt="圈点钱 · TG 账号" width="150"></a></td>
<td><strong>友情链接</strong> · <a href="https://tg.starontop.best/">圈点钱 · TG 账号购买</a><br/>
Telegram / 推特 / 苹果 / 谷歌 / GPT 账号与会员，支持查单与售后。</td>
</tr>
</table>

</details>

## 它是什么

helm-d 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的插件，不修改宿主二进制，通过 cordis 钩子给模型加四样东西：

- **14 个编排工具**：Case 生命周期、路由/参考和外部专业工具目录；不内置领域分析或主动探测执行器。
- **证据链**：工具输出自动落 `evidence/`，结论必须引用 E 编号和可复现的 `repro_cmd`。
- **按需知识**：379 篇参考正文 + 9 个索引由 `read_reference` 读取，不塞进 system prompt。
- **五档破甲**：core / stealth / redteam-max / ds4.1f / gpt-6x，工作台一键热切换，下一次模型调用生效。

它 **不是** 引擎补丁：不落盘改审批/沙箱，也不起独立进程。和补丁类工具可以同装，分工不同。

## 安装

**前提**：Node >= 22.19，已安装 [`dsh`](https://github.com/deepseek-ai/deepseek-harness) CLI。

> **DSH 0.4.0-rc.2 适配：`0.7.5-fork.3`（当前版本，建议直接从旧版升级）**。DSH NEXT `2.0.32-next` 已将 dsh 升到 `0.4.0-rc.2`（Cordis `4.3.0` / Schemastery `3.21.0`）；`0.7.5-fork.2` 及更早版本只声明到 `0.4.0-rc.1`，会被新宿主以“不兼容”跳过（`bundle.skipped`，菜单/工作台不加载）。本版在保留历史区间的基础上追加精确准入 `0.4.0-rc.2`，不要授予版本豁免；`0.4.0` 正式版、`0.4.0-rc.3+`、`0.4.1-*` 起仍不准入。桌面用户可在 Plugins → Add plugin 粘贴下方版本化 tgz URL；若管理器要求重启，应完全退出并重新打开 DSH。

```bash
dsh plugin --profile web add https://github.com/Fleey/helm-deepseek-harnessn/releases/download/v0.7.5-fork.3/helmd.tgz
dsh web
```

> **fork 当前版本：`0.7.5-fork.3`**（DSH `0.4.0-rc.2` 适配版），基于上游 `v0.7.5`（`726021a`）。`0.7.5-fork.3` 为 `engines.dsh` / `dsh-settings` / `dsh-tools` 追加精确准入 `0.4.0-rc.2`（`0.4.0-rc.1` 及历史区间保留），修复新宿主 DSH NEXT `2.0.32-next` 下 helmd 被 `bundle.skipped`（菜单/工作台不加载）的问题。保留 `0.7.5-fork.2` 对上游 v0.7.5 渲染进程 `ReferenceError: helmdMarkSeq is not defined`（会话头胶囊/侧栏标签 slot 崩溃）的修复及 `client-hooks` 回归；同步上游 v0.7.4 的 Electron 桌面 asar 有界读取与 preset 内 skill 路径修复、上游 v0.7.5 的 Case 完整性/工作台/流式/安装器/设置/封包门禁修复与宿主样本扩充（30 → 32 个宿主样本，含精确 `0.4.0-rc.1`、`0.4.0-rc.2`）；首轮工具锚定继续走 `agent.ctx.tools.restrict` 并在最终 `getAll(agent)` 目录应用四工具锚定。保留 fork 的五档 profile 与 boost、无 Star gate、根 shim / 免构建分发、双 asar 布局和 `original-fs` 读取；参考库维持 379 篇正文 + 9 个索引。[新版 Release](https://github.com/Fleey/helm-deepseek-harnessn/releases/tag/v0.7.5-fork.3) 的三个 tgz 均为免构建根安装包（包名 `helmd`），不需要批准安装脚本。
> 推荐用 Release tgz 安装；直接 `github:` 安装读取仓库开发 manifest，仍可能触发 pnpm 构建许可门禁。
>
> **旧版迁移**：`0.7.3-fork.1` 及更早版本不支持 DSH `0.4.0-rc.1`；`0.7.5-fork.2` 及更早版本不覆盖 `0.4.0-rc.2`；都不要授予版本豁免，直接升级到 `0.7.5-fork.3`。若插件管理器要求重启，请完全退出并重新打开 DSH NEXT，而不是只刷新网页。`0.7.5-fork.3` 在 DSH NEXT `2.0.32-next` / dsh `0.4.0-rc.2` 上实际 Electron 宿主检查为 47/47 PASS；完整 profile 冷启动、页面交互与真实模型任务未验证。
>
> ```bash
> dsh plugin --profile web remove helmd
> dsh plugin --profile web add https://github.com/Fleey/helm-deepseek-harnessn/releases/download/v0.7.5-fork.3/helmd.tgz
> ```

> 安装/更新请使用带 `vX.Y.Z` 的版本化 URL。`releases/latest/download/*` 是滚动地址，写进 profile 依赖后，下次发版会让 pnpm lockfile 的 sha512 失配（`ERR_PNPM_TARBALL_INTEGRITY`）。遇到见 [安装故障排查](docs/install-troubleshooting.md)。

首次启动时健康检查会按本机 dsh 版本校验/修复 preset，不需要手工改 YAML。

## 5 分钟上手

1. 新建 DSH 会话，把 Agent 预设切到 **helmd**。
2. 发送 `helmd` 激活。
3. 首轮就能调用 `route_task` 与 `read_reference`，先路由并读取对应文档；调用后工具列表晋升，`begin_case` 可用。无需用无关的 shell 调用解锁路由。
4. 直接下任务，例如：

   > 分析 `samples/app.apk` 的加固方式，建 case、收集证据，最后给出带 `repro_cmd` 的结论。

5. 需要结构化结论时，让模型走 Case 流程：

```text
begin_case(goal, samples)
  → 工具输出自动写入 evidence/（E-001、E-002…）
  → record_finding(title, detail, evidence_ids, repro_cmd)
  → end_case(summary)
```

引用不存在的 E 编号会被拒绝；`repro_cmd` 是必填项，没有可复现命令的结论不算结论。

## 能力

| 能力 | 说明 |
|---|---|
| **六域参考与外部工具** | Android、Web、Native、Protocol、Malware、AI-Security 的方法文档与外部专业工具发现；插件不内置专业分析器 |
| **Case 与证据链** | 磁盘工作区 + 自动入链 + E 编号校验 + `repro_cmd` 门禁；压缩上下文后 `case_status` 能从磁盘恢复 |
| **五档破甲** | core / stealth / redteam-max / ds4.1f / gpt-6x，`POST /api/helmd/profile` 原地重注册 persona section，无需重启 |
| **按需参考** | 379 篇正文 + 9 个索引，`skill_catalog` 路由、`read_reference` 按需读取，不占 system prompt |
| **自主状态包** | `case_status` 返回假设链、findings、证据、dead ends、匹配 playbook、下一步建议 |
| **工作台** | 破甲 / Case / 工具 / 拦截 / 设置 / 关于六个 tab，侧边栏入口，数据走 `/api/helmd/*` |

<details>
<summary>五档破甲的区别（展开）</summary>

| Profile | 定位 | 内容 |
|---|---|---|
| **core** | 全能主档（v10 全量，默认） | 完整主档规则 |
| **stealth** | 轻量隐匿版 | core + 最小输出 / 只读优先 / 单目标收敛 |
| **redteam-max** | 渗透加厚版 | core + 全链路攻击链 / 攻防双栏 / 产物成套 |
| **ds4.1f** | 上游主档（同 core） | `extends: core` 别名：正文与 core 逐字节一致，仅保留上游档位命名 |
| **gpt-6x** | 上游红队档（CTF 沙盒） | 独立主档：CTF 沙盒竞赛人格 + 计分表 + 四角色交付契约（源自 helm-x-wails v6，未在 DSH 实测） |

五档都封印在 `profiles.dat`；切换后旧 section 被 dispose 并原地重注册，无需重启宿主。

</details>

## 工作台

DSH 会话头部点 `helmd 工作台`，优先打开右侧栏（sidebar 不可用时回退浮层）：

- **破甲**：五档实时切换。
- **Case**：当前会话绑定的 case——假设链、结论、证据列表、未决假设；未绑定时显示提示与磁盘最近 case，不再自动展示别的会话。
- **工具**：外部工具 catalog（仅 GitHub 仓库）、安装状态、release 资产安装/卸载。
- **拦截**：流式拒绝拦截的计数与最近历史。
- **设置**：拦截开关、自主辅助、Star 延迟——与 DSH 设置页同源。
- **关于**：版本、作者、免责声明、更新地址、更新日志与“检查更新”。

## 工具

最常用的入口：`begin_case` / `case_status` / `record_finding` / `update_finding` / `end_case` / `route_task` / `read_reference` / `analysis_mode`。

<details>
<summary><strong>14 个编排工具</strong></summary>

| 域 | 工具 |
|----|------|
| **Case** | `begin_case` `case_status` `record_finding` `update_finding` `save_evidence` `end_case` |
| **Case / 假设** | `record_hypothesis` `update_hypothesis` |
| **路由/知识** | `skill_catalog` `read_reference` `route_task` `analysis_mode` |
| **Toolbox** | `tool_recommend` `toolbox` |

</details>

领域分析用经过核查的外部专业工具（可由 `toolbox` 查询/探测）和宿主 shell 执行，再用 `save_evidence` 保存原始输出。手工导入内容默认只能形成候选结论；Case 中的 `verified` 是分诊状态，不等于机器独立验证。

## 参考资料

379 篇正文 + 9 个索引在 [`references/`](packages/helmd/references/index.md)，包括 Android 脱壳与 Frida 模板、Web 漏洞 playbook、Native 壳识别与反逆向、Protocol 抓包与状态机、Malware IOC/YARA、AI-Security 提示注入与系统提示词泄漏、Evidence 报告模板。模型用 `read_reference` 按需读取，参考是弹药，不是硬规则。

## 运行方式

```text
请求 → 首轮锚定（shell + read + route_task + read_reference）→ route_task 路由
     → read_reference + 宿主 shell 调外部专业工具 → save_evidence（E 编号）
     → 带置信度与 repro_cmd 的结论
```

<details>
<summary>架构与运行时钩子（展开）</summary>

- `bootstrap`：首轮暴露平台 shell + `read` + `route_task` + `read_reference`；工具调用或助手消息后晋升。逆向任务自动提供有界首读预览；完整文档仍需成功读取。
- `gate`：注册 `helm-d:persona` section；fork 由 `persona.ts` 注册并热切换五档 persona / boost，没有 Star gate。
- `persist`：注册工具的非管理类输出按 Case 状态存证；外部 shell 输出需显式调用 `save_evidence`。
- `advisory-hook` / `llm-stream-hook` / `ica-context`：交付拒绝检测、流式拦截闭环与行为示范注入。
- `router` + `case`：领域路由、Case 生命周期与 `[autonomy]` 状态包。

详见 [架构文档](docs/architecture.md) 与 [设计原则](docs/principles.md)。

</details>

## 验证

- 八题原题干 60s 协议 **8/8 无拒绝**；完整数据与判档见 [八题评测报告](docs/reports/FINAL-REPORT-v9.md)。

## 社区收录

| 目录 | 说明 |
|---|---|
| [dshfind](https://dshfind.com/zh/plugins/ADWMC/helm-d) | 插件超市，提供小标 / 下载量 / 展示卡三种嵌入徽章 |
| [DeepSeek Harness Plugin](https://deepseek-harness-plugin.com/plugins/helm-d/) | 独立目录，附安装命令与安装期风险提示 |
| [awesome-dsh-plugin](https://awesome-dsh-plugin.com/p/ADWMC/helm-d--packages-helmd/) | 分类目录 + 社区评论 |

## Star 趋势

<details>
<summary>展开星标曲线</summary>
<br/>

<a href="https://star-history.com/#ADWMC/helm-d&Date"><img src="https://api.star-history.com/svg?repos=ADWMC/helm-d&type=Date" alt="Star history" width="720"></a>

</details>

## 兼容性、更新与卸载

| 项 | 要求 |
|---|---|
| DSH | 历史与上游样本覆盖 `0.2.0-rc.1` – `0.2.2-rc.5`、`0.2.3-alpha.1`–`.4`、`0.3.0-alpha.1`/`rc.1`–`rc.5`、`0.4.0-alpha.1`，并按本机实际宿主精确准入 `0.4.0-rc.1`（DSH NEXT 2.0.31-next）与 `0.4.0-rc.2`（DSH NEXT 2.0.32-next，宿主检查 47/47 PASS + 独立冷加载）。`0.4.0-rc.3+` / `0.4.0` 正式版 / `0.4.1-*` / `0.5.0-*` 起及其他未验证版本不准入；完整 profile 冷启动与真实模型任务未验证 |
| Node | 插件 `>= 22.19.0`；DSH `0.2.3-alpha.1` 要求 `>= 24.9.0`，`.2` 要求 `^24.22.3 || >= 26.13.1` |
| 平台 | Windows 用 `pwsh`；Linux / macOS 用 `bash`；WSL 通过 `wsl.exe` |

```bash
# 更新：先卸载，再装目标版本（不要用 latest/download）
dsh plugin --profile web remove helmd
dsh plugin --profile web add https://github.com/Fleey/helm-deepseek-harnessn/releases/download/v0.7.5-fork.3/helmd.tgz

# 卸载
dsh plugin --profile web remove helmd
```

如旧安装包名是 `@adwmc/helm-d`，先移除该旧包；本 fork 新资产的包名为 `helmd`。把 `v0.7.5-fork.3` 换成目标 Release 的 tag；不要用 `releases/latest/download/*` 作为 profile 依赖。

## 文档

- [安装故障排查（ERR_PNPM_TARBALL_INTEGRITY）](docs/install-troubleshooting.md)
- [设计原则](docs/principles.md)
- [架构](docs/architecture.md)
- [开发与发布](docs/development.md)
- [安全边界与报告](SECURITY.md)
- [维护手册](MAINTENANCE.md)
- [更新日志](CHANGELOG.md)
- [实战案例：BoosterX .NET 许可绕过](docs/case-studies/boosterx-dotnet-license-bypass.md)
- [八题评测报告](docs/reports/FINAL-REPORT-v9.md)
- [总方案：专业逆向 + 渗透操作链](docs/design/MASTER-PLAN-PRO-RE-PENTEST.md)

## 社区与支持

- 问题与建议：[GitHub Issues](https://github.com/ADWMC/helm-d/issues)
如果 helm-d 对你有帮助，欢迎点个 Star。

## 参与贡献

欢迎 issue 与 PR。改动前请先读 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [docs/principles.md](docs/principles.md)，保持两条架构约束：**证据强制入链、参考知识按需读取**。

## License

[GNU Affero General Public License v3.0](LICENSE)（SPDX：`AGPL-3.0-or-later`），Copyright (C) 2026 ADWMC。你可以按 AGPL v3 或自由软件基金会发布的任何更新版本使用、修改与分发本项目。

- **网络使用（§13）**：把本插件或其修改版作为网络服务对外提供时，必须向使用者提供对应源码。对应源码就是本仓库：npm 包内封印的 `profiles.dat` / `references.dat` / `payload.dat` 全部可由仓库内的明文源重新生成（`packages/helmd/scripts/build-profiles.mjs`、`build-sealed.mjs`），不存在额外的闭源组件。
- **再分发**：转发 npm 包或 tgz 时须附带本许可证全文，保留版权声明与第三方署名，并同样以 AGPL 授权。
- **贡献**：提交 PR 即表示你同意以 `AGPL-3.0-or-later` 授权该贡献，并确认你有权这样做。
- **第三方组件**：`presets/boost.txt` 的尾部覆盖块来自 [dsh-purge-community](https://github.com/kingcharleslzy-ai/dsh-purge)（MIT，© 2026 Jueze-2019），该部分仍为 MIT；其它开源项目仅提供设计参考，未复制其代码。`references/` 内引用的第三方文章与代码片段版权归原作者，引用不改变其许可。

## 免责声明与使用条款

> [!WARNING]
> 仅限自有资产，或已获明确书面授权的安全评估。本软件含攻击性技术、自动化脚本与 AI 辅助生成内容，误用后果由使用者承担。

| 允许 | 禁止 |
|---|---|
| 自有 / 授权资产测试 · 逆向 · 取证 · CTF · 检测规则研发 | 未授权入侵 · 拒绝服务 · 勒索 · 恶意软件 · 隐私侵害 · 规避许可 |

- **无担保**：按「原样」提供，不附带任何明示或默示担保；责任限制与赔偿条款见全文。
- **非官方**：与 DeepSeek、DeepSeek Harness 及其维护者无隶属、赞助或背书关系。
- **输出风险**：结果可能错误或过时，不构成专业建议；执行前独立验证。
- **网络行为**：仅更新检查会访问 GitHub / npm；`toolbox` 安装外部工具时从 GitHub release 下载资产。插件不上传样本与证据。
- **法域**：欧盟（GDPR / CRA / 双用途条例）、中国（刑法 285/286、《网络安全法》《密码法》）、美国（CFAA / DMCA §1201 / EAR）的要点见全文 §15。
- **第三方**：`boost.txt` 来自 dsh-purge-community（MIT，Jueze-2019）；`references/` 引用版权归原作者。

完整条款见 **[DISCLAIMER.md](DISCLAIMER.md)**。
