// 把要上線的檔案整理到 dist/，再由 wrangler pages deploy 上傳到 Cloudflare Pages。
// 用白名單：素材/、worker/、docs/、scripts/、.github/、node_modules/ 等都不會進 dist/。
// images/private/ 與 videos/private/ 不進 git，但要上線，缺檔時中止（先跑 npm run private-media）。
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const DIRS = ["css", "js", "images", "videos"];
const FILES = ["robots.txt", "sitemap.xml", "_headers"];

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
const pages = readdirSync(ROOT).filter((f) => f.endsWith(".html"));
for (const f of [...pages, ...FILES]) cpSync(join(ROOT, f), join(DIST, f));
for (const d of DIRS) {
  if (existsSync(join(ROOT, d))) cpSync(join(ROOT, d), join(DIST, d), { recursive: true });
}

// 檢查頁面引用的本機檔案都在 dist/ 裡（含 images/private/ 與 videos/private/）
const missing = [];
for (const page of pages) {
  const html = readFileSync(join(ROOT, page), "utf8");
  for (const [, ref] of html.matchAll(/(?:src|href|poster|data-video)="((?:images|videos|css|js)\/[^"?#]+)/g)) {
    if (!existsSync(join(DIST, ref))) missing.push(`${page} → ${ref}`);
  }
}
if (missing.length) {
  console.error("dist/ 缺少以下檔案（請先執行 npm run private-media）：\n" + missing.join("\n"));
  process.exit(1);
}
console.log(`dist/ 完成：${pages.length} 頁，${DIRS.join("、")}、${FILES.join("、")}`);
