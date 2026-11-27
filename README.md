# Classic Title Images

Bring back the 74 built-in CSS gradient / texture title images from SiYuan v3.7.1 and earlier, **on top of** the official image cover gallery introduced in 3.8.x.

## Why

SiYuan 3.8.x replaced the "Built-in" title-image picker with an image gallery (`app/appearance/covers/`, 72 webp files). The 74 legacy CSS patterns were **not deleted** — they still live in `app/src/protyle/header/Background.ts` as `const bgs = [...]`, but have been demoted to a fallback used only when the image list fails to load, so users can no longer choose them.

The client can still render them: `Background.render()` checks whether `title-img` contains `url(`; if it doesn't, the whole CSS string is applied to the title-image element. The data format never changed — only the picker disappeared.

This plugin restores the picker. It does not patch SiYuan, replace the official gallery, or intercept uploads. All official title-image features keep working.

## Features

1. **Extra category in the official gallery** — clicking "Built-in" on a title image opens the image gallery with an additional "Classic Patterns" tab showing the 74 legacy patterns. Switching back to "All" or any official category restores the gallery untouched.
2. **Toolbar button** — a dedicated button in the floating title-image toolbar opens a picker that replicates v3.7.1 (`.b3-cards` grid, 128px cards).
3. **Optional random** — when enabled in settings, the dice button picks from the 74 classic patterns instead of the new image covers. Off by default.

All three can be toggled independently in the plugin settings.

## Installation

**From the community bazaar (recommended):** Settings → Bazaar → Plugins → search for "Classic Title Images" → Install → Enable.

**Manually:** find your workspace path in Settings → About, then copy this whole directory into `data/plugins/`. The directory name must stay `siyuan-classic-titleimg` (it has to match `name` in `plugin.json`). Restart SiYuan or enable the plugin under Settings → Bazaar → Installed.

`index.js` is self-contained — no npm install or build step is needed.

## Usage

- Hover over a document's title-image area and click the new button in the toolbar (right of the "Built-in" icon), then pick a pattern.
- Or click "Built-in" → switch to the "Classic Patterns" tab → pick one.
- The change is immediate. To go back to an image, just use the official gallery or upload as usual. To remove the title image entirely, use the official trash button.

Settings are at Settings → Bazaar → Installed → Classic Title Images → Settings:

| Setting | Default | Effect |
| --- | --- | --- |
| Show a Classic Patterns category in the new gallery | On | Turning it off leaves the official gallery exactly as stock |
| Show a classic patterns button on the title image toolbar | On | Turning it off leaves only the gallery entry point |
| Use classic patterns for the Random button | Off | Affects only the dice button on the title image |

## How it works

**Data source.** `scripts/build.mjs` extracts `const bgs` from `siyuan/app/src/protyle/header/Background.ts` and compares every entry against `git show v3.7.1:...`. Result on HEAD `c901a603`: 74 entries vs. 74 entries in v3.7.1, **0 differences**, fingerprint `4f8504248ee65e7a`. The verification result is embedded as a comment at the top of `index.js`.

**Hooks** (DOM observation only; no SiYuan internals are modified):

| Entry point | Implementation |
| --- | --- |
| Official gallery | A `MutationObserver` catches `[data-key="dialog-backgroundrandom"] .b3-cover__tabs` and inserts a `.b3-chip` tab. The lock-screen wallpaper gallery has no such `data-key`, so it is never touched. |
| Title image toolbar | A `MutationObserver` catches new `.protyle-background` elements and inserts a `.protyle-icon` after `[data-type="show-random"]`. |
| Random button | A capture-phase listener on `document` intercepts `[data-type="random-cover"]`, only when the setting is on. |

Clicking the custom tab stops propagation so the official `body` listener can't overwrite the cards with an empty category result; switching back is handled normally by SiYuan.

**Write path.** The plugin uses the `getAllEditor()` plugin API to find the matching `Protyle`'s `background` instance and reproduces the official `openBuiltInPicker` three-step write:

```js
background.ial["title-img"] = css;
background.render(background.ial, protyle.block.rootID);
fetchPost("/api/attr/setBlockAttrs", {id: protyle.block.rootID, attrs: {"title-img": css}});
```

So the document attribute `title-img` holds a plain CSS string, exactly as documents created by v3.7.1 do. Export, sync, history and other clients (including 3.8.x) all display it correctly. Only in rare cases where no `Protyle` instance is available (floating windows, special tabs) does it fall back to a direct DOM update plus the API call.

## Development

```bash
node scripts/publish.mjs --check                 # validate against bazaar PR Check rules
node scripts/publish.mjs --owner=your-github-id # set repo URL and build dist/package.zip
node scripts/make-preview.mjs                   # regenerate preview.png
node scripts/make-icons.mjs                     # regenerate icon.png
```

`scripts/build.mjs` needs a sibling `../siyuan` checkout with the `v3.7.1` tag:

```bash
node scripts/build.mjs --check   # compare 74 entries only
node scripts/build.mjs           # compare and regenerate index.js
```

`scripts/smoke-test.mjs` runs 28 jsdom assertions covering toolbar injection, gallery tab switching, all 74 cards, the `ial`/`render()`/`setBlockAttrs` write path, the standalone picker, random interception and unload cleanup. It needs jsdom, which is a dev-only dependency and is **not** required to install or run the plugin.

See [PUBLISH.md](PUBLISH.md) for the full marketplace submission workflow.

## License and data provenance

The 74 CSS definitions embedded in `index.js` were extracted verbatim from `app/src/protyle/header/Background.ts` (`const bgs`) of [SiYuan](https://github.com/siyuan-note/siyuan), which is licensed **GNU AGPL-3.0-or-later**. A line-by-line comparison against tag `v3.7.1` shows 74/74 identical entries. No fonts, images or other third-party assets are bundled; `icon.png` and `preview.png` are generated from scratch by the scripts in `scripts/`.

This plugin is distributed under **GNU AGPL-3.0-or-later**. See [LICENSE](LICENSE).

## Known limitations

- The gallery tab depends on the 3.8.x `.b3-cover__tabs` markup. On older versions that tab won't appear, but the toolbar button and standalone picker still work (they only need `.protyle-background`).
- The random setting affects the dice button on the title image only, not the "Random" item in the "Add title image" menu.
- CSS patterns cannot be repositioned by dragging; SiYuan hides its own "adjust position" button for non-image title images.
- The mobile client uses a regular `Dialog`; bottom sheets have no dedicated layout. Desktop is the most complete experience.
- Disabling or uninstalling the plugin does **not** remove title images already applied — the value lives in the document attribute. Use the official gallery to pick an image again.
