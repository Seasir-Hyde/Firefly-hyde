/**
 * CNB OpenAPI 客户端（读操作）
 *
 * Edge Functions 侧只做读：目录树、文件 raw、构建记录。
 * 写操作（git push）在 Cloud Functions 用 isomorphic-git 完成。
 *
 * 依赖环境变量：
 *   CNB_TOKEN   对博客仓库有读权限的访问令牌
 *   CNB_REPO    仓库标识，如 "xiangfeng-z/Firefly-zane"
 *   CNB_BRANCH  分支，默认 "main"
 */

const CNB_API_BASE = "https://api.cnb.cool";

export class CnbError extends Error {
	constructor(status, message) {
		super(message);
		this.name = "CnbError";
		this.status = status;
	}
}

function resolveConfig(env) {
	const token = env.CNB_TOKEN;
	const repo = env.CNB_REPO;
	if (!token || !repo) {
		throw new CnbError(500, "服务器缺少 CNB_TOKEN / CNB_REPO 配置");
	}
	return { token, repo, branch: env.CNB_BRANCH || "main" };
}

// 对路径的每一段做 encode，保留斜杠分隔（文件名可能含空格、中文）
function encodePath(path) {
	return path
		.split("/")
		.map((seg) => encodeURIComponent(seg))
		.join("/");
}

async function cnbFetch(env, url, accept) {
	const { token } = resolveConfig(env);
	return fetch(url, {
		headers: {
			Authorization: `Bearer ${token}`,
			Accept: accept,
		},
	});
}

/**
 * 从 CNB 错误响应里提取可读的原因。
 *
 * CNB 的错误体有两种形态（取决于请求的 Accept 头）：
 *   - Accept: application/json → {"errcode":10023,"errmsg":"..."}
 *   - Accept: text/plain        → 纯文本 errmsg（无 JSON 外壳）
 * 两种都要能读，否则 raw 端点（用 text/plain）会丢掉错误原因。
 *
 * 返回形如 "（403 / errcode 10023）：The token's authorization scope ... "
 * 的后缀；解析不出来时返回空串，调用方保持原有文案。
 */
async function readCnbErrorDetail(res) {
	let body = "";
	try {
		body = await res.text();
	} catch {
		return "";
	}
	if (!body) return "";

	// 先按 JSON 解析（errcode + errmsg）
	try {
		const parsed = JSON.parse(body);
		const errmsg = typeof parsed?.errmsg === "string" ? parsed.errmsg : "";
		const errcode = parsed?.errcode;
		if (errmsg) {
			return errcode !== undefined
				? `（${res.status} / errcode ${errcode}）：${errmsg}`
				: `（${res.status}）：${errmsg}`;
		}
	} catch {
		// 非 JSON（Accept: text/plain 的纯文本错误体），整体作为原因
	}

	// 纯文本：截断避免超长响应撑爆日志与界面
	const text = body.trim();
	if (!text) return "";
	const clipped = text.length > 300 ? `${text.slice(0, 300)}…` : text;
	return `（${res.status}）：${clipped}`;
}

/**
 * 统一的失败抛错：把 CNB 的 errcode / errmsg 透出到界面。
 *
 * 背景：CNB 对「令牌授权范围不匹配」返回 403，
 * 响应体里明确写了缺哪个 scope（如 repo-cnb-history:r）。
 * 若只透传状态码，运营只能看到「读取构建记录失败（403）」而无从定位。
 */
async function throwCnbError(res, prefix) {
	const detail = await readCnbErrorDetail(res);
	throw new CnbError(res.status, `${prefix}${detail}`);
}

/**
 * 读取目录或单文件的 contents 元信息。
 * 传目录路径返回 entries；传文件路径返回含 base64 content 的对象。
 */
export async function getContents(env, path) {
	const { repo, branch } = resolveConfig(env);
	const encoded = encodePath(path);
	const url = `${CNB_API_BASE}/${repo}/-/git/contents/${encoded}?ref=${encodeURIComponent(branch)}`;
	const res = await cnbFetch(env, url, "application/json");
	if (!res.ok) {
		await throwCnbError(res, `读取目录失败：${path}`);
	}
	return await res.json();
}

/**
 * 读取文件原始文本（markdown 正文）。
 * raw 端点路径形态为 {ref}/{path}。
 */
export async function getRaw(env, path) {
	const { repo, branch } = resolveConfig(env);
	const refWithPath = encodePath(`${branch}/${path}`);
	const url = `${CNB_API_BASE}/${repo}/-/git/raw/${refWithPath}`;
	const res = await cnbFetch(env, url, "text/plain");
	if (res.status === 404) {
		// 404 的语义是「这个路径没有文件」，与其它错误不同，
		// 保留原文案（调用方据此判断文件不存在而非服务故障）。
		throw new CnbError(404, `文件不存在：${path}`);
	}
	if (!res.ok) {
		await throwCnbError(res, `读取文件失败：${path}`);
	}
	return await res.text();
}

/**
 * 递归列出某目录下所有 markdown 文件（.md/.mdx）的相对路径。
 */
export async function listMarkdownFiles(env, dir) {
	const result = [];
	const root = await getContents(env, dir);
	const entries = root.entries ?? [];

	const subDirTasks = [];
	for (const entry of entries) {
		if (entry.type === "tree") {
			subDirTasks.push(listMarkdownFiles(env, entry.path));
		} else if (entry.type === "blob" && /\.mdx?$/.test(entry.name)) {
			result.push(entry.path);
		}
	}
	const subResults = await Promise.all(subDirTasks);
	for (const sub of subResults) {
		result.push(...sub);
	}
	return result;
}

/**
 * 读取构建记录列表（默认 main 分支 push 事件）。
 * 端点 GET /{repo}/-/build/logs 需 token 含 scope `repo-cnb-history:r`，
 * 否则 CNB 返回 403，响应体 errmsg 明确写出缺失的 scope
 * （2026-07-08 实测：errcode 10023 / Missing required scopes: repo-cnb-history:r）。
 * 该原因会随错误一起透出到后台界面，便于直接定位该去补哪个授权范围。
 */
export async function getBuildLogs(env, opts = {}) {
	const { repo, branch } = resolveConfig(env);
	const params = new URLSearchParams();
	params.set("targetRef", opts.targetRef ?? branch);
	if (opts.event) params.set("event", opts.event);
	params.set("page_size", String(opts.pageSize ?? 20));
	const url = `${CNB_API_BASE}/${repo}/-/build/logs?${params.toString()}`;
	const res = await cnbFetch(env, url, "application/json");
	if (!res.ok) {
		await throwCnbError(res, "读取构建记录失败");
	}
	return await res.json();
}
