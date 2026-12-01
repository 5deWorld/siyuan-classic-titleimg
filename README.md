# Classic Title Images

Bring back the 74 built-in CSS gradient / texture title images from SiYuan v3.7.1 and earlier, **on top of** the official image cover gallery introduced in 3.8.x — plus 12 original "Extended Classics" styles. The official gallery, uploads and write path are untouched.

## Why

SiYuan 3.8.x replaced the "Built-in" title-image picker with an image gallery, but the 74 legacy CSS patterns were **not deleted** — they still live in `Background.ts` as `const bgs`, demoted to a fallback used only when the image list fails to load. The client can still render them: `Background.render()` applies the whole CSS string whenever `title-img` contains no `url(`. Only the picker disappeared, and that is all this plugin restores. It does not patch SiYuan, replace the official gallery, or intercept uploads.

## Features

1. **Extra categories in the official gallery** — clicking "Built-in" opens the image gallery with two additional tabs, "Official Classics" (74) and "Extended Classics" (12); switching back to any official category restores the gallery untouched.
2. **Toolbar button** — a dedicated button in the floating title-image toolbar opens a picker replicating v3.7.1, with all 86 styles grouped under two headings.
3. **Random source modes** (plugin settings):

   | Mode | Pool |
   | --- | --- |
   | Mixed | Official images + Official Classics + Extended Classics, weighted by the number of available images |
   | Official images only | Hands the click back to SiYuan unchanged (default; identical to stock behavior) |
   | Official Classics only | The 74 v3.7.1 CSS patterns |
   | Extended Classics only | The 12 original plugin styles |

   In Mixed mode, when the official pool wins the click is not intercepted, so SiYuan handles the upload and write natively via `setRandomBackground()`.
4. **Steady dice position for repeated clicks** — an image title image reveals a "drag position" button that pushes the dice one slot left in the right-aligned toolbar, so a second click lands on the drag button instead. The plugin moves the dice after that button (still just before "Remove"), keeping it at the same screen coordinate for image and CSS title images. Unloading the plugin restores the stock order.

The first two can be toggled independently in settings; the random source is chosen from a dropdown. Item 4 is always on and needs no setting. The 12 "Extended Classics" are original CSS translated from the hand-drawn swatches in `preview.png`, **not** SiYuan data.

## Installation & usage

- **From the community bazaar (recommended):** Settings → Bazaar → Plugins → search "Classic Title Images" → Install → Enable.
- **Manually:** copy this whole directory into your workspace's `data/plugins/`, keeping the name `siyuan-classic-titleimg` (it must match `name` in `plugin.json`), then restart SiYuan or enable the plugin. `index.js` is self-contained — no npm install or build step is needed.
- Hover over a document's title-image area and click the button right of "Built-in", or click "Built-in" and switch to an "Official Classics" / "Extended Classics" tab. The change is immediate; use the official gallery or upload to go back to an image, or the trash button to remove the title image entirely.

Settings are at Settings → Bazaar → Installed → Classic Title Images → Settings:

| Setting | Default | Effect |
| --- | --- | --- |
| Show Official Classics and Extended Classics tabs in the new gallery | On | Off leaves the official gallery exactly as stock |
| Show a Classic Title Images button on the title image toolbar | On | Off leaves only the gallery entry point |
| Title image source for the Random button | Official images only | Mixed / Official only / Official Classics only / Extended Classics only; affects only the dice button |

## How it works

Read-only DOM hooks: a `MutationObserver` catches the gallery tab bar and new title-image toolbars, and a capture-phase listener handles `[data-type="random-cover"]`. The write path reproduces the official `openBuiltInPicker` steps — `background.ial["title-img"] = css` → `background.render()` → `POST /api/attr/setBlockAttrs`. The document attribute therefore holds a plain CSS string, exactly like documents created by v3.7.1, so export, sync, history and other clients (including 3.8.x) all display it correctly. See the comments at the top of `src/main.js` for details.

## Development

```bash
node scripts/build.mjs --check   # compare 74 entries against v3.7.1 (needs a sibling ../siyuan checkout)
node scripts/build.mjs           # verify and regenerate index.js
node scripts/publish.mjs --check # reproduce the bazaar PR Check locally
node scripts/publish.mjs         # build dist/package.zip

npm i -D jsdom                   # dev-only, not needed to install or run the plugin
node scripts/smoke-test.mjs      # 71 jsdom assertions
```

See [PUBLISH.md](PUBLISH.md) for the full marketplace release workflow.

## License and data provenance

74 CSS patterns: verbatim from [SiYuan](https://github.com/siyuan-note/siyuan)'s `const bgs`, 74/74 identical to `v3.7.1`. The 12 `PREVIEW_BGS`, icon and preview are original and script-generated; no third-party assets. **AGPL-3.0-or-later**, same as SiYuan — see [LICENSE](LICENSE).

## Known limitations

- The gallery tab depends on the 3.8.x `.b3-cover__tabs` markup; on older versions it won't appear, but the toolbar button and standalone picker still work.
- Random modes affect the dice button on the title image only — not the "Random" item in the "Add title image" menu, nor the gallery's "Random" button. CSS patterns cannot be repositioned by dragging.
- The mobile client uses a regular `Dialog` with no dedicated bottom-sheet layout. Disabling or uninstalling the plugin does **not** remove title images already applied — the value lives in the document attribute; use the official gallery to pick an image again.
