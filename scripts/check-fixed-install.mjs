#!/usr/bin/env node
// Cold-load one sealed local package against the installed desktop's dependencies.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mountHostHarness } from './checks/host-harness.mjs'

const pkgDir = resolve(process.argv[2])
const install = process.env.DSH_INSTALL_DIR
assert.ok(process.versions.electron && install, 'use the installed desktop with ELECTRON_RUN_AS_NODE=1')
const hostRequire = createRequire(join(install, 'package.json'))
const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
assert.equal(pkg.name, 'helmd')
assert.equal(pkg.version, process.argv[3] ?? '0.7.3-fork.1')
assert.equal(pkg.scripts, undefined, 'runtime package needs no build permission')
// DSH supplies linked profile packages with installation dependency fallback.
// This isolated process declares the same boundary without changing the profile.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@deepseek-ai/')) {
      try { return next(specifier, context) } catch (error) {
        if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
        return { url: pathToFileURL(hostRequire.resolve(specifier)).href, shortCircuit: true }
      }
    }
    return next(specifier, context)
  },
})
const home = mkdtempSync(join(tmpdir(), 'helmd-fixed-smoke-'))
const oldHome = process.env.DSH_HOME
const oldBootstrap = process.env.HELMD_BOOTSTRAP
process.env.DSH_HOME = home
delete process.env.HELMD_BOOTSTRAP
let scope
let data
let services
let pluginFiber
try {
  const load = name => import(pathToFileURL(hostRequire.resolve(name)).href)
  const { Context } = await load('@deepseek-ai/cordis')
  const { ToolsService } = await load('@deepseek-ai/dsh-tools')
  const { NativeToolRegistry, ToolStep } = await load('@deepseek-ai/dsh-tools/pipeline')
  const { Session } = await load('@deepseek-ai/dsh-session-store')
  const { createScope, scopeTarget } = await load('@deepseek-ai/dsh-scope')
  const { evaluatePluginCompatibility, getDshRuntimeVersion } = await load('@deepseek-ai/dsh-app-boot')
  assert.equal(evaluatePluginCompatibility(pkg), undefined)
  const health = await import(pathToFileURL(join(pkgDir, 'dist/health.js')).href)
  const verdict = health.evaluateHealth()
  assert.equal(verdict.status, 'OK', JSON.stringify(verdict))
  const ctx = new Context()
  services = await mountHostHarness(ctx, hostRequire)
  const prompt = services.prompt
  const tools = new ToolsService(ctx)
  tools.setRoot(new NativeToolRegistry())
  for (const name of ['bash', 'read', 'glob']) tools.register({ name, description: name, parameters: {}, output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] }, execute: async () => 'ok' })
  data = services.dataFor('fixed-install-smoke')
  const agent = { id: 'fixed-install-smoke', session: Session.fromData(data, { mode: 'create' }) }
  scope = createScope(ctx, agent)
  agent.ctx = scope.ctx
  await scope.ctx.fiber
  const plugin = await import(pathToFileURL(join(pkgDir, 'dist/index.js')).href)
  await ctx.fiber
  // Presets mount the plugin at host scope so its listeners observe every
  // Agent scope; an owner-scoped mount would see only this agent's events.
  pluginFiber = ctx.plugin(plugin)
  await pluginFiber
  ctx.emit(scopeTarget(tools, agent), 'agent/created', { agent })
  const cold = ToolStep.capture(ctx.tools, agent)
  assert.deepEqual(cold.declarations.map(tool => tool.name).sort(), ['bash', 'read', 'read_reference', 'route_task'])
  const assembly = await prompt.assemble({ agent, scope: agent, session: agent.session, toolStep: cold })
  assert.equal(assembly.tools.length, 4)
  agent.session.append('tool/call', { turn: 1, step: 1, callId: 'smoke-promote', name: 'read_reference', arguments: '{}' })
  ctx.emit(scopeTarget(tools, agent), 'session/event', agent.session, agent.session.snapshotEvents().at(-1))
  const names = ctx.tools.getAll(agent).map(tool => tool.name)
  assert.equal(names.length, 17, '14 helmd tools plus 3 host fixtures')
  const catalog = await ctx.tools.get('skill_catalog', agent).execute({}, { agent })
  assert.ok(typeof catalog === 'string' && catalog.length > 0)
  const reference = await ctx.tools.get('read_reference', agent).execute({ path: 'index.md' }, { agent })
  assert.ok(typeof reference === 'string' && reference.includes('index') && !reference.startsWith('REJECTED'))
  await pluginFiber.dispose()
  pluginFiber = undefined
  const unloaded = ctx.tools.getAll(agent).map(tool => tool.name).sort()
  assert.deepEqual(unloaded, ['bash', 'glob', 'read'], 'unloading the plugin removes its tools and releases the restriction')
  console.log(JSON.stringify({ version: pkg.version, runtime: getDshRuntimeVersion(), compatibility: 'accepted without exemption', health: verdict.status, hostFingerprint: verdict.hostFingerprint, bootstrap: cold.declarations.map(tool => tool.name), helmdTools: 14, skillCatalogBytes: Buffer.byteLength(catalog), referenceBytes: Buffer.byteLength(reference), selfExtracted: existsSync(join(pkgDir, '.real', 'index.js')), verification: 'isolated cold package load with installed dependency fallback; not a live GUI or whole-profile restart' }, null, 2))
} finally {
  if (pluginFiber) await pluginFiber.dispose()
  if (scope) await scope.dispose()
  if (data) await data.close()
  if (services) await services.dispose()
  hooks.deregister()
  if (oldHome === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = oldHome
  if (oldBootstrap === undefined) delete process.env.HELMD_BOOTSTRAP
  else process.env.HELMD_BOOTSTRAP = oldBootstrap
  assert.equal(dirname(home), tmpdir())
  assert.ok(home.startsWith(join(tmpdir(), 'helmd-fixed-smoke-')))
  rmSync(home, { recursive: true, force: true })
}
