<script lang="ts">
import {
	WALLPAPER_BANNER,
	WALLPAPER_FULLSCREEN,
	WALLPAPER_NONE,
	WALLPAPER_OVERLAY,
} from "@constants/constants";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import {
	applyPostCoverImageEnabledToDocument,
	getDefaultBannerCarouselEnabled,
	getDefaultBannerTitleEnabled,
	getDefaultCardBorderEnabled,
	getDefaultCardFollowThemeEnabled,
	getDefaultFullscreenCarouselEnabled,
	getDefaultFullscreenLayout,
	getDefaultGradientEnabled,
	getDefaultHue,
	getDefaultOverlayBlur,
	getDefaultOverlayCardOpacity,
	getDefaultOverlayOpacity,
	getDefaultPostCoverImageEnabled,
	getDefaultSakuraEnabled,
	getDefaultWavesEnabled,
	getDefaultBubbleEnabled,
	getDefaultVantaEnabled,
	getHue,
	getStoredBannerCarouselEnabled,
	getStoredBannerTitleEnabled,
	getStoredCardBorderEnabled,
	getStoredCardDecorationMode,
	getStoredCardFollowThemeEnabled,
	getStoredFullscreenCarouselEnabled,
	getStoredFullscreenLayout,
	getStoredGradientEnabled,
	getStoredOverlayBlur,
	getStoredOverlayCardOpacity,
	getStoredOverlayOpacity,
	getStoredPostCoverImageEnabled,
	getStoredSakuraEnabled,
	getStoredWallpaperMode,
	getStoredWavesEnabled,
	getStoredBubbleEnabled,
	getStoredVantaEnabled,
	setBannerCarouselEnabled,
	setBannerTitleEnabled,
	setCardBorderEnabled,
	setCardDecorationMode,
	setCardFollowThemeEnabled,
	setFullscreenCarouselEnabled,
	setFullscreenLayout,
	setGradientEnabled,
	setHue,
	setOverlayBlur,
	setOverlayCardOpacity,
	setOverlayOpacity,
	setPostCoverImageEnabled,
	setSakuraEnabled,
	setWallpaperMode,
	setWavesEnabled,
	setBubbleEnabled,
	setVantaEnabled,
	getDefaultNavbarGlassBlur,
	getStoredNavbarGlassBlur,
	getStoredNavbarGlassScale,
	getStoredNavbarGlassFrequency,
	NAVBAR_GLASS_DEFAULT_SCALE,
	NAVBAR_GLASS_DEFAULT_FREQUENCY,
	resetNavbarGlassSettings,
	setNavbarGlassBlur,
	setNavbarGlassScale,
	setNavbarGlassFrequency,
} from "@utils/setting-utils";
import { onMount } from "svelte";
import Icon from "@/components/common/Icon.svelte";
import FontSwitch from "@/components/controls/FontSwitch.svelte";
import {
	backgroundWallpaper,
	colorSchemeConfig,
	displaySettingsConfig,
	fontConfig,
	siteConfig,
	uiThemeConfig,
	vantaBackground,
} from "@/config";
import type { FullscreenWallpaperLayout, WALLPAPER_MODE } from "@/types/config";
import type {
	ColorSpec,
	ColorStyle,
	TexturePreset,
} from "@/types/colorSchemeConfig";
import {
	resolveDefaultFontMode,
	resolveFontSwitchOptions,
} from "@/utils/fontHelper";
import {
	buildSchemePreview,
	COLOR_SPEC_ORDER,
	COLOR_STYLE_ORDER,
	getColorSpec,
	getColorStyle,
	getDefaultColorSpec,
	getDefaultColorStyle,
	getDefaultTextureOpacity,
	getDefaultTexturePreset,
	getTextureOpacity,
	getTexturePreset,
	setColorSpec,
	setColorStyle,
	setTextureOpacity,
	setTexturePreset,
	getAvailableTexturePresets,
} from "@/utils/color-scheme-utils";
import {
	getUiTheme,
	isUiThemeSwitchable,
	setUiTheme,
	UI_THEME_OPTIONS,
} from "@/utils/ui-theme-utils";
import { isPresetPaletteTheme } from "@/types/uiThemeConfig";

type OverlaySliderItem = {
	key: "opacity" | "blur" | "cardOpacity";
	enabled: boolean;
	label: string;
	displayValue: string;
	ariaLabel: string;
	min: number;
	max: number;
	step: number;
	value: number;
	onValueChange: (value: number) => void;
};

type TabKey = "appearance" | "wallpaper" | "effects";

let hue = $state(getHue());
const defaultHue = getDefaultHue();
let wallpaperMode: WALLPAPER_MODE = $state(backgroundWallpaper.mode);
const defaultWallpaperMode = backgroundWallpaper.mode;
let fullscreenLayout: FullscreenWallpaperLayout = $state(
	getDefaultFullscreenLayout(),
);
const defaultFullscreenLayout = getDefaultFullscreenLayout();
let currentLayout: "list" | "grid" = $state("list");
const defaultLayout = siteConfig.postListLayout.defaultMode;
const mobileDefaultLayout =
	siteConfig.postListLayout.mobileDefaultMode || defaultLayout;
let mounted = $state(false);
let isSmallScreen = $state(
	typeof window !== "undefined" ? window.innerWidth < 1200 : false,
);
let isMobileWidth = $state(
	typeof window !== "undefined" ? window.innerWidth < 780 : false,
);
let isMobileViewport = $state(
	typeof window !== "undefined" ? window.innerWidth < 1024 : false,
);
let isSwitching = $state(false);
let wavesEnabled = $state(true);
const defaultWavesEnabled = getDefaultWavesEnabled();
let bubbleEnabled = $state(true);
const defaultBubbleEnabled = getDefaultBubbleEnabled();
let vantaEnabled = $state(getDefaultVantaEnabled());
const defaultVantaEnabled = getDefaultVantaEnabled();
let gradientEnabled = $state(true);
const defaultGradientEnabled = getDefaultGradientEnabled();
let bannerTitleEnabled = $state(true);
const defaultBannerTitleEnabled = getDefaultBannerTitleEnabled();
let bannerCarouselEnabled = $state(true);
const defaultBannerCarouselEnabled = getDefaultBannerCarouselEnabled();
let fullscreenCarouselEnabled = $state(true);
const defaultFullscreenCarouselEnabled = getDefaultFullscreenCarouselEnabled();
let sakuraEnabled = $state(true);
const defaultSakuraEnabled = getDefaultSakuraEnabled();
let overlayOpacity = $state(getDefaultOverlayOpacity());
const defaultOverlayOpacity = getDefaultOverlayOpacity();
let overlayBlur = $state(getDefaultOverlayBlur());
const defaultOverlayBlur = getDefaultOverlayBlur();
let overlayCardOpacity = $state(getDefaultOverlayCardOpacity());
const defaultOverlayCardOpacity = getDefaultOverlayCardOpacity();
// 液态玻璃参数（blur 走 CSS 变量；折射参数由 setting-utils 同步到 SVG 滤镜属性）
let glassBlur = $state(getDefaultNavbarGlassBlur());
const defaultGlassBlur = getDefaultNavbarGlassBlur();
let glassScale = $state(NAVBAR_GLASS_DEFAULT_SCALE);
const defaultGlassScale = NAVBAR_GLASS_DEFAULT_SCALE;
let glassFrequency = $state(NAVBAR_GLASS_DEFAULT_FREQUENCY);
const defaultGlassFrequency = NAVBAR_GLASS_DEFAULT_FREQUENCY;
let postCoverImageEnabled = $state(true);
const defaultPostCoverImageEnabled = getDefaultPostCoverImageEnabled();
let cardBorderEnabled = $state(false);
const defaultCardBorderEnabled = getDefaultCardBorderEnabled();
let cardFollowThemeEnabled = $state(false);
const defaultCardFollowThemeEnabled = getDefaultCardFollowThemeEnabled();
// 卡片装饰模式：柔和蓝调（蓝调边框 + 分层柔和阴影）/ 轻薄边框（细边框、无阴影）
let cardDecorationMode = $state<"soft" | "flat">("flat");

// ── 界面主题（UI Theme）：动物岛 / 新春 / 原生 ──────────────────────
let uiTheme = $state(getUiTheme());
const showUiTheme = isUiThemeSwitchable();

// ── Color Style / Color Spec / Background Texture ──────────────────────
let colorStyle = $state<ColorStyle>(getDefaultColorStyle());
const defaultColorStyle = getDefaultColorStyle();
let colorSpec = $state<ColorSpec>(getDefaultColorSpec());
const defaultColorSpec = getDefaultColorSpec();
let texturePreset = $state<TexturePreset>(getDefaultTexturePreset());
const defaultTexturePreset = getDefaultTexturePreset();
let textureOpacity = $state(getDefaultTextureOpacity());
const defaultTextureOpacity = getDefaultTextureOpacity();

/** 当前是否暗色 —— 配色预览需要按亮/暗分别取色 */
let isDarkTheme = $state(false);

/**
 * 9 种 Color Style 的色板预览（每格 3 个色点，与 Shirone 的网格布局一致）。
 * 跟随当前色相与明暗，切换风格时即时反映实际效果。
 */
const colorStylePreviews = $derived.by(() => {
	const currentHue = typeof hue === "number" ? hue : getDefaultHue();
	return COLOR_STYLE_ORDER.map((style) => ({
		style,
		colors: buildSchemePreview(style, colorSpec, isDarkTheme, currentHue),
	}));
});

function selectColorStyle(style: ColorStyle) {
	if (colorStyle === style) return;
	colorStyle = style;
	setColorStyle(style);
}

function selectColorSpec(spec: ColorSpec) {
	if (colorSpec === spec) return;
	colorSpec = spec;
	setColorSpec(spec);
}

function selectTexturePreset(preset: TexturePreset) {
	if (texturePreset === preset) return;
	texturePreset = preset;
	setTexturePreset(preset);
}

function resetColorStyle() {
	colorStyle = defaultColorStyle;
	setColorStyle(defaultColorStyle);
}

function resetColorSpec() {
	colorSpec = defaultColorSpec;
	setColorSpec(defaultColorSpec);
}

function resetTexturePreset() {
	texturePreset = defaultTexturePreset;
	setTexturePreset(defaultTexturePreset);
}

/** Color Style → i18n 标签键 */
const colorStyleLabelKey: Record<ColorStyle, I18nKey> = {
	tonalSpot: I18nKey.colorStyleTonalSpot,
	vibrant: I18nKey.colorStyleVibrant,
	content: I18nKey.colorStyleContent,
	expressive: I18nKey.colorStyleExpressive,
	rainbow: I18nKey.colorStyleRainbow,
	fruitSalad: I18nKey.colorStyleFruitSalad,
	monochrome: I18nKey.colorStyleMonochrome,
	neutral: I18nKey.colorStyleNeutral,
	fidelity: I18nKey.colorStyleFidelity,
};

/** Background Texture → i18n 标签键 */
const texturePresetLabelKey: Record<TexturePreset, I18nKey> = {
	none: I18nKey.texturePresetNone,
	starlight: I18nKey.texturePresetStarlight,
	"cyber-dots": I18nKey.texturePresetCyberDots,
	topography: I18nKey.texturePresetTopography,
	geometric: I18nKey.texturePresetGeometric,
	sakura: I18nKey.texturePresetSakura,
	fu: I18nKey.texturePresetFu,
};

/** Background Texture → 图标（已加入本地离线白名单 src/constants/icons-data.json） */
const texturePresetIcons: Record<TexturePreset, string> = {
	none: "material-symbols:block-rounded",
	starlight: "material-symbols:auto-awesome-outline-rounded",
	"cyber-dots": "material-symbols:grid-view-rounded",
	topography: "material-symbols:waves-rounded",
	geometric: "material-symbols:category-outline-rounded",
	sakura: "material-symbols:local-florist-outline-rounded",
	fu: "material-symbols:diamond",
};

function resetColorScheme() {
	if (isColorStyleSwitchable) resetColorStyle();
	if (isColorSpecSwitchable) resetColorSpec();
}

function resetTextureSettings() {
	if (isTextureSwitchable) {
		resetTexturePreset();
		if (textureOpacity !== defaultTextureOpacity) {
			textureOpacity = defaultTextureOpacity;
			setTextureOpacity(defaultTextureOpacity);
		}
		requestAnimationFrame(refreshAllRangeProgress);
	}
}

const isWallpaperSwitchable = displaySettingsConfig.wallpaperModeSwitchable;
const isFullscreenLayoutSwitchable = $derived(
	displaySettingsConfig.fullscreenLayoutSwitchable &&
		wallpaperMode === WALLPAPER_FULLSCREEN,
);
const allowLayoutSwitch = displaySettingsConfig.layoutSwitchable;
let effectiveDefaultLayout = $derived(
	isMobileWidth ? mobileDefaultLayout : defaultLayout,
);
const showThemeColor = displaySettingsConfig.themeColorSwitchable;
// 配色风格 / 配色规范 / 背景纹理：默认跟随 colorSchemeConfig.enable 总开关
const isColorStyleSwitchable = colorSchemeConfig.enable;
const isColorSpecSwitchable = colorSchemeConfig.enable;
const isTextureSwitchable = colorSchemeConfig.enable;
// 配色风格与规范同属一个配色区块，任一可切换即显示该区块
const hasColorSchemeSettings = isColorStyleSwitchable || isColorSpecSwitchable;
// 字体样式切换：档位与默认档位由 fontConfig.switchable 统一解析，
// 与 FontSetup.astro 共用同一份逻辑，避免两处配置漂移。
const fontSwitchOptions = resolveFontSwitchOptions(fontConfig);
const fontSwitchDefaultMode = resolveDefaultFontMode(fontConfig);
const showFontSwitch =
	fontSwitchOptions.length > 0 && fontSwitchDefaultMode !== null;
const fontSwitchStorageKey =
	fontConfig.switchable?.storageKey || "firefly-font-mode";
const isWavesSwitchable = displaySettingsConfig.wavesSwitchable;
const isBubblesSwitchable = displaySettingsConfig.bubblesSwitchable;
const isVantaSwitchable = displaySettingsConfig.vantaSwitchable;
const isGradientSwitchable = displaySettingsConfig.gradientSwitchable;
// 检查是否启用横幅标题配置（功能开关，非用户切换开关）
const isBannerTitleEnabled =
	backgroundWallpaper.common?.homeText?.enable ?? false;
const isBannerTitleSwitchable =
	isBannerTitleEnabled && displaySettingsConfig.bannerTitleSwitchable;
const isBannerCarouselSwitchable =
	displaySettingsConfig.bannerCarouselSwitchable;
// 是否允许用户切换全屏轮播
const isFullscreenCarouselSwitchable =
	backgroundWallpaper.fullscreen?.carousel?.switchable ?? false;
// 是否允许用户切换樱花特效
const isSakuraSwitchable = displaySettingsConfig.sakuraSwitchable;
// 是否允许用户切换文章封面图
const isPostCoverImageSwitchable =
	siteConfig.postListLayout.allowCoverSwitch ?? true;
const isCardBorderSwitchable = displaySettingsConfig.cardBorderSwitchable;
const isCardFollowThemeSwitchable =
	displaySettingsConfig.cardFollowThemeSwitchable;
// 是否有任何横幅设置可显示（后续添加新设置时在此处添加条件）
const hasBannerSettings =
	isWavesSwitchable ||
	isBubblesSwitchable ||
	isVantaSwitchable ||
	isGradientSwitchable ||
	isBannerTitleSwitchable ||
	isBannerCarouselSwitchable ||
	isFullscreenCarouselSwitchable;
const overlaySwitchableConfig = displaySettingsConfig.overlaySwitchable;
const isOverlaySettingsSwitchable =
	typeof overlaySwitchableConfig === "boolean" ? overlaySwitchableConfig : true;
const isOverlayOpacitySwitchable =
	typeof overlaySwitchableConfig === "boolean"
		? overlaySwitchableConfig
		: (overlaySwitchableConfig.opacity ?? false);
const isOverlayBlurSwitchable =
	typeof overlaySwitchableConfig === "boolean"
		? overlaySwitchableConfig
		: (overlaySwitchableConfig.blur ?? false);
const isOverlayCardOpacitySwitchable =
	typeof overlaySwitchableConfig === "boolean"
		? overlaySwitchableConfig
		: (overlaySwitchableConfig.cardOpacity ?? false);
const hasOverlaySettings =
	isOverlaySettingsSwitchable &&
	(isOverlayOpacitySwitchable ||
		isOverlayBlurSwitchable ||
		isOverlayCardOpacitySwitchable);
// 液态玻璃参数调节开关（对象形式与 OverlaySwitchable 同构）
const liquidGlassSwitchableConfig = displaySettingsConfig.liquidGlassSwitchable;
const isGlassBlurSwitchable =
	typeof liquidGlassSwitchableConfig === "boolean"
		? liquidGlassSwitchableConfig
		: (liquidGlassSwitchableConfig.blur ?? false);
const isGlassDistortionSwitchable =
	typeof liquidGlassSwitchableConfig === "boolean"
		? liquidGlassSwitchableConfig
		: (liquidGlassSwitchableConfig.distortion ?? false);
const isGlassWaveSwitchable =
	typeof liquidGlassSwitchableConfig === "boolean"
		? liquidGlassSwitchableConfig
		: (liquidGlassSwitchableConfig.wave ?? false);
const hasLiquidGlassSettings =
	isGlassBlurSwitchable ||
	isGlassDistortionSwitchable ||
	isGlassWaveSwitchable;
// 全屏壁纸模式的模糊渐变是否启用（按当前设备读取 fullscreen.blurRamp 配置，未配置默认开启）
const isFullscreenBlurRampEnabled = $derived.by(() => {
	const enable = backgroundWallpaper.fullscreen?.blurRamp?.enable;
	if (typeof enable === "boolean") return enable;
	if (!enable) return true;
	return isMobileViewport ? enable.mobile : enable.desktop;
});
let overlaySettingsIsDefault = $derived(
	(!isOverlayOpacitySwitchable || overlayOpacity === defaultOverlayOpacity) &&
		(!isOverlayBlurSwitchable || overlayBlur === defaultOverlayBlur) &&
		(!isOverlayCardOpacitySwitchable ||
			overlayCardOpacity === defaultOverlayCardOpacity),
);
// 横幅设置是否全部为默认值（用于控制恢复默认按钮的显隐）
let bannerSettingsIsDefault = $derived(
	(!isBannerTitleSwitchable ||
		bannerTitleEnabled === defaultBannerTitleEnabled) &&
		(!isWavesSwitchable || wavesEnabled === defaultWavesEnabled) &&
		(!isBubblesSwitchable || bubbleEnabled === defaultBubbleEnabled) &&
		(!isVantaSwitchable || vantaEnabled === defaultVantaEnabled) &&
		(!isGradientSwitchable || gradientEnabled === defaultGradientEnabled) &&
		(!isBannerCarouselSwitchable ||
			bannerCarouselEnabled === defaultBannerCarouselEnabled) &&
		(!isFullscreenCarouselSwitchable ||
			fullscreenCarouselEnabled === defaultFullscreenCarouselEnabled),
);
let cardSettingsIsDefault = $derived(
	(!isCardBorderSwitchable || cardBorderEnabled === defaultCardBorderEnabled) &&
		(!isCardFollowThemeSwitchable ||
			cardFollowThemeEnabled === defaultCardFollowThemeEnabled),
);
// 液态玻璃设置是否全部为默认值（用于控制恢复默认按钮的显隐）
let liquidGlassSettingsIsDefault = $derived(
	(!isGlassBlurSwitchable || glassBlur === defaultGlassBlur) &&
		(!isGlassDistortionSwitchable || glassScale === defaultGlassScale) &&
		(!isGlassWaveSwitchable || glassFrequency === defaultGlassFrequency),
);

const hasAnyContent = $derived(
	showUiTheme ||
		showThemeColor ||
		isWallpaperSwitchable ||
		allowLayoutSwitch ||
		isPostCoverImageSwitchable ||
		hasBannerSettings ||
		hasOverlaySettings ||
		isSakuraSwitchable ||
		isFullscreenLayoutSwitchable ||
		hasColorSchemeSettings ||
		isTextureSwitchable ||
		hasLiquidGlassSettings,
);

// --- Tab visibility ---
const hasAppearanceTab = $derived(
	showUiTheme ||
		showThemeColor ||
		allowLayoutSwitch ||
		isCardBorderSwitchable ||
		isCardFollowThemeSwitchable ||
		hasColorSchemeSettings ||
		isTextureSwitchable,
);
const hasWallpaperTab = $derived(
	isWallpaperSwitchable ||
		isFullscreenLayoutSwitchable ||
		((wallpaperMode === WALLPAPER_OVERLAY ||
			wallpaperMode === WALLPAPER_FULLSCREEN) &&
			hasOverlaySettings) ||
		((wallpaperMode === WALLPAPER_BANNER ||
			wallpaperMode === WALLPAPER_FULLSCREEN) &&
			hasBannerSettings) ||
		hasLiquidGlassSettings,
);
const hasEffectsTab = $derived(isSakuraSwitchable);

let visibleTabs = $derived.by(() => {
	const tabs: { key: TabKey; icon: string; label: string }[] = [];
	if (hasAppearanceTab)
		tabs.push({
			key: "appearance",
			icon: "material-symbols:palette",
			label: i18n(I18nKey.settingsTabAppearance),
		});
	if (hasWallpaperTab)
		tabs.push({
			key: "wallpaper",
			icon: "material-symbols:wallpaper",
			label: i18n(I18nKey.settingsTabWallpaper),
		});
	if (hasEffectsTab)
		tabs.push({
			key: "effects",
			icon: "mdi:flower-poppy",
			label: i18n(I18nKey.settingsTabEffects),
		});
	return tabs;
});

let showTabBar = $derived(visibleTabs.length > 1);
let activeTab = $state<TabKey>("appearance");

// Auto-switch active tab if it becomes invisible
$effect(() => {
	if (!visibleTabs.find((t) => t.key === activeTab) && visibleTabs.length > 0) {
		activeTab = visibleTabs[0].key;
	}
});

// Auto-switch to wallpaper tab when entering overlay/fullscreen mode
$effect(() => {
	if (
		(wallpaperMode === WALLPAPER_OVERLAY ||
			wallpaperMode === WALLPAPER_FULLSCREEN) &&
		hasOverlaySettings
	) {
		activeTab = "wallpaper";
	}
});

let overlaySliderItems = $derived<OverlaySliderItem[]>([
	{
		key: "opacity",
		// 全屏壁纸模式不需要背景透明度，隐藏该滑块（仍显示模糊与卡片透明度）
		enabled:
			isOverlayOpacitySwitchable && wallpaperMode !== WALLPAPER_FULLSCREEN,
		label: i18n(I18nKey.overlayOpacity),
		displayValue: `${Math.round(overlayOpacity * 100)}%`,
		ariaLabel: i18n(I18nKey.overlayOpacity),
		min: 20,
		max: 100,
		step: 1,
		value: Math.round(overlayOpacity * 100),
		onValueChange: (value) => {
			overlayOpacity = value / 100;
		},
	},
	{
		key: "blur",
		// 全屏壁纸模式关闭模糊渐变时隐藏模糊滑块（overlay 模式不受影响）
		enabled:
			isOverlayBlurSwitchable &&
			!(wallpaperMode === WALLPAPER_FULLSCREEN && !isFullscreenBlurRampEnabled),
		label: i18n(I18nKey.overlayBlur),
		displayValue: `${overlayBlur.toFixed(1)}px`,
		ariaLabel: i18n(I18nKey.overlayBlur),
		min: 0,
		max: 20,
		step: 0.5,
		value: overlayBlur,
		onValueChange: (value) => {
			overlayBlur = value;
		},
	},
	{
		key: "cardOpacity",
		enabled: isOverlayCardOpacitySwitchable,
		label: i18n(I18nKey.overlayCardOpacity),
		displayValue: `${Math.round(overlayCardOpacity * 100)}%`,
		ariaLabel: i18n(I18nKey.overlayCardOpacity),
		min: 20,
		max: 100,
		step: 1,
		value: Math.round(overlayCardOpacity * 100),
		onValueChange: (value) => {
			overlayCardOpacity = value / 100;
		},
	},
]);
// 当前模式下是否有任何 overlay 滑块实际可见（模糊滑块可能因关闭模糊渐变而隐藏）
let hasVisibleOverlaySlider = $derived(
	overlaySliderItems.some((item) => item.enabled),
);

function resetHue() {
	hue = getDefaultHue();
	requestAnimationFrame(refreshAllRangeProgress);
}

function resetWallpaperMode() {
	wallpaperMode = defaultWallpaperMode;
	setWallpaperMode(defaultWallpaperMode);
}

function resetFullscreenLayout() {
	fullscreenLayout = defaultFullscreenLayout;
	setFullscreenLayout(defaultFullscreenLayout);
}

function switchFullscreenLayout(layout: FullscreenWallpaperLayout) {
	if (fullscreenLayout === layout) return;
	fullscreenLayout = layout;
	setFullscreenLayout(layout);
}

function resetLayout() {
	currentLayout = effectiveDefaultLayout;
	localStorage.removeItem("postListLayout");

	// 触发自定义事件，通知页面布局已改变
	const event = new CustomEvent("layoutChange", {
		detail: { layout: effectiveDefaultLayout },
	});
	window.dispatchEvent(event);
}

function resetWavesEnabled() {
	wavesEnabled = defaultWavesEnabled;
	setWavesEnabled(defaultWavesEnabled);
}

function resetGradientEnabled() {
	gradientEnabled = defaultGradientEnabled;
	setGradientEnabled(defaultGradientEnabled);
}

function resetBannerSettings() {
	if (
		isBannerTitleSwitchable &&
		bannerTitleEnabled !== defaultBannerTitleEnabled
	) {
		bannerTitleEnabled = defaultBannerTitleEnabled;
		setBannerTitleEnabled(defaultBannerTitleEnabled);
	}
	if (isWavesSwitchable && wavesEnabled !== defaultWavesEnabled) {
		wavesEnabled = defaultWavesEnabled;
		setWavesEnabled(defaultWavesEnabled);
	}
	if (isBubblesSwitchable && bubbleEnabled !== defaultBubbleEnabled) {
		bubbleEnabled = defaultBubbleEnabled;
		setBubbleEnabled(defaultBubbleEnabled);
	}
	if (isVantaSwitchable && vantaEnabled !== defaultVantaEnabled) {
		vantaEnabled = defaultVantaEnabled;
		setVantaEnabled(defaultVantaEnabled);
	}
	if (isGradientSwitchable && gradientEnabled !== defaultGradientEnabled) {
		gradientEnabled = defaultGradientEnabled;
		setGradientEnabled(defaultGradientEnabled);
	}
	if (
		isBannerCarouselSwitchable &&
		bannerCarouselEnabled !== defaultBannerCarouselEnabled
	) {
		bannerCarouselEnabled = defaultBannerCarouselEnabled;
		setBannerCarouselEnabled(defaultBannerCarouselEnabled);
	}
	if (
		isFullscreenCarouselSwitchable &&
		fullscreenCarouselEnabled !== defaultFullscreenCarouselEnabled
	) {
		fullscreenCarouselEnabled = defaultFullscreenCarouselEnabled;
		setFullscreenCarouselEnabled(defaultFullscreenCarouselEnabled);
	}
}

function resetOverlaySettings() {
	if (isOverlayOpacitySwitchable && overlayOpacity !== defaultOverlayOpacity) {
		overlayOpacity = defaultOverlayOpacity;
		setOverlayOpacity(defaultOverlayOpacity);
	}
	if (isOverlayBlurSwitchable && overlayBlur !== defaultOverlayBlur) {
		overlayBlur = defaultOverlayBlur;
		setOverlayBlur(defaultOverlayBlur);
	}
	if (
		isOverlayCardOpacitySwitchable &&
		overlayCardOpacity !== defaultOverlayCardOpacity
	) {
		overlayCardOpacity = defaultOverlayCardOpacity;
		setOverlayCardOpacity(defaultOverlayCardOpacity);
	}

	requestAnimationFrame(refreshAllRangeProgress);
}

function toggleWavesEnabled() {
	wavesEnabled = !wavesEnabled;
	setWavesEnabled(wavesEnabled);
}

function toggleGradientEnabled() {
	gradientEnabled = !gradientEnabled;
	setGradientEnabled(gradientEnabled);
}

function toggleBubblesEnabled() {
	bubbleEnabled = !bubbleEnabled;
	setBubbleEnabled(bubbleEnabled);
}

function toggleVantaEnabled() {
	vantaEnabled = !vantaEnabled;
	setVantaEnabled(vantaEnabled);
}

function toggleBannerTitleEnabled() {
	bannerTitleEnabled = !bannerTitleEnabled;
	setBannerTitleEnabled(bannerTitleEnabled);
}

function toggleBannerCarouselEnabled() {
	bannerCarouselEnabled = !bannerCarouselEnabled;
	setBannerCarouselEnabled(bannerCarouselEnabled);
}

function toggleFullscreenCarouselEnabled() {
	fullscreenCarouselEnabled = !fullscreenCarouselEnabled;
	setFullscreenCarouselEnabled(fullscreenCarouselEnabled);
}

function toggleSakuraEnabled() {
	sakuraEnabled = !sakuraEnabled;
	setSakuraEnabled(sakuraEnabled);
}

function togglePostCoverImageEnabled() {
	postCoverImageEnabled = !postCoverImageEnabled;
	setPostCoverImageEnabled(postCoverImageEnabled);
}

function toggleCardBorderEnabled() {
	cardBorderEnabled = !cardBorderEnabled;
	setCardBorderEnabled(cardBorderEnabled);
}

function toggleCardFollowThemeEnabled() {
	cardFollowThemeEnabled = !cardFollowThemeEnabled;
	setCardFollowThemeEnabled(cardFollowThemeEnabled);
}

function selectCardDecoration(mode: "soft" | "flat") {
	cardDecorationMode = mode;
	setCardDecorationMode(mode);
}

function resetCardSettings() {
	if (
		isCardBorderSwitchable &&
		cardBorderEnabled !== defaultCardBorderEnabled
	) {
		cardBorderEnabled = defaultCardBorderEnabled;
		setCardBorderEnabled(defaultCardBorderEnabled);
	}
	if (
		isCardFollowThemeSwitchable &&
		cardFollowThemeEnabled !== defaultCardFollowThemeEnabled
	) {
		cardFollowThemeEnabled = defaultCardFollowThemeEnabled;
		setCardFollowThemeEnabled(defaultCardFollowThemeEnabled);
	}
}

// 恢复液态玻璃默认值：清除 localStorage 覆盖并按配置默认值重新应用
function resetLiquidGlassSettings() {
	resetNavbarGlassSettings();
	glassBlur = defaultGlassBlur;
	glassScale = defaultGlassScale;
	glassFrequency = defaultGlassFrequency;
	requestAnimationFrame(refreshAllRangeProgress);
}

function switchWallpaperMode(newMode: WALLPAPER_MODE) {
	wallpaperMode = newMode;
	setWallpaperMode(newMode);
	window.scrollTo({ top: 0 });

	if (newMode === WALLPAPER_OVERLAY || newMode === WALLPAPER_FULLSCREEN) {
		requestAnimationFrame(refreshAllRangeProgress);
	}
}

function checkScreenSize() {
	isSmallScreen = window.innerWidth < 1200;
	isMobileWidth = window.innerWidth < 780;
	isMobileViewport = window.innerWidth < 1024;
	// 低于380px强制网格模式
	if (window.innerWidth < 380 && currentLayout === "list") {
		currentLayout = "grid";
		const event = new CustomEvent("layoutChange", {
			detail: { layout: "grid" },
		});
		window.dispatchEvent(event);
	}
}

function updateRangeProgress(input: HTMLInputElement) {
	const min = Number(input.min || 0);
	const max = Number(input.max || 100);
	const value = Number(input.value || 0);
	const progress = ((value - min) * 100) / (max - min || 1);
	input.style.setProperty(
		"--range-progress",
		`${Math.min(100, Math.max(0, progress))}%`,
	);
}

function refreshAllRangeProgress() {
	const panel = document.getElementById("display-setting");
	if (!panel) return;

	const rangeInputs = Array.from(
		panel.querySelectorAll('input[type="range"]'),
	) as HTMLInputElement[];

	rangeInputs.forEach((input) => {
		updateRangeProgress(input);
	});
}

function switchLayout() {
	if (!mounted || isSwitching) return;

	isSwitching = true;
	currentLayout = currentLayout === "list" ? "grid" : "list";
	localStorage.setItem("postListLayout", currentLayout);

	// 触发自定义事件，通知页面布局已改变
	const event = new CustomEvent("layoutChange", {
		detail: { layout: currentLayout },
	});
	window.dispatchEvent(event);

	// 动画完成后重置状态
	setTimeout(() => {
		isSwitching = false;
	}, 500);
}

onMount(() => {
	mounted = true;
	checkScreenSize();

	// 从localStorage读取保存的壁纸模式
	wallpaperMode = getStoredWallpaperMode();

	// 从localStorage读取保存的全屏壁纸布局
	fullscreenLayout = getStoredFullscreenLayout();

	// 从localStorage读取水波纹动画状态
	wavesEnabled = getStoredWavesEnabled();

	// 从localStorage读取冒泡动画状态
	bubbleEnabled = getStoredBubbleEnabled();

	// 从localStorage读取云海动态背景状态
	vantaEnabled = getStoredVantaEnabled();

	// 从localStorage读取渐变过渡状态
	gradientEnabled = getStoredGradientEnabled();

	// 从localStorage读取横幅标题状态
	bannerTitleEnabled = getStoredBannerTitleEnabled();

	// 从localStorage读取横幅轮播状态
	bannerCarouselEnabled = getStoredBannerCarouselEnabled();

	// 从localStorage读取全屏轮播状态
	fullscreenCarouselEnabled = getStoredFullscreenCarouselEnabled();

	// 从localStorage读取樱花特效状态
	sakuraEnabled = getStoredSakuraEnabled();

	// 从localStorage读取文章封面图状态
	postCoverImageEnabled = getStoredPostCoverImageEnabled();
	// 将状态应用到文档
	applyPostCoverImageEnabledToDocument(postCoverImageEnabled);
	// 从localStorage读取卡片样式状态
	cardBorderEnabled = getStoredCardBorderEnabled();
	cardFollowThemeEnabled = getStoredCardFollowThemeEnabled();

	// 从localStorage读取卡片装饰模式，并同步到文档属性
	cardDecorationMode = getStoredCardDecorationMode();
	setCardDecorationMode(cardDecorationMode);

	// 从localStorage读取配色风格 / 配色规范 / 背景纹理
	colorStyle = getColorStyle();
	colorSpec = getColorSpec();
	texturePreset = getTexturePreset();
	textureOpacity = getTextureOpacity();

	// 配色预览需要知道当前是亮色还是暗色；主题切换时同步刷新
	isDarkTheme = document.documentElement.classList.contains("dark");
	const themeObserver = new MutationObserver(() => {
		isDarkTheme = document.documentElement.classList.contains("dark");
	});
	themeObserver.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["class"],
	});

	// 从localStorage读取全屏透明设置状态
	overlayOpacity = getStoredOverlayOpacity();
	overlayBlur = getStoredOverlayBlur();
	overlayCardOpacity = getStoredOverlayCardOpacity();

	// 从localStorage读取液态玻璃参数
	glassBlur = getStoredNavbarGlassBlur();
	glassScale = getStoredNavbarGlassScale();
	glassFrequency = getStoredNavbarGlassFrequency();

	// 从localStorage读取用户偏好布局
	const savedLayout = localStorage.getItem("postListLayout");
	if (savedLayout && (savedLayout === "list" || savedLayout === "grid")) {
		currentLayout = savedLayout;
	} else {
		currentLayout =
			window.innerWidth < 780 ? mobileDefaultLayout : defaultLayout;
	}

	// 监听窗口大小变化
	window.addEventListener("resize", checkScreenSize);

	return () => {
		window.removeEventListener("resize", checkScreenSize);
		themeObserver.disconnect();
	};
});

// 监听布局变化事件
onMount(() => {
	const handleCustomEvent = (event: Event) => {
		const customEvent = event as CustomEvent<{ layout: "list" | "grid" }>;
		currentLayout = customEvent.detail.layout;
	};

	window.addEventListener("layoutChange", handleCustomEvent);

	return () => {
		window.removeEventListener("layoutChange", handleCustomEvent);
	};
});

onMount(() => {
	const panel = document.getElementById("display-setting");
	if (!panel) return;

	const handleRangeInput = (event: Event) => {
		const target = event.target;
		if (target instanceof HTMLInputElement && target.type === "range") {
			updateRangeProgress(target);
		}
	};

	refreshAllRangeProgress();
	panel.addEventListener("input", handleRangeInput);

	return () => {
		panel.removeEventListener("input", handleRangeInput);
	};
});

onMount(() => {
	const handleWallpaperModeChange = (event: Event) => {
		const customEvent = event as CustomEvent<{ mode: WALLPAPER_MODE }>;
		wallpaperMode = customEvent.detail.mode;
	};

	window.addEventListener("wallpaperModeChange", handleWallpaperModeChange);

	return () => {
		window.removeEventListener(
			"wallpaperModeChange",
			handleWallpaperModeChange,
		);
	};
});

$effect(() => {
	if (hue || hue === 0) {
		setHue(hue);
	}
});

$effect(() => {
	if (wallpaperMode === WALLPAPER_OVERLAY) {
		if (isOverlayOpacitySwitchable) {
			setOverlayOpacity(overlayOpacity);
		}
		if (isOverlayBlurSwitchable) {
			setOverlayBlur(overlayBlur);
		}
		if (isOverlayCardOpacitySwitchable) {
			setOverlayCardOpacity(overlayCardOpacity);
		}
	} else if (wallpaperMode === WALLPAPER_FULLSCREEN) {
		// 全屏壁纸不透明，只应用模糊与卡片透明度
		if (isOverlayBlurSwitchable) {
			setOverlayBlur(overlayBlur);
		}
		if (isOverlayCardOpacitySwitchable) {
			setOverlayCardOpacity(overlayCardOpacity);
		}
	}
});

// Tab 切换后刷新滑块进度（overlay 滑块在 DOM 中才生效）
$effect(() => {
	// eslint-disable-next-line @typescript-eslint/no-unused-expressions
	activeTab;
	requestAnimationFrame(refreshAllRangeProgress);
});
</script>

{#if hasAnyContent}
<div id="display-setting" class="float-panel float-panel-closed absolute transition-all w-80 right-4 px-3 pt-0 pb-3" data-floating-panel data-floating-panel-trigger="display-settings-switch" inert aria-hidden="true">
	<div class="max-h-[80vh] overflow-y-auto custom-scrollbar">
	<!-- Tab Bar -->
	{#if showTabBar}
	<div class="flex gap-1 border-b border-black/5 dark:border-white/10 pt-3 pb-1 mb-3">
		{#each visibleTabs as tab (tab.key)}
			<button
				class="focus-ring-inset flex-1 flex flex-col items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium transition-colors rounded-lg min-w-0
					{activeTab === tab.key
						? 'bg-(--btn-plain-bg-hover) text-(--primary)'
						: 'text-gray-500 dark:text-gray-400 hover:bg-(--btn-plain-bg-hover) hover:text-gray-700 dark:hover:text-gray-300'}"
				onclick={() => activeTab = tab.key}
			>
				<Icon icon={tab.icon} class="text-[1.5rem] shrink-0"></Icon>
				<span class="truncate">{tab.label}</span>
			</button>
		{/each}
	</div>
	{/if}

	<!-- Appearance Tab: Theme Color + Layout -->
	{#if activeTab === "appearance"}
		<!-- Theme Color Section -->
		{#if showThemeColor}
		<div class="">
			<div class="section-title">
				{i18n(I18nKey.themeColor)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={hue === defaultHue} class:pointer-events-none={hue === defaultHue}
						disabled={hue === defaultHue} aria-hidden={hue === defaultHue ? "true" : undefined} onclick={resetHue}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
				<div id="hueValue" class="transition bg-(--btn-regular-bg) rounded-md flex justify-center
				font-bold items-center text-(--btn-content)">
					{hue}
				</div>
			</div>
			<div class="hue-slider-shell w-full h-6 px-1 bg-[oklch(0.80_0.10_0)] dark:bg-[oklch(0.70_0.10_0)] rounded-md select-none">
				<input aria-label={i18n(I18nKey.themeColor)} type="range" min="0" max="360" bind:value={hue}
					   class="slider" id="colorSlider" step="5" style="width: 100%">
			</div>
		</div>
		{/if}

		<!-- UI Theme Section -->
		{#if showUiTheme}
		<div>
			<div class="section-title">
				{i18n(I18nKey.uiTheme)}
			</div>
			<div class="flex gap-2">
				{#each UI_THEME_OPTIONS as opt (opt.value)}
				<button
					aria-label={opt.label}
					class="flex-1 btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={uiTheme === opt.value ? "border-color: var(--primary);" : undefined}
					class:opacity-60={uiTheme !== opt.value}
					class:bg-(--btn-plain-bg-hover)={uiTheme === opt.value}
					class:text-(--primary)={uiTheme === opt.value}
					onclick={() => {
						uiTheme = opt.value;
						setUiTheme(opt.value);
					}}
					title={opt.label}
				>
					<span class="text-xs font-medium">{opt.label}</span>
				</button>
				{/each}
			</div>
		</div>
		{/if}

		<!-- Color Scheme Section: Color Style + Color Spec -->
		{#if hasColorSchemeSettings && !isPresetPaletteTheme(uiTheme)}
		<div>
			<div class="section-title">
				{i18n(I18nKey.colorStyle)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={colorStyle === defaultColorStyle && colorSpec === defaultColorSpec}
						class:pointer-events-none={colorStyle === defaultColorStyle && colorSpec === defaultColorSpec}
						disabled={colorStyle === defaultColorStyle && colorSpec === defaultColorSpec}
						aria-hidden={colorStyle === defaultColorStyle && colorSpec === defaultColorSpec ? "true" : undefined}
						onclick={resetColorScheme}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			{#if isColorStyleSwitchable}
			<!-- 3 列网格，每格显示 primary/secondary/tertiary 三个色点 -->
			<div class="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={i18n(I18nKey.colorStyle)}>
				{#each colorStylePreviews as item (item.style)}
					<button
						role="radio"
						aria-checked={colorStyle === item.style}
						aria-label={i18n(colorStyleLabelKey[item.style])}
						title={i18n(colorStyleLabelKey[item.style])}
						class="btn-regular rounded-md py-1.5 px-1 flex flex-col items-center gap-1 active:scale-95 transition-all border border-transparent"
						style={colorStyle === item.style ? "border-color: var(--primary);" : undefined}
						class:bg-(--btn-plain-bg-hover)={colorStyle === item.style}
						class:text-(--primary)={colorStyle === item.style}
						class:opacity-60={colorStyle !== item.style}
						onclick={() => selectColorStyle(item.style)}
					>
						<span class="flex items-center -space-x-1">
							<span class="w-3.5 h-3.5 rounded-full ring-1 ring-black/10 dark:ring-white/20"
								  style={`background:${item.colors.primary}`}></span>
							<span class="w-3.5 h-3.5 rounded-full ring-1 ring-black/10 dark:ring-white/20"
								  style={`background:${item.colors.secondary}`}></span>
							<span class="w-3.5 h-3.5 rounded-full ring-1 ring-black/10 dark:ring-white/20"
								  style={`background:${item.colors.tertiary}`}></span>
						</span>
						<span class="text-[0.65rem] leading-tight truncate w-full text-center">
							{i18n(colorStyleLabelKey[item.style])}
						</span>
					</button>
				{/each}
			</div>
			{/if}
			{#if isColorSpecSwitchable}
			<div class="mt-2">
				<div class="text-xs text-(--content-meta) mb-1">{i18n(I18nKey.colorSpec)}</div>
				<div class="flex gap-2" role="radiogroup" aria-label={i18n(I18nKey.colorSpec)}>
					{#each COLOR_SPEC_ORDER as spec (spec)}
						<button
							role="radio"
							aria-checked={colorSpec === spec}
							class="flex-1 btn-regular rounded-md py-1.5 px-2 text-xs font-medium active:scale-95 transition-all outline-none border border-transparent"
							style={colorSpec === spec ? "border-color: var(--primary);" : undefined}
							class:bg-(--btn-plain-bg-hover)={colorSpec === spec}
							class:text-(--primary)={colorSpec === spec}
							class:opacity-60={colorSpec !== spec}
							onclick={() => selectColorSpec(spec)}
						>
							{spec === "2021" ? i18n(I18nKey.colorSpec2021) : i18n(I18nKey.colorSpec2025)}
						</button>
					{/each}
				</div>
			</div>
			{/if}
		</div>
		{/if}

		<!-- Background Texture Section -->
		{#if isTextureSwitchable}
		<div>
			<div class="section-title">
				{i18n(I18nKey.backgroundTexture)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={texturePreset === defaultTexturePreset && textureOpacity === defaultTextureOpacity}
						class:pointer-events-none={texturePreset === defaultTexturePreset && textureOpacity === defaultTextureOpacity}
						disabled={texturePreset === defaultTexturePreset && textureOpacity === defaultTextureOpacity}
						aria-hidden={texturePreset === defaultTexturePreset && textureOpacity === defaultTextureOpacity ? "true" : undefined}
						onclick={resetTextureSettings}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={i18n(I18nKey.backgroundTexture)}>
				{#each getAvailableTexturePresets(uiTheme) as preset (preset)}
					<button
						role="radio"
						aria-checked={texturePreset === preset}
						aria-label={i18n(texturePresetLabelKey[preset])}
						title={i18n(texturePresetLabelKey[preset])}
						class="btn-regular rounded-md py-2 px-1 flex flex-col items-center gap-1 active:scale-95 transition-all border border-transparent"
						class:bg-(--btn-plain-bg-hover)={texturePreset === preset}
						class:text-(--primary)={texturePreset === preset}
						class:opacity-60={texturePreset !== preset}
						style={texturePreset === preset ? "border-color: var(--primary);" : undefined}
						onclick={() => selectTexturePreset(preset)}
					>
						<Icon icon={texturePresetIcons[preset]} class="text-[1.25rem] shrink-0"></Icon>
						<span class="text-[0.65rem] leading-tight truncate w-full text-center">
							{i18n(texturePresetLabelKey[preset])}
						</span>
					</button>
				{/each}
			</div>
			<div class="mt-2">
				<div class="text-xs text-(--content-meta) mb-1 flex items-center justify-between">
					<span>{i18n(I18nKey.textureOpacity)}</span>
					<span class="transition bg-(--btn-regular-bg) rounded-full px-2 py-0.5 font-bold text-(--btn-content)">
						{Math.round(textureOpacity * 100)}%
					</span>
				</div>
				<div class="w-full py-1 select-none">
					<input
						aria-label={i18n(I18nKey.textureOpacity)}
						type="range"
						min="0"
						max="100"
						step="1"
						class="slider w-full"
						value={Math.round(textureOpacity * 100)}
						oninput={(e) => { textureOpacity = Number(e.currentTarget.value) / 100; }}
						onchange={(e) => setTextureOpacity(Number(e.currentTarget.value) / 100)}
					/>
				</div>
			</div>
		</div>
		{/if}

		<!-- Font Style Section -->
		{#if showFontSwitch}
		<div class="">
			<div class="section-title">
				字体样式
			</div>
			<FontSwitch
				options={fontSwitchOptions}
				defaultMode={fontSwitchDefaultMode}
				storageKey={fontSwitchStorageKey}
			/>
		</div>
		{/if}

		<!-- Layout Switch Section -->
		{#if allowLayoutSwitch}
		<div class="">
			<div class="section-title">
				{i18n(I18nKey.postListLayout)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={currentLayout === effectiveDefaultLayout} class:pointer-events-none={currentLayout === effectiveDefaultLayout}
						disabled={currentLayout === effectiveDefaultLayout} aria-hidden={currentLayout === effectiveDefaultLayout ? "true" : undefined} onclick={resetLayout}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="flex gap-2">
				<button
					aria-label={i18n(I18nKey.postListLayoutList)}
					class="flex-1 btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={currentLayout === 'list' ? "border-color: var(--primary);" : undefined}
					class:opacity-60={currentLayout !== 'list'}
					class:bg-(--btn-plain-bg-hover)={currentLayout === 'list'}
					class:text-(--primary)={currentLayout === 'list'}
					disabled={isSwitching}
					onclick={switchLayout}
					title={i18n(I18nKey.postListLayoutList)}
				>
					<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
						<path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"/>
					</svg>
					<span class="text-xs font-medium">{i18n(I18nKey.postListLayoutList)}</span>
				</button>
				<button
					aria-label={i18n(I18nKey.postListLayoutGrid)}
					class="flex-1 btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={currentLayout === 'grid' ? "border-color: var(--primary);" : undefined}
					class:opacity-60={currentLayout !== 'grid'}
					class:bg-(--btn-plain-bg-hover)={currentLayout === 'grid'}
					class:text-(--primary)={currentLayout === 'grid'}
					disabled={isSwitching}
					onclick={switchLayout}
					title={i18n(I18nKey.postListLayoutGrid)}
				>
					<svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
						<path d="M3 3h7v7H3V3zm0 11h7v7H3v-7zm11-11h7v7h-7V3zm0 11h7v7h-7v-7z"/>
					</svg>
					<span class="text-xs font-medium">{i18n(I18nKey.postListLayoutGrid)}</span>
				</button>
			</div>
		</div>
		{/if}

		<!-- Card Decoration Section -->
		<div>
			<div class="section-title">
				卡片装饰
			</div>
			<div class="card-decoration-options" role="group" aria-label="卡片装饰模式">
				<button
					type="button"
					class="card-decoration-option"
					class:card-decoration-option-active={cardDecorationMode === "soft"}
					aria-pressed={cardDecorationMode === "soft"}
					onclick={() => selectCardDecoration("soft")}
				>
					<span class="card-decoration-preview" aria-hidden="true">
						<span class="card-decoration-preview-card card-decoration-preview-soft"></span>
					</span>
					<span class="card-decoration-label">柔和蓝调</span>
					<span class="card-decoration-description">浅蓝边框与淡淡阴影</span>
				</button>
				<button
					type="button"
					class="card-decoration-option"
					class:card-decoration-option-active={cardDecorationMode === "flat"}
					aria-pressed={cardDecorationMode === "flat"}
					onclick={() => selectCardDecoration("flat")}
				>
					<span class="card-decoration-preview" aria-hidden="true">
						<span class="card-decoration-preview-card card-decoration-preview-flat"></span>
					</span>
					<span class="card-decoration-label">轻薄边框</span>
					<span class="card-decoration-description">浅色边框，不加阴影</span>
				</button>
			</div>
		</div>

		<!-- Card Settings Section -->
		{#if isCardBorderSwitchable || isCardFollowThemeSwitchable}
		<div>
			<div class="section-title">
				{i18n(I18nKey.cardSettings)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={cardSettingsIsDefault} class:pointer-events-none={cardSettingsIsDefault}
						disabled={cardSettingsIsDefault} aria-hidden={cardSettingsIsDefault ? "true" : undefined} onclick={resetCardSettings}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="space-y-1">
				{#if isCardBorderSwitchable}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={cardBorderEnabled}
					onclick={toggleCardBorderEnabled}
				>
					<Icon icon="material-symbols:border-outer-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.cardBorder)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={cardBorderEnabled}
						 class:bg-(--btn-regular-bg-active)={!cardBorderEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!cardBorderEnabled}
							 class:left-5={cardBorderEnabled}></div>
					</div>
				</button>
				{/if}
				{#if isCardFollowThemeSwitchable}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={cardFollowThemeEnabled}
					onclick={toggleCardFollowThemeEnabled}
				>
					<Icon icon="material-symbols:palette" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.cardFollowTheme)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={cardFollowThemeEnabled}
						 class:bg-(--btn-regular-bg-active)={!cardFollowThemeEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!cardFollowThemeEnabled}
							 class:left-5={cardFollowThemeEnabled}></div>
					</div>
				</button>
				{/if}
			</div>
		</div>
		{/if}
	{/if}

	<!-- Wallpaper Tab: Mode + Overlay + Banner Settings -->
	{#if activeTab === "wallpaper"}
		<!-- Wallpaper Mode Section -->
		{#if isWallpaperSwitchable}
		<div>
			<div class="section-title">
				{i18n(I18nKey.wallpaperMode)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={wallpaperMode === defaultWallpaperMode} class:pointer-events-none={wallpaperMode === defaultWallpaperMode}
						disabled={wallpaperMode === defaultWallpaperMode} aria-hidden={wallpaperMode === defaultWallpaperMode ? "true" : undefined} onclick={resetWallpaperMode}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="grid grid-cols-2 gap-2">
				<button
					class="btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={wallpaperMode === WALLPAPER_BANNER ? "border-color: var(--primary);" : undefined}
					class:opacity-60={wallpaperMode !== WALLPAPER_BANNER}
					class:bg-(--btn-plain-bg-hover)={wallpaperMode === WALLPAPER_BANNER}
					class:text-(--primary)={wallpaperMode === WALLPAPER_BANNER}
					onclick={() => switchWallpaperMode(WALLPAPER_BANNER)}
				>
					<Icon icon="material-symbols:image-outline" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-xs font-medium">{i18n(I18nKey.wallpaperBannerMode)}</span>
				</button>
				<button
					class="btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={wallpaperMode === WALLPAPER_FULLSCREEN ? "border-color: var(--primary);" : undefined}
					class:opacity-60={wallpaperMode !== WALLPAPER_FULLSCREEN}
					class:bg-(--btn-plain-bg-hover)={wallpaperMode === WALLPAPER_FULLSCREEN}
					class:text-(--primary)={wallpaperMode === WALLPAPER_FULLSCREEN}
					onclick={() => switchWallpaperMode(WALLPAPER_FULLSCREEN)}
				>
					<Icon icon="material-symbols:wallpaper" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-xs font-medium">{i18n(I18nKey.wallpaperFullscreenMode)}</span>
				</button>
				<button
					class="btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={wallpaperMode === WALLPAPER_OVERLAY ? "border-color: var(--primary);" : undefined}
					class:opacity-60={wallpaperMode !== WALLPAPER_OVERLAY}
					class:bg-(--btn-plain-bg-hover)={wallpaperMode === WALLPAPER_OVERLAY}
					class:text-(--primary)={wallpaperMode === WALLPAPER_OVERLAY}
					onclick={() => switchWallpaperMode(WALLPAPER_OVERLAY)}
				>
					<Icon icon="material-symbols:full-coverage-outline-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-xs font-medium">{i18n(I18nKey.wallpaperOverlayMode)}</span>
				</button>
				<button
					class="btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={wallpaperMode === WALLPAPER_NONE ? "border-color: var(--primary);" : undefined}
					class:opacity-60={wallpaperMode !== WALLPAPER_NONE}
					class:bg-(--btn-plain-bg-hover)={wallpaperMode === WALLPAPER_NONE}
					class:text-(--primary)={wallpaperMode === WALLPAPER_NONE}
					onclick={() => switchWallpaperMode(WALLPAPER_NONE)}
				>
					<Icon icon="material-symbols:hide-image-outline" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-xs font-medium">{i18n(I18nKey.wallpaperNoneMode)}</span>
				</button>
			</div>
		</div>
		{/if}

		<!-- Fullscreen Layout Section -->
		{#if isFullscreenLayoutSwitchable}
		<div>
			<div class="section-title">
				{i18n(I18nKey.fullscreenLayout)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={fullscreenLayout === defaultFullscreenLayout} class:pointer-events-none={fullscreenLayout === defaultFullscreenLayout}
						disabled={fullscreenLayout === defaultFullscreenLayout} aria-hidden={fullscreenLayout === defaultFullscreenLayout ? "true" : undefined} onclick={resetFullscreenLayout}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="grid grid-cols-2 gap-2">
				<button
					class="btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={fullscreenLayout === "classic" ? "border-color: var(--primary);" : undefined}
					class:opacity-60={fullscreenLayout !== "classic"}
					class:bg-(--btn-plain-bg-hover)={fullscreenLayout === "classic"}
					class:text-(--primary)={fullscreenLayout === "classic"}
					onclick={() => switchFullscreenLayout("classic")}
				>
					<Icon icon="material-symbols:view-day-outline" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-xs font-medium">{i18n(I18nKey.fullscreenClassicLayout)}</span>
				</button>
				<button
					class="btn-regular rounded-md py-2 px-3 flex items-center justify-center gap-2 active:scale-95 transition-all relative overflow-hidden border border-transparent"
					style={fullscreenLayout === "hero" ? "border-color: var(--primary);" : undefined}
					class:opacity-60={fullscreenLayout !== "hero"}
					class:bg-(--btn-plain-bg-hover)={fullscreenLayout === "hero"}
					class:text-(--primary)={fullscreenLayout === "hero"}
					onclick={() => switchFullscreenLayout("hero")}
				>
					<Icon icon="material-symbols:desktop-landscape-outline-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-xs font-medium">{i18n(I18nKey.fullscreenHeroLayout)}</span>
				</button>
			</div>
		</div>
		{/if}

		<!-- Overlay Settings Section（全屏壁纸模式也复用 overlay 的透明/模糊/卡片透明度设置） -->
		{#if (wallpaperMode === WALLPAPER_OVERLAY || (wallpaperMode === WALLPAPER_FULLSCREEN && fullscreenLayout === "hero")) && hasOverlaySettings && hasVisibleOverlaySlider}
		<div class="">
			<div class="section-title">
				{i18n(I18nKey.overlaySettings)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={overlaySettingsIsDefault} class:pointer-events-none={overlaySettingsIsDefault}
						disabled={overlaySettingsIsDefault} aria-hidden={overlaySettingsIsDefault ? "true" : undefined} onclick={resetOverlaySettings}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="space-y-2">
				{#each overlaySliderItems as item (item.key)}
					{#if item.enabled}
						<div class="rounded-md bg-(--btn-regular-bg) p-2">
							<div class="flex items-center justify-between mb-1">
								<span class="text-xs font-medium text-(--btn-content) opacity-80">{item.label}</span>
								<span class="text-xs text-(--btn-content)">{item.displayValue}</span>
							</div>
							<input
								aria-label={item.ariaLabel}
								type="range"
								min={item.min}
								max={item.max}
								step={item.step}
								value={item.value}
								oninput={(e) => item.onValueChange(Number((e.currentTarget as HTMLInputElement).value))}
								class="slider w-full overlay-slider"
							/>
						</div>
					{/if}
				{/each}
			</div>
		</div>
		{/if}

		<!-- Banner Settings Section -->
		{#if (wallpaperMode === WALLPAPER_BANNER || wallpaperMode === WALLPAPER_FULLSCREEN) && hasBannerSettings}
		<div class="">
			<div class="section-title">
				{i18n(I18nKey.wallpaperSettings)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={bannerSettingsIsDefault} class:pointer-events-none={bannerSettingsIsDefault}
						disabled={bannerSettingsIsDefault} aria-hidden={bannerSettingsIsDefault ? "true" : undefined} onclick={resetBannerSettings}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="space-y-1">
				<!-- Banner Title Switch -->
				{#if isBannerTitleSwitchable}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={bannerTitleEnabled}
					onclick={toggleBannerTitleEnabled}
				>
					<Icon icon="material-symbols:titlecase-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.wallpaperTitle)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={bannerTitleEnabled}
						 class:bg-(--btn-regular-bg-active)={!bannerTitleEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!bannerTitleEnabled}
							 class:left-5={bannerTitleEnabled}></div>
					</div>
				</button>
				{/if}
				<!-- Banner Carousel Switch -->
				{#if isBannerCarouselSwitchable}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={bannerCarouselEnabled}
					onclick={toggleBannerCarouselEnabled}
				>
					<Icon icon="material-symbols:view-carousel-outline" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.wallpaperCarousel)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={bannerCarouselEnabled}
						 class:bg-(--btn-regular-bg-active)={!bannerCarouselEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!bannerCarouselEnabled}
							 class:left-5={bannerCarouselEnabled}></div>
					</div>
				</button>
				{/if}
				<!-- Waves Animation Switch（横幅模式和 classic 全屏模式） -->
				{#if isWavesSwitchable && (wallpaperMode === WALLPAPER_BANNER || (wallpaperMode === WALLPAPER_FULLSCREEN && fullscreenLayout === "classic"))}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={wavesEnabled}
					onclick={toggleWavesEnabled}
				>
					<Icon icon="material-symbols:airwave-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.wavesAnimation)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={wavesEnabled}
						 class:bg-(--btn-regular-bg-active)={!wavesEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!wavesEnabled}
							 class:left-5={wavesEnabled}></div>
					</div>
				</button>
				{/if}
				<!-- Liquid Bubbles Switch（与水波纹并列，画在壁纸图之上、文字之下） -->
				{#if isBubblesSwitchable && (wallpaperMode === WALLPAPER_BANNER || (wallpaperMode === WALLPAPER_FULLSCREEN && fullscreenLayout === "classic"))}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={bubbleEnabled}
					onclick={toggleBubblesEnabled}
				>
					<Icon icon="material-symbols:bubbles-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.bubbleEffect)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={bubbleEnabled}
						 class:bg-(--btn-regular-bg-active)={!bubbleEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!bubbleEnabled}
							 class:left-5={bubbleEnabled}></div>
					</div>
				</button>
				{/if}
				<!-- Cloud Background Switch（云海动态背景，仅当配置里启用该功能时显示） -->
				{#if isVantaSwitchable && vantaBackground.enable && (wallpaperMode === WALLPAPER_BANNER || (wallpaperMode === WALLPAPER_FULLSCREEN && fullscreenLayout === "classic"))}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={vantaEnabled}
					onclick={toggleVantaEnabled}
				>
					<Icon icon="material-symbols:cloud-outline-rounded" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.vantaBackground)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={vantaEnabled}
						 class:bg-(--btn-regular-bg-active)={!vantaEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!vantaEnabled}
							 class:left-5={vantaEnabled}></div>
					</div>
				</button>
				{/if}
				<!-- Gradient Transition Switch（横幅模式和 classic 全屏模式） -->
				{#if isGradientSwitchable && (wallpaperMode === WALLPAPER_BANNER || (wallpaperMode === WALLPAPER_FULLSCREEN && fullscreenLayout === "classic"))}
				<button
					class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
					class:bg-(--btn-regular-bg-hover)={gradientEnabled}
					onclick={toggleGradientEnabled}
				>
					<Icon icon="material-symbols:gradient" class="text-[1.25rem] shrink-0"></Icon>
					<span class="text-sm flex-1">{i18n(I18nKey.gradientTransition)}</span>
					<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
						 class:bg-(--primary)={gradientEnabled}
						 class:bg-(--btn-regular-bg-active)={!gradientEnabled}>
						<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
							 class:left-0.5={!gradientEnabled}
							 class:left-5={gradientEnabled}></div>
					</div>
				</button>
				{/if}
			</div>
		</div>
		{/if}

		<!-- Liquid Glass Settings Section（液态玻璃：导航栏/面板/首页标题图标共用材质，与壁纸模式无关） -->
		{#if hasLiquidGlassSettings}
		<div>
			<div class="section-title">
				{i18n(I18nKey.liquidGlassSettings)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={liquidGlassSettingsIsDefault} class:pointer-events-none={liquidGlassSettingsIsDefault}
						disabled={liquidGlassSettingsIsDefault} aria-hidden={liquidGlassSettingsIsDefault ? "true" : undefined}
						onclick={resetLiquidGlassSettings}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<div class="space-y-1">
				{#if isGlassBlurSwitchable}
				<div class="py-1">
					<div class="flex items-center justify-between mb-1.5">
						<span class="text-xs font-medium text-(--btn-content) opacity-80">{i18n(I18nKey.glassBlur)}</span>
						<span class="text-xs font-bold text-(--btn-content) bg-(--btn-regular-bg) rounded-full px-2 py-0.5">{Math.round(glassBlur)}px</span>
					</div>
					<input
						aria-label={i18n(I18nKey.glassBlur)}
						type="range"
						min="0"
						max="30"
						step="1"
						value={glassBlur}
						oninput={(e) => {
							glassBlur = Number((e.currentTarget as HTMLInputElement).value);
							setNavbarGlassBlur(glassBlur);
						}}
						class="slider w-full"
					/>
				</div>
				{/if}
				{#if isGlassDistortionSwitchable}
				<div class="py-1">
					<div class="flex items-center justify-between mb-1.5">
						<span class="text-xs font-medium text-(--btn-content) opacity-80">{i18n(I18nKey.glassDistortion)}</span>
						<span class="text-xs font-bold text-(--btn-content) bg-(--btn-regular-bg) rounded-full px-2 py-0.5">{Math.round(glassScale)}</span>
					</div>
					<input
						aria-label={i18n(I18nKey.glassDistortion)}
						type="range"
						min="0"
						max="200"
						step="5"
						value={glassScale}
						oninput={(e) => {
							glassScale = Number((e.currentTarget as HTMLInputElement).value);
							setNavbarGlassScale(glassScale);
						}}
						class="slider w-full"
					/>
				</div>
				{/if}
				{#if isGlassWaveSwitchable}
				<div class="py-1">
					<div class="flex items-center justify-between mb-1.5">
						<span class="text-xs font-medium text-(--btn-content) opacity-80">{i18n(I18nKey.glassWaveDensity)}</span>
						<span class="text-xs font-bold text-(--btn-content) bg-(--btn-regular-bg) rounded-full px-2 py-0.5">{glassFrequency.toFixed(3)}</span>
					</div>
					<input
						aria-label={i18n(I18nKey.glassWaveDensity)}
						type="range"
						min="0.004"
						max="0.02"
						step="0.001"
						value={glassFrequency}
						oninput={(e) => {
							glassFrequency = Number((e.currentTarget as HTMLInputElement).value);
							setNavbarGlassFrequency(glassFrequency);
						}}
						class="slider w-full"
					/>
				</div>
				{/if}
			</div>
		</div>
		{/if}
	{/if}

	<!-- Effects Tab: Sakura -->
	{#if activeTab === "effects"}
		{#if isSakuraSwitchable}
		<div class="">
			<div class="section-title">
				{i18n(I18nKey.effectsSettings)}
				<button aria-label="Reset to Default" class="btn-regular rounded-md active:scale-90"
						class:opacity-0={sakuraEnabled === defaultSakuraEnabled} class:pointer-events-none={sakuraEnabled === defaultSakuraEnabled}
						disabled={sakuraEnabled === defaultSakuraEnabled} aria-hidden={sakuraEnabled === defaultSakuraEnabled ? "true" : undefined}
						onclick={() => { sakuraEnabled = defaultSakuraEnabled; setSakuraEnabled(defaultSakuraEnabled); }}>
					<div class="text-(--btn-content)">
						<Icon icon="fa7-solid:arrow-rotate-left" class="text-[0.75rem]"></Icon>
					</div>
				</button>
			</div>
			<button
				class="w-full btn-regular rounded-md py-2 px-3 flex items-center gap-3 text-left active:scale-95 transition-all relative overflow-hidden"
				class:bg-(--btn-regular-bg-hover)={sakuraEnabled}
				onclick={toggleSakuraEnabled}
			>
				<Icon icon="mdi:flower-poppy" class="text-[1.25rem] shrink-0"></Icon>
				<span class="text-sm flex-1">{i18n(I18nKey.sakuraEffect)}</span>
				<div class="w-10 h-5 rounded-full transition-all duration-200 relative"
					 class:bg-(--primary)={sakuraEnabled}
					 class:bg-(--btn-regular-bg-active)={!sakuraEnabled}>
					<div class="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200"
						 class:left-0.5={!sakuraEnabled}
						 class:left-5={sakuraEnabled}></div>
				</div>
			</button>
		</div>
		{/if}
	{/if}
	</div>
</div>
{/if}
