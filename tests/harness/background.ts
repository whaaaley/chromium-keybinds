import { mergeBack, popOut } from '../../src/tabs.ts'

// A test-only service worker: a test cannot press an extension's shortcut, so it calls the moves through these globals instead.
const browser = { tabs: chrome.tabs, windows: chrome.windows }

Object.assign(globalThis, {
  chromiumKeybinds: {
    popOut: (): Promise<void> => popOut(browser),
    mergeBack: (): Promise<void> => mergeBack(browser),
  },
})
