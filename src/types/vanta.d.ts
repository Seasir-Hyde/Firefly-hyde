// Vanta.js 效果模块没有自带类型声明，这里按 clouds2 的实际用法补一份最小声明
declare module "vanta/dist/vanta.clouds2.min.js" {
	export type VantaEffect = {
		destroy: () => void;
		resize: () => void;
		setOptions: (options: Record<string, unknown>) => void;
	};

	const CLOUDS2: (options: Record<string, unknown>) => VantaEffect;

	export default CLOUDS2;
}
