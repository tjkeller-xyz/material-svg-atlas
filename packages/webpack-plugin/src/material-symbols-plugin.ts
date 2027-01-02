import path from "node:path"
import crypto from "node:crypto"
import {
	loadReferences,
	resolveRefs,
	generateAtlasViewsFromReferences,
	mirrorPackageVersions,
} from "@tjkeller/material-svg-atlas-core"
import type { IconSource, SymbolAxisDefaults } from "@tjkeller/material-svg-atlas-core"
import type { Compiler } from "webpack"

export interface MaterialSymbolsAtlasPluginOptions {
	/** Path to a JSON file listing the desired symbols (see README) */
	referenceFile: string
	/** Name of the emitted atlas asset, relative to webpack's output path */
	filename?: string
	/** Where symbol icons come from: "google" (default) or "mirror" (installed `@tjkeller/material-symbols-*` packages) */
	source?: IconSource
	/** Global per-axis defaults (style, wght, grad, fill, opsz); a ref's own axes win */
	defaults?: SymbolAxisDefaults
}

export class MaterialSymbolsAtlasPlugin {
	private readonly referenceFile: string
	private readonly filename: string
	private readonly source: IconSource
	private readonly defaults: SymbolAxisDefaults | undefined

	constructor(options: MaterialSymbolsAtlasPluginOptions) {
		this.referenceFile = path.resolve(options.referenceFile)
		this.filename = options.filename ?? "icons.svg"
		this.source = options.source ?? "google"
		this.defaults = options.defaults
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

						// Watch the reference file and every local file it refs so
						// edits trigger a rebuild (fileDependencies is consulted
						// when webpack sets up watching after each compilation)
						compilation.fileDependencies.add(this.referenceFile)
						const refRoot = path.dirname(this.referenceFile)
						for (const ref of content.refs)
							if (ref.path)
								compilation.fileDependencies.add(path.resolve(refRoot, ref.path))

						const cacheKey = crypto.createHash("sha256")
							.update(JSON.stringify(content))
							// In mirror mode, include the installed mirror package
							// versions so bumping one invalidates cached atlases
							.update(this.source === "mirror" ? mirrorPackageVersions(content.refs, compiler.context).join("\n") : "")
							.digest("hex")

						const cached = await cache.getPromise<string | null>(cacheKey, null)

						// Create asset if not existing
						let atlas = cached
						if (atlas == null) {
							const svgRefs = await resolveRefs(content.refs, refRoot, {
								cache,
								source: this.source,
								resolveFrom: compiler.context,
								defaults: this.defaults,
							})
							atlas = await generateAtlasViewsFromReferences(svgRefs)
							await cache.storePromise(cacheKey, null, atlas)
						}

						// No need to pre-create directories: webpack's output writer
						// creates them under `output.path` when the asset is emitted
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
	}
}
