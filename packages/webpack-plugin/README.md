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

Use the atlas in HTML:

```html
<svg><use href="icons/icons.svg#warning"></use></svg>
```