#!/usr/bin/env node
/**
 * Dark Side Stickman Long-Form Cloud Renderer (1920x1080, 24fps)
 * Powered by @napi-rs/canvas + FFmpeg + kaomei/stickman-video-director fonts/style system.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 24;

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      out[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return out;
}

function registerFonts(vendorDir) {
  const candidates = [
    vendorDir && path.join(vendorDir, 'assets/fonts/NotoSans.ttf'),
    vendorDir && path.join(vendorDir, 'assets/fonts/Nunito.ttf'),
    vendorDir && path.join(vendorDir, 'assets/fonts/Caveat.ttf'),
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
  ].filter(Boolean);

  for (const fp of candidates) {
    if (fs.existsSync(fp)) {
      const base = path.basename(fp, path.extname(fp));
      try { GlobalFonts.registerFromPath(fp, base); } catch {}
    }
  }
}

function probeDuration(filePath) {
  const res = spawnSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', filePath,
  ], { encoding: 'utf8' });
  const val = parseFloat((res.stdout || '').trim());
  return Number.isFinite(val) ? val : 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sketchyLine(ctx, x1, y1, x2, y2, rng, wobble = 2.2) {
  const steps = Math.max(3, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 38));
  ctx.beginPath();
  ctx.moveTo(x1 + (rng() - 0.5) * wobble, y1 + (rng() - 0.5) * wobble);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t + (rng() - 0.5) * wobble * 1.4;
    const py = y1 + (y2 - y1) * t + (rng() - 0.5) * wobble * 1.4;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x2 + (rng() - 0.5) * wobble, y2 + (rng() - 0.5) * wobble);
  ctx.stroke();
}

function sketchyCircle(ctx, cx, cy, r, rng, wobble = 2.0) {
  const segs = 28;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const rr = r + (rng() - 0.5) * wobble;
    const px = cx + Math.cos(ang) * rr;
    const py = cy + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawBackground(ctx, style, accent, t) {
  if (style === 'minimal-b1') {
    ctx.fillStyle = '#F7F5EE';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // Subtle notebook grid
    ctx.strokeStyle = 'rgba(0,0,0,0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x < WIDTH; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke();
    }
    for (let y = 0; y < HEIGHT; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke();
    }
    return;
  }

  // Dark Noir Chalkboard (default for Dark Side topics)
  const bg = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.42, 120, WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.72);
  bg.addColorStop(0, '#1B1F2A');
  bg.addColorStop(0.6, '#12151D');
  bg.addColorStop(1, '#090B10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle moving atmospheric spotlight
  const glowX = WIDTH * (0.32 + 0.08 * Math.sin(t * 0.45));
  const glow = ctx.createRadialGradient(glowX, HEIGHT * 0.45, 20, glowX, HEIGHT * 0.45, 520);
  glow.addColorStop(0, `${accent}1E`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 80) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke();
  }
}

function drawStickman(ctx, opts) {
  const { x, y, scale = 1.0, pose = 'idle', emotion = 'neutral', accessory = 'none', facing = 'right', style = 'dark-noir', accent = '#EF4444', t = 0, rng } = opts;
  const dir = facing === 'left' ? -1 : 1;
  const ink = style === 'minimal-b1' ? '#141414' : '#F3F4F6';
  const fillHead = style === 'minimal-b1' ? '#FFFFFF' : '#141821';
  const bob = Math.sin(t * 3.2) * 5 * scale;
  const gesture = Math.sin(t * 5.0) * 14 * scale;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8.5 * scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const headR = 46 * scale;
  const headY = -175 * scale;
  const neckY = -128 * scale;
  const hipY = -20 * scale;

  // Torso lean for dynamic poses
  const leanX = (pose === 'running' ? 24 : pose === 'tired' || pose === 'sad' ? 14 : pose === 'shocked' ? -12 : 0) * dir * scale;

  // Legs
  const walk = pose === 'running' ? Math.sin(t * 10) * 48 * scale : 0;
  sketchyLine(ctx, 0, hipY, -34 * scale + walk, 95 * scale, rng);
  sketchyLine(ctx, 0, hipY, 34 * scale - walk, 95 * scale, rng);

  // Torso
  sketchyLine(ctx, 0, hipY, leanX, neckY, rng);

  // Arms by pose
  const shX = leanX;
  const shY = neckY + 18 * scale;
  if (pose === 'pointing') {
    sketchyLine(ctx, shX, shY, shX + 95 * dir * scale, shY - 22 * scale + gesture * 0.4, rng);
    sketchyLine(ctx, shX, shY, shX - 42 * dir * scale, shY + 55 * scale, rng);
  } else if (pose === 'shocked' || pose === 'warning') {
    sketchyLine(ctx, shX, shY, shX - 58 * scale, shY - 65 * scale + gesture * 0.3, rng);
    sketchyLine(ctx, shX, shY, shX + 58 * scale, shY - 65 * scale - gesture * 0.3, rng);
  } else if (pose === 'thinking') {
    sketchyLine(ctx, shX, shY, shX + 35 * dir * scale, headY + 34 * scale, rng);
    sketchyLine(ctx, shX, shY, shX - 45 * dir * scale, shY + 52 * scale, rng);
  } else if (pose === 'shrug' || pose === 'money') {
    sketchyLine(ctx, shX, shY, shX - 68 * scale, shY + 12 * scale - gesture * 0.3, rng);
    sketchyLine(ctx, shX, shY, shX + 68 * scale, shY + 12 * scale + gesture * 0.3, rng);
  } else if (pose === 'angry') {
    sketchyLine(ctx, shX, shY, shX + 78 * dir * scale, shY - 38 * scale + gesture * 0.5, rng);
    sketchyLine(ctx, shX, shY, shX - 55 * dir * scale, shY + 25 * scale, rng);
  } else if (pose === 'tired' || pose === 'sad') {
    sketchyLine(ctx, shX, shY, shX - 28 * scale, shY + 78 * scale, rng);
    sketchyLine(ctx, shX, shY, shX + 34 * scale, shY + 76 * scale, rng);
  } else {
    sketchyLine(ctx, shX, shY, shX - 46 * scale, shY + 56 * scale + gesture * 0.25, rng);
    sketchyLine(ctx, shX, shY, shX + 54 * scale, shY + 46 * scale - gesture * 0.25, rng);
  }

  // Head
  ctx.fillStyle = fillHead;
  ctx.beginPath();
  ctx.arc(leanX, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  sketchyCircle(ctx, leanX, headY, headR, rng, 2.2);

  // Face
  const blink = (Math.floor(t * 1.4) % 7 === 0) && ((t * 1.4) % 1 < 0.14);
  const eyeY = headY - 6 * scale;
  const eyeOff = 15 * scale;
  const look = 5 * dir * scale;
  ctx.fillStyle = ink;
  if (blink) {
    ctx.lineWidth = 4 * scale;
    sketchyLine(ctx, leanX - eyeOff + look - 6 * scale, eyeY, leanX - eyeOff + look + 6 * scale, eyeY, rng, 0.8);
    sketchyLine(ctx, leanX + eyeOff + look - 6 * scale, eyeY, leanX + eyeOff + look + 6 * scale, eyeY, rng, 0.8);
  } else {
    const eyeR = (emotion === 'shocked' ? 6.5 : 4.8) * scale;
    ctx.beginPath(); ctx.arc(leanX - eyeOff + look, eyeY, eyeR, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(leanX + eyeOff + look, eyeY, eyeR, 0, Math.PI * 2); ctx.fill();
  }

  // Eyebrows & Mouth
  ctx.lineWidth = 4.5 * scale;
  if (emotion === 'angry' || emotion === 'suspicious') {
    sketchyLine(ctx, leanX - 24 * scale + look, eyeY - 16 * scale, leanX - 6 * scale + look, eyeY - 9 * scale, rng, 0.8);
    sketchyLine(ctx, leanX + 24 * scale + look, eyeY - 16 * scale, leanX + 6 * scale + look, eyeY - 9 * scale, rng, 0.8);
  } else if (emotion === 'worried' || emotion === 'sad') {
    sketchyLine(ctx, leanX - 24 * scale + look, eyeY - 10 * scale, leanX - 6 * scale + look, eyeY - 17 * scale, rng, 0.8);
    sketchyLine(ctx, leanX + 24 * scale + look, eyeY - 10 * scale, leanX + 6 * scale + look, eyeY - 17 * scale, rng, 0.8);
  }

  const mY = headY + 18 * scale;
  ctx.beginPath();
  if (emotion === 'shocked') {
    ctx.arc(leanX + look, mY, 9 * scale, 0, Math.PI * 2);
  } else if (emotion === 'sad' || emotion === 'worried' || emotion === 'tired') {
    ctx.arc(leanX + look, mY + 10 * scale, 13 * scale, Math.PI * 1.15, Math.PI * 1.85);
  } else if (emotion === 'smirk') {
    ctx.moveTo(leanX - 10 * scale + look, mY + 2 * scale);
    ctx.quadraticCurveTo(leanX + 4 * scale + look, mY + 6 * scale, leanX + 16 * scale + look, mY - 5 * scale);
  } else {
    ctx.moveTo(leanX - 12 * scale + look, mY);
    ctx.lineTo(leanX + 12 * scale + look, mY);
  }
  ctx.stroke();

  // Accessories
  if (accessory === 'hardhat') {
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.arc(leanX, headY - 16 * scale, headR * 1.05, Math.PI, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillRect(leanX - headR * 1.25, headY - 22 * scale, headR * 2.5, 10 * scale);
  } else if (accessory === 'tie') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(shX, shY - 8 * scale);
    ctx.lineTo(shX - 11 * scale, shY + 46 * scale);
    ctx.lineTo(shX, shY + 64 * scale);
    ctx.lineTo(shX + 11 * scale, shY + 46 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (accessory === 'glasses') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4 * scale;
    ctx.strokeRect(leanX - 28 * scale + look, eyeY - 10 * scale, 22 * scale, 18 * scale);
    ctx.strokeRect(leanX + 6 * scale + look, eyeY - 10 * scale, 22 * scale, 18 * scale);
  }

  ctx.restore();
}

function drawProp(ctx, prop, x, y, size, accent, style, t, rng) {
  if (!prop || prop === 'none') return;
  const ink = style === 'minimal-b1' ? '#141414' : '#F3F4F6';
  const pulse = 1 + 0.04 * Math.sin(t * 4.2);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const r = size * 0.5;
  if (prop === 'lightning') {
    ctx.beginPath();
    ctx.moveTo(15, -r); ctx.lineTo(-35, 5); ctx.lineTo(5, 5);
    ctx.lineTo(-20, r); ctx.lineTo(42, -12); ctx.lineTo(2, -12); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.stroke();
  } else if (prop === 'warning') {
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.95, r * 0.75); ctx.lineTo(-r * 0.95, r * 0.75); ctx.closePath();
    ctx.stroke();
    ctx.font = `900 ${Math.round(size * 0.55)}px "NotoSans", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, r * 0.22);
  } else if (prop === 'money') {
    ctx.strokeRect(-r * 0.95, -r * 0.55, r * 1.9, r * 1.1);
    ctx.font = `900 ${Math.round(size * 0.52)}px "NotoSans", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 4);
  } else if (prop === 'clock') {
    sketchyCircle(ctx, 0, 0, r * 0.85, rng, 2.0);
    const a = t * 1.5;
    sketchyLine(ctx, 0, 0, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, rng, 1.2);
    sketchyLine(ctx, 0, 0, 0, -r * 0.45, rng, 1.2);
  } else if (prop === 'eye') {
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 0.85, r, 0);
    ctx.quadraticCurveTo(0, r * 0.85, -r, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
  } else {
    // Clean geometric badge fallback for house, phone, contract, shield, lock, gear, etc.
    sketchyCircle(ctx, 0, 0, r * 0.82, rng, 2.2);
    const icons = { skull: '☠', fire: '🔥', heart: '♥', lock: '🔒', shield: '🛡', gear: '⚙', phone: '☎', house: '⌂', contract: '§', chart: '▤' };
    ctx.font = `900 ${Math.round(size * 0.5)}px "NotoSans", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icons[prop] || '●', 0, 4);
  }
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function renderFrame(ctx, episode, scene, localT, globalT, totalDur) {
  const style = episode.style || 'dark-noir';
  const accent = scene.accent || (style === 'minimal-b1' ? '#DC2626' : '#EF4444');
  const textColor = style === 'minimal-b1' ? '#111827' : '#F9FAFB';
  const mutedColor = style === 'minimal-b1' ? '#4B5563' : '#9CA3AF';
  // 6Hz hand-drawn boiling seed
  const boilTick = Math.floor(globalT * 6);
  const rng = mulberry32((scene.id || 1) * 9973 + boilTick * 31);

  drawBackground(ctx, style, accent, globalT);

  // Top progress bar & chapter pill
  const prog = Math.min(1, Math.max(0, globalT / Math.max(1, totalDur)));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, WIDTH, 8);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, WIDTH * prog, 8);

  if (scene.chapter && scene.chapter > 0 && scene.layout !== 'chapter_card') {
    const pill = `#${scene.chapter} · ${scene.chapter_title || ''}`.trim();
    ctx.font = '800 28px "NotoSans", sans-serif';
    const pw = Math.min(900, ctx.measureText(pill).width + 52);
    ctx.fillStyle = style === 'minimal-b1' ? 'rgba(17,24,39,0.92)' : 'rgba(239,68,68,0.18)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(56, 38, pw, 54, 27); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(pill, 82, 66);
  }

  const layout = scene.layout || 'single';
  const easeIn = Math.min(1, localT / 0.45);

  if (layout === 'chapter_card') {
    ctx.save();
    ctx.globalAlpha = easeIn;
    ctx.fillStyle = accent;
    ctx.font = '900 44px "NotoSans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(scene.chapter_label || `DARK SIDE #${scene.chapter || 1}`, WIDTH / 2, 340);

    ctx.fillStyle = textColor;
    ctx.font = '900 84px "NotoSans", sans-serif';
    const lines = wrapText(ctx, scene.headline || scene.chapter_title || '', 1480);
    lines.forEach((ln, idx) => ctx.fillText(ln, WIDTH / 2, 460 + idx * 102));

    if (scene.prop) {
      drawProp(ctx, scene.prop, WIDTH / 2, 730, 150, accent, style, globalT, rng);
    }
    ctx.restore();
  } else if (layout === 'comparison') {
    // Split screen Expectation vs Reality
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    sketchyLine(ctx, WIDTH / 2, 130, WIDTH / 2, 860, rng, 2.5);

    ctx.textAlign = 'center';
    ctx.font = '900 44px "NotoSans", sans-serif';
    ctx.fillStyle = '#10B981';
    ctx.fillText(scene.left_title || 'EXPECTATION', WIDTH * 0.25, 195);
    ctx.fillStyle = '#EF4444';
    ctx.fillText(scene.right_title || 'REALITY', WIDTH * 0.75, 195);

    drawStickman(ctx, { x: WIDTH * 0.25, y: 630, scale: 1.25, pose: 'idle', emotion: 'smirk', facing: 'right', style, accent: '#10B981', t: globalT, rng });
    drawStickman(ctx, { x: WIDTH * 0.75, y: 630, scale: 1.25, pose: scene.character?.pose || 'shocked', emotion: scene.character?.emotion || 'shocked', accessory: scene.character?.accessory || 'none', facing: 'left', style, accent: '#EF4444', t: globalT, rng });
  } else if (layout === 'chart') {
    drawStickman(ctx, { x: 360, y: 690, scale: 1.35, pose: 'pointing', emotion: scene.character?.emotion || 'suspicious', accessory: scene.character?.accessory || 'none', facing: 'right', style, accent, t: globalT, rng });
    const bars = Array.isArray(scene.data) && scene.data.length ? scene.data : [{ label: 'A', value: 30 }, { label: 'B', value: 85 }];
    ctx.fillStyle = textColor;
    ctx.font = '900 54px "NotoSans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(scene.headline || '', 680, 230);

    bars.slice(0, 4).forEach((b, idx) => {
      const by = 320 + idx * 125;
      const maxW = 980;
      const pct = Math.min(100, Math.max(5, Number(b.value) || 50)) / 100;
      const curW = maxW * pct * Math.min(1, localT / 0.9);
      ctx.fillStyle = mutedColor;
      ctx.font = '700 32px "NotoSans", sans-serif';
      ctx.fillText(`${b.label} (${b.value}%)`, 680, by);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath(); ctx.roundRect(680, by + 18, maxW, 44, 10); ctx.fill();
      ctx.fillStyle = idx === bars.length - 1 ? accent : '#3B82F6';
      ctx.beginPath(); ctx.roundRect(680, by + 18, curW, 44, 10); ctx.fill();
    });
  } else if (layout === 'checklist') {
    drawStickman(ctx, { x: 350, y: 690, scale: 1.35, pose: scene.character?.pose || 'pointing', emotion: scene.character?.emotion || 'worried', accessory: scene.character?.accessory || 'none', facing: 'right', style, accent, t: globalT, rng });
    ctx.fillStyle = textColor;
    ctx.font = '900 54px "NotoSans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(scene.headline || '', 660, 225);

    const items = Array.isArray(scene.items) ? scene.items : [];
    items.slice(0, 4).forEach((item, idx) => {
      if (localT < idx * 0.45) return;
      const iy = 335 + idx * 120;
      ctx.fillStyle = accent;
      ctx.font = '900 40px "NotoSans", sans-serif';
      ctx.fillText(`0${idx + 1}`, 660, iy);
      ctx.fillStyle = textColor;
      ctx.font = '700 38px "NotoSans", sans-serif';
      ctx.fillText(item, 745, iy);
    });
  } else if (layout === 'duo') {
    drawStickman(ctx, { x: 520, y: 680, scale: 1.35, pose: scene.character?.pose || 'angry', emotion: scene.character?.emotion || 'angry', accessory: scene.character?.accessory || 'none', facing: 'right', style, accent, t: globalT, rng });
    drawStickman(ctx, { x: 1380, y: 680, scale: 1.35, pose: scene.character2?.pose || 'tired', emotion: scene.character2?.emotion || 'worried', accessory: scene.character2?.accessory || 'hardhat', facing: 'left', style, accent: '#F59E0B', t: globalT + 0.5, rng });
    if (scene.headline) {
      ctx.fillStyle = textColor;
      ctx.font = '900 56px "NotoSans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(scene.headline, WIDTH / 2, 210);
    }
    if (scene.prop) {
      drawProp(ctx, scene.prop, WIDTH / 2, 460, 145, accent, style, globalT, rng);
    }
  } else {
    // Default 'single' storytelling layout
    drawStickman(ctx, {
      x: 470, y: 690, scale: 1.48,
      pose: scene.character?.pose || 'thinking',
      emotion: scene.character?.emotion || 'neutral',
      accessory: scene.character?.accessory || 'none',
      facing: scene.character?.facing || 'right',
      style, accent, t: globalT, rng,
    });

    if (scene.prop && scene.prop !== 'none') {
      drawProp(ctx, scene.prop, 1280, 320, 175, accent, style, globalT, rng);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = textColor;
    ctx.font = '900 62px "NotoSans", sans-serif';
    const hLines = wrapText(ctx, scene.headline || '', 960);
    const baseY = scene.prop && scene.prop !== 'none' ? 500 : 340;
    hLines.slice(0, 3).forEach((ln, idx) => ctx.fillText(ln, 820, baseY + idx * 78));

    if (scene.subtext) {
      ctx.fillStyle = mutedColor;
      ctx.font = '600 38px "NotoSans", sans-serif';
      const sLines = wrapText(ctx, scene.subtext, 960);
      sLines.slice(0, 3).forEach((ln, idx) => ctx.fillText(ln, 820, baseY + hLines.length * 78 + 26 + idx * 52));
    }
  }

  // Synchronized Lower-Third Caption Bar
  if (scene.caption) {
    ctx.font = '700 36px "NotoSans", sans-serif';
    const capLines = wrapText(ctx, scene.caption, 1520).slice(0, 2);
    const boxH = capLines.length * 48 + 36;
    const boxY = HEIGHT - boxH - 42;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.beginPath(); ctx.roundRect(140, boxY, WIDTH - 280, boxH, 18); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    capLines.forEach((ln, idx) => {
      ctx.fillText(ln, WIDTH / 2, boxY + 38 + idx * 46);
    });
  }
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.episode || !args.voice || !args.out) {
    console.error('Usage: node render_stickman_long.mjs --episode episode.json --voice voice.mp3 --out final.mp4 [--vendor dir]');
    process.exit(1);
  }

  registerFonts(args.vendor);
  const episode = JSON.parse(fs.readFileSync(args.episode, 'utf8'));
  const voiceDur = probeDuration(args.voice);
  if (voiceDur <= 0) {
    console.error(`ERROR: Invalid voice audio duration for ${args.voice}`);
    process.exit(1);
  }

  const scenes = episode.scenes || [];
  if (!scenes.length) {
    console.error('ERROR: episode.json has no scenes.');
    process.exit(1);
  }

  // Normalize scene timeline so it covers exact voice duration cleanly
  const lastEnd = scenes[scenes.length - 1].end || 0;
  if (lastEnd <= 0) {
    const per = voiceDur / scenes.length;
    scenes.forEach((s, idx) => { s.start = idx * per; s.end = (idx + 1) * per; });
  } else if (Math.abs(lastEnd - voiceDur) > 1.0) {
    const ratio = voiceDur / lastEnd;
    scenes.forEach((s) => { s.start *= ratio; s.end *= ratio; });
  }
  scenes[scenes.length - 1].end = voiceDur;

  const totalFrames = Math.ceil(voiceDur * FPS);
  console.log(`Rendering ${scenes.length} scenes | ${voiceDur.toFixed(1)}s (${(voiceDur / 60).toFixed(2)} min) | ${totalFrames} frames @ ${FPS}fps...`);

  fs.mkdirSync(path.dirname(args.out), { recursive: true });

  // Pipe raw RGBA frames directly into FFmpeg + mix voiceover with subtle dark ambient drone
  const ffArgs = [
    '-y',
    '-f', 'rawvideo', '-vcodec', 'rawvideo',
    '-pix_fmt', 'rgba', '-s', `${WIDTH}x${HEIGHT}`, '-r', String(FPS),
    '-i', 'pipe:0',
    '-i', args.voice,
    '-f', 'lavfi', '-i', `anoisesrc=color=brown:duration=${voiceDur.toFixed(2)}:amplitude=0.015`,
    '-filter_complex', '[2:a]lowpass=f=220,volume=0.35[bgm];[1:a][bgm]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-16:TP=-1.5:LRA=11[aout]',
    '-map', '0:v:0', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
    args.out,
  ];

  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  let sceneIdx = 0;
  for (let f = 0; f < totalFrames; f++) {
    const globalT = f / FPS;
    while (sceneIdx < scenes.length - 1 && globalT >= scenes[sceneIdx].end) {
      sceneIdx++;
    }
    const sc = scenes[sceneIdx];
    const localT = Math.max(0, globalT - (sc.start || 0));
    renderFrame(ctx, episode, sc, localT, globalT, voiceDur);

    const buf = Buffer.from(ctx.getImageData(0, 0, WIDTH, HEIGHT).data.buffer);
    if (!ff.stdin.write(buf)) {
      await new Promise((resolve) => ff.stdin.once('drain', resolve));
    }
    if (f % (FPS * 30) === 0 && f > 0) {
      console.log(`Progress: ${((f / totalFrames) * 100).toFixed(1)}% (${(globalT / 60).toFixed(1)} min)`);
    }
  }
  ff.stdin.end();

  const exitCode = await new Promise((resolve) => ff.on('close', resolve));
  if (exitCode !== 0) {
    console.error(`FFmpeg exited with code ${exitCode}`);
    process.exit(exitCode);
  }
  console.log(`DONE: ${args.out} (${(voiceDur / 60).toFixed(2)} min)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
