# @tjkeller/material-svg-atlas-vite

Vite plugin (Vite 5–8) that downloads selected
[Material Symbols](https://fonts.google.com/icons) icons at build time and
bundles them into a single SVG atlas asset.

```sh
npm install -D @tjkeller/material-svg-atlas-vite vite
```

```ts
// vite.config.ts
import path from "node:path"
import { MaterialSymbolsAtlasPlugin } from "@tjkeller/material-svg-atlas-vite"

export default {
	plugins: [
		MaterialSymbolsAtlasPlugin({
			referenceFile: path.resolve("material-symbols.json"),
			filename: "icons.svg", // relative to build.outDir
		}),
	],
}
```

The reference file lists the icons you want:

```json
{ "refs": [
	{ "symbol": "warning" },
	{ "symbol": "favorite", "fill": true },
	{ "path": "./custom.svg", "name": "custom" }
]}
```

- **Build**: the atlas is emitted to `build.outDir`/`filename`.
- **Dev**: the atlas is served from memory at `/<filename>`; editing the
  reference file (or any local file it references) regenerates it on demand.
- Downloaded icons are cached on disk in
  `node_modules/.cache/material-svg-atlas`, so rebuilds make no network
  requests.

Set `source: "mirror"` to read icons from installed
`@tjkeller/material-symbols-*` packages instead of downloading them at build
time. Install the packages your refs need — axes map to names as
`@tjkeller/material-symbols-w{wght}-g{grad}-{style}` (grade -25 is spelled
`gn25`), and `opsz` selects the folder:

```sh
npm install @tjkeller/material-symbols-w400-g0-outlined
```

Your lockfile then pins the exact icon bytes, and icon resolution happens
offline.

A `defaults` option sets global per-axis values (`style`, `wght`, `grad`,
`fill`, `opsz`); a ref's own axes win.

Use the atlas in HTML:

```html
<svg><use href="/icons.svg#warning"></use></svg>
```