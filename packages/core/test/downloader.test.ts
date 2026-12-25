import { test } from "node:test"
import assert from "node:assert/strict"
import { MaterialSymbolsDownloader } from "@tjkeller/material-svg-atlas-core"
import type { SymbolRef } from "@tjkeller/material-svg-atlas-core"

// Build intentionally-invalid refs for runtime validation tests
const invalidRef = (props: Record<string, unknown>): SymbolRef =>
	({ symbol: "test_icon", ...props }) as unknown as SymbolRef

test("defaults to outlined/400/no grad/no fill/24 opsz", () => {
	const dl = new MaterialSymbolsDownloader({ symbol: "warning" })
	assert.equal(dl.icon, "warning")
	assert.equal(dl.styl, "outlined")
	assert.equal(dl.wght, 400)
	assert.equal(dl.grad, 0)
	assert.equal(dl.fill, false)
	assert.equal(dl.opsz, 24)
})

test("axes omits default-valued axes", () => {
	assert.equal(new MaterialSymbolsDownloader({ symbol: "x" }).axes, "default")
	assert.equal(new MaterialSymbolsDownloader({ symbol: "x", wght: 700 }).axes, "wght700")
	assert.equal(new MaterialSymbolsDownloader({ symbol: "x", grad: 200 }).axes, "grad200")
	assert.equal(new MaterialSymbolsDownloader({ symbol: "x", fill: true }).axes, "fill1")
	assert.equal(new MaterialSymbolsDownloader({ symbol: "x", grad: -25 }).axes, "grad-25")
	assert.equal(
		new MaterialSymbolsDownloader({ symbol: "x", wght: 200, grad: 200, fill: true }).axes,
		"wght200grad200fill1",
	)
})

test("svgDownloadUrl encodes style, axes and opsz", () => {
	assert.equal(
		new MaterialSymbolsDownloader({ symbol: "warning" }).svgDownloadUrl,
		"https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsoutlined/warning/default/24px.svg",
	)
	assert.equal(
		new MaterialSymbolsDownloader({ symbol: "wysiwyg", style: "rounded", wght: 300, opsz: 40 }).svgDownloadUrl,
		"https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsrounded/wysiwyg/wght300/40px.svg",
	)
})

test("validation error messages name the offending value", () => {
	assert.throws(() => new MaterialSymbolsDownloader(invalidRef({ style: "bogus" })), /Style "bogus" is not valid, must be one of outlined, rounded, sharp/)
	assert.throws(() => new MaterialSymbolsDownloader(invalidRef({ wght: 450 })), /Wght "450" is not valid, must be one of 100, 200, 300, 400, 500, 600, 700/)
	assert.throws(() => new MaterialSymbolsDownloader(invalidRef({ grad: 100 })), /Grad "100" is not valid, must be one of -25, 0, 200/)
	assert.throws(() => new MaterialSymbolsDownloader(invalidRef({ fill: "yes" })), /Fill "yes" is not valid, must be one of false, true/)
	assert.throws(() => new MaterialSymbolsDownloader(invalidRef({ opsz: 30 })), /Opsz "30" is not valid, must be one of 20, 24, 40, 48/)
})

test("requires a symbol name", () => {
	assert.throws(() => new MaterialSymbolsDownloader({} as SymbolRef), /requires a ref with a `symbol` name/)
})