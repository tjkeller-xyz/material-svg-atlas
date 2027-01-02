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
	mirrorPackageName,         // axes -> "@tjkeller/material-symbols-w{wght}-g{grad}-{style}"
	mirrorIconPath,            // axes -> "{opsz}/{icon}[-fill].svg" within a mirror package
	mirrorPackageVersions,     // installed "name@version" of the mirror packages refs need
} from "@tjkeller/material-svg-atlas-core"
```

`resolveRefs` accepts `source: "mirror"` (default `"google"`) to read symbol
icons from installed `@tjkeller/material-symbols-*` packages instead of
downloading them, `resolveFrom` as the base directory for Node resolution, and
`defaults` for global per-axis defaults.

Reference file format:

```json
{ "refs": [
	{ "symbol": "warning", "style": "rounded" },
	{ "path": "./custom.svg", "name": "custom" }
]}
```

Per-symbol axes: `style` (outlined/rounded/sharp), `wght` (100–700), `grad`
(-25/0/200), `fill` (true/false), `opsz` (20/24/40/48).