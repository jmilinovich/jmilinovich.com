/* 008 maelstrom, in a browser: the same mazes as build.py, to the last bit, in about 50 milliseconds.

build.py is the reference and this is a port of it that keeps the order of every floating point operation,
so a seed gives the same maze, the same red line and the same SVG text in both. Only + - * /, sqrt and
comparisons touch a coordinate, and IEEE 754 rounds those the same everywhere. Where Python's own semantics
differ from JavaScript's they are spelled out below: round() to even, % with the sign of the divisor,
min()/max() keeping the first of equals, stable sorts, Mersenne Twister seeding and draws, and %.3f breaking
exact ties to even. The speed comes from how things are held, never from different sums: cells, contacts and
walls live in flat typed arrays, and wall tests read a grid of 1 mm squares. No dependencies.

    <script src="maelstrom.js"></script>  ->  Maelstrom.draw(seed)    (browser, from a file:// page too)
    const Maelstrom = require("./maelstrom.js")                       (Node)

draw(seed) returns { seed, svg, strokes, maze, report }. With no seed it draws new ones until one is clean,
as build.py's make() does. The one check not ported is check_walls, which inks the sheet as a 7000 x 5600
pixel image to look for blots and slivers. Instead both make()s keep only mazes with no cell sealed off.
Every flaw check_walls has found is a sliver beside a sealed cell: on 300 seeds it found 6, all in mazes
with one, and none in the 280 that make() keeps.

    uv run test/verify.py -n 1000             # every stage of every seed, against build.py
    uv run test/verify.py -n 300 --report     # and check_walls on each
    node test/bench.mjs --chrome              # how long it takes in Chrome (and without --chrome, in Node)

Any change to build.py has to be made here too, and test/verify.py run again. */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Maelstrom = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const IN = 25.4;
  const BIG = 1e5;
  const DOOR = 0.5;
  const DOOR_MM = 1.25;
  const COS_SQUARE = 0.9510565162951535;
  const COS_EYE_SQUARE = 0.9063077870366499;
  const COS_SHARP = 0.17364817766693041;
  const COS_WEDGE = 0.766044443118978;
  const LOG_SMALL = -0.6931471805599453, LOG_LARGE = 0.47000362924573563;
  const DOT = [
    [1.0, 0.0], [0.9659258262890683, 0.25881904510252074], [0.8660254037844387, 0.49999999999999994],
    [0.7071067811865476, 0.7071067811865475], [0.5000000000000001, 0.8660254037844386],
    [0.25881904510252074, 0.9659258262890683], [6.123233995736766e-17, 1.0], [-0.25881904510252063, 0.9659258262890683],
    [-0.49999999999999983, 0.8660254037844387], [-0.7071067811865475, 0.7071067811865476],
    [-0.8660254037844387, 0.49999999999999994], [-0.9659258262890682, 0.258819045102521],
    [-1.0, 1.2246467991473532e-16], [-0.9659258262890683, -0.2588190451025208], [-0.8660254037844388, -0.4999999999999998],
    [-0.7071067811865479, -0.7071067811865471], [-0.5000000000000004, -0.8660254037844384],
    [-0.25881904510252063, -0.9659258262890683], [-1.8369701987210297e-16, -1.0], [0.2588190451025203, -0.9659258262890684],
    [0.5000000000000001, -0.8660254037844386], [0.7071067811865474, -0.7071067811865477],
    [0.8660254037844384, -0.5000000000000004], [0.9659258262890681, -0.25881904510252157], [1.0, -2.4492935982947064e-16],
  ];

  class RuntimeError extends Error {}

  // ---------------------------------------------------------------- Python's semantics

  const pmin = (a, b) => (b < a ? b : a); // min(a, b): the first of equals
  const pmax = (a, b) => (b > a ? b : a);

  function fmod(x, y) { // float x % y: the sign of y
    if (x > 0 && x < y) return x; // what % gives, without its call
    let m = x % y;
    if (m !== 0) {
      if ((y < 0) !== (m < 0)) m += y;
    } else m = y < 0 ? -0 : 0;
    return m;
  }

  function imod(a, n) { // int a % n, n > 0
    const m = a % n;
    return m < 0 ? m + n : m + 0;
  }

  function pyround(x) { // round(x): half to even, an int
    const a = Math.abs(x);
    let f = Math.floor(a);
    const d = a - f; // exact
    if (d > 0.5 || (d === 0.5 && f % 2 === 1)) f += 1;
    return x < 0 && f !== 0 ? -f : f;
  }

  function bisectRight(a, x, lo = 0, hi = a.length) {
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (x < a[mid]) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  function bisectF(a, x, n) { // bisect_right on a Float64Array's first n entries
    let lo = 0, hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (x < a[mid]) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  function hyp(x, y) {
    return Math.sqrt(x * x + y * y);
  }

  function total(xs) {
    let s = 0.0;
    for (let i = 0; i < xs.length; i++) s += xs[i];
    return s;
  }

  function pexp(x) {
    let k = 0, hi = 0, lo = 0;
    if (Math.abs(x) > 0.34657359027997264) {
      k = Math.trunc(x * 1.4426950408889634 + (x > 0 ? 0.5 : -0.5)) + 0;
      hi = x - k * 0.6931471803691238;
      lo = k * 1.9082149292705877e-10;
      x = hi - lo;
    }
    const t = x * x;
    const c = x - t * (0.16666666666666602 + t * (-0.0027777777777015593 + t * (
      6.613756321437934e-05 + t * (-1.6533902205465252e-06 + t * 4.1381367970572385e-08))));
    if (k === 0) return 1.0 - ((x * c) / (c - 2.0) - x);
    let y = 1.0 - ((lo - (x * c) / (2.0 - c)) - hi);
    for (let i = 0; i < k; i++) y *= 2; // ldexp, exactly
    for (let i = 0; i > k; i--) y /= 2;
    return y;
  }

  // The Mersenne Twister as Python's random module drives it: seeding by init_by_array, random() from 53
  // bits, getrandbits, and the draws build.py uses.
  class PyRandom {
    constructor(seed) {
      this.mt = new Uint32Array(624);
      this.index = 624;
      let n = Math.abs(seed);
      const key = [];
      do {
        key.push(n % 4294967296);
        n = Math.floor(n / 4294967296);
      } while (n > 0);
      this.initByArray(key);
    }

    initGenrand(s) {
      const mt = this.mt;
      mt[0] = s >>> 0;
      for (let i = 1; i < 624; i++) {
        const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
        mt[i] = (Math.imul(1812433253, p) + i) >>> 0;
      }
      this.index = 624;
    }

    initByArray(key) {
      const mt = this.mt, N = 624;
      this.initGenrand(19650218);
      let i = 1, j = 0;
      for (let k = Math.max(N, key.length); k; k--) {
        const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
        mt[i] = ((mt[i] ^ Math.imul(p, 1664525)) >>> 0) + key[j] + j >>> 0;
        i++;
        j++;
        if (i >= N) {
          mt[0] = mt[N - 1];
          i = 1;
        }
        if (j >= key.length) j = 0;
      }
      for (let k = N - 1; k; k--) {
        const p = mt[i - 1] ^ (mt[i - 1] >>> 30);
        mt[i] = ((mt[i] ^ Math.imul(p, 1566083941)) >>> 0) - i >>> 0;
        i++;
        if (i >= N) {
          mt[0] = mt[N - 1];
          i = 1;
        }
      }
      mt[0] = 0x80000000;
    }

    uint32() {
      const mt = this.mt;
      if (this.index >= 624) {
        let kk = 0, y;
        for (; kk < 227; kk++) {
          y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
          mt[kk] = mt[kk + 397] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
        }
        for (; kk < 623; kk++) {
          y = (mt[kk] & 0x80000000) | (mt[kk + 1] & 0x7fffffff);
          mt[kk] = mt[kk - 227] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
        }
        y = (mt[623] & 0x80000000) | (mt[0] & 0x7fffffff);
        mt[623] = mt[396] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
        this.index = 0;
      }
      let y = mt[this.index++];
      y ^= y >>> 11;
      y ^= (y << 7) & 0x9d2c5680;
      y ^= (y << 15) & 0xefc60000;
      y ^= y >>> 18;
      return y >>> 0;
    }

    random() {
      const a = this.uint32() >>> 5, b = this.uint32() >>> 6;
      return (a * 67108864.0 + b) * (1.0 / 9007199254740992.0);
    }

    getrandbits(k) { // 1 <= k <= 32
      return this.uint32() >>> (32 - k);
    }

    randbelow(n) {
      const k = 32 - Math.clz32(n);
      let r = this.getrandbits(k);
      while (r >= n) r = this.getrandbits(k);
      return r;
    }

    randint(a, b) {
      return a + this.randbelow(b + 1 - a);
    }

    choice(seq) {
      return seq[this.randbelow(seq.length)];
    }

    uniform(a, b) {
      return a + (b - a) * this.random();
    }

  }

  // ---------------------------------------------------------------- plane geometry

  function clip(poly, a, b, c, tag) {
    const out = [], n = poly.length;
    for (let i = 0; i < n; i++) {
      const v0 = poly[i], v1 = poly[(i + 1) % n];
      const f0 = a * v0[0] + b * v0[1] - c, f1 = a * v1[0] + b * v1[1] - c;
      if (f0 <= 0) out.push(v0);
      if ((f0 <= 0) !== (f1 <= 0)) {
        const t = f0 / (f0 - f1);
        out.push([v0[0] + t * (v1[0] - v0[0]), v0[1] + t * (v1[1] - v0[1]), f0 <= 0 ? tag : v0[2]]);
      }
    }
    const res = [];
    for (const v of out) {
      const l = res.length;
      if (l && Math.abs(v[0] - res[l - 1][0]) < 1e-9 && Math.abs(v[1] - res[l - 1][1]) < 1e-9) res[l - 1] = v;
      else res.push(v);
    }
    while (res.length > 1 && Math.abs(res[0][0] - res[res.length - 1][0]) < 1e-9 &&
      Math.abs(res[0][1] - res[res.length - 1][1]) < 1e-9) res.pop();
    return res.length >= 3 ? res : [];
  }

  // clip() on flat buffers: the same arithmetic in the same order, without an array per vertex. Tags are
  // small ints here; the caller says what they stand for.
  class Flat {
    constructor(cap = 512) {
      this.x = new Float64Array(cap);
      this.y = new Float64Array(cap);
      this.t = new Int32Array(cap);
      this.n = 0;
    }

    copy(o) {
      for (let i = 0; i < o.n; i++) {
        this.x[i] = o.x[i];
        this.y[i] = o.y[i];
        this.t[i] = o.t[i];
      }
      this.n = o.n;
    }
  }

  function clipFlat(P, a, b, c, tag, Q) { // Q = clip(P, a, b, c, tag)
    const n = P.n, xs = P.x, ys = P.y, ts = P.t, xo = Q.x, yo = Q.y, to = Q.t;
    if (2 * n + 2 > xo.length) throw new Error("polygon too big for its buffer");
    let m = 0;
    for (let i = 0; i < n; i++) {
      const j = i + 1 < n ? i + 1 : 0;
      const x0 = xs[i], y0 = ys[i], x1 = xs[j], y1 = ys[j];
      const f0 = a * x0 + b * y0 - c, f1 = a * x1 + b * y1 - c;
      if (f0 <= 0) {
        if (m && Math.abs(x0 - xo[m - 1]) < 1e-9 && Math.abs(y0 - yo[m - 1]) < 1e-9) m--;
        xo[m] = x0;
        yo[m] = y0;
        to[m] = ts[i];
        m++;
      }
      if ((f0 <= 0) !== (f1 <= 0)) {
        const t = f0 / (f0 - f1);
        const x = x0 + t * (x1 - x0), y = y0 + t * (y1 - y0);
        if (m && Math.abs(x - xo[m - 1]) < 1e-9 && Math.abs(y - yo[m - 1]) < 1e-9) m--;
        xo[m] = x;
        yo[m] = y;
        to[m] = f0 <= 0 ? tag : ts[i];
        m++;
      }
    }
    while (m > 1 && Math.abs(xo[0] - xo[m - 1]) < 1e-9 && Math.abs(yo[0] - yo[m - 1]) < 1e-9) m--;
    Q.n = m >= 3 ? m : 0;
    return Q.n;
  }

  function centroid(poly) {
    let a = 0.0, cx = 0.0, cy = 0.0;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const p = poly[i ? i - 1 : n - 1], q = poly[i];
      const x0 = p[0], y0 = p[1], x1 = q[0], y1 = q[1];
      const cr = x0 * y1 - x1 * y0;
      a += cr;
      cx += (x0 + x1) * cr;
      cy += (y0 + y1) * cr;
    }
    return [cx / (3 * a), cy / (3 * a)];
  }

  function lerp(p, q, t) {
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  }

  function dist(p, q) {
    return hyp(q[0] - p[0], q[1] - p[1]);
  }

  function length(pl) {
    let s = 0.0;
    for (let i = 0; i < pl.length - 1; i++) s += dist(pl[i], pl[i + 1]);
    return s;
  }

  // Polylines in flat arrays: polyline k is points start[k] .. start[k + 1] - 1 of xs, ys. A maze has tens of
  // thousands of short walls; as arrays of [x, y] arrays they kept the garbage collector busy.
  class Polys {
    constructor(cap = 1024) {
      this.n = 0;
      this.m = 0; // points
      this.start = new Int32Array(cap + 1);
      this.xs = new Float64Array(2 * cap);
      this.ys = new Float64Array(2 * cap);
    }

    pt(x, y) { // a point of the polyline being made
      if (this.m === this.xs.length) {
        const xs = new Float64Array(2 * this.m), ys = new Float64Array(2 * this.m);
        xs.set(this.xs);
        ys.set(this.ys);
        this.xs = xs;
        this.ys = ys;
      }
      this.xs[this.m] = x;
      this.ys[this.m] = y;
      this.m++;
    }

    end() { // the polyline being made is done
      if (this.n + 2 > this.start.length) {
        const st = new Int32Array(2 * this.start.length);
        st.set(this.start);
        this.start = st;
      }
      this.start[++this.n] = this.m;
    }

    seg(x0, y0, x1, y1) {
      this.pt(x0, y0);
      this.pt(x1, y1);
      this.end();
    }

    copy(o, k) { // o's polyline k
      for (let i = o.start[k], e = o.start[k + 1]; i < e; i++) this.pt(o.xs[i], o.ys[i]);
      this.end();
    }

    get(k) { // polyline k, as [x, y] arrays
      const out = [];
      for (let i = this.start[k], e = this.start[k + 1]; i < e; i++) out.push([this.xs[i], this.ys[i]]);
      return out;
    }

    list() {
      const out = [];
      for (let k = 0; k < this.n; k++) out.push(this.get(k));
      return out;
    }
  }

  // A closed convex polygon, addressed by arc length from its first vertex. Each edge's vector, length and
  // direction are worked out once, by the same operations build.py repeats on every call. The methods ending
  // in XY return a point in this.rx, this.ry instead of making an array.
  class Loop {
    constructor(verts) {
      const n = verts.length;
      this.n = n;
      this.v = new Array(n);
      this.tags = new Array(n);
      const vx = new Float64Array(n), vy = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        vx[i] = verts[i][0];
        vy[i] = verts[i][1];
        this.v[i] = [vx[i], vy[i]];
        this.tags[i] = verts[i][2];
      }
      const ex = new Float64Array(n), ey = new Float64Array(n), L2 = new Float64Array(n), Le = new Float64Array(n);
      const tx = new Float64Array(n), ty = new Float64Array(n), cum = new Float64Array(n);
      let acc = 0.0;
      for (let i = 0; i < n; i++) {
        const j = i + 1 < n ? i + 1 : 0;
        ex[i] = vx[j] - vx[i];
        ey[i] = vy[j] - vy[i];
        L2[i] = ex[i] * ex[i] + ey[i] * ey[i];
        Le[i] = Math.sqrt(L2[i]); // dist(v[i], v[i + 1])
        const L = Le[i] || 1.0;
        tx[i] = ex[i] / L;
        ty[i] = ey[i] / L;
        cum[i] = acc;
        acc = acc + Le[i];
      }
      this.P = acc;
      this.vx = vx;
      this.vy = vy;
      this.ex = ex;
      this.ey = ey;
      this.L2 = L2;
      this.Le = Le;
      this.tx = tx;
      this.ty = ty;
      this.cum = cum;
      this.rx = 0;
      this.ry = 0;
    }

    edgeAt(p) { // the edge holding arc length p (already reduced mod P)
      return Math.min(bisectF(this.cum, p, this.n) - 1, this.n - 1);
    }

    atXY(p) {
      p = fmod(p, this.P);
      const i = this.edgeAt(p);
      const L = this.Le[i];
      const t = L ? (p - this.cum[i]) / L : 0;
      this.rx = this.vx[i] + this.ex[i] * t;
      this.ry = this.vy[i] + this.ey[i] * t;
    }

    at(p) {
      this.atXY(p);
      return [this.rx, this.ry];
    }

    span(p0, p1) {
      while (p1 < p0) p1 += this.P;
      const pts = [this.at(p0)], cum = this.cum;
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < cum.length; i++) {
          const x = cum[i] + k * this.P;
          if (p0 < x && x < p1) pts.push(this.v[i]);
        }
      }
      pts.push(this.at(p1));
      return pts;
    }

    spanInto(p0, p1, out) { // span(p0, p1), made as the next polyline of out (a Polys)
      while (p1 < p0) p1 += this.P;
      const { cum, n, vx, vy, P } = this;
      this.atXY(p0);
      out.pt(this.rx, this.ry);
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < n; i++) {
          const x = cum[i] + k * P;
          if (p0 < x && x < p1) out.pt(vx[i], vy[i]);
        }
      }
      this.atXY(p1);
      out.pt(this.rx, this.ry);
      out.end();
    }

    rayXY(ox, oy, thx, thy) { // where the ray from (ox, oy) through (thx, thy) leaves: the arc length; the point in rx, ry
      const dx = thx - ox, dy = thy - oy, { vx, vy, ex, ey, n } = this;
      let bt = 0, bu = 0, bi = -1;
      for (let i = 0; i < n; i++) {
        const den = dx * ey[i] - dy * ex[i];
        if (Math.abs(den) < 1e-12) continue;
        const t = ((vx[i] - ox) * ey[i] - (vy[i] - oy) * ex[i]) / den;
        const u = ((vx[i] - ox) * dy - (vy[i] - oy) * dx) / den;
        if (t > 1e-9 && -1e-9 <= u && u <= 1 + 1e-9 && (bi < 0 || t < bt)) {
          bt = t;
          bu = u;
          bi = i;
        }
      }
      if (bi < 0) throw new TypeError("a ray left no loop");
      const u = pmin(pmax(bu, 0.0), 1.0);
      this.rx = ox + dx * bt;
      this.ry = oy + dy * bt;
      return this.cum[bi] + u * this.Le[bi];
    }

    tangent(p) {
      const i = this.edgeAt(fmod(p, this.P));
      return [this.tx[i], this.ty[i]];
    }

    nearestXY(px, py) {
      const { vx, vy, ex, ey, L2, Le, cum, n } = this;
      let bd = 0, bs = 0;
      for (let i = 0; i < n; i++) {
        const dx = ex[i], dy = ey[i];
        const t = L2[i] ? pmax(0, pmin(1, ((px - vx[i]) * dx + (py - vy[i]) * dy) / L2[i])) : 0;
        const d = hyp(vx[i] + t * dx - px, vy[i] + t * dy - py);
        if (i === 0 || d < bd) {
          bd = d;
          bs = cum[i] + t * Le[i];
        }
      }
      return bs;
    }

    nearest(pt) {
      return this.nearestXY(pt[0], pt[1]);
    }
  }

  function halfplanes(poly) {
    const out = [], n = poly.length;
    for (let i = 0; i < n; i++) {
      const [x0, y0, t] = poly[i];
      const [x1, y1] = poly[(i + 1) % n];
      const nx = y1 - y0, ny = -(x1 - x0);
      const L = hyp(nx, ny);
      out.push([nx / L, ny / L, (nx * x0 + ny * y0) / L, t]);
    }
    return out;
  }

  function bigSquare() {
    return [[-BIG, -BIG, null], [BIG, -BIG, null], [BIG, BIG, null], [-BIG, BIG, null]];
  }

  const OFF = [new Flat(), new Flat()];

  function offsetFlat(lines, D) { // offset(lines, D) in a flat buffer, each vertex tagged with its line's index
    let P = OFF[0], Q = OFF[1];
    P.x[0] = -BIG; P.y[0] = -BIG; P.x[1] = BIG; P.y[1] = -BIG; P.x[2] = BIG; P.y[2] = BIG; P.x[3] = -BIG; P.y[3] = BIG;
    P.t.fill(-1, 0, 4);
    P.n = 4;
    for (let k = 0; k < lines.length; k++) {
      const l = lines[k];
      if (l.length > 4 && l[4] > D + 1e-9) continue;
      clipFlat(P, l[0], l[1], l[2] - D, k, Q);
      const tmp = P;
      P = Q;
      Q = tmp;
      if (!P.n) return P;
    }
    return P;
  }

  function offset(lines, D) {
    const P = offsetFlat(lines, D), out = new Array(P.n);
    for (let i = 0; i < P.n; i++) out[i] = [P.x[i], P.y[i], P.t[i] < 0 ? null : lines[P.t[i]][3]];
    return out;
  }

  // ---------------------------------------------------------------- whorls: a power diagram

  function boxLines(x0, y0, x1, y1) {
    return [[-1, 0, -x0, ["box", 3]], [1, 0, x1, ["box", 1]], [0, -1, -y0, ["box", 0]], [0, 1, y1, ["box", 2]]];
  }

  // Flat tags for the power diagram: j >= 0 is the bisector with seed j, -1 - s is side s of the box.
  const BOX_TAGS = [["box", 0], ["box", 1], ["box", 2], ["box", 3]];
  const PC = [new Flat(), new Flat()];

  // Each seed's cell: the box, clipped in turn by the power bisector with every other seed. A clip that cuts
  // nothing is skipped: clip() would hand back the same polygon. A cheap test on the cell's bounding box,
  // with a wide margin for rounding, rules most of them out; the rest are checked vertex by vertex with
  // clip()'s own arithmetic.
  function powerCells(seeds, weights, base, cells = []) { // cells: Flats to reuse
    const ns = seeds.length;
    for (let i = 0; i < ns; i++) {
      let P = PC[0], Q = PC[1];
      P.copy(base);
      const px = seeds[i][0], py = seeds[i][1], w = weights[i];
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let v = 0; v < P.n; v++) {
        x0 = Math.min(x0, P.x[v]); x1 = Math.max(x1, P.x[v]);
        y0 = Math.min(y0, P.y[v]); y1 = Math.max(y1, P.y[v]);
      }
      for (let j = 0; j < ns && P.n; j++) {
        if (j === i) continue;
        const qx = seeds[j][0], qy = seeds[j][1], u = weights[j];
        const ax = 2 * (qx - px), ay = 2 * (qy - py);
        const c = (qx * qx + qy * qy) - (px * px + py * py) - u + w;
        const top = (ax > 0 ? ax * x1 : ax * x0) + (ay > 0 ? ay * y1 : ay * y0);
        if (top - c < -1e-6 * (Math.abs(ax) + Math.abs(ay)) - 1e-9 * (Math.abs(c) + 1)) continue;
        const nn = hyp(ax, ay), a = ax / nn, b = ay / nn, cc = c / nn;
        let cuts = false;
        for (let v = 0; v < P.n && !cuts; v++) cuts = a * P.x[v] + b * P.y[v] - cc > 0;
        if (!cuts) continue;
        clipFlat(P, a, b, cc, j, Q);
        const tmp = P;
        P = Q;
        Q = tmp;
        x0 = Infinity; x1 = -Infinity; y0 = Infinity; y1 = -Infinity;
        for (let v = 0; v < P.n; v++) {
          x0 = Math.min(x0, P.x[v]); x1 = Math.max(x1, P.x[v]);
          y0 = Math.min(y0, P.y[v]); y1 = Math.max(y1, P.y[v]);
        }
      }
      if (!cells[i]) cells[i] = new Flat();
      cells[i].copy(P);
    }
    cells.length = ns;
    return cells;
  }

  function areaFlat(c) {
    const x = c.x, y = c.y, n = c.n;
    let s = 0.0;
    for (let i = 0; i < n; i++) {
      const k = i ? i - 1 : n - 1;
      s += x[i] * y[k] - x[k] * y[i];
    }
    return -0.5 * s;
  }

  function centroidFlat(c) {
    const x = c.x, y = c.y, n = c.n;
    let a = 0.0, cx = 0.0, cy = 0.0;
    for (let i = 0; i < n; i++) {
      const k = i ? i - 1 : n - 1;
      const cr = x[k] * y[i] - x[i] * y[k];
      a += cr;
      cx += (x[k] + x[i]) * cr;
      cy += (y[k] + y[i]) * cr;
    }
    return [cx / (3 * a), cy / (3 * a)];
  }

  function boxFlat(box) { // the box, as power_cells starts every cell
    let poly = bigSquare();
    for (const [a, b, c, t] of boxLines(...box)) poly = clip(poly, a, b, c, t);
    const F = new Flat();
    poly.forEach((v, i) => {
      F.x[i] = v[0];
      F.y[i] = v[1];
      F.t[i] = v[2] === null ? -9 : -1 - v[2][1];
    });
    F.n = poly.length;
    return F;
  }

  function corners(poly) {
    const n = poly.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = poly[i ? i - 1 : n - 1], v = poly[i], q = poly[(i + 1) % n];
      const ax = p[0] - v[0], ay = p[1] - v[1], bx = q[0] - v[0], by = q[1] - v[1];
      const la = hyp(ax, ay), lb = hyp(bx, by);
      if (la > 1e-6 && lb > 1e-6) out.push(pmax(-1.0, pmin(1.0, (ax * bx + ay * by) / (la * lb))));
    }
    return out;
  }

  function layout(box, rng, nSmall, eyeAt, eyeR) {
    const [x0, y0, x1, y1] = box;
    const W = x1 - x0, H = y1 - y0;
    const big = [x0 + eyeAt[0] * W, y0 + eyeAt[1] * H];
    const radii = [];
    for (let i = 0; i < nSmall; i++) radii.push(pexp(rng.uniform(LOG_SMALL, LOG_LARGE)));
    const k = Math.sqrt((W * H - Math.PI * (eyeR * eyeR)) / total(radii.map((r) => Math.PI * r * r)));
    let targets = [Math.PI * (eyeR * eyeR)].concat(radii.map((r) => Math.PI * ((r * k) * (r * k))));
    let seeds = [big], tries = 0;
    while (seeds.length < nSmall + 1 && tries < 100000) {
      tries += 1;
      const px = rng.uniform(x0, x1), py = rng.uniform(y0, y1);
      const p = [px, py];
      const r = Math.sqrt(targets[seeds.length] / Math.PI);
      if (dist(p, big) > eyeR + r * 0.6) {
        let ok = true;
        for (let j = 1; j < seeds.length && ok; j++) ok = dist(p, seeds[j]) > r * 0.9;
        if (ok) seeds.push(p);
      }
    }
    targets = targets.slice(0, seeds.length);
    let weights = new Array(seeds.length).fill(0.0);
    const base = boxFlat(box), pool = [];
    for (let it = 0; it < 160; it++) {
      const cells = powerCells(seeds, weights, base, pool);
      for (let i = 0; i < cells.length; i++) {
        const poly = cells[i];
        if (!poly.n) {
          if (i) {
            let m = weights[0];
            for (let j = 1; j < weights.length; j++) if (weights[j] > m) m = weights[j];
            weights[i] = m * 0.5;
          }
          continue;
        }
        seeds[i] = lerp(seeds[i], centroidFlat(poly), i ? 1.0 : 0.15);
        weights[i] += 0.5 * (targets[i] - areaFlat(poly));
      }
      let m = weights[0];
      for (let j = 1; j < weights.length; j++) if (weights[j] < m) m = weights[j];
      weights = weights.map((w) => w - m);
    }
    const cells = powerCells(seeds, weights, base);
    const keep = [];
    cells.forEach((c, i) => { if (c.n && areaFlat(c) > 40) keep.push(i); });
    seeds = keep.map((i) => seeds[i]);
    weights = keep.map((i) => weights[i]);
    return powerCells(seeds, weights, base).map((c) => {
      const out = new Array(c.n);
      for (let v = 0; v < c.n; v++) out[v] = [c.x[v], c.y[v], c.t[v] >= 0 ? ["nb", c.t[v]] : c.t[v] === -9 ? null : BOX_TAGS[-1 - c.t[v]]];
      return out;
    });
  }

  // ---------------------------------------------------------------- rings and cells

  class Ring {
    constructor(outer, inner, mid, width, rng) {
      this.O = outer;
      this.I = inner;
      this.mid = mid;
      this.width = width;
      const M = mid.P;
      const ns = pmax(16, Math.trunc(M / (width / 8)));
      const dt = M / ns;
      const ok = new Int8Array(ns).fill(-1);
      const snap = (t, reach) => {
        const i = pyround(t / dt);
        const D = Math.trunc(reach / dt);
        for (let d = 0; d <= D; d++) {
          for (let s = 0; s < 2; s++) {
            const j = imod(s ? i + d : i - d, ns);
            if (ok[j] < 0) ok[j] = this.square(j * dt) ? 1 : 0;
            if (ok[j]) return j * dt;
          }
        }
        return null;
      };
      const n = pmax(1, pyround(M / width));
      const t0 = rng.random() * M / n;
      let cuts = [];
      for (let q = 0; q < n; q++) {
        const c = snap(t0 + q * M / n, 0.45 * width);
        if (c !== null) cuts.push(c);
      }
      cuts = sortedSet(cuts);
      for (let pass = 0; pass < 2; pass++) {
        const more = [];
        for (let i = 0; i < cuts.length; i++) {
          const t = cuts[i];
          const gap = fmod(cuts[(i + 1) % cuts.length] - t, M) || M;
          const k = pyround(gap / width) - 1;
          if (gap > 1.7 * width) {
            for (let j = 1; j <= k; j++) {
              const c = snap(t + gap * j / (k + 1), 0.3 * width);
              if (c !== null) more.push(c);
            }
          }
        }
        cuts = sortedSet(cuts.concat(more));
        const keep = [];
        for (let i = 0; i < cuts.length; i++) {
          const t = cuts[i];
          if (!keep.length || t - keep[keep.length - 1] > 0.75 * width) keep.push(t);
        }
        if (keep.length > 1 && keep[0] + M - keep[keep.length - 1] < 0.75 * width) keep.pop();
        cuts = keep;
      }
      this.t = cuts.length ? cuts : [t0];
      this.n = this.t.length;
      // cut q: where it meets the inner loop and the outer (arc lengths pi, po; points B, H)
      const nt = this.n;
      this.pi = new Float64Array(nt);
      this.po = new Float64Array(nt);
      this.bx = new Float64Array(nt);
      this.by = new Float64Array(nt);
      this.hx = new Float64Array(nt);
      this.hy = new Float64Array(nt);
      for (let q = 0; q < nt; q++) this.cut(q);
    }

    square(t) { // may a cut go at t: square across a band of the proper width?
      const I = this.I, O = this.O, w = this.width;
      this.mid.atXY(t);
      const Px = this.mid.rx, Py = this.mid.ry;
      const pi = I.nearestXY(Px, Py);
      I.atXY(pi);
      const Bx = I.rx, By = I.ry;
      const po = O.rayXY(Bx, By, Px, Py);
      const Hx = O.rx, Hy = O.ry;
      const L = hyp(Hx - Bx, Hy - By);
      if (!(0.5 * w < L && L < 1.4 * w)) return false;
      const d0 = (Hx - Bx) / L, d1 = (Hy - By) / L;
      for (let side = 0; side < 2; side++) {
        const loop = side ? O : I, s = side ? po : pi;
        const i = loop.edgeAt(fmod(s - 1e-6, loop.P)), k = loop.edgeAt(fmod(s + 1e-6, loop.P));
        if (!(Math.abs(loop.tx[i] * d1 - loop.ty[i] * d0) > COS_SQUARE || Math.abs(loop.tx[k] * d1 - loop.ty[k] * d0) > COS_SQUARE)) return false;
      }
      return true;
    }

    length(q) {
      return fmod(this.t[(q + 1) % this.n] - this.t[q], this.mid.P) || this.mid.P;
    }

    cut(q) {
      this.mid.atXY(this.t[q]);
      const Px = this.mid.rx, Py = this.mid.ry;
      const pi = this.I.nearestXY(Px, Py);
      this.I.atXY(pi);
      const Bx = this.I.rx, By = this.I.ry;
      this.po[q] = this.O.rayXY(Bx, By, Px, Py);
      this.pi[q] = pi;
      this.bx[q] = Bx;
      this.by[q] = By;
      this.hx[q] = this.O.rx;
      this.hy[q] = this.O.ry;
    }

    cellsOn(side, ids) {
      const c = side === 0 ? this.po : this.pi, P = side === 0 ? this.O.P : this.I.P;
      if (this.n === 1) return [[ids[0], c[0], c[0] + P]];
      const out = [];
      for (let q = 0; q < this.n; q++) {
        const p0 = c[q], p1 = c[(q + 1) % this.n];
        out.push([ids[q], p0, p1 >= p0 - 1e-9 ? p1 : p1 + P]);
      }
      return out;
    }
  }

  function sortedSet(xs) { // sorted(set(xs)) for numbers: no -0 or NaN here
    const a = Float64Array.from(xs).sort(), out = [];
    for (let i = 0; i < a.length; i++) if (!i || a[i] !== a[i - 1]) out.push(a[i]);
    return out;
  }

  function tupleLess(a, b) { // Python's a < b for flat tuples of numbers
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i];
    return false;
  }

  // Which cell of a split loop holds position x: the split's intervals sorted by (start mod P, cell), as
  // build.py's circ_overlap keeps them.
  class Locator {
    constructor(L, P) {
      this.full = -1;
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (e[2] - e[1] >= P - 1e-9) {
          this.full = e[0];
          return;
        }
      }
      const idx = [], key = [];
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (fmod(e[2] - e[1], P) > 1e-9) {
          idx.push(e[0]);
          key.push(fmod(e[1], P));
        }
      }
      const n = idx.length, ord = new Array(n);
      for (let i = 0; i < n; i++) ord[i] = i;
      ord.sort((i, j) => key[i] - key[j] || idx[i] - idx[j]);
      this.n = n;
      this.keys = new Float64Array(n);
      this.cells = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        this.keys[i] = key[ord[i]];
        this.cells[i] = idx[ord[i]];
      }
    }

    at(x) {
      if (this.full >= 0) return this.full;
      let i = bisectF(this.keys, x, this.n) - 1;
      if (i < 0) i += this.n;
      return this.cells[i];
    }
  }

  function circOverlap(A, B, P) {
    const la = new Locator(A, P), lb = new Locator(B, P);
    const all = new Float64Array(2 * (A.length + B.length));
    let k = 0;
    for (let i = 0; i < A.length; i++) {
      all[k++] = fmod(A[i][1], P);
      all[k++] = fmod(A[i][2], P);
    }
    for (let i = 0; i < B.length; i++) {
      all[k++] = fmod(B[i][1], P);
      all[k++] = fmod(B[i][2], P);
    }
    all.sort();
    let n = 0; // the set of them, sorted
    for (let i = 0; i < all.length; i++) if (!n || all[i] !== all[n - 1]) all[n++] = all[i];
    const out = [];
    for (let i = 0; i < n; i++) {
      const x = all[i], y = i + 1 < n ? all[i + 1] : all[0] + P;
      if (y - x < 1e-7) continue;
      const m = fmod((x + y) / 2, P);
      const a = la.at(m), b = lb.at(m);
      const last = out[out.length - 1];
      if (last && last[0] === a && last[1] === b && Math.abs(last[3] - x) < 1e-7) last[3] = y;
      else out.push([a, b, x, y]);
    }
    if (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1] &&
      Math.abs(out[out.length - 1][3] - P - out[0][2]) < 1e-7) {
      out[0][2] = out[out.length - 1][2] - P;
      out.pop();
    }
    return out;
  }

  const KINDS = ["ccw", "cw", "in", "out", "x", "e"]; // how a contact crosses: round a ring, in, out, between whorls, in an eye
  const K_CCW = 0, K_CW = 1, K_IN = 2, K_OUT = 3, K_X = 4, K_E = 5;

  // Cells and contacts, column by column. Cell c is (whorl cr[c], ring ck[c] or -1 for the eye, index cq[c])
  // with its centre at (cx[c], cy[c]). Contact k joins cells ca[k] and cb[k]: kind kab[k] going from a to b,
  // kba[k] back; its wall is polyline k of walls, crossed at (crx[k], cry[k]); the passage is cw[k] wide.
  const grown = (a, n) => { // a, in a typed array twice the size
    const b = new a.constructor(n);
    b.set(a);
    return b;
  };

  class Maze {
    constructor() {
      this.ncell = 0;
      this.cr = new Int32Array(1 << 14);
      this.ck = new Int32Array(1 << 14);
      this.cq = new Int32Array(1 << 14);
      this.cx = new Float64Array(1 << 14);
      this.cy = new Float64Array(1 << 14);
      this.nc = 0;
      this.ca = new Int32Array(1 << 16);
      this.cb = new Int32Array(1 << 16);
      this.kab = new Uint8Array(1 << 16);
      this.kba = new Uint8Array(1 << 16);
      this.crx = new Float64Array(1 << 16);
      this.cry = new Float64Array(1 << 16);
      this.cw = new Float64Array(1 << 16);
      this.clen = new Float64Array(1 << 16); // each contact's length
      this.walls = new Polys(1 << 16);
      // the doors, per cell: entries lo[c] .. hi[c] - 1 of nb (the cell beyond), nk (the kind) and nw (the contact)
      this.lo = null;
      this.hi = null;
      this.nb = null;
      this.nk = null;
      this.nw = null;
      this.solid = null; // Uint8Array: cells a pen can't get into
      this.nsolid = 0;
      this.door = null;
    }

    cell(r, k, q, x, y) {
      const c = this.ncell++;
      if (c === this.cr.length) {
        for (const f of ["cr", "ck", "cq", "cx", "cy"]) this[f] = grown(this[f], 2 * c);
      }
      this.cr[c] = r;
      this.ck[c] = k;
      this.cq[c] = q;
      this.cx[c] = x;
      this.cy[c] = y;
      return c;
    }

    // A contact whose wall is the polyline just made in this.walls. It is crossed at (x, y) when that is
    // given, else at the wall's midpoint, worked out as build.py's midpoint() does it.
    link(a, b, kab, kba, width, x, y) {
      const W = this.walls, k = W.n - 1, s = W.start[k], m = W.start[k + 1] - 1 - s, xs = W.xs, ys = W.ys;
      let tot = 0.0;
      for (let i = s; i < s + m; i++) tot += hyp(xs[i + 1] - xs[i], ys[i + 1] - ys[i]);
      if (x === undefined) {
        const half = tot / 2;
        let acc = 0.0, i = s;
        for (; i < s + m; i++) {
          const L = hyp(xs[i + 1] - xs[i], ys[i + 1] - ys[i]);
          if (acc + L >= half) {
            const t = L ? (half - acc) / L : 0;
            x = xs[i] + (xs[i + 1] - xs[i]) * t;
            y = ys[i] + (ys[i + 1] - ys[i]) * t;
            break;
          }
          acc += L;
        }
        if (i === s + m) {
          x = xs[s + m];
          y = ys[s + m];
        }
      }
      const n = this.nc++;
      if (n === this.ca.length) {
        for (const f of ["ca", "cb", "kab", "kba", "crx", "cry", "cw", "clen"]) this[f] = grown(this[f], 2 * n);
      }
      this.ca[n] = a;
      this.cb[n] = b;
      this.kab[n] = kab;
      this.kba[n] = kba;
      this.crx[n] = x;
      this.cry[n] = y;
      this.cw[n] = width;
      this.clen[n] = tot;
    }

    contact(k) { // contact k as build.py keeps it: (a, b, kind_ab, kind_ba, wall, crossing, width)
      return [this.ca[k], this.cb[k], KINDS[this.kab[k]], KINDS[this.kba[k]], this.walls.get(k), [this.crx[k], this.cry[k]], this.cw[k]];
    }

    finalize(frame, hard, goalPt, banned) {
      const nc = this.nc, ncell = this.ncell, { ca, cb } = this;
      if (!this._grid) { // the same every attempt: only `banned` changes
        const tags = new Int32Array(nc + frame.n);
        for (let k = 0; k < tags.length; k++) tags[k] = k < nc ? k : -1;
        const grid = new Walls([this.walls, frame], tags, hard);
        const solid = new Uint8Array(ncell);
        for (let c = 0; c < ncell; c++) if (grid.blocked(this.cx[c], this.cy[c], hard)) solid[c] = 1;
        const pass0 = new Uint8Array(nc);
        for (let k = 0; k < nc; k++) {
          pass0[k] = !solid[ca[k]] && !solid[cb[k]] && !grid.blocked(this.crx[k], this.cry[k], hard, k) ? 1 : 0;
        }
        const len = this.clen.slice(0, nc);
        this._grid = { solid, pass0, len };
      }
      const { pass0, len } = this._grid;
      const solid = this._grid.solid.slice();
      const passable = new Uint8Array(nc);
      for (let k = 0; k < nc; k++) passable[k] = pass0[k] && !banned.has(k) ? 1 : 0;
      const door = new Uint8Array(nc);
      for (let k = 0; k < nc; k++) door[k] = passable[k] && len[k] >= pmax(this.cw[k] * DOOR, DOOR_MM) ? 1 : 0;
      const up = new Int32Array(ncell);
      for (let i = 0; i < ncell; i++) up[i] = i;
      const find = (x) => {
        while (up[x] !== x) {
          up[x] = up[up[x]];
          x = up[x];
        }
        return x;
      };
      for (let k = 0; k < nc; k++) {
        if (door[k]) {
          const rb = find(cb[k]);
          up[find(ca[k])] = rb;
        }
      }
      const extra = [];
      for (let k = 0; k < nc; k++) if (passable[k] && !door[k]) extra.push(k);
      extra.sort((x, y) => len[y] - len[x]);
      for (let i = 0; i < extra.length; i++) {
        const k = extra[i];
        const a = find(ca[k]), b = find(cb[k]);
        if (a !== b) {
          up[a] = b;
          door[k] = 1;
        }
      }
      this.door = door;
      // each cell's doors in contact order, as build.py appends them
      const lo = new Int32Array(ncell + 1);
      for (let k = 0; k < nc; k++) {
        if (door[k]) {
          lo[ca[k] + 1]++;
          lo[cb[k] + 1]++;
        }
      }
      for (let c = 0; c < ncell; c++) lo[c + 1] += lo[c];
      const at = lo.slice(0, ncell), m = lo[ncell];
      const nb = new Int32Array(m), nk = new Uint8Array(m), nw = new Int32Array(m);
      for (let k = 0; k < nc; k++) {
        if (door[k]) {
          let j = at[ca[k]]++;
          nb[j] = cb[k];
          nk[j] = this.kab[k];
          nw[j] = k;
          j = at[cb[k]]++;
          nb[j] = ca[k];
          nk[j] = this.kba[k];
          nw[j] = k;
        }
      }
      const hi = lo.slice(1);
      let goal = -1, gd = 0;
      for (let c = 0; c < ncell; c++) {
        if (solid[c] || this.cr[c] !== 0) continue;
        const d = hyp(goalPt[0] - this.cx[c], goalPt[1] - this.cy[c]);
        if (goal < 0 || d < gd) {
          goal = c;
          gd = d;
        }
      }
      if (goal < 0) throw new Error("min() arg is an empty sequence");
      const seen = new Uint8Array(ncell);
      seen[goal] = 1;
      const q = new Int32Array(ncell);
      q[0] = goal;
      for (let h = 0, t = 1; h < t; h++) {
        const c = q[h];
        for (let j = lo[c]; j < hi[c]; j++) {
          const o = nb[j];
          if (!seen[o]) {
            seen[o] = 1;
            q[t++] = o;
          }
        }
      }
      let ns = 0;
      for (let c = 0; c < ncell; c++) {
        if (!seen[c]) solid[c] = 1;
        if (solid[c]) {
          ns++;
          hi[c] = lo[c];
        }
      }
      this.solid = solid;
      this.nsolid = ns;
      Object.assign(this, { lo, hi, nb, nk, nw });
      return goal;
    }
  }

  function buildEye(maze, r, loop, width) {
    const v = loop.v, n = v.length;
    const spread = (d0, d1) => {
      let mx = v[0][0] * d0 + v[0][1] * d1, mn = mx;
      for (let i = 1; i < n; i++) {
        const x = v[i][0] * d0 + v[i][1] * d1;
        if (x > mx) mx = x;
        if (x < mn) mn = x;
      }
      return mx - mn;
    };
    let best = null;
    for (let e = 0; e < n; e++) {
      const a = v[e], b = v[(e + 1) % n];
      const Le = dist(a, b);
      if (Le > 1e-9) {
        const d0 = (b[0] - a[0]) / Le, d1 = (b[1] - a[1]) / Le;
        const ax = [spread(-d1, d0), d0, d1];
        if (best === null || tupleLess(ax, best)) best = ax;
      }
    }
    const u0 = best[1], u1 = best[2];
    let A = v[0], Ak = A[0] * u0 + A[1] * u1;
    for (let i = 1; i < n; i++) {
      const k = v[i][0] * u0 + v[i][1] * u1;
      if (k < Ak) {
        A = v[i];
        Ak = k;
      }
    }
    const L = spread(u0, u1);
    const along = (p) => (p[0] - A[0]) * u0 + (p[1] - A[1]) * u1;
    const square = (e) => {
      const a = v[e], b = v[(e + 1) % n];
      const Le = dist(a, b);
      return Le > 1e-9 && Math.abs((b[0] - a[0]) * u0 + (b[1] - a[1]) * u1) >= COS_EYE_SQUARE * Le;
    };
    const ns = pmax(1, pyround(L / (1.3 * width)));
    const chords = [];
    for (let i = 1; i < ns; i++) {
      const t = i * L / ns;
      let hits = [];
      for (let e = 0; e < n; e++) {
        const a = v[e], b = v[(e + 1) % n];
        const fa = along(a) - t, fb = along(b) - t;
        if ((fa < 0) !== (fb < 0)) hits.push([loop.cum[e] + fa / (fa - fb) * dist(a, b), e]);
      }
      hits = hits.filter((h) => loop.P > h[0]);
      if (hits.length !== 2) continue;
      const ends = hits.map((h) => loop.at(h[0]));
      let ok = true;
      for (let m = 0; m < 2; m++) {
        const e = hits[m][1], pt = ends[m];
        const a = v[e], b = v[(e + 1) % n];
        ok = square(e) && ok;
        if (dist(pt, a) < width) ok = square(imod(e - 1, n)) && ok;
        if (dist(pt, b) < width) ok = square((e + 1) % n) && ok;
      }
      if (ok && dist(ends[0], ends[1]) >= width && t >= width && (!chords.length || t - chords[chords.length - 1][0] >= width)) {
        chords.push([t, hits.map((h) => h[0]).sort((x, y) => x - y)]);
      }
    }
    if (chords.length && L - chords[chords.length - 1][0] < width) chords.pop();
    const cuts = chords.map((c) => c[0]);
    const verts = v.map((p) => [p[0], p[1], 0]);
    const a0 = A[0] * u0 + A[1] * u1;
    const bounds = [-1.0].concat(cuts, [L + 1.0]);
    const ids = [];
    for (let i = 0; i < cuts.length + 1; i++) {
      const sl = clip(clip(verts, -u0, -u1, -(a0 + bounds[i]), 0), u0, u1, a0 + bounds[i + 1], 0);
      const C = centroid(sl.length ? sl : verts);
      ids.push(maze.cell(r, -1, i, C[0], C[1]));
    }
    if (!cuts.length) return [ids, [[ids[0], 0.0, loop.P]]];
    chords.forEach(([, hits], i) => {
      const A = loop.at(hits[0]), B = loop.at(hits[1]);
      maze.walls.seg(A[0], A[1], B[0], B[1]);
      maze.link(ids[i], ids[i + 1], K_E, K_E, width);
    });
    const marks = [];
    for (const [, hits] of chords) marks.push(...hits);
    marks.sort((x, y) => x - y);
    const split = [];
    for (let k = 0; k < marks.length; k++) {
      const x = marks[k], y = k + 1 < marks.length ? marks[k + 1] : marks[0] + loop.P;
      split.push([ids[bisectRight(cuts, along(loop.at((x + y) / 2)))], x, y]);
    }
    return [ids, split];
  }

  function bevels(poly, D, w) {
    const n = poly.length, out = [];
    for (let i = 0; i < n; i++) {
      const vi = poly[i];
      let p = null, q = null;
      for (let k = 1; k < n; k++) {
        const c = poly[imod(i - k, n)];
        if (dist(c, vi) >= w / 2) {
          p = c;
          break;
        }
      }
      for (let k = 1; k < n; k++) {
        const c = poly[(i + k) % n];
        if (dist(c, vi) >= w / 2) {
          q = c;
          break;
        }
      }
      if (p === null || q === null || (p[0] === q[0] && p[1] === q[1])) continue;
      const ax = p[0] - vi[0], ay = p[1] - vi[1], bx = q[0] - vi[0], by = q[1] - vi[1];
      const la = hyp(ax, ay), lb = hyp(bx, by);
      const cos = pmax(-1.0, pmin(1.0, (ax * bx + ay * by) / (la * lb)));
      if (cos <= COS_SHARP) continue;
      if (cos === 1.0) throw new Error("float division by zero");
      let nx = -(ax / la + bx / lb), ny = -(ay / la + by / lb);
      const L = hyp(nx, ny);
      nx = nx / L;
      ny = ny / L;
      const h = 0.6 * w * Math.sqrt((1.0 + cos) / (1.0 - cos));
      out.push([nx, ny, nx * vi[0] + ny * vi[1] - h + D, ["bevel"], D]);
    }
    return out;
  }

  function buildWhorl(r, poly, profile, rng, maze) {
    let lines = halfplanes(poly).map((h) => h.concat([0.0]));
    const loops = [new Loop(poly)], depth = [0.0];
    while (loops.length < 400) {
      const D = depth[depth.length - 1];
      const w = profile(D);
      let nxt = offset(lines, D + w);
      if (nxt.length) {
        const extra = bevels(nxt, D + w, profile(D + w));
        if (extra.length) {
          lines = lines.concat(extra);
          nxt = offset(lines, D + w);
        }
      }
      if (!nxt.length || !offsetFlat(lines, D + w + profile(D + w) * 0.5).n) break;
      loops.push(new Loop(nxt));
      depth.push(D + w);
    }
    const rings = [];
    for (let k = 0; k < loops.length - 1; k++) {
      const w = depth[k + 1] - depth[k];
      rings.push(new Ring(loops[k], loops[k + 1], new Loop(offset(lines, depth[k] + w / 2)), w, rng));
    }
    const ids = [];
    for (let k = 0; k < rings.length; k++) {
      const ring = rings[k], row = [];
      for (let q = 0; q < ring.n; q++) {
        ring.mid.atXY(ring.t[q] + ring.length(q) / 2);
        row.push(maze.cell(r, k, q, ring.mid.rx, ring.mid.ry));
      }
      ids.push(row);
      for (let q = 0; q < (ring.n > 1 ? ring.n : 0); q++) {
        maze.walls.seg(ring.bx[q], ring.by[q], ring.hx[q], ring.hy[q]);
        ring.mid.atXY(ring.t[q]);
        maze.link(row[q ? q - 1 : ring.n - 1], row[q], K_CCW, K_CW, ring.width, ring.mid.rx, ring.mid.ry);
      }
    }
    const eyeW = rings.length ? rings[rings.length - 1].width : profile(0);
    const [eyeIds, eyeSplit] = buildEye(maze, r, loops[loops.length - 1], eyeW);
    for (let k = 0; k < rings.length; k++) {
      const ring = rings[k];
      const inside = k + 1 < rings.length ? rings[k + 1].cellsOn(0, ids[k + 1]) : eyeSplit;
      const ov = circOverlap(ring.cellsOn(1, ids[k]), inside, ring.I.P);
      for (let i = 0; i < ov.length; i++) {
        ring.I.spanInto(ov[i][2], ov[i][3], maze.walls);
        maze.link(ov[i][0], ov[i][1], K_IN, K_OUT, ring.width);
      }
    }
    const edge = rings.length ? rings[0].cellsOn(0, ids[0]) : eyeSplit;
    return { loops, rings, eye: eyeIds, edge, width: rings.length ? rings[0].width : eyeW };
  }

  function edgeCells(R, e) {
    const L0 = R.loops[0];
    const c0 = L0.cum[e], c1 = e + 1 < L0.cum.length ? L0.cum[e + 1] : L0.P;
    const out = [], E = R.edge, P = L0.P;
    for (let i = 0; i < E.length; i++) {
      const c = E[i][0], p0 = E[i][1], p1 = E[i][2];
      for (let s = 0; s < 3; s++) {
        const off = s === 0 ? 0 : s === 1 ? P : -P;
        const a = pmax(p0 + off, c0), b = pmin(p1 + off, c1);
        if (b - a > 1e-7) out.push([c, a, b]);
      }
    }
    return out;
  }

  function linkWhorls(maze, regs) {
    const frame = [];
    for (let r = 0; r < regs.length; r++) {
      const R = regs[r], L0 = R.loops[0], tags = L0.tags;
      for (let e = 0; e < tags.length; e++) {
        const t = tags[e];
        const mine = edgeCells(R, e);
        if (t[0] === "box") {
          for (let i = 0; i < mine.length; i++) frame.push([r, mine[i][0], mine[i][1], mine[i][2], t[1]]);
          continue;
        }
        const j = t[1];
        if (j < r) continue;
        const S = L0.v[e], E = L0.v[(e + 1) % L0.v.length];
        const u0 = (E[0] - S[0]) / dist(S, E), u1 = (E[1] - S[1]) / dist(S, E);
        const Lj = regs[j].loops[0];
        const ej = Lj.tags.findIndex((tg) => tg && tg[0] === "nb" && tg[1] === r);
        if (ej < 0) throw new Error("tuple.index(x): x not in tuple");
        const th = edgeCells(regs[j], ej), nt = th.length; // theirs: cell, and its span along this edge
        const tc = new Int32Array(nt), t0 = new Float64Array(nt), t1 = new Float64Array(nt);
        for (let i = 0; i < nt; i++) {
          Lj.atXY(th[i][1]);
          const x = (Lj.rx - S[0]) * u0 + (Lj.ry - S[1]) * u1;
          Lj.atXY(th[i][2]);
          const y = (Lj.rx - S[0]) * u0 + (Lj.ry - S[1]) * u1;
          tc[i] = th[i][0];
          t0[i] = pmin(x, y);
          t1[i] = pmax(x, y);
        }
        const width = pmin(R.width, regs[j].width);
        for (let i = 0; i < mine.length; i++) {
          L0.atXY(mine[i][1]);
          const a0 = (L0.rx - S[0]) * u0 + (L0.ry - S[1]) * u1;
          L0.atXY(mine[i][2]);
          const a1 = (L0.rx - S[0]) * u0 + (L0.ry - S[1]) * u1;
          for (let m = 0; m < nt; m++) {
            const lo = pmax(a0, t0[m]), hi = pmin(a1, t1[m]);
            if (hi - lo > 1e-6) {
              maze.walls.seg(S[0] + u0 * lo, S[1] + u1 * lo, S[0] + u0 * hi, S[1] + u1 * hi);
              maze.link(mine[i][0], tc[m], K_X, K_X, width);
            }
          }
        }
      }
    }
    return frame;
  }

  // ---------------------------------------------------------------- carving and solving

  function carve(maze, regs, root, rng, style) {
    const n = maze.ncell, { lo, hi, nb, nk, nw } = maze;
    const seen = new Uint8Array(n);
    seen[root] = 1;
    const opened = new Uint8Array(maze.nc);
    let size = 0;
    const stack = [root];
    const oo = [], ow = [], wts = [], cum = [];
    while (stack.length) {
      const c = stack[stack.length - 1];
      const r = maze.cr[c], k = maze.ck[c];
      const [hand, arms] = style[r];
      const nring = k >= 0 ? regs[r].rings[k].n : 8;
      let m = 0;
      for (let j = lo[c]; j < hi[c]; j++) {
        const o = nb[j];
        if (seen[o]) continue;
        const kind = nk[j];
        let wt;
        if (kind === K_CCW || kind === K_CW) wt = (kind === K_CCW) === (hand > 0) ? 1.0 : 0.12;
        else if (kind === K_IN || kind === K_OUT || kind === K_E) wt = arms / nring;
        else wt = 0.03;
        oo[m] = o;
        ow[m] = nw[j];
        wts[m] = wt;
        m++;
      }
      if (!m) {
        stack.pop();
        continue;
      }
      // rng.choices(opts, weights)[0]
      let acc = 0;
      for (let i = 0; i < m; i++) cum[i] = acc = i ? acc + wts[i] : wts[i];
      const tot = cum[m - 1] + 0.0;
      const i = bisectRight(cum, rng.random() * tot, 0, m - 1);
      const o = oo[i], w = ow[i];
      seen[o] = 1;
      if (!opened[w]) size++;
      opened[w] = 1;
      stack.push(o);
    }
    opened.size = size;
    return opened;
  }

  function solve(maze, opened, start, goal) {
    const N = maze.ncell, n = N - maze.nsolid, { lo, hi, nb, nw } = maze;
    const prev = new Int32Array(N).fill(-2);
    prev[start] = -1;
    const q = new Int32Array(N);
    q[0] = start;
    for (let h = 0, t = 1; h < t; h++) {
      const c = q[h];
      for (let j = lo[c]; j < hi[c]; j++) {
        const o = nb[j];
        if (opened[nw[j]] && prev[o] === -2) {
          prev[o] = c;
          q[t++] = o;
        }
      }
    }
    let reached = 0;
    for (let c = 0; c < N; c++) if (prev[c] !== -2) reached++;
    if (reached !== n) throw new Error(`${n - reached} cells can't be reached`);
    if (opened.size !== n - 1) throw new Error(`${opened.size - n + 1} loops: more than one solution`);
    const path = [goal];
    while (path[path.length - 1] !== start) path.push(prev[path[path.length - 1]]);
    return [path.reverse(), prev];
  }

  // ---------------------------------------------------------------- the red line

  function door(maze, opened, a, c) {
    for (let j = maze.lo[a]; j < maze.hi[a]; j++) if (maze.nb[j] === c && opened[maze.nw[j]]) return maze.nw[j];
    throw new Error("StopIteration");
  }

  function along(ring, q, a, b, cutA, cutB) {
    const mid = ring.mid, P = mid.P;
    let sa = mid.nearest(a), sb = mid.nearest(b), fwd;
    if (ring.n === 1) {
      const d = fmod(sb - sa, P);
      fwd = d <= P - d;
    } else {
      const t0 = ring.t[q], L = ring.length(q);
      const m = pmin(ring.width / 2, L / 2);
      const inside = (s, cut) => {
        let u = fmod(s - t0, P);
        if (u > L) u = u - L < P - u ? L : 0.0;
        return cut ? u : pmin(pmax(u, m), L - m);
      };
      const ua = inside(sa, cutA), ub = inside(sb, cutB);
      fwd = ub >= ua;
      sa = t0 + ua;
      sb = t0 + ub;
    }
    return fwd ? mid.span(sa, sb) : mid.span(sb, sa).reverse();
  }

  function inward(d, toward, wall, depth) {
    const ex = wall[1][0] - wall[0][0], ey = wall[1][1] - wall[0][1];
    const L = hyp(ex, ey);
    if (L < 1e-9) return null;
    let nx = -ey / L, ny = ex / L;
    let s = (toward[0] - d[0]) * nx + (toward[1] - d[1]) * ny;
    if (s < 0) {
      nx = -nx;
      ny = -ny;
      s = -s;
    }
    const k = pmin(depth, s);
    return [d[0] + nx * k, d[1] + ny * k];
  }

  function route(maze, regs, path, opened, entry, goal, step = 0.2) {
    const pts = [entry], own = [0];
    const last = path.length - 1;
    const ways = [-1]; // the contact each step goes through
    for (let i = 0; i < last; i++) ways.push(door(maze, opened, path[i], path[i + 1]));
    ways.push(-1);
    const W = maze.walls;
    for (let i = 0; i <= last; i++) {
      const c = path[i];
      const r = maze.cr[c], k = maze.ck[c], q = maze.cq[c];
      const dIn = i === 0 ? entry : [maze.crx[ways[i]], maze.cry[ways[i]]];
      const dOut = i === last ? goal : [maze.crx[ways[i + 1]], maze.cry[ways[i + 1]]];
      let inner;
      if (k >= 0) {
        const cut = (w) => w >= 0 && (maze.kab[w] === K_CCW || maze.kab[w] === K_CW);
        inner = along(regs[r].rings[k], q, dIn, dOut, cut(ways[i]), cut(ways[i + 1]));
      } else {
        const C = [maze.cx[c], maze.cy[c]], L0 = regs[r].loops[0];
        inner = [C];
        for (let s = 0; s < 2; s++) {
          const w = s ? ways[i + 1] : ways[i], d = s ? dOut : dIn, front = !s;
          if (w < 0 && i > 0) continue;
          let wall, depth;
          if (w < 0) {
            const tg = L0.tangent(L0.nearest(entry)), tx = tg[0], ty = tg[1];
            wall = [entry, [entry[0] + tx, entry[1] + ty]];
            depth = regs[r].width / 2;
          } else {
            const s0 = W.start[w], s1 = W.start[w + 1] - 1;
            wall = [[W.xs[s0], W.ys[s0]], [W.xs[s1], W.ys[s1]]];
            depth = maze.cw[w] / 2;
          }
          const P = inward(d, C, wall, depth);
          if (P !== null) {
            if (front) inner.unshift(P);
            else inner.push(P);
          }
        }
      }
      inner.push(dOut);
      for (let j = 0; j < inner.length; j++) {
        const p = inner[j];
        if (dist(p, pts[pts.length - 1]) > 1e-6) {
          pts.push(p);
          own.push(i);
        }
      }
    }
    const np = pts.length, cnt = new Int32Array(np); // points every `step` mm: how many on each leg, then them
    let total = 1;
    for (let i = 0; i < np - 1; i++) {
      cnt[i] = pmax(1, Math.ceil(dist(pts[i], pts[i + 1]) / step));
      total += cnt[i];
    }
    const xs = new Float64Array(total), ys = new Float64Array(total), owner = new Int32Array(total);
    let k = 0;
    for (let i = 0; i < np - 1; i++) {
      const p = pts[i], q = pts[i + 1], n = cnt[i];
      for (let j = 0; j < n; j++) {
        const t = j / n;
        xs[k] = p[0] + (q[0] - p[0]) * t;
        ys[k] = p[1] + (q[1] - p[1]) * t;
        owner[k++] = own[i + 1];
      }
    }
    xs[k] = pts[np - 1][0];
    ys[k] = pts[np - 1][1];
    owner[k] = own[own.length - 1];
    return [xs, ys, owner];
  }

  function box(xs, k, out) { // a k-wide moving average of xs into out, the ends held
    const n = xs.length, h = Math.floor(k / 2), last = xs[n - 1], first = xs[0];
    let s = 0.0;
    for (let j = -h; j <= h; j++) s += xs[Math.min(Math.max(j, 0), n - 1)];
    out[0] = s / k;
    // the same sums as s += xs[min(i + h, n - 1)]; s -= xs[max(i - h - 1, 0)], with the clamps worked out
    const a = Math.min(h + 1, n), b = Math.max(n - h, a);
    let i = 1;
    for (; i < a; i++) {
      s += xs[Math.min(i + h, n - 1)];
      s -= first;
      out[i] = s / k;
    }
    for (; i < b; i++) {
      s += xs[i + h];
      s -= xs[i - h - 1];
      out[i] = s / k;
    }
    for (; i < n; i++) {
      s += last;
      s -= xs[Math.max(i - h - 1, 0)];
      out[i] = s / k;
    }
    return out;
  }

  // One round of relax(): move the points listed in todo (all of them when todo is null) by their alpha,
  // and say which now come within `need` of a wall. Hot loops live in small functions like this one so
  // V8 optimises them whole, rather than mid-loop in a function that runs once per maze.
  function relaxRound(px, py, xs, ys, alpha, ox, oy, bad, todo, m, walls, need) {
    for (let t = 0; t < m; t++) {
      const i = todo === null ? t : todo[t];
      const a = alpha[i];
      ox[i] = px[i] + (xs[i] - px[i]) * a;
      oy[i] = py[i] + (ys[i] - py[i]) * a;
      bad[i] = walls.blocked(ox[i], oy[i], need) ? 1 : 0;
    }
  }

  function hitsNear(bad, n, k, hit) { // every point within k + 3 of a bad one, in order; returns how many
    let nh = 0, end = 0;
    for (let i = 0; i < n; i++) {
      if (!bad[i]) continue;
      const hi = Math.min(n, i + k + 4);
      for (let j = Math.max(i - k - 3, end, 0); j < hi; j++) hit[nh++] = j;
      if (hi > end) end = hi;
    }
    return nh;
  }

  function smooth(xs, k, out, tmp) { // three passes of a k-wide moving average, into out
    box(xs, k, out);
    box(out, k, tmp);
    return box(tmp, k, out);
  }

  function relax(rx, ry, walls, need) {
    const n = rx.length;
    let px = rx, py = ry;
    const bad = new Uint8Array(n), hitA = new Int32Array(n), hitB = new Int32Array(n);
    const xs = new Float64Array(n), ys = new Float64Array(n), tmp = new Float64Array(n), alpha = new Float64Array(n);
    for (const k of [5, 11, 21]) {
      smooth(rx, k, xs, tmp);
      smooth(ry, k, ys, tmp);
      xs[0] = rx[0];
      ys[0] = ry[0];
      xs[n - 1] = rx[n - 1];
      ys[n - 1] = ry[n - 1];
      alpha.fill(1.0);
      const ox = new Float64Array(n), oy = new Float64Array(n);
      let todo = null, m = n, hit = hitA, broke = false;
      for (let round = 0; round < 8; round++) {
        relaxRound(px, py, xs, ys, alpha, ox, oy, bad, todo, m, walls, need);
        const nh = hitsNear(bad, n, k, hit);
        if (!nh) {
          broke = true;
          break;
        }
        for (let t = 0; t < nh; t++) alpha[hit[t]] *= 0.5;
        todo = hit;
        m = nh;
        hit = hit === hitA ? hitB : hitA;
      }
      if (!broke) { // let off for good: the last points still too close stay where they were
        for (let t = 0; t < m; t++) {
          const i = todo[t];
          ox[i] = px[i];
          oy[i] = py[i];
        }
      }
      px = ox;
      py = oy;
    }
    return [px, py];
  }

  function nudge(rx, ry, owner, walls, need, rounds = 4) {
    const nr = rx.length, cnt = new Int32Array(nr);
    let total = 1;
    for (let i = 0; i < nr - 1; i++) {
      cnt[i] = pmax(1, Math.ceil(hyp(rx[i + 1] - rx[i], ry[i + 1] - ry[i]) / 0.25));
      total += cnt[i];
    }
    const xs = new Float64Array(total), ys = new Float64Array(total), own = new Int32Array(total);
    let k = 0;
    for (let i = 0; i < nr - 1; i++) {
      const n = cnt[i];
      for (let t = 0; t < n; t++) {
        const f = t / n;
        xs[k] = rx[i] + (rx[i + 1] - rx[i]) * f;
        ys[k] = ry[i] + (ry[i + 1] - ry[i]) * f;
        own[k++] = owner[i];
      }
    }
    xs[k] = rx[nr - 1];
    ys[k] = ry[nr - 1];
    own[k] = owner[owner.length - 1];
    let close = Infinity;
    let todo = null;
    for (let round = 0; round < rounds + 1; round++) {
      const moved = [];
      const m = todo ? todo.length : xs.length - 2;
      for (let t = 0; t < m; t++) {
        const i = todo ? todo[t] : t + 1;
        const px = xs[i], py = ys[i];
        if (!walls.nearest(px, py, need)) continue;
        const d = walls.bd;
        if (d <= 1e-6) {
          if (i < close) close = i;
        } else if (round < rounds) {
          const k = (need - d + 0.02) / d;
          xs[i] = px + (px - walls.bcx) * k;
          ys[i] = py + (py - walls.bcy) * k;
          moved.push(i);
        } else if (i < close) close = i;
      }
      if (!moved.length) break;
      todo = moved;
    }
    return [xs, ys, own, close < Infinity ? own[close] : null];
  }

  function simplifyXY(xs, ys, tol, n = xs.length) { // build.py's simplify(), on the first n points of two columns
    const out = [[xs[0], ys[0]]];
    let ax = xs[0], ay = ys[0];
    for (let i = 1; i < n - 1; i++) {
      const bx = xs[i], by = ys[i], cx = xs[i + 1], cy = ys[i + 1];
      const cr = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(cr) / (hyp(cx - ax, cy - ay) + 1e-12) > tol) {
        out.push([bx, by]);
        ax = bx;
        ay = by;
      }
    }
    out.push([xs[n - 1], ys[n - 1]]);
    return out;
  }

  // ---------------------------------------------------------------- walls, for asking what lies near a point

  // Wall segments filed under every 1 mm square their bounding box touches. The squares only choose which
  // segments to measure, so every answer is exact: the same as build.py's Walls.
  // The walls a line must keep clear of, as segments filed in a grid of 1 mm squares. Segment s keeps its
  // bounding box and its start and direction together in S[8s .. 8s + 7], so a test reads one cache line.
  class Walls {
    // reach: the largest radius most queries ask about. Each segment is also filed under every square within
    // reach of its bounding box, so a query that asks no further reads one square.
    constructor(parts, tags, reach = 0) { // parts: Polys, one after another; tags: one per polyline, or none
      let ns = 0;
      for (const P of parts) for (let k = 0; k < P.n; k++) ns += Math.max(0, P.start[k + 1] - P.start[k] - 1);
      this.ns = ns;
      this.S = new Float64Array(8 * ns); // x0, x1, y0, y1, ax, ay, dx, dy
      this.L2 = new Float64Array(ns);
      this.bx = new Float64Array(ns);
      this.by = new Float64Array(ns);
      this.tg = new Int32Array(ns);
      this.stamp = null;
      this.qid = 0;
      this.cand = new Int32Array(1024);
      this.ca = -1;
      this.cb = -1;
      this.ch = -1;
      this.ck = -1;
      this.cn = 0;
      this.bd = 0;
      this.bcx = 0;
      this.bcy = 0;
      this.bs = -1;
      this.gx0 = 0;
      this.gy0 = 0;
      this.nx = 0;
      this.ny = 0;
      this.start = null;
      this.list = null;
      this.R = -1;
      this.rx0 = 0;
      this.ry0 = 0;
      this.rnx = 0;
      this.rny = 0;
      this.rstart = null;
      this.rlist = null;
      this.fill(parts, tags);
      if (reach > 0) this.reach(reach); // the plain grid waits until a query needs it
    }

    fill(parts, tags) {
      const { S, L2, bx, by, tg } = this;
      let s = 0, g = 0;
      for (const P of parts) {
        const xs = P.xs, ys = P.ys, st = P.start;
        for (let k = 0; k < P.n; k++, g++) {
          const t = tags && tags.length ? tags[g] : -1;
          for (let i = st[k], e = st[k + 1] - 1; i < e; i++) {
            const pa = xs[i], pb = ys[i], qa = xs[i + 1], qb = ys[i + 1];
            const ux = qa - pa, uy = qb - pb, o = 8 * s;
            S[o] = pa < qa ? pa : qa;
            S[o + 1] = pa < qa ? qa : pa;
            S[o + 2] = pb < qb ? pb : qb;
            S[o + 3] = pb < qb ? qb : pb;
            S[o + 4] = pa;
            S[o + 5] = pb;
            S[o + 6] = ux;
            S[o + 7] = uy;
            L2[s] = ux * ux + uy * uy;
            bx[s] = qa;
            by[s] = qb;
            tg[s] = t;
            s++;
          }
        }
      }
    }

    bounds(e) { // the squares the segments' boxes, grown by e, cover: [gx0, gy0, nx, ny]
      const { S, ns } = this;
      let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
      for (let o = 0; o < 8 * ns; o += 8) {
        if (S[o] < X0) X0 = S[o];
        if (S[o + 1] > X1) X1 = S[o + 1];
        if (S[o + 2] < Y0) Y0 = S[o + 2];
        if (S[o + 3] > Y1) Y1 = S[o + 3];
      }
      const gx0 = Math.floor(X0 - e), gy0 = Math.floor(Y0 - e);
      return [gx0, gy0, Math.floor(X1 + e) - gx0 + 1, Math.floor(Y1 + e) - gy0 + 1];
    }

    index(e, gx0, gy0, nx, ny) { // each segment under every square its box, grown by e, touches: [start, list]
      const { S, ns } = this;
      const start = new Int32Array(nx * ny + 1);
      for (let s = 0, o = 0; s < ns; s++, o += 8) {
        const ga = Math.floor(S[o] - e) - gx0, gb = Math.floor(S[o + 1] + e) - gx0;
        const ha = Math.floor(S[o + 2] - e) - gy0, hb = Math.floor(S[o + 3] + e) - gy0;
        for (let gx = ga; gx <= gb; gx++) for (let gy = ha; gy <= hb; gy++) start[gx * ny + gy + 1]++;
      }
      for (let c = 0; c < nx * ny; c++) start[c + 1] += start[c];
      const at = start.slice(0, nx * ny), list = new Int32Array(start[nx * ny]);
      for (let s = 0, o = 0; s < ns; s++, o += 8) {
        const ga = Math.floor(S[o] - e) - gx0, gb = Math.floor(S[o + 1] + e) - gx0;
        const ha = Math.floor(S[o + 2] - e) - gy0, hb = Math.floor(S[o + 3] + e) - gy0;
        for (let gx = ga; gx <= gb; gx++) for (let gy = ha; gy <= hb; gy++) list[at[gx * ny + gy]++] = s;
      }
      return [start, list];
    }

    file() { // the plain grid: each segment under the squares its own box touches
      if (!this.ns) {
        this.start = new Int32Array(1);
        return;
      }
      [this.gx0, this.gy0, this.nx, this.ny] = this.bounds(0);
      [this.start, this.list] = this.index(0, this.gx0, this.gy0, this.nx, this.ny);
      this.stamp = new Int32Array(this.ns);
    }

    reach(R) {
      if (!this.ns) return;
      const e = R + 1e-6;
      [this.rx0, this.ry0, this.rnx, this.rny] = this.bounds(e);
      [this.rstart, this.rlist] = this.index(e, this.rx0, this.ry0, this.rnx, this.rny);
      this.R = R;
    }

    // The segments filed in plain squares ga..gb x ha..hb, each once, into this.cand. Queries come in runs
    // along a path and a run mostly asks about the same squares, so the last set is kept.
    gather(ga, gb, ha, hb) {
      if (ga === this.ca && gb === this.cb && ha === this.ch && hb === this.ck) return this.cn;
      const { start, list, ny, stamp } = this;
      let cand = this.cand, n = 0;
      const id = ++this.qid;
      for (let gx = ga; gx <= gb; gx++) {
        for (let gy = ha; gy <= hb; gy++) {
          const c = gx * ny + gy;
          for (let m = start[c], e = start[c + 1]; m < e; m++) {
            const s = list[m];
            if (stamp[s] === id) continue;
            stamp[s] = id;
            if (n === cand.length) {
              const more = new Int32Array(2 * n);
              more.set(cand);
              cand = this.cand = more;
            }
            cand[n++] = s;
          }
        }
      }
      this.ca = ga;
      this.cb = gb;
      this.ch = ha;
      this.ck = hb;
      this.cn = n;
      return n;
    }

    // Past reach: the segments of every plain square the disc of radius r round (px, py) covers, in
    // this.cand; how many, or -1 for none.
    wide(px, py, r) {
      if (this.start === null) this.file();
      if (!this.ns) return -1;
      let ga = Math.floor(px - r - 1e-6) - this.gx0, gb = Math.floor(px + r + 1e-6) - this.gx0;
      let ha = Math.floor(py - r - 1e-6) - this.gy0, hb = Math.floor(py + r + 1e-6) - this.gy0;
      if (ga < 0) ga = 0;
      if (gb > this.nx - 1) gb = this.nx - 1;
      if (ha < 0) ha = 0;
      if (hb > this.ny - 1) hb = this.ny - 1;
      if (ga > gb || ha > hb) return -1;
      return this.gather(ga, gb, ha, hb);
    }

    // Does any wall but the one tagged skip come closer than r to (px, py)? A segment whose bounding box is
    // more than r away can't, whatever the rounding, so only the others are measured.
    blocked(px, py, r, skip = -2) {
      let lst, lo, hi;
      if (r <= this.R) {
        const gx = Math.floor(px) - this.rx0, gy = Math.floor(py) - this.ry0;
        if (gx < 0 || gy < 0 || gx >= this.rnx || gy >= this.rny) return false;
        const c = gx * this.rny + gy;
        lst = this.rlist;
        lo = this.rstart[c];
        hi = this.rstart[c + 1];
      } else {
        hi = this.wide(px, py, r);
        if (hi < 0) return false;
        lst = this.cand;
        lo = 0;
      }
      const S = this.S, rr = r + 1e-9;
      for (let m = lo; m < hi; m++) {
        const s = lst[m], o = s << 3;
        if (px < S[o] - rr || px > S[o + 1] + rr || py < S[o + 2] - rr || py > S[o + 3] + rr) continue;
        if (this.tg[s] === skip) continue;
        const ax = S[o + 4], ay = S[o + 5], ux = S[o + 6], uy = S[o + 7], l2 = this.L2[s];
        let t = 0;
        if (l2 !== 0) {
          const v = ((px - ax) * ux + (py - ay) * uy) / l2;
          const w = v < 1 ? v : 1;
          t = w > 0 ? w : 0;
        }
        const ex = ax + t * ux - px, ey = ay + t * uy - py;
        if (Math.sqrt(ex * ex + ey * ey) < r) return true;
      }
      return false;
    }

    // The nearest wall closer than r: sets bd (distance), bcx, bcy (nearest point), bs (segment); ties go
    // to the segment filed first.
    nearest(px, py, r) {
      this.bs = -1;
      let lst, lo, hi;
      if (r <= this.R) {
        const gx = Math.floor(px) - this.rx0, gy = Math.floor(py) - this.ry0;
        if (gx < 0 || gy < 0 || gx >= this.rnx || gy >= this.rny) return false;
        const c = gx * this.rny + gy;
        lst = this.rlist;
        lo = this.rstart[c];
        hi = this.rstart[c + 1];
      } else {
        hi = this.wide(px, py, r);
        if (hi < 0) return false;
        lst = this.cand;
        lo = 0;
      }
      const S = this.S, rr = r + 1e-9;
      let bs = -1, bd = 0, bcx = 0, bcy = 0;
      for (let m = lo; m < hi; m++) {
        const s = lst[m], o = s << 3;
        if (px < S[o] - rr || px > S[o + 1] + rr || py < S[o + 2] - rr || py > S[o + 3] + rr) continue;
        const ax = S[o + 4], ay = S[o + 5], ux = S[o + 6], uy = S[o + 7], l2 = this.L2[s];
        let t = 0;
        if (l2 !== 0) {
          const v = ((px - ax) * ux + (py - ay) * uy) / l2;
          const w = v < 1 ? v : 1;
          t = w > 0 ? w : 0;
        }
        const cx = ax + t * ux, cy = ay + t * uy;
        const ex = cx - px, ey = cy - py;
        const d = Math.sqrt(ex * ex + ey * ey);
        if (d < r && (bs < 0 || d < bd || (d === bd && s < bs))) {
          bs = s;
          bd = d;
          bcx = cx;
          bcy = cy;
        }
      }
      this.bs = bs;
      this.bd = bd;
      this.bcx = bcx;
      this.bcy = bcy;
      return bs >= 0;
    }

    // How many walls the segment from (px, py) to (qx, qy) crosses. A wall that crosses it is filed under a
    // square its box shares with the segment's, in either index; each is counted once.
    crossings(px, py, qx, qy) {
      if (!this.ns) return 0;
      const reach = this.R > 0;
      if (!reach && this.start === null) this.file();
      if (this.stamp === null) this.stamp = new Int32Array(this.ns);
      const { S, bx, by, stamp } = this;
      const start = reach ? this.rstart : this.start, list = reach ? this.rlist : this.list;
      const ny = reach ? this.rny : this.ny, nx = reach ? this.rnx : this.nx;
      const gx0 = reach ? this.rx0 : this.gx0, gy0 = reach ? this.ry0 : this.gy0;
      const id = ++this.qid;
      this.ca = -1; // gather's stamps are reused here
      let ga = Math.floor(Math.min(px, qx)) - gx0, gb = Math.floor(Math.max(px, qx)) - gx0;
      let ha = Math.floor(Math.min(py, qy)) - gy0, hb = Math.floor(Math.max(py, qy)) - gy0;
      if (ga < 0) ga = 0;
      if (gb > nx - 1) gb = nx - 1;
      if (ha < 0) ha = 0;
      if (hb > ny - 1) hb = ny - 1;
      let hits = 0;
      for (let gx = ga; gx <= gb; gx++) {
        for (let gy = ha; gy <= hb; gy++) {
          const c = gx * ny + gy;
          for (let m = start[c], e = start[c + 1]; m < e; m++) {
            const s = list[m];
            if (stamp[s] === id) continue;
            const a0 = S[8 * s + 4], a1 = S[8 * s + 5], b0 = bx[s], b1 = by[s];
            const d1 = (qx - px) * (a1 - py) - (qy - py) * (a0 - px);
            const d2 = (qx - px) * (b1 - py) - (qy - py) * (b0 - px);
            const d3 = (b0 - a0) * (py - a1) - (b1 - a1) * (px - a0);
            const d4 = (b0 - a0) * (qy - a1) - (b1 - a1) * (qx - a0);
            if (d1 * d2 < 0 && d3 * d4 < 0) {
              stamp[s] = id;
              hits++;
            }
          }
        }
      }
      return hits;
    }
  }

  // The smallest gap between the red line (its points and the midpoints between them) and any wall, and how many
  // walls it crosses. build.py narrows its search as the gap shrinks, but the gap it ends with is just the
  // smallest distance there is, if under 9 mm, whatever order it was found in. So when one comes within the
  // index's reach it is found square by square, and only otherwise the slow way.
  function checkRed(red, walls) {
    let hits = 0;
    for (let i = 0; i < red.length - 1; i++) hits += walls.crossings(red[i][0], red[i][1], red[i + 1][0], red[i + 1][1]);
    let gap = walls.R > 0 ? walls.R : 0;
    if (gap > 0) {
      let found = false;
      for (let i = 0; i < red.length - 1; i++) {
        const p = red[i], q = red[i + 1];
        if (walls.nearest(p[0], p[1], gap)) {
          gap = walls.bd;
          found = true;
        }
        const mx = p[0] + (q[0] - p[0]) * 0.5, my = p[1] + (q[1] - p[1]) * 0.5; // lerp(p, q, 0.5)
        if (walls.nearest(mx, my, gap)) {
          gap = walls.bd;
          found = true;
        }
      }
      if (found) return [gap, hits];
    }
    gap = 9.0;
    for (let i = 0; i < red.length - 1; i++) {
      const p = red[i], q = red[i + 1];
      if (walls.nearest(p[0], p[1], gap)) gap = walls.bd;
      const mx = p[0] + (q[0] - p[0]) * 0.5, my = p[1] + (q[1] - p[1]) * 0.5;
      if (walls.nearest(mx, my, gap)) gap = walls.bd;
    }
    return [gap, hits];
  }

  // ---------------------------------------------------------------- strokes

  // Chain wall pieces that meet end to end into as few strokes as possible, going straight on where it can.
  // Ends are matched on a 0.004 mm grid; the grid points are numbered in the order build.py's dict meets them.
  function join(W, snap = 0.004) {
    const np = W.n, xs = W.xs, ys = W.ys, st = W.start;
    const n0 = new Int32Array(np), n1 = new Int32Array(np);
    let size = 16;
    while (size < 4 * np) size *= 2;
    const kx = new Float64Array(size), ky = new Float64Array(size), kv = new Int32Array(size).fill(-1);
    const node = (px, py) => {
      const x = pyround(px / snap), y = pyround(py / snap);
      let h = (Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca77)) & (size - 1);
      while (kv[h] >= 0) {
        if (kx[h] === x && ky[h] === y) return kv[h];
        h = (h + 1) & (size - 1);
      }
      kx[h] = x;
      ky[h] = y;
      kv[h] = nn++;
      return kv[h];
    };
    let nn = 0;
    for (let i = 0; i < np; i++) {
      n0[i] = node(xs[st[i]], ys[st[i]]);
      n1[i] = node(xs[st[i + 1] - 1], ys[st[i + 1] - 1]);
    }
    // the polylines at each node, lst[head[v] .. head[v + 1]), in the order build.py appends them
    const head = new Int32Array(nn + 1), lst = new Int32Array(2 * np);
    for (let i = 0; i < np; i++) {
      head[n0[i] + 1]++;
      head[n1[i] + 1]++;
    }
    for (let v = 0; v < nn; v++) head[v + 1] += head[v];
    const fill = head.slice(0, nn);
    for (let i = 0; i < np; i++) {
      lst[fill[n0[i]]++] = i;
      lst[fill[n1[i]]++] = i;
    }
    const used = new Uint8Array(np);
    const wx = new Float64Array(xs.length), wy = new Float64Array(xs.length); // a walk's points; never more than all
    const walk = (at) => { // a walk from node `at`, into wx, wy; returns how many points
      let k = 0;
      for (;;) {
        const m0 = head[at], m1 = head[at + 1];
        let pick = -1, cnt = 0;
        for (let m = m0; m < m1; m++) {
          if (used[lst[m]]) continue;
          if (pick < 0) pick = lst[m];
          cnt++;
        }
        if (pick < 0) return k;
        if (k && cnt > 1) { // the straightest way on: the first of the least bent
          const hx = wx[k - 1] - wx[k - 2], hy = wy[k - 1] - wy[k - 2];
          let best = 0;
          pick = -1;
          for (let m = m0; m < m1; m++) {
            const i = lst[m];
            if (used[i]) continue;
            const fwd = n0[i] === at, j0 = fwd ? st[i] : st[i + 1] - 1, j1 = fwd ? j0 + 1 : j0 - 1;
            const dx = xs[j1] - xs[j0], dy = ys[j1] - ys[j0];
            const bend = -(hx * dx + hy * dy) / (hyp(hx, hy) * hyp(dx, dy) + 1e-12);
            if (pick < 0 || bend < best) {
              best = bend;
              pick = i;
            }
          }
        }
        used[pick] = 1;
        const a = st[pick], b = st[pick + 1];
        if (n0[pick] === at) {
          for (let j = a + (k ? 1 : 0); j < b; j++) {
            wx[k] = xs[j];
            wy[k++] = ys[j];
          }
          at = n1[pick];
        } else {
          for (let j = b - (k ? 2 : 1); j >= a; j--) {
            wx[k] = xs[j];
            wy[k++] = ys[j];
          }
          at = n0[pick];
        }
      }
    };
    const strokes = [];
    const from = (v) => { // walk from v until none of its polylines is left
      for (;;) {
        let left = false;
        for (let m = head[v]; m < head[v + 1]; m++) if (!used[lst[m]]) left = true;
        if (!left) return;
        strokes.push(simplifyXY(wx, wy, 0.01, walk(v)));
      }
    };
    for (let v = 0; v < nn; v++) if ((head[v + 1] - head[v]) % 2) from(v); // odd nodes first, as starts
    for (let v = 0; v < nn; v++) from(v);
    return strokes;
  }

  // Pen-up travel: from where the pen is, the nearest end of any stroke left, found by looking in rings of
  // 8 mm squares around it.
  function order(strokes, start = [0.0, 0.0]) {
    const cell = 8.0, ns = strokes.length;
    const ex = new Float64Array(2 * ns), ey = new Float64Array(2 * ns);
    let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
    for (let i = 0; i < ns; i++) {
      const s = strokes[i];
      for (let e = 0; e < 2; e++) {
        const p = e ? s[s.length - 1] : s[0];
        ex[2 * i + e] = p[0];
        ey[2 * i + e] = p[1];
        const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
        if (gx < X0) X0 = gx;
        if (gy < Y0) Y0 = gy;
        if (gx > X1) X1 = gx;
        if (gy > Y1) Y1 = gy;
      }
    }
    const nx = ns ? X1 - X0 + 1 : 0, ny = ns ? Y1 - Y0 + 1 : 0;
    const head = new Int32Array(nx * ny + 1);
    const sq = new Int32Array(2 * ns);
    for (let k = 0; k < 2 * ns; k++) {
      sq[k] = (Math.floor(ex[k] / cell) - X0) * ny + Math.floor(ey[k] / cell) - Y0;
      head[sq[k] + 1]++;
    }
    for (let c = 0; c < nx * ny; c++) head[c + 1] += head[c];
    const at = head.slice(0, nx * ny), ends = new Int32Array(2 * ns);
    for (let k = 0; k < 2 * ns; k++) ends[at[sq[k]]++] = k >> 1; // each stroke under its ends' squares, as build.py files them
    const left = new Uint8Array(ns).fill(1);
    let remaining = ns, px = start[0], py = start[1];
    const out = [];
    while (remaining) {
      const gx = Math.floor(px / cell), gy = Math.floor(py / cell);
      let bd = 0, bi = -1, be = 0;
      for (let rad = 0; rad < 80; rad++) {
        for (let x = gx - rad; x <= gx + rad; x++) {
          const full = Math.abs(x - gx) === rad;
          const n = full ? 2 * rad + 1 : 2;
          const cx = x - X0;
          if (cx < 0 || cx >= nx) continue;
          for (let m = 0; m < n; m++) {
            const y = full ? gy - rad + m : m ? gy + rad : gy - rad;
            const cy = y - Y0;
            if (cy < 0 || cy >= ny) continue;
            const c = cx * ny + cy;
            for (let h = head[c]; h < head[c + 1]; h++) {
              const i = ends[h];
              if (!left[i]) continue;
              for (let e = 0; e < 2; e++) {
                const d = hyp(ex[2 * i + e] - px, ey[2 * i + e] - py);
                if (bi < 0 || d < bd) {
                  bd = d;
                  bi = i;
                  be = e;
                }
              }
            }
          }
        }
        if (bi >= 0 && bd < rad * cell) break;
      }
      if (bi < 0) {
        bi = left.indexOf(1);
        be = 0;
      }
      left[bi] = 0;
      remaining--;
      const s = strokes[bi];
      out.push(be === 0 ? s : s.slice().reverse());
      px = be === 0 ? ex[2 * bi + 1] : ex[2 * bi];
      py = be === 0 ? ey[2 * bi + 1] : ey[2 * bi];
    }
    return out;
  }

  // ---------------------------------------------------------------- the piece

  function generate(seed, opts = {}) {
    const paper = opts.paper || [14, 11], margin = opts.margin ?? 22.0, pitch = opts.pitch ?? 1.8;
    const need = opts.need ?? 0.55, trace = opts.trace;
    const rng = new PyRandom(seed);
    const W = paper[0] * IN, H = paper[1] * IN;
    const bx = [margin, margin, W - margin, H - margin];
    const eyeR = rng.uniform(52, 70);
    const eyeAt = [rng.uniform(0.36, 0.64), rng.uniform(0.4, 0.6)];
    let best = null;
    for (let a = 0; a < 6; a++) {
      const polys = layout(bx, rng, rng.randint(32, 52), eyeAt, eyeR);
      if (trace) trace("layout", polys);
      let worst = null;
      for (const poly of polys) for (const c of corners(poly)) if (worst === null || c > worst) worst = c;
      if (best === null || worst < best[0]) best = [worst, polys];
      if (worst <= COS_WEDGE) break;
    }
    const polys = best[1];

    const maze = new Maze(), regs = [], style = [];
    polys.forEach((poly, r) => {
      let prof;
      if (r === 0) {
        const R = eyeR;
        prof = (D) => pitch * (1.2 - 0.36 * pmin(1.0, D / R));
        style.push([rng.choice([1, -1]), 6]);
      } else {
        const k = rng.uniform(0.92, 1.25);
        prof = () => pitch * k;
        const hand = rng.choice([1, -1]);
        style.push([hand, rng.choice([2, 3, 3, 4, 5])]);
      }
      regs.push(buildWhorl(r, poly, prof, rng, maze));
    });
    if (trace) trace("whorls");
    const frame = linkWhorls(maze, regs);
    if (trace) trace("maze", maze);
    const frameWalls = new Polys();
    for (const [r, , a, b] of frame) regs[r].loops[0].spanInto(a, b, frameWalls);
    const eye = regs[0].loops[regs[0].loops.length - 1];
    let goalPt = centroid(eye.v.map((p) => [p[0], p[1], 0]));
    const hard = need - 0.06;
    const banned = new Set();
    let attempt, path, walls, entry, side, grid, gpt, pts, opened;
    for (attempt = 0; attempt < 30; attempt++) {
      const goal = maze.finalize(frameWalls, hard + 0.04, goalPt, banned);
      if (trace) trace("finalize");
      if (opts.clean && maze.nsolid) throw new RuntimeError(`${maze.nsolid} cells sealed off`); // make() won't keep it
      gpt = [maze.cx[goal], maze.cy[goal]];
      opened = carve(maze, regs, goal, rng, style);
      if (trace) trace("carve");
      [path, walls, entry, side] = openUp(maze, regs, frame, opened, goal);
      if (trace) trace("open");
      grid = new Walls([walls], null, need);
      if (trace) trace("walls");
      const [wx, wy, owner0] = route(maze, regs, path, opened, entry, gpt);
      if (trace) trace("route", [wx, wy, owner0]);
      const [sx, sy] = relax(wx, wy, grid, need);
      if (trace) trace("relax");
      const [nx, ny, , stuck] = nudge(sx, sy, owner0, grid, hard);
      if (trace) trace("nudge");
      pts = [nx, ny];
      if (stuck === null) break;
      const j = pmax(stuck, 1);
      banned.add(door(maze, opened, path[j - 1], path[j]));
    }
    if (attempt === 30) throw new RuntimeError(`seed ${seed}: no maze a pen can solve after 30 tries`);
    goalPt = gpt;
    const red = simplifyXY(pts[0], pts[1], 0.002);

    const o = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    const tip = [entry[0] + o[0] * 1.6, entry[1] + o[1] * 1.6];
    const tail = [entry[0] + o[0] * 10, entry[1] + o[1] * 10];
    const h = 2.2;
    const arrow = [[tail, tip], [[tip[0] + o[0] * h - o[1] * h * 0.6, tip[1] + o[1] * h + o[0] * h * 0.6], tip,
      [tip[0] + o[0] * h + o[1] * h * 0.6, tip[1] + o[1] * h - o[0] * h * 0.6]]];
    const dot = [0.15, 0.4, 0.65].map((rr) => DOT.map(([c, s]) => [goalPt[0] + rr * c, goalPt[1] + rr * s]));
    return {
      seed, W, H, maze, regs, path, walls, red, marks: arrow.concat(dot), entry, goal: goalPt, opened,
      tries: attempt + 1, grid,
    };
  }

  function openUp(maze, regs, frame, opened, goal) {
    const [, toward] = solve(maze, opened, goal, goal);
    const hops = new Map([[goal, 0]]);
    const hop = (c) => {
      const chain = [];
      while (!hops.has(c)) {
        chain.push(c);
        c = toward[c];
      }
      let d = hops.get(c);
      for (let i = chain.length - 1; i >= 0; i--) {
        d += 1;
        hops.set(chain[i], d);
      }
      return d;
    };
    const open = frame.filter((f) => !maze.solid[f[1]]);
    if (!open.length) throw new RuntimeError("no way in: every cell along the frame is sealed off");
    let wide = open.filter((f) => f[3] - f[2] > regs[f[0]].width * 0.9);
    if (!wide.length) {
      let m = open[0];
      for (const f of open) if (f[3] - f[2] > m[3] - m[2]) m = f;
      wide = [m];
    }
    let pick = null, pd = 0;
    for (const f of wide) {
      const d = hop(f[1]);
      if (pick === null || d > pd) {
        pick = f;
        pd = d;
      }
    }
    const [rIn, start, sa, sb, side] = pick;
    const L0 = regs[rIn].loops[0];
    const entry = L0.at((sa + sb) / 2);
    const [path] = solve(maze, opened, start, goal);
    const walls = new Polys(1 << 16), solid = maze.solid;
    for (let k = 0; k < maze.nc; k++) if (!opened[k] && !(solid[maze.ca[k]] && solid[maze.cb[k]])) walls.copy(maze.walls, k);
    for (const [r, c, a, b] of frame) {
      const Lr = regs[r].loops[0];
      if (c === start && r === rIn && Math.abs(a - sa) < 1e-9) {
        const gap = (b - a) * 0.1;
        Lr.spanInto(a, a + gap, walls);
        Lr.spanInto(b - gap, b, walls);
      } else Lr.spanInto(a, b, walls);
    }
    return [path, walls, entry, side];
  }

  function report(m, pen, redPen) {
    const maze = m.maze, path = m.path, n = maze.ncell;
    const deg = new Int32Array(n);
    for (let c = 0; c < n; c++) for (let j = maze.lo[c]; j < maze.hi[c]; j++) if (m.opened[maze.nw[j]]) deg[c]++;
    let forks = 0;
    for (let i = 1; i < path.length - 1; i++) if (deg[path[i]] >= 3) forks++;
    const visits = [];
    for (let i = 0; i < path.length; i++) if (i === 0 || maze.cr[path[i - 1]] !== maze.cr[path[i]]) visits.push(maze.cr[path[i]]);
    const [gap, hits] = checkRed(m.red, m.grid);
    const touch = (pen + redPen) / 2;
    let dead = 0;
    for (let c = 0; c < n; c++) if (deg[c] === 1) dead++;
    return {
      flaws: null, // check_walls is not ported: see the note at the top
      whorls: m.regs.length, cells: n - maze.nsolid, sealed: maze.nsolid, tries: m.tries,
      solution_cells: path.length, solution_share: path.length / (n - maze.nsolid),
      red_m: length(m.red) / 1000, forks_on_path: forks, dead_ends: dead,
      whorl_visits: visits.length, whorls_on_path: new Set(visits).size,
      red_gap: gap, red_crossings: hits, inks_touch: gap < touch, touch,
    };
  }

  // ---------------------------------------------------------------- SVG text, as Python formats it

  const PAD3 = Array.from({ length: 1000 }, (_, i) => String(i).padStart(3, "0"));

  function fmt3(x) { // f"{x:.3f}"
    // Most numbers: round x * 1000 to an integer. Under a million that product is within 1.2e-10 of the true
    // one, so where it is not within 1e-9 of a half, the integer is the one exact rounding gives. Near-ties
    // and numbers of 1000 or more go the exact way below.
    const a = x < 0 ? -x : x, w = a * 1000;
    if (w < 1e6) {
      const f = w - Math.floor(w);
      if (f < 0.5 - 1e-9 || f > 0.5 + 1e-9) {
        const n = Math.round(w), k = Math.floor(n / 1000);
        return (x < 0 || Object.is(x, -0) ? "-" : "") + k + "." + PAD3[n - k * 1000];
      }
    }
    if (x === 0) return Object.is(x, -0) ? "-0.000" : "0.000";
    const s16 = x * 16; // an exact tie at the third decimal is a multiple of 1/16 that is not one of 1/8
    if (Number.isInteger(s16) && s16 % 2 !== 0) {
      let n = Math.floor(Math.abs(x) * 1000);
      if (n % 2) n += 1;
      const str = String(n).padStart(4, "0");
      return (x < 0 ? "-" : "") + str.slice(0, -3) + "." + str.slice(-3);
    }
    return x.toFixed(3);
  }

  function fmtg(x) { // f"{x:g}"
    if (x === 0) return Object.is(x, -0) ? "-0" : "0";
    const e = Number(x.toExponential(5).split("e")[1]);
    if (e < -4 || e >= 6) {
      let [mant, ex] = x.toExponential(5).split("e");
      if (mant.includes(".")) mant = mant.replace(/0+$/, "").replace(/\.$/, "");
      const ev = Number(ex);
      return mant + "e" + (ev < 0 ? "-" : "+") + String(Math.abs(ev)).padStart(2, "0");
    }
    let s = x.toFixed(5 - e);
    if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
    return s;
  }

  function pyrepr(x) { // str(float)
    if (Number.isInteger(x) && Math.abs(x) < 1e16) return x.toFixed(1);
    return String(x);
  }

  function svg(m, strokes, pen = 0.45, redPen = 0.45, shift = [0, 0]) {
    const d = (pts) => { // "M" + " L".join(f"{x:.3f} {y:.3f}" ...)
      let out = "M";
      for (let i = 0; i < pts.length; i++) out += (i ? " L" : "") + fmt3(pts[i][0]) + " " + fmt3(pts[i][1]);
      return out;
    };
    let walls = "";
    for (let i = 0; i < strokes.length; i++) walls += (i ? "\n" : "") + `<path d="${d(strokes[i])}"/>`;
    const marks = m.marks.map((s) => `<path d="${d(s)}"/>`).join("\n");
    const [ex, ey] = m.entry, [gx, gy] = m.goal;
    const num = (v) => (Number.isInteger(v) ? String(v) : pyrepr(v));
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" ' +
      `width="${fmtg(m.W / IN)}in" height="${fmtg(m.H / IN)}in" viewBox="0 0 ${fmtg(m.W)} ${fmtg(m.H)}" ` +
      `data-seed="${m.seed}" data-entry="${fmt3(ex)},${fmt3(ey)}" data-goal="${fmt3(gx)},${fmt3(gy)}">\n` +
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(${fmtg(shift[0])} ${fmtg(shift[1])})">\n` +
      `<g inkscape:groupmode="layer" inkscape:label="1 walls" stroke="black" stroke-width="${num(pen)}">\n` +
      `<g id="walls">\n${walls}\n</g>\n<g id="marks">\n${marks}\n</g>\n</g>\n` +
      `<g inkscape:groupmode="layer" inkscape:label="2 solution" stroke="#d0202a" stroke-width="${num(redPen)}">\n` +
      `<path id="solution" d="${d(m.red)}"/>\n</g>\n` +
      "</g>\n</svg>\n"
    );
  }

  function randomSeed() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const b = new Uint32Array(1);
      crypto.getRandomValues(b);
      return 10000 + (b[0] % 90000);
    }
    return 10000 + Math.floor(Math.random() * 90000);
  }

  // A maze that passes build.py's make(): `seed` as it comes, or with none, new random seeds until one is clean.
  // Clean is what build.py asks, but for check_walls (see the note at the top): no cell sealed off, and the red
  // ink clear of the black. A sealed cell can't come back on a later try, so a seed with one is dropped as soon
  // as the first finalize finds it.
  function make(seed = null, opts = {}) {
    const pen = opts.pen ?? 0.45, redPen = opts.redPen ?? 0.45, log = opts.log || (() => {});
    const given = seed !== null && seed !== undefined;
    for (;;) {
      const s = given ? seed : randomSeed();
      let m;
      try {
        m = generate(s, { paper: opts.paper || [14.0, 11.0], margin: opts.margin, pitch: opts.pitch, need: (pen + redPen) / 2 + 0.1, trace: opts.trace, clean: !given });
      } catch (e) {
        if (given || !(e instanceof RuntimeError)) throw e;
        log(`seed ${s}: ${e.message}, drawing another`);
        continue;
      }
      const rep = report(m, pen, redPen);
      if (given || (!rep.inks_touch && rep.sealed === 0)) {
        if (rep.red_crossings !== 0) throw new Error(`the red line crosses ${rep.red_crossings} walls`);
        return [s, m, rep];
      }
      log(`seed ${s}: not clean (${rep.sealed} cells sealed off), drawing another`);
    }
  }

  // Everything the page needs: the maze, checked, and its SVG, as build.py writes it.
  function draw(seed = null, opts = {}) {
    const pen = opts.pen ?? 0.45, redPen = opts.redPen ?? 0.45;
    const [s, m, rep] = make(seed, opts);
    const strokes = order(join(m.walls));
    return { seed: s, maze: m, report: rep, strokes, svg: svg(m, strokes, pen, redPen, opts.shift || [0, 0]) };
  }

  return {
    draw, make, generate, report, join, order, svg, checkRed, RuntimeError,
    _test: { PyRandom, pexp, fmt3, fmtg, pyround, fmod },
  };
});
