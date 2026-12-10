/* ======================================================================
   UI — panels drawn on canvases and shown as glass screens in the world.
   Every panel can be pressed with a controller ray, a pinch, or the mouse.
   ====================================================================== */
import * as THREE from 'three';
import { T, getLang } from './strings.js';

const FONT = 'system-ui, "Segoe UI", "Noto Naskh Arabic", "Noto Nastaliq Urdu", Roboto, Arial, sans-serif';
const C = {
  bg: 'rgba(8,14,26,0.92)', line: 'rgba(120,180,255,0.35)', text: '#e8eef8', text2: '#9fb2cc',
  btn: 'rgba(30,44,68,0.95)', btnHover: 'rgba(48,70,108,0.98)', on: '#f7a11a', onText: '#111',
  cyan: '#45d0ff', gold: '#ffd76a', good: '#5fd18a', bad: '#ff6b8a', copper: '#ff9278',
};

export class CanvasPanel {
  constructor(name, wM, hM, pxW, pxH) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = pxW; this.canvas.height = pxH;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthWrite: false }));
    this.mesh.name = name;
    this.mesh.renderOrder = 20;
    this.mesh.userData.panel = this;
    this.W = pxW; this.H = pxH;
    this.buttons = [];
    this.hover = null;
    this.dirty = true;
  }
  rtl() { return getLang() === 'ur'; }
  clear() {
    const g = this.g;
    g.clearRect(0, 0, this.W, this.H);
    this.buttons = [];
  }
  frame(r = 28) {
    const g = this.g;
    rr(g, 3, 3, this.W - 6, this.H - 6, r);
    g.fillStyle = C.bg; g.fill();
    g.lineWidth = 4; g.strokeStyle = C.line; g.stroke();
  }
  text(s, x, y, size = 32, color = C.text, weight = 600, align = 'left') {
    const g = this.g;
    g.font = `${weight} ${size}px ${FONT}`;
    g.fillStyle = color;
    g.textBaseline = 'middle';
    const rtl = this.rtl();
    g.direction = rtl ? 'rtl' : 'ltr';
    g.textAlign = align === 'center' ? 'center' : (rtl ? (align === 'left' ? 'right' : 'left') : align);
    const xx = align === 'center' ? x : (rtl ? this.W - x : x);
    g.fillText(s, xx, y);
  }
  /* wrap text into lines that fit width w; returns the y after the last line */
  para(s, x, y, w, size = 30, color = C.text, weight = 500, lh = 1.3) {
    const g = this.g;
    g.font = `${weight} ${size}px ${FONT}`;
    const words = String(s).split(' ');
    let line = '', yy = y;
    const lines = [];
    for (const wd of words) {
      const t = line ? line + ' ' + wd : wd;
      if (g.measureText(t).width > w && line) { lines.push(line); line = wd; } else line = t;
    }
    if (line) lines.push(line);
    const step = size * (this.rtl() ? lh + 0.35 : lh);
    for (const l of lines) { this.text(l, x, yy, size, color, weight); yy += step; }
    return yy;
  }
  button(id, label, x, y, w, h, opts = {}) {
    const g = this.g;
    const rtl = this.rtl() && !opts.noFlip;
    const bx = rtl ? this.W - x - w : x;
    const hov = this.hover === id;
    rr(g, bx, y, w, h, opts.r ?? 18);
    g.fillStyle = opts.on ? (opts.onColor || C.on) : hov ? C.btnHover : (opts.fill || C.btn);
    g.fill();
    g.lineWidth = hov ? 4 : 2;
    g.strokeStyle = opts.on ? 'rgba(255,255,255,0.6)' : hov ? C.cyan : 'rgba(150,190,240,0.35)';
    g.stroke();
    if (opts.icon) opts.icon(g, bx + w / 2, y + h / 2, opts.on ? C.onText : C.text);
    else {
      g.font = `700 ${opts.size || 30}px ${FONT}`;
      g.fillStyle = opts.on ? C.onText : (opts.color || C.text);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.direction = this.rtl() ? 'rtl' : 'ltr';
      g.fillText(label, bx + w / 2, y + h / 2 + 1);
    }
    this.buttons.push({ id, x: bx, y, w, h, disabled: !!opts.disabled });
  }
  hit(uv) {
    const x = uv.x * this.W, y = (1 - uv.y) * this.H;
    return this.buttons.find(b => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
  }
  setHover(id) { if (id !== this.hover) { this.hover = id; this.dirty = true; } }
  commit() { this.tex.needsUpdate = true; this.dirty = false; }
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/* little icons */
const ICON = {
  play: (g, x, y, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - 12, y - 16); g.lineTo(x + 16, y); g.lineTo(x - 12, y + 16); g.closePath(); g.fill(); },
  pause: (g, x, y, c) => { g.fillStyle = c; g.fillRect(x - 14, y - 16, 9, 32); g.fillRect(x + 5, y - 16, 9, 32); },
};

/* ---------------- console panel (on the hovering desk) ---------------- */
export function drawConsole(p, S, info) {
  p.clear(); p.frame(26);
  const W = p.W;
  // modes
  const modes = [['orbit', 'modeOrbit'], ['earth', 'modeEarth'], ['eclipse', 'modeEclipse']];
  const mw = (W - 48 - 24) / 3;
  modes.forEach(([m, k], i) => p.button('mode:' + m, T(k), 24 + i * (mw + 12), 22, mw, 84, { on: S.mode === m, size: 31 }));
  // readouts
  p.text(T('phase'), 34, 140, 24, C.text2, 600);
  p.text(info.phaseName, 34, 182, 46, C.gold, 800);
  const bx = W - 34 - 320;
  p.text(T('day'), bx + (p.rtl() ? 0 : 0), 140, 24, C.text2, 600);
  p.text(info.day, bx, 182, 40, C.text, 700);
  p.text(T('lit'), bx + 170, 140, 24, C.text2, 600);
  p.text(info.lit, bx + 170, 182, 40, C.text, 700);
  if (S.mode === 'eclipse') {
    const col = info.eclKind === 'solar' ? C.gold : info.eclKind === 'lunar' ? C.copper : C.text2;
    p.text(info.eclText, 34, 236, 30, col, 700);
    p.text(T('tilt') + ': ' + info.tilt, bx, 236, 28, C.text, 600);
  }
  // time controls
  let y = 270;
  p.button('play', '', 24, y, 110, 84, { icon: S.running ? ICON.pause : ICON.play, on: S.running });
  const spd = [['slow', 'slow'], ['normal', 'normal'], ['fast', 'fast']];
  const sw = (W - 24 - 134 - 24 - 24) / 3;
  spd.forEach(([id, k], i) => p.button('spd:' + id, T(k), 134 + 24 + i * (sw + 12), y, sw, 84, { on: info.speedId === id, size: 28 }));
  // toggles
  y = 372;
  const tg = [['halves', 'halves'], ['shadows', 'shadows'], ['sunlight', 'sunlight'], ['realScale', 'realScale']];
  const tw = (W - 48 - 36) / 4;
  tg.forEach(([id, k], i) => p.button('tog:' + id, T(k), 24 + i * (tw + 12), y, tw, 76, { on: S[id], size: 26, onColor: '#45d0ff' }));
  // narration
  p.para(info.narr, 30, 492, W - 60, 27, C.text, 500, 1.28);
  // bottom row
  y = H(p) - 100;
  p.button('reset', T('reset'), 24, y, 200, 76, { size: 28 });
  p.button('quiz', T('quiz'), 240, y, 200, 76, { size: 28, color: C.gold });
  p.button('lang', T('lang'), W - 24 - 200, y, 200, 76, { size: 28, noFlip: false });
  p.commit();
}
function H(p) { return p.H; }

/* ---------------- task card that floats in front of you ---------------- */
export function drawTask(p, G, total) {
  p.clear(); p.frame(24);
  const all = G.i >= total, n = G.i + 1;
  const badge = T('task') + ' ' + (all ? total : n) + '/' + total;
  const g = p.g;
  g.font = `700 28px ${FONT}`;
  const bw = g.measureText(badge).width + 40;
  const bx = p.rtl() ? p.W - 24 - bw : 24;
  rr(g, bx, 22, bw, 50, 12);
  g.lineWidth = 3; g.strokeStyle = (G.done || all) ? C.good : '#8a9ab0'; g.stroke();
  g.fillStyle = (G.done || all) ? C.good : C.text; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.direction = 'ltr'; g.fillText(badge, bx + bw / 2, 48);
  const title = all ? T('allDone') : (G.done ? '✓ ' : '') + T('t' + n);
  const hint = all ? T('allDoneHint') : T((G.done ? 'p' : 'h') + n);
  const textW = p.W - 48 - 260;
  const ty = p.para(title, 24, 110, textW, 34, G.done ? C.good : C.text, 700, 1.22);
  p.para(hint, 24, ty + 6, textW, 27, C.text2, 500, 1.25);
  if (!all) {
    const label = G.done ? (n === total ? T('finish') : T('next')) : T('show');
    p.button('guide', label, p.W - 24 - 236, p.H / 2 - 44, 236, 88, { on: true, size: 32 });
  }
  p.commit();
}

/* ---------------- caption under the "Seen from Earth" screen ---------------- */
export function drawCaption(p, info) {
  p.clear(); p.frame(18);
  p.text(T('earthSees'), 22, 34, 26, C.text2, 600);
  p.text(info.phaseName, 22, 80, 38, C.gold, 800);
  p.text(info.lit, p.W - 22, 80, 34, C.text, 700, 'right');
  p.commit();
}

/* ---------------- quiz board: one question at a time ---------------- */
export const QUESTIONS = [
  { q: 'q1', opts: ['q1a', 'q1c', 'q1b'], ans: 2, why: 'q1w' },
  { q: 'q2', opts: ['q2b', 'q2a', 'q2c'], ans: 0, why: 'q2w' },
  { q: 'q3', opts: ['q3a', 'q3b', 'q3c'], ans: 1, why: 'q3w' },
  { q: 'q4', opts: ['q4a', 'q4c', 'q4b'], ans: 2, why: 'q4w' },
  { q: 'q5', opts: ['q5b', 'q5a', 'q5c'], ans: 0, why: 'q5w' },
];
export function newQuiz() { return { i: 0, picked: Array(QUESTIONS.length).fill(null), score: 0 }; }

export function drawQuiz(p, Q) {
  p.clear(); p.frame(28);
  const W = p.W;
  p.text(T('quizTitle'), 34, 52, 40, C.text, 800);
  p.button('quiz:close', T('close'), W - 34 - 180, 18, 180, 68, { size: 28 });
  const done = Q.i >= QUESTIONS.length;
  if (done) {
    p.text(T('score') + ': ' + Q.score + ' / ' + QUESTIONS.length, W / 2, 360, 64, C.gold, 800, 'center');
    p.button('quiz:again', T('tryAgain'), W / 2 - 160, 480, 320, 90, { on: true, size: 34 });
    p.commit();
    return;
  }
  const qq = QUESTIONS[Q.i];
  const picked = Q.picked[Q.i];
  let y = p.para((Q.i + 1) + '. ' + T(qq.q), 34, 140, W - 68, 36, C.text, 700, 1.25) + 10;
  qq.opts.forEach((o, k) => {
    const isAns = k === qq.ans, isPick = k === picked;
    const col = picked === null ? null : isAns ? '#1f6b3e' : isPick ? '#7a1f35' : null;
    // tall enough for two lines
    const h = 108;
    const bx = 34;
    const g = p.g;
    rr(g, bx, y, W - 68, h, 16);
    g.fillStyle = col || (p.hover === 'quiz:opt' + k && picked === null ? C.btnHover : C.btn); g.fill();
    g.lineWidth = 2; g.strokeStyle = 'rgba(150,190,240,0.35)'; g.stroke();
    p.para((picked !== null && isAns ? '✓ ' : picked !== null && isPick ? '✗ ' : '') + T(o), 58, y + 34, W - 120, 28, C.text, 600, 1.25);
    p.buttons.push({ id: 'quiz:opt' + k, x: bx, y, w: W - 68, h, disabled: picked !== null });
    y += h + 14;
  });
  if (picked !== null) {
    p.para(T(qq.why), 34, y + 18, W - 68 - 260, 27, C.text2, 500, 1.25);
    p.button('quiz:next', Q.i + 1 < QUESTIONS.length ? T('nextQ') : T('seeScore'), W - 34 - 230, p.H - 110, 230, 80, { on: true, size: 30 });
  }
  p.text(T('score') + ': ' + Q.score, 34, p.H - 70, 30, C.gold, 700);
  p.commit();
}

export function answerQuiz(Q, k) {
  if (Q.picked[Q.i] !== null) return;
  Q.picked[Q.i] = k;
  if (k === QUESTIONS[Q.i].ans) Q.score++;
}
