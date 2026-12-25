const fs = require("fs")
const path = require("path")
const { MaterialSymbolsDownloader } = require("./downloader.js")

function loadReferences(referenceFile) {
	const ext = path.extname(referenceFile)

	if (ext !== ".json")
		throw new Error(`Unsupported reference file extension: ${ext}. Only .json files are supported at this time`)

	const content = fs.readFileSync(referenceFile, "utf8")
	return JSON.parse(content)
}

// Fill each ref with its `svg` content, downloading Material Symbols as needed
async function resolveRefs(refs, root, cache) {
	for (const ref of refs) {
		if (ref.path) {
			// Local files
			const filePath = path.join(root, ref.path)
			if (!fs.existsSync(filePath))
				throw new Error(`SVG asset at ${filePath} does not exist`)
			ref.svg = fs.readFileSync(filePath, "utf8")
		} else if (ref.symbol) {
			// Material symbol icon refs
			const symbolDl = new MaterialSymbolsDownloader(ref)
			ref.svg = await symbolDl.downloadSvg(cache)
		} else {
			throw new Error(`Ref does not provide a symbol name or path:\n${ref}`)
		}
	}
	return refs
}

module.exports = { loadReferences, resolveRefs }
