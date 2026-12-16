// deepsea.js — [whatif 1.1] mo rong bien sau (du an what-if-anglerfish-lost-its-lure).
// Boi canh: deepsea (nuoc den xanh phang + "tuyet bien" troi), ocean (mat cat cac tang bien, dai mau phang), seafloor (day bun).
// Do vat: angler (ca cai: lit/offAt/open/thin/males/lateral/face), male, bacteria, escaBig, shrimp, squid, jelly, lanternfish,
//   bristlemouth, snow, poop, neon, restaurant, petri, dna, microscope, medal, puzzle, weight, thermo, jar, walker, barbel,
//   shield, grain, bell, nametag, flashlight, rov, violin, rod, sub
// Anh sang = cham mau phang + 2-3 vong tron vien mong (khong blur, khong gradient).
import { E, rng } from '/engine/core.js';
import { INK, PAL, shape, rect, circ, ellipse, poly, blob, line, label, FONT_BOLD, smoothPath } from './ink.js';
import { PROPS as P, prop } from './props.js';
import { BGX, flat, ground } from './world.js';

export const SEA = { navy: '#17223f', navy2: '#1f2d52', snow: '#e9eef7', lure: '#eaff8f', lureOff: '#7d7f72', angler: '#7a5a86', anglerDark: '#5e4569', mouth: '#3b1526', male: '#9c8a7a' };
const C = (o, d) => o.color || d;
const TT = (t) => t; // [whatif 1.5] do vat luon chuyen dong (chi camera + nhan vat chinh tinh)

// ---------- vong sang doodle (ban trong suot chi cho tia sang)
export function glow(g, x, y, r, color = SEA.lure, t = 0, k = 1) {
  if (k <= 0) return;
  const pul = 1 + Math.sin(TT(t) * 3) * 0.06;
  circ(g, x, y, r * 2.6 * pul, { fill: color, lw: 0, a: 0.13 * k });
  circ(g, x, y, r * 1.8 * pul, { fill: color, lw: 0, a: 0.2 * k });
  [1.5, 2.2, 3.0].forEach((m, i) => circ(g, x, y, r * m * pul, { fill: null, lw: Math.max(2, r * 0.08), ink: color, a: (0.75 - i * 0.2) * k }));
}
// den mo: lit=true/false, offAt = giay tat (chop 2 lan truoc khi tat), onAt = giay bat lai
export function lureK(o) {
  const t = o.t || 0; let k = o.lit === false ? 0 : 1;
  if (o.offAt !== undefined && t >= o.offAt - 0.6) { const d = t - (o.offAt - 0.6); k = d >= 0.6 ? 0 : (d < 0.15 || (d > 0.3 && d < 0.42)) ? 0.15 : 1; }
  if (o.onAt !== undefined && t >= o.onAt) k = 1;
  return k;
}

// ---------- boi canh
function snowField(g, o, n = 46) {
  const r = rng(o.seed || 7), t = TT(o.t || 0);
  for (let i = 0; i < n; i++) { const x = r() * E_W(), y0 = r() * E_H(), sp = 8 + r() * 14, y = (y0 + t * sp) % (E_H() + 20) - 10, s = 3 + r() * 5;
    circ(g, x + Math.sin(t * 0.7 + i) * 6, y, s, { fill: SEA.snow, lw: 0, a: 0.55 + r() * 0.3 }); }
}
const E_W = () => E.W, E_H = () => E.H;
BGX.deepsea = (g, o) => { flat(g, o.color || SEA.navy); if (o.snow !== false) snowField(g, o); };
BGX.seafloor = (g, o) => { flat(g, o.color || SEA.navy); if (o.snow !== false) snowField(g, o, 30); const gy = E_H() * (o.groundY ?? 0.8);
  shape(g, (c) => { smoothPath(c, [[-40, gy + 10], [E_W() * 0.2, gy - 14], [E_W() * 0.45, gy + 6], [E_W() * 0.7, gy - 18], [E_W() + 40, gy]]); c.lineTo(E_W() + 40, E_H() + 40); c.lineTo(-40, E_H() + 40); c.closePath(); }, { fill: '#4a4058', lw: 6 });
  const r = rng(3); for (let i = 0; i < 6; i++) prop(g, 'rock', r() * E_W(), gy + 40 + r() * 80, 60 + r() * 50, { color: '#625a70' }); };
// mat cat dai duong: troi -> mat nuoc -> cac tang toi dan (dai mau phang)
export const OCEAN_BANDS = [0.2, 0.32, 0.46, 0.62, 0.8];
BGX.ocean = (g, o) => {
  const W = E_W(), H = E_H(); flat(g, PAL.sky); prop(g, 'sun', W * 0.86, H * 0.08, 110);
  const cols = ['#a9d3e6', '#6fa6c9', '#3f6d9c', '#2a4675', SEA.navy2, SEA.navy], ys = [0.14, ...OCEAN_BANDS];
  cols.forEach((c, i) => { const y = H * ys[i]; rect(g, -40, y, W + 80, H - y + 40, { fill: c, lw: i === 0 ? 6 : 0, r: 0 }); if (i > 0) line(g, [[-40, y], [W + 40, y]], { lw: 3, ink: '#ffffff', a: 0.25, dash: [14, 14] }); });
  if (o.boat !== false) prop(g, 'boat', W * 0.18, H * 0.11, 120);
};

// ---------- ca vay chan cai (huong mat sang trai). opts: lit, offAt, onAt, open 0..1, thin, males (so), lateral, face (neutral|sad|shock|happy|angry|sleepy), noRod
P.angler = (g, s, o, lw) => {
  const t = o.t || 0, k = lureK(o), sx = o.thin ? 0.82 : 1, open = o.open ?? 0.55, face = o.face || 'neutral';
  const lureX = -s * 0.62, lureY = -s * 0.56 + Math.sin(TT(t) * 2.2) * s * 0.03;
  // vay duoi + vay nguc
  poly(g, [[s * 0.34 * sx, 0], [s * 0.62, -s * 0.2], [s * 0.66, s * 0.04], [s * 0.6, s * 0.22]], { fill: SEA.anglerDark, lw });
  // than
  blob(g, [[-s * 0.34 * sx, -s * 0.12], [-s * 0.12 * sx, -s * 0.36], [s * 0.2 * sx, -s * 0.3], [s * 0.38 * sx, -s * 0.04], [s * 0.26 * sx, s * 0.26], [-s * 0.1 * sx, s * 0.36], [-s * 0.34 * sx, s * 0.2]], { fill: C(o, SEA.angler), lw });
  // vay nguc
  blob(g, [[s * 0.02, s * 0.06], [s * 0.16, s * 0.0], [s * 0.2, s * 0.14], [s * 0.08, s * 0.2]], { fill: SEA.anglerDark, lw: lw * 0.8 });
  // mieng
  const mx = -s * 0.34 * sx, my = s * 0.04, mh = s * (0.08 + 0.2 * open);
  shape(g, (c) => { c.moveTo(mx - s * 0.06, my - mh * 0.6); c.quadraticCurveTo(mx + s * 0.24, my, mx - s * 0.06, my + mh * 0.75); c.closePath(); }, { fill: SEA.mouth, lw });
  for (let i = 0; i < 5; i++) { const ty = my - mh * 0.55 + i * 0.01 * s, tx = mx - s * 0.04 + i * s * 0.05; poly(g, [[tx, ty + i * mh * 0.05], [tx + s * 0.025, ty + i * mh * 0.05], [tx + s * 0.03, ty + mh * 0.35 + i * mh * 0.05]], { fill: '#fff', lw: lw * 0.45 }); }
  for (let i = 0; i < 4; i++) { const ty = my + mh * 0.68 - i * mh * 0.05, tx = mx - s * 0.03 + i * s * 0.055; poly(g, [[tx, ty], [tx + s * 0.025, ty], [tx + s * 0.03, ty - mh * 0.32]], { fill: '#fff', lw: lw * 0.45 }); }
  // mat + long may
  const ex = -s * 0.12 * sx, ey = -s * 0.14; circ(g, ex, ey, s * 0.06, { fill: '#fff', lw: lw * 0.8 });
  const sh = face === 'shock' ? 0.025 : 0.035; circ(g, ex - s * 0.012, ey + (face === 'sad' ? s * 0.012 : 0), s * sh, { fill: INK, lw: 0 });
  if (face === 'sad' || face === 'worried') line(g, [[ex - s * 0.08, ey - s * 0.08], [ex + s * 0.06, ey - s * 0.11]], { lw: lw * 0.9 });
  else if (face === 'angry') line(g, [[ex - s * 0.08, ey - s * 0.11], [ex + s * 0.06, ey - s * 0.07]], { lw: lw * 0.9 });
  else if (face === 'shock') line(g, [[ex - s * 0.07, ey - s * 0.13], [ex + s * 0.06, ey - s * 0.14]], { lw: lw * 0.9 });
  else if (face === 'sleepy') line(g, [[ex - s * 0.06, ey - s * 0.01], [ex + s * 0.06, ey - s * 0.01]], { lw: lw * 1.1 });
  if (o.lateral) for (let i = 0; i < 8; i++) circ(g, -s * 0.22 * sx + i * s * 0.07 * sx, s * 0.0 + Math.sin(i * 0.6) * s * 0.03 - i * s * 0.002, s * 0.014, { fill: '#ffe45a', lw: lw * 0.3 });
  // con duc dinh vao than
  for (let i = 0; i < (o.males || 0); i++) { const a = 0.2 + i * 0.32, rx = Math.cos(a) * s * 0.33 * sx, ry = Math.sin(a) * s * 0.32 + s * 0.06; ellipse(g, rx + s * 0.02, ry + s * 0.02, s * 0.05, s * 0.03, { fill: SEA.male, lw: lw * 0.55, rot: a }); }
  // can cau + mo sang
  if (!o.noRod) {
    line(g, [[-s * 0.06, -s * 0.33], [-s * 0.14, -s * 0.68], [-s * 0.44, -s * 0.76], [lureX, lureY - s * 0.04]], { lw: lw * 0.9 });
    if (k > 0) glow(g, lureX, lureY, s * 0.06, SEA.lure, t, k);
    circ(g, lureX, lureY, s * 0.065, { fill: k > 0.5 ? SEA.lure : SEA.lureOff, lw: lw * 0.8 });
  }
};
// ca duc ti hon: mui to, mat to. fused = chi con cuc u
P.male = (g, s, o, lw) => {
  if (o.fused) { ellipse(g, 0, 0, s * 0.3, s * 0.2, { fill: SEA.male, lw }); return; }
  poly(g, [[s * 0.28, 0], [s * 0.48, -s * 0.14], [s * 0.48, s * 0.14]], { fill: '#857464', lw });
  ellipse(g, 0, 0, s * 0.32, s * 0.2, { fill: C(o, SEA.male), lw });
  circ(g, -s * 0.12, -s * 0.06, s * 0.1, { fill: '#fff', lw: lw * 0.7 }); circ(g, -s * 0.14, -s * 0.05, s * 0.05, { fill: INK, lw: 0 });
  circ(g, -s * 0.28, s * 0.04, s * 0.065, { fill: '#3a2a22', lw: lw * 0.7 }); // lo mui
  if (o.energy !== undefined) { rect(g, -s * 0.3, -s * 0.42, s * 0.6, s * 0.1, { fill: '#fff', lw: lw * 0.6, r: 3 }); rect(g, -s * 0.3, -s * 0.42, s * 0.6 * o.energy, s * 0.1, { fill: o.energy < 0.35 ? PAL.red : '#7fd36a', lw: lw * 0.6, r: 3 }); }
};
// vi khuan mat cuoi phat sang (bag = xach vali)
P.bacteria = (g, s, o, lw) => {
  const t = o.t || 0; if (o.on !== false) glow(g, 0, 0, s * 0.22, SEA.lure, t + (o.seedT || 0), 0.7);
  blob(g, [[-s * 0.3, 0], [-s * 0.2, -s * 0.26], [s * 0.1, -s * 0.3], [s * 0.3, -s * 0.06], [s * 0.22, s * 0.24], [-s * 0.12, s * 0.28]], { fill: o.on === false ? '#a9ad98' : C(o, '#d8f27e'), lw });
  circ(g, -s * 0.09, -s * 0.06, s * 0.035, { fill: INK, lw: 0 }); circ(g, s * 0.09, -s * 0.06, s * 0.035, { fill: INK, lw: 0 });
  shape(g, (c) => { c.arc(0, s * 0.03, s * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); }, { fill: null, lw: lw * 0.7 });
  if (o.bag) { line(g, [[s * 0.28, s * 0.1], [s * 0.38, s * 0.24]], { lw: lw * 0.8 }); rect(g, s * 0.28, s * 0.24, s * 0.26, s * 0.2, { fill: '#b5523b', lw: lw * 0.8, r: 4 }); }
};
// mo sang can canh: bong den lon co phong + vi khuan ben trong
P.escaBig = (g, s, o, lw) => {
  const t = o.t || 0, k = lureK(o);
  line(g, [[0, -s * 0.36], [s * 0.08, -s * 0.7]], { lw: lw * 2.2 });
  if (k > 0) glow(g, 0, 0, s * 0.3, SEA.lure, t, k * 0.8);
  circ(g, 0, 0, s * 0.36, { fill: k > 0.5 ? SEA.lure : SEA.lureOff, lw: lw * 1.3 });
  if (o.bact) { const r = rng(5); for (let i = 0; i < (o.n || 14); i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * s * 0.25; prop(g, 'bacteria', Math.cos(a) * d, Math.sin(a) * d, s * 0.11, { t: t + i, on: k > 0.5 }); } }
};
P.shrimp = (g, s, o, lw) => {
  // than cong hinh chu C (dau ben trai), duoi xoe ben phai-duoi
  const col = C(o, '#f08a6a');
  for (let i = 0; i < 4; i++) line(g, [[-s * 0.12 + i * s * 0.09, s * 0.06], [-s * 0.15 + i * s * 0.09, s * 0.2]], { lw: lw * 0.6 });
  line(g, [[-s * 0.3, -s * 0.18], [-s * 0.55, -s * 0.42], [-s * 0.2, -s * 0.48]], { lw: lw * 0.6 }); line(g, [[-s * 0.3, -s * 0.16], [-s * 0.6, -s * 0.22]], { lw: lw * 0.6 });
  shape(g, (c) => { c.moveTo(-s * 0.36, -s * 0.06); c.quadraticCurveTo(-s * 0.3, -s * 0.28, s * 0.0, -s * 0.24); c.quadraticCurveTo(s * 0.34, -s * 0.18, s * 0.32, s * 0.12); c.lineTo(s * 0.18, s * 0.14); c.quadraticCurveTo(s * 0.16, -s * 0.04, -s * 0.02, -s * 0.04); c.quadraticCurveTo(-s * 0.2, -s * 0.04, -s * 0.24, s * 0.08); c.closePath(); }, { fill: col, lw: lw * 0.9 });
  for (let i = 1; i < 4; i++) { const a = -Math.PI * 0.9 + i * 0.5; line(g, [[Math.cos(a) * s * 0.06 + s * 0.04, Math.sin(a) * s * 0.06 - s * 0.04], [Math.cos(a) * s * 0.22 + s * 0.04, Math.sin(a) * s * 0.2 - s * 0.04]], { lw: lw * 0.5 }); }
  poly(g, [[s * 0.25, s * 0.12], [s * 0.38, s * 0.34], [s * 0.12, s * 0.3]], { fill: col, lw: lw * 0.8 });
  circ(g, -s * 0.26, -s * 0.12, s * 0.035, { fill: INK, lw: 0 });
};
P.squid = (g, s, o, lw) => {
  const col = C(o, '#d9765a'), t = TT(o.t || 0);
  for (let i = 0; i < 6; i++) { const x = -s * 0.15 + i * s * 0.06; line(g, [[x, s * 0.12], [x + Math.sin(t * 3 + i) * s * 0.04, s * 0.32], [x - s * 0.02, s * 0.5]], { lw: lw * 1.6 }); line(g, [[x, s * 0.12], [x + Math.sin(t * 3 + i) * s * 0.04, s * 0.32], [x - s * 0.02, s * 0.5]], { lw: lw * 0.8, ink: col }); }
  shape(g, (c) => { c.moveTo(-s * 0.2, s * 0.14); c.quadraticCurveTo(-s * 0.22, -s * 0.3, 0, -s * 0.5); c.quadraticCurveTo(s * 0.22, -s * 0.3, s * 0.2, s * 0.14); c.closePath(); }, { fill: col, lw });
  [-1, 1].forEach((d) => { circ(g, d * s * 0.08, s * 0.02, s * 0.05, { fill: '#fff', lw: lw * 0.6 }); circ(g, d * s * 0.08 + (o.look || 0) * s * 0.02, s * 0.02, s * 0.025, { fill: INK, lw: 0 }); });
};
P.jelly = (g, s, o, lw) => {
  const t = TT(o.t || 0), col = C(o, '#c9a8e8'); if (o.glow !== false) glow(g, 0, -s * 0.1, s * 0.16, '#d6b8ff', t, 0.6);
  for (let i = 0; i < 5; i++) { const x = -s * 0.2 + i * s * 0.1; line(g, [[x, 0], [x + Math.sin(t * 2 + i) * s * 0.05, s * 0.22], [x, s * 0.45]], { lw: lw * 0.7 }); }
  shape(g, (c) => { c.moveTo(-s * 0.3, 0); c.quadraticCurveTo(0, -s * 0.48, s * 0.3, 0); c.closePath(); }, { fill: col, lw });
};
P.lanternfish = (g, s, o, lw) => { prop(g, 'fish', 0, 0, s, { color: C(o, '#8fa6c0') }); for (let i = 0; i < 5; i++) circ(g, -s * 0.2 + i * s * 0.09, s * 0.1, s * 0.025, { fill: '#9ff2ff', lw: lw * 0.3 }); };
P.bristlemouth = (g, s, o, lw) => {
  shape(g, (c) => { c.moveTo(-s * 0.48, 0); c.quadraticCurveTo(0, -s * 0.14, s * 0.36, 0); c.quadraticCurveTo(0, s * 0.14, -s * 0.48, 0); }, { fill: C(o, '#4c5568'), lw });
  poly(g, [[s * 0.34, 0], [s * 0.5, -s * 0.1], [s * 0.5, s * 0.1]], { fill: '#4c5568', lw });
  line(g, [[-s * 0.48, 0], [-s * 0.3, s * 0.02]], { lw: lw * 0.6 }); for (let i = 0; i < 6; i++) line(g, [[-s * 0.46 + i * s * 0.03, 0], [-s * 0.455 + i * s * 0.03, s * 0.03]], { lw: lw * 0.4, ink: '#fff' });
  circ(g, -s * 0.36, -s * 0.03, s * 0.025, { fill: '#fff', lw: 0 }); for (let i = 0; i < 6; i++) circ(g, -s * 0.24 + i * s * 0.08, s * 0.07, s * 0.018, { fill: '#9ff2ff', lw: 0 });
};
P.snow = (g, s, o, lw) => blob(g, [[-s * 0.3, 0], [-s * 0.1, -s * 0.28], [s * 0.2, -s * 0.22], [s * 0.3, s * 0.06], [s * 0.05, s * 0.28], [-s * 0.22, s * 0.2]], { fill: C(o, SEA.snow), lw: lw * 0.7 });
P.poop = (g, s, o, lw) => { [[0, s * 0.22, 0.4, 0.14], [0, s * 0.04, 0.3, 0.12], [0, -s * 0.12, 0.2, 0.1]].forEach(([x, y, w, h]) => ellipse(g, x, y, s * w, s * h, { fill: C(o, '#9a6a44'), lw })); poly(g, [[-s * 0.06, -s * 0.2], [0, -s * 0.36], [s * 0.06, -s * 0.2]], { fill: '#9a6a44', lw }); circ(g, -s * 0.1, s * 0.03, s * 0.03, { fill: INK, lw: 0 }); circ(g, s * 0.1, s * 0.03, s * 0.03, { fill: INK, lw: 0 }); shape(g, (c) => c.arc(0, s * 0.1, s * 0.08, 0.15 * Math.PI, 0.85 * Math.PI), { fill: null, lw: lw * 0.6 }); };
P.neon = (g, s, o, lw) => { const t = o.t || 0, on = o.offAt !== undefined ? t < o.offAt : o.on !== false; rect(g, -s * 0.6, -s * 0.22, s * 1.2, s * 0.44, { fill: '#2a2440', lw, r: 10 }); if (on) glow(g, 0, 0, s * 0.2, '#ff7ad1', t, 0.5); label(g, o.text || 'OPEN', 0, s * 0.02, { size: s * 0.24, font: FONT_BOLD, weight: 800, color: on ? '#ff8ad8' : '#6d6680' }); };
P.restaurant = (g, s, o, lw) => { rect(g, -s * 0.55, -s * 0.2, s * 1.1, s * 0.7, { fill: C(o, '#f1d9b8'), lw, r: 4 }); for (let i = 0; i < 6; i++) poly(g, [[-s * 0.55 + i * s * 0.183, -s * 0.2], [-s * 0.55 + (i + 1) * s * 0.183, -s * 0.2], [-s * 0.55 + (i + 0.5) * s * 0.183, -s * 0.08]], { fill: i % 2 ? '#fff' : PAL.red, lw: lw * 0.6 }); rect(g, -s * 0.12, s * 0.1, s * 0.24, s * 0.4, { fill: PAL.wood, lw, r: 3 }); rect(g, -s * 0.45, s * 0.05, s * 0.24, s * 0.2, { fill: '#bfe2ef', lw: lw * 0.8, r: 3 }); rect(g, s * 0.21, s * 0.05, s * 0.24, s * 0.2, { fill: '#bfe2ef', lw: lw * 0.8, r: 3 }); prop(g, 'neon', 0, -s * 0.42, s * 0.5, { ...o, color: undefined, text: o.text || 'FOOD' }); };
P.petri = (g, s, o, lw) => { ellipse(g, 0, s * 0.05, s * 0.48, s * 0.18, { fill: '#e8f3f6', lw }); ellipse(g, 0, 0, s * 0.48, s * 0.18, { fill: '#f6fbfc', lw }); if (o.full) for (let i = 0; i < 5; i++) circ(g, -s * 0.25 + i * s * 0.12, Math.sin(i) * s * 0.05, s * 0.03, { fill: '#d8f27e', lw: lw * 0.4 }); };
P.dna = (g, s, o, lw) => { const n = o.short ? 1.2 : 2.5, h = s * (o.short ? 0.45 : 0.9), pts1 = [], pts2 = []; for (let i = 0; i <= 24; i++) { const k = i / 24, y = -h / 2 + k * h, x = Math.sin(k * n * Math.PI * 2) * s * 0.16; pts1.push([x, y]); pts2.push([-x, y]); if (i % 3 === 0) line(g, [[x, y], [-x, y]], { lw: lw * 0.6, ink: '#9a948c' }); } line(g, pts1, { lw: lw * 1.3, ink: PAL.blue || '#4a78b8' }); line(g, pts2, { lw: lw * 1.3, ink: PAL.red }); };
P.microscope = (g, s, o, lw) => { rect(g, -s * 0.3, s * 0.36, s * 0.6, s * 0.1, { fill: '#5d6470', lw, r: 4 }); line(g, [[s * 0.14, s * 0.36], [s * 0.18, -s * 0.05], [s * 0.04, -s * 0.3]], { lw: s * 0.08 }); line(g, [[s * 0.14, s * 0.36], [s * 0.18, -s * 0.05], [s * 0.04, -s * 0.3]], { lw: s * 0.05, ink: '#8a93a2' }); rect(g, -s * 0.12, -s * 0.48, s * 0.12, s * 0.4, { fill: '#cfd4dc', lw, r: 4, rot: 0 }); rect(g, -s * 0.22, s * 0.12, s * 0.36, s * 0.05, { fill: '#cfd4dc', lw: lw * 0.8, r: 2 }); };
P.medal = (g, s, o, lw) => { poly(g, [[-s * 0.18, -s * 0.5], [-s * 0.02, -s * 0.12], [s * 0.06, -s * 0.16], [-s * 0.06, -s * 0.5]], { fill: PAL.red, lw: lw * 0.8 }); poly(g, [[s * 0.18, -s * 0.5], [s * 0.02, -s * 0.12], [-s * 0.06, -s * 0.16], [s * 0.06, -s * 0.5]], { fill: '#4a78b8', lw: lw * 0.8 }); circ(g, 0, s * 0.12, s * 0.3, { fill: PAL.gold, lw }); circ(g, 0, s * 0.12, s * 0.21, { fill: null, lw: lw * 0.5 }); if (o.text) label(g, o.text, 0, s * 0.14, { size: s * 0.15, font: FONT_BOLD, weight: 800 }); };
P.puzzle = (g, s, o, lw) => shape(g, (c) => { const a = s * 0.3, r = s * 0.1; c.moveTo(-a, -a); c.lineTo(-r, -a); c.arc(0, -a, r, Math.PI, 0); c.lineTo(a, -a); c.lineTo(a, -r); c.arc(a, 0, r, -Math.PI / 2, Math.PI / 2); c.lineTo(a, a); c.lineTo(r, a); c.arc(0, a, r, 0, Math.PI, true); c.lineTo(-a, a); c.closePath(); }, { fill: C(o, PAL.yellow), lw });
P.weight = (g, s, o, lw) => { shape(g, (c) => { c.arc(0, -s * 0.3, s * 0.14, Math.PI, 0); }, { fill: null, lw: lw * 2 }); poly(g, [[-s * 0.3, -s * 0.28], [s * 0.3, -s * 0.28], [s * 0.42, s * 0.4], [-s * 0.42, s * 0.4]], { fill: C(o, '#5d6470'), lw }); label(g, o.text || '½ TON', 0, s * 0.08, { size: s * 0.2, font: FONT_BOLD, weight: 800, color: '#fff' }); };
P.thermo = (g, s, o, lw) => { rect(g, -s * 0.08, -s * 0.48, s * 0.16, s * 0.8, { fill: '#fff', lw, r: s * 0.08 }); circ(g, 0, s * 0.36, s * 0.14, { fill: C(o, '#6fb6e8'), lw }); const lv = o.level ?? 0.2; rect(g, -s * 0.035, s * 0.3 - lv * s * 0.7, s * 0.07, lv * s * 0.7, { fill: C(o, '#6fb6e8'), lw: 0, r: 3 }); for (let i = 0; i < 6; i++) line(g, [[s * 0.08, -s * 0.38 + i * s * 0.12], [s * 0.16, -s * 0.38 + i * s * 0.12]], { lw: lw * 0.5 }); };
P.jar = (g, s, o, lw) => { rect(g, -s * 0.3, -s * 0.34, s * 0.6, s * 0.8, { fill: '#e3f0e6', lw, r: 18 }); rect(g, -s * 0.33, -s * 0.46, s * 0.66, s * 0.14, { fill: '#8a93a2', lw, r: 6 }); prop(g, 'angler', 0, s * 0.08, s * 0.5, { lit: false, face: 'sleepy', t: 0 }); rect(g, -s * 0.2, s * 0.24, s * 0.4, s * 0.12, { fill: '#fffaf0', lw: lw * 0.6, r: 3 }); };
P.walker = (g, s, o, lw) => { const t = TT(o.t || 0), st = Math.sin(t * 4) * s * 0.04; [[-0.14, 1], [0.12, -1]].forEach(([a, d]) => { const pts = [[a * s, s * 0.2], [a * s + d * st, s * 0.42], [a * s - s * 0.08 + d * st, s * 0.5]]; line(g, pts, { lw: lw * 3.4 }); line(g, pts, { lw: lw * 2, ink: '#b46a3a' }); }); prop(g, 'angler', 0, 0, s, { ...o, color: '#c47a46', open: 0.3, males: 0, lit: o.lit ?? false }); };
P.barbel = (g, s, o, lw) => { const t = o.t || 0; for (let i = 0; i < 4; i++) { const x0 = -s * 0.2 + i * s * 0.06; line(g, [[x0, s * 0.3], [x0 - s * 0.04, s * 0.48], [x0 + s * 0.02, s * 0.62]], { lw: lw * 0.8 }); glow(g, x0 + s * 0.02, s * 0.62, s * 0.025, '#9ff2ff', t + i, 0.8); circ(g, x0 + s * 0.02, s * 0.62, s * 0.025, { fill: '#9ff2ff', lw: lw * 0.5 }); } prop(g, 'angler', 0, 0, s, { ...o, lit: o.lit ?? false }); };
P.shield = (g, s, o, lw) => { shape(g, (c) => { c.moveTo(0, -s * 0.45); c.lineTo(s * 0.35, -s * 0.32); c.quadraticCurveTo(s * 0.35, s * 0.2, 0, s * 0.45); c.quadraticCurveTo(-s * 0.35, s * 0.2, -s * 0.35, -s * 0.32); c.closePath(); }, { fill: C(o, '#7fb3d9'), lw }); line(g, [[0, -s * 0.25], [0, s * 0.2]], { lw: lw * 2, ink: '#fff' }); line(g, [[-s * 0.2, -s * 0.05], [s * 0.2, -s * 0.05]], { lw: lw * 2, ink: '#fff' }); };
P.grain = (g, s, o, lw) => ellipse(g, 0, 0, s * 0.42, s * 0.18, { fill: C(o, '#fbf6e6'), lw, rot: -0.3 });
P.bell = (g, s, o, lw) => { shape(g, (c) => { c.moveTo(-s * 0.36, s * 0.24); c.quadraticCurveTo(-s * 0.3, -s * 0.4, 0, -s * 0.4); c.quadraticCurveTo(s * 0.3, -s * 0.4, s * 0.36, s * 0.24); c.closePath(); }, { fill: C(o, PAL.gold), lw }); circ(g, 0, s * 0.3, s * 0.07, { fill: PAL.gold, lw: lw * 0.8 }); circ(g, 0, -s * 0.44, s * 0.05, { fill: PAL.gold, lw: lw * 0.6 }); };
P.nametag = (g, s, o, lw) => { rect(g, -s * 0.48, -s * 0.3, s * 0.96, s * 0.6, { fill: '#fff', lw, r: 10 }); rect(g, -s * 0.48, -s * 0.3, s * 0.96, s * 0.2, { fill: PAL.red, lw, r: 10 }); label(g, 'HELLO', 0, -s * 0.2, { size: s * 0.12, font: FONT_BOLD, weight: 800, color: '#fff' }); label(g, o.text || "IT'S ME", 0, s * 0.1, { size: s * 0.15 }); };
P.flashlight = (g, s, o, lw) => { if (o.on !== false) poly(g, [[s * 0.2, -s * 0.08], [s * 1.2, -s * 0.38], [s * 1.2, s * 0.38], [s * 0.2, s * 0.08]], { fill: '#fff6b0', lw: 0, a: 0.45 }); rect(g, -s * 0.3, -s * 0.07, s * 0.4, s * 0.14, { fill: '#5d6470', lw, r: 4 }); poly(g, [[s * 0.1, -s * 0.07], [s * 0.22, -s * 0.12], [s * 0.22, s * 0.12], [s * 0.1, s * 0.07]], { fill: '#cfd4dc', lw }); };
P.rov = (g, s, o, lw) => { const t = TT(o.t || 0); poly(g, [[-s * 0.1, s * 0.14], [-s * 0.6, s * 0.08], [-s * 0.6, s * 0.0]], { fill: 'rgba(255,246,176,0.4)', lw: 0 }); rect(g, -s * 0.35, -s * 0.22, s * 0.7, s * 0.4, { fill: '#f2c94c', lw, r: 8 }); rect(g, -s * 0.3, s * 0.18, s * 0.6, s * 0.1, { fill: '#5d6470', lw, r: 3 }); circ(g, -s * 0.28, s * 0.03, s * 0.08, { fill: '#2a3a5a', lw }); circ(g, -s * 0.28, s * 0.03, s * 0.03, { fill: '#9ff2ff', lw: 0 }); [-1, 1].forEach((d) => { ellipse(g, d * s * 0.4, -s * 0.24, s * 0.05, s * 0.1 * Math.abs(Math.sin(t * 12)), { fill: '#cfd4dc', lw: lw * 0.6 }); }); line(g, [[s * 0.1, -s * 0.22], [s * 0.2, -s * 0.6]], { lw: lw * 0.8, ink: '#f2c94c' }); };
P.violin = (g, s, o, lw) => { blob(g, [[0, -s * 0.3], [s * 0.16, -s * 0.18], [s * 0.1, 0], [s * 0.18, s * 0.22], [0, s * 0.32], [-s * 0.18, s * 0.22], [-s * 0.1, 0], [-s * 0.16, -s * 0.18]], { fill: C(o, '#b46a3a'), lw }); rect(g, -s * 0.03, -s * 0.55, s * 0.06, s * 0.3, { fill: '#3a2a22', lw: lw * 0.6, r: 2 }); };
P.rod = (g, s, o, lw) => { line(g, [[-s * 0.5, s * 0.45], [s * 0.3, -s * 0.45]], { lw: lw * 2, ink: PAL.woodDark }); line(g, [[s * 0.3, -s * 0.45], [s * 0.42, -s * 0.1], [s * 0.4, s * 0.2]], { lw: lw * 0.4 }); shape(g, (c) => { c.arc(s * 0.36, s * 0.24, s * 0.05, -0.3, Math.PI); }, { fill: null, lw: lw * 0.8 }); };
P.sub = (g, s, o, lw) => { ellipse(g, 0, 0, s * 0.5, s * 0.25, { fill: C(o, '#f2c94c'), lw }); rect(g, -s * 0.1, -s * 0.38, s * 0.22, s * 0.16, { fill: '#f2c94c', lw, r: 4 }); [-0.22, 0, 0.22].forEach((a) => circ(g, a * s, 0, s * 0.07, { fill: '#bfe2ef', lw: lw * 0.7 })); poly(g, [[s * 0.48, 0], [s * 0.62, -s * 0.12], [s * 0.62, s * 0.12]], { fill: '#d9b13a', lw }); };
