#!/usr/bin/env node
// Package the already sealed Git-install entry without development/build scripts.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const destination = resolve(process.argv[2] ?? join(root, 'dist-tgz'))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const filename = `${pkg.name}-${pkg.version}.tgz`
if (existsSync(join(destination, filename))) throw new Error(`Refusing to overwrite ${filename}`)
const pnpm = process.env.npm_execpath
if (!pnpm || !existsSync(pnpm)) throw new Error('Run through pnpm: pnpm run pack:root -- <output-directory>')
const stage = mkdtempSync(join(tmpdir(), 'helmd-root-pack-'))
const files = ['client.js', 'cordis.patch.yml', 'preset.generated.patch.yml', 'payload.dat', 'references.dat', 'presets/preset.yml', 'presets/profiles.dat', 'dist/health.js', 'dist/health.d.ts', 'dist/index.js', 'dist/index.d.ts', 'README.md', 'README.en.md', 'LICENSE']
try {
  for (const entry of ['dist/health.js', 'dist/index.js']) {
    if (!readFileSync(join(root, entry), 'utf8').includes('Sealed entry stub')) throw new Error(`${entry} is not sealed`)
  }
  for (const file of files) {
    const target = join(stage, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(root, file), target)
  }
  // The tarball is a runtime artifact; every required script is sealed in payload.
  delete pkg.scripts
  delete pkg.devDependencies
  delete pkg.packageManager
  writeFileSync(join(stage, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
  mkdirSync(destination, { recursive: true })
  // npm_execpath may name pnpm.cjs or the standalone @pnpm/exe binary.
  const packArgs = ['pack', '--pack-destination', destination]
  const script = /\.(?:c|m)?js$/i.test(pnpm)
  execFileSync(script ? process.execPath : pnpm, script ? [pnpm, ...packArgs] : packArgs, { cwd: stage, stdio: 'inherit' })
} finally {
  if (dirname(stage) !== tmpdir() || !stage.startsWith(join(tmpdir(), 'helmd-root-pack-'))) throw new Error('Invalid owned staging directory')
  rmSync(stage, { recursive: true, force: true })
}
