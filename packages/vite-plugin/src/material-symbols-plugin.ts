import path from "node:path"
import crypto from "node:crypto"
import {
	FileCache,
	loadReferences,
	resolveRefs,
	generateAtlasViewsFromReferences,
	mirrorPackageVersions,
} from "@tjkeller/material-svg-atlas-core"
import type { IconSource, SymbolAxisDefaults, SymbolRef } from "@tjkeller/material-svg-atlas-core"
import type { Plugin } from "vite"

export interface MaterialSymbolsAtlasPluginOptions {
	/** Path to a JSON file listing the desired symbols (see README) */
	referenceFile: string
	/** Name of the emitted atlas asset, relative to Vite's `build.outDir` (default: "icons.svg") */
	filename?: string
	/** Directory for the on-disk icon cache (default: "<root>/node_modules/.cache/material-svg-atlas") */
	cacheDir?: string
	/** Where symbol icons come from: "google" (default) or "mirror" (installed `@tjkeller/material-symbols-*` packages) */
	source?: IconSource
	/** Global per-axis defaults (style, wght, grad, fill, opsz); a ref's own axes win */
	defaults?: SymbolAxisDefaults
}

/** Absolute paths of all local `path` refs, resolved against the reference file's directory */
function localRefPaths(referenceFile: string, refs: readonly SymbolRef[]): string[] {
	const root = path.dirname(referenceFile)
	return refs.flatMap((ref) => ref.path ? [path.resolve(root, ref.path)] : [])
}

export function MaterialSymbolsAtlasPlugin(options: MaterialSymbolsAtlasPluginOptions): Plugin {
	const referenceFile = path.resolve(options.referenceFile)
	const filename = options.filename ?? "icons.svg"
	const source = options.source ?? "google"
	const defaults = options.defaults
	let projectRoot = process.cwd()
	let cache: FileCache | null = null
	let devAtlas: Promise<string> | null = null

	const getCache = (): FileCache =>
		cache ??= new FileCache(options.cacheDir ?? path.join(projectRoot, "node_modules", ".cache", "material-svg-atlas"))

	/**
	 * Build the atlas, caching the result on disk keyed by the reference file
	 * content. On a cache hit no network requests are made; on a miss the
	 * per-icon cache still prevents re-downloading unchanged icons.
	 */
	const buildAtlas = async (): Promise<string> => {
		const content = loadReferences(referenceFile)
		const cacheKey = crypto.createHash("sha256")
			.update(JSON.stringify(content))
			// In mirror mode, include the installed mirror package
			// versions so bumping one invalidates cached atlases
			.update(source === "mirror" ? mirrorPackageVersions(content.refs, projectRoot).join("\n") : "")
			.digest("hex")

		const fileCache = getCache()
		const cached = await fileCache.getPromise<string | null>(cacheKey, null)
		if (cached != null)
			return cached

		const svgRefs = await resolveRefs(content.refs, path.dirname(referenceFile), {
			cache: fileCache,
			source,
			resolveFrom: projectRoot,
			defaults,
		})
		const atlas = await generateAtlasViewsFromReferences(svgRefs)
		await fileCache.storePromise(cacheKey, null, atlas)
		return atlas
	}

	return {
		name: "material-svg-atlas",

		configResolved(config) {
			projectRoot = config.root
		},

		async generateBundle() {
			const atlas = await buildAtlas()
			this.emitFile({ type: "asset", fileName: filename, source: atlas })
		},

		configureServer(server) {
			// Watch the reference file and every local file ref so edits to
			// any of them regenerate the dev atlas
			const watched = new Set<string>([
				referenceFile,
				...localRefPaths(referenceFile, loadReferences(referenceFile).refs),
			])
			for (const file of watched)
				server.watcher.add(file)
			server.watcher.on("change", (file) => {
				if (watched.has(path.resolve(String(file))))
					devAtlas = null
			})

			// Serve the atlas at /<filename> during dev
			server.middlewares.use((req, res, next) => {
				if (req.url?.split("?")[0] !== `/${filename}`)
					return next()
				res.setHeader("Content-Type", "image/svg+xml; charset=utf-8")
				res.setHeader("Cache-Control", "no-store")
				// Bind before .then: a leading "(" on the next line would
				// otherwise continue the previous expression (no-semicolon style)
				const atlasPromise = devAtlas ??= buildAtlas()
				atlasPromise.then(
					(atlas) => res.end(atlas),
					(err) => {
						devAtlas = null
						console.error(`[material-svg-atlas] Failed to generate atlas: ${err}`)
						res.statusCode = 500
						res.end("Material Symbols atlas generation failed (see terminal for details)")
					},
				)
			})
		},
	}
}