import type { UiThemeConfig } from "../types/uiThemeConfig";

/**
 * 界面主题配置
 *
 * 想恢复 Firefly 原生观感：把 default 改成 "firefly"，
 * 或在设置面板里切换（switchable 为 true 时）。
 */
export const uiThemeConfig: UiThemeConfig = {
	// 总开关：关闭后主题样式完全不参与构建，站点保持原生观感
	enable: true,

	// 默认主题
	// "animal-island"   —— 动物岛风格（羊皮纸 / 药丸控件 / 3D 按钮 / 丝带标题）
	// "spring-festival" —— 春节风格（宣纸 / 朱红鎏金 / 金线描边 / 灯笼印章）
	// "firefly"         —— Firefly 原生设计语言
	default: "firefly",

	// 是否允许访客在设置面板中切换（切换结果存 localStorage）
	switchable: true,
};
