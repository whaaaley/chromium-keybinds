# chromium-keybinds

chromium-keybinds is a Chromium extension with two keyboard shortcuts: one moves the current tab into a new window of its own, and one moves it back into your primary window. The extension's code starts in `src/background.ts`, and its shortcuts are declared in `public/manifest.json`.

## Background

Chromium can move a tab into a new window only by dragging it out of the tab strip or from the tab's right-click menu, and it has no way at all to send a tab back to your main window except dragging it there. chromium-keybinds adds a keyboard shortcut for each.

## Install

chromium-keybinds is not in the Chrome Web Store. You build it and load it into Chromium yourself.

You need [Vite+](https://viteplus.dev), which provides the `vp` command, and Chromium or Google Chrome.

1. Clone the repository and run `vp install` in it.
2. Run `vp run build`. The extension is written to `dist/`.
3. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose the `dist/` folder.

The shortcuts work as soon as the extension is loaded. After pulling a new version, run `vp run build` again and press the reload button on the extension's card at `chrome://extensions`.

## Usage

| Shortcut     | Command                             | What it does                                                                                             |
| ------------ | ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Ctrl+Shift+E | Move tab to a new window            | Moves the current tab into a new window of its own.                                                      |
| Ctrl+Shift+K | Move tab back to the primary window | Moves the current tab into the primary window, makes it the selected tab there, and focuses that window. |

To change either shortcut, open `chrome://extensions/shortcuts` and set the keys under chromium-keybinds. There you can also make a shortcut work while Chromium is in the background, by setting it to **Global**.

## What it does

### Moving a tab to a new window

The command takes the selected tab of the window you are in and opens a new normal window holding only that tab. When the tab is already the only tab in its window, the command does nothing, since it is already on its own.

### Moving a tab back to the primary window

The primary window is your oldest open normal window: the one you opened first of the windows still open. Chromium numbers windows in the order it opens them, so this is the open normal window with the lowest number.

The command moves the selected tab to the end of the primary window's tab strip, selects it there, and brings that window to the front. When the tab is already in the primary window, the command does nothing.

Only normal browser windows count. Popups, app windows and developer tools windows are never the primary window, and a tab in one of them is never moved.

### Incognito windows

Chromium does not move a tab between an incognito window and a normal one. So the primary window for a tab in an incognito window is the oldest open incognito window, and for a tab in a normal window it is the oldest open normal, non-incognito window. Incognito windows only see the extension if you turn on **Allow in Incognito** on its card at `chrome://extensions`.

### Errors

When Chromium refuses a move, its error shows in the extension's service worker console, which you open from the **service worker** link on its card at `chrome://extensions`.

## Project structure

- `public/manifest.json`: the extension's manifest, copied into `dist/` as it is. It declares the two commands and their default shortcuts.
- `src/background.ts`: the service worker. It listens for the two commands and runs the moves.
- `src/tabs.ts`: the two moves, written against the `chrome.tabs` and `chrome.windows` APIs passed in as arguments, with unit tests in `src/tabs.test.ts`.
- `tests/`: end-to-end tests that load the extension into a real Chromium through Playwright.
- `decisions.toml`: the project's decision log, checked with [decide](https://github.com/whaaaley/decide).
- `scripts/check`: the lint and test checks in [Testing instructions](#testing-instructions).
- `vite.config.ts`: the build, format, lint and test settings for Vite+.
- `AGENTS.md` and `CLAUDE.md`: links to this README, for coding agents that look for those file names.

## Testing instructions

Run the checks from the repository's root:

- `scripts/check lint` runs `vp check`, which checks formatting, lint and types.
- `scripts/check test` builds `dist/`, then runs every test with `vp test`.

The unit tests run the moves against a stand-in for Chromium's tab and window APIs. The end-to-end tests launch Playwright's Chromium with the extension loaded, so run `vp exec playwright install chromium` once before the first test run.

## Code style

chromium-keybinds is TypeScript, formatted and linted by Vite+ with the settings in `vite.config.ts`. Keep the moves in `src/tabs.ts`, taking the Chromium APIs as arguments, so they stay testable without a browser.

## Unsupported

Nothing has been proposed and declined yet.

## Common issues

Nothing has been proposed and declined yet.

## License

chromium-keybinds is released under the MIT License, copyright 2026 Dustin Dowell. The full license text is in [LICENSE](LICENSE).
