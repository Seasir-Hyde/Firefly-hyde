/**
 * 准备 EdgeOne Pages 部署产物（dist/）
 *
 * 职责（合并了原 copy-edgeone-config.ts 与 assemble-admin-dist.mjs 两个脚本）：
 * 1. 生成「产物模式」的 dist/edgeone.json
 *    —— 读仓库根 edgeone.json，剔除 buildCommand / outputDirectory / nodeVersion
 *       等构建期字段，只保留产物部署需要的 headers / caches / redirects；
 *       再按需合并 admin/edgeone.json 的 cloudFunctions。
 * 2. 组装 admin 管理后台到 dist/
 *    —— 构建 admin 前端、打包 isomorphic-git、复制 admin 产物与函数目录、
 *       生成 dist/package.json。
 *
 * 为什么必须剔除 buildCommand：
 *   `edgeone pages deploy ./dist`（以及控制台手动上传 dist）只会上传 dist/ 目录，
 *   仓库根目录的 edgeone.json 不会随之上传，Pages 于是退回控制台默认缓存策略
 *   （Cache-Control: max-age=0, must-revalidate），导致 HTML 每次都回源。
 *   所以缓存相关配置必须放进产物目录。
 *   但产物目录里的 edgeone.json 不能带 buildCommand：平台看到 buildCommand 就会
 *   把它当成源码仓库，先执行构建命令，而产物目录里没有可执行的 build 脚本
 *   （实测：Command "build" not found），构建必然失败。
 *
 * 为什么 edgeone.json 要「合并」而不是「谁后跑谁赢」：
 *   根配置与 admin/edgeone.json 各带一部分必须保留的字段：
 *     - 只留根那份 → 丢失 admin 的 cloudFunctions.nodejs.maxDuration = 120，
 *       Cloud Functions 回落默认 30s，而 git.js 实测 shallow clone ≈ 28s，
 *       30s 超时会概率性失败，文章发布功能不可用；
 *     - 只留 admin 那份 → 丢失博客的缓存策略（/_astro/* 一年 immutable 等），
 *       直接影响 Lighthouse 分数。
 *
 * 使用方式：
 * - 在根目录 package.json 的 build 脚本中调用（无条件执行）
 * - 设 BUILD_ADMIN=1 时才组装 admin；不设则只生成产物配置
 *   （让只跑博客的构建也能拿到正确的缓存策略）
 */

import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const ADMIN_DIR = resolve(ROOT, "admin");
const DIST = resolve(ROOT, "dist");
const ADMIN_DIST = resolve(ADMIN_DIR, "dist");
const DEPLOY_EDGEONE_JSON = resolve(DIST, "edgeone.json");

function log(msg) {
	console.log(`[prepare-deploy] ${msg}`);
}

/**
 * 生成「产物模式」的 dist/edgeone.json。
 *
 * 产物模式 = 只保留产物部署真正需要的字段：
 *   headers / caches / redirects —— 响应头、边缘缓存策略、重定向规则
 * 剔除 buildCommand / outputDirectory / nodeVersion —— 构建期字段，
 *   带过去会让平台把产物目录当成源码仓库去跑构建（实测会失败）。
 *
 * cloudFunctions 只在本次确实要部署 admin 时才合并：
 *   产物里没有 cloud-functions/ 目录却声明 cloudFunctions 配置，
 *   平台无从知道该配置对应哪些函数，属于无效声明。
 */
async function writeDeployEdgeoneConfig() {
	const rootConfig = JSON.parse(
		await readFile(resolve(ROOT, "edgeone.json"), "utf8"),
	);

	// admin 的 cloudFunctions（maxDuration 等运行时参数）
	let cloudFunctions;
	const adminEdgeoneJson = resolve(ADMIN_DIR, "edgeone.json");
	const deployAdmin = existsSync(ADMIN_DIR) && process.env.BUILD_ADMIN === "1";
	if (deployAdmin && existsSync(adminEdgeoneJson)) {
		const adminConfig = JSON.parse(await readFile(adminEdgeoneJson, "utf8"));
		cloudFunctions = adminConfig.cloudFunctions;
	}

	const config = {
		$schema:
			rootConfig.$schema ||
			"https://cdnstatic.tencentcs.com/edgeone/pages/docs/edgeone.schema.json",
		...(rootConfig.headers ? { headers: rootConfig.headers } : {}),
		...(rootConfig.caches ? { caches: rootConfig.caches } : {}),
		...(rootConfig.redirects ? { redirects: rootConfig.redirects } : {}),
		...(cloudFunctions ? { cloudFunctions } : {}),
	};

	// /api/* 的缓存策略：只收紧「admin 受保护接口」，不动公开接口与博客静态 JSON。
	//
	// 分级依据（EdgeOne 官方规则）：
	//   - 边缘函数后处理，最终以函数自身响应头为准 → 函数里已设的 s-maxage 不受影响；
	//   - 源站响应含 no-store / private / no-cache → 节点不缓存；
	//   - 响应含 Set-Cookie、或请求带 Cookie → 识别为个性化响应，自动跳过缓存。
	//
	// 现状盘点（admin 各函数自身的缓存设置）：
	//   - 受保护接口（announcements / devices / quotes / site-flags / friend-applications /
	//     image / posts / config / data / spec / build）→ 全部自带 no-store ✅
	//   - auth/login、auth/logout → 带 Set-Cookie，自动跳过缓存 ✅
	//   - auth/me → 只返回用户名与角色，无凭证；且请求必带 Cookie，自动跳过缓存 ✅
	//   - public/* → 自带 s-maxage=60（公开只读数据，本就该缓存）✅
	//
	// 因此这里只需要一条兜底：把 /api/* 的边缘缓存关掉（cacheTtl 0），
	// 防止将来新增的 admin 接口忘了设 no-store 时被边缘缓存 —— 那会导致
	// 鉴权失败响应被缓存、出现串号。
	//
	// 注意不要给 /api/* 加 Cache-Control: no-store 的 headers 规则：
	//   博客自己的 3 个静态 JSON（/api/allPostMeta.json 7.5KB、
	//   /api/github-pushes.json 40.5KB）也在这条路径下，它们是「部署即更新」的
	//   文件，保留 s-maxage=300 的边缘缓存可以显著减少回源；
	//   而 public/* 接口的 60s 缓存是刻意设计的，不应被一刀切掉。
	//   真正的 no-store 由函数自身响应头承担，优先级高于 edgeone.json 规则。
	config.caches = [...(config.caches || []), { source: "/api/*", cacheTtl: 0 }];

	await mkdir(DIST, { recursive: true });
	await writeFile(
		DEPLOY_EDGEONE_JSON,
		`${JSON.stringify(config, null, "\t")}\n`,
		"utf8",
	);
	log(
		`已生成产物配置 dist/edgeone.json（headers/caches/redirects${
			cloudFunctions ? " + cloudFunctions" : ""
		}）`,
	);
}

/**
 * 组装 admin 管理后台到 dist/。
 *
 * 仅在 BUILD_ADMIN=1 时执行：普通主题用户的 `pnpm build` 不该被 admin 拖累
 * （admin 构建要装依赖 + 跑 Vite + 打包 isomorphic-git，耗时明显）。
 */
async function assembleAdmin() {
	if (!existsSync(ADMIN_DIR)) {
		log("admin 目录不存在，跳过组装");
		return;
	}

	if (process.env.BUILD_ADMIN !== "1") {
		log("未设置 BUILD_ADMIN=1，跳过 admin 组装");
		return;
	}

	log("开始组装 admin 管理后台...");

	// 1. 安装 admin 依赖（包含 devDependencies，因为构建需要 TypeScript 类型定义和 Vite）
	log("安装 admin 依赖...");
	execSync("pnpm install", {
		cwd: ADMIN_DIR,
		stdio: "inherit",
		env: { ...process.env, NODE_ENV: "development" },
	});

	// 2. 构建 admin 前端
	log("构建 admin 前端...");
	execSync("pnpm build:vite", { cwd: ADMIN_DIR, stdio: "inherit" });

	// 3. 打包 isomorphic-git
	log("打包 isomorphic-git...");
	execSync("pnpm bundle:git", { cwd: ADMIN_DIR, stdio: "inherit" });

	// 4. 创建 admin 目录在 dist 中
	//    先清空旧产物，避免上一次构建的哈希文件残留（Vite 产物文件名带内容哈希，
	//    不清理会在 dist/admin/assets/ 里越积越多）。
	//    但 rm 在受限环境（部分沙箱会拦截删除）可能抛错，这里降级为警告继续：
	//    后续 cp 会覆盖同名文件，构建仍然可用，最坏只是残留几个未引用的旧哈希文件。
	const adminOut = resolve(DIST, "admin");
	if (existsSync(adminOut)) {
		try {
			await rm(adminOut, { recursive: true, force: true });
		} catch (err) {
			log(
				`警告：清空 ${adminOut} 失败（${err?.message || err}），继续覆盖写入`,
			);
		}
	}
	await mkdir(adminOut, { recursive: true });

	// 5. 复制 admin 前端产物到 dist/admin/
	if (existsSync(ADMIN_DIST)) {
		await cp(ADMIN_DIST, adminOut, { recursive: true });
		log(`已复制 admin 前端：${ADMIN_DIST} → ${adminOut}`);
	} else {
		throw new Error(`admin 构建产物不存在：${ADMIN_DIST}`);
	}

	// 6. 复制 edge-functions 到 dist/ 根级
	const edgeFunctions = resolve(ADMIN_DIR, "edge-functions");
	if (existsSync(edgeFunctions)) {
		await cp(edgeFunctions, resolve(DIST, "edge-functions"), {
			recursive: true,
		});
		log("已复制 edge-functions");
	}

	// 7. 复制 cloud-functions 到 dist/ 根级
	const cloudFunctions = resolve(ADMIN_DIR, "cloud-functions");
	if (existsSync(cloudFunctions)) {
		await cp(cloudFunctions, resolve(DIST, "cloud-functions"), {
			recursive: true,
		});
		log("已复制 cloud-functions");
	}

	// 8. 复制 middleware.js
	const middleware = resolve(ADMIN_DIR, "middleware.js");
	if (existsSync(middleware)) {
		await cp(middleware, resolve(DIST, "middleware.js"));
		log("已复制 middleware.js");
	}

	// 9. 生成根级 package.json（EdgeOne CLI 要求）
	const adminPkgSrc = resolve(ADMIN_DIR, "package.json");
	const adminPkg = JSON.parse(await readFile(adminPkgSrc, "utf8"));
	const deployPkg = {
		name: adminPkg.name || "firefly-admin",
		private: true,
		version: adminPkg.version || "0.1.0",
		type: "module",
	};
	await writeFile(
		resolve(DIST, "package.json"),
		`${JSON.stringify(deployPkg, null, "\t")}\n`,
		"utf8",
	);
	log("已生成 dist/package.json");

	log("✅ admin 管理后台组装完成！");
}

async function main() {
	// 产物配置无条件生成：即便不部署 admin，纯博客构建也需要正确的缓存策略，
	// 否则会退回控制台默认（HTML 每次回源，Lighthouse 分数受损）。
	await writeDeployEdgeoneConfig();

	await assembleAdmin();
}

main().catch((err) => {
	console.error("[prepare-deploy] 失败：", err);
	process.exitCode = 1;
});
