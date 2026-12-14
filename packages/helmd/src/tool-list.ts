// Current hosts enumerate selected root entries; legacy hosts expose schemas.
export function toolNames(registry: unknown, scope?: unknown): string[] {
  const tools = registry as {
    getAll?: (scope?: unknown) => readonly { name: string }[]
    schemas?: () => readonly { name: string }[]
  } | undefined
  if (typeof tools?.getAll === 'function') return tools.getAll(scope).map(tool => tool.name)
  if (typeof tools?.schemas === 'function') return tools.schemas().map(tool => tool.name)
  throw new Error('host tool enumeration is unavailable')
}
