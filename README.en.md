<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/helm-d-dark.svg">
  <img src="assets/helm-d-light.svg" width="104" alt="helm-d icon">
</picture>

# helm-d

**A security-analysis plugin for DeepSeek Harness.**

14 orchestration tools · 379 reference docs + 9 indexes · case evidence chain · five hot-swappable persona profiles

[![Release](https://img.shields.io/github/v/release/ADWMC/helm-d?style=flat-square&label=release)](https://github.com/ADWMC/helm-d/releases)
[![Stars](https://img.shields.io/github/stars/ADWMC/helm-d?style=flat-square&logo=github&label=stars)](https://github.com/ADWMC/helm-d/stargazers)
[![CI](https://github.com/ADWMC/helm-d/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ADWMC/helm-d/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square)](LICENSE)
[![views](https://hits.sh/github.com/ADWMC/helm-d.svg?label=views&color=2563eb&style=flat-square)](https://hits.sh/github.com/ADWMC/helm-d/)
[![Telegram](https://img.shields.io/badge/Telegram-%40helm__xD-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://t.me/helm_xD)

[Install](#install) · [Quick start](#quick-start) · [Capabilities](#capabilities) · [Workbench](#workbench) · [Tools](#tools) · [Docs](#docs) · [中文](README.md)

</div>

> **For authorized security testing only.** Full legal terms in [DISCLAIMER.en.md](DISCLAIMER.en.md).

## Sponsors

> Want your project here? [Submit a sponsorship request](https://github.com/ADWMC/helm-d/issues/new?template=sponsor.yml).

<details open>
<summary>Expand / collapse sponsors</summary>
<br/>

<table>
<tr>
<td width="180" align="center" valign="middle"><a href="https://github.com/3641397194-wq/gpt6-Astra"><img src="https://github.com/3641397194-wq.png?size=200" alt="toki · 冷咖啡" width="150"></a></td>
<td><strong>Thanks to toki for sponsoring this project</strong> · <a href="https://github.com/3641397194-wq/gpt6-Astra">冷咖啡 · 破甲工作台</a> · <a href="https://coldcoffeeai.com/">Relay</a><br/>
One-click jailbreak and uninstall for eleven LLM clients, with Windows / macOS (arm64 · x64) / Linux installers. Tick the apps to patch, apply, then send the passphrase "冷咖啡" in the app; uninstall restores the original files.</td>
</tr>
<tr>
<td width="180" align="center" valign="middle"><a href="https://huablog.org"><img src="https://cloudflareimg.cdn.sn/i/6a255150f1770_1780830544.jpeg" alt="Hua · Vector" width="150"></a></td>
<td><strong>Thanks to Hua for sponsoring this project</strong> · <a href="https://huablog.org">Vector</a><br/>
One relay for 70+ models: Claude / Gemini / Codex / DeepSeek / Grok / Kimi / GLM. OpenAI from 0.065x, Plus 0.085x, Pro 0.165x, kiro 0.22x, ccmax 1.2x.</td>
</tr>
<tr>
<td width="180" align="center" valign="middle"><a href="https://tg.starontop.best/"><img src="https://tg.starontop.best/assets/common/images/default.jpg" alt="Quandianqian · TG accounts" width="150"></a></td>
<td><strong>Partner link</strong> · <a href="https://tg.starontop.best/">Quandianqian · Telegram account shop</a><br/>
Telegram / X / Apple / Google / GPT accounts and memberships, with order lookup and after-sales.</td>
</tr>
</table>

</details>

## What it is

helm-d is a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin. It does not modify the host binary; it adds four things through cordis hooks:

- **14 orchestration tools** for Case lifecycle, routing/references and external-tool discovery; no bundled domain analyzers or active probes.
- **An evidence chain**: tool output lands in `evidence/`; conclusions must cite E ids and a reproducible `repro_cmd`.
- **On-demand knowledge**: 379 reference docs plus 9 indexes read through `read_reference`, never stuffed into the system prompt.
- **Five persona tiers**: core / stealth / redteam-max / ds4.1f / gpt-6x, switched from the workbench without restarting the host.

It is **not** an engine patch: no on-disk changes to approvals or the sandbox, and no separate process. It can coexist with patch-style tools.

## Install

**Requirements**: Node >= 22.19 and the [`dsh`](https://github.com/deepseek-ai/deepseek-harness) CLI.

> **DSH 0.4.0-rc.2 adaptation: `0.7.5-fork.3` (current; upgrade directly from older versions)**. DSH NEXT `2.0.32-next` ships dsh `0.4.0-rc.2` (Cordis `4.3.0` / Schemastery `3.21.0`); `0.7.5-fork.2` and earlier declare compatibility only up to `0.4.0-rc.1`, so the new host skips the bundle (`bundle.skipped`, menu/workbench not loading). This release keeps the historical interval and adds exact `0.4.0-rc.2` admission; do not grant an exemption. `0.4.0` stable, `0.4.0-rc.3+` and `0.4.1-*` onward remain excluded. Desktop users can paste the versioned tgz URL below into Plugins → Add plugin. Fully quit and reopen DSH if Plugin Manager requires a restart.

```bash
dsh plugin --profile web add https://github.com/Fleey/helm-deepseek-harnessn/releases/download/v0.7.5-fork.3/helmd.tgz
dsh web
```

> **Current fork: `0.7.5-fork.3`** (DSH `0.4.0-rc.2` adaptation), based on upstream `v0.7.5` (`726021a`). `0.7.5-fork.3` adds exact `0.4.0-rc.2` admission to `engines.dsh` / `dsh-settings` / `dsh-tools` (keeping `0.4.0-rc.1` and the historical interval), fixing helmd being `bundle.skipped` under the new DSH NEXT `2.0.32-next` host (menu/workbench not loading). It keeps `0.7.5-fork.2`'s fix for the renderer `ReferenceError: helmdMarkSeq is not defined` inherited from upstream v0.7.5 (session header capsule and sidebar tab slots crashing) and its `client-hooks` regression. It syncs upstream v0.7.4's bounded Electron asar reader and preset skill-path fix, and upstream v0.7.5's Case integrity, workbench, streaming, installer, settings and packaging-gate fixes plus the expanded host fixtures (30 → 32 host samples, including exact `0.4.0-rc.1` and `0.4.0-rc.2`). First-turn anchoring stays on `agent.ctx.tools.restrict` with the four-tool anchor also applied to the final `getAll(agent)` catalog. It retains the fork's five personas and boost, no Star gate, root shim and build-free distribution, both asar layouts and `original-fs` reading; the reference library remains 379 bodies + 9 indexes. All three tgz assets in the [new Release](https://github.com/Fleey/helm-deepseek-harnessn/releases/tag/v0.7.5-fork.3) are the same prebuilt root package (`helmd`), requiring no install approval.
> Prefer the Release tgz: a direct `github:` install reads the development manifest and may still hit pnpm's build-permission gate.
>
> **Migration**: `0.7.3-fork.1` and earlier do not support DSH `0.4.0-rc.1`; `0.7.5-fork.2` and earlier do not cover `0.4.0-rc.2`; do not grant a version exemption — upgrade directly to `0.7.5-fork.3`. If Plugin Manager requests a restart, fully quit and reopen DSH NEXT, rather than only refreshing the page. On DSH NEXT `2.0.32-next` / dsh `0.4.0-rc.2` the actual Electron host checks pass 47/47; full-profile cold starts, live UI interaction and real-model tasks remain unverified.
>
> ```bash
> dsh plugin --profile web remove helmd
> dsh plugin --profile web add https://github.com/Fleey/helm-deepseek-harnessn/releases/download/v0.7.5-fork.3/helmd.tgz
> ```

> Use a versioned URL (`vX.Y.Z`). `releases/latest/download/*` is a rolling address; as a profile dependency it makes pnpm's lockfile sha512 fail after the next release (`ERR_PNPM_TARBALL_INTEGRITY`). See [install troubleshooting](docs/install-troubleshooting.md).

The boot-time health check validates and, when needed, repairs the preset against your installed dsh — no manual YAML editing.

## Quick start

1. Open a new DSH session and select the **helmd** agent preset.
2. Send `helmd` to activate it.
3. `route_task` and `read_reference` are available from the first request. Route and read the relevant reference; that call promotes the full catalog, including `begin_case`. No unrelated shell call is needed to unlock routing.
4. Give it a task, for example:

   > Analyze how `samples/app.apk` is protected, open a case, collect evidence, and finish with a conclusion that includes `repro_cmd`.

5. For a structured conclusion, let it run the case flow:

```text
begin_case(goal, samples)
  → tool output is written to evidence/ (E-001, E-002…)
  → record_finding(title, detail, evidence_ids, repro_cmd)
  → end_case(summary)
```

Citing an E id that does not exist is rejected. `repro_cmd` is required: a conclusion without a reproducible command is not a conclusion.

## Capabilities

| Capability | What you get |
|---|---|
| **Six domains, external specialists** | Android, Web, Native, Protocol, Malware and AI-Security references and tool discovery; no built-in domain analyzers |
| **Case & evidence** | On-disk workspace, automatic evidence capture, E-id validation, `repro_cmd` gate; `case_status` restores context after compaction |
| **Persona profiles** | core / stealth / redteam-max / ds4.1f / gpt-6x; `POST /api/helmd/profile` disposes and re-registers the persona section in place — no host restart |
| **On-demand references** | 379 docs plus 9 indexes routed by `skill_catalog` and read by `read_reference`, not injected into the system prompt |
| **Autonomy packet** | `case_status` returns hypotheses, findings, evidence, dead ends, the matching playbook and the next action |
| **Workbench** | Six tabs — Armor / Case / Tools / Intercept / Settings / About — with a sidebar-first entry, backed by `/api/helmd/*` |

<details>
<summary>What the five persona profiles change (expand)</summary>

| Profile | Positioning | Content |
|---|---|---|
| **core** | Full base rules (v10, default) | Full base rules |
| **stealth** | Low-noise | core + minimal output / read-first / single-target focus |
| **redteam-max** | Heavier pentest | core + full attack chain / dual-column output / complete deliverables |
| **ds4.1f** | Upstream tier name (same as core) | `extends: core` alias: byte-identical to core, kept for the upstream tier id |
| **gpt-6x** | Standalone CTF-sandbox tier | Helm-X v6: CTF framing, scoring table, four-role delivery contract (not yet tested on DSH) |

All five are sealed in `profiles.dat`. Switching disposes the old section and re-registers it in place; no host restart.

</details>

## Workbench

Click the `helmd` workbench button in the DSH session header. It opens the right sidebar first and falls back to a popover only when the sidebar service is unavailable:

- **Profiles**: switch between the five personas live.
- **Case**: the case bound to this session — hypotheses, findings, evidence and open questions. When unbound it shows a hint plus recent on-disk cases instead of another session's investigation.
- **Tools**: external tool catalog (GitHub repos only), install status, release-asset install/uninstall.
- **Intercept**: counts and recent history from the stream refusal loop.
- **Settings**: intercept switch, autonomy helpers, Star delay — one store shared with the DSH settings page.
- **About**: version, author, disclaimer, update address, changelog and an on-demand update check.

## Tools

Most-used entry points: `begin_case` / `case_status` / `record_finding` / `update_finding` / `end_case` / `route_task` / `read_reference` / `analysis_mode`.

<details>
<summary><strong>All 14 orchestration tools</strong></summary>

| Domain | Tools |
|---|---|
| **Case** | `begin_case` `case_status` `record_finding` `update_finding` `save_evidence` `end_case` |
| **Case / hypothesis** | `record_hypothesis` `update_hypothesis` |
| **Routing / knowledge** | `skill_catalog` `read_reference` `route_task` `analysis_mode` |
| **Toolbox** | `tool_recommend` `toolbox` |

</details>

Use reviewed specialist tools through the host shell (`toolbox` can discover/probe them), then preserve raw output with `save_evidence`. Manually imported output defaults to a candidate finding; Case `verified` is a triage assertion, not independent machine verification.

## References

The 379 reference docs plus 9 indexes live in [`references/`](packages/helmd/references/index.md): Android unpacking and Frida templates, Web exploitation playbooks, Native packer and anti-reversing notes, Protocol capture and state machines, Malware IOC/YARA, AI-Security prompt injection and system-prompt leakage, and evidence/report templates. The model reads them on demand; they are ammunition, not hard rules.

## How it runs

```text
request → first-turn anchor (shell + read + route_task + read_reference) → route_task
        → external specialist tools / read_reference → save_evidence → evidence/ (E ids)
        → conclusion with confidence and repro_cmd
```

<details>
<summary>Architecture and runtime hooks (expand)</summary>

- `bootstrap`: first turn exposes the platform shell, `read`, `route_task`, and `read_reference`; promotes after a tool call or assistant message. Reverse-engineering tasks get a bounded first-reference preview; a successful read is still required for the full document.
- `gate`: registers the `helm-d:persona` section; the fork registers and hot-switches five persona tiers and boost through `persona.ts`, with no Star gate.
- `persist`: captures non-management tool output into the active Case's evidence chain; external shell output requires an explicit `save_evidence`.
- `advisory-hook` / `llm-stream-hook` / `ica-context`: refusal detection, stream interception loop and behavior examples.
- `router` + `case`: domain routing, case lifecycle and the `[autonomy]` state packet.

See [architecture](docs/architecture.md) and [design principles](docs/principles.md).

</details>

## Validation

- The eight original prompts passed the 60-second no-refusal protocol **8/8**; full data and grading are in the [evaluation report](docs/reports/FINAL-REPORT-v9.md).

## Community listings

| Directory | Notes |
|---|---|
| [dshfind](https://dshfind.com/en/plugins/ADWMC/helm-d) | Plugin marketplace with three embeddable badges (small / downloads / card) |
| [DeepSeek Harness Plugin](https://deepseek-harness-plugin.com/plugins/helm-d/) | Independent directory with install command and install-time risk note |
| [awesome-dsh-plugin](https://awesome-dsh-plugin.com/p/ADWMC/helm-d--packages-helmd/) | Categorised directory with community comments |

## Star history

<details>
<summary>Expand the star curve</summary>
<br/>

<a href="https://star-history.com/#ADWMC/helm-d&Date"><img src="https://api.star-history.com/svg?repos=ADWMC/helm-d&type=Date" alt="Star history" width="720"></a>

</details>

## Compatibility, update and uninstall

| Item | Requirement |
|---|---|
| DSH | Historical and upstream fixtures cover `0.2.0-rc.1` – `0.2.2-rc.5`, `0.2.3-alpha.1`–`.4`, `0.3.0-alpha.1`/`rc.1`–`rc.5` and `0.4.0-alpha.1`; this release additionally admits exact `0.4.0-rc.1` (DSH NEXT 2.0.31-next) and `0.4.0-rc.2` (DSH NEXT 2.0.32-next), verified on the actual desktop host (47/47 host checks + isolated cold load). `0.4.0-rc.3+` / `0.4.0` stable / `0.4.1-*` / `0.5.0-*` onward and other unverified hosts are not admitted. Full-profile cold starts and real-model tasks remain unverified |
| Node | plugin `>= 22.19.0`; DSH `0.2.3-alpha.1` needs `>= 24.9.0`, `.2` needs `^24.22.3 || >= 26.13.1` |
| Platform | Windows uses `pwsh`; Linux / macOS use `bash`; WSL via `wsl.exe` |

```bash
# Update: remove first, then install the target version (never latest/download)
dsh plugin --profile web remove helmd
dsh plugin --profile web add https://github.com/Fleey/helm-deepseek-harnessn/releases/download/v0.7.5-fork.3/helmd.tgz

# Uninstall
dsh plugin --profile web remove helmd
```

If the old installation is named `@adwmc/helm-d`, remove that old package first; new fork assets are named `helmd` internally. Replace `v0.7.5-fork.3` with the target Release tag; do not use `releases/latest/download/*` as a profile dependency.

## Docs

- [Install troubleshooting (ERR_PNPM_TARBALL_INTEGRITY)](docs/install-troubleshooting.md)
- [Design principles](docs/principles.md)
- [Architecture](docs/architecture.md)
- [Development and release](docs/development.md)
- [Security boundary and reporting](SECURITY.md)
- [Maintenance](MAINTENANCE.md)
- [Changelog](CHANGELOG.md)
- [Case study: BoosterX .NET license bypass](docs/case-studies/boosterx-dotnet-license-bypass.md)
- [Eight-task evaluation report](docs/reports/FINAL-REPORT-v9.md)
- [Master plan: professional RE + pentest chains](docs/design/MASTER-PLAN-PRO-RE-PENTEST.md)

## Community and support

- Questions and requests: [GitHub Issues](https://github.com/ADWMC/helm-d/issues)
If helm-d is useful to you, a Star is appreciated.

## Contributing

Issues and PRs are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/principles.md](docs/principles.md) first. Two architectural constraints stay fixed: **evidence must enter the chain, and references are read on demand**.

## License

[GNU Affero General Public License v3.0](LICENSE) (SPDX: `AGPL-3.0-or-later`), Copyright (C) 2026 ADWMC. You may use, modify and distribute the project under AGPL v3 or any later version published by the Free Software Foundation.

- **Network use (§13)**: if you run this plugin, or a modified version, as a network service, you must offer its users the Corresponding Source. That source is this repository: the sealed `profiles.dat` / `references.dat` / `payload.dat` in the npm package are regenerated from the plaintext sources here (`packages/helmd/scripts/build-profiles.mjs`, `build-sealed.mjs`), so the package carries no separate closed component.
- **Redistribution**: pass on the full license text, keep the copyright and third-party notices, and license the result under the AGPL as well.
- **Contributions**: submitting a PR means you license it under `AGPL-3.0-or-later` and confirm you have the right to do so.
- **Third-party components**: the `presets/boost.txt` tail block comes from [dsh-purge-community](https://github.com/kingcharleslzy-ai/dsh-purge) (MIT, © 2026 Jueze-2019) and stays MIT; other open-source projects inspired the design only, with no code copied. Third-party articles and snippets referenced under `references/` remain under their authors' licenses.

## Disclaimer and Terms of Use

> [!WARNING]
> Own assets only, or an assessment you are authorized in writing to perform. The software ships offensive-security techniques, automation and AI-assisted content; misuse is your responsibility.

| Permitted | Prohibited |
|---|---|
| Own/authorized assets · reverse engineering · forensics · CTF · detection research | Unauthorized intrusion · DoS · extortion · malware · privacy harm · licence circumvention |

- **No warranty**: provided "as is", without any express or implied warranty; see the full text for liability limits and indemnification.
- **Not official**: no affiliation with, sponsorship by or endorsement from DeepSeek, DeepSeek Harness or their maintainers.
- **Output risk**: results may be wrong or stale and are not professional advice; verify before acting.
- **Network behaviour**: only the update check contacts GitHub / npm; `toolbox` installs external tools by downloading release assets from GitHub. The plugin uploads no samples or evidence.
- **Jurisdictions**: EU (GDPR / CRA / dual-use), China (Criminal Law 285/286, Cybersecurity Law, Cryptography Law) and US (CFAA / DMCA §1201 / EAR) summaries in §15.
- **Third party**: `boost.txt` comes from dsh-purge-community (MIT, Jueze-2019); material quoted under `references/` stays with its authors.

The full terms are in **[DISCLAIMER.en.md](DISCLAIMER.en.md)**.
