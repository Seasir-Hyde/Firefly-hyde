// EdgeOne Makers 项目根 middleware：在所有请求前做轻量拦截
//
// 重要：EdgeOne middleware 的 context 文档只列了 request/next/redirect/rewrite/geo/clientIp，
// 不保证能访问 env。因此本中间件不读环境变量、不做 JWT 验签（验签需 JWT_SECRET）。
// 它只做两件不依赖 env 的事：
//   1. 非 /api/* 路径（SPA 静态资源）直接放行
//   2. /api/* 中，白名单（登录、公开只读）放行；其余要求请求带会话 Cookie，否则 401
// 真正的 JWT 签名验证由各受保护 Edge Function 内部完成（它们能访问 env.JWT_SECRET）。
// 这样即便 middleware 读不到 env，鉴权链路仍然完整。

export const config = {
	matcher: ["/api/:path*"],
};

// 白名单：无需登录即可访问的路径前缀
const PUBLIC_PATHS = ["/api/auth/login", "/api/auth/logout", "/api/public/"];

// 博客自身的公开静态接口（由 src/pages/api/*.json.ts 构建产出）。
//
// 为什么必须显式列出：
//   本中间件的 matcher 是 /api/:path*，会同时命中「admin 的受保护函数路由」
//   和「博客自己的公开 JSON 接口」。博客这几个接口是公开只读资源，
//   前台无 Cookie 直接 fetch（推荐位 /api/allPostMeta.json、日历、
//   动态 /api/dynamic.json、analytics 页 /api/github-pushes.json）。
//   若不放行，admin 一旦上线就会把它们全部拦成 401，
//   导致首页推荐位、日历、动态、Git 推送图表集体失效。
//
//   这里用「精确路径」而非放宽整个 /api/* ：只对这几个确知的公开文件放行，
//   其余 /api/* 仍然要求会话 Cookie，admin 接口的鉴权强度不受影响。
//
//   注意：新增博客公开接口时，必须同步往这里加一条，否则上线后该接口 401。
const PUBLIC_BLOG_APIS = new Set([
	"/api/allPostMeta.json",
	"/api/dynamic.json",
	"/api/github-pushes.json",
]);

function isPublic(pathname) {
	if (PUBLIC_BLOG_APIS.has(pathname)) return true;
	return PUBLIC_PATHS.some((p) => (p.endsWith("/") ? pathname.startsWith(p) : pathname === p));
}

function readCookie(cookieHeader, name) {
	if (!cookieHeader) return null;
	for (const seg of cookieHeader.split(";")) {
		const [k, ...v] = seg.trim().split("=");
		if (k === name) return decodeURIComponent(v.join("="));
	}
	return null;
}

function unauthorized() {
	return new Response(JSON.stringify({ error: "unauthorized" }), {
		status: 401,
		headers: { "content-type": "application/json; charset=utf-8" },
	});
}

// EdgeOne middleware 导出名必须是 `middleware`（不是 onRequest）
export async function middleware(context) {
	const { request, next } = context;
	const url = new URL(request.url);
	const { pathname, searchParams } = url;

	// 白名单放行
	if (isPublic(pathname)) {
		return next();
	}

	// 诊断模式：?diag=1 直接放行，让下游函数跑 Web Crypto 自检（定位 545）
	//
	// 安全说明：这个旁路只跳过「Cookie 存在性检查」，不跳过下游函数内的 JWT 验签，
	// 所以即便被利用也拿不到数据。但它仍然让未登录请求进入了受保护函数，
	// 会放大 545 错误与无效验签的开销，属于不必要的攻击面。
	// 生产部署默认关闭；排查 545 时可临时改为 "1"，排查完务必改回 "0"。
const DIAG_BYPASS_ENABLED = "0";

	if (DIAG_BYPASS_ENABLED === "1" && searchParams.get("diag") === "1") {
		return next();
	}

	// 其余 /api/* 要求带会话 Cookie；签名是否有效由下游函数验签
	const token = readCookie(request.headers.get("cookie"), "firefly_admin_token");
	if (!token) {
		return unauthorized();
	}

	return next();
}
