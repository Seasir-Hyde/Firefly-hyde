/**
 * GET /api/public/announcements  公告公开只读 API（Edge Functions，Edge Runtime）
 *
 * 无鉴权：middleware.js 白名单已放行 /api/public/*。供博客前台运行时 fetch。
 * 响应头：CORS（PUBLIC_ALLOWED_ORIGIN）+ Cache-Control 60s（同 public/quotes.js）。
 *
 * 公告数据源统一说明（2026-12-11）：
 *   KV 的 announcements_all 是公告内容的唯一可写源（admin 后台写入），
 *   本接口是它对前台的唯一出口；博客 src/config/announcementConfig.ts 退为兜底/种子。
 *
 * 返回规整后的数据：历史单 link 迁进 links 数组，并按 updatedAt 倒序
 * （前台取第一条即最新公告）。
 *
 * 单文件、零本地 import。只读，不含 JWT/写逻辑。
 */

const DATA_KEY = "announcements_all";

function getKV() {
	// biome-ignore lint/correctness/noUndeclaredVariables: firefly_kv 是 EdgeOne KV 绑定的全局变量
	if (typeof firefly_kv === "undefined" || !firefly_kv) return null;
	// biome-ignore lint/correctness/noUndeclaredVariables: 同上
	return firefly_kv;
}

/** 规整单个链接（与写入端 announcements/index.js 保持一致） */
function normalizeLink(input) {
	if (!input || typeof input !== "object") return undefined;
	const url = typeof input.url === "string" ? input.url.trim() : "";
	if (!url) return undefined;
	return {
		enable: input.enable !== false,
		text: typeof input.text === "string" ? input.text.trim() : "",
		url,
		external: input.external === true,
	};
}

/** 规整 links 数组（兼容传入单个对象） */
function normalizeLinks(input) {
	const raw = Array.isArray(input) ? input : input ? [input] : [];
	const out = [];
	for (const item of raw) {
		const link = normalizeLink(item);
		if (link) out.push(link);
	}
	return out.length ? out : undefined;
}

/** 读取时把历史单 link 迁进 links */
function readAnnouncement(item) {
	if (!item || typeof item !== "object") return null;
	const out = { ...item };
	if (!Array.isArray(out.links)) {
		const legacy = normalizeLinks(out.link);
		if (legacy) out.links = legacy;
	}
	if (out.links) delete out.link;
	return out;
}

function corsHeaders(context) {
	const origin = context.env?.PUBLIC_ALLOWED_ORIGIN || "*";
	return {
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Methods": "GET, OPTIONS",
		"Cache-Control": "public, max-age=60, s-maxage=60",
	};
}

function json(data, status, headers) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "content-type": "application/json; charset=utf-8", ...headers },
	});
}

export async function onRequest(context) {
	const cors = corsHeaders(context);

	if (context.request.method === "OPTIONS") {
		return new Response(null, { status: 204, headers: cors });
	}
	if (context.request.method !== "GET") {
		return json({ error: "method_not_allowed" }, 405, {
			...cors,
			Allow: "GET, OPTIONS",
		});
	}

	const kv = getKV();
	if (!kv) {
		return json({ error: "KV 未绑定" }, 500, cors);
	}

	const arr = await kv.get(DATA_KEY, { type: "json" });
	const items = (Array.isArray(arr) ? arr : [])
		.map((it) => readAnnouncement(it))
		.filter((it) => it !== null)
		.sort((a, b) =>
			String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")),
		);
	return json({ announcements: items, total: items.length }, 200, cors);
}
