import { generateAtlasViews } from "@tjkeller/material-svg-atlas-core"
import type { SymbolIdFn } from "@tjkeller/material-svg-atlas-core"
import type { Compiler } from "webpack"

export interface SVGSymbolAtlasViewPluginOptions {
	/** File extension of the SVG assets to transform (default ".svg") */
	suffix?: string
	/** Optional transform applied to each symbol id */
	symbolId?: SymbolIdFn
}

export class SVGSymbolAtlasViewPlugin {
	private readonly suffix: string
	private readonly symbolId: SymbolIdFn | null

	constructor(options: SVGSymbolAtlasViewPluginOptions = {}) {
		this.suffix = options.suffix || ".svg"
		this.symbolId = options.symbolId || null
	}

	apply(compiler: Compiler): void {
		compiler.hooks.thisCompilation.tap("SVGSymbolAtlasViewPlugin", (compilation) => {
			compilation.hooks.processAssets.tap(
				{
					name: "SVGSymbolAtlasViewPlugin",
					stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE,
				},
				(assets) => {
					for (const assetName in assets) {
						if (assetName.endsWith(this.suffix)) {
							const originalSVG = assets[assetName].source().toString()
							const atlasSVG = generateAtlasViews(originalSVG, this.symbolId)

							// Replace old SVG asset with new SVG
							compilation.updateAsset(assetName, new compiler.webpack.sources.RawSource(atlasSVG))
						}
					}
				},
			)
		})
	}
}
