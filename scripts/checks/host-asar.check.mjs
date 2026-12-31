// Subject: desktop (Electron) installs bundle the dsh tree inside
// resources/app.asar — older DeepSeek Harness builds at app.asar/dsh/…,
// DSH NEXT 2.0.23+ (dsh 0.2.2-rc.2+) flat at app.asar/node_modules/… — which
// no node_modules probe can see. This check pins:
//   1. the committed fixture archive (built with @electron/asar 4.3.1, the same
//      tool the product packs with) yields the newest captured desktop host
//      standard through the shipped zero-dependency reader, in BOTH layouts;
//   2. unreadable / wrong-shape / truncated archives read as null (probe falls
//      through instead of failing boot);
//   3. an `unpacked` entry is read from the app.asar.unpacked sibling;
//   4. end to end through the public health API: DSH_DESKTOP_APP_ASAR drives
//      locate + HOST_UPGRADED repair against the archived standard;
//   5. a packaged host anchors its own archive through process.execPath, so a
//      custom install root needs no locator override.
// Under Electron (RunAsNode) node:fs itself virtualizes every `.asar` path,
// so archive bytes are read through original-fs there; plain node keeps fs.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { distDir, distReady } from './artifacts.mjs'
import { createReporter, skip } from './reporter.mjs'
import { checkBoundedAsar } from './review-regressions.mjs'

// The committed archive fixture supplies the host; only the build is required,
// so a machine without an npm-global dsh still exercises this contract.
if (!distReady()) skip('host-asar', 'need packages/helmd/dist (run pnpm build)')

const report = createReporter('host-asar')
const here = dirname(fileURLToPath(import.meta.url))
const fixtures = join(here, 'fixtures')
const manifest = JSON.parse(readFileSync(join(fixtures, 'dsh-host-manifest.json'), 'utf8'))
const { readAsarEntry, evaluateHealth } = await import(pathToFileURL(join(distDir, 'health.js')).href)

/** Read real bytes of an archive file even under Electron's asar fs wrapper,
 *  which virtualizes every `.asar` path for reads AND writes. (fork) */
const rawFs = (() => {
  if (process.versions.electron !== undefined) {
    try {
      const ofs = process.getBuiltinModule('original-fs')
      if (ofs?.readFileSync && ofs?.writeFileSync) return ofs
    } catch { /* fall through */ }
  }
  return { readFileSync, writeFileSync }
})()
const archiveBytes = (path) => rawFs.readFileSync(path)

const archive = join(fixtures, 'desktop-app.asar')
const ENTRY = 'dsh/node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml'
// DSH NEXT 2.0.23+ packs the CLI package as the archive root (no dsh/ prefix).
const ENTRY_FLAT = 'node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml'
await checkBoundedAsar(report, readAsarEntry, archive, ENTRY)
const generator = await import(pathToFileURL(join(here, '..', 'gen-preset.mjs')).href)
await checkBoundedAsar(report, generator.readAsarEntry, archive, ENTRY)
const oldest = manifest.hosts[0]
// This archive is a captured desktop 0.2.2-rc.5 install. Newer npm hosts
// have their own published-standard fixtures in the manifest.
const newest = manifest.hosts.find((host) => host.version === '0.2.2-rc.5')
assert.ok(newest, 'the captured desktop version must remain in the manifest')

await report.check('the committed desktop archive yields the newest desktop host standard in both layouts', () => {
  // The archive bytes are immutable LF; the fixture is pinned eol=lf but a
  // hand-copied checkout could still carry CRLF, so compare content, not bytes.
  const norm = (t) => t.replace(/\r\n/g, '\n')
  const expected = readFileSync(join(fixtures, newest.standard.fixture), 'utf8')
  for (const entry of [ENTRY, ENTRY_FLAT]) {
    const text = readAsarEntry(archive, entry)
    assert.ok(text !== null, `the fixture archive must carry the host standard at ${entry}`)
    assert.equal(norm(text), norm(expected), `archive content at ${entry} must match the manifest standard`)
    assert.equal(createHash('sha256').update(norm(text), 'utf8').digest('hex'), newest.standard.sha256)
  }
})

await report.check('wrong-shape, foreign and truncated archives read as null', () => {
  assert.equal(readAsarEntry(archive, 'dsh/nope.yml'), null, 'a missing entry is null')
  assert.equal(readAsarEntry(join(fixtures, 'host-standard.patch.yml'), ENTRY), null, 'a yaml file is not an archive')
  const home = mkdtempSync(join(tmpdir(), 'helmd-asar-'))
  try {
    const cut = join(home, 'cut.asar')
    rawFs.writeFileSync(cut, archiveBytes(archive).slice(0, 40))
    assert.equal(readAsarEntry(cut, ENTRY), null, 'a truncated header is null')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

await report.check('an unpacked entry is read from the app.asar.unpacked sibling', () => {
  const home = mkdtempSync(join(tmpdir(), 'helmd-asar-'))
  try {
    // Hand-built minimal archive: the shipped reader ignores the pickled frame,
    // so the frame bytes are placeholders; what matters is the map and the flag.
    const json = JSON.stringify({ files: { 'a.txt': { size: 5, offset: '0', unpacked: true } } })
    const frame = Buffer.alloc(16)
    frame.writeUInt32LE(4, 0)
    frame.writeUInt32LE(Math.ceil((json.length + 8) / 4) * 4, 4)
    frame.writeUInt32LE(frame.readUInt32LE(4) - 4, 8)
    frame.writeUInt32LE(json.length, 12)
    const arc = join(home, 'x.asar')
    rawFs.writeFileSync(arc, Buffer.concat([frame, Buffer.from(json)]))
    mkdirSync(join(home, 'x.asar.unpacked'), { recursive: true })
    rawFs.writeFileSync(join(home, 'x.asar.unpacked', 'a.txt'), 'hello', 'utf8')
    assert.equal(readAsarEntry(arc, 'a.txt'), 'hello')
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

// End to end through the public surface: an artifact generated for the oldest
// in-interval host, repaired against the archived newest standard.
const home = mkdtempSync(join(tmpdir(), 'helmd-asar-'))
const saved = { ...process.env }
try {
  const patchPath = join(home, 'preset.generated.patch.yml')
  execFileSync(process.execPath, [join(here, '..', 'gen-preset.mjs'), '--out', join(home, 'old')], {
    encoding: 'utf8',
    env: { ...process.env, DSH_HOST_STANDARD_YML: join(fixtures, oldest.standard.fixture) },
  })
  writeFileSync(patchPath, readFileSync(join(home, 'old', 'preset.generated.patch.yml'), 'utf8'), 'utf8')
  // A preset generated for the archived newest fixture, independent of the
  // shipped snapshot (which targets whichever host built the package).
  const matchedPreset = join(home, 'matched-newest.patch.yml')
  execFileSync(process.execPath, [join(here, '..', 'gen-preset.mjs'), '--out', matchedPreset], {
    encoding: 'utf8',
    env: {
      ...process.env,
      DSH_HOST_STANDARD_YML: join(fixtures, newest.standard.fixture),
      DSH_HOST_VERSION: newest.version,
      DSH_DESKTOP_APP_ASAR: '',
    },
  })

  process.env.DSH_DESKTOP_APP_ASAR = archive
  delete process.env.DSH_HOST_STANDARD_YML
  process.env.HELMD_PRESET_PATCH = patchPath
  delete process.env.HELMD_AUTO_HEAL

  await report.check('a pinned desktop archive drives locate + repair end to end', () => {
    const base = evaluateHealth()
    // Newest layout first: the flat DSH NEXT entry wins over the legacy dsh/ one.
    assert.equal(base.hostPath, `${archive}!${ENTRY_FLAT}`, 'the located host must display as archive!entry')
    assert.equal(base.hostFingerprint, newest.standard.sha256.slice(0, 12))
    assert.match(base.autoHeal, /^healed \(HOST_UPGRADED → OK\)/, `unexpected verdict: ${base.autoHeal}`)
    const healed = readFileSync(patchPath, 'utf8')
    assert.match(healed, new RegExp(`^# gen-preset: host=${newest.standard.sha256}`), 'the repair must anchor the archived host')
    // The team rows were removed with the team feature; a repaired artifact must
    // carry none of the Agent Teams specifiers, pre- or post-rename.
    assert.doesNotMatch(healed, /dsh-experimental-tool-agent-team/, 'the repair must not keep the pre-rename team package name')
    assert.doesNotMatch(healed, /dsh-tool-agent-team/, 'the repair must not re-add the renamed team package either')
  })

  // A desktop install in a custom root (D:\…, portable) matches none of the
  // per-OS defaults and none of the PATH prefixes, yet the host that loads the
  // plugin IS the packaged binary beside its own resources/app.asar. Pin that
  // self-anchor end to end: the shipped artifact must read OK against it.
  await report.check('the running executable anchors its own resources/app.asar', () => {
    const anchor = join(home, 'anchor')
    const resources = join(anchor, 'resources')
    mkdirSync(resources, { recursive: true })
    // Real bytes: under Electron copyFileSync reads the VIRTUAL archive dir and
    // fails with ENOENT, so read through original-fs and write the raw image.
    rawFs.writeFileSync(join(resources, 'app.asar'), archiveBytes(archive))
    const presetProbe = join(anchor, 'preset.patch.yml')
    copyFileSync(matchedPreset, presetProbe)
    const probe = join(anchor, 'probe.mjs')
    writeFileSync(probe, [
      "import { pathToFileURL } from 'node:url'",
      `Object.defineProperty(process, 'execPath', { value: ${JSON.stringify(join(anchor, 'DeepSeek Harness.exe'))} })`,
      `const health = await import(pathToFileURL(${JSON.stringify(join(distDir, 'health.js'))}).href)`,
      'const verdict = health.evaluateHealth()',
      'process.stdout.write(JSON.stringify({ status: verdict.status, hostPath: verdict.hostPath }))',
      '',
    ].join('\n'), 'utf8')
    const stdout = execFileSync(process.execPath, [probe], {
      encoding: 'utf8',
      // Clear every locator override so only the executable anchor can match.
      env: { ...process.env, PATH: '', DSH_DESKTOP_APP_ASAR: '', DSH_HOST_STANDARD_YML: '', HELMD_PRESET_PATCH: presetProbe },
    })
    const parsed = JSON.parse(stdout)
    assert.equal(parsed.hostPath, `${join(resources, 'app.asar')}!${ENTRY_FLAT}`,
      'process.execPath must anchor <exe dir>/resources/app.asar')
    assert.equal(parsed.status, 'OK', 'the shipped artifact must match the self-anchored host')
  })

  // Electron's fs layer serves .asar contents as a virtual directory and makes
  // the archive path itself unreadable. Node cannot reproduce that with a real
  // asar file, so a directory named *.asar stands in: raw reads throw EISDIR,
  // only the virtual entry path resolves. This is the shape that failed under
  // the desktop host while plain-Node checks stayed green.
  await report.check('an Electron-style directory archive is read through its virtual path', () => {
    const fake = join(home, 'electron-app.asar')
    const target = join(fake, ...ENTRY.split('/'))
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(fixtures, newest.standard.fixture), target)
    assert.equal(readAsarEntry(fake, ENTRY), readFileSync(target, 'utf8'))
    const out = join(home, 'electron-gen')
    execFileSync(process.execPath, [join(here, '..', 'gen-preset.mjs'), '--out', out], {
      encoding: 'utf8',
      env: { ...process.env, DSH_DESKTOP_APP_ASAR: fake, DSH_HOST_STANDARD_YML: '', HELMD_PRESET_PATCH: '' },
    })
    const generated = readFileSync(join(out, 'preset.generated.patch.yml'), 'utf8')
    assert.match(generated, new RegExp(`^# gen-preset: host=${newest.standard.sha256}`))
  })

  // CLI-launched hosts (npm-flat and pnpm's virtual store) name the running
  // dsh entry in process.argv[1]; the sibling dsh-web-app package must be found
  // without env overrides so an isolated install self-heals on boot. A CLI host
  // also prefers its own sibling standard over an installed desktop archive
  // (the desktop app is unrelated to the host that actually loads the plugin).
  await report.check('a CLI-launched host prefers its sibling standard over an available desktop (flat and pnpm layouts)', () => {
    const presetProbe = join(home, 'cli-preset.patch.yml')
    const fixture = join(fixtures, newest.standard.fixture)
    // Start from a preset generated for the OLD host, so the CLI sibling
    // standard drives a real HOST_UPGRADED repair and the located path must be
    // handed to the heal child (argv-only layout, no global dsh on PATH).
    copyFileSync(join(home, 'old', 'preset.generated.patch.yml'), presetProbe)
    const priorArgv = process.argv[1]
    process.env.PATH = ''
    process.env.DSH_HOST_STANDARD_YML = ''
    process.env.DSH_DESKTOP_APP_ASAR = archive
    process.env.HELMD_PRESET_PATCH = presetProbe
    delete process.env.HELMD_AUTO_HEAL
    try {
      const flatRoot = join(home, 'flat')
      const flatPkg = join(flatRoot, 'node_modules', '@deepseek-ai', 'dsh')
      const flatEntry = join(flatPkg, 'lib', 'bin.js')
      const flatHost = join(flatRoot, 'node_modules', '@deepseek-ai', 'dsh-web-app', 'presets', 'standard.patch.yml')
      mkdirSync(dirname(flatEntry), { recursive: true })
      mkdirSync(dirname(flatHost), { recursive: true })
      writeFileSync(flatEntry, '', 'utf8')
      copyFileSync(fixture, flatHost)
      const storeRoot = join(home, 'pnpm', 'store', '.pnpm', '@deepseek-ai+dsh@0.3.0-rc.3_hash', 'node_modules')
      const storePkg = join(storeRoot, '@deepseek-ai', 'dsh')
      const storeEntry = join(storePkg, 'lib', 'bin.js')
      const storeHost = join(storeRoot, '@deepseek-ai', 'dsh-web-app', 'presets', 'standard.patch.yml')
      mkdirSync(dirname(storeEntry), { recursive: true })
      mkdirSync(dirname(storeHost), { recursive: true })
      writeFileSync(storeEntry, '', 'utf8')
      copyFileSync(fixture, storeHost)
      const linkedScope = join(home, 'pnpm', 'node_modules', '@deepseek-ai')
      mkdirSync(linkedScope, { recursive: true })
      symlinkSync(storePkg, join(linkedScope, 'dsh'), 'dir')
      // A plain CLI host runs on the Node runtime (not the desktop Electron
      // wrapper), whose self-anchored resourcesPath would otherwise win first.
      const probe = join(home, 'cli-probe.mjs')
      writeFileSync(probe, [
        "import { pathToFileURL } from 'node:url'",
        "Object.defineProperty(process, 'platform', { value: 'linux' })",
        "delete process.resourcesPath",
        "delete process.versions.electron",
        "const args = process.argv.slice(2)",
        `Object.defineProperty(process, 'argv', { value: [process.execPath, args[0]] })`,
        `const health = await import(pathToFileURL(${JSON.stringify(join(distDir, 'health.js'))}).href)`,
        'const verdict = health.evaluateHealth()',
        'process.stdout.write(JSON.stringify({ status: verdict.status, hostPath: verdict.hostPath, autoHeal: verdict.autoHeal }))',
        '',
      ].join('\n'), 'utf8')
      const run = (entry) => JSON.parse(execFileSync(process.execPath, [probe, entry], {
        encoding: 'utf8',
        env: { ...process.env, PATH: '', DSH_HOST_STANDARD_YML: '', HELMD_PRESET_PATCH: presetProbe, HELMD_AUTO_HEAL: '' },
      }))
      const flat = run(flatEntry)
      assert.equal(flat.hostPath, realpathSync(flatHost), 'flat npm layout must resolve the realpath sibling dsh-web-app standard')
      assert.equal(flat.status, 'OK', `flat layout host must match the regenerated preset, got ${flat.status}`)
      assert.match(flat.autoHeal, /^healed \(HOST_UPGRADED → OK\)/, 'auto-heal must pass the located host to its child')
      const pnpm = run(join(linkedScope, 'dsh', 'lib', 'bin.js'))
      assert.equal(pnpm.hostPath, realpathSync(storeHost), 'pnpm layout must resolve the realpath sibling standard')
      assert.equal(pnpm.status, 'OK', `pnpm layout host must match the regenerated preset, got ${pnpm.status}`)

      // Fork regression: start from an old-host preset so the CLI sibling
      // standard drives an actual HOST_UPGRADED repair, and the located path
      // is handed to the heal child (argv-only layout).
      copyFileSync(join(home, 'old', 'preset.generated.patch.yml'), presetProbe)
      const healed = run(flatEntry)
      assert.equal(healed.hostPath, realpathSync(flatHost))
      assert.equal(healed.status, 'OK', `flat layout host must heal to OK, got ${healed.status}`)
      assert.match(healed.autoHeal, /^healed \(HOST_UPGRADED → OK\)/, 'auto-heal must pass the located host to its child')
    } finally {
      process.argv[1] = priorArgv
    }
  })
} finally {
  for (const key of ['DSH_DESKTOP_APP_ASAR', 'DSH_HOST_STANDARD_YML', 'HELMD_PRESET_PATCH', 'HELMD_AUTO_HEAL']) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  rmSync(home, { recursive: true, force: true })
}

report.finish()
