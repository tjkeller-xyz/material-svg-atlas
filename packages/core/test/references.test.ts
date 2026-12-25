import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { loadReferences, resolveRefs } from "@tjkeller/material-svg-atlas-core"
import type { SymbolRef } from "@tjkeller/material-svg-atlas-core"

const makeTmpDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "msa-references-"))

test("loadReferences parses a valid reference file", () => {
	const dir = makeTmpDir()
	const file = path.join(dir, "refs.json")
	fs.writeFileSync(file, JSON.stringify({ refs: [{ symbol: "warning" }, { path: "./local.svg" }] }))
	const content = loadReferences(file)
	assert.deepEqual(content.refs, [{ symbol: "warning" }, { path: "./local.svg" }])
})

test("loadReferences rejects non-json extensions", () => {
	const dir = makeTmpDir()
	const file = path.join(dir, "refs.yaml")
	fs.writeFileSync(file, "refs: []")
	assert.throws(() => loadReferences(file), /Unsupported reference file extension: "\.yaml"/)
})

test("loadReferences rejects a file without a refs array", () => {
	const dir = makeTmpDir()
	const file = path.join(dir, "refs.json")
	fs.writeFileSync(file, JSON.stringify({ nope: true }))
	assert.throws(() => loadReferences(file), /must contain a top-level "refs" array/)
})

test("loadReferences rejects malformed json", () => {
	const dir = makeTmpDir()
	const file = path.join(dir, "refs.json")
	fs.writeFileSync(file, "{not json")
	assert.throws(() => loadReferences(file))
})

test("resolveRefs resolves local path refs and preserves input order", async () => {
	const dir = makeTmpDir()
	fs.writeFileSync(path.join(dir, "a.svg"), "<svg>a</svg>")
	fs.writeFileSync(path.join(dir, "b.svg"), "<svg>b</svg>")
	fs.writeFileSync(path.join(dir, "c.svg"), "<svg>c</svg>")

	const refs: SymbolRef[] = [
		{ path: "./c.svg", name: "C" },
		{ path: "./a.svg", name: "A" },
		{ path: "./b.svg" },
	]
	const resolved = await resolveRefs(refs, dir)
	assert.deepEqual(resolved.map((r) => r.svg), ["<svg>c</svg>", "<svg>a</svg>", "<svg>b</svg>"])
	assert.deepEqual(resolved.map((r) => r.name), ["C", "A", undefined])
})

test("resolveRefs accepts a concurrency option", async () => {
	const dir = makeTmpDir()
	fs.writeFileSync(path.join(dir, "a.svg"), "<svg>a</svg>")
	const resolved = await resolveRefs([{ path: "./a.svg" }], dir, { concurrency: 2 })
	assert.equal(resolved[0]?.svg, "<svg>a</svg>")
})

test("resolveRefs rejects when a local file is missing", async () => {
	const dir = makeTmpDir()
	await assert.rejects(
		resolveRefs([{ path: "./missing.svg" }], dir),
		/SVG asset at .*missing\.svg does not exist/,
	)
})

test("resolveRefs rejects refs with neither symbol nor path", async () => {
	const dir = makeTmpDir()
	await assert.rejects(
		resolveRefs([{} as SymbolRef], dir),
		/Ref does not provide a symbol name or path/,
	)
})

test("resolveRefs rejects invalid axis values before downloading", async () => {
	const dir = makeTmpDir()
	await assert.rejects(
		resolveRefs([{ symbol: "warning", style: "bogus" } as unknown as SymbolRef], dir),
		/Style "bogus" is not valid/,
	)
})