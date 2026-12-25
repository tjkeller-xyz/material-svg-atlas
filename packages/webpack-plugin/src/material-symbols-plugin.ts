import path from "node:path"
import crypto from "node:crypto"
import {
	loadReferences,
	resolveRefs,
	generateAtlasViewsFromReferences,
	createDirectoriesForFile,
} from "@tjkeller/material-svg-atlas-core"
import type { Compiler } from "webpack"

export interface MaterialSymbolsAtlasPluginOptions {
	/** Path to a JSON file listing the desired symbols (see README) */
	referenceFile: string
	/** Name of the emitted atlas asset, relative to webpack's output path */
	filename?: string
}

export class MaterialSymbolsAtlasPlugin {
	private readonly referenceFile: string
	private readonly filename: string

	constructor(options: MaterialSymbolsAtlasPluginOptions) {
		this.referenceFile = path.resolve(options.referenceFile)
		this.filename = options.filename ?? "icons.svg"
	}

	apply(compiler: Compiler): void {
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

						const cached = await cache.getPromise<string | null>(cacheKey, null)

						// Create asset if not existing
						let atlas = cached
						if (atlas == null) {
							const svgRefs = await resolveRefs(content.refs, path.dirname(this.referenceFile), cache)
							atlas = await generateAtlasViewsFromReferences(svgRefs)
							await cache.storePromise(cacheKey, null, atlas)
						}

						createDirectoriesForFile(this.filename)

						compilation.emitAsset(
							this.filename,
							new compiler.webpack.sources.RawSource(atlas),
						)
					} catch (err) {
						compilation.errors.push(err as Error)
					}
				},
			)
		})

		compiler.hooks.afterCompile.tap("MaterialSymbolsAtlasPlugin", (compilation) => {
			// Watch the reference file for changes
			compilation.fileDependencies.add(this.referenceFile)
		})
	}
}
