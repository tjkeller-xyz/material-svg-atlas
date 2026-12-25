import fs from "node:fs"
import path from "node:path"
import { MaterialSymbolsDownloader } from "./downloader.js"
import type { AtlasCache, ReferenceFile, ResolvedRef, SymbolRef } from "./types.js"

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

/**
 * Fill each ref with its `svg` content, downloading Material Symbols as needed.
 * @param refs the references to resolve
 * @param root directory that relative `path` refs are resolved against (usually the reference file's directory)
 * @param cache optional cache satisfying {@link AtlasCache}
 */
export async function resolveRefs(
	refs: readonly SymbolRef[],
	root: string,
	cache?: AtlasCache,
): Promise<ResolvedRef[]> {
	const resolved: ResolvedRef[] = []

	for (const ref of refs) {
		if (ref.path) {
			// Local files
			const filePath = path.join(root, ref.path)
			if (!fs.existsSync(filePath))
				throw new Error(`SVG asset at ${filePath} does not exist`)
			resolved.push({ ...ref, svg: fs.readFileSync(filePath, "utf8") })
		} else if (ref.symbol) {
			// Material symbol icon refs
			const symbolDl = new MaterialSymbolsDownloader(ref)
			const svg = await symbolDl.downloadSvg(cache)
			resolved.push({ ...ref, svg })
		} else {
			throw new Error(`Ref does not provide a symbol name or path:\n${JSON.stringify(ref)}`)
		}
	}

	return resolved
}
