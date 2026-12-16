#!/usr/bin/env node
/**
 * Generate a 1280x720 High-CTR Stickman YouTube Thumbnail.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const W = 1280;
const H = 720;

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { out[argv[i].slice(2)] = argv[i + 1]; i++; }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.episode || !args.out) {
    console.error('Usage: node render_thumbnail.mjs --episode episode.json --out thumb.jpg [--vendor dir]');
    process.exit(1);
  }

  for (const fp of [
    args.vendor && path.join(args.vendor, 'assets/fonts/NotoSans.ttf'),
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  ].filter(Boolean)) {
    if (fs.existsSync(fp)) {
      try { GlobalFonts.registerFromPath(fp, 'NotoSans'); } catch {}
    }
  }

  const ep = JSON.parse(fs.readFileSync(args.episode, 'utf8'));
  const th = ep.thumbnail || {};
  const line1 = (th.line1 || '5 DARK TRUTHS').toUpperCase();
  const line2 = (th.line2 || ep.title || 'HIDDEN REALITY').toUpperCase();
  const badge = (th.badge || 'THE DARK SIDE').toUpperCase();

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Dramatic red/dark radial background
  const bg = ctx.createRadialGradient(W * 0.72, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.78);
  bg.addColorStop(0, '#450A0A');
  bg.addColorStop(0.55, '#14161F');
  bg.addColorStop(1, '#07080C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Diagonal warning stripe accent
  ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.beginPath(); ctx.moveTo(W * 0.52, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * 0.42, H); ctx.closePath(); ctx.fill();

  // Giant expressive shocked stickman on the right
  ctx.save();
  ctx.translate(930, 520);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  // Torso & shocked raised arms
  ctx.beginPath(); ctx.moveTo(0, 180); ctx.lineTo(0, -110); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(-140, -210); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(140, -210); ctx.stroke();
  // Head
  ctx.fillStyle = '#0F1117';
  ctx.beginPath(); ctx.arc(0, -210, 96, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Shocked eyes & mouth
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(-32, -225, 16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(32, -225, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#EF4444';
  ctx.beginPath(); ctx.arc(-32, -225, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(32, -225, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(0, -162, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Top-left red warning badge
  ctx.fillStyle = '#DC2626';
  ctx.beginPath(); ctx.roundRect(64, 72, 430, 66, 12); ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px "NotoSans", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`⚠ ${badge}`, 88, 106);

  // Bold 2-line ALL-CAPS headline with thick black outline
  const drawOutlined = (text, y, color, size) => {
    ctx.font = `900 ${size}px "NotoSans", sans-serif`;
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#000000';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 64, y, 680);
    ctx.fillStyle = color;
    ctx.fillText(text, 64, y, 680);
  };
  drawOutlined(line1, 310, '#FFFFFF', 102);
  drawOutlined(line2, 440, '#FACC15', 96);

  // Subtle dark border
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  const pngBuf = canvas.toBuffer('image/png');
  await sharp(pngBuf).jpeg({ quality: 92 }).toFile(args.out);
  console.log(`DONE THUMBNAIL: ${args.out}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
