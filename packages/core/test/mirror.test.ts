import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { mirrorIconPath, mirrorPackageName, mirrorPackageVersions, resolveRefs } from "@tjkeller/material-svg-atlas-core"
import type { SymbolAxisDefaults } from "@tjkeller/material-svg-atlas-core"

test("mirrorPackageName maps axes to mirror package names", () => {
	assert.equal(mirrorPackageName(400, 0, "outlined"), "@tjkeller/material-symbols-w400-g0-outlined")
	assert.equal(mirrorPackageName(100, -25, "sharp"), "@tjkeller/material-symbols-w100-gn25-sharp")
	assert.equal(mirrorPackageName(700, 200, "rounded"), "@tjkeller/material-symbols-w700-g200-rounded")
})

test("mirrorIconPath maps axes to file paths within a package", () => {
	assert.equal(mirrorIconPath(24, "warning", false), "24/warning.svg")
	assert.equal(mirrorIconPath(48, "home", true), "48/home-fill.svg")
})

/** Create a fake installed mirror package under `<dir>/node_modules` */
const makeMirrorFixture = (pkg: string, files: Record<string, string>): string => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-mirror-"))
	const root = path.join(dir, "node_modules", ...pkg.split("/"))
	fs.mkdirSync(root, { recursive: true })
	fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: pkg, version: "0.1.0" }))
	for (const [relPath, content] of Object.entries(files)) {
		const file = path.join(root, relPath)
		fs.mkdirSync(path.dirname(file), { recursive: true })
		fs.writeFileSync(file, content)
	}
	return dir
}

const warningSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9 9h6v6H9z"/></svg>`

test("resolveRefs reads symbol icons from installed mirror packages", async () => {
	const dir = makeMirrorFixture("@tjkeller/material-symbols-w400-g0-outlined", { "24/warning.svg": warningSvg })
	const refs = await resolveRefs([{ symbol: "warning" }], dir, { source: "mirror", resolveFrom: dir })
	assert.equal(refs[0].svg, warningSvg)
})

test("resolveRefs mirror mode honors per-ref axes (package name and fill suffix)", async () => {
	const dir = makeMirrorFixture("@tjkeller/material-symbols-w100-gn25-sharp", { "48/home-fill.svg": warningSvg })
	const refs = await resolveRefs([{ symbol: "home", wght: 100, grad: -25, style: "sharp", fill: true, opsz: 48 }], dir, {
		source: "mirror",
		resolveFrom: dir,
	})
	assert.equal(refs[0].svg, warningSvg)
})

test("resolveRefs mirror mode fails with an install hint when the package is missing", async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-mirror-"))
	await assert.rejects(
		() => resolveRefs([{ symbol: "warning" }], dir, { source: "mirror", resolveFrom: dir }),
		/Mirror package @tjkeller\/material-symbols-w400-g0-outlined could not be resolved/,
	)
})

test("resolveRefs mirror mode fails when the icon file is not in the package", async () => {
	const dir = makeMirrorFixture("@tjkeller/material-symbols-w400-g0-outlined", {})
	await assert.rejects(
		() => resolveRefs([{ symbol: "warning" }], dir, { source: "mirror", resolveFrom: dir }),
		/was not found in mirror package/,
	)
})

test("resolveRefs applies global defaults to symbol refs", async () => {
	const dir = makeMirrorFixture("@tjkeller/material-symbols-w100-g0-outlined", { "24/warning.svg": warningSvg })
	const refs = await resolveRefs([{ symbol: "warning" }], dir, {
		source: "mirror",
		resolveFrom: dir,
		defaults: { wght: 100 },
	})
	assert.equal(refs[0].wght, 100)
	assert.equal(refs[0].svg, warningSvg)
})

test("resolveRefs: a ref's own axes win over global defaults", async () => {
	const dir = makeMirrorFixture("@tjkeller/material-symbols-w400-g0-outlined", { "24/warning.svg": warningSvg })
	const refs = await resolveRefs([{ symbol: "warning", wght: 400 }], dir, {
		source: "mirror",
		resolveFrom: dir,
		defaults: { wght: 100 },
	})
	assert.equal(refs[0].wght, 400)
	assert.equal(refs[0].svg, warningSvg)
})

test("resolveRefs rejects invalid global defaults", async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-mirror-"))
	const badDefaults = { wght: 350 } as unknown as SymbolAxisDefaults
	await assert.rejects(
		() => resolveRefs([{ symbol: "warning" }], dir, { source: "mirror", resolveFrom: dir, defaults: badDefaults }),
		/Wght "350" is not valid/,
	)
})

test("mirrorPackageVersions lists the installed versions the refs need", () => {
	const dir = makeMirrorFixture("@tjkeller/material-symbols-w400-g0-outlined", {})
	fs.mkdirSync(path.join(dir, "node_modules", "@tjkeller", "material-symbols-w100-gn25-sharp"), { recursive: true })
	fs.writeFileSync(
		path.join(dir, "node_modules", "@tjkeller", "material-symbols-w100-gn25-sharp", "package.json"),
		JSON.stringify({ name: "@tjkeller/material-symbols-w100-gn25-sharp", version: "0.1.0" }),
	)
	const versions = mirrorPackageVersions(
		[{ symbol: "warning" }, { symbol: "home", wght: 100, grad: -25, style: "sharp" }, { path: "./local.svg" }],
		dir,
	)
	assert.deepEqual(versions, [
		"@tjkeller/material-symbols-w100-gn25-sharp@0.1.0",
		"@tjkeller/material-symbols-w400-g0-outlined@0.1.0",
	])
})