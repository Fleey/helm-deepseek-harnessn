// Mount real Host services without a profile, filesystem persistence or model.
import { pathToFileURL } from 'node:url'

export async function mountHostHarness(ctx, hostRequire, promptConfig = {}) {
  const load = name => import(pathToFileURL(hostRequire.resolve(name)).href)
  const { SessionDataService, ArraySessionData } = await load('@deepseek-ai/dsh-session-data')
  const { checkSessionLog, buildSessionHeader } = await load('@deepseek-ai/dsh-session')
  const { SessionStore } = await load('@deepseek-ai/dsh-session-store')
  const { SessionProjectionRegistry } = await load('@deepseek-ai/dsh-session-projection')
  const { SystemPrompt } = await load('@deepseek-ai/dsh-system-prompt')
  const fibers = []
  const stateMap = typeof SessionDataService.prototype.register === 'function'
  class MemorySessionData extends SessionDataService {
    async createData(header, options) {
      return new ArraySessionData(checkSessionLog(header.id, header, options.seed ?? [], options.inheritedEventCount ?? 0, 'create'), this)
    }
    async open() { throw new Error('this harness has no persisted Sessions') }
  }
  try {
    if (stateMap) {
      for (const Plugin of [MemorySessionData, SessionStore, SessionProjectionRegistry]) {
        const fiber = ctx.plugin(Plugin)
        fibers.push(fiber)
        await fiber
      }
      const fiber = ctx.plugin(SystemPrompt, { includeHarnessIdentity: false, includeRuntimeContext: false, ...promptConfig })
      fibers.push(fiber)
      await fiber
    } else {
      // The alpha.4 generation predates service-bound ArraySessionData and used
      // a direct registry in these checks. Supply volatile string Config too.
      new SystemPrompt(ctx, { includeHarnessIdentity: false, includeRuntimeContext: false, personaPrefix: { get: () => '' }, personaSuffix: { get: () => '' }, ...promptConfig })
    }
  } catch (error) {
    for (const fiber of fibers.toReversed()) await fiber.dispose()
    throw error
  }
  return {
    prompt: ctx.systemPrompt,
    dataFor(id) {
      const log = checkSessionLog(id, buildSessionHeader(id), [], 0, 'create')
      return new ArraySessionData(log, stateMap ? ctx.sessionData : undefined)
    },
    async dispose() { for (const fiber of fibers.toReversed()) await fiber.dispose() },
  }
}
