import fs from "node:fs"
import path from "node:path"
import { MaterialSymbolsDownloader } from "./downloader.js"
import { resolveMirrorIcon } from "./mirror.js"
import type { AtlasCache, IconSource, ReferenceFile, ResolvedRef, SymbolRef } from "./types.js"

/** Default maximum number of concurrent Material Symbols downloads */
export const DEFAULT_DOWNLOAD_CONCURRENCY = 6

export interface ResolveRefsOptions {
	/** Cache satisfying {@link AtlasCache}; omit to skip caching */
	cache?: AtlasCache
	/** Maximum number of concurrent Material Symbols downloads (default {@link DEFAULT_DOWNLOAD_CONCURRENCY}) */
	concurrency?: number
	/** Where symbol icons come from: "google" (default) or "mirror" (see {@link IconSource}) */
	source?: IconSource
	/** Base directory for Node resolution in mirror mode (default: `process.cwd()`) */
	resolveFrom?: string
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
	const { cache, concurrency = DEFAULT_DOWNLOAD_CONCURRENCY, source = "google", resolveFrom = process.cwd() } = options

	return mapLimit(refs, Math.max(1, concurrency), async (symbolRef) => {
		if (symbolRef.path) {
			// Local files
			const filePath = path.join(root, symbolRef.path)
			if (!fs.existsSync(filePath))
				throw new Error(`SVG asset at ${filePath} does not exist`)
			return { ...symbolRef, svg: fs.readFileSync(filePath, "utf8") }
		} else if (symbolRef.symbol) {
			// Material symbol icon refs
			const svg = source === "mirror"
				? resolveMirrorIcon(symbolRef, resolveFrom)
				: await new MaterialSymbolsDownloader(symbolRef).downloadSvg(cache)
			return { ...symbolRef, svg }
		} else {
			throw new Error(`Ref does not provide a symbol name or path:\n${JSON.stringify(symbolRef)}`)
		}
	})
}