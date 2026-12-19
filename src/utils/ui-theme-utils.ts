/**
 * 界面主题（UI Theme）工具
 *
 * 主题值存 localStorage 的 "ui-theme"，并同步到 <html data-ui-theme>，
 * 样式由 src/styles/themes/*.css 按该属性作用域加载。
 */

import type { UiThemeName } from "../types/uiThemeConfig";
import { uiThemeConfig } from "../config/uiThemeConfig";
import { applyColorScheme, applyTexture } from "./color-scheme-utils";

export const UI_THEME_STORAGE_KEY = "ui-theme";

export const UI_THEME_OPTIONS: { value: UiThemeName; label: string }[] = [
	{ value: "animal-island", label: "动物岛" },
	{ value: "spring-festival", label: "新春" },
	{ value: "firefly", label: "原生" },
];

const KNOWN_THEMES = UI_THEME_OPTIONS.map((o) => o.value);

function isKnownTheme(value: string | null): value is UiThemeName {
	return value !== null && (KNOWN_THEMES as string[]).includes(value);
}

/** 读取当前界面主题（localStorage 优先，退回配置默认值） */
export function getUiTheme(): UiThemeName {
	if (typeof document === "undefined") return uiThemeConfig.default;
	const fromDom = document.documentElement.dataset.uiTheme;
	if (isKnownTheme(fromDom ?? null)) return fromDom as UiThemeName;
	try {
		const saved = localStorage.getItem(UI_THEME_STORAGE_KEY);
		if (isKnownTheme(saved)) return saved;
	} catch {
		// 隐私模式不可读，用默认值
	}
	return uiThemeConfig.default;
}

/**
 * 切换界面主题并持久化。
 *
 * 切回原生主题时需要重新应用 M3 配色（自带色板的主题下该步骤被跳过），
 * 否则会停留在主题色板上。
 */
export function setUiTheme(theme: UiThemeName): void {
	if (typeof document === "undefined") return;
	document.documentElement.dataset.uiTheme = theme;
	try {
		localStorage.setItem(UI_THEME_STORAGE_KEY, theme);
	} catch {
		// 写不进去也不影响本次生效
	}
	// 两种主题切换后都重算一次配色：自带色板的主题会清掉内联变量，
	// firefly 会重新写入 M3 映射
	applyColorScheme();
	// 福字纹样只在春节主题可选：切走后自动退回「无」
	applyTexture();
}

/** 是否允许访客切换（配置 switchable 为 false 时固定默认主题） */
export function isUiThemeSwitchable(): boolean {
	return uiThemeConfig.enable && uiThemeConfig.switchable;
}
