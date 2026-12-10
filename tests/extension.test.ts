import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type BrowserContext, chromium, type Worker } from 'playwright'
import { build } from 'vite-plus'
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test'

const root = resolve(import.meta.dirname, '..')

type Snapshot = { id: number; tabs: number[] }[]

type Harness = { chromiumKeybinds: { popOut: () => Promise<void>; mergeBack: () => Promise<void> } }

const temporary: string[] = []
const browsers: BrowserContext[] = []

const makeTemporary = async (prefix: string): Promise<string> => {
  const dir = await mkdtemp(join(tmpdir(), prefix))
  temporary.push(dir)
  return dir
}

// Browsers close before their profile folders go, since Chromium writes to a profile until it exits.
afterAll(async () => {
  await Promise.all(browsers.map((context) => context.close()))
  await Promise.all(temporary.map((dir) => rm(dir, { recursive: true, force: true })))
})

const buildHarness = async (): Promise<string> => {
  const outDir = await makeTemporary('chromium-keybinds-harness-')
  await build({
    configFile: false,
    logLevel: 'silent',
    root,
    publicDir: false,
    build: { outDir, emptyOutDir: true, target: 'esnext', rollupOptions: { input: join(root, 'tests/harness/background.ts'), output: { entryFileNames: 'background.js', format: 'es' } } },
  })
  const manifest = { manifest_version: 3, name: 'chromium-keybinds harness', version: '0.0.0', background: { service_worker: 'background.js', type: 'module' } }
  await writeFile(join(outDir, 'manifest.json'), JSON.stringify(manifest))
  return outDir
}

const launch = async (extension: string): Promise<Worker> => {
  const userData = await makeTemporary('chromium-keybinds-profile-')
  const context = await chromium.launchPersistentContext(userData, { channel: 'chromium', args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] })
  browsers.push(context)
  return context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
}

const snapshot = (worker: Worker): Promise<Snapshot> =>
  worker.evaluate(async () => {
    const windows = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] })
    return windows.map((w) => ({ id: w.id ?? -1, tabs: (w.tabs ?? []).map((t) => t.id ?? -1) })).sort((a, b) => a.id - b.id)
  })

describe('All Chromium Keybinds Tests', () => {
  describe('moving tabs in Chromium', () => {
    let worker: Worker
    let before: Snapshot

    beforeAll(async () => {
      worker = await launch(await buildHarness())
      // A second window holding two tabs, focused, so the oldest window is the one Chromium opened at launch.
      await worker.evaluate(async () => {
        await chrome.windows.create({ url: ['about:blank', 'about:blank'], focused: true })
      })
      before = await snapshot(worker)
    })

    it("moves the focused window's active tab into a new window", async () => {
      const active = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id ?? -1)

      await worker.evaluate(async () => {
        await (globalThis as unknown as Harness).chromiumKeybinds.popOut()
      })

      const after = await snapshot(worker)
      expect(after).toHaveLength(before.length + 1)
      expect(after.at(-1)?.tabs).toEqual([active])
    })

    it('moves that tab back to the end of the oldest window', async () => {
      const [oldest] = before
      const popped = (await snapshot(worker)).at(-1)?.tabs[0]

      await worker.evaluate(async () => {
        await (globalThis as unknown as Harness).chromiumKeybinds.mergeBack()
      })

      const after = await snapshot(worker)
      expect(after).toHaveLength(before.length)
      expect(after[0]?.id).toBe(oldest?.id)
      expect(after[0]?.tabs.at(-1)).toBe(popped)
    })
  })

  describe('the built extension', () => {
    it('starts its service worker and declares both commands with their default shortcuts', async () => {
      const worker = await launch(join(root, 'dist'))

      const commands = await worker.evaluate(() => chrome.runtime.getManifest().commands)

      expect(commands).toEqual({
        'pop-out': { suggested_key: { default: 'Ctrl+Shift+E' }, description: 'Move tab to a new window' },
        'merge-back': { suggested_key: { default: 'Ctrl+Shift+K' }, description: 'Move tab back to the primary window' },
      })
      expect(JSON.parse(await readFile(join(root, 'dist/manifest.json'), 'utf8'))).toMatchObject({ manifest_version: 3 })
    })
  })
})
