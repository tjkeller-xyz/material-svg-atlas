import { test } from "node:test"
import assert from "node:assert/strict"
import { generateAtlasViews, generateAtlasViewsFromReferences } from "@tjkeller/material-svg-atlas-core"
import type { ResolvedRef } from "@tjkeller/material-svg-atlas-core"

const spriteWithSymbols = (count: number): string => {
	const symbols = Array.from({ length: count }, (_, i) =>
		`<symbol id="s${i + 1}" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></symbol>`,
	)
	return `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("")}</svg>`
}

test("4 symbols produce a 2x2 grid", () => {
	const out = generateAtlasViews(spriteWithSymbols(4))
	assert.match(out, /viewBox="0 0 48 48"/)
	assert.match(out, /width="48px"/)
	assert.match(out, /height="48px"/)

	// Each symbol gets a view and a use referencing it
	for (const id of ["s1", "s2", "s3", "s4"]) {
		assert.ok(out.includes(`id="${id}-view"`), `missing view for ${id}`)
		assert.ok(out.includes(`href="#${id}"`), `missing use for ${id}`)
	}
})

test("grid positions wrap at totalCols per row", () => {
	const out = generateAtlasViews(spriteWithSymbols(4))
	// 2x2 grid: s1 (0,0), s2 (24,0), s3 (0,24), s4 (24,24)
	const viewBoxes = new Map<string, string>()
	for (const match of out.matchAll(/<view[^>]*>/g)) {
		const tag = match[0]
		const id = /id="([^"]+)"/.exec(tag)?.[1]
		const viewBox = /viewBox="([^"]+)"/.exec(tag)?.[1]
		if (id && viewBox)
			viewBoxes.set(id, viewBox)
	}
	assert.deepEqual(Object.fromEntries(viewBoxes), {
		"s1-view": "0 0 24 24",
		"s2-view": "24 0 24 24",
		"s3-view": "0 24 24 24",
		"s4-view": "24 24 24 24",
	})
})

test("5 symbols produce 2 columns and 3 rows", () => {
	const out = generateAtlasViews(spriteWithSymbols(5))
	assert.match(out, /viewBox="0 0 48 72"/)
})

test("symbolId transform renames symbols, views and uses", () => {
	const out = generateAtlasViews(spriteWithSymbols(1), (id) => `x-${id}`)
	assert.ok(out.includes(`id="x-s1"`))
	assert.ok(out.includes(`id="x-s1-view"`))
	assert.ok(out.includes(`href="#x-s1"`))
	assert.ok(!out.includes(`id="s1"`))
})

test("generateAtlasViewsFromReferences builds an atlas from resolved refs", async () => {
	const refs: ResolvedRef[] = [
		{ name: "first", symbol: "first", svg: `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="first" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></symbol></svg>` },
		{ name: "second", symbol: "second", svg: `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="second" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></symbol></svg>` },
	]
	const atlas = await generateAtlasViewsFromReferences(refs)
	assert.ok(atlas.includes(`id="first"`))
	assert.ok(atlas.includes(`id="second"`))
	assert.ok(atlas.includes(`id="first-view"`))
	assert.ok(atlas.includes(`id="second-view"`))
})