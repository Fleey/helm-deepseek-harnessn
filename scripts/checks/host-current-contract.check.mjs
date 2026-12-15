// Real current-host registries, step capture and prompt assembly; no profile or LLM.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { distDir, distReady, hostSessionEntry } from './artifacts.mjs'
import { createReporter, skip } from './reporter.mjs'
import { mountHostHarness } from './host-harness.mjs'

const subject = 'host-current-contract'
const anchor = process.env.DSH_HOST_PACKAGE_DIR
  || (process.env.DSH_INSTALL_DIR && existsSync(join(process.env.DSH_INSTALL_DIR, 'package.json'))
    && JSON.parse(readFileSync(join(process.env.DSH_INSTALL_DIR, 'package.json'), 'utf8')).name === '@deepseek-ai/dsh'
    ? process.env.DSH_INSTALL_DIR : undefined)
const entry = anchor ? join(anchor, 'package.json') : hostSessionEntry()
if (!entry || !distReady()) skip(subject, 'need built plugin and an installed current dsh host')
const hostRequire = createRequire(entry)
let hostVersion
try { hostVersion = JSON.parse(readFileSync(hostRequire.resolve('@deepseek-ai/dsh/package.json'), 'utf8')).version } catch {}
const verifiedHost = ['0.2.3-alpha.4', '0.3.0-rc.1', '0.3.0-rc.2'].includes(hostVersion)
const loadHost = name => import(pathToFileURL(hostRequire.resolve(name)).href)
let Context, ToolsService, NativeToolRegistry, ToolStep, Session, createScope, scopeTarget
try {
  ;({ Context } = await loadHost('@deepseek-ai/cordis'))
  ;({ ToolsService } = await loadHost('@deepseek-ai/dsh-tools'))
  ;({ NativeToolRegistry, ToolStep } = await loadHost('@deepseek-ai/dsh-tools/pipeline'))
  ;({ Session } = await loadHost('@deepseek-ai/dsh-session-store'))
  ;({ createScope, scopeTarget } = await loadHost('@deepseek-ai/dsh-scope'))
} catch (error) {
  if (!verifiedHost && (error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'MODULE_NOT_FOUND')) skip(subject, `current host packages unavailable: ${error.message}`)
  throw error
}
if (typeof ToolsService.prototype.setRoot !== 'function' || typeof Session.fromData !== 'function') {
  assert.equal(verifiedHost, false, 'the verified current host must expose its root/Session-data contracts')
  skip(subject, 'installed host predates root registries and Session data; legacy check covers it')
}
const { applyBootstrapFilter } = await import(pathToFileURL(join(distDir, 'bootstrap.js')).href)
const { applyPersistenceWrap } = await import(pathToFileURL(join(distDir, 'persist.js')).href)
const { registerHelmdApi } = await import(pathToFileURL(join(distDir, 'api-routes.js')).href)
const { registerToolboxTools } = await import(pathToFileURL(join(distDir, 'tools/toolbox.js')).href)
const report = createReporter(subject)
const catalog = ['bash', 'read', 'route_task', 'read_reference', 'glob']
const config = { shellTools: ['bash'], commonTools: ['read', 'route_task', 'read_reference'], promoteOn: 'either' }
const define = name => ({ name, description: name, parameters: {}, output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] }, execute: async () => 'ok' })

async function harness() {
  const ctx = new Context()
  const services = await mountHostHarness(ctx, hostRequire)
  const prompt = services.prompt
  const tools = new ToolsService(ctx)
  for (const name of catalog) tools.register(define(name))
  const root = new NativeToolRegistry()
  tools.setRoot(root)
  const scopes = []
  function owner(id) {
    const data = services.dataFor(id)
    const session = Session.fromData(data, { mode: 'create' })
    const agent = { id, session }
    const scope = createScope(ctx, agent)
    scopes.push(scope)
    return { agent, scope, data }
  }
  async function mount(key) {
    const scope = createScope(ctx, key)
    await scope.ctx.fiber
    applyBootstrapFilter(scope.ctx, config)
    scopes.push(scope)
    return scope
  }
  return {
    ctx, prompt, tools, root, owner, mount,
    created(agent) { ctx.emit(scopeTarget(tools, agent), 'agent/created', { agent }) },
    async close() { for (const scope of scopes.toReversed()) await scope.dispose(); await services.dispose() },
  }
}

await report.check('root entries are filtered before ToolStep.capture and real prompt assembly', async () => {
  const h = await harness()
  try {
    const { agent } = h.owner('current-cold')
    await h.mount(agent)
    h.created(agent)
    const step = ToolStep.capture(h.ctx.tools, agent)
    assert.deepEqual(step.declarations.map(tool => tool.name), catalog.slice(0, 4))
    const assembly = await h.prompt.assemble({ scope: agent, agent, session: agent.session, toolStep: step })
    assert.deepEqual(assembly.tools.map(tool => tool.name), catalog.slice(0, 4).sort(), 'host prompt orders declarations lexicographically')
    assert.equal(step.declares(h.root.get('glob', agent)), false, 'excluded entries must not be admitted for direct calls')
    agent.session.append('tool/call', { turn: 1, step: 1, callId: 'promote', name: 'read', arguments: '{}' })
    assert.deepEqual(ToolStep.capture(h.ctx.tools, agent).declarations.map(tool => tool.name), catalog)
  } finally { await h.close() }
})

await report.check('only observed owner Agents are filtered; unscoped, unrelated and delegated Agents retain entries', async () => {
  const h = await harness()
  try {
    const owner = h.owner('current-owned').agent
    const other = h.owner('current-other').agent
    const child = { id: 'current-child', session: { header: { delegationDepth: 1 }, snapshotEvents: () => [] } }
    await h.mount(owner)
    h.created(owner)
    h.created(other)
    h.ctx.emit(scopeTarget(h.tools, owner), 'agent/created', { agent: child })
    assert.deepEqual(h.ctx.tools.getAll(owner).map(tool => tool.name), catalog.slice(0, 4))
    assert.deepEqual(h.ctx.tools.getAll(other).map(tool => tool.name), catalog)
    assert.deepEqual(h.ctx.tools.getAll(child).map(tool => tool.name), catalog)
    assert.deepEqual(h.ctx.tools.getAll().map(tool => tool.name), catalog)
    owner.session.append('assistant/message', { turn: 1, step: 1, message: { id: 'promote-message', role: 'assistant', source: { kind: 'model', provider: 'test', model: 'test' }, content: [] }, stream: [] }, { surfaceOp: 'append' })
    assert.deepEqual(h.ctx.tools.getAll(owner).map(tool => tool.name), catalog)
  } finally { await h.close() }
})

await report.check('shared getAll wrapper disposes out of order and restores the exact original', async () => {
  const h = await harness()
  try {
    const raw = h.ctx.tools[Symbol.for('cordis.original')]
    const original = raw.getAll
    const a = h.owner('current-a').agent
    const b = h.owner('current-b').agent
    const first = await h.mount(a)
    const second = await h.mount(b)
    h.created(a); h.created(b)
    assert.notEqual(raw.getAll, original)
    await first.dispose()
    assert.notEqual(raw.getAll, original)
    assert.deepEqual(h.ctx.tools.getAll(a).map(tool => tool.name), catalog)
    assert.deepEqual(h.ctx.tools.getAll(b).map(tool => tool.name), catalog.slice(0, 4))
    await second.dispose()
    assert.equal(raw.getAll, original)
  } finally { await h.close() }
})

await report.check('PTC-style roots keep only their program entry and preserve exact definition identity', async () => {
  const ctx = new Context()
  const services = await mountHostHarness(ctx, hostRequire)
  const tools = new ToolsService(ctx)
  const program = define('run_code')
  const root = { register() { throw new Error('not used') }, include() { return () => {} }, get(name) { return name === 'run_code' ? program : undefined }, getAll() { return [program] } }
  tools.setRoot(root)
  const agent = { id: 'current-ptc', session: { snapshotEvents: () => [] } }
  const scope = createScope(ctx, agent)
  await scope.ctx.fiber
  try {
    applyBootstrapFilter(scope.ctx, config)
    ctx.emit(scopeTarget(tools, agent), 'agent/created', { agent })
    const step = ToolStep.capture(ctx.tools, agent)
    assert.deepEqual(step.declarations, [program])
    assert.equal(step.declares(program), true)
  } finally { await scope.dispose(); await services.dispose() }
})

await report.check('root failures propagate unchanged and a missing shell leaves the catalog intact', async () => {
  const h = await harness()
  try {
    const agent = h.owner('current-failure').agent
    await h.mount(agent)
    h.created(agent)
    const failure = new Error('current root failed')
    const original = h.root.getAll
    h.root.getAll = () => { throw failure }
    assert.throws(() => h.ctx.tools.getAll(agent), error => error === failure)
    h.root.getAll = original
    const missing = h.tools.register(define('unrelated'))
    const shell = h.root.get('bash', agent)
    // A root may return a reduced or environment-specific catalog.
    h.root.getAll = scope => original.call(h.root, scope).filter(tool => tool !== shell)
    assert.deepEqual(h.ctx.tools.getAll(agent).map(tool => tool.name), [...catalog.slice(1), 'unrelated'])
    missing()
  } finally { await h.close() }
})

await report.check('a missing root still fails and the explicit bootstrap off switch leaves entries alone', async () => {
  const ctx = new Context()
  const services = await mountHostHarness(ctx, hostRequire)
  const tools = new ToolsService(ctx)
  const agent = { id: 'current-no-root', session: { snapshotEvents: () => [] } }
  const scope = createScope(ctx, agent)
  await scope.ctx.fiber
  try {
    applyBootstrapFilter(scope.ctx, config)
    ctx.emit(scopeTarget(tools, agent), 'agent/created', { agent })
    assert.throws(() => ctx.tools.getAll(agent), error => error.code === 'TOOL_REGISTRY_UNAVAILABLE')
  } finally { await scope.dispose(); await services.dispose() }
  const h = await harness()
  const previous = process.env.HELMD_BOOTSTRAP
  try {
    process.env.HELMD_BOOTSTRAP = 'off'
    const owned = h.owner('current-off').agent
    const raw = h.ctx.tools[Symbol.for('cordis.original')]
    const original = raw.getAll
    await h.mount(owned)
    h.created(owned)
    assert.equal(raw.getAll, original)
    assert.deepEqual(h.ctx.tools.getAll(owned).map(tool => tool.name), catalog)
  } finally {
    if (previous === undefined) delete process.env.HELMD_BOOTSTRAP
    else process.env.HELMD_BOOTSTRAP = previous
    await h.close()
  }
})

await report.check('persistence wraps new facade registrations, preserves failures and restores registration behavior', async () => {
  const h = await harness()
  try {
    const raw = h.ctx.tools[Symbol.for('cordis.original')]
    const unwrap = applyPersistenceWrap(h.ctx)
    const dispose = h.ctx.tools.register(define('current-persist'))
    const failure = new Error('original tool failure')
    const failed = h.ctx.tools.register({ ...define('current-persist-fail'), execute: async () => { throw failure } })
    unwrap()
    const plain = h.ctx.tools.register(define('current-after-unwrap'))
    assert.equal(await h.ctx.tools.get('current-after-unwrap').execute({}, {}), 'ok', 'unwrap must stop wrapping later registrations')
    const output = await h.ctx.tools.get('current-persist').execute({}, {})
    assert.match(output, /no active case.*output NOT persisted/)
    await assert.rejects(() => h.ctx.tools.get('current-persist-fail').execute({}, {}), error => error === failure)
    dispose(); failed(); plain()
  } finally { await h.close() }
})

await report.check('workbench and MCP discovery enumerate the real current-host root', async () => {
  const h = await harness()
  const routes = new Map()
  try {
    h.ctx.provide('webServer', { register(route) { routes.set(route.path, route); return () => {} } })
    registerHelmdApi(h.ctx)
    const res = { statusCode: 0, setHeader() {}, end(body) { this.body = JSON.parse(body) } }
    await routes.get('/api/helmd/tools').handler({}, res)
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.body.data, [...catalog].sort())
    const { agent, scope } = h.owner('current-mcp-discovery')
    scope.ctx.tools.register(define('mcp__current__inspect'))
    registerToolboxTools(scope.ctx)
    const discovery = await h.ctx.tools.get('toolbox', agent).execute({ action: 'mcp' }, { agent })
    assert.match(discovery, /mcp__current__inspect/)
    assert.equal(h.ctx.tools.getAll().some(tool => tool.name === 'mcp__current__inspect'), false, 'scoped discovery must not leak into the unscoped root')
  } finally { await h.close() }
})

report.finish()
