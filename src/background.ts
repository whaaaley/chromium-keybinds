import { mergeBack, popOut } from './tabs.ts'

const browser = { tabs: chrome.tabs, windows: chrome.windows }

const commands: Record<string, () => Promise<void>> = {
  'pop-out': () => popOut(browser),
  'merge-back': () => mergeBack(browser),
}

chrome.commands.onCommand.addListener((command) => {
  commands[command]?.().catch((error: unknown) => {
    console.error(`${command} failed:`, error)
  })
})
