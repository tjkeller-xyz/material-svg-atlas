# @tjkeller/material-svg-atlas-core

Bundler-agnostic core of the Material Symbols SVG atlas tooling: downloads
icons from the [Material Symbols](https://fonts.google.com/icons) library and
builds an SVG atlas.

You probably want the
[`@tjkeller/material-svg-atlas-webpack`](https://www.npmjs.com/package/@tjkeller/material-svg-atlas-webpack)
or
[`@tjkeller/material-svg-atlas-vite`](https://www.npmjs.com/package/@tjkeller/material-svg-atlas-vite)
plugin instead — this package is the shared engine they both use.

## API

```ts
import {
	MaterialSymbolsDownloader, // validates axes, builds the gstatic URL, downloads
	loadReferences,            // reads a material-symbols.json reference file
	resolveRefs,               // fills refs with svg content (parallel downloads)
	generateAtlasViews,        // sprite -> grid of <view>/<use>
	generateAtlasViewsFromReferences, // refs -> atlas string
	FileCache,                 // filesystem-backed cache
} from "@tjkeller/material-svg-atlas-core"
```

Reference file format:

```json
{ "refs": [
	{ "symbol": "warning", "style": "rounded" },
	{ "path": "./custom.svg", "name": "custom" }
]}
```

Per-symbol axes: `style` (outlined/rounded/sharp), `wght` (100–700), `grad`
(-25/0/200), `fill` (true/false), `opsz` (20/24/40/48).