import fs from "node:fs"
import path from "node:path"
import { MaterialSymbolsDownloader } from "./downloader.js"
import { resolveMirrorIcon } from "./mirror.js"
import type { AtlasCache, IconSource, ReferenceFile, ResolvedRef, SymbolAxisDefaults, SymbolRef } from "./types.js"

/** Default maximum number of concurrent Material Symbols downloads */
export const DEFAULT_DOWNLOAD_CONCURRENCY = 6

/** Fill missing axes on a symbol ref from the global defaults; the ref's own axes win */
function withDefaults(ref: SymbolRef, defaults?: SymbolAxisDefaults): SymbolRef {
	if (defaults == null)
		return ref

	const merged: SymbolRef = { ...ref }
	if (merged.style == null && defaults.style != null) merged.style = defaults.style
	if (merged.wght == null && defaults.wght != null) merged.wght = defaults.wght
	if (merged.grad == null && defaults.grad != null) merged.grad = defaults.grad
	if (merged.fill == null && defaults.fill != null) merged.fill = defaults.fill
	if (merged.opsz == null && defaults.opsz != null) merged.opsz = defaults.opsz
	return merged
}

export interface ResolveRefsOptions {
	/** Cache satisfying {@link AtlasCache}; omit to skip caching */
	cache?: AtlasCache
	/** Maximum number of concurrent Material Symbols downloads (default {@link DEFAULT_DOWNLOAD_CONCURRENCY}) */
	concurrency?: number
	/** Where symbol icons come from: "google" (default) or "mirror" (see {@link IconSource}) */
	source?: IconSource
	/** Base directory for Node resolution in mirror mode (default: `process.cwd()`) */
	resolveFrom?: string
	/** Global per-axis defaults applied to symbol refs that omit an axis */
	defaults?: SymbolAxisDefaults
}

export function loadReferences(referenceFile: string): ReferenceFile {
	const ext = path.extname(referenceFile)

	if (ext !== ".json")
		throw new Error(`Unsupported reference file extension: "${ext}". Only .json files are supported at this time`)

	const content = fs.readFileSync(referenceFile, "utf8")
	const parsed = JSON.parse(content) as ReferenceFile
	if (!parsed || !Array.isArray(parsed.refs))
		throw new Error(`Reference file ${referenceFile} must contain a top-level "refs" array`)
	return parsed
}

/** Map over `items` with at most `limit` in flight, preserving input order */
async function mapLimit<T>(
	items: readonly T[],
	limit: number,
	fn: (item: T, index: number) => Promise<ResolvedRef>,
): Promise<ResolvedRef[]> {
	const results = new Array<ResolvedRef>(items.length)
	let nextIndex = 0
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (nextIndex < items.length) {
			const index = nextIndex++
			results[index] = await fn(items[index], index)
		}
	})
	await Promise.all(workers)
	return results
}

/**
 * Fill each ref with its `svg` content, downloading Material Symbols as needed.
 * Downloads run concurrently (bounded by `concurrency`); results preserve input order.
 * @param refs the references to resolve
 * @param root directory that relative `path` refs are resolved against (usually the reference file's directory)
 * @param options cache, concurrency, and icon source settings
 */
export async function resolveRefs(
	refs: readonly SymbolRef[],
	root: string,
	options: ResolveRefsOptions = {},
): Promise<ResolvedRef[]> {
	const { cache, concurrency = DEFAULT_DOWNLOAD_CONCURRENCY, source = "google", resolveFrom = process.cwd(), defaults } = options

	return mapLimit(refs, Math.max(1, concurrency), async (symbolRef) => {
		if (symbolRef.path) {
			// Local files
			const filePath = path.join(root, symbolRef.path)
			if (!fs.existsSync(filePath))
				throw new Error(`SVG asset at ${filePath} does not exist`)
			return { ...symbolRef, svg: fs.readFileSync(filePath, "utf8") }
		} else if (symbolRef.symbol) {
			// Material symbol icon refs
			const ref = withDefaults(symbolRef, defaults)
			const svg = source === "mirror"
				? resolveMirrorIcon(ref, resolveFrom)
				: await new MaterialSymbolsDownloader(ref).downloadSvg(cache)
			return { ...ref, svg }
		} else {
			throw new Error(`Ref does not provide a symbol name or path:\n${JSON.stringify(symbolRef)}`)
		}
	})
}