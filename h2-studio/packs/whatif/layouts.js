// layouts.js — [whatif 1.3] bo cuc kieu kenh "Vui Ve" (tham chieu youtu.be/i_ULVUmg7IY):
//  panel   : khung tu lieu ben trai (anh that co chu thich + ghi cong, HOAC canh doodle thu nho) + nhan vat chinh dung ben phai tren nen trang
//  tv      : nhan vat chinh dung canh ban, TV tren ban dang chieu mot canh (skit) -> phan ung
//  catalog : luoi icon tron cua ca tap; may quay zoom vao icon cua chuong tiep theo (chuyen chuong)
// Noi dung ben trong khung/TV: inner = { img, fit, focus, bg, props, labels, arrows, marks, people } HOAC inner = { tpl, args } (ve bang mau canh co san).
import { E, clamp, lerp, ease, img, registerTemplate, getTemplate } from '/engine/core.js';
import { INK, PAL, rect, circ, line, label, cover, FONT_BOLD, FONT_BODY, T } from './ink.js';
import { camera, overlays, drawPeople } from './templates.js';
import { bg } from './world.js';
import { prop } from './props.js';

const at = (info, v, d = 0) => T(info, v, d);
function contain(g, im, x, y, w, h, pad = 0) { const k = Math.min((w - pad * 2) / im.width, (h - pad * 2) / im.height), iw = im.width * k, ih = im.height * k; g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
// ve noi dung "inner" vao hinh chu nhat (px,py,pw,ph) — ty le 16:9 de doodle khong meo
function drawInner(g, lt, info, inner, px, py, pw, ph) {
  g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
  if (inner.img) {
    const im = img(inner.img);
    g.fillStyle = inner.matte || '#ffffff'; g.fillRect(px, py, pw, ph);
    if (im) { const kz = E.cfg.static ? 1 : 1 + (inner.kenBurns ?? 0.06) * clamp(lt / Math.max(info.dur, 0.1));
      if ((inner.fit || 'cover') === 'contain') { g.save(); g.translate(px + pw / 2, py + ph / 2); g.scale(kz, kz); g.translate(-(px + pw / 2), -(py + ph / 2)); contain(g, im, px, py, pw, ph, pw * 0.02); g.restore(); }
      else cover(g, im, px, py, pw, ph, { z: (inner.crop ?? 1) * kz, fx: inner.focus?.[0] ?? 0.5, fy: inner.focus?.[1] ?? 0.5 }); }
    else label(g, `[${inner.img}]`, px + pw / 2, py + ph / 2, { size: 50, color: PAL.red });
    if (inner.props || inner.labels || inner.arrows || inner.marks) { g.save(); g.translate(px, py); g.scale(pw / E.W, ph / E.H); overlays(g, lt, { ...info, args: { ...inner, people: null } }); g.restore(); }
  } else {
    g.save(); g.translate(px, py); g.scale(pw / E.W, ph / E.H);
    if (inner.tpl) { const d = getTemplate(inner.tpl); if (d) d.draw(g, lt, { ...info, args: { ...(inner.args || {}), move: 'still', safeFrame: false } }); }
    else { bg(g, inner.bg || 'paper', { t: lt, groundY: inner.groundY, seed: inner.seed }); overlays(g, lt, { ...info, args: inner }); }
    g.restore();
  }
  g.restore();
}
const hostOf = (a, d) => ({ preset: 'hero', x: 0.83, h: 0.66, pose: 'present', talk: false, ...d, ...(a.host || {}) });

// ---------- panel
registerTemplate('panel', { draw(g, lt, info) {
  const a = info.args || {}, inner = a.panel || {}, host = a.host === false ? null : hostOf(a, { flip: false });
  const side = a.side || 'left', pw = E.W * (a.pw ?? 0.62), ph = pw * 9 / 16, px = side === 'left' ? E.W * 0.035 : E.W - pw - E.W * 0.035, py = E.H * (a.py ?? 0.09);
  if (host && side === 'right') host.x = a.host?.x ?? 0.17;
  camera(g, lt, info, () => {
    bg(g, a.bg || 'white', { color: a.bgColor });
    const k = ease.outBack(clamp((lt - at(info, inner.at, 0)) / 0.35)), cx = px + pw / 2, cy = py + ph / 2;
    g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy);
    drawInner(g, lt, info, inner, px, py, pw, ph);
    rect(g, px, py, pw, ph, { fill: null, lw: 7, r: 4 });
    g.restore();
    if (inner.caption && k > 0.5) label(g, inner.caption, cx, py + ph + E.H * 0.055, { size: inner.captionSize || 46, font: FONT_BODY, weight: 600, caps: false, p: clamp((lt - at(info, inner.at, 0) - 0.3) / 0.5) });
    if (inner.credit && k > 0.5) label(g, inner.credit, px + pw - 8, py + ph + E.H * 0.11, { size: 24, font: FONT_BODY, weight: 500, caps: false, align: 'right', color: '#8a8478' });
    if (host) drawPeople(g, lt, info, [host], 0.9);
    overlays(g, lt, { ...info, args: { ...a, people: null } });
  });
} });

// ---------- tv: ban + TV + nhan vat dung canh
registerTemplate('tv', { draw(g, lt, info) {
  const a = info.args || {}, inner = a.screen || {}, host = a.host === false ? null : hostOf(a, { x: 0.82, h: 1.05, y: 1.22 });
  camera(g, lt, info, () => {
    bg(g, a.bg || 'white', { color: a.bgColor });
    const dx0 = E.W * 0.06, dx1 = E.W * 0.64, dy = E.H * 0.72;
    // ban go: mat ban + 2 chan
    [dx0 + E.W * 0.03, dx1 - E.W * 0.05].forEach((x) => rect(g, x, dy, E.W * 0.025, E.H * 0.22, { fill: PAL.woodDark, lw: 6, r: 3 }));
    rect(g, dx0, dy - E.H * 0.035, dx1 - dx0, E.H * 0.05, { fill: PAL.wood, lw: 6, r: 4 });
    // TV
    const sw = E.W * 0.46, sh = sw * 9 / 16, sx = (dx0 + dx1) / 2 - sw / 2, sy = dy - E.H * 0.09 - sh;
    rect(g, (dx0 + dx1) / 2 - E.W * 0.05, dy - E.H * 0.075, E.W * 0.1, E.H * 0.04, { fill: '#3a3d44', lw: 6, r: 4 });
    rect(g, sx - 18, sy - 18, sw + 36, sh + 36, { fill: '#2b2e35', lw: 7, r: 14 });
    drawInner(g, lt, info, inner, sx, sy, sw, sh);
    rect(g, sx, sy, sw, sh, { fill: null, lw: 4, r: 2 });
    if (host) drawPeople(g, lt, info, [host], 0.94);
    overlays(g, lt, { ...info, args: { ...a, people: null } });
  });
} });

// ---------- card (kieu Vui Ve): nen trang, anh/hinh minh hoa KHONG khung ben trai + chu thich viet tay, nhan vat dung nguyen nguoi ben phai
registerTemplate('card', { draw(g, lt, info) {
  const a = info.args || {}, inner = a.card || {}, host = a.host === false ? null : hostOf(a, { x: 0.76, h: 0.8, y: 0.95 });
  bg(g, a.bg || 'white');
  const k = clamp((lt - at(info, inner.at, 0)) * 99);
  if (k > 0) {
    if (inner.img) { const im = img(inner.img), bx = E.W * 0.06, by = E.H * 0.09, bw = E.W * 0.5, bh = E.H * 0.64;
      if (im) { const q = clamp(lt / Math.max(info.dur, 0.1)), kz = 1 + 0.07 * q, cx = bx + bw / 2, cy = by + bh / 2; g.save(); g.beginPath(); g.rect(bx - 20, by - 20, bw + 40, bh + 40); g.clip(); g.translate(cx + (inner.pan ?? 1) * bw * 0.015 * q, cy); g.scale(kz, kz); g.translate(-cx, -cy); contain(g, im, bx, by, bw, bh); g.restore(); } else label(g, '[' + inner.img + ']', bx + bw / 2, by + bh / 2, { size: 50, color: PAL.red });
      if (inner.caption) label(g, inner.caption, bx + bw / 2, E.H * 0.81, { size: inner.captionSize || 50, caps: false });
      if (inner.credit) label(g, inner.credit, E.W * 0.03, E.H * 0.965, { size: 22, font: FONT_BODY, weight: 500, caps: false, align: 'left', color: '#9a948a' }); }
    else { const pw = E.W * 0.58, ph = pw * 9 / 16, px = E.W * 0.03, py = E.H * 0.12; drawInner(g, lt, info, { ...inner, args: inner.args ? { ...inner.args, bg: inner.args.bg === 'paper' ? 'white' : inner.args.bg } : inner.args }, px, py, pw, ph);
      if (inner.caption) label(g, inner.caption, px + pw / 2, py + ph + E.H * 0.07, { size: 50, caps: false }); }
  }
  if (host) drawPeople(g, lt, info, [host], 0.95);
  overlays(g, lt, { ...info, args: { ...a, people: null } });
} });
// ---------- solo: chi nhan vat chinh tren nen trang (dung nguyen nguoi, tinh)
registerTemplate('solo', { draw(g, lt, info) {
  const a = info.args || {}; bg(g, a.bg || 'white');
  drawPeople(g, lt, info, [hostOf(a, { x: a.x ?? 0.42, h: 0.82, y: 0.95 })], 0.95);
  overlays(g, lt, { ...info, args: { ...a, people: null } });
} });

// ---------- catalog: luoi icon tron (moi muc 1 vong tron mau + hinh + nhan) — zoom vao muc `focus`
const CIRC = ['#a9d3e6', '#f6c7a8', '#c9e3b0', '#e8c4e8', '#f7e3a1', '#bcd2f2', '#f2b8b8', '#cfe9e3', '#e6d3b8'];
registerTemplate('catalog', { draw(g, lt, info) {
  const a = info.args || {}, items = a.items || [], n = items.length, cols = a.cols || Math.min(5, n), rows = Math.ceil(n / cols);
  const gw = a.host ? 0.6 : 0.86, cw = E.W * gw / cols, chh = E.H * 0.8 / rows, r = Math.min(cw, chh) * 0.34, x0 = E.W * 0.05, y0 = E.H * 0.08;
  const pos = (i) => [x0 + cw * ((i % cols) + 0.5), y0 + chh * (Math.floor(i / cols) + 0.42)];
  const f = a.focus ?? 0, [fx0, fy0] = pos(f), zk = ease.inOut(clamp((lt - (a.zoomAt ?? 0.7)) / (a.zoomDur ?? 0.9))), z = lerp(1, a.zoom ?? 3.4, zk);
  g.save(); bg(g, a.bg || 'white');
  g.translate(E.W / 2, E.H / 2); g.scale(z, z); g.translate(-lerp(E.W / 2, fx0, zk), -lerp(E.H / 2, fy0 + r * 0.25, zk));
  items.forEach((it, i) => {
    const [x, y] = pos(i), done = it.done, k = E.cfg.static ? 1 : ease.outBack(clamp((lt - (it.at ?? i * 0.03)) / 0.3)); if (k <= 0) return;
    g.save(); g.translate(x, y); g.scale(k, k);
    circ(g, 0, 0, r, { fill: done ? '#e4e0d8' : CIRC[i % CIRC.length], lw: 6 });
    if (it.img && img(it.img)) { g.save(); g.beginPath(); g.arc(0, 0, r - 4, 0, Math.PI * 2); g.clip(); cover(g, img(it.img), -r, -r, r * 2, r * 2); g.restore(); circ(g, 0, 0, r, { fill: null, lw: 6 }); }
    else if (it.prop) prop(g, it.prop, 0, 0, r * 1.25, { ...it, t: lt, a: done ? 0.5 : 1 });
    g.restore();
    label(g, it.label || '', x, y + r + 34, { size: 34, font: FONT_BODY, weight: 700, caps: false, color: i === f ? INK : '#55504a' });
  });
  if (a.num) label(g, a.num, fx0, fy0 - r - 30, { size: 40, font: FONT_BOLD, weight: 800, color: PAL.red, p: clamp((lt - (a.zoomAt ?? 0.7) - 0.4) / 0.4) });
  g.restore();
  if (a.host) drawPeople(g, lt, info, [hostOf(a, { x: 0.87, h: 1.0, y: 1.18 })], 0.95);
  overlays(g, lt, { ...info, args: { ...a, people: null } });
} });
