import {
	DARK_MODE,
	DEFAULT_THEME,
	LIGHT_MODE,
	SYSTEM_MODE,
	WALLPAPER_BANNER,
	WALLPAPER_FULLSCREEN,
	WALLPAPER_NONE,
	WALLPAPER_OVERLAY,
} from "@constants/constants";
import type {
	FullscreenWallpaperLayout,
	LIGHT_DARK_MODE,
	WALLPAPER_MODE,
} from "@/types/config";
import {
	backgroundWallpaper,
	displaySettingsConfig,
	expressiveCodeConfig,
	sakuraConfig,
	siteConfig,
	vantaBackground,
} from "../config";
import { refreshColorScheme } from "./color-scheme-utils";
import { isHomePage as checkIsHomePage } from "./layout-utils";

// Declare global functions
declare global {
	interface Window {
		initSemifullScrollDetection?: () => void;
		semifullScrollHandler?: () => void;
	}
}

// 卡片装饰模式：soft = 柔和蓝调（蓝调边框 + 分层柔和阴影），flat = 轻薄边框（细边框、无阴影）
const CARD_DECORATION_MODE_KEY = "cardDecorationMode";
export type CardDecorationMode = "soft" | "flat";

/**
 * 读取卡片装饰模式。
 * 无存储或读取失败时回退到 "flat"（轻薄边框），与源项目保持一致。
 */
export function getStoredCardDecorationMode(): CardDecorationMode {
	if (typeof window === "undefined") return "flat";
	try {
		return window.localStorage.getItem(CARD_DECORATION_MODE_KEY) === "soft"
			? "soft"
			: "flat";
	} catch {
		return "flat";
	}
}

/**
 * 应用卡片装饰模式：写入 <html data-card-decoration="..."> 并持久化到 localStorage。
 * localStorage 不可用时，本次页面访问内依然生效。
 */
export function setCardDecorationMode(mode: CardDecorationMode): void {
	const safeMode: CardDecorationMode = mode === "flat" ? "flat" : "soft";
	if (typeof document !== "undefined") {
		document.documentElement.setAttribute("data-card-decoration", safeMode);
	}
	try {
		if (typeof window !== "undefined") {
			window.localStorage.setItem(CARD_DECORATION_MODE_KEY, safeMode);
		}
	} catch {
		// 存储不可用时，当前页面的外观变更仍然生效
	}
}

export function getDefaultHue(): number {
	const fallback = "250";
	// 检查是否在浏览器环境中
	if (typeof document === "undefined") {
		return Number.parseInt(fallback, 10);
	}
	const configCarrier = document.getElementById("config-carrier");
	return Number.parseInt(configCarrier?.dataset.hue || fallback, 10);
}

export function getDefaultTheme(): LIGHT_DARK_MODE {
	// 如果配置文件中设置了 defaultMode，使用配置的值
	// 否则使用 DEFAULT_THEME（向后兼容）
	return siteConfig.themeColor.defaultMode ?? DEFAULT_THEME;
}

// 获取系统主题
export function getSystemTheme(): LIGHT_DARK_MODE {
	if (typeof window === "undefined") {
		return LIGHT_MODE;
	}
	return window.matchMedia("(prefers-color-scheme: dark)").matches
		? DARK_MODE
		: LIGHT_MODE;
}

// 解析主题（如果是system模式，则获取系统主题）
export function resolveTheme(theme: LIGHT_DARK_MODE): LIGHT_DARK_MODE {
	if (theme === SYSTEM_MODE) {
		return getSystemTheme();
	}
	return theme;
}

export function getHue(): number {
	// 先检查全局对象
	if (typeof window === "undefined" || !window.localStorage) {
		return getDefaultHue();
	}
	const stored = localStorage.getItem("hue");
	return stored ? Number.parseInt(stored, 10) : getDefaultHue();
}

export function setHue(hue: number): void {
	// 先检查是否在浏览器环境
	if (
		typeof window === "undefined" ||
		!window.localStorage ||
		typeof document === "undefined"
	) {
		return;
	}
	localStorage.setItem("hue", String(hue));
	const r = document.querySelector(":root") as HTMLElement;
	if (!r) {
		return;
	}
	r.style.setProperty("--hue", String(hue));
	// 色相是 M3 配色的源色，变化后需要重新生成角色色（Color Style/Spec 启用时）
	refreshColorScheme();
}

export function applyThemeToDocument(theme: LIGHT_DARK_MODE): void {
	// 检查是否在浏览器环境中
	if (typeof document === "undefined") {
		return;
	}

	// 解析主题
	const resolvedTheme = resolveTheme(theme);

	// 获取当前主题状态的完整信息
	const currentIsDark = document.documentElement.classList.contains("dark");
	const currentTheme = document.documentElement.getAttribute("data-theme");

	// 计算目标主题状态
	let targetIsDark = false; // 初始化默认值
	switch (resolvedTheme) {
		case LIGHT_MODE:
			targetIsDark = false;
			break;
		case DARK_MODE:
			targetIsDark = true;
			break;
		default:
			// 处理默认情况，使用当前主题状态
			targetIsDark = currentIsDark;
			break;
	}

	// 检测是否真的需要主题切换：
	// 1. dark类状态是否改变
	// 2. expressiveCode主题是否需要更新
	const needsThemeChange = currentIsDark !== targetIsDark;
	const expectedTheme = targetIsDark
		? expressiveCodeConfig.darkTheme
		: expressiveCodeConfig.lightTheme;
	const needsCodeThemeUpdate = currentTheme !== expectedTheme;

	// 如果既不需要主题切换也不需要代码主题更新，直接返回
	if (!needsThemeChange && !needsCodeThemeUpdate) {
		return;
	}

	// 批量 DOM 操作，减少重绘
	if (needsThemeChange) {
		// 添加过渡保护类（但会导致大量重绘，所以使用更轻量的方式）
		// document.documentElement.classList.add("is-theme-transitioning");

		// 直接切换主题，利用 CSS 变量的特性让浏览器优化过渡
		if (targetIsDark) {
			document.documentElement.classList.add("dark");
		} else {
			document.documentElement.classList.remove("dark");
		}
	}

	// Set the theme for Expressive Code based on current mode
	if (needsCodeThemeUpdate) {
		document.documentElement.setAttribute("data-theme", expectedTheme);
	}

	// 明暗变化会让 M3 重新选取角色色（深/浅色方案不同），需刷新
	if (needsThemeChange) {
		refreshColorScheme();
	}
}

// 系统主题监听器引用
let systemThemeListener:
	| ((e: MediaQueryListEvent | MediaQueryList) => void)
	| null = null;

export function setTheme(theme: LIGHT_DARK_MODE): void {
	// 检查是否在浏览器环境中
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}

	// 先应用主题
	applyThemeToDocument(theme);

	// 用户偏好与 data-theme（代码高亮主题）分离，显式记录便于调试
	document.documentElement.setAttribute("data-mode", theme);

	// 保存到localStorage
	localStorage.setItem("theme", theme);

	// 如果切换到 system 模式，需要监听系统主题变化
	if (theme === SYSTEM_MODE) {
		setupSystemThemeListener();
	} else {
		// 如果切换其他模式，移除系统主题监听
		cleanupSystemThemeListener();
	}
}

// 设置系统主题监听器
export function setupSystemThemeListener(): void {
	// 先清理之前的监听器
	cleanupSystemThemeListener();

	if (typeof window === "undefined") {
		return;
	}

	const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

	// 处理系统主题变化的回调
	const handleSystemThemeChange = (e: MediaQueryListEvent | MediaQueryList) => {
		const isDark = e.matches;
		const currentIsDark = document.documentElement.classList.contains("dark");

		// 如果主题状态没有变化，直接返回
		if (currentIsDark === isDark) {
			return;
		}

		// 直接应用系统主题，不使用过渡保护类以避免大量重绘
		if (isDark) {
			document.documentElement.classList.add("dark");
		} else {
			document.documentElement.classList.remove("dark");
		}

		// Set the theme for Expressive Code
		const expressiveTheme = isDark
			? expressiveCodeConfig.darkTheme
			: expressiveCodeConfig.lightTheme;
		document.documentElement.setAttribute("data-theme", expressiveTheme);

		// 触发自定义事件通知其他组件（仅在真正切换时触发）
		window.dispatchEvent(new CustomEvent("theme-change"));

		// 明暗变化会让 M3 重新选取角色色，需刷新
		refreshColorScheme();
	};

	// 立即调用一次以设置初始状态
	handleSystemThemeChange(mediaQuery);

	// 监听系统主题变化（现代浏览器）
	if (mediaQuery.addEventListener) {
		mediaQuery.addEventListener("change", handleSystemThemeChange);
	} else {
		// 兼容旧浏览器
		mediaQuery.addListener(handleSystemThemeChange);
	}

	systemThemeListener = handleSystemThemeChange;
}

// 清理系统主题监听器
function cleanupSystemThemeListener() {
	if (typeof window === "undefined" || !systemThemeListener) {
		return;
	}

	const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

	if (mediaQuery.removeEventListener) {
		mediaQuery.removeEventListener("change", systemThemeListener);
	} else {
		// 兼容旧浏览器
		mediaQuery.removeListener(systemThemeListener);
	}

	systemThemeListener = null;
}

export function getStoredTheme(): LIGHT_DARK_MODE {
	// 检查是否在浏览器环境中
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultTheme();
	}
	return (
		(localStorage.getItem("theme") as LIGHT_DARK_MODE) || getDefaultTheme()
	);
}

// 初始化主题监听器（用于页面加载后）
export function initThemeListener(): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return;
	}

	const theme = getStoredTheme();
	document.documentElement.setAttribute("data-mode", theme);

	// 如果主题是 system 模式，需要监听系统主题变化
	if (theme === SYSTEM_MODE) {
		setupSystemThemeListener();
	}
}

// Wallpaper mode functions

/**
 * 同步首页标题显示（hidden 类）：首页 + banner/fullscreen 模式显示标题，其余情况隐藏。
 * SSR 按 config 默认模式渲染 hidden（默认 overlay/none 时带 hidden），而模式可运行时切换、
 * 页面也会经 Swup 切换（body.is-home 变化），因此需要按当前 mode + 是否首页重新计算。
 * 标题开关（user-hidden 类）独立控制，不受影响。
 */
export function syncBannerHomeTextVisibility(): void {
	const overlay = document.querySelector(
		".banner-home-text-overlay",
	) as HTMLElement | null;
	if (!overlay) return;
	const mode = document.documentElement.getAttribute("data-wallpaper-mode");
	const isHome = checkIsHomePage(window.location.pathname);
	const show =
		isHome && (mode === WALLPAPER_BANNER || mode === WALLPAPER_FULLSCREEN);
	overlay.classList.toggle("hidden", !show);
}

export function getDefaultFullscreenLayout(): FullscreenWallpaperLayout {
	return backgroundWallpaper.fullscreen?.layout ?? "classic";
}

export function getStoredFullscreenLayout(): FullscreenWallpaperLayout {
	const defaultLayout = getDefaultFullscreenLayout();
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return defaultLayout;
	}
	const isSwitchable = displaySettingsConfig.fullscreenLayoutSwitchable;
	if (!isSwitchable) {
		localStorage.removeItem("fullscreenLayout");
		return defaultLayout;
	}
	const stored = localStorage.getItem("fullscreenLayout");
	return stored === "hero" || stored === "classic" ? stored : defaultLayout;
}

export function applyFullscreenLayoutToDocument(
	layout: FullscreenWallpaperLayout,
	animate = true,
): void {
	if (typeof document === "undefined") return;

	const safeLayout: FullscreenWallpaperLayout =
		layout === "hero" ? "hero" : "classic";
	const html = document.documentElement;
	if (animate) {
		html.classList.add("is-fullscreen-layout-transitioning");
		window.setTimeout(() => {
			html.classList.remove("is-fullscreen-layout-transitioning");
		}, 520);
	}
	html.setAttribute("data-fullscreen-layout", safeLayout);

	const mode = html.getAttribute("data-wallpaper-mode");
	const transparent =
		mode === WALLPAPER_OVERLAY ||
		(mode === WALLPAPER_FULLSCREEN && safeLayout === "hero");
	document.body?.classList.toggle("wallpaper-transparent", transparent);
	window.dispatchEvent(
		new CustomEvent("fullscreenLayoutChange", {
			detail: { layout: safeLayout },
		}),
	);
}

export function setFullscreenLayout(layout: FullscreenWallpaperLayout): void {
	const safeLayout: FullscreenWallpaperLayout =
		layout === "hero" ? "hero" : "classic";
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("fullscreenLayout", safeLayout);
	}
	applyFullscreenLayoutToDocument(safeLayout);
}

export function applyWallpaperModeToDocument(
	mode: WALLPAPER_MODE,
	animate = true,
): void {
	const html = document.documentElement;
	const isHeroFullscreen =
		html.getAttribute("data-fullscreen-layout") === "hero";

	// 先启用过渡类再设置模式：确保 --content-top 变化时 top 过渡已激活（否则位置瞬间到位不动画）
	if (animate) {
		html.classList.add("is-wallpaper-transitioning");
		window.setTimeout(
			() => html.classList.remove("is-wallpaper-transitioning"),
			520,
		);
	}

	html.setAttribute("data-wallpaper-mode", mode);

	// 首页标题显示：按当前模式 + 是否首页同步 hidden 类（SSR 按 config 默认模式渲染 hidden，
	// 模式运行时切换后需同步）。
	syncBannerHomeTextVisibility();

	// 卡片透明类：唯一运行时写入者（解析期由 body 起始脚本写入）
	const transparent =
		mode === WALLPAPER_OVERLAY ||
		(mode === WALLPAPER_FULLSCREEN && isHeroFullscreen);
	document.body.classList.toggle("wallpaper-transparent", transparent);

	updateNavbarTransparency(mode);
	window.dispatchEvent(
		new CustomEvent("wallpaperModeChange", { detail: { mode } }),
	);
}

export function updateNavbarTransparency(mode: WALLPAPER_MODE): void {
	const navbar = document.getElementById("navbar");
	if (!navbar) return;

	let transparentMode: string;
	let blurAmount: number;

	// 根据当前壁纸模式设置导航栏透明模式和模糊效果
	if (mode === WALLPAPER_OVERLAY) {
		// 全屏透明模式
		transparentMode = "none";
		blurAmount = 0;
	} else if (mode === WALLPAPER_NONE) {
		// 纯色背景模式
		transparentMode = "none";
		blurAmount = 0;
	} else if (mode === WALLPAPER_FULLSCREEN) {
		// 全屏壁纸：首页 + semifull 动态透明，其余半透明玻璃
		const isHomePage = checkIsHomePage(window.location.pathname);
		const fsMode =
			backgroundWallpaper.fullscreen?.navbar?.transparentMode || "semifull";
		const glassBlur = backgroundWallpaper.fullscreen?.navbar?.blur ?? 20;
		transparentMode = fsMode === "semifull" && isHomePage ? "semifull" : "semi";
		blurAmount = glassBlur;
	} else {
		// Banner模式：semifull 仅首页动态，非首页与 fullscreen 一致为半透明
		const isHomePage = checkIsHomePage(window.location.pathname);
		const tMode = backgroundWallpaper.banner?.navbar?.transparentMode || "semi";
		transparentMode = tMode === "semifull" && !isHomePage ? "semi" : tMode;
		blurAmount = backgroundWallpaper.banner?.navbar?.blur ?? 20;
	}

	// 更新导航栏的透明模式属性
	navbar.setAttribute("data-transparent-mode", transparentMode);
	// 用户液态玻璃模糊度覆盖（设置面板滑块写入 localStorage），仅作用于玻璃态（blur > 0）
	const storedGlassBlur = readNavbarGlassBlurOverride();
	const effectiveBlur =
		blurAmount > 0 && storedGlassBlur !== null ? storedGlassBlur : blurAmount;
	navbar.style.setProperty("--navbar-glass-blur", `${effectiveBlur}px`);
	// 镜像到 :root：卡片等导航栏外的玻璃面读同一个模糊度（全站玻璃统一）
	document.documentElement.style.setProperty(
		"--navbar-glass-blur",
		`${effectiveBlur}px`,
	);
	// 同步玻璃面开关与折射总开关（Swup 切页 / 模式切换后保持一致）
	// 玻璃面是否存在只取决于模式，与模糊度无关：blur=0 只是去掉霜化模糊，仍保留液态折射
	const glassOn =
		mode !== WALLPAPER_NONE &&
		!(mode === WALLPAPER_BANNER && transparentMode === "none");
	navbar.setAttribute("data-glass", glassOn ? "on" : "off");
	applyNavbarGlassDistortionFlag(glassOn);
	// 面板毛玻璃跟随用户覆盖（仅存在覆盖时，避免覆盖 Layout SSR 注入的配置默认值）
	if (storedGlassBlur !== null) {
		document.documentElement.style.setProperty(
			"--navbar-panel-blur",
			`${Math.max(effectiveBlur, 2)}px`,
		);
	}

	// 移除现有的透明模式类
	navbar.classList.remove(
		"navbar-transparent-semi",
		"navbar-transparent-full",
		"navbar-transparent-semifull",
	);

	// 移除scrolled类
	navbar.classList.remove("scrolled");

	// 滚动检测功能
	if (
		transparentMode === "semifull" &&
		(mode === WALLPAPER_BANNER || mode === WALLPAPER_FULLSCREEN) &&
		typeof window.initSemifullScrollDetection === "function"
	) {
		// 在Banner和全屏壁纸模式的semifull下启用滚动检测
		window.initSemifullScrollDetection();
	} else if (window.semifullScrollHandler) {
		// 移除滚动监听器
		window.removeEventListener("scroll", window.semifullScrollHandler);
		delete window.semifullScrollHandler;
	}
}

export function setWallpaperMode(mode: WALLPAPER_MODE): void {
	// 检查是否在浏览器环境中
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("wallpaperMode", mode);
	applyWallpaperModeToDocument(mode);
}

export function initWallpaperMode(): void {
	// 初始化透明模式参数（透明度/模糊度/卡片透明度）
	applyStoredOverlaySettingsToDocument();
	const storedMode = getStoredWallpaperMode();
	applyWallpaperModeToDocument(storedMode, false);
}

export function getStoredWallpaperMode(): WALLPAPER_MODE {
	// 检查是否在浏览器环境中
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return backgroundWallpaper.mode;
	}

	const isSwitchable = displaySettingsConfig.wallpaperModeSwitchable;
	if (!isSwitchable) {
		localStorage.removeItem("wallpaperMode");
		return backgroundWallpaper.mode;
	}

	return (
		(localStorage.getItem("wallpaperMode") as WALLPAPER_MODE) ||
		backgroundWallpaper.mode
	);
}

// Overlay settings functions
function clampNumber(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function getDefaultOverlayOpacity(): number {
	return backgroundWallpaper.overlay?.opacity ?? 0.8;
}

export function getDefaultOverlayBlur(): number {
	return backgroundWallpaper.overlay?.blur ?? 0;
}

export function getDefaultOverlayCardOpacity(): number {
	return backgroundWallpaper.overlay?.cardOpacity ?? 0.6;
}

export function getStoredOverlayOpacity(): number {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultOverlayOpacity();
	}
	const stored = localStorage.getItem("overlayOpacity");
	if (stored === null) {
		return getDefaultOverlayOpacity();
	}
	const parsed = Number.parseFloat(stored);
	if (Number.isNaN(parsed)) {
		return getDefaultOverlayOpacity();
	}
	return clampNumber(parsed, 0, 1);
}

export function getStoredOverlayBlur(): number {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultOverlayBlur();
	}
	const stored = localStorage.getItem("overlayBlur");
	if (stored === null) {
		return getDefaultOverlayBlur();
	}
	const parsed = Number.parseFloat(stored);
	if (Number.isNaN(parsed)) {
		return getDefaultOverlayBlur();
	}
	return clampNumber(parsed, 0, 20);
}

export function getStoredOverlayCardOpacity(): number {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultOverlayCardOpacity();
	}
	const stored = localStorage.getItem("overlayCardOpacity");
	if (stored === null) {
		return getDefaultOverlayCardOpacity();
	}
	const parsed = Number.parseFloat(stored);
	if (Number.isNaN(parsed)) {
		return getDefaultOverlayCardOpacity();
	}
	return clampNumber(parsed, 0, 1);
}

export function applyOverlayOpacityToDocument(opacity: number): void {
	if (typeof document === "undefined") {
		return;
	}
	const safeOpacity = clampNumber(opacity, 0, 1);
	const wallpaperWrapper = document.getElementById("wallpaper-wrapper");
	if (wallpaperWrapper) {
		wallpaperWrapper.style.setProperty(
			"--overlay-opacity",
			String(safeOpacity),
		);
	}
}

export function applyOverlayBlurToDocument(blur: number): void {
	if (typeof document === "undefined") {
		return;
	}
	const safeBlur = clampNumber(blur, 0, 20);
	const wallpaperWrapper = document.getElementById("wallpaper-wrapper");
	if (wallpaperWrapper) {
		wallpaperWrapper.style.setProperty("--overlay-blur", `${safeBlur}px`);
	}
}

export function applyOverlayCardOpacityToDocument(cardOpacity: number): void {
	if (typeof document === "undefined") {
		return;
	}
	const safeCardOpacity = clampNumber(cardOpacity, 0, 1);
	document.documentElement.style.setProperty(
		"--card-transparent-opacity",
		String(safeCardOpacity),
	);
}

export function setOverlayOpacity(opacity: number): void {
	const safeOpacity = clampNumber(opacity, 0, 1);
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("overlayOpacity", String(safeOpacity));
	}
	applyOverlayOpacityToDocument(safeOpacity);
}

export function setOverlayBlur(blur: number): void {
	const safeBlur = clampNumber(blur, 0, 20);
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("overlayBlur", String(safeBlur));
	}
	applyOverlayBlurToDocument(safeBlur);
}

export function setOverlayCardOpacity(cardOpacity: number): void {
	const safeCardOpacity = clampNumber(cardOpacity, 0, 1);
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("overlayCardOpacity", String(safeCardOpacity));
	}
	applyOverlayCardOpacityToDocument(safeCardOpacity);
}

export function applyStoredOverlaySettingsToDocument(): void {
	applyOverlayOpacityToDocument(getStoredOverlayOpacity());
	applyOverlayBlurToDocument(getStoredOverlayBlur());
	applyOverlayCardOpacityToDocument(getStoredOverlayCardOpacity());
}

// ── 液态玻璃参数（导航栏 / 面板 / 首页标题图标共用）──────────────────
export const NAVBAR_GLASS_DEFAULT_SCALE = 150;
export const NAVBAR_GLASS_DEFAULT_FREQUENCY = 0.01;
const NAVBAR_GLASS_MAX_BLUR = 30;
const NAVBAR_GLASS_MAX_SCALE = 200;
const NAVBAR_GLASS_MIN_FREQUENCY = 0.002;
const NAVBAR_GLASS_MAX_FREQUENCY = 0.03;

export function getDefaultNavbarGlassBlur(): number {
	return backgroundWallpaper.banner?.navbar?.blur ?? 20;
}

/** 读取用户覆盖的模糊度；未覆盖时返回 null（与"回退到配置默认值"区分开） */
function readNavbarGlassBlurOverride(): number | null {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return null;
	}
	const stored = localStorage.getItem("navbarGlassBlur");
	if (stored === null) {
		return null;
	}
	const parsed = Number.parseFloat(stored);
	if (Number.isNaN(parsed)) {
		return null;
	}
	return clampNumber(parsed, 0, NAVBAR_GLASS_MAX_BLUR);
}

export function getStoredNavbarGlassBlur(): number {
	return readNavbarGlassBlurOverride() ?? getDefaultNavbarGlassBlur();
}

export function getStoredNavbarGlassScale(): number {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return NAVBAR_GLASS_DEFAULT_SCALE;
	}
	const stored = localStorage.getItem("navbarGlassScale");
	if (stored === null) {
		return NAVBAR_GLASS_DEFAULT_SCALE;
	}
	const parsed = Number.parseFloat(stored);
	if (Number.isNaN(parsed)) {
		return NAVBAR_GLASS_DEFAULT_SCALE;
	}
	return clampNumber(parsed, 0, NAVBAR_GLASS_MAX_SCALE);
}

export function getStoredNavbarGlassFrequency(): number {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return NAVBAR_GLASS_DEFAULT_FREQUENCY;
	}
	const stored = localStorage.getItem("navbarGlassFrequency");
	if (stored === null) {
		return NAVBAR_GLASS_DEFAULT_FREQUENCY;
	}
	const parsed = Number.parseFloat(stored);
	if (Number.isNaN(parsed)) {
		return NAVBAR_GLASS_DEFAULT_FREQUENCY;
	}
	return clampNumber(parsed, NAVBAR_GLASS_MIN_FREQUENCY, NAVBAR_GLASS_MAX_FREQUENCY);
}

/** 判断当前壁纸/透明模式下是否存在玻璃面（与模糊度无关：blur=0 仍保留液态折射） */
function navbarGlassSurfaceOn(): boolean {
	if (typeof document === "undefined") {
		return false;
	}
	const mode = document.documentElement.getAttribute("data-wallpaper-mode");
	if (mode === "none") {
		return false;
	}
	const navbar = document.getElementById("navbar");
	// banner 的 transparentMode=none 不渲染玻璃；overlay 的 data-transparent-mode 同样是 "none"，
	// 但它是全屏透明壁纸模式，毛玻璃由 main.css 强制提供
	if (
		mode === WALLPAPER_BANNER &&
		navbar?.getAttribute("data-transparent-mode") === "none"
	) {
		return false;
	}
	return true;
}

/** data-glass-distortion 挂在 :root 上，导航栏/面板/首页图标共用同一开关 */
function applyNavbarGlassDistortionFlag(glassOn: boolean): void {
	const scale = getStoredNavbarGlassScale();
	document.documentElement.setAttribute(
		"data-glass-distortion",
		glassOn && scale > 0 ? "on" : "off",
	);
}

export function applyNavbarGlassBlurToDocument(blur: number): void {
	if (typeof document === "undefined") {
		return;
	}
	const safeBlur = clampNumber(blur, 0, NAVBAR_GLASS_MAX_BLUR);
	const navbar = document.getElementById("navbar");
	navbar?.style.setProperty("--navbar-glass-blur", `${safeBlur}px`);
	// 镜像到 :root：卡片等导航栏外的玻璃面读同一个模糊度（全站玻璃统一）
	document.documentElement.style.setProperty(
		"--navbar-glass-blur",
		`${safeBlur}px`,
	);
	// 面板毛玻璃跟随调节，带 2px 最小值（与 Layout.astro 的 SSR 注入规则一致）
	document.documentElement.style.setProperty(
		"--navbar-panel-blur",
		`${Math.max(safeBlur, 2)}px`,
	);
	const glassOn = navbarGlassSurfaceOn();
	navbar?.setAttribute("data-glass", glassOn ? "on" : "off");
	applyNavbarGlassDistortionFlag(glassOn);
}

export function applyNavbarGlassParamsToDocument(
	scale: number,
	frequency: number,
): void {
	if (typeof document === "undefined") {
		return;
	}
	const safeScale = clampNumber(scale, 0, NAVBAR_GLASS_MAX_SCALE);
	const safeFrequency = clampNumber(
		frequency,
		NAVBAR_GLASS_MIN_FREQUENCY,
		NAVBAR_GLASS_MAX_FREQUENCY,
	);
	// 同步导航栏滤镜（卡片的液态折射由壁纸层承担，共用这组参数）
	for (const id of ["navbar-glass-distortion"]) {
		const turbulence = document.querySelector(`#${id} feTurbulence`);
		turbulence?.setAttribute(
			"baseFrequency",
			`${safeFrequency} ${safeFrequency.toFixed(4)}`,
		);
		const displacement = document.querySelector(`#${id} feDisplacementMap`);
		displacement?.setAttribute("scale", String(Math.round(safeScale)));
	}
	const glassOn =
		document.getElementById("navbar")?.getAttribute("data-glass") === "on";
	applyNavbarGlassDistortionFlag(glassOn);
}

export function setNavbarGlassBlur(blur: number): void {
	const safeBlur = clampNumber(blur, 0, NAVBAR_GLASS_MAX_BLUR);
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("navbarGlassBlur", String(safeBlur));
	}
	applyNavbarGlassBlurToDocument(safeBlur);
}

export function setNavbarGlassScale(scale: number): void {
	const safeScale = clampNumber(scale, 0, NAVBAR_GLASS_MAX_SCALE);
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("navbarGlassScale", String(safeScale));
	}
	applyNavbarGlassParamsToDocument(safeScale, getStoredNavbarGlassFrequency());
}

export function setNavbarGlassFrequency(frequency: number): void {
	const safeFrequency = clampNumber(
		frequency,
		NAVBAR_GLASS_MIN_FREQUENCY,
		NAVBAR_GLASS_MAX_FREQUENCY,
	);
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("navbarGlassFrequency", String(safeFrequency));
	}
	applyNavbarGlassParamsToDocument(getStoredNavbarGlassScale(), safeFrequency);
}

/** 恢复默认：清除覆盖并按配置默认值重新应用 */
export function resetNavbarGlassSettings(): void {
	if (
		typeof localStorage !== "undefined" &&
		typeof localStorage.removeItem === "function"
	) {
		localStorage.removeItem("navbarGlassBlur");
		localStorage.removeItem("navbarGlassScale");
		localStorage.removeItem("navbarGlassFrequency");
	}
	applyNavbarGlassBlurToDocument(getDefaultNavbarGlassBlur());
	applyNavbarGlassParamsToDocument(
		NAVBAR_GLASS_DEFAULT_SCALE,
		NAVBAR_GLASS_DEFAULT_FREQUENCY,
	);
}

// Waves animation functions
export function getDefaultWavesEnabled(): boolean {
	const wavesConfig = backgroundWallpaper.common?.waves?.enable;
	if (typeof wavesConfig === "object") {
		// 如果是分设备配置，检查当前设备
		const isMobile =
			typeof window !== "undefined" ? window.innerWidth < 768 : false;
		return isMobile
			? (wavesConfig.mobile ?? false)
			: (wavesConfig.desktop ?? false);
	}
	return wavesConfig ?? false;
}

export function getStoredWavesEnabled(): boolean {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultWavesEnabled();
	}
	const stored = localStorage.getItem("wavesEnabled");
	if (stored === null) {
		return getDefaultWavesEnabled();
	}
	return stored === "true";
}

export function setWavesEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("wavesEnabled", String(enabled));
	applyWavesEnabledToDocument(enabled);
}

export function applyWavesEnabledToDocument(enabled: boolean): void {
	if (typeof document === "undefined") {
		return;
	}
	// 更新 html 属性，CSS 会立即生效
	document.documentElement.setAttribute("data-waves-enabled", String(enabled));
	// 同时更新元素样式（兼容性）
	const wavesElement = document.getElementById("header-waves");
	if (wavesElement) {
		if (enabled) {
			wavesElement.style.display = "";
			wavesElement.classList.remove("waves-disabled");
		} else {
			wavesElement.style.display = "none";
			wavesElement.classList.add("waves-disabled");
		}
	}
}

// Gradient transition functions
export function getDefaultGradientEnabled(): boolean {
	const gradientConfig = backgroundWallpaper.common?.gradient?.enable;
	if (typeof gradientConfig === "object") {
		const isMobile =
			typeof window !== "undefined" ? window.innerWidth < 768 : false;
		return isMobile
			? (gradientConfig.mobile ?? true)
			: (gradientConfig.desktop ?? true);
	}
	return gradientConfig ?? true;
}

export function getStoredGradientEnabled(): boolean {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultGradientEnabled();
	}
	const stored = localStorage.getItem("gradientEnabled");
	if (stored === null) {
		return getDefaultGradientEnabled();
	}
	return stored === "true";
}

export function setGradientEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("gradientEnabled", String(enabled));
	applyGradientEnabledToDocument(enabled);
}

export function applyGradientEnabledToDocument(enabled: boolean): void {
	if (typeof document === "undefined") {
		return;
	}
	document.documentElement.setAttribute(
		"data-gradient-enabled",
		String(enabled),
	);
	const gradientElement = document.getElementById("wallpaper-gradient");
	if (gradientElement) {
		if (enabled) {
			gradientElement.style.display = "";
			gradientElement.classList.remove("gradient-disabled");
		} else {
			gradientElement.style.display = "none";
			gradientElement.classList.add("gradient-disabled");
		}
	}
}

// Sakura effect functions
export function getDefaultSakuraEnabled(): boolean {
	return sakuraConfig?.enable ?? false;
}

export function getStoredSakuraEnabled(): boolean {
	if (typeof localStorage === "undefined") {
		return getDefaultSakuraEnabled();
	}
	const stored = localStorage.getItem("sakuraEnabled");
	if (stored === null) {
		return getDefaultSakuraEnabled();
	}
	return stored === "true";
}

export function setSakuraEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("sakuraEnabled", String(enabled));
	document.documentElement.setAttribute("data-sakura-enabled", String(enabled));
	// 实时切换樱花特效
	window.dispatchEvent(
		new CustomEvent("sakuraToggle", { detail: { enabled } }),
	);
}

// Banner title functions
export function getDefaultBannerTitleEnabled(): boolean {
	return backgroundWallpaper.common?.homeText?.enable ?? true;
}

export function getDefaultBannerCarouselEnabled(): boolean {
	return backgroundWallpaper.common?.carousel?.enable ?? false;
}

export function getStoredBannerTitleEnabled(): boolean {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultBannerTitleEnabled();
	}
	const stored = localStorage.getItem("bannerTitleEnabled");
	if (stored === null) {
		return getDefaultBannerTitleEnabled();
	}
	return stored === "true";
}

export function getStoredBannerCarouselEnabled(): boolean {
	const isSwitchable = displaySettingsConfig.bannerCarouselSwitchable;
	if (!isSwitchable) {
		return getDefaultBannerCarouselEnabled();
	}
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultBannerCarouselEnabled();
	}
	const stored = localStorage.getItem("bannerCarouselEnabled");
	if (stored === null) {
		return getDefaultBannerCarouselEnabled();
	}
	return stored === "true";
}

export function setBannerTitleEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("bannerTitleEnabled", String(enabled));
	applyBannerTitleEnabledToDocument(enabled);
}

export function setBannerCarouselEnabled(enabled: boolean): void {
	const safeEnabled = !!enabled;
	const isSwitchable = displaySettingsConfig.bannerCarouselSwitchable;
	if (
		isSwitchable &&
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("bannerCarouselEnabled", String(safeEnabled));
	}
	applyBannerCarouselEnabledToDocument(safeEnabled);
	if (typeof window !== "undefined") {
		window.dispatchEvent(
			new CustomEvent("bannerCarouselChange", {
				detail: { enabled: safeEnabled },
			}),
		);
	}
}

export function applyBannerTitleEnabledToDocument(enabled: boolean): void {
	if (typeof document === "undefined") {
		return;
	}
	// 更新 html 属性，CSS 会立即生效
	document.documentElement.setAttribute(
		"data-banner-title-enabled",
		String(enabled),
	);
	// 同时更新元素样式（兼容性）
	const bannerTextOverlay = document.querySelector(
		".banner-home-text-overlay",
	) as HTMLElement;
	if (bannerTextOverlay) {
		if (enabled) {
			bannerTextOverlay.classList.remove("user-hidden");
		} else {
			bannerTextOverlay.classList.add("user-hidden");
		}
	}
}

export function applyBannerCarouselEnabledToDocument(enabled: boolean): void {
	if (typeof document === "undefined") {
		return;
	}
	document.documentElement.setAttribute(
		"data-banner-carousel-enabled",
		String(enabled),
	);
}

// Fullscreen carousel functions
export function getDefaultFullscreenCarouselEnabled(): boolean {
	return backgroundWallpaper.fullscreen?.carousel?.enable ?? false;
}

export function getStoredFullscreenCarouselEnabled(): boolean {
	const isSwitchable =
		backgroundWallpaper.fullscreen?.carousel?.switchable ?? false;
	if (!isSwitchable) {
		return getDefaultFullscreenCarouselEnabled();
	}
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultFullscreenCarouselEnabled();
	}
	const stored = localStorage.getItem("fullscreenCarouselEnabled");
	if (stored === null) {
		return getDefaultFullscreenCarouselEnabled();
	}
	return stored === "true";
}

// Card border functions
export function getDefaultCardBorderEnabled(): boolean {
	return siteConfig.card?.border ?? false;
}

export function getStoredCardBorderEnabled(): boolean {
	if (typeof localStorage === "undefined") {
		return getDefaultCardBorderEnabled();
	}
	const stored = localStorage.getItem("cardBorderEnabled");
	if (stored === null) {
		return getDefaultCardBorderEnabled();
	}
	return stored === "true";
}

export function setFullscreenCarouselEnabled(enabled: boolean): void {
	const safeEnabled = !!enabled;
	const isSwitchable =
		backgroundWallpaper.fullscreen?.carousel?.switchable ?? false;
	if (
		isSwitchable &&
		typeof localStorage !== "undefined" &&
		typeof localStorage.setItem === "function"
	) {
		localStorage.setItem("fullscreenCarouselEnabled", String(safeEnabled));
	}
	applyFullscreenCarouselEnabledToDocument(safeEnabled);
	if (typeof window !== "undefined") {
		window.dispatchEvent(
			new CustomEvent("fullscreenCarouselChange", {
				detail: { enabled: safeEnabled },
			}),
		);
	}
}

export function applyFullscreenCarouselEnabledToDocument(
	enabled: boolean,
): void {
	if (typeof document === "undefined") {
		return;
	}
	document.documentElement.setAttribute(
		"data-fullscreen-carousel-enabled",
		String(enabled),
	);
}

// Post cover image functions
export function getDefaultPostCoverImageEnabled(): boolean {
	return siteConfig.postListLayout.showCover ?? true;
}

export function getStoredPostCoverImageEnabled(): boolean {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.getItem !== "function"
	) {
		return getDefaultPostCoverImageEnabled();
	}
	const stored = localStorage.getItem("postCoverImageEnabled");
	if (stored === null) {
		return getDefaultPostCoverImageEnabled();
	}
	return stored === "true";
}

export function setPostCoverImageEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("postCoverImageEnabled", String(enabled));
	applyPostCoverImageEnabledToDocument(enabled);
	if (typeof window !== "undefined") {
		window.dispatchEvent(
			new CustomEvent("postCoverImageChange", {
				detail: { enabled },
			}),
		);
	}
}

export function setCardBorderEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("cardBorderEnabled", String(enabled));
	if (enabled) {
		document.documentElement.classList.add("enable-card-border");
	} else {
		document.documentElement.classList.remove("enable-card-border");
	}
}

export function applyPostCoverImageEnabledToDocument(enabled: boolean): void {
	if (typeof document === "undefined") {
		return;
	}
	document.documentElement.setAttribute(
		"data-post-cover-enabled",
		String(enabled),
	);
}

// Card follow theme functions
export function getDefaultCardFollowThemeEnabled(): boolean {
	return siteConfig.card?.followTheme ?? false;
}

export function getStoredCardFollowThemeEnabled(): boolean {
	if (typeof localStorage === "undefined") {
		return getDefaultCardFollowThemeEnabled();
	}
	const stored = localStorage.getItem("cardFollowThemeEnabled");
	if (stored === null) {
		return getDefaultCardFollowThemeEnabled();
	}
	return stored === "true";
}

export function setCardFollowThemeEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("cardFollowThemeEnabled", String(enabled));
	if (enabled) {
		document.body.classList.add("card-follow-theme-hue");
	} else {
		document.body.classList.remove("card-follow-theme-hue");
	}
}

// Bubble effect functions（壁纸液体气泡）
export function getDefaultBubbleEnabled(): boolean {
	return backgroundWallpaper.common?.bubbles?.enable ?? false;
}

export function getStoredBubbleEnabled(): boolean {
	if (typeof localStorage === "undefined") {
		return getDefaultBubbleEnabled();
	}
	const stored = localStorage.getItem("bubbleEnabled");
	if (stored === null) {
		return getDefaultBubbleEnabled();
	}
	return stored === "true";
}

export function setBubbleEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("bubbleEnabled", String(enabled));
	document.documentElement.setAttribute("data-bubble-enabled", String(enabled));
	// 实时启停气泡：BubbleEffect 监听此事件
	window.dispatchEvent(
		new CustomEvent("bubbleToggle", { detail: { enabled } }),
	);
}

// Vanta 动态背景（云海）
export function getDefaultVantaEnabled(): boolean {
	return vantaBackground.enable && vantaBackground.defaultEnabled;
}

export function getStoredVantaEnabled(): boolean {
	if (typeof localStorage === "undefined") {
		return getDefaultVantaEnabled();
	}
	const stored = localStorage.getItem("vantaEnabled");
	if (stored === null) {
		return getDefaultVantaEnabled();
	}
	return stored === "true";
}

export function setVantaEnabled(enabled: boolean): void {
	if (
		typeof localStorage === "undefined" ||
		typeof localStorage.setItem !== "function"
	) {
		return;
	}
	localStorage.setItem("vantaEnabled", String(enabled));
	// 实时启停云海：VantaBackground 监听此事件
	window.dispatchEvent(
		new CustomEvent("vantaToggle", { detail: { enabled } }),
	);
}
