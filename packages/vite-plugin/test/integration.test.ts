import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { build, createServer } from "vite"
import { MaterialSymbolsAtlasPlugin } from "@tjkeller/material-svg-atlas-vite"

const mkPlugin = (dir: string) =>
	MaterialSymbolsAtlasPlugin({
		referenceFile: path.join(dir, "ref.json"),
		filename: "icons.svg",
		cacheDir: path.join(dir, ".cache"),
	})

/** Offline fixture: a local svg ref only, so no network access is needed */
const makeFixture = (): string => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-vite-"))
	fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><html><body><script type=\"module\" src=\"/main.js\"></script></body></html>")
	fs.writeFileSync(path.join(dir, "main.js"), "console.log('entry')\n")
	fs.writeFileSync(
		path.join(dir, "local.svg"),
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>`,
	)
	fs.writeFileSync(path.join(dir, "ref.json"), JSON.stringify({ refs: [{ path: "./local.svg", name: "custom_icon" }] }))
	return dir
}

test("vite build emits an atlas from local refs", async (t) => {
	const dir = makeFixture()
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

	await build({ root: dir, logLevel: "silent", plugins: [mkPlugin(dir)], build: { outDir: "dist" } })
	const atlas = fs.readFileSync(path.join(dir, "dist", "icons.svg"), "utf8")
	assert.match(atlas, /id="custom_icon"/)
	assert.match(atlas, /id="custom_icon-view"/)
	assert.match(atlas, /href="#custom_icon"/)
})

test("vite mirror mode reads symbol icons from installed mirror packages", async (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "msa-vite-mirror-"))
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

	fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><html><body><script type=\"module\" src=\"/main.js\"></script></body></html>")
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

	await build({
		root: dir,
		logLevel: "silent",
		plugins: [
			MaterialSymbolsAtlasPlugin({
				referenceFile: path.join(dir, "ref.json"),
				filename: "icons.svg",
				source: "mirror",
			}),
		],
		build: { outDir: "dist" },
	})
	const atlas = fs.readFileSync(path.join(dir, "dist", "icons.svg"), "utf8")
	assert.match(atlas, /id="warning"/)
	assert.match(atlas, /<path d="M9 9h6v6H9z"\/>/)
})

test("vite dev serves the atlas and regenerates it when the reference file changes", async (t) => {
	const dir = makeFixture()
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

	const server = await createServer({
		root: dir,
		logLevel: "silent",
		plugins: [mkPlugin(dir)],
		server: { port: 0 },
	})
	t.after(() => server.close())
	await server.listen()

	const address = server.httpServer?.address()
	const port = typeof address === "object" && address !== null ? address.port : 0
	assert.ok(port > 0, "dev server should listen on a port")

	const res = await fetch(`http://localhost:${port}/icons.svg`)
	assert.equal(res.status, 200)
	assert.match(res.headers.get("content-type") ?? "", /image\/svg\+xml/)
	const initial = await res.text()
	assert.match(initial, /id="custom_icon"/)
	assert.ok(!initial.includes(`id="added_icon"`))

	// Add a new local ref file and reference it; the watcher should invalidate
	fs.writeFileSync(
		path.join(dir, "added.svg"),
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>`,
	)
	const refs = JSON.parse(fs.readFileSync(path.join(dir, "ref.json"), "utf8"))
	refs.refs.push({ path: "./added.svg", name: "added_icon" })
	fs.writeFileSync(path.join(dir, "ref.json"), JSON.stringify(refs))

	let updated = initial
	for (let i = 0; i < 60 && !updated.includes(`id="added_icon"`); i++) {
		await new Promise((r) => setTimeout(r, 250))
		try {
			updated = await (await fetch(`http://localhost:${port}/icons.svg?v=${i}`)).text()
		} catch {
			// Server busy regenerating; retry
		}
	}
	assert.match(updated, /id="added_icon"/)
})