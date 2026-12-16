#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Cloud Whiteboard Stickman Renderer powered by gnipbao/whiteboard-video-engine + FFmpeg.
Takes AI-generated high-res stickman illustrations in <episode_dir>/images/ and animates
every scene stroke-by-stroke with a real hand cursor + contour color fill, then stitches
with synchronized captions, chapter titles, voiceover, and subtle ambient audio.
"""
import argparse
import concurrent.futures
import json
import os
import shutil
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont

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


def fmt_srt_time(sec: float) -> str:
    ms = int(round((sec % 1) * 1000))
    total = int(sec)
    h = total // 3600
    m = (total % 3600) // 60
    s = total % 60
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_srt(timing_path: str, srt_path: str) -> bool:
    if not os.path.exists(timing_path):
        return False
    data = json.load(open(timing_path, "r", encoding="utf-8"))
    lines = data.get("lines", [])
    if not lines:
        return False
    with open(srt_path, "w", encoding="utf-8") as f:
        for idx, ln in enumerate(lines, 1):
            st = fmt_srt_time(float(ln["start"]))
            en = fmt_srt_time(float(ln["end"]))
            txt = ln["text"].strip()
            f.write(f"{idx}\n{st} --> {en}\n{txt}\n\n")
    return True


def render_single_scene(idx: int, scene: dict, ep_dir: str, work_dir: str) -> str:
    img_rel = scene["image"]
    img_path = os.path.join(ep_dir, img_rel)
    if not os.path.exists(img_path):
        raise FileNotFoundError(f"Missing scene image: {img_path}")

    dur = max(4.0, float(scene["end"]) - float(scene["start"]))
    # Reserve last ~25% (at least 2.5s, at most 6.0s) for full-color reveal hold
    tail_color = round(min(6.0, max(2.5, dur * 0.24)), 2)
    hand = scene.get("hand", "asian")

    seg_raw = os.path.join(work_dir, f"seg_{idx:03d}_raw.mp4")
    seg_norm = os.path.join(work_dir, f"seg_{idx:03d}.mp4")

    cmd = [
        "whiteboard", "render-photo", img_path,
        "-o", seg_raw,
        "--width", str(WIDTH),
        "--height", str(HEIGHT),
        "--duration", f"{dur:.2f}",
        "--fps", str(FPS),
        "--lineart-provider", "auto",
        "--stroke-detail", "rich",
        "--hand", hand,
        "--color-fill", "contour-wipe",
        "--tail-color", f"{tail_color:.2f}",
    ]
    print(f"[Scene {idx:02d}] Rendering {dur:.1f}s whiteboard stroke animation from {img_rel}...", flush=True)
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[Scene {idx:02d}] whiteboard CLI warning/error:\n{res.stderr[-800:]}", file=sys.stderr, flush=True)
        # Fallback: smooth Ken Burns zoom-in on the high-res illustration if lineart fails
        subprocess.run([
            "ffmpeg", "-y", "-loop", "1", "-i", img_path,
            "-t", f"{dur:.2f}",
            "-vf", f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},fps={FPS}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
            seg_norm,
        ], check=True)
        return seg_norm

    # Normalize resolution, fps, pixel format, and optional top chapter banner via FFmpeg
    vf_parts = [f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=decrease,pad={WIDTH}:{HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=white,fps={FPS}"]
    chapter_banner = scene.get("chapter_banner", "").strip()
    if chapter_banner:
        safe_txt = chapter_banner.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
        font_file = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
        vf_parts.append(
            f"drawbox=x=40:y=30:w=iw-80:h=64:color=black@0.78:t=fill,"
            f"drawtext=fontfile={font_file}:text='{safe_txt}':fontcolor=white:fontsize=32:x=68:y=46"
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
        # Fallback to first scene image
        base_path = os.path.join(ep_dir, ep["scenes"][0]["image"])

    im = Image.open(base_path).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    draw = ImageDraw.Draw(im, "RGBA")

    # Subtle bottom-left dark gradient scrim so bold text pops with high CTR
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

    # Red badge pill top-left
    bb = draw.textbbox((0, 0), badge, font=f_badge)
    bw = (bb[2] - bb[0]) + 44
    draw.rounded_rectangle([42, 36, 42 + bw, 94], radius=12, fill=(220, 38, 38, 245))
    draw.text((64, 46), badge, font=f_badge, fill=(255, 255, 255, 255))

    # Bold 2-line ALL-CAPS headline at bottom with thick black stroke
    draw.text((48, 495), line1, font=f_l1, fill=(255, 255, 255, 255), stroke_width=9, stroke_fill=(0, 0, 0, 255))
    draw.text((48, 592), line2, font=f_l2, fill=(250, 204, 21, 255), stroke_width=9, stroke_fill=(0, 0, 0, 255))

    # Subtle crimson border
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

    # Align final scene end to exact voiceover duration
    scenes[-1]["end"] = round(voice_dur, 3)

    # Render whiteboard segments in parallel (2 workers on GitHub Actions 4-vCPU runner)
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

    srt_path = os.path.join(work_dir, "captions.srt")
    has_srt = build_srt(os.path.join(ep_dir, "voice_timing.json"), srt_path)

    final_mp4 = os.path.join(out_dir, "final_video.mp4")
    vf = []
    if has_srt:
        esc_srt = srt_path.replace("\\", "/").replace(":", "\\:")
        style = (
            "FontName=Noto Sans,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,"
            "OutlineColour=&H00000000,BackColour=&H96000000,BorderStyle=4,Outline=1,Shadow=0,"
            "Alignment=2,MarginV=32"
        )
        vf.append(f"subtitles='{esc_srt}':force_style='{style}'")

    cmd_final = [
        "ffmpeg", "-y",
        "-i", merged_video,
        "-i", voice_path,
        "-f", "lavfi", "-i", f"anoisesrc=color=brown:duration={voice_dur:.2f}:amplitude=0.012",
        "-filter_complex",
        "[2:a]lowpass=f=200,volume=0.30[bgm];[1:a][bgm]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-16:TP=-1.5:LRA=11[aout]",
        "-map", "0:v:0", "-map", "[aout]",
    ]
    if vf:
        cmd_final += ["-vf", ",".join(vf), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]
    else:
        cmd_final += ["-c:v", "copy"]

    cmd_final += ["-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", final_mp4]
    subprocess.run(cmd_final, check=True)

    make_thumbnail(ep, ep_dir, os.path.join(out_dir, "thumbnail_1280x720.jpg"))
    shutil.rmtree(work_dir, ignore_errors=True)
    print(f"DONE FINAL VIDEO: {final_mp4} ({voice_dur / 60:.2f} min)", flush=True)


if __name__ == "__main__":
    main()
