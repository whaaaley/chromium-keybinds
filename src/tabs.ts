export type Tab = {
  id?: number
  windowId: number
}

export type Window = {
  id?: number
  incognito: boolean
  tabs?: Tab[]
}

export type Browser = {
  tabs: {
    query: (query: { active: true; currentWindow: true }) => Promise<Tab[]>
    move: (tabId: number, properties: { windowId: number; index: number }) => Promise<unknown>
    update: (tabId: number, properties: { active: true }) => Promise<unknown>
  }
  windows: {
    getAll: (query: { populate: true; windowTypes: ['normal'] }) => Promise<Window[]>
    create: (properties: { tabId: number }) => Promise<unknown>
    update: (windowId: number, properties: { focused: true }) => Promise<unknown>
  }
}

type Current = { tabId: number; window: Window; windows: Window[] }

// The active tab of the focused window, when that window is a normal one.
const findCurrent = async (browser: Browser): Promise<Current | null> => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) return null

  const windows = await browser.windows.getAll({ populate: true, windowTypes: ['normal'] })
  const window = windows.find((w) => w.id === tab.windowId)
  if (!window) return null

  return { tabId: tab.id, window, windows }
}

export const popOut = async (browser: Browser): Promise<void> => {
  const current = await findCurrent(browser)
  if (!current || (current.window.tabs ?? []).length < 2) return

  await browser.windows.create({ tabId: current.tabId })
}

export const mergeBack = async (browser: Browser): Promise<void> => {
  const current = await findCurrent(browser)
  if (!current) return

  const { tabId, window, windows } = current
  const ids = windows.filter((w) => w.incognito === window.incognito).map((w) => w.id ?? Infinity)
  const primary = Math.min(...ids)
  if (primary === window.id) return

  await browser.tabs.move(tabId, { windowId: primary, index: -1 })
  await browser.tabs.update(tabId, { active: true })
  await browser.windows.update(primary, { focused: true })
}
