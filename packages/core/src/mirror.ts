import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
import { MaterialSymbolsDownloader } from "./downloader.js"
import type { SymbolGrad, SymbolOpsz, SymbolRef, SymbolStyle, SymbolWeight } from "./types.js"

const PKG_PREFIX = "@tjkeller/material-symbols-"

/**
 * Name of the mirror package that carries the given axes:
 * `@tjkeller/material-symbols-w{wght}-g{grad}-{style}`; grade -25 is spelled `gn25`.
 */
export function mirrorPackageName(wght: SymbolWeight, grad: SymbolGrad, style: SymbolStyle): string {
	const gradPart = grad < 0 ? `gn${-grad}` : `g${grad}`
	return `${PKG_PREFIX}w${wght}-${gradPart}-${style}`
}

/**
 * Path of an icon inside a mirror package: `{opsz}/{icon}[-fill].svg`
 */
export function mirrorIconPath(opsz: SymbolOpsz, icon: string, fill: boolean): string {
	return `${opsz}/${icon}${fill ? "-fill" : ""}.svg`
}

/** Resolved mirror package root directories, keyed by "<baseDir>\0<pkg>" */
const roots = new Map<string, string>()

/** Root directory of an installed mirror package, found via Node resolution from `baseDir` */
function packageRoot(baseDir: string, pkg: string): string {
	const cacheKey = `${baseDir}\0${pkg}`
	const cached = roots.get(cacheKey)
	if (cached != null)
		return cached

	const require = createRequire(path.join(baseDir, "noop.js"))
	let root: string
	try {
		root = path.dirname(require.resolve(`${pkg}/package.json`))
	} catch {
		throw new Error(
			`Mirror package ${pkg} could not be resolved from ${baseDir}. ` +
				`Install it in your project (npm install ${pkg}) and rebuild`,
		)
	}
	roots.set(cacheKey, root)
	return root
}

/** Read a file from an installed mirror package */
function readMirrorFile(baseDir: string, pkg: string, relPath: string): string {
	const filePath = path.join(packageRoot(baseDir, pkg), relPath)
	if (!fs.existsSync(filePath))
		throw new Error(`Icon file ${relPath} was not found in mirror package ${pkg} (looked in ${filePath})`)
	return fs.readFileSync(filePath, "utf8")
}

/**
 * The installed versions of every mirror package the given refs resolve to, as
 * sorted, deduped `"name@version"` strings. Suitable for a build cache key so
 * that bumping a mirror package invalidates cached atlases. Throws if any
 * required package is missing.
 */
export function mirrorPackageVersions(refs: readonly SymbolRef[], baseDir: string = process.cwd()): string[] {
	const names = new Set<string>()
	for (const ref of refs) {
		// Mirror resolveRefs' branching: a `path` ref wins over `symbol`
		if (ref.symbol && !ref.path) {
			// Constructing the downloader validates the ref's axes
			const dl = new MaterialSymbolsDownloader(ref)
			names.add(mirrorPackageName(dl.wght, dl.grad, dl.styl))
		}
	}

	return [...names].sort().map((name) => {
		const pkgJson = JSON.parse(fs.readFileSync(path.join(packageRoot(baseDir, name), "package.json"), "utf8")) as { version?: string }
		return `${name}@${pkgJson.version ?? "unknown"}`
	})
}

/** Read a symbol icon's svg from the installed mirror package for its axes */
export function resolveMirrorIcon(ref: SymbolRef, baseDir: string): string {
	const dl = new MaterialSymbolsDownloader(ref)
	return readMirrorFile(baseDir, mirrorPackageName(dl.wght, dl.grad, dl.styl), mirrorIconPath(dl.opsz, dl.icon, dl.fill))
}