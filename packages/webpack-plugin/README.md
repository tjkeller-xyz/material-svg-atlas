# @tjkeller/material-svg-atlas-webpack

Webpack 5 plugin that downloads selected
[Material Symbols](https://fonts.google.com/icons) icons at build time and
bundles them into a single SVG atlas asset.

```sh
npm install -D @tjkeller/material-svg-atlas-webpack webpack
```

```js
// webpack.config.js
const path = require("path")
const { MaterialSymbolsAtlasPlugin } = require("@tjkeller/material-svg-atlas-webpack")

module.exports = {
	plugins: [
		new MaterialSymbolsAtlasPlugin({
			referenceFile: path.resolve("material-symbols.json"),
			filename: "icons/icons.svg", // relative to output.path, default "icons.svg"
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

In watch mode, editing the reference file (or any local file it references)
triggers a rebuild. Downloaded icons are cached by webpack's persistent cache.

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
<svg><use href="icons/icons.svg#warning"></use></svg>
```