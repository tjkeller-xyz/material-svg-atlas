declare module "svg-sprite" {
	export default class SvgSprite {
		constructor(options?: Record<string, unknown>)
		add(name: string | null, cwd: string | null, contents: string): void
		compileAsync(): Promise<{
			result: Record<string, { sprite: { contents: { toString(): string } } }>
		}>
	}
}
