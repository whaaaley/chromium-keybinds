import { describe, expect, it } from 'vite-plus/test'
import { type Browser, mergeBack, popOut, type Tab } from './tabs.ts'

type FakeWindow = { id: number; type: 'normal' | 'popup'; incognito: boolean; tabs: number[]; active: number }

type World = { windows: FakeWindow[]; focused: number; calls: string[] }

const windowOf = (world: World, tabId: number): FakeWindow => {
  const found = world.windows.find((w) => w.tabs.includes(tabId))
  if (!found) throw new Error(`no window holds tab ${tabId}`)
  return found
}

const removeTab = (world: World, tabId: number): void => {
  const from = windowOf(world, tabId)
  from.tabs = from.tabs.filter((id) => id !== tabId)
  if (from.active === tabId) from.active = from.tabs[0] ?? -1
  if (from.tabs.length === 0) world.windows = world.windows.filter((w) => w !== from)
}

// Behaves like chrome.tabs and chrome.windows for the calls the moves make, recording each one.
const fakeBrowser = (world: World): Browser => ({
  tabs: {
    query: async (): Promise<Tab[]> => {
      const focused = world.windows.find((w) => w.id === world.focused)
      return focused && focused.active !== -1 ? [{ id: focused.active, windowId: focused.id }] : []
    },
    move: async (tabId, { windowId, index }): Promise<void> => {
      world.calls.push(`move ${tabId} ${windowId} ${index}`)
      const to = world.windows.find((w) => w.id === windowId)
      if (!to) throw new Error(`no window ${windowId}`)
      if (windowOf(world, tabId).incognito !== to.incognito) throw new Error('Tabs can only be moved between windows in the same incognito state.')
      removeTab(world, tabId)
      to.tabs.push(tabId)
    },
    update: async (tabId): Promise<void> => {
      world.calls.push(`activate ${tabId}`)
      windowOf(world, tabId).active = tabId
    },
  },
  windows: {
    getAll: async () => world.windows.filter((w) => w.type === 'normal').map((w) => ({ id: w.id, incognito: w.incognito, tabs: w.tabs.map((id) => ({ id, windowId: w.id })) })),
    create: async ({ tabId }): Promise<void> => {
      world.calls.push(`create ${tabId}`)
      const incognito = windowOf(world, tabId).incognito
      removeTab(world, tabId)
      const id = Math.max(...world.windows.map((w) => w.id), 0) + 1
      world.windows.push({ id, type: 'normal', incognito, tabs: [tabId], active: tabId })
      world.focused = id
    },
    update: async (windowId): Promise<void> => {
      world.calls.push(`focus ${windowId}`)
      world.focused = windowId
    },
  },
})

const normal = (id: number, tabs: number[], incognito = false): FakeWindow => ({ id, type: 'normal', incognito, tabs, active: tabs.at(-1) ?? -1 })

describe('All Chromium Keybinds Tests', () => {
  describe('popOut', () => {
    it('moves the active tab into a new window of its own', async () => {
      const world: World = { windows: [normal(1, [10, 11])], focused: 1, calls: [] }

      await popOut(fakeBrowser(world))

      expect(world.windows.map((w) => w.tabs)).toEqual([[10], [11]])
      expect(world.focused).toBe(2)
    })

    it('does nothing when the tab is already alone in its window', async () => {
      const world: World = { windows: [normal(1, [10]), normal(2, [20])], focused: 1, calls: [] }

      await popOut(fakeBrowser(world))

      expect(world.calls).toEqual([])
    })

    it('does nothing for a tab in a window that is not a normal window', async () => {
      const world: World = { windows: [normal(1, [10]), { id: 2, type: 'popup', incognito: false, tabs: [20, 21], active: 21 }], focused: 2, calls: [] }

      await popOut(fakeBrowser(world))

      expect(world.calls).toEqual([])
    })

    it('does nothing when no window is focused', async () => {
      const world: World = { windows: [normal(1, [10, 11])], focused: -1, calls: [] }

      await popOut(fakeBrowser(world))

      expect(world.calls).toEqual([])
    })
  })

  describe('mergeBack', () => {
    it('moves the active tab to the end of the oldest normal window, activates it and focuses that window', async () => {
      const world: World = { windows: [normal(1, [10, 11]), normal(2, [20]), normal(3, [30, 31])], focused: 3, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls).toEqual(['move 31 1 -1', 'activate 31', 'focus 1'])
      expect(world.windows.find((w) => w.id === 1)?.tabs).toEqual([10, 11, 31])
      expect(world.windows.find((w) => w.id === 1)?.active).toBe(31)
      expect(world.focused).toBe(1)
    })

    it('does nothing when the tab is already in the primary window', async () => {
      const world: World = { windows: [normal(1, [10, 11]), normal(2, [20])], focused: 1, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls).toEqual([])
    })

    it('picks the oldest window by its id, not by its place in the list', async () => {
      const world: World = { windows: [normal(5, [50]), normal(2, [20]), normal(9, [90])], focused: 9, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls[0]).toBe('move 90 2 -1')
    })

    it('skips an older incognito window for a tab in a normal window', async () => {
      const world: World = { windows: [normal(1, [10], true), normal(2, [20]), normal(3, [30])], focused: 3, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls[0]).toBe('move 30 2 -1')
    })

    it('moves a tab in an incognito window to the oldest incognito window', async () => {
      const world: World = { windows: [normal(1, [10]), normal(2, [20], true), normal(3, [30], true)], focused: 3, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls[0]).toBe('move 30 2 -1')
    })

    it('does nothing for a tab in a window that is not a normal window', async () => {
      const world: World = { windows: [normal(1, [10]), { id: 2, type: 'popup', incognito: false, tabs: [20], active: 20 }], focused: 2, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls).toEqual([])
    })

    it('does nothing when no window is focused', async () => {
      const world: World = { windows: [normal(1, [10]), normal(2, [20])], focused: -1, calls: [] }

      await mergeBack(fakeBrowser(world))

      expect(world.calls).toEqual([])
    })
  })
})
