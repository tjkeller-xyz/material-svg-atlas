import axios from "axios"
import type {
	AtlasCache,
	SymbolGrad,
	SymbolOpsz,
	SymbolRef,
	SymbolStyle,
	SymbolWeight,
} from "./types.js"

export class MaterialSymbolsDownloader {
	static readonly validStyles: readonly SymbolStyle[] = [ "outlined", "rounded", "sharp" ]
	static readonly validWghts: readonly SymbolWeight[] = [ 100, 200, 300, 400, 500, 600, 700 ]
	static readonly validGrads: readonly SymbolGrad[] = [ -25, 0, 200 ]
	static readonly validFills: readonly boolean[] = [ false, true ]
	static readonly validOpszs: readonly SymbolOpsz[] = [ 20, 24, 40, 48 ]

	readonly icon: string
	readonly styl: SymbolStyle
	readonly wght: SymbolWeight
	readonly grad: SymbolGrad
	readonly fill: boolean
	readonly opsz: SymbolOpsz

	constructor(ref: SymbolRef) {
		if (!ref.symbol)
			throw new Error("MaterialSymbolsDownloader requires a ref with a `symbol` name")

		this.icon = ref.symbol
		this.styl = ref.style ?? "outlined"
		this.wght = ref.wght  ?? 400
		this.grad = ref.grad  ?? 0
		this.fill = ref.fill  ?? false
		this.opsz = ref.opsz  ?? 24
		this.validateProperties()
	}

	private validateProperties(): void {
		const D = MaterialSymbolsDownloader
		if (!D.validStyles.includes(this.styl))
			throw new Error(`Style "${String(this.styl)}" is not valid, must be one of ${D.validStyles.join(", ")}`)
		if (!D.validWghts.includes(this.wght))
			throw new Error(`Wght "${String(this.wght)}" is not valid, must be one of ${D.validWghts.join(", ")}`)
		if (!D.validGrads.includes(this.grad))
			throw new Error(`Grad "${String(this.grad)}" is not valid, must be one of ${D.validGrads.join(", ")}`)
		if (!D.validFills.includes(this.fill))
			throw new Error(`Fill "${String(this.fill)}" is not valid, must be one of ${D.validFills.join(", ")}`)
		if (!D.validOpszs.includes(this.opsz))
			throw new Error(`Opsz "${String(this.opsz)}" is not valid, must be one of ${D.validOpszs.join(", ")}`)
	}

	get axes(): string {
		const wght = this.wght == 400 ? "" : `wght${this.wght}`
		const grad = this.grad == 0   ? "" : `grad${this.grad}`
		const fill = !this.fill       ? "" : "fill1"
		return wght + grad + fill || "default"
	}

	get svgDownloadUrl(): string {
		return `https://fonts.gstatic.com/s/i/short-term/release/materialsymbols${this.styl}/${this.icon}/${this.axes}/${this.opsz}px.svg`
	}

	async downloadSvg(cache?: AtlasCache): Promise<string> {
		const url = this.svgDownloadUrl

		if (cache) {
			const cached = await cache.getPromise<string | null>(url, null)
			if (cached)
				return cached
		}

		try {
			const res = await axios.get<string>(url)
			const svg = res.data
			if (cache)
				await cache.storePromise(url, null, svg)
			return svg
		} catch (err) {
			throw new Error(`Symbol ${this.icon} could not be downloaded. Error: ${err}`)
		}
	}
}
