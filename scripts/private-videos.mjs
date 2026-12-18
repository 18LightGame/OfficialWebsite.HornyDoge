// 從本機 素材/ 產生不進 git 的預告片與封面／縮圖到 videos/private/ 與 images/private/（.gitignore 已排除）。
// 針對 4G 手機網路與 Cloudflare Pages 單檔 25 MiB 上限最佳化：
// - 1280x720 H.264 High@4.0 (yuv420p) + AAC 128kbps 立體聲
// - CRF 24 搭配 maxrate 1600k / bufsize 3200k（總位元率約 1.3–1.7 Mbps，4G 4–5 Mbps 順暢播放）
// - -movflags +faststart 將 moov atom 移至檔頭，支援 HTTP Range 206 秒開串流
// 若目標檔已存在且比來源檔新則跳過（加 --force 可強制重轉）。
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ffmpegPath from "ffmpeg-static";
import ffprobePath from "ffprobe-static";
import sharp from "sharp";

const ROOT = join(import.meta.dirname, "..");
const VIDEO_OUT = join(ROOT, "videos", "private");
const IMAGE_OUT = join(ROOT, "images", "private");
const CF_PAGES_LIMIT = 25 * 1024 * 1024;
const FORCE = process.argv.includes("--force");

const VIDEOS = [
  {
    name: "dorm_trailer",
    src: join(ROOT, "素材", "管理員的窺視", "預告片", "PeepingDormManager_Trailer.mp4"),
    posterTime: "00:01:08.2",
    gop: 48, // 24fps × 2s
  },
  {
    name: "office_trailer_tc",
    src: join(ROOT, "素材", "辦公室的窺視", "預告片", "PeepingOfficeWorker_Trailer_CN.mp4"),
    posterTime: "00:00:14.5",
    gop: 60, // 30fps × 2s
  },
  {
    name: "office_trailer_en",
    src: join(ROOT, "素材", "辦公室的窺視", "預告片", "PeepingOfficeWorker_Trailer_EN.mp4"),
    posterTime: "00:00:14.5",
    gop: 60, // 30fps × 2s
  },
];

function isFresh(srcPath, destPath) {
  if (FORCE || !existsSync(destPath)) return false;
  return statSync(destPath).mtimeMs >= statSync(srcPath).mtimeMs;
}

mkdirSync(VIDEO_OUT, { recursive: true });
mkdirSync(IMAGE_OUT, { recursive: true });

for (const item of VIDEOS) {
  if (!existsSync(item.src)) {
    console.error(`找不到預告片素材：${item.src}`);
    process.exit(1);
  }

  const mp4Dest = join(VIDEO_OUT, `${item.name}.mp4`);
  const posterDest = join(IMAGE_OUT, `${item.name}_poster.webp`);
  const thumbDest = join(IMAGE_OUT, `${item.name}_thumb.webp`);

  if (isFresh(item.src, mp4Dest)) {
    console.log(`跳過（已是最新）：videos/private/${item.name}.mp4`);
  } else {
    console.log(`轉檔中：videos/private/${item.name}.mp4 ...`);
    execFileSync(
      ffmpegPath,
      [
        "-y",
        "-v", "error",
        "-i", item.src,
        "-vf", "scale=1280:720:flags=lanczos",
        "-c:v", "libx264",
        "-preset", "slow",
        "-profile:v", "high",
        "-level:v", "4.0",
        "-pix_fmt", "yuv420p",
        "-crf", "24",
        "-maxrate", "1600k",
        "-bufsize", "3200k",
        "-g", String(item.gop),
        "-c:a", "aac",
        "-b:a", "128k",
        "-ac", "2",
        "-ar", "48000",
        "-movflags", "+faststart",
        mp4Dest,
      ],
      { stdio: "inherit" }
    );
  }

  const size = statSync(mp4Dest).size;
  if (size >= CF_PAGES_LIMIT) {
    console.error(`錯誤：${mp4Dest} 大小 ${(size / 1024 / 1024).toFixed(2)} MiB 超過 Cloudflare Pages 25 MiB 上限！`);
    process.exit(1);
  }

  if (isFresh(item.src, posterDest) && isFresh(item.src, thumbDest)) {
    console.log(`跳過（已是最新）：images/private/${item.name}_{poster,thumb}.webp`);
  } else {
    const frameBuf = execFileSync(
      ffmpegPath,
      [
        "-v", "error",
        "-ss", item.posterTime,
        "-i", item.src,
        "-frames:v", "1",
        "-f", "image2pipe",
        "-vcodec", "png",
        "pipe:1",
      ],
      { maxBuffer: 20 * 1024 * 1024 }
    );
    await sharp(frameBuf)
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 80, effort: 6 })
      .toFile(posterDest);
    await sharp(frameBuf)
      .resize(340, 154, { fit: "cover" })
      .webp({ quality: 72 })
      .toFile(thumbDest);
    console.log(`images/private/${item.name}_{poster,thumb}.webp ← ${item.posterTime}`);
  }

  const probe = JSON.parse(
    execFileSync(ffprobePath.path, ["-v", "error", "-show_format", "-show_streams", "-of", "json", mp4Dest], {
      encoding: "utf8",
    })
  );
  const v = probe.streams.find((s) => s.codec_type === "video");
  const srcSize = statSync(item.src).size;
  const ratio = ((1 - size / srcSize) * 100).toFixed(1);
  console.log(
    `完成：videos/private/${item.name}.mp4 — ${v.width}x${v.height}, ${Number(probe.format.duration).toFixed(1)}s, ` +
    `${(Number(probe.format.bit_rate) / 1e6).toFixed(2)} Mbps, ${(size / 1024 / 1024).toFixed(2)} MiB（減少 ${ratio}%）`
  );
}
