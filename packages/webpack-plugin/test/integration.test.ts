import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import webpack from "webpack"
import { MaterialSymbolsAtlasPlugin } from "@tjkeller/material-svg-atlas-webpack"

/** Offline fixture: a local svg ref only, so no network access is needed */
const makeFixture = (): string => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-webpack-"))
	fs.writeFileSync(path.join(dir, "main.js"), "console.log('entry')\n")
	fs.writeFileSync(
		path.join(dir, "local.svg"),
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>`,
	)
	fs.writeFileSync(path.join(dir, "ref.json"), JSON.stringify({ refs: [{ path: "./local.svg", name: "custom_icon" }] }))
	return dir
}

const runWebpack = (dir: string): Promise<void> =>
	new Promise((resolve, reject) => {
		webpack(
			{
				mode: "development",
				entry: path.join(dir, "main.js"),
				output: { path: path.join(dir, "dist") },
				plugins: [
					new MaterialSymbolsAtlasPlugin({
						referenceFile: path.join(dir, "ref.json"),
						filename: "icons/icons.svg",
					}),
				],
			},
			(err, stats) => {
				if (err) return reject(err)
				if (stats?.hasErrors())
					return reject(new Error(stats.toString({ all: false, errors: true })))
				resolve()
			},
		)
	})

test("webpack build emits an atlas from local refs", async (t) => {
	const dir = makeFixture()
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

	await runWebpack(dir)
	const atlas = fs.readFileSync(path.join(dir, "dist", "icons", "icons.svg"), "utf8")
	// svg-sprite derives symbol ids from the ref name, not the source symbol id
	assert.match(atlas, /id="custom_icon"/)
	assert.match(atlas, /id="custom_icon-view"/)
	assert.match(atlas, /href="#custom_icon"/)
	assert.match(atlas, /<path d="M0 0h24v24H0z"\/>/)
})

test("webpack build reports a missing reference file as a compilation error", async (t) => {
	const dir = makeFixture()
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

	await new Promise<void>((resolve, reject) => {
		webpack(
			{
				mode: "development",
				entry: path.join(dir, "main.js"),
				output: { path: path.join(dir, "dist") },
				plugins: [
					new MaterialSymbolsAtlasPlugin({
						referenceFile: path.join(dir, "does-not-exist.json"),
						filename: "icons.svg",
					}),
				],
			},
			(err, stats) => {
				if (err) return reject(new Error(String(err)))
				assert.ok(stats?.hasErrors(), "missing reference file should fail the compilation")
				assert.match(stats!.toString({ all: false, errors: true }), /ENOENT|no such file/i)
				resolve()
			},
		)
	})
})

test("webpack mirror mode reads symbol icons from installed mirror packages", async (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-webpack-mirror-"))
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

	fs.writeFileSync(path.join(dir, "main.js"), "console.log('entry')\n")
	fs.writeFileSync(path.join(dir, "ref.json"), JSON.stringify({ refs: [{ symbol: "warning" }] }))
	const pkgRoot = path.join(dir, "node_modules", "@tjkeller", "material-symbols-w400-g0-outlined")
	fs.mkdirSync(path.join(pkgRoot, "24"), { recursive: true })
	fs.writeFileSync(
		path.join(pkgRoot, "package.json"),
		JSON.stringify({ name: "@tjkeller/material-symbols-w400-g0-outlined", version: "0.1.0" }),
	)
	fs.writeFileSync(
		path.join(pkgRoot, "24", "warning.svg"),
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9 9h6v6H9z"/></svg>`,
	)

	await new Promise<void>((resolve, reject) => {
		webpack(
			{
				mode: "development",
				context: dir,
				entry: path.join(dir, "main.js"),
				output: { path: path.join(dir, "dist") },
				plugins: [
					new MaterialSymbolsAtlasPlugin({
						referenceFile: path.join(dir, "ref.json"),
						filename: "icons.svg",
						source: "mirror",
					}),
				],
			},
			(err, stats) => {
				if (err) return reject(err)
				if (stats?.hasErrors())
					return reject(new Error(stats.toString({ all: false, errors: true })))
				resolve()
			},
		)
	})
	const atlas = fs.readFileSync(path.join(dir, "dist", "icons.svg"), "utf8")
	assert.match(atlas, /id="warning"/)
	assert.match(atlas, /<path d="M9 9h6v6H9z"\/>/)
})