/**
 * 界面主题（UI Theme）配置
 *
 * 与「浅色 / 深色」模式、主题色相（--hue）、配色风格（Color Style）互不冲突：
 * 那几项调整的是同一套 Firefly 骨架的色相与明暗，
 * 这里的 UI Theme 换的是整套设计语言（组件形状、阴影、字体层次、色板）。
 *
 * 实现方式：在 <html> 上挂 data-ui-theme 属性，样式全部收在
 * src/styles/themes/animal-island.css 的 [data-ui-theme="animal-island"] 作用域里，
 * 因此关闭主题时不会留下任何残留样式。
 */

/** 可选的界面主题 */
export type UiThemeName =
	/** Firefly 原生设计语言（默认骨架） */
	| "firefly"
	/** 动物岛风格：羊皮纸卡片、药丸控件、3D 游戏按钮、丝带标题 */
	| "animal-island"
	/** 春节风格：宣纸卡片、朱红鎏金、金线描边、灯笼与印章点缀 */
	| "spring-festival";

/**
 * 自带完整色板的主题：这些主题不参与 M3 配色计算与主题色相（--hue）调整，
 * 否则内联变量会盖掉主题色板。新增此类主题时记得同步这里。
 */
export const PRESET_PALETTE_THEMES: readonly UiThemeName[] = [
	"animal-island",
	"spring-festival",
];

/** 当前界面主题是否使用自带色板（跳过 M3 配色 / 色相设置） */
export function isPresetPaletteTheme(theme: string | undefined): boolean {
	return theme !== undefined && (PRESET_PALETTE_THEMES as string[]).includes(theme);
}

export type UiThemeConfig = {
	/** 总开关：关闭后不加载任何主题样式，站点保持 Firefly 原生观感 */
	enable: boolean;
	/** 默认主题（访客首次访问时使用） */
	default: UiThemeName;
	/** 是否在设置面板中提供主题切换入口；false 则固定使用 default */
	switchable: boolean;
};
