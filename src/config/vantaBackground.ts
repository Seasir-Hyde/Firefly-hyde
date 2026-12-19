import type { VantaBackgroundConfig } from "@/types/vantaBackground";

// Vanta.js 动态背景（clouds2 云海）
// 预览效果：https://www.vantajs.com/?effect=clouds2
// 启用后壁纸区域改由 WebGL 实时渲染，静态壁纸图片不再加载
export const vantaBackground: VantaBackgroundConfig = {
	// 是否启用（总开关，关掉后连设置面板里的开关都不会显示）
	enable: true,

	// 访客首次访问时的默认状态：默认关闭，显示静态壁纸；
	// 想恢复「默认开云海」改成 true，老访客仍以他们自己保存的选择为准
	defaultEnabled: false,

	// 只在首页启用；设为 false 则全站所有页面都用云海背景
	onlyHome: false,

	// 移动端是否启用（WebGL 在低端手机上比较耗电，可按需关闭）
	mobile: false,

	// 尊重系统「减少动态效果」：开启时这类访客只会看到静态底色
	respectReducedMotion: true,

	// 云层流动速度，1 为默认，越大越快
	speed: 1,

	// 桌面端缩放，越大云层越细密
	scale: 1,

	// 移动端缩放
	scaleMobile: 1,

	// 噪声贴图（已随仓库提供，勿删）
	texturePath: "/assets/vanta/noise.png",

	// 云海之上的压暗遮罩：云层偏白，没有它白色标题会看不清
	// 与 backgroundWallpaper.common.dimOpacity 叠加生效
	scrim: {
		enable: true,
		// 首页不透明度，0-1，越大越暗
		opacity: 0.18,
		// 非首页短横幅：只露出云海上半段，整体更亮，遮罩加重一些
		shortBannerOpacity: 0.34,
		color: "#0a1a2b",
	},

	// 亮色主题：白昼云海
	light: {
		backgroundColor: 0xcfe3f2,
		skyColor: 0x9fc6e0,
		cloudColor: 0xf3f8fd,
		lightColor: 0xffffff,
	},

	// 暗色主题：夜空云层
	dark: {
		backgroundColor: 0x0a1020,
		skyColor: 0x1b3a5c,
		cloudColor: 0x2c4568,
		lightColor: 0x9ec5ff,
	},
};
