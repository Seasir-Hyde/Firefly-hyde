import {
	type NavBarConfig,
	type NavBarLink,
	type NavBarSearchConfig,
	NavBarSearchMethod,
} from "../types/navBarConfig";

// ============================================================================
// 导航栏配置 - 根据顺序动态生成导航栏链接
// NavBar Configuration - Dynamically generate navigation bar links based on order
// ============================================================================
const getDynamicNavBarConfig = (): NavBarConfig => {
	// 基础导航栏链接
	const links: NavBarLink[] = [];

	// 主页
	links.push(LinkPresets.Home);

	// 文章及其子菜单
	links.push({
		name: "文章",
		url: "#",
		icon: "material-symbols:article",
		children: [
			// 归档
			LinkPresets.Archive,

			// 分类
			LinkPresets.Categories,

			// 标签
			LinkPresets.Tags,

			// 系列
			LinkPresets.Series,
		],
	});

	//社交及其子菜单
	links.push({
		name: "社交",
		url: "#",
		icon: "material-symbols:group",
		children: [
			// 友链
			LinkPresets.Friends,

			// 留言
			LinkPresets.Guestbook,
		],
	});

	// 我的及其子菜单
	links.push({
		name: "动态",
		url: "#",
		icon: "material-symbols:bolt-outline",
		children: [
			// 朋友圈（友链 RSS 聚合）
			LinkPresets.Moments,

			// 动态
			LinkPresets.Dynamic,
		],
	});

	// 我的及其子菜单
	links.push({
		name: "我的",
		url: "#",
		icon: "material-symbols:person",
		children: [
			// 相册
			LinkPresets.Gallery,

			// 哔哩哔哩追番
			LinkPresets.Bilibili,

			// 书签导航
			LinkPresets.Booknav,

			// 番组计划
			LinkPresets.Bangumi,

			// 设备
			LinkPresets.Devices,

			// 音乐
			LinkPresets.Music,

			// 足迹
			LinkPresets.Places,
			// VNDB
			LinkPresets.VNDB,

			// MyAnimeList
			LinkPresets.MAL,
		],
	});

	// 关于及其子菜单
	links.push({
		name: "更多",
		url: "/content/",
		icon: "material-symbols:info",
		children: [
			// 打赏
			LinkPresets.Sponsor,

			// 关于页面
			LinkPresets.About,
		],
	});

	// 关于及其子菜单
	links.push({
		name: "其他",
		url: "/other/",
		icon: "material-symbols:more-horiz",
		children: [
			// 项目
			LinkPresets.Projects,

			// 时间线
			LinkPresets.Timeline,

			// 技能
			LinkPresets.Skills,

			{
				name: "站点统计",
				url: "/analytics/",
				icon: "material-symbols:monitoring-rounded",
			},
			{
				name: "Umami统计",
				url: "https://umami.seasir.top/share/cp5SqrNUOxbulLZt/seasir.top",
				external: true,
				icon: "fa7-solid:chart-simple",
			},
			{
				name: "站点流量分析",
				url: "https://eostatus.seasir.top/",
				external: true,
				icon: "material-symbols:monitoring-rounded",
			},
			{
				name: "访客计数与访问",
				url: "https://open-kounte.seasir.top/",
				external: true,
				icon: "fa7-solid:chart-simple",
			},
		],
	});

	// 自定义导航栏链接
	links.push({
		name: "链接",
		url: "#",
		icon: "material-symbols:link",
		// 子菜单
		children: [
			{
				name: "GitHub",
				url: "https://github.com/Seasir-Hyde/Firefly-hyde",
				external: true,
				icon: "fa7-brands:github",
			},
			{
				name: "Gitee",
				url: "https://gitee.com/SeasirHyde",
				external: true,
				icon: "fa7-brands:gitee",
			},
			{
				name: "CNB",
				url: "https://cnb.cool/W3C/Hyde/Firefly-hyde",
				external: true,
				icon: "tdesign:logo-cnb-filled",
			},
			{
				name: "个人主页",
				url: "https://home.seasir.top/",
				external: true,
				icon: "material-symbols:home",
			},
			{
				name: "个人图床",
				url: "https://imgbed.seasir.top/",
				external: true,
				icon: "material-symbols:upload-rounded",
			},
			{
				name: "租房记",
				url: "https://rentledger.seasir.top/",
				external: true,
				icon: "material-symbols:home",
			},
			{
				name: "圣诞树",
				url: "https://christmas.seasir.top/",
				external: true,
				icon: "material-symbols:home",
			},
		],
	});

	// 自定义导航栏链接示例2：带子菜单（混用预设链接）
	// links.push({
	// 	name: "链接",
	// 	url: "/links/",
	// 	icon: "material-symbols:link",

	// 	// 子菜单
	// 	children: [
	// 		{
	// 			name: "GitHub",
	// 			url: "https://github.com/CuteLeaf/Firefly",
	// 			external: true,
	// 			icon: "fa7-brands:github",
	// 		},
	// 		{
	// 			name: "Bilibili",
	// 			url: "https://space.bilibili.com/38932988",
	// 			external: true,
	// 			icon: "fa7-brands:bilibili",
	// 		},
	// 		LinkPreset.Friends,
	// 	],
	// });

	// 仅返回链接，其它导航搜索相关配置在模块顶层常量中独立导出

	return { links } as NavBarConfig;
};

// 导航搜索配置
export const navBarSearchConfig: NavBarSearchConfig = {
	method: NavBarSearchMethod.PageFind,
};

// ============================================================================
// 链接预设 - 可自由自定义导航栏链接的名称、图标和URL
// Link Presets - Allows free customization of the name, icon, and URL of navigation bar links
// ============================================================================
export const LinkPresets: Record<string, NavBarLink> = {
	Home: {
		name: "主页",
		url: "/",
		icon: "material-symbols:home",
	},
	Archive: {
		name: "归档",
		url: "/archive/",
		icon: "material-symbols:archive",
	},
	Categories: {
		name: "分类",
		url: "/categories/",
		icon: "material-symbols:folder-open-rounded",
	},
	Tags: {
		name: "标签",
		url: "/tags/",
		icon: "material-symbols:label",
	},
	Series: {
		name: "系列",
		url: "/series/",
		icon: "material-symbols:layers",
	},
	Friends: {
		name: "友链",
		url: "/friends/",
		icon: "material-symbols:link-2-rounded",
		pageKey: "friends",
	},
	Guestbook: {
		name: "留言",
		url: "/guestbook/",
		icon: "material-symbols:chat",
		pageKey: "guestbook",
	},
	Dynamic: {
		name: "动态",
		url: "/dynamic/",
		icon: "material-symbols:forum-rounded",
		pageKey: "dynamic",
	},
	Gallery: {
		name: "相册",
		url: "/gallery/",
		icon: "material-symbols:photo-library",
		pageKey: "gallery",
	},
	Booknav: {
		name: "书签导航",
		url: "/booknav/",
		icon: "material-symbols:bookmarks",
		pageKey: "booknav",
	},
	Bilibili: {
		name: "哔哩哔哩",
		url: "/bilibili/",
		icon: "fa7-brands:bilibili",
		pageKey: "bilibili",
	},
	Bangumi: {
		name: "番组计划",
		url: "/bangumi/",
		icon: "material-symbols:movie",
		pageKey: "bangumi",
	},
	VNDB: {
		name: "VNDB",
		url: "/vndb/",
		icon: "material-symbols:chrome-reader-mode-rounded",
		pageKey: "vndb",
	},
	MAL: {
		name: "AnimeList",
		url: "/myanimelist/",
		icon: "material-symbols:menu-book",
		pageKey: "mal",
	},
	Devices: {
		name: "设备",
		url: "/devices/",
		icon: "material-symbols:devices",
	},
	Projects: {
		name: "项目",
		url: "/projects/",
		icon: "material-symbols:work",
	},
	Skills: {
		name: "技能",
		url: "/skills/",
		icon: "material-symbols:psychology",
	},
	Timeline: {
		name: "时间线",
		url: "/timeline/",
		icon: "material-symbols:timeline",
	},
	Music: {
		name: "音乐",
		url: "/music/",
		icon: "material-symbols:music-note-rounded",
		pageKey: "music",
	},
	Places: {
		name: "足迹",
		url: "/places/",
		icon: "material-symbols:location-on",
		pageKey: "places",
	},
	Moments: {
		name: "朋友圈",
		url: "/moments/",
		icon: "material-symbols:rss-feed-rounded",
	},
	Admin: {
		name: "登录",
		url: "/admin/",
		icon: "material-symbols:lock",
	},
	Anime: {
		name: "追番",
		url: "/anime/",
		icon: "material-symbols:live-tv",
		pageKey: "anime",
	},
	Sponsor: {
		name: "打赏",
		url: "/sponsor/",
		icon: "material-symbols:favorite",
		pageKey: "sponsor",
	},
	About: {
		name: "关于我",
		url: "/about/",
		icon: "material-symbols:person",
	},
};

export const navBarConfig: NavBarConfig = getDynamicNavBarConfig();
