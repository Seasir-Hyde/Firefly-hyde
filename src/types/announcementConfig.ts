/**
 * 公告栏配置类型
 *
 * 数据源说明（2026-12-11 统一）：
 *   公告内容的**唯一可写源**是 EdgeOne KV（admin 后台管理，key: announcements_all），
 *   前台 Announcement.astro 在浏览器端运行时拉取 /api/public/announcements 渲染。
 *   本文件（announcementConfig.ts）退居为「本地兜底 / 种子来源」：
 *     - 前台拉取失败或尚未返回时，用这里的配置渲染，避免公告栏空白；
 *     - admin 的 seed 脚本以这里的配置作为初始种子数据。
 *   因此这里的字段必须与 KV 侧结构保持一致。
 *
 * 链接模型：统一为 links 数组（原先的单个 link 字段已被 links 取代，
 * 仅在类型上保留可选的 link 以兼容历史数据，渲染时以 links 为准）。
 */
export type AnnouncementLink = {
	enable: boolean; // 是否启用链接
	text: string; // 链接文字
	url: string; // 链接地址
	external?: boolean; // 是否外部链接
};

export type AnnouncementConfig = {
	// enable属性已移除，现在通过sidebarLayoutConfig统一控制
	title?: string; // 公告栏标题
	content: string; // 公告栏内容
	icon?: string; // 公告栏图标
	type?: "info" | "warning" | "success" | "error"; // 公告类型
	closable?: boolean; // 是否可关闭
	/** 公告链接（统一用 links 数组） */
	links?: AnnouncementLink[];
	/**
	 * 历史单链接字段（已被 links 取代）。
	 * 保留仅为兼容旧数据；渲染时 links 优先，links 缺失才回落到它。
	 */
	link?: AnnouncementLink;
};
