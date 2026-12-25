const path = require("path")
const crypto = require("crypto")
const {
	loadReferences,
	resolveRefs,
	generateAtlasViewsFromReferences,
	createDirectoriesForFile,
} = require("@tjkeller/material-svg-atlas-core")

class MaterialSymbolsAtlasPlugin {
	constructor({ referenceFile, filename }) {
		this.referenceFile = path.resolve(referenceFile)
		this.filename = filename ?? "icons.svg"
	}

	apply(compiler) {
		compiler.hooks.thisCompilation.tap("MaterialSymbolsAtlasPlugin", (compilation) => {
			compilation.hooks.processAssets.tapPromise(
				{
					name: "MaterialSymbolsAtlasPlugin",
					stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONS,
				},
				async () => {
					try {
						// Handle cache
						const cache = compilation.getCache("MaterialSymbolsAtlasPlugin")

						const content = loadReferences(this.referenceFile)
						const cacheKey = crypto.createHash("sha256")
							.update(JSON.stringify(content))
							.digest("hex")

						const cached = await cache.getPromise(cacheKey, null)

						// Create asset if not existing
						let atlas = cached
						if (!cached) {
							const svgRefs = await resolveRefs(content.refs, path.dirname(this.referenceFile), cache)
							atlas = await generateAtlasViewsFromReferences(svgRefs)
							await cache.storePromise(cacheKey, null, atlas)
						}

						createDirectoriesForFile(this.filename)

						compilation.emitAsset(
							this.filename,
							new compiler.webpack.sources.RawSource(atlas)
						)
					} catch (err) {
						compilation.errors.push(err)
					}
				}
			)
		})

		compiler.hooks.afterCompile.tap("MaterialSymbolsAtlasPlugin", (compilation) => {
			// Watch the reference file for changes
			compilation.fileDependencies.add(this.referenceFile)
		})
	}
}

module.exports = MaterialSymbolsAtlasPlugin
