// 從本機 素材/ 產生不進 git 的配圖到 images/private/（.gitignore 已排除）。
// 這些圖尺度較高，只隨 Cloudflare Pages 從本機上傳，不能 commit。
// 規格比照其他配圖：大圖寬 1280（不放大）WebP q80，縮圖 340x154 裁切 WebP q72。
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = join(import.meta.dirname, "..");
const SRC = join(ROOT, "素材", "管理員的窺視");
const OUT = join(ROOT, "images", "private");

// [輸出檔名, 素材檔名開頭, 是否產生縮圖]
const IMAGES = [
  ["dorm_cctv_tc", "ss_142b8", true], // 宿舍監視器視角（中文介面）
  ["dorm_cctv_en", "ss_8de8f", true], // 同一畫面的英文介面
  ["dorm_event", "ss_e7291", true], // 互動事件畫面（無文字，中英文共用）
  ["dorm_cast", "螢幕擷取畫面 2026-12-10 162332", false], // 主要與支線角色合照（未打碼原圖，中英文共用）
];

if (!existsSync(SRC)) {
  console.error(`找不到素材資料夾：${SRC}`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
const files = readdirSync(SRC);
for (const [name, prefix, thumb] of IMAGES) {
  const file = files.find((f) => f.startsWith(prefix));
  if (!file) {
    console.error(`素材缺少 ${prefix}*`);
    process.exit(1);
  }
  const src = join(SRC, file);
  await sharp(src).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toFile(join(OUT, `${name}.webp`));
  if (thumb) await sharp(src).resize(340, 154, { fit: "cover" }).webp({ quality: 72 }).toFile(join(OUT, `${name}_thumb.webp`));
  console.log(`images/private/${name}.webp ← ${file}`);
}
