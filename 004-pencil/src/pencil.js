// 一支用代码写的铅笔。没有依赖，浏览器和 Node 都能用。
// 道理跟真铅笔一样：纸面高低不平，笔芯只蹭到凸起的地方；下笔越重蹭到的越多，同一处叠得越多越黑，但黑到一个头就上不去了。
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const TB = new Float32Array(65536); { const r = rng(4); for (let i = 0; i < 65536; i++) TB[i] = r(); }
const h2 = (x, y) => TB[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ (Math.imul(x + 31 * y, 83492791) >>> 9)) & 65535];
export function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); }

// ── 纸：一块可以四边接上的纹理，每个点存一个高度（0–255，各高度一样多）──
export const PT = 1024;
export function makePaper(seed = 1) { const a = new Float32Array(PT * PT), wv = (x, y, q, s) => { const X = x / PT * q, Y = y / PT * q, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = k => ((k % q) + q) % q; return mix(mix(h2(m(i) + s, m(j)), h2(m(i + 1) + s, m(j)), u), mix(h2(m(i) + s, m(j + 1)), h2(m(i + 1) + s, m(j + 1)), u), v); };
  for (let y = 0; y < PT; y++) for (let x = 0; x < PT; x++) a[y * PT + x] = .44 * wv(x, y, 200, 11 * seed) + .40 * wv(x, y, 400, 500 + seed) + .16 * wv(x, y, 512, 900 + seed) + .10 * wv(x, y, 40, 1300 + seed);
  const idx = Uint32Array.from(a.keys()).sort((p, q) => a[p] - a[q]), o = new Uint8Array(PT * PT); for (let i = 0; i < idx.length; i++) o[idx[i]] = i * 256 / idx.length; return o; }

// ── 一笔存 12 个数 ──  起点、中点、终点、宽、力度、工具、材质、深浅（远近）、备用
export const NF = 12, X0 = 0, Y0 = 1, XM = 2, YM = 3, X1 = 4, Y1 = 5, WD = 6, PR = 7, TOOL = 8, MT = 9, ZD = 10, EX = 11;
export const LEAD = 0, HAIR = 1, COAL = 2, RUB = 3, DOT = 4;    // 铅笔线、毛（起笔重收笔轻）、炭笔、橡皮、用橡皮尖点高光
const AMP = .66;
export class Sheet {
  constructor(w, h, paper, bs = 6) { this.w = w; this.h = h; this.p = paper; this.D = new Float32Array(w * h); this.bs = bs; this.bw = Math.ceil(w / bs); this.bh = Math.ceil(h / bs); this.B = new Float32Array(this.bw * this.bh); this.track = false; }
  // s: 12 个数的数组，o: 起始下标，frac: 这一笔画到几成，dx/dy: 整笔挪动
  stroke(s, o = 0, frac = 1, q = s, from = 0) { if (s[o + TOOL] === DOT) return this.dot(q[o + 2], q[o + 3], s[o + WD] / 2, frac); const ax = q[o], ay = q[o + 1], mx = q[o + 2], my = q[o + 3], bx = q[o + 4], by = q[o + 5], W = s[o + WD], P = s[o + PR], tool = s[o + TOOL], cx = 2 * mx - (ax + bx) / 2, cy = 2 * my - (ay + by) / 2, L = Math.hypot(mx - ax, my - ay) + Math.hypot(bx - mx, by - my);
    const n = Math.max(2, Math.ceil(L / .8)), D = this.D, pp = this.p, w = this.w, h = this.h, M = PT - 1, tr = this.track, B = this.B, bs = this.bs, bw = this.bw, coal = tool === COAL, rub = tool === RUB, hair = tool === HAIR, e = Math.floor(n * frac);
    const dm = coal ? .52 + .46 * P : .30 + .66 * P, soft = coal ? .50 : .48, gain = coal ? 1.12 : 1.05, rate = rub ? .5 : .40, fill = coal ? .30 : .30, amp = coal ? .46 : hair ? .54 : AMP;
    for (let j = from ? Math.floor(n * from) + 1 : 0; j <= e; j++) { const t = j / n, k = 1 - t, x = k * k * ax + 2 * k * t * cx + t * t * bx, y = k * k * ay + 2 * k * t * cy + t * t * by; let tx = 2 * k * (cx - ax) + 2 * t * (bx - cx), ty = 2 * k * (cy - ay) + 2 * t * (by - cy); const tl = Math.sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl;
      const pr = P * (hair ? Math.min(1, t * 9 + .25) * Math.pow(1 - t * .94, .62) : Math.min(1, t * 7 + .35) * Math.min(1, (1 - t) * 4.5 + .2)), hw = W * .5 * (hair ? .45 + .55 * (1 - t) : .72 + .28 * pr / P), c0 = 1 - pr * gain;
      for (let u = -hw; u <= hw; u += .8) { const X = x - ty * u, Y = y + tx * u; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const ix = X | 0, iy = Y | 0, i = iy * w + ix, f = 1 - (u / hw) * (u / hw), H = .5 + (pp[(iy & M) * PT + (ix & M)] / 255 - .5) * amp; let a;
        if (rub) { a = rate * f * pr; const d = -D[i] * a; D[i] += d; if (tr) B[((iy / bs) | 0) * bw + ((ix / bs) | 0)] += d; continue; }
        const th = c0 + (1 - f) * pr * .5; a = (H - th + soft) / (2 * soft); if (a < 0) a = 0; else if (a > 1) a = 1; a = (a * a * (3 - 2 * a) * (1 - fill) + fill * pr * f) * rate; const d = (dm - D[i]) * a; if (d > 0) { D[i] += d; if (tr) B[((iy / bs) | 0) * bw + ((ix / bs) | 0)] += d; } } } }
  // 沿着一条折线画一道连续的线（写数字、画小图用）；upto：画到全长的几成
  path(pts, W, P, upto = 1, jit = 0, seed = 1) { const R = rng(seed), q = jit ? pts.map(p => [p[0] + (R() - .5) * jit, p[1] + (R() - .5) * jit]) : pts; let L = 0; const acc = [0]; for (let i = 1; i < q.length; i++) acc.push(L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); const end = L * upto, { D, w, h, p: pp } = this, M = PT - 1; let k = 1;
    for (let s = 0; s <= end; s += .8) { while (k < q.length - 1 && acc[k] < s) k++; const t = (s - acc[k - 1]) / (acc[k] - acc[k - 1] || 1), x = mix(q[k - 1][0], q[k][0], t), y = mix(q[k - 1][1], q[k][1], t), l = acc[k] - acc[k - 1] || 1, tx = (q[k][0] - q[k - 1][0]) / l, ty = (q[k][1] - q[k - 1][1]) / l, pr = P * (.82 + .18 * Math.min(1, s / 14)) * (.9 + .2 * vn(s / 37, seed)), hw = W * .5 * (.86 + .14 * Math.min(1, s / 10, (L - s) / 8 + .3));
      for (let u = -hw; u <= hw; u += .8) { const X = x - ty * u, Y = y + tx * u; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const ix = X | 0, iy = Y | 0, i = iy * w + ix, f = 1 - (u / hw) * (u / hw), H = .5 + (pp[(iy & M) * PT + (ix & M)] / 255 - .5) * .6, th = 1 - pr * 1.05 + (1 - f) * pr * .5; let a = cl((H - th + .4) / .8); a = (a * a * (3 - 2 * a) * .75 + .25 * pr * f) * .62; const d = (.30 + .66 * P - D[i]) * a; if (d > 0) D[i] += d; } } }
  dot(x, y, r, k = 1) { const D = this.D, w = this.w; r *= k; for (let Y = Math.floor(y - r); Y <= y + r; Y++) for (let X = Math.floor(x - r); X <= x + r; X++) { const d = Math.hypot(X - x, (Y - y) * 1.12) / (r || 1); if (d < 1 && X >= 0 && Y >= 0 && X < w && Y < this.h) D[Y * w + X] *= 1 - ss(1, .72, d) * .97; } }
  // 某一小块现在平均有多黑
  at(x, y) { const i = (y / this.bs) | 0, j = (x / this.bs) | 0; return i < 0 || j < 0 || i >= this.bh || j >= this.bw ? 0 : this.B[i * this.bw + j] / (this.bs * this.bs); }
}

// ── 把纸面拍成画面 ──  cam: {x, y, f}：画面中心在纸上的位置、一个画面像素等于几个纸面像素
export function photo(sheet, cam, W, H, out, o = {}) { const { D, w, h, p } = sheet, f = cam.f, k = Math.max(2, Math.ceil(f - .001)), inv = 1 / (k * k), M = PT - 1, pc = o.paper || [248, 245, 237], gc = o.lead || [30, 30, 34], emb = o.emb ?? 6, vg = o.vig ?? .045, ov = o.over, pt = o.patch;
  for (let y = 0, q = 0; y < H; y++) { const vy = (y / H - .46); for (let x = 0; x < W; x++, q += 3) { let d = 0, r = 0; const bx = cam.x + (x - W / 2) * f, by = cam.y + (y - H / 2) * f;
      for (let j = 0; j < k; j++) { const Y = Math.floor(by + (j + .5) * f / k), yy = (Y & M) * PT, y2 = ((Y + 1) & M) * PT, inY = Y >= 0 && Y < h; for (let i = 0; i < k; i++) { const X = Math.floor(bx + (i + .5) * f / k); r += p[yy + (X & M)] - p[y2 + ((X + 1) & M)]; if (inY && X >= 0 && X < w) d += D[Y * w + X]; } }
      d *= inv; r *= inv / 255; if (pt && x > pt[0] - 40 && x < pt[2] + 40 && y > pt[1] - 40 && y < pt[3] + 40) { const e = Math.hypot(Math.max(pt[0] - x, 0, x - pt[2]), Math.max(pt[1] - y, 0, y - pt[3])); d *= 1 - .95 * ss(40, 0, e + 10 * vn(x / 9, y / 9)); } if (ov && x >= ov.x0 && x < ov.x1 && y >= ov.y0 && y < ov.y1) { const a = (y * 2) * ov.w + x * 2, e = (ov.D[a] + ov.D[a + 1] + ov.D[a + ov.w] + ov.D[a + ov.w + 1]) * .25; d = 1 - (1 - d) * (1 - e); } const vx = x / W - .44, v = 1 - vg * (vx * vx * 1.5 + vy * vy * 1.9) * 2.2 , sh = r * emb; for (let c = 0; c < 3; c++) out[q + c] = cl((pc[c] * v + sh) * (1 - d) + gc[c] * d, 0, 255); } } return out; }
