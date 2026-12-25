const axios = require("axios")

class MaterialSymbolsDownloader {
	static validStyls = [ "outlined", "rounded", "sharp" ]
	static validWghts = [ 100, 200, 300, 400, 500, 600, 700 ]
	static validGrads = [ -25, 0, 200 ]
	static validFills = [ false, true ]
	static validOpszs = [ 20, 24, 40, 48 ]

	constructor(ref) {
		this.icon = ref.symbol
		this.styl = ref.style ?? "outlined"
		this.wght = ref.wght  ?? 400
		this.grad = ref.grad  ?? 0
		this.fill = ref.fill  ?? false
		this.opsz = ref.opsz  ?? 24
		this.validateProperties()
	}

	validateProperties() {
		// TODO validate icons
		if (!MaterialSymbolsDownloader.validStyls.includes(this.styl)) throw new Error(`Styl ${this.styl} is not valid, must be one of ${this.validStyls}`)
		if (!MaterialSymbolsDownloader.validWghts.includes(this.wght)) throw new Error(`Wght ${this.wght} is not valid, must be one of ${this.validWghts}`)
		if (!MaterialSymbolsDownloader.validGrads.includes(this.grad)) throw new Error(`Grad ${this.grad} is not valid, must be one of ${this.validGrads}`)
		if (!MaterialSymbolsDownloader.validFills.includes(this.fill)) throw new Error(`Fill ${this.fill} is not valid, must be one of ${this.validFills}`)
		if (!MaterialSymbolsDownloader.validOpszs.includes(this.opsz)) throw new Error(`Opsz ${this.opsz} is not valid, must be one of ${this.validOpszs}`)
	}

	get axes() {
		const wght = this.wght == 400 ? "" : `wght${this.wght}`
		const grad = this.grad == 0   ? "" : `grad${this.grad}`
		const fill = !this.fill       ? "" : "fill1"
		return wght + grad + fill || "default"
	}

	get svgDownloadUrl() {
		return `https://fonts.gstatic.com/s/i/short-term/release/materialsymbols${this.styl}/${this.icon}/${this.axes}/${this.opsz}px.svg`
	}

	async downloadSvg(cache) {
		const url = this.svgDownloadUrl
		const cached = await cache.getPromise(url, null)
		if (cached)
			return cached

		try {
			const res = await axios.get(url)
			const svg = res.data
			await cache.storePromise(url, null, svg)
			return svg
		} catch (err) {
			throw new Error(`Symbol ${this.icon} could not be downloaded. Error: ${err}`)
		}
	}
}

module.exports = { MaterialSymbolsDownloader }
