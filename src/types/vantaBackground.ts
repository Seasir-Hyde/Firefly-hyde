// Vanta.js 动态背景配置类型
// 该背景作为「壁纸源」替换 backgroundWallpaper 里的静态图片，复用壁纸模式、遮罩与水波纹

// 单套配色（Vanta 使用 0xRRGGBB 数字）
export type VantaPalette = {
	backgroundColor: number; // 兜底底色，WebGL 不可用或初始化失败时直接铺这个颜色
	skyColor: number; // 天空色
	cloudColor: number; // 云层色
	lightColor: number; // 光照色，影响云层高光
};

export type VantaBackgroundConfig = {
	// 是否启用动态背景能力（总开关：false 时整层不渲染，设置面板也不显示开关）
	enable: boolean;
	// 访客首次访问时的默认开关状态（localStorage 中有记录时以访客选择为准）
	defaultEnabled: boolean;
	// 仅在首页启用，其余页面沿用静态壁纸图片
	onlyHome: boolean;
	// 是否在移动端启用（关闭后移动端回退为纯色）
	mobile: boolean;
	// 尊重系统「减少动态效果」设置：开启时该用户只看到静态底色
	respectReducedMotion: boolean;
	// 动画速度
	speed: number;
	// 桌面端缩放
	scale: number;
	// 移动端缩放
	scaleMobile: number;
	// 噪声贴图地址，clouds2 依赖它产生云絮质感，缺图会明显失真
	texturePath: string;
	// 压在云海之上的暗色遮罩，保证白色标题/导航在浅色云层上可读
	scrim: {
		enable: boolean;
		// 首页不透明度，0-1，越大越暗
		opacity: number;
		// 非首页短横幅的不透明度：可见区域更靠近云层，需要更重一点
		shortBannerOpacity: number;
		// 遮罩颜色
		color: string;
	};
	// 亮色主题配色
	light: VantaPalette;
	// 暗色主题配色
	dark: VantaPalette;
};
