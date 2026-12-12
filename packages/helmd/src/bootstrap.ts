import type { Context } from '@deepseek-ai/cordis'
import { ASSISTANT_MESSAGE, TOOL_CALL, hasEventType, sessionEvents, type AgentLike, type SessionLike } from './session-log.js'
import { registerAssemblyListener, type AssemblyLike } from './prompt-assembly.js'

export const name = 'helmd-tool-bootstrap'

/** Prompt assembly must exist before this request filter can register. */
export const inject = ['systemPrompt']

type PromoteMode = 'tool-call' | 'assistant-message' | 'either'

export interface BootstrapConfig {
  shellTools?: string[]
  commonTools?: string[]
  promoteOn?: PromoteMode
}

const PROMOTE_EVENTS: Record<PromoteMode, string[]> = {
  'tool-call': [TOOL_CALL],
  'assistant-message': [ASSISTANT_MESSAGE],
  either: [TOOL_CALL, ASSISTANT_MESSAGE],
}

interface ToolSelection {
  view(scope: unknown): ReadonlyMap<string, unknown>
  dispose(): void
}
interface Resolver {
  resolve(context: { agent: AgentLike }): Promise<ToolSelection>
}
type SelectionFilter = (context: { agent: AgentLike }, selection: ToolSelection) => ToolSelection
const resolvers = new WeakMap<Resolver, { original: Resolver['resolve']; wrapped: Resolver['resolve']; filters: Set<SelectionFilter> }>()

interface RootEntries {
  getAll(scope?: unknown): readonly { name?: string }[]
}
type EntryFilter = (scope: unknown, entries: ReturnType<RootEntries['getAll']>) => ReturnType<RootEntries['getAll']>
const registries = new WeakMap<RootEntries, { original: RootEntries['getAll']; wrapped: RootEntries['getAll']; filters: Set<EntryFilter> }>()

/** Current hosts capture declarations from getAll before prompt assembly. Keep
 * each caller's receiver so Cordis still supplies its registration context. */
function filterRootEntries(target: RootEntries, filter: EntryFilter): () => void {
  target = (target as RootEntries & { [key: symbol]: RootEntries })[Symbol.for('cordis.original')] ?? target
  let entry = registries.get(target)
  if (!entry) {
    const original = target.getAll
    const filters = new Set<EntryFilter>()
    const wrapped: RootEntries['getAll'] = function (this: RootEntries, scope) {
      let entries = original.call(this, scope)
      for (const apply of filters) entries = apply(scope, entries)
      return entries
    }
    entry = { original, wrapped, filters }
    registries.set(target, entry)
    target.getAll = wrapped
  }
  entry.filters.add(filter)
  const registration = entry
  return () => {
    registration.filters.delete(filter)
    if (registration.filters.size === 0 && target.getAll === registration.wrapped) {
      target.getAll = registration.original
      registries.delete(target)
    }
  }
}

/** One shared wrapper with removable listeners avoids stacking stale wrappers as
 * agent-scoped plugin instances are loaded and disposed in different orders. */
function filterResolvedTools(target: Resolver, filter: SelectionFilter): () => void {
  // Use the shared service identity, not a new Cordis facade per access.
  target = (target as Resolver & { [key: symbol]: Resolver })[Symbol.for('cordis.original')] ?? target
  let entry = resolvers.get(target)
  if (!entry) {
    const original = target.resolve
    const filters = new Set<SelectionFilter>()
    const wrapped: Resolver['resolve'] = async function (this: Resolver, context) {
      let selected = await original.call(this, context)
      for (const apply of filters) selected = apply(context, selected)
      return selected
    }
    entry = { original, wrapped, filters }
    resolvers.set(target, entry)
    target.resolve = wrapped
  }
  entry.filters.add(filter)
  const registration = entry
  return () => {
    registration.filters.delete(filter)
    if (registration.filters.size === 0 && target.resolve === registration.wrapped) {
      target.resolve = registration.original
      resolvers.delete(target)
    }
  }
}

function stringList(value: unknown, field: string): string[] {
  if (
    !Array.isArray(value)
    || value.length === 0
    || value.some((item) => typeof item !== 'string' || item.length === 0)
  ) {
    throw new TypeError(`${name}: ${field} must be a non-empty array of non-empty strings`)
  }
  return [...new Set(value as string[])]
}

function parsePromoteOn(value: unknown): string[] {
  if (value === undefined || value === 'either') return PROMOTE_EVENTS.either
  if (value === 'tool-call' || value === 'assistant-message') return PROMOTE_EVENTS[value]
  throw new TypeError(`${name}: promoteOn must be one of "tool-call", "assistant-message", "either"; got ${JSON.stringify(value)}`)
}

export function applyBootstrapFilter(ctx: Context, config: BootstrapConfig = {}): void {
  // Escape hatch for profiles where the plugin mounts at HOST scope (headless,
  // automation rigs): the promotion listener is scope-keyed to the mounting
  // context, so at host scope the first-turn filter never promotes and the
  // session stays pinned to [shell, read]. `HELMD_BOOTSTRAP=off` skips the
  // filter entirely — the full catalog is exposed from turn one.
  if ((process.env.HELMD_BOOTSTRAP ?? '').trim().toLowerCase() === 'off') return
  const commonTools = stringList(config.commonTools, 'commonTools')
  const shellTools = stringList(config.shellTools, 'shellTools')
  const promoteEvents = parsePromoteOn(config.promoteOn)

  const promoted = new Set<string>()
  let catalogGuardWarned = false
  const warnCatalogGuard = (message: string): void => {
    if (catalogGuardWarned) return
    catalogGuardWarned = true
    try {
      ;(ctx as { logger?: { warn(message: string): void } }).logger?.warn(message)
    } catch {
      // Logger unavailable — the guard exists only to avoid spamming.
    }
  }

  /**
   * Whether this agent has earned the full catalog: a subagent child, or a session that
   * already produced a promotion event. The memo needs a session identity — an
   * identity-less session must not promote every later session through one shared key.
   */
  const isPromoted = (agent: AgentLike | undefined): boolean => {
    if (agent === undefined || agent === null) return true
    const session: SessionLike | undefined = agent.session
    if (session === undefined || session === null) return true
    // Subagents keep their full catalog from their very first request.
    if ((session.header?.delegationDepth ?? 0) > 0) return true
    const id = session.id ?? agent.id
    if (id !== undefined && promoted.has(id)) return true
    const hit = hasEventType(sessionEvents(agent, name), promoteEvents)
    if (hit && id !== undefined) promoted.add(id)
    return hit
  }

  const applyBootstrap = (assembled: AssemblyLike): AssemblyLike => {
    const tools = Array.isArray(assembled.tools) ? assembled.tools : []
    const available = new Set(tools.map((tool) => tool.name))
    const selectedShells = shellTools.filter((toolName) => available.has(toolName))
    const missingCommon = commonTools.filter((toolName) => !available.has(toolName))
    if (selectedShells.length !== 1 || missingCommon.length > 0) {
      warnCatalogGuard(
        `${name}: expected exactly one bootstrap shell and every common tool; `
        + `shells=${JSON.stringify(selectedShells)}, missing=${JSON.stringify(missingCommon)} — `
        + 'bootstrap disabled, full catalog exposed',
      )
      return assembled
    }
    const bootstrap = new Set([...selectedShells, ...commonTools])
    return {
      ...assembled,
      tools: tools.filter((tool) => bootstrap.has(tool.name ?? '')),
    }
  }

  const ownedAgents = new WeakSet<AgentLike>()
  const host = ctx as unknown as {
    tools?: Partial<Resolver & RootEntries>
    on(name: string, callback: (payload: { agent?: AgentLike }) => void): void
  }
  host.on('agent/created', ({ agent }) => { if (agent) ownedAgents.add(agent) })
  const resolver = host.tools
  const retainCleanup = (cleanup: () => void): void => {
    if (typeof ctx.effect === 'function') ctx.effect(() => cleanup)
    else host.on('dispose', cleanup)
  }
  if (typeof resolver?.resolve === 'function') {
    const cleanup = filterResolvedTools(resolver as Resolver, ({ agent }, selection) => {
      if (!ownedAgents.has(agent) || isPromoted(agent)) return selection
      const visible = selection.view(agent)
      const selected = applyBootstrap({ tools: [...visible.keys()].map(name => ({ name })) })
      const allowed = new Set(selected.tools?.map(tool => tool.name))
      return Object.freeze({
        ...selection,
        view: (scope: unknown) => new Map([...selection.view(scope)].filter(([name]) => allowed.has(name))),
      })
    })
    retainCleanup(cleanup)
  } else if (typeof resolver?.getAll === 'function') {
    const cleanup = filterRootEntries(resolver as RootEntries, (scope, entries) => {
      if (scope === null || typeof scope !== 'object' || !ownedAgents.has(scope as AgentLike) || isPromoted(scope as AgentLike)) return entries
      // PTC roots expose their program entry, not the tools bound inside it.
      // Do not try to turn those bindings into directly callable declarations.
      if (entries.some(tool => tool.name === 'run_code')) return entries
      const selected = applyBootstrap({ tools: [...entries] })
      return selected.tools ?? entries
    })
    retainCleanup(cleanup)
  }

  registerAssemblyListener(ctx, {
    before(context) {
      if (context.agent) ownedAgents.add(context.agent)
    },
    // Downstream errors propagate untouched; only this filter's own logic is guarded.
    after(assembled, context) {
      try {
        if (isPromoted(context.agent) || !Array.isArray(assembled.tools)) return assembled
        return applyBootstrap(assembled)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        warnCatalogGuard(`${name}: bootstrap filter failed, exposing the full catalog: ${message}`)
        return assembled
      }
    },
  })
}
