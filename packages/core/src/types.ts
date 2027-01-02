export type SymbolStyle = "outlined" | "rounded" | "sharp"
export type SymbolWeight = 100 | 200 | 300 | 400 | 500 | 600 | 700
export type SymbolGrad = -25 | 0 | 200
export type SymbolOpsz = 20 | 24 | 40 | 48

/**
 * Where symbol icons come from:
 * - `"google"`: download from fonts.gstatic.com (default)
 * - `"mirror"`: read from installed `@tjkeller/material-symbols-*` packages
 */
export type IconSource = "google" | "mirror"

/** Global per-axis defaults for symbol refs; a ref's own axes win */
export interface SymbolAxisDefaults {
	style?: SymbolStyle
	wght?: SymbolWeight
	grad?: SymbolGrad
	fill?: boolean
	opsz?: SymbolOpsz
}

export interface SymbolRef {
	/** Name of a Material Symbols icon, e.g. "warning" */
	symbol?: string
	/** Path to a local .svg file, resolved relative to the reference file */
	path?: string
	/** Name for the symbol in the atlas (defaults to the symbol name or file name) */
	name?: string
	style?: SymbolStyle
	wght?: SymbolWeight
	grad?: SymbolGrad
	fill?: boolean
	opsz?: SymbolOpsz
}

export interface ReferenceFile {
	refs: SymbolRef[]
}

/** A reference whose `svg` content has been resolved (downloaded or read from disk) */
export type ResolvedRef = SymbolRef & { svg: string }

/**
 * Minimal cache contract used while resolving refs.
 * Webpack's PersistentCache/CacheFacade satisfies this interface; pass `undefined` to skip caching.
 * The `etag` parameter mirrors webpack's cache API (always `null` here).
 */
export interface AtlasCache {
	getPromise<T>(key: string, etag: null): Promise<T>
	storePromise<T>(key: string, etag: null, data: T): Promise<void>
}

/** Optional transform applied to each symbol id before it is written to the atlas */
export type SymbolIdFn = (id: string) => string
