import fs from "node:fs/promises"
import path from "node:path"
import crypto from "node:crypto"
import type { AtlasCache } from "./types.js"

/**
 * Filesystem-backed implementation of {@link AtlasCache}.
 *
 * String values are stored in a JSON document at
 * `<cacheDir>/material-svg-atlas-cache.json`. Keys are hashed so they are
 * always safe as object keys, and writes go through a temp file + rename so
 * readers never observe a partially written store.
 *
 * Like webpack's CacheFacade, `getPromise` resolves to `null` on a cache miss
 * regardless of `T`.
 */
export class FileCache implements AtlasCache {
	private readonly storePath: string
	private readonly store = new Map<string, string>()
	private loaded: Promise<void> | null = null
	private writes: Promise<void> = Promise.resolve()

	constructor(cacheDir: string) {
		this.storePath = path.join(path.resolve(cacheDir), "material-svg-atlas-cache.json")
	}

	async getPromise<T>(key: string, _etag: null): Promise<T> {
		await this.ensureLoaded()
		const raw = this.store.get(this.fileKey(key))
		if (raw === undefined)
			return null as unknown as T
		return JSON.parse(raw) as T
	}

	async storePromise<T>(key: string, _etag: null, data: T): Promise<void> {
		await this.ensureLoaded()
		const value = JSON.stringify(data)
		this.store.set(this.fileKey(key), value === undefined ? "null" : value)
		await this.flush()
	}

	private fileKey(key: string): string {
		return crypto.createHash("sha256").update(key).digest("hex")
	}

	private ensureLoaded(): Promise<void> {
		this.loaded ??= this.loadStore()
		return this.loaded
	}

	private async loadStore(): Promise<void> {
		try {
			const raw = await fs.readFile(this.storePath, "utf8")
			const entries = JSON.parse(raw) as Record<string, string>
			for (const [key, value] of Object.entries(entries))
				this.store.set(key, value)
		} catch {
			// Missing or corrupt cache file: start with an empty store
		}
	}

	private async flush(): Promise<void> {
		// Serialize writes; a failed write must not poison later ones
		this.writes = this.writes
			.catch(() => undefined)
			.then(() => this.writeStore())
			.catch((err) => {
				console.warn(`[material-svg-atlas] Failed to write cache file: ${err}`)
			})
		return this.writes
	}

	private async writeStore(): Promise<void> {
		const tmpPath = `${this.storePath}.tmp`
		await fs.mkdir(path.dirname(this.storePath), { recursive: true })
		await fs.writeFile(tmpPath, JSON.stringify(Object.fromEntries(this.store)), "utf8")
		await fs.rename(tmpPath, this.storePath)
	}
}