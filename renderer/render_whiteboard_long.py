#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Cloud Whiteboard Stickman Renderer powered by gnipbao/whiteboard-video-engine + FFmpeg.
Extracts crisp black-ink line art from each high-res stickman illustration and drives
`whiteboard render-image` to animate real stroke-by-stroke hand drawing + contour color fill.
No burned-in subtitles (clean full-bleed whiteboard canvas).
"""
import argparse
import concurrent.futures
import json
import os
import shutil
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

WIDTH = 1920
HEIGHT = 1080
FPS = 24


def probe_duration(path: str) -> float:
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", path],
        capture_output=True, text=True, check=True,
    )
    return float(res.stdout.strip())


def prepare_registered_pair(src_path: str, color_out: str, lineart_out: str):
    """Resize color art to exact 1920x1080 and extract pixel-registered black-ink lineart."""
    im = Image.open(src_path).convert("RGB")
    # Center-crop / fit to 16:9 1920x1080 cleanly
    sw, sh = im.size
    target_ratio = WIDTH / HEIGHT
    src_ratio = sw / sh
    if src_ratio > target_ratio:
        new_w = int(sh * target_ratio)
        left = (sw - new_w) // 2
        im = im.crop((left, 0, left + new_w, sh))
    elif src_ratio < target_ratio:
        new_h = int(sw / target_ratio)
        top = (sh - new_h) // 2
        im = im.crop((0, top, sw, top + new_h))
    im = im.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    im.save(color_out, "PNG")

    # Extract crisp black marker ink strokes on pure #FFFFFF background
    arr = np.asarray(im, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    # Dark ink pixels (low luminance) + subtle dark edges
    sat = np.max(arr, axis=2) - np.min(arr, axis=2)
    is_ink = (lum < 125.0) & ~((sat > 75.0) & (lum > 70.0))

    # Also capture strong fine contour edges from grayscale
    gray_im = im.convert("L")
    edges = np.asarray(gray_im.filter(ImageFilter.FIND_EDGES), dtype=np.float32)
    is_ink = is_ink | ((edges > 65.0) & (lum < 175.0))

    line_arr = np.where(is_ink, 0, 255).astype(np.uint8)
    Image.fromarray(line_arr, mode="L").convert("RGB").save(lineart_out, "PNG")


def render_single_scene(idx: int, scene: dict, ep_dir: str, work_dir: str) -> str:
    img_rel = scene["image"]
    img_path = os.path.join(ep_dir, img_rel)
    if not os.path.exists(img_path):
        raise FileNotFoundError(f"Missing scene image: {img_path}")

    dur = max(6.0, float(scene["end"]) - float(scene["start"]))
    # Draw strokes for ~78% of the scene duration, then contour-wipe color & hold for ~22%
    tail_color = round(min(7.5, max(3.5, dur * 0.22)), 2)
    hand = scene.get("hand", "asian")

    color_png = os.path.join(work_dir, f"scene_{idx:03d}_color.png")
    lineart_png = os.path.join(work_dir, f"scene_{idx:03d}_lineart.png")
    prepare_registered_pair(img_path, color_png, lineart_png)

    seg_raw = os.path.join(work_dir, f"seg_{idx:03d}_raw.mp4")
    seg_norm = os.path.join(work_dir, f"seg_{idx:03d}.mp4")

    cmd = [
        "whiteboard", "render-image", lineart_png,
        "-o", seg_raw,
        "--source-image", color_png,
        "--source-fit", "exact",
        "--width", str(WIDTH),
        "--height", str(HEIGHT),
        "--duration", f"{dur:.2f}",
        "--fps", str(FPS),
        "--stroke-detail", "rich",
        "--hand", hand,
        "--color-fill", "contour-wipe",
        "--tail-color", f"{tail_color:.2f}",
    ]
    print(f"[Scene {idx:02d}] Drawing {dur:.1f}s stroke-by-stroke whiteboard animation ({img_rel})...", flush=True)
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[Scene {idx:02d}] FATAL whiteboard render-image error:\n{res.stdout[-600:]}\n{res.stderr[-1200:]}", file=sys.stderr, flush=True)
        raise RuntimeError(f"whiteboard render-image failed on scene {idx}")

    # Smooth fade-in/out + optional subtle top chapter pill (NO burned-in subtitles!)
    fade_out_start = max(0.0, dur - 0.35)
    vf_parts = [
        f"scale={WIDTH}:{HEIGHT},fps={FPS}",
        f"fade=t=in:st=0:d=0.35,fade=t=out:st={fade_out_start:.2f}:d=0.35",
    ]
    chapter_banner = scene.get("chapter_banner", "").strip()
    if chapter_banner:
        safe_txt = chapter_banner.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
        font_file = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
        vf_parts.append(
            f"drawbox=x=36:y=28:w=960:h=58:color=black@0.76:t=fill,"
            f"drawtext=fontfile={font_file}:text='{safe_txt}':fontcolor=white:fontsize=28:x=60:y=43"
        )

    subprocess.run([
        "ffmpeg", "-y", "-i", seg_raw,
        "-t", f"{dur:.2f}",
        "-vf", ",".join(vf_parts),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-an",
        seg_norm,
    ], check=True)
    return seg_norm


def make_thumbnail(ep: dict, ep_dir: str, out_jpg: str):
    th = ep.get("thumbnail", {})
    base_rel = th.get("image") or "images/thumbnail.jpg"
    base_path = os.path.join(ep_dir, base_rel)
    if not os.path.exists(base_path):
        base_path = os.path.join(ep_dir, ep["scenes"][0]["image"])

    im = Image.open(base_path).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    draw = ImageDraw.Draw(im, "RGBA")

    for y in range(360, 720):
        alpha = int(215 * ((y - 360) / 360.0) ** 1.15)
        draw.line([(0, y), (1280, y)], fill=(10, 12, 18, alpha))

    font_path = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
    f_badge = ImageFont.truetype(font_path, 34)
    f_l1 = ImageFont.truetype(font_path, 86)
    f_l2 = ImageFont.truetype(font_path, 82)

    badge = (th.get("badge") or "SỰ THẬT ÍT AI BIẾT").upper()
    line1 = (th.get("line1") or "5 MẶT TỐI").upper()
    line2 = (th.get("line2") or ep.get("title", "")).upper()

    bb = draw.textbbox((0, 0), badge, font=f_badge)
    bw = (bb[2] - bb[0]) + 44
    draw.rounded_rectangle([42, 36, 42 + bw, 94], radius=12, fill=(220, 38, 38, 245))
    draw.text((64, 46), badge, font=f_badge, fill=(255, 255, 255, 255))

    draw.text((48, 495), line1, font=f_l1, fill=(255, 255, 255, 255), stroke_width=9, stroke_fill=(0, 0, 0, 255))
    draw.text((48, 592), line2, font=f_l2, fill=(250, 204, 21, 255), stroke_width=9, stroke_fill=(0, 0, 0, 255))

    draw.rectangle([4, 4, 1275, 715], outline=(239, 68, 68, 255), width=8)
    im.save(out_jpg, "JPEG", quality=93)
    print(f"DONE THUMBNAIL: {out_jpg}", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--episode-dir", required=True)
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()

    ep_dir = os.path.abspath(args.episode_dir)
    out_dir = os.path.abspath(args.out_dir)
    work_dir = os.path.join(out_dir, "_work")
    os.makedirs(work_dir, exist_ok=True)

    ep = json.load(open(os.path.join(ep_dir, "episode.json"), "r", encoding="utf-8"))
    voice_path = os.path.join(ep_dir, "voice.mp3")
    voice_dur = probe_duration(voice_path)
    scenes = ep["scenes"]
    scenes[-1]["end"] = round(voice_dur, 3)

    # Render all whiteboard stroke-animation scenes in parallel (2 workers on 4-vCPU runner)
    segments = [None] * len(scenes)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        futs = {
            pool.submit(render_single_scene, idx + 1, sc, ep_dir, work_dir): idx
            for idx, sc in enumerate(scenes)
        }
        for fut in concurrent.futures.as_completed(futs):
            idx = futs[fut]
            segments[idx] = fut.result()

    concat_txt = os.path.join(work_dir, "concat.txt")
    with open(concat_txt, "w", encoding="utf-8") as f:
        for seg in segments:
            f.write(f"file '{seg}'\n")

    merged_video = os.path.join(work_dir, "merged_video.mp4")
    subprocess.run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat_txt,
        "-c", "copy", merged_video,
    ], check=True)

    final_mp4 = os.path.join(out_dir, "final_video.mp4")
    # Mix voiceover + subtle dark ambient drone, NO burned-in subtitles!
    subprocess.run([
        "ffmpeg", "-y",
        "-i", merged_video,
        "-i", voice_path,
        "-f", "lavfi", "-i", f"anoisesrc=color=brown:duration={voice_dur:.2f}:amplitude=0.012",
        "-filter_complex",
        "[2:a]lowpass=f=200,volume=0.30[bgm];[1:a][bgm]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-16:TP=-1.5:LRA=11[aout]",
        "-map", "0:v:0", "-map", "[aout]",
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart",
        final_mp4,
    ], check=True)

    make_thumbnail(ep, ep_dir, os.path.join(out_dir, "thumbnail_1280x720.jpg"))
    shutil.rmtree(work_dir, ignore_errors=True)
    print(f"DONE FINAL VIDEO (NO SUBS, FULL STROKE ANIMATION): {final_mp4} ({voice_dur / 60:.2f} min)", flush=True)


if __name__ == "__main__":
    main()
