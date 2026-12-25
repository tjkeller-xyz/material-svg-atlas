import fs from "node:fs"
import path from "node:path"
import svgSprite from "svg-sprite"
import { optimize } from "svgo"
import { JSDOM } from "jsdom"
import type { ResolvedRef, SymbolIdFn } from "./types.js"

/**
 * Generate `<view>` elements for referencing sprites in CSS.
 * Turns a sprite containing `<symbol>` elements into a grid of views + uses.
 */
export function generateAtlasViews(svgFile: string, symbolId?: SymbolIdFn | null): string {
	const dom = new JSDOM(svgFile)
	const document = dom.window.document
	const svg = document.querySelector("svg")
	if (!svg)
		throw new Error("No <svg> element found in the sprite")

	const symbols = document.querySelectorAll("symbol")
	const width = 24
	const height = 24
	let row = 0
	let col = 0
	const totalCols = Math.floor(Math.sqrt(symbols.length))
	for (const symbol of symbols) {
		const x = col * width
		const y = row * height

		let id = symbol.getAttribute("id") ?? ""
		symbol.removeAttribute("xmlns")
		if (symbolId) {
			id = symbolId(id)
			symbol.setAttribute("id", id)
		}

		// Create elements
		const svgView = document.createElement("view")
		svgView.setAttribute("id", `${id}-view`)
		svgView.setAttribute("viewBox", `${x} ${y} ${width} ${height}`)
		const svgUse = document.createElement("use")
		svgUse.setAttribute("width", String(width))
		svgUse.setAttribute("height", String(height))
		svgUse.setAttribute("x", String(x))
		svgUse.setAttribute("y", String(y))
		svgUse.setAttribute("href", `#${id}`)

		// Append elements
		svg.appendChild(svgView)
		svg.appendChild(svgUse)

		// Adjust row/col
		col++
		if (col > totalCols) {
			col = 0
			row++
		}
	}
	const cWidth = (totalCols + 1) * width
	const cHeight = (row + 1) * height
	svg.setAttribute("viewBox", `0 0 ${cWidth} ${cHeight}`)
	svg.setAttribute("width", `${cWidth}px`)
	svg.setAttribute("height", `${cHeight}px`)

	const svgStr = svg.outerHTML.replaceAll("viewbox", "viewBox") // JSDOM will lower-case all attributes
	return optimize(svgStr, {
		multipass: true,
		// An explicit plugin list disables svgo's preset-default, so only this
		// plugin runs. (The legacy `active: false` flag from svgo 1.x is ignored
		// by svgo 3 and rejected by its types.)
		plugins: [{ name: "removeUnknownsAndDefaults" }],
	}).data
}

/**
 * Build an SVG atlas from a list of resolved refs (see {@link resolveRefs}).
 */
export async function generateAtlasViewsFromReferences(
	refs: readonly ResolvedRef[],
	symbolId?: SymbolIdFn | null,
): Promise<string> {
	const spriter = new svgSprite({ mode: { symbol: { dest: "", sprite: "icons.svg" } } })
	// Add refs to spriter
	for (const ref of refs) {
		// Refs may be file paths; synthesize a name from name/symbol/path
		const name = (ref.name ?? ref.symbol ?? ref.path?.replace(/\.svg$/, "")) + ".svg"
		spriter.add(name, null, ref.svg)
	}

	// Compile and return atlas
	const { result } = await spriter.compileAsync()
	return generateAtlasViews(result.symbol.sprite.contents.toString(), symbolId)
}

export function createDirectoriesForFile(filePath: string): void {
	fs.mkdirSync(path.dirname(filePath), { recursive: true })
}
