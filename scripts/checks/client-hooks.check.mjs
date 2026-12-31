// Subject: the header capsule must declare every React hook before it can
// return early. The preset projection resolves asynchronously, so a capsule
// that returns null while `preset` is undefined and later renders with more
// hooks crashes React with "Rendered more hooks than during the previous
// render" (React error #300) and takes the workbench entry down with it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { repoRoot } from './artifacts.mjs'
import { createReporter } from './reporter.mjs'
import { checkClientPolling } from './client-polling.mjs'
import { checkClientInteractions } from './client-interactions.mjs'

const source = readFileSync(join(repoRoot, 'packages', 'helmd', 'client.js'), 'utf8')
const report = createReporter('client-hooks')

const start = source.indexOf('function HelmdPresetCapsuleButton(props)')
const end = source.indexOf('// Keep the official agent-preset label', start)
assert.ok(start >= 0, 'HelmdPresetCapsuleButton must exist')
assert.ok(end > start, 'the capsule boundary must be locatable')
const body = source.slice(start, end)

await report.check('the capsule declares every React hook before its early returns', () => {
  const hooks = [...body.matchAll(/React\.(?:useState|useRef|useEffect|useMemo|useCallback|useLayoutEffect)\s*\(/g)]
  const firstReturn = body.search(/\breturn\s+null\b/)
  assert.ok(hooks.length >= 5, `expected at least five hook calls, found ${hooks.length}`)
  assert.ok(firstReturn > 0, 'the capsule must keep its preset guard')
  for (const hook of hooks) {
    assert.ok(hook.index < firstReturn, `${hook[0]} at offset ${hook.index} must precede the first conditional return at offset ${firstReturn}`)
  }
})

await report.check('CaseTab keeps the same hooks when a session binds or closes a case', () => {
  const start = source.indexOf('function CaseTab(props)')
  const end = source.indexOf('function ToolsTab(props)', start)
  assert.ok(start >= 0 && end > start, 'CaseTab boundaries must be locatable')
  const body = source.slice(start, end)
  const guard = body.indexOf('if (!cd || !cd.active)')
  const hooks = [...body.matchAll(/React\.(?:useState|useRef|useEffect|useMemo|useCallback|useLayoutEffect)\s*\(/g)]
  assert.equal(hooks.length, 4)
  for (const hook of hooks) assert.ok(hook.index < guard, `${hook[0]} must run before the inactive-case guard`)
})

// Upstream v0.7.5 dropped the module counter `helmdMarkSeq` while HelmdMark
// still incremented it: the header capsule and the sidebar tab title crashed
// with ReferenceError and their slots abdicated (menu gone after restart).
// Render the real HelmdMark with a recording React so a missing declaration or
// a non-unique SVG mask id fails here instead of in the running renderer.
await report.check('HelmdMark renders a unique SVG mask id without depending on an undeclared counter', async () => {
  const vm = await import('node:vm')
  const sourceModule = readFileSync(join(repoRoot, 'packages', 'helmd', 'client.js'), 'utf8')
  const factories = new Map()
  let renderMark
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useMemo: (fn) => fn(),
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load: ({ id, factory }) => factories.set(id, factory),
        require: (id) => factories.get(id)?.(() => React),
      },
    },
    console,
    capture: (fn) => { renderMark = fn },
  }
  vm.runInNewContext(sourceModule.replace('exports.apply = function apply(ctx) {', 'exports.apply = function apply(ctx) { capture(HelmdMark);'), context)
  const plugin = context.window.__ModuleLoader__.require('@adwmc/helm-d')
  assert.throws(() => plugin.apply({}), (error) => !/helmdMarkSeq/.test(String(error?.message)), 'the bundle must not throw ReferenceError while applying')
  assert.equal(typeof renderMark, 'function', 'HelmdMark must be reachable from apply()')
  const tree = renderMark({ height: 14 })
  const ids = [...JSON.stringify(tree).matchAll(/helmd-mark-crack-(\d+)/g)].map((match) => match[0])
  assert.ok(ids.length >= 1, 'the mark must render a mask id')
  const second = renderMark({ height: 14 })
  const ids2 = [...JSON.stringify(second).matchAll(/helmd-mark-crack-(\d+)/g)].map((match) => match[0])
  assert.notEqual(ids[0], ids2[0], 'each mounted mark needs its own mask id')
})

await checkClientPolling(report, source)
await checkClientInteractions(report, source)
report.finish()
