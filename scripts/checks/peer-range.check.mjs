// Subject: the plugin's peer ranges must admit every published dsh host in the
// supported hosts through 0.4.0-rc.2 (plus the fork's verified desktop host
// interval) — under BOTH semver semantics, because the host's compatibility
// verdict (dsh-app-boot's evaluatePluginCompatibility) could not be read
// locally: node-semver's default refuses a prerelease unless a comparator
// shares its [major,minor,patch] tuple, so a range that merely looks broad
// can still reject 0.2.1-* or 0.2.2-* prereleases. The manifest
// (fixtures/dsh-host-manifest.json) is the source of truth for which versions
// exist and which cordis/schemastery versions a host tree can carry (pin
// floor = historical install, resolved = today's max-satisfying build).
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import semver from 'semver'
import { repoRoot } from './artifacts.mjs'
import { createReporter } from './reporter.mjs'

const report = createReporter('peer-range')
const manifest = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'dsh-host-manifest.json'), 'utf8'))
const pkg = JSON.parse(readFileSync(join(repoRoot, 'packages', 'helmd', 'package.json'), 'utf8'))
const rootPkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'))

const SEMANTICS = [
  ['plain node-semver', false],
  ['includePrerelease', true],
]

await report.check('Git-install root and workspace package share version, peers and DSH requirements', () => {
  assert.equal(rootPkg.version, pkg.version)
  assert.deepEqual(rootPkg.peerDependencies, pkg.peerDependencies)
  assert.equal(rootPkg.engines.dsh, pkg.engines.dsh)
  assert.deepEqual(rootPkg.files, pkg.files, 'root tarball must use the same sealed distribution allowlist')
  assert.equal(pkg.engines.dsh, pkg.peerDependencies['@deepseek-ai/dsh-settings'])
})

await report.check('current desktop DSH alpha.4 and its prerelease dependencies are explicitly admitted', () => {
  for (const plugin of [rootPkg, pkg]) {
    for (const [label, includePrerelease] of SEMANTICS) {
      for (const range of [plugin.engines.dsh, plugin.peerDependencies['@deepseek-ai/dsh-settings'], plugin.peerDependencies['@deepseek-ai/dsh-tools']]) {
        assert.ok(semver.satisfies('0.2.3-alpha.4', range, { includePrerelease }), label + ': ' + range)
      }
      assert.ok(semver.satisfies('4.2.0-alpha.3', plugin.peerDependencies['@deepseek-ai/cordis'], { includePrerelease }))
      assert.ok(semver.satisfies('3.20.0-alpha.3', plugin.peerDependencies['@deepseek-ai/schemastery'], { includePrerelease }))
    }
  }
})

await report.check('DSH 0.3.0-rc.1/.2/.3 and their Cordis/Schemastery dependencies are admitted', () => {
  for (const plugin of [rootPkg, pkg]) {
    for (const [label, includePrerelease] of SEMANTICS) {
      for (const range of [plugin.engines.dsh, plugin.peerDependencies['@deepseek-ai/dsh-settings'], plugin.peerDependencies['@deepseek-ai/dsh-tools']]) {
        for (const version of ['0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3']) {
          assert.ok(semver.satisfies(version, range, { includePrerelease }), `${version} ${label}: ${range}`)
        }
      }
      for (const version of ['4.2.0', '4.2.1', '3.20.0', '3.20.1']) {
        assert.ok(semver.satisfies(version, plugin.peerDependencies[version.startsWith('4.') ? '@deepseek-ai/cordis' : '@deepseek-ai/schemastery'], { includePrerelease }))
      }
    }
  }
})

if (process.versions.electron && process.env.DSH_INSTALL_DIR) {
  await report.check('running DSH compatibility evaluator accepts both entry packages without exemptions', async () => {
    const requireHost = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
    const { evaluatePluginCompatibility, getDshRuntimeVersion } = await import(pathToFileURL(requireHost.resolve('@deepseek-ai/dsh-app-boot')).href)
    const runtime = getDshRuntimeVersion()
    assert.ok(['0.2.3-alpha.4', '0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3', '0.4.0-rc.1', '0.4.0-rc.2'].includes(runtime), `run this check with a verified desktop runtime, got ${runtime}`)
    for (const plugin of [rootPkg, pkg]) assert.equal(evaluatePluginCompatibility(plugin), undefined)
    const stale = { ...rootPkg, engines: { node: rootPkg.engines.node }, peerDependencies: { '@deepseek-ai/dsh-tools': '>=0.2.0-rc.1 <0.2.3-0' } }
    assert.ok(evaluatePluginCompatibility(stale)?.exempted === false, 'original refusal must still reproduce')
    if (runtime === '0.3.0-rc.3') {
      const fork4 = { ...rootPkg, engines: { ...rootPkg.engines, dsh: '>=0.2.3-alpha.4 <0.2.3-alpha.5 || 0.3.0-rc.1 || 0.3.0-rc.2' } }
      assert.ok(evaluatePluginCompatibility(fork4)?.exempted === false, 'fork.4 must remain incompatible with rc.3')
    }
    if (runtime === '0.4.0-rc.1' || runtime === '0.4.0-rc.2') {
      const base = '>=0.1.5-rc.1 <0.2.0-0 || >=0.2.0-rc.1 <0.2.1-0 || >=0.2.1-alpha.1 <0.2.2-0 || >=0.2.2-alpha.2 <0.2.3-0 || >=0.2.3-alpha.1 <0.2.4-0 || >=0.3.0-alpha.1 <0.3.1-0'
      const old = { ...rootPkg, engines: { ...rootPkg.engines, dsh: base } }
      assert.ok(evaluatePluginCompatibility(old)?.exempted === false, `the pre-0.4 fork range must remain incompatible with ${runtime}`)
      const alphaOnly = { ...rootPkg, engines: { ...rootPkg.engines, dsh: base + ' || 0.4.0-alpha.1' } }
      assert.ok(evaluatePluginCompatibility(alphaOnly)?.exempted === false, `alpha.1-only admission must not cover ${runtime}`)
      if (runtime === '0.4.0-rc.2') {
        const fork2 = { ...rootPkg, engines: { ...rootPkg.engines, dsh: base + ' || 0.4.0-alpha.1 || 0.4.0-rc.1' } }
        assert.ok(evaluatePluginCompatibility(fork2)?.exempted === false, 'the 0.7.5-fork.2 range must remain incompatible with rc.2')
      }
    }
  })
} else {
  console.log('  SKIP running DSH compatibility evaluator (requires Electron RunAsNode and DSH_INSTALL_DIR)')
}

await report.check('every in-interval host version is admitted by the dsh-settings / dsh-tools peers under both semantics', () => {
  const problems = []
  for (const host of manifest.hosts) {
    for (const name of ['@deepseek-ai/dsh-settings', '@deepseek-ai/dsh-tools']) {
      const range = pkg.peerDependencies[name]
      const version = host.siblings[name]
      for (const [label, loose] of SEMANTICS) {
        if (!semver.satisfies(version, range, { includePrerelease: loose })) {
          problems.push(`${name}@${version} (host ${host.version}) rejected under ${label}: ${range}`)
        }
      }
    }
  }
  assert.equal(problems.join('\n'), '', `${problems.length} admission gap(s)`)
})

await report.check('cordis / schemastery peers admit every version a host tree can carry, under both semantics', () => {
  const problems = []
  for (const host of manifest.hosts) {
    for (const [field, name] of [['cordis', '@deepseek-ai/cordis'], ['schemastery', '@deepseek-ai/schemastery']]) {
      const range = pkg.peerDependencies[name]
      for (const version of [host[field].floor, host[field].resolved]) {
        for (const [label, loose] of SEMANTICS) {
          if (!semver.satisfies(version, range, { includePrerelease: loose })) {
            problems.push(`${name}@${version} (pin ${host[field].pin}, host ${host.version}) rejected under ${label}: ${range}`)
          }
        }
      }
    }
  }
  assert.equal(problems.join('\n'), '', `${problems.length} admission gap(s)`)
})

await report.check('DSH 0.4.0-alpha.1 / 0.4.0-rc.1 / 0.4.0-rc.2 and their Cordis/Schemastery dependencies are admitted', () => {
  for (const plugin of [rootPkg, pkg]) {
    for (const [label, includePrerelease] of SEMANTICS) {
      for (const range of [plugin.engines.dsh, plugin.peerDependencies['@deepseek-ai/dsh-settings'], plugin.peerDependencies['@deepseek-ai/dsh-tools']]) {
        for (const version of ['0.4.0-alpha.1', '0.4.0-rc.1', '0.4.0-rc.2']) {
          assert.ok(semver.satisfies(version, range, { includePrerelease }), `${version} ${label}: ${range}`)
        }
      }
      for (const [name, version] of [['@deepseek-ai/cordis', '4.2.2-alpha.3'], ['@deepseek-ai/cordis', '4.3.0'], ['@deepseek-ai/schemastery', '3.20.2-alpha.3'], ['@deepseek-ai/schemastery', '3.21.0']]) {
        assert.ok(semver.satisfies(version, plugin.peerDependencies[name], { includePrerelease }), `${name}@${version} ${label}: ${plugin.peerDependencies[name]}`)
      }
    }
  }
})

await report.check('versions beyond the interval stay excluded under both semantics', () => {
  const range = pkg.peerDependencies['@deepseek-ai/dsh-settings']
  for (const version of ['0.2.4-alpha.1', '0.2.4', '0.3.1-alpha.1', '0.3.1', '0.4.0-alpha.2', '0.4.0-rc.3', '0.4.0', '0.4.1-alpha.1', '0.5.0-alpha.1']) {
    for (const [label, loose] of SEMANTICS) {
      assert.equal(semver.satisfies(version, range, { includePrerelease: loose }), false,
        `${version} must not be admitted under ${label}: ${range}`)
    }
  }
})

await report.check('newer host standards are sourced from published bytes and have distinct fingerprints', () => {
  const newer = manifest.hosts.filter((host) => host.version.startsWith('0.2.3-alpha.') || host.version.startsWith('0.3.0-') || host.version === '0.4.0-alpha.1' || host.version === '0.4.0-rc.1' || host.version === '0.4.0-rc.2')
  assert.deepEqual(newer.map((host) => host.version), [
    '0.2.3-alpha.1', '0.2.3-alpha.2', '0.2.3-alpha.3', '0.2.3-alpha.4',
    '0.3.0-alpha.1', '0.3.0-rc.1', '0.3.0-rc.2',
    '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5', '0.4.0-alpha.1', '0.4.0-rc.1', '0.4.0-rc.2',
  ])
  for (const host of newer) {
    const text = readFileSync(join(import.meta.dirname, 'fixtures', host.standard.fixture), 'utf8')
    assert.equal(createHash('sha256').update(text).digest('hex'), host.standard.sha256)
  }
  assert.notEqual(newer[1].standard.sha256, manifest.hosts.find((host) => host.version === '0.2.2-rc.5').standard.sha256)
  assert.notEqual(newer.at(-1).standard.sha256, newer[1].standard.sha256,
    'the 0.3.0 standard must differ from the last 0.2.3-alpha standard')
})

await report.check('devDependencies mirror the peer ranges', () => {
  for (const name of ['@deepseek-ai/cordis', '@deepseek-ai/dsh-settings', '@deepseek-ai/dsh-tools', '@deepseek-ai/schemastery']) {
    assert.equal(pkg.devDependencies[name], pkg.peerDependencies[name],
      `${name} dev range drifted from peer range`)
  }
})

report.finish()
