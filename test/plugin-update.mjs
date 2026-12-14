/**
 * Self-update regression test. No network or real DSH profile is touched:
 * registry behaviour is stubbed and the local-link path uses a tiny temp Git
 * repository plus a local bare "remote".
 *
 * Run: ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/plugin-update.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { runGit, PluginUpdater } from '../lib/plugin-update.js'

const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'games-rea-plugin-update-'))
const remote = path.join(root, 'remote.git')
const work = path.join(root, 'work')
const other = path.join(root, 'other')
async function git(args, cwd, allowError = false) {
  const result = await runGit(args, { cwd: cwd ?? root, timeoutMs: 30000 })
  if (result.code !== 0 && !allowError) throw new Error(`git ${args.join(' ')}: ${result.stderr || result.stdout}`)
  return result
}
const pkg = version => JSON.stringify({ name: 'games-rea', version }, null, 2) + '\n'

try {
  // A local Git checkout tracks a bare remote whose main has a newer version.
  await git(['init', '--bare', '--initial-branch=main', remote])
  await git(['init', '--initial-branch=main', work])
  await fsp.writeFile(path.join(work, 'package.json'), pkg('0.1.0'))
  await git(['add', 'package.json'], work)
  await git(['-c', 'user.name=Games REA Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'v0.1.0'], work)
  await git(['remote', 'add', 'origin', remote], work)
  await git(['push', '-u', 'origin', 'main'], work)
  await git(['symbolic-ref', 'HEAD', 'refs/heads/main'], remote)

  await git(['clone', remote, other], root)
  await fsp.writeFile(path.join(other, 'package.json'), pkg('0.2.0'))
  await git(['add', 'package.json'], other)
  await git(['-c', 'user.name=Games REA Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'v0.2.0'], other)
  await git(['push', 'origin', 'main'], other)

  const calls = []
  const pmLink = {
    listBundles: async () => [{
      name: 'games-rea', version: '0.1.0', source: `link:${work}`,
      rows: [{ moduleName: 'games-rea', entryId: 'include:games-rea' }],
    }],
    setPluginEnabled: async (id, enabled) => { calls.push(['setPluginEnabled', id, enabled]); return { changed: false, application: 'applied' } },
  }
  const live = new PluginUpdater({
    pluginRoot: work, pluginVersion: '0.1.0', getPluginManager: () => pmLink,
  })
  let checked = await live.check()
  assert.equal(checked.kind, 'git-link')
  assert.equal(checked.hasUpdate, true)
  assert.equal(checked.canInstall, true)
  assert.equal(checked.latestVersion, '0.2.0')
  assert.equal(checked.latestCommit, (await git(['rev-parse', 'origin/main'], work)).stdout.trim().slice(0, 12))

  // Dirty worktrees may be detected but must not be overwritten.
  await fsp.appendFile(path.join(work, 'package.json'), '\n')
  checked = await live.check()
  assert.equal(checked.dirty, true)
  assert.equal(checked.canInstall, false)
  await assert.rejects(() => live.install(), /未提交修改/)
  assert.equal(JSON.parse(await fsp.readFile(path.join(work, 'package.json'), 'utf8')).version, '0.1.0')
  await git(['restore', 'package.json'], work)

  const installed = await live.install()
  assert.equal(installed.updated, true)
  assert.equal(installed.currentVersion, '0.2.0')
  assert.equal(installed.needsReload, true)
  assert.equal(installed.entryId, 'include:games-rea')
  assert.equal(JSON.parse(await fsp.readFile(path.join(work, 'package.json'), 'utf8')).version, '0.2.0')
  assert.equal(calls.length, 0, 'the API handler, not the updater, schedules recomposition after the response')

  const cleanAgain = new PluginUpdater({ pluginRoot: work, pluginVersion: '0.2.0', getPluginManager: () => pmLink })
  checked = await cleanAgain.check()
  assert.equal(checked.hasUpdate, false)

  // A registry-managed installation delegates the whole replacement to DSH's
  // pluginManager (which handles rollback and HMR).
  const registryCalls = []
  const pmRegistry = {
    listBundles: async () => [{ name: 'games-rea', version: '0.1.0', update: 'registry', source: '0.1.0', rows: [] }],
    listVersions: async () => ({
      status: 'listed', installed: '0.1.0', registry: 'https://registry.npmjs.org/', attempts: [], omitted: 0,
      versions: [
        { version: '0.4.0', bundle: true, prerelease: false, incompatible: { requirements: { dsh: '^99.0.0' } } },
        { version: '0.3.0', bundle: true, prerelease: false },
        { version: '0.2.0', bundle: true, prerelease: false },
      ],
    }),
    updateBundle: async (name, version, options) => {
      registryCalls.push([name, version, options])
      return { from: '0.1.0', to: version, step: 'install', result: { changed: true, application: 'applied', stage: 'install', target: `${name}@${version}` } }
    },
  }
  const registry = new PluginUpdater({ pluginRoot: root, pluginVersion: '0.1.0', getPluginManager: () => pmRegistry })
  checked = await registry.check()
  assert.equal(checked.kind, 'registry')
  assert.equal(checked.hasUpdate, true)
  assert.equal(checked.latestVersion, '0.3.0', 'must skip the DSH-incompatible 0.4.0')
  const registryResult = await registry.install()
  assert.equal(registryResult.updated, true)
  assert.equal(registryResult.currentVersion, '0.3.0')
  assert.deepEqual(registryCalls[0], ['games-rea', '0.3.0', { registry: 'https://registry.npmjs.org/' }])

  const noManager = new PluginUpdater({ pluginRoot: root, pluginVersion: '0.1.0', getPluginManager: () => null })
  checked = await noManager.check()
  assert.equal(checked.status, 'unavailable')
  console.log('[ok] local git fast-forward, dirty guard, registry delegation and missing-manager fallback')
} finally {
  await fsp.rm(root, { recursive: true, force: true })
}
