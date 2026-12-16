// hero.js — [whatif 1.2] NHAN VAT CHINH cua kenh (theo bang thiet ke nguoi dung gui 2026-11-16):
// toc xanh navy dung nhon, kinh bao ho tren dau, khan co cam, hoodie xanh mong ket in dam may, quan den, giay xanh de trang.
// Ve 100% bang code. heroGuy(g, x, yChan, h, o) / heroHead(g, x, y, R, o)
// pose: stand point present presentL pointUp think scared crossed book magnifier wave shrug hold hips stop facepalm
// face: neutral happy laugh proud content surprised shock scared worried sad thinking smirk angry sleepy curious
// fx tu dong theo mat: scared -> mo hoi + run; thinking -> "?"; proud/content -> lap lanh; surprised/shock/curious -> vach "!"
import { E, lerp } from '/engine/core.js';
import { INK, shape, circ, ellipse, line, tube, poly, blob, rect, smoothPath } from './ink.js';

// ---------- [whatif 1.2b] SPRITE that cua nguoi dung (packs/rig/hero/hero_<ten>.png, tach tu "Six-Pose Explorer Mascot Sheet.png")
// 6 tu the: present (vui, ngua tay) | scared (so, mo hoi) | think (suy nghi, ?) | idea (cam sach, gio ngon tro) | proud (khoanh tay, lap lanh) | search (kinh lup)
export const HERO_SPRITES = {};
// [whatif 1.4] 20 dong tac tu "Transparent Mascot Pose Sticker Sheet.png" (cat san, phong Lanczos x3)
export const SPRITE_NAMES = ['present', 'scared', 'think', 'bookpoint', 'proud', 'search', 'laugh', 'cry', 'surprised', 'cheer', 'wonder', 'sleepy', 'angry', 'shy', 'determined', 'wave', 'wink', 'read', 'idea', 'laptop'];
export async function loadHeroSprites() {
  await Promise.all(SPRITE_NAMES.map((n) => new Promise((res) => { const im = new Image(); im.onload = () => { HERO_SPRITES[n] = im; res(); }; im.onerror = () => res(); im.src = `/packs/rig/hero/hero_${n}.png`; })));
}
const POSE2SPRITE = { present: 'present', presentL: 'present', point: 'present', pointL: 'present', stand: 'present', wave: 'present', hold: 'present', holdBoth: 'present', stop: 'present', cheer: 'idea',
  scared: 'scared', shrug: 'scared', facepalm: 'scared', think: 'think', pointUp: 'idea', book: 'idea', idea: 'idea', write: 'idea', crossed: 'proud', hips: 'proud', proud: 'proud', magnifier: 'search', search: 'search' };
const FACE2SPRITE = { scared: 'scared', worried: 'scared', shock: 'scared', sad: 'scared', thinking: 'think', proud: 'proud', content: 'proud', smirk: 'proud', laugh: 'idea', curious: 'search', surprised: 'search', happy: 'present' };
export function heroSpriteName(o) { if (o.sprite && HERO_SPRITES[o.sprite]) return o.sprite; if (o.pose && HERO_SPRITES[o.pose]) return o.pose; return (o.pose && o.pose !== 'stand' && o.pose !== 'point' ? POSE2SPRITE[o.pose] : null) || FACE2SPRITE[o.face] || POSE2SPRITE[o.pose] || 'present'; }
// ve sprite TINH (kieu Vui Ve: khong nhun, khong noi). Chan tai (x, y); h = chieu cao cua tu the dung "present" -> moi tu the cung 1 ti le
function drawSprite(g, im, x, y, h, o) {
  const ref = HERO_SPRITES.present ? HERO_SPRITES.present.height : im.height, k = h / ref, w = im.width * k, hh = im.height * k;
  g.save(); g.translate(x, y); if (o.flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -hh, w, hh); g.restore();
}
export const HERO = { skin: '#fde6d2', hair: '#25346a', hoodie: '#1f8487', hoodieDark: '#176a6d', bandana: '#f0861f', pants: '#2a2c31', shoe: '#2b4a8c', sole: '#ffffff', goggleBand: '#9a5a26', goggleRim: '#f3ead8', lens: '#cfe8f7', accent: '#f6b21a', sweat: '#5fb8ec' };

// ---------- dau
export function heroHead(g, x, y, R, o = {}) {
  // can mat: dung sprite, cat lay nua tren (dau + vai), dau rong ~2.6R
  const sp = HERO_SPRITES[o.sprite || FACE2SPRITE[o.face] || POSE2SPRITE[o.pose] || 'present'];
  // khung: dinh toc cach mep tren ~4%, cat ngang nguc o day khung
  if (sp) { const crop = 0.6, sh = sp.height * crop, k = (E.H * 1.02) / sh, w = sp.width * k, hh = sh * k, t = o.t || 0, talk = Math.max(0, Math.min(1, o.talk || 0));
    g.save(); g.translate(x, E.H * 0.04); g.scale((o.flip ? -1 : 1), 1 + talk * 0.02 + Math.sin(t * 2.2) * 0.006); g.drawImage(sp, 0, 0, sp.width, sh, -w / 2, 0, w, hh); g.restore(); return; }
  const lw = Math.max(3, R * 0.075), P = (a, b) => [x + a * R, y + b * R], t = o.t || 0;
  // toc phia sau (gai nhon)
  poly(g, [[-0.95, 0.15], [-1.42, 0.0], [-1.04, -0.28], [-1.5, -0.56], [-1.0, -0.74], [-1.28, -1.12], [-0.62, -1.02], [-0.55, -1.5], [-0.12, -1.12], [0.22, -1.56], [0.46, -1.12], [0.95, -1.34], [0.92, -0.92], [1.34, -0.86], [1.02, -0.52], [1.24, -0.24], [0.96, -0.12]].map(([a, b]) => P(a, b)), { fill: HERO.hair, lw });
  // mat (vuong bo tron, cam hep hon)
  blob(g, [[-0.98, -0.72], [-0.88, -0.98], [0.88, -0.98], [0.98, -0.72], [0.93, 0.52], [0.68, 0.93], [-0.68, 0.93], [-0.93, 0.52]].map(([a, b]) => P(a, b)), { fill: o.skin || HERO.skin, lw });
  // toc mai
  poly(g, [[-1.0, -0.98], [1.0, -0.98], [1.0, -0.5], [0.62, -0.6], [0.38, -0.42], [0.12, -0.6], [-0.22, -0.46], [-0.5, -0.2], [-0.66, -0.5], [-1.0, -0.16]].map(([a, b]) => P(a, b)), { fill: HERO.hair, lw });
  // kinh bao ho
  line(g, [P(-1.0, -0.82), P(-0.3, -0.98), P(0.4, -1.06), P(1.02, -0.96)], { lw: R * 0.14 });
  line(g, [P(-1.0, -0.82), P(-0.3, -0.98), P(0.4, -1.06), P(1.02, -0.96)], { lw: R * 0.08, ink: HERO.goggleBand });
  [[-0.14, -1.12], [0.5, -1.16]].forEach(([a, b]) => { circ(g, x + a * R, y + b * R, R * 0.3, { fill: HERO.goggleRim, lw }); circ(g, x + a * R, y + b * R, R * 0.2, { fill: HERO.lens, lw: lw * 0.7 }); circ(g, x + (a - 0.07) * R, y + (b - 0.07) * R, R * 0.05, { fill: '#ffffff', lw: 0 }); });
  heroFace(g, x + (o.look || 0) * R * 0.14, y, R, o, lw);
  heroFx(g, x, y, R, o, lw, t);
}

function heroFace(g, x, y, R, o, lw) {
  const fc = o.face || 'neutral', t = (o.t || 0) + (o.seed || 0) * 1.3, ex = R * 0.32, ey = -R * 0.06;
  const blink = o.blink !== false && (t % 3.9) < 0.11;
  const closed = blink || ['laugh', 'content', 'proud', 'sleepy'].includes(fc);
  if (closed) {
    const happyArc = ['laugh', 'proud'].includes(fc), down = fc === 'content' || fc === 'sleepy';
    [-1, 1].forEach((s) => { const cx = x + s * ex; if (happyArc) line(g, [[cx - R * 0.12, ey + y + R * 0.05], [cx, ey + y - R * 0.08], [cx + R * 0.12, ey + y + R * 0.05]], { lw: lw * 0.85 }); else line(g, [[cx - R * 0.12, ey + y - (down ? R * 0.02 : 0)], [cx, ey + y + (down ? R * 0.07 : 0)], [cx + R * 0.12, ey + y - (down ? R * 0.02 : 0)]], { lw: lw * 0.85 }); });
  } else {
    const big = ['shock', 'scared'].includes(fc) ? 1.12 : fc === 'surprised' || fc === 'curious' ? 1.06 : 1;
    [-1, 1].forEach((s) => ellipse(g, x + s * ex, y + ey + (fc === 'thinking' && s < 0 ? R * 0.03 : 0), R * 0.07 * big, R * 0.16 * big * (fc === 'thinking' && s < 0 ? 0.6 : 1), { fill: INK, lw: 0 }));
  }
  // long may
  const brow = (s, a, yy, len = 0.24) => { const cx = x + s * ex, cy = y + yy * R; line(g, [[cx - Math.cos(a * s) * R * len / 2, cy - Math.sin(a * s) * R * len / 2], [cx + Math.cos(a * s) * R * len / 2, cy + Math.sin(a * s) * R * len / 2]], { lw: lw * 0.75, smooth: false }); };
  if (['worried', 'scared', 'sad'].includes(fc)) { brow(-1, -0.4, -0.3, 0.2); brow(1, -0.4, -0.3, 0.2); }
  else if (fc === 'angry') { brow(-1, 0.45, -0.3, 0.2); brow(1, 0.45, -0.3, 0.2); }
  else if (fc === 'thinking') { brow(-1, 0.25, -0.32); line(g, [[x + ex - R * 0.12, y - R * 0.36], [x + ex, y - R * 0.44], [x + ex + R * 0.12, y - R * 0.38]], { lw: lw * 0.75 }); }
  else if (['surprised', 'shock'].includes(fc)) { brow(-1, 0, -0.32, 0.2); brow(1, 0, -0.32, 0.2); }
  // ma hong
  if (['happy', 'laugh', 'proud', 'content'].includes(fc)) [-1, 1].forEach((s) => ellipse(g, x + s * R * 0.58, y + R * 0.22, R * 0.11, R * 0.06, { fill: '#f7b8a6', lw: 0 }));
  // mieng
  const my = y + R * 0.46, talk = Math.max(0, Math.min(1, o.talk || 0)), red = '#d8333b', dark = '#7a1f25';
  if (talk > 0.06 && !['scared', 'shock'].includes(fc)) { shape(g, (c) => { c.moveTo(x - R * 0.13, my - R * 0.04); c.quadraticCurveTo(x, my + R * (0.08 + talk * 0.22), x + R * 0.13, my - R * 0.04); c.closePath(); }, { fill: red, lw: lw * 0.6 }); return; }
  if (['happy', 'laugh', 'proud'].includes(fc)) { shape(g, (c) => { c.moveTo(x - R * 0.2, my - R * 0.08); c.quadraticCurveTo(x, my + R * 0.36, x + R * 0.2, my - R * 0.08); c.closePath(); }, { fill: red, lw: lw * 0.6 }); ellipse(g, x, my + R * 0.12, R * 0.08, R * 0.04, { fill: '#f08080', lw: 0 }); }
  else if (fc === 'content') line(g, [[x - R * 0.14, my - R * 0.02], [x, my + R * 0.07], [x + R * 0.14, my - R * 0.02]], { lw: lw * 0.7 });
  else if (fc === 'scared' || fc === 'shock') { shape(g, (c) => { c.moveTo(x - R * 0.2, my + R * 0.08); c.quadraticCurveTo(x - R * 0.1, my - R * 0.1, x, my - R * 0.04); c.quadraticCurveTo(x + R * 0.1, my - R * 0.1, x + R * 0.2, my + R * 0.08); c.quadraticCurveTo(x, my + R * 0.22, x - R * 0.2, my + R * 0.08); }, { fill: red, lw: lw * 0.6 }); line(g, [[x - R * 0.13, my + R * 0.02], [x - R * 0.06, my - R * 0.02], [x, my + R * 0.02], [x + R * 0.06, my - R * 0.02], [x + R * 0.13, my + R * 0.02]], { lw: lw * 0.4, ink: '#ffffff', smooth: false }); }
  else if (fc === 'surprised' || fc === 'curious') ellipse(g, x, my + R * 0.03, R * 0.06, R * 0.08, { fill: dark, lw: lw * 0.6 });
  else if (fc === 'thinking') line(g, [[x - R * 0.1, my + R * 0.04], [x, my - R * 0.01], [x + R * 0.1, my + R * 0.04]], { lw: lw * 0.7 });
  else if (fc === 'sad' || fc === 'worried' || fc === 'angry') line(g, [[x - R * 0.13, my + R * 0.06], [x, my - R * 0.02], [x + R * 0.13, my + R * 0.06]], { lw: lw * 0.7 });
  else if (fc === 'smirk') line(g, [[x - R * 0.13, my + R * 0.03], [x + R * 0.06, my + R * 0.05], [x + R * 0.17, my - R * 0.05]], { lw: lw * 0.7 });
  else if (fc === 'sleepy') line(g, [[x - R * 0.08, my], [x + R * 0.08, my]], { lw: lw * 0.7 });
  else shape(g, (c) => { c.moveTo(x - R * 0.12, my - R * 0.03); c.quadraticCurveTo(x, my + R * 0.14, x + R * 0.12, my - R * 0.03); c.closePath(); }, { fill: red, lw: lw * 0.6 });
}

// hieu ung nho quanh dau (vach mau vang, giot mo hoi, dau ?, lap lanh)
function heroFx(g, x, y, R, o, lw, t) {
  if (o.fx === false) return;
  const fc = o.face || 'neutral', fx = o.fx || ({ scared: 'sweat', worried: 'sweat', thinking: 'q', proud: 'spark', content: 'spark', surprised: 'ticks', shock: 'ticks', curious: 'ticks', laugh: 'ticks', happy: 'ticks' })[fc];
  const s = o.fxSide ?? 1, bx = x + s * R * 1.25, by = y - R * 0.95, wob = Math.sin(t * 6) * R * 0.03;
  if (fx === 'ticks') [[-0.35, 0.1], [0, 0], [0.35, 0.12]].forEach(([a, d], i) => { const ang = -Math.PI / 2 + a * s * 1.6; line(g, [[bx + Math.cos(ang) * R * 0.18, by + Math.sin(ang) * R * 0.18 + d * R], [bx + Math.cos(ang) * R * 0.48, by + Math.sin(ang) * R * 0.48 + d * R]], { lw: lw * 1.2, ink: HERO.accent, smooth: false }); });
  if (fx === 'q') { const qx = bx + R * 0.1 * s, qy = by - R * 0.05 + wob; shape(g, (c) => { c.arc(qx, qy - R * 0.12, R * 0.18, Math.PI * 1.05, Math.PI * 2.35); }, { fill: null, lw: lw * 1.4, ink: HERO.accent }); line(g, [[qx, qy + R * 0.08], [qx, qy + R * 0.16]], { lw: lw * 1.4, ink: HERO.accent }); circ(g, qx, qy + R * 0.32, R * 0.05, { fill: HERO.accent, lw: 0 }); }
  if (fx === 'spark') { const sx = bx, sy = by + R * 0.2, r = R * (0.24 + Math.sin(t * 4) * 0.03); poly(g, [[sx, sy - r], [sx + r * 0.25, sy - r * 0.25], [sx + r, sy], [sx + r * 0.25, sy + r * 0.25], [sx, sy + r], [sx - r * 0.25, sy + r * 0.25], [sx - r, sy], [sx - r * 0.25, sy - r * 0.25]], { fill: HERO.accent, lw: lw * 0.7 }); }
  if (fx === 'sweat') { const dx = x - s * R * 1.2, dy = y - R * 0.6 + ((t * 0.6) % 1) * R * 0.25; [[0, 0, 1], [-0.3, 0.25, 0.75]].forEach(([a, b, k]) => { const px = dx + a * R * s, py = dy + b * R, r = R * 0.17 * k; shape(g, (c) => { c.moveTo(px + r * 1.3 * s, py - r * 0.9); c.quadraticCurveTo(px - r * 0.2 * s, py - r * 0.6, px - r * s, py + r * 0.2); c.arc(px, py + r * 0.2, r, Math.PI, 0, s < 0); c.closePath(); }, { fill: HERO.sweat, lw: lw * 0.6 }); }); }
}

// ---------- ca nguoi (chibi: dau ~38% chieu cao)
const HP = {
  stand:     { L: [0.2, 0.1], R: [0.2, 0.1] },
  point:     { L: [0.2, 0.1], R: [1.45, 1.55] },
  pointL:    { L: [1.45, 1.55], R: [0.2, 0.1] },
  present:   { L: [0.6, -0.5], R: [1.15, 1.9] },          // tay chong hong + ngua tay gioi thieu (hinh 1)
  presentL:  { L: [1.15, 1.9], R: [0.6, -0.5] },
  pointUp:   { L: [0.2, 0.1], R: [2.75, 3.1] },
  book:      { L: [0.35, 1.5], R: [2.1, 2.85], prop: 'book', propHand: 'L' }, // hinh 4
  magnifier: { L: [0.3, 1.6], R: [1.35, 1.6], prop: 'magnifier', propHand: 'L' }, // hinh 6
  think:     { L: [0.25, 1.45], R: [-0.15, -2.6] },        // tay chong cam (hinh 3)
  scared:    { L: [0.25, -1.9], R: [0.25, -1.9] },         // 2 nam tay truoc nguc (hinh 2)
  crossed:   { L: [0.2, 1.62], R: [0.2, 1.62], crossed: true }, // khoanh tay (hinh 5)
  wave:      { L: [0.2, 0.1], R: [2.5, 2.95] },
  shrug:     { L: [0.45, 1.1], R: [0.45, 1.1] },
  hold:      { L: [0.2, 0.1], R: [0.25, 1.45] },
  holdBoth:  { L: [0.25, 1.35], R: [0.25, 1.35] },
  hips:      { L: [0.6, -0.5], R: [0.6, -0.5] },
  stop:      { L: [0.2, 0.1], R: [1.2, 2.3] },
  facepalm:  { L: [0.2, 0.1], R: [-0.15, -2.85] },
  cheer:     { L: [2.45, 2.8], R: [2.45, 2.8] },
};
export const HERO_POSES = HP;
export function heroGuy(g, x, y, h, o = {}) {
  const sp = HERO_SPRITES[heroSpriteName(o)];
  if (sp) { drawSprite(g, sp, x, y, h, o); const top = y - h; if (o.prop && o.drawProp) o.drawProp(g, x + (o.flip ? -1 : 1) * h * 0.3, y - h * 0.5, h * 0.16 * (o.propScale || 1), o.prop); return { hands: { L: [x - h * 0.3, y - h * 0.5], R: [x + h * 0.3, y - h * 0.5] }, head: [x, y - h * 0.72, h * 0.2], top }; }
  const t = o.t ?? 0, br = Math.sin(t * 2.4 + (o.seed || 0)) * h * 0.004, lw = Math.max(3, h * 0.012);
  const pose = typeof o.pose === 'object' ? o.pose : (HP[o.pose] || HP.stand), scared = o.pose === 'scared';
  const R = h * 0.19, legL = h * 0.27, hipY = y - legL, torsoH = h * 0.2, shY = hipY - torsoH + br, headY = shY - R * 1.02 + br;
  const sw = h * 0.1, armW = h * 0.042, legW = h * 0.07;
  g.save();
  if (o.flip) { g.translate(x, 0); g.scale(-1, 1); g.translate(-x, 0); }
  if (scared) { const k = Math.sin(t * 40) * h * 0.004; g.translate(k, 0); [-1, 1].forEach((s) => line(g, [[x + s * h * 0.2, y - h * 0.28], [x + s * h * 0.23, y - h * 0.25], [x + s * h * 0.2, y - h * 0.22], [x + s * h * 0.23, y - h * 0.19], [x + s * h * 0.2, y - h * 0.16]], { lw: lw * 0.8, smooth: false })); }
  // chan (scared: dau goi khuyu vao trong)
  const wk = o.walk ? Math.sin((t * 1.8) * Math.PI * 2) : 0;
  const kneeIn = scared ? h * 0.035 : 0;
  const footL = [x - h * 0.07 + wk * h * 0.07, y], footR = [x + h * 0.07 - wk * h * 0.07, y];
  [[-1, footL], [1, footR]].forEach(([s, f]) => tube(g, [[x + s * h * 0.045, hipY], [x + s * (h * 0.05 - kneeIn), lerp(hipY, y, 0.5)], [f[0], f[1] - h * 0.035]], legW, HERO.pants, { border: lw * 0.9, smooth: false }));
  [[-1, footL], [1, footR]].forEach(([s, f]) => { const fx0 = f[0] + s * h * 0.025; ellipse(g, fx0, f[1] - h * 0.02, h * 0.07, h * 0.034, { fill: HERO.sole, lw: lw * 0.85 }); shape(g, (c) => { c.ellipse(fx0 - s * h * 0.004, f[1] - h * 0.032, h * 0.055, h * 0.032, 0, Math.PI, 0); c.closePath(); }, { fill: HERO.shoe, lw: lw * 0.85 }); line(g, [[fx0 - h * 0.015, f[1] - h * 0.05], [fx0 + h * 0.012, f[1] - h * 0.044]], { lw: lw * 0.6, ink: '#ffffff' }); });
  // than hoodie
  shape(g, (c) => { c.moveTo(x - sw, shY + h * 0.02); c.quadraticCurveTo(x - sw * 1.05, shY - h * 0.02, x - sw * 0.55, shY - h * 0.015); c.lineTo(x + sw * 0.55, shY - h * 0.015); c.quadraticCurveTo(x + sw * 1.05, shY - h * 0.02, x + sw, shY + h * 0.02); c.lineTo(x + sw * 1.02, hipY + h * 0.035); c.lineTo(x - sw * 1.02, hipY + h * 0.035); c.closePath(); }, { fill: HERO.hoodie, lw });
  line(g, [[x - sw * 1.0, hipY + h * 0.005], [x + sw * 1.0, hipY + h * 0.005]], { lw: lw * 0.7 });
  // logo dam may + day mu
  blob(g, [[x - h * 0.04, shY + h * 0.12], [x - h * 0.035, shY + h * 0.095], [x - h * 0.012, shY + h * 0.085], [x + h * 0.01, shY + h * 0.075], [x + h * 0.03, shY + h * 0.09], [x + h * 0.042, shY + h * 0.12]], { fill: '#ffffff', lw: 0 });
  [-1, 1].forEach((s) => line(g, [[x + s * h * 0.02, shY + h * 0.02], [x + s * h * 0.024, shY + h * 0.07]], { lw: lw * 0.5, ink: '#ffffff' }));
  // tay
  const arm = (side, ang) => {
    const s = side === 'L' ? -1 : 1, sx = x + s * sw * 0.9, sy = shY + h * 0.035, ua = h * 0.12, fa = h * 0.11;
    const ex = sx + s * Math.sin(ang[0]) * ua, ey = sy + Math.cos(ang[0]) * ua, hx = ex + s * Math.sin(ang[1]) * fa, hy = ey + Math.cos(ang[1]) * fa;
    tube(g, [[sx, sy], [ex, ey], [hx, hy]], armW, HERO.hoodie, { border: lw * 0.85, smooth: false });
    circ(g, hx, hy, h * 0.033, { fill: o.skin || HERO.skin, lw: lw * 0.85 });
    return [hx, hy];
  };
  let hands;
  if (pose.crossed) { hands = { L: [x - sw * 0.6, shY + h * 0.1], R: [x + sw * 0.6, shY + h * 0.1] }; [-1, 1].forEach((s) => tube(g, [[x + s * sw * 0.9, shY + h * 0.035], [x + s * sw * 1.05, shY + h * 0.1]], armW, HERO.hoodie, { border: lw * 0.85, smooth: false })); rect(g, x - sw * 1.05, shY + h * 0.075, sw * 2.1, h * 0.06, { fill: HERO.hoodie, lw: lw * 0.85, r: h * 0.03 }); line(g, [[x - sw * 0.2, shY + h * 0.08], [x + sw * 0.25, shY + h * 0.13]], { lw: lw * 0.6, ink: HERO.hoodieDark }); }
  else hands = { L: arm('L', pose.L), R: arm('R', pose.R) };
  // dau
  heroHead(g, x, headY, R, { ...o, t });
  // khan co cam: nut duoi cam, 2 vat nhon xoe ra 2 ben (ve sau dau de khong bi che)
  const ny = shY - h * 0.01;
  [-1, 1].forEach((s) => poly(g, [[x + s * h * 0.02, ny - h * 0.012], [x + s * h * 0.17, ny - h * 0.045], [x + s * h * 0.13, ny + h * 0.005], [x + s * h * 0.19, ny + h * 0.03], [x + s * h * 0.05, ny + h * 0.03]], { fill: HERO.bandana, lw: lw * 0.85 }));
  poly(g, [[x - h * 0.075, ny - h * 0.015], [x + h * 0.075, ny - h * 0.015], [x, ny + h * 0.065]], { fill: HERO.bandana, lw: lw * 0.85 });
  // tay nam truoc nguc khi so (ve de len co)
  // do vat cam tay
  const prop = o.prop || pose.prop;
  if (prop && o.drawProp) { const hh = hands[o.propHand || pose.propHand || 'R']; o.drawProp(g, hh[0], hh[1], h * 0.16 * (o.propScale || 1), prop); }
  g.restore();
  return { hands, head: [x, headY, R], top: headY - R * 1.5 };
}
