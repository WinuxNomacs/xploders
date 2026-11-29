var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/particle.js
var _Particle = class _Particle {
  /** @param {ParticleInit} init */
  constructor(init) {
    this.x = init.x;
    this.y = init.y;
    this.angle = init.angle;
    this.speed = init.speed;
    this.hue = init.hue;
    this.brightness = init.brightness;
    this.decay = init.decay;
    this.friction = init.friction;
    this.gravity = init.gravity;
    this.lineWidth = init.lineWidth;
    this.flicker = init.flicker ?? false;
    this.crackleAt = init.crackleAt ?? 0;
    this.alpha = 1;
    this.coordinates = Array.from({ length: Math.max(1, Math.floor(init.trail)) }, () => [init.x, init.y]);
    this.dead = false;
    this.layer = "trail";
  }
  /**
   * Advances one step.
   * @returns {boolean} true when it should pop into sparks now (crackle)
   */
  update() {
    this.coordinates.pop();
    this.coordinates.unshift([this.x, this.y]);
    this.speed *= this.friction;
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed + this.gravity;
    this.alpha -= this.decay;
    if (this.crackleAt > 0 && this.alpha <= this.crackleAt) {
      this.dead = true;
      return true;
    }
    if (this.alpha <= this.decay) this.dead = true;
    return false;
  }
  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {() => number} flickerRandom a [0, 1) source not tied to the simulation's seed
   */
  draw(ctx, flickerRandom) {
    const [tx, ty] = this.coordinates[this.coordinates.length - 1];
    const light = this.flicker ? flickerRandom() * this.brightness : this.brightness;
    ctx.beginPath();
    ctx.lineWidth = this.lineWidth;
    ctx.moveTo(tx, ty);
    ctx.lineTo(this.x, this.y);
    ctx.strokeStyle = `hsla(${this.hue}, 100%, ${light}%, ${this.alpha})`;
    ctx.stroke();
  }
};
__name(_Particle, "Particle");
var Particle = _Particle;

// src/random.js
var _Random = class _Random {
  /** @param {number} [seed] */
  constructor(seed) {
    this.state = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  }
  /** @returns {number} a float in [0, 1) */
  next() {
    let t2 = this.state = this.state + 1831565813 >>> 0;
    t2 = Math.imul(t2 ^ t2 >>> 15, t2 | 1);
    t2 ^= t2 + Math.imul(t2 ^ t2 >>> 7, t2 | 61);
    return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
  }
  /**
   * @param {number} min
   * @param {number} max
   * @returns {number} a float in [min, max)
   */
  range(min, max) {
    return min + (max - min) * this.next();
  }
  /**
   * @param {number} min
   * @param {number} max
   * @returns {number} an integer in [min, max]
   */
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }
  /**
   * @template T
   * @param {readonly T[]} items non-empty
   * @returns {T}
   */
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }
};
__name(_Random, "Random");
var Random = _Random;
function inRange(random, { min, max }, integer = false) {
  return integer ? random.int(min, max) : random.range(min, max);
}
__name(inRange, "inRange");

// src/sprite.js
function parsePixels(frames3, palette7) {
  if (frames3.length === 0) throw new Error("xploders: a sprite needs at least one frame");
  const frameHeight = frames3[0].length;
  const frameWidth = frames3[0][0]?.length ?? 0;
  if (frameWidth === 0) throw new Error("xploders: empty sprite frame");
  const width = frameWidth * frames3.length;
  const data = new Uint8ClampedArray(width * frameHeight * 4);
  const colours = /* @__PURE__ */ new Map();
  for (const [ch, css] of Object.entries(palette7)) colours.set(ch, css === null ? null : hexToRgb(css));
  frames3.forEach((rows, f) => {
    if (rows.length !== frameHeight) throw new Error(`xploders: frame ${f} has ${rows.length} rows, expected ${frameHeight}`);
    rows.forEach((row, y) => {
      if (row.length !== frameWidth) {
        throw new Error(`xploders: frame ${f} row ${y} is ${row.length} wide, expected ${frameWidth}`);
      }
      for (let x = 0; x < frameWidth; x++) {
        const ch = row[x];
        if (!colours.has(ch)) throw new Error(`xploders: frame ${f} row ${y} uses "${ch}", which is not in the palette`);
        const rgb = colours.get(ch);
        if (!rgb) continue;
        const i = (y * width + f * frameWidth + x) * 4;
        data[i] = rgb[0];
        data[i + 1] = rgb[1];
        data[i + 2] = rgb[2];
        data[i + 3] = 255;
      }
    });
  });
  return { frameWidth, frameHeight, frames: frames3.length, data };
}
__name(parsePixels, "parsePixels");
function hexToRgb(css) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(css);
  if (!m) throw new Error(`xploders: palette colour "${css}" is not #rgb or #rrggbb`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
__name(hexToRgb, "hexToRgb");
function createCanvas(w, h) {
  if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
__name(createCanvas, "createCanvas");
function isReady(image) {
  if (typeof HTMLImageElement === "function" && image instanceof HTMLImageElement) {
    return image.complete && image.naturalWidth > 0;
  }
  return true;
}
__name(isReady, "isReady");
var _Sprite = class _Sprite {
  /**
   * @param {CanvasImageSource | null} image null when built lazily from pixels
   * @param {object} opts
   * @param {number} opts.frameWidth
   * @param {number} opts.frameHeight
   * @param {number} opts.frames number of frames in the sheet
   * @param {number} [opts.fps]
   */
  constructor(image, { frameWidth, frameHeight, frames: frames3, fps = 8 }) {
    this.image = image;
    this.flashImage = null;
    this.frameWidth = frameWidth;
    this.frameHeight = frameHeight;
    this.frames = frames3;
    this.fps = fps;
    this.pixels = null;
  }
  /**
   * Builds a sprite from text grids. The sheet is made on first draw, so this
   * also works where there is no canvas (Node, server rendering).
   * @param {string[][]} frames
   * @param {Record<string, string | null>} palette
   * @param {number} [fps]
   */
  static fromPixels(frames3, palette7, fps = 8) {
    const pixels = parsePixels(frames3, palette7);
    const sprite = new _Sprite(null, { ...pixels, fps });
    sprite.pixels = pixels;
    return sprite;
  }
  /** Makes the sheet (and its flash silhouette) from pixels, once. */
  build() {
    if (this.image || !this.pixels) return;
    const { frameWidth, frameHeight, frames: frames3, data } = this.pixels;
    const w = frameWidth * frames3;
    const sheet = createCanvas(w, frameHeight);
    const flash = createCanvas(w, frameHeight);
    const white = new Uint8ClampedArray(data);
    for (let i = 0; i < white.length; i += 4) {
      if (white[i + 3]) white.fill(255, i, i + 3);
    }
    const sheetCtx = sheet.getContext("2d");
    const flashCtx = flash.getContext("2d");
    sheetCtx.putImageData(new ImageData(new Uint8ClampedArray(data), w, frameHeight), 0, 0);
    flashCtx.putImageData(new ImageData(white, w, frameHeight), 0, 0);
    this.image = sheet;
    this.flashImage = flash;
  }
  /**
   * @param {number} time seconds since the animation started
   * @returns {number} the frame index to show
   */
  frameAt(time) {
    return Math.floor(time * this.fps) % this.frames;
  }
  /**
   * Draws one frame centred on (x, y), snapped to whole pixels.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} frame
   * @param {number} x
   * @param {number} y
   * @param {object} [opts]
   * @param {number} [opts.scale] CSS pixels per sprite pixel
   * @param {boolean} [opts.flip] mirror horizontally
   * @param {boolean} [opts.flash] draw the white silhouette instead
   * @param {number} [opts.alpha]
   * @param {number} [opts.rotation] radians, clockwise, about the centre
   */
  draw(ctx, frame, x, y, { scale = 1, flip = false, flash = false, alpha = 1, rotation = 0 } = {}) {
    this.build();
    const image = flash && this.flashImage ? this.flashImage : this.image;
    if (!image || !isReady(image)) return;
    const w = this.frameWidth * scale;
    const h = this.frameHeight * scale;
    ctx.save();
    const transform = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
    const device = scale * (transform && transform.a > 0 ? transform.a : 1);
    ctx.imageSmoothingEnabled = device < 0.999;
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (rotation) ctx.rotate(rotation);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, frame % this.frames * this.frameWidth, 0, this.frameWidth, this.frameHeight, -Math.round(w / 2), -Math.round(h / 2), w, h);
    ctx.restore();
  }
};
__name(_Sprite, "Sprite");
var Sprite = _Sprite;

// src/fireball.js
var DOT = 64;
var dots = /* @__PURE__ */ new Map();
function softDot(key, stops) {
  let dot = dots.get(key);
  if (!dot) {
    dot = createCanvas(DOT, DOT);
    const c = dot.getContext("2d");
    const g = c.createRadialGradient(DOT / 2, DOT / 2, 0, DOT / 2, DOT / 2, DOT / 2);
    for (const [at, colour] of stops) g.addColorStop(at, colour);
    c.fillStyle = g;
    c.fillRect(0, 0, DOT, DOT);
    dots.set(key, dot);
  }
  return dot;
}
__name(softDot, "softDot");
function drawDot(ctx, dot, x, y, r, alpha) {
  if (!(alpha > 0) || !(r > 0)) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(dot, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
__name(drawDot, "drawDot");
var FLAME_STEPS = 24;
var BLUE_LEVELS = 4;
var COOLING = (
  /** @type {[number, [number, number, number]][]} */
  [
    [0, [255, 245, 200]],
    // white-yellow
    [0.15, [255, 185, 50]],
    // bright orange-yellow
    [0.55, [235, 90, 20]],
    // orange-red
    [1, [140, 25, 5]]
    // deep red
  ]
);
var BLUE_WHITE = (
  /** @type {[number, number, number]} */
  [185, 210, 255]
);
function flameColour(t2, hold) {
  const keys = (
    /** @type {[number, [number, number, number]][]} */
    [
      [0, BLUE_WHITE],
      ...COOLING.map(([at, c]) => (
        /** @type {[number, [number, number, number]]} */
        [hold + at * (1 - hold), c]
      ))
    ]
  );
  let i = 1;
  while (i < keys.length - 1 && t2 > keys[i][0]) i++;
  const [a, ca] = keys[i - 1];
  const [b, cb] = keys[i];
  const f = b > a ? Math.min(1, Math.max(0, (t2 - a) / (b - a))) : 1;
  return (
    /** @type {[number, number, number]} */
    ca.map((v, k) => Math.round(v + (cb[k] - v) * f))
  );
}
__name(flameColour, "flameColour");
var _Flame = class _Flame {
  /** @param {FlameInit} init */
  constructor({ x, y, angle, speed, radius, life, buoyancy = _Flame.BUOYANCY, blue = 0 }) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius0 = radius;
    this.life = life;
    this.buoyancy = buoyancy;
    this.hold = 0.06 + 0.24 * (Math.round(Math.min(1, Math.max(0, blue)) * (BLUE_LEVELS - 1)) / (BLUE_LEVELS - 1));
    this.age = 0;
    this.dead = false;
    this.layer = "trail";
  }
  /** @returns {number} 0 at birth, 1 at death */
  get t() {
    return Math.min(1, this.age / this.life);
  }
  /** @returns {[number, number, number]} red, green, blue now */
  get colour() {
    return flameColour(this.t, this.hold);
  }
  get radius() {
    return this.radius0 * (0.6 + 0.9 * this.t);
  }
  get alpha() {
    return _Flame.MAX_ALPHA * (1 - this.t) ** 1.5;
  }
  /** @returns {boolean} never pops */
  update() {
    this.vx *= _Flame.FRICTION;
    this.vy = this.vy * _Flame.FRICTION - this.buoyancy * Math.min(1, this.age / _Flame.RISE_AFTER);
    this.x += this.vx;
    this.y += this.vy;
    this.age++;
    if (this.age >= this.life) this.dead = true;
    return false;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const step = Math.min(FLAME_STEPS - 1, Math.floor(this.t * FLAME_STEPS));
    const colour = flameColour(step / (FLAME_STEPS - 1), this.hold).join(", ");
    const dot = softDot(`flame${colour}`, [
      [0, `rgba(${colour}, 1)`],
      [1, `rgba(${colour}, 0)`]
    ]);
    drawDot(ctx, dot, this.x, this.y, this.radius, this.alpha);
  }
};
__name(_Flame, "Flame");
__publicField(_Flame, "BUOYANCY", 0.06);
// upward px/step^2
__publicField(_Flame, "FRICTION", 0.9);
/** Below 1 so the yellow shows where only a few flames overlap, not just white. */
__publicField(_Flame, "MAX_ALPHA", 0.8);
/** Steps before it rises at full buoyancy, so the blast stays round first. */
__publicField(_Flame, "RISE_AFTER", 15);
var Flame = _Flame;
var _Flash = class _Flash {
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} radius px at its biggest
   */
  constructor(x, y, radius) {
    this.x = x;
    this.y = y;
    this.maxRadius = radius;
    this.age = 0;
    this.dead = false;
    this.layer = "trail";
  }
  get t() {
    return Math.min(1, this.age / _Flash.LIFE);
  }
  /** @returns {boolean} never pops */
  update() {
    this.age++;
    if (this.age >= _Flash.LIFE) this.dead = true;
    return false;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const t2 = this.t;
    const dot = softDot("flash", [
      [0, "rgba(255, 255, 255, 1)"],
      [0.35, "rgba(255, 255, 255, 0.9)"],
      [1, "rgba(255, 255, 255, 0)"]
    ]);
    drawDot(ctx, dot, this.x, this.y, this.maxRadius * (0.6 + 0.4 * t2), (1 - t2) ** 2);
  }
};
__name(_Flash, "Flash");
__publicField(_Flash, "LIFE", 9);
var Flash = _Flash;
var _Core = class _Core {
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} reach px it grows to, following the flames
   * @param {number} radius px at the start
   */
  constructor(x, y, reach, radius) {
    this.x = x;
    this.y = y;
    this.reach = reach;
    this.radius0 = radius;
    this.age = 0;
    this.dead = false;
    this.layer = "sprite";
    this.behind = true;
  }
  get t() {
    return Math.min(1, this.age / _Core.LIFE);
  }
  get alpha() {
    return _Core.MAX_ALPHA * Math.min(1, this.age / 2) * (1 - this.t) ** 1.5;
  }
  get radius() {
    return this.radius0 + this.reach * (1 - Flame.FRICTION ** this.age);
  }
  /** @returns {boolean} never pops */
  update() {
    this.age++;
    if (this.age >= _Core.LIFE) this.dead = true;
    return false;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const dot = softDot("core", [
      [0, "rgba(120, 170, 255, 1)"],
      [0.55, "rgba(70, 120, 255, 0.7)"],
      [1, "rgba(50, 90, 255, 0)"]
    ]);
    drawDot(ctx, dot, this.x, this.y, this.radius, this.alpha);
  }
};
__name(_Core, "Core");
__publicField(_Core, "LIFE", 26);
__publicField(_Core, "MAX_ALPHA", 0.75);
var Core = _Core;
var _Glow = class _Glow {
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} radius px when fully swollen
   */
  constructor(x, y, radius) {
    this.x = x;
    this.y = y;
    this.maxRadius = radius;
    this.age = 0;
    this.dead = false;
    this.layer = "trail";
  }
  get t() {
    return Math.min(1, this.age / _Glow.LIFE);
  }
  /** @returns {boolean} never pops */
  update() {
    this.age++;
    if (this.age >= _Glow.LIFE) this.dead = true;
    return false;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const t2 = this.t;
    const dot = softDot("glow", [
      [0, "hsla(50, 100%, 90%, 1)"],
      [0.4, "hsla(30, 100%, 60%, 0.6)"],
      [1, "hsla(15, 100%, 50%, 0)"]
    ]);
    drawDot(ctx, dot, this.x, this.y, this.maxRadius * (1 - (1 - t2) ** 3) + 1, 0.55 * (1 - t2));
  }
};
__name(_Glow, "Glow");
__publicField(_Glow, "LIFE", 28);
var Glow = _Glow;
var _Smoke = class _Smoke {
  /** @param {SmokeInit} init */
  constructor({ x, y, delay, life, drift, rise, radius }) {
    this.x = x;
    this.y = y;
    this.delay = delay;
    this.life = life;
    this.vx = drift;
    this.vy = -rise;
    this.radius0 = radius;
    this.age = -delay;
    this.dead = false;
    this.layer = "sprite";
    this.behind = true;
  }
  /** @returns {boolean} never pops */
  update() {
    this.age++;
    if (this.age > 0) {
      this.vx *= 0.98;
      this.x += this.vx;
      this.y += this.vy;
    }
    if (this.age >= this.life) this.dead = true;
    return false;
  }
  get alpha() {
    if (this.age <= 0) return 0;
    return _Smoke.MAX_ALPHA * Math.min(1, this.age / 12) * (1 - this.age / this.life);
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const dot = softDot("smoke", [
      [0, "hsla(20, 6%, 38%, 1)"],
      [1, "hsla(20, 6%, 38%, 0)"]
    ]);
    drawDot(ctx, dot, this.x, this.y, this.radius0 * (1 + 1.5 * this.age / this.life), this.alpha);
  }
};
__name(_Smoke, "Smoke");
__publicField(_Smoke, "MAX_ALPHA", 0.35);
var Smoke = _Smoke;

// src/shapes.js
var TAU = Math.PI * 2;
function alongPath(path, n, closed) {
  if (n <= 0 || path.length === 0) return [];
  const pts = closed ? [...path, path[0]] : path;
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = lengths.at(-1) ?? 0;
  if (total === 0) return Array.from({ length: n }, () => [pts[0][0], pts[0][1]]);
  const out = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const d = total * i / (closed || n === 1 ? n : n - 1);
    while (j < pts.length - 1 && lengths[j] < d) j++;
    const span = lengths[j] - lengths[j - 1] || 1;
    const f = Math.min(1, Math.max(0, (d - lengths[j - 1]) / span));
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f]);
  }
  return out;
}
__name(alongPath, "alongPath");
function rotate(points, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return points.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}
__name(rotate, "rotate");
function fit(points) {
  const far = Math.max(...points.map(([x, y]) => Math.hypot(x, y))) || 1;
  return points.map(([x, y]) => [x / far, y / far]);
}
__name(fit, "fit");
function sample(f, samples = 240) {
  return Array.from({ length: samples }, (_, i) => f(i / samples));
}
__name(sample, "sample");
function split(n, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  const counts = weights.map((w) => Math.floor(n * w / total));
  for (let i = 0; counts.reduce((a, b) => a + b, 0) < n; i = (i + 1) % counts.length) counts[i]++;
  return counts;
}
__name(split, "split");
var shapes = {
  /** A flattened circle at a random tilt. */
  ellipse: /* @__PURE__ */ __name((n, r) => {
    const ratio = r.range(0.3, 0.9);
    return { points: rotate(alongPath(sample((t2) => [Math.cos(TAU * t2), Math.sin(TAU * t2) * ratio]), n, true), r.range(0, Math.PI)) };
  }, "ellipse"),
  /** A triangle, square, pentagon or hexagon at a random rotation. */
  polygon: /* @__PURE__ */ __name((n, r) => {
    const sides = r.int(3, 6);
    const corners = Array.from({ length: sides }, (_, i) => [Math.cos(TAU * i / sides), Math.sin(TAU * i / sides)]);
    return { points: rotate(alongPath(corners, n, true), r.range(0, TAU)) };
  }, "polygon"),
  /** Two and a half turns, out from the middle. */
  spiral: /* @__PURE__ */ __name((n, r) => {
    const turns = 2.5;
    const path = (
      /** @type {Point[]} */
      Array.from({ length: 400 }, (_, i) => {
        const t2 = i / 399;
        return [t2 * Math.cos(TAU * turns * t2), t2 * Math.sin(TAU * turns * t2)];
      })
    );
    return { points: rotate(alongPath(path, n, false), r.range(0, TAU)) };
  }, "spiral"),
  /** A round face, two eyes and a smile. */
  smiley: /* @__PURE__ */ __name((n, r) => {
    const [face, left, right, smile] = split(n, [0.58, 0.07, 0.07, 0.28]);
    const eye = /* @__PURE__ */ __name((cx, k) => alongPath(sample((t2) => [cx + 0.09 * Math.cos(TAU * t2), -0.3 + 0.09 * Math.sin(TAU * t2)]), k, true), "eye");
    const arc = Array.from({ length: 100 }, (_, i) => {
      const a = Math.PI * (0.2 + 0.6 * i / 99);
      return [0.55 * Math.cos(a), 0.05 + 0.5 * Math.sin(a)];
    });
    const points = [
      ...alongPath(sample((t2) => [Math.cos(TAU * t2), Math.sin(TAU * t2)]), face, true),
      ...eye(-0.35, left),
      ...eye(0.35, right),
      ...alongPath(arc, smile, false)
    ];
    return { points: rotate(points, r.range(-0.25, 0.25)) };
  }, "smiley"),
  /** The classic heart curve, point down. */
  heart: /* @__PURE__ */ __name((n, r) => {
    const path = sample((t2) => {
      const a = TAU * t2;
      const x = 16 * Math.sin(a) ** 3;
      const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      return [x, y - 2.5];
    });
    return { points: rotate(fit(alongPath(path, n, true)), r.range(-0.25, 0.25)) };
  }, "heart"),
  /** A five-pointed star, point up, with two eyes (each a small burst; see `bursts.shapes`). */
  star: /* @__PURE__ */ __name((n, r) => {
    const corners = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + Math.PI * i / 5;
      const radius = i % 2 === 0 ? 1 : 0.42;
      return [radius * Math.cos(a), radius * Math.sin(a)];
    });
    const tilt = r.range(-0.2, 0.2);
    return {
      points: rotate(alongPath(corners, n, true), tilt),
      eyes: rotate(
        [
          [-0.15, -0.06],
          [0.15, -0.06]
        ],
        tilt
      )
    };
  }, "star")
};
function pathLength(points, closed) {
  let total = 0;
  const pts = closed ? [...points, points[0]] : points;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return total;
}
__name(pathLength, "pathLength");
function centreAndFit(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return fit(points.map(([x, y]) => [x - cx, y - cy]));
}
__name(centreAndFit, "centreAndFit");
function drawing(strokes, n) {
  const counts = split(
    n,
    strokes.map((st) => pathLength(st.points, st.closed ?? false))
  );
  return centreAndFit(strokes.flatMap((st, i) => alongPath(st.points, counts[i], st.closed ?? false)));
}
__name(drawing, "drawing");
function oval(cx, cy, rx, ry = rx) {
  return { points: sample((t2) => [cx + rx * Math.cos(TAU * t2), cy + ry * Math.sin(TAU * t2)], 48), closed: true };
}
__name(oval, "oval");
var SNAKE_HEAD_Y = 55 + 14 * Math.sin(84 / 11);
var animals = {
  elephant: [
    {
      closed: true,
      points: [
        [14, 44],
        [20, 32],
        [32, 25],
        [48, 22],
        [62, 24],
        [70, 19],
        [80, 20],
        [87, 27],
        [89, 38],
        [90, 52],
        [93, 66],
        [97, 74],
        [92, 77],
        [86, 68],
        [83, 55],
        [80, 46],
        [76, 52],
        [75, 85],
        [64, 85],
        [63, 64],
        [50, 66],
        [38, 66],
        [36, 85],
        [25, 85],
        [24, 64],
        [17, 58]
      ]
    },
    { closed: true, points: [[60, 30], [70, 28], [73, 40], [66, 52], [58, 44]] },
    // ear
    { points: [[15, 46], [10, 56], [9, 62]] },
    // tail
    oval(82, 30, 1.5)
  ],
  giraffe: [
    {
      closed: true,
      points: [
        [18, 52],
        [24, 47],
        [48, 45],
        [56, 40],
        [60, 28],
        [64, 16],
        [65, 6],
        [68, 9],
        [70, 5],
        [72, 10],
        [80, 11],
        [86, 15],
        [83, 19],
        [74, 19],
        [70, 26],
        [66, 38],
        [63, 50],
        [63, 60],
        [62, 96],
        [58, 96],
        [57, 64],
        [52, 64],
        [51, 96],
        [47, 96],
        [46, 64],
        [33, 64],
        [32, 96],
        [28, 96],
        [27, 64],
        [24, 64],
        [23, 96],
        [19, 96],
        [18, 62]
      ]
    },
    { points: [[18, 53], [12, 62], [11, 70]] },
    // tail
    { points: [[30, 52], [36, 51]] },
    // spots
    { points: [[42, 56], [48, 55]] },
    { points: [[58, 34], [61, 33]] },
    oval(76, 14, 1.2)
  ],
  lion: [
    {
      // body, from behind the mane round to its front
      points: [
        [56, 32],
        [30, 34],
        [18, 38],
        [14, 50],
        [17, 62],
        [18, 86],
        [26, 86],
        [28, 68],
        [46, 68],
        [48, 86],
        [56, 86],
        [58, 62]
      ]
    },
    { closed: true, points: sample((t2) => [70 + (17 + 2.5 * Math.sin(TAU * 9 * t2)) * Math.cos(TAU * t2), 40 + (17 + 2.5 * Math.sin(TAU * 9 * t2)) * Math.sin(TAU * t2)], 120) },
    // mane
    oval(72, 41, 9, 10),
    // face
    oval(75, 37, 1.3),
    { points: [[15, 44], [8, 36], [6, 26]] },
    // tail
    oval(6, 24, 2.5)
    // its tuft
  ],
  monkey: [
    oval(62, 26, 12),
    // head
    oval(51, 22, 4),
    // ear
    oval(70, 30, 6, 5),
    // muzzle
    oval(65, 22, 1.3),
    oval(50, 56, 15, 19),
    // body
    { points: [[60, 46], [72, 58], [78, 68]] },
    // arm
    { points: [[44, 72], [40, 90], [50, 92]] },
    // leg
    {
      // the curly tail, from its back
      points: [
        [36, 64],
        [28, 71],
        [20, 71],
        [14, 65],
        [14, 57],
        [19, 52],
        [25, 55],
        [24, 61],
        [19, 61]
      ]
    }
  ],
  penguin: [
    {
      closed: true,
      points: [
        [50, 8],
        [58, 11],
        [62, 16],
        [72, 19],
        [62, 23],
        [64, 40],
        [66, 60],
        [62, 80],
        [70, 88],
        [54, 88],
        [44, 86],
        [34, 88],
        [38, 70],
        [38, 50],
        [40, 30],
        [44, 14]
      ]
    },
    { points: [[46, 34], [36, 56], [41, 60]] },
    // flipper
    { points: [[52, 30], [56, 50], [56, 78]] },
    // belly line
    oval(56, 16, 1.5)
  ],
  flamingo: [
    oval(38, 42, 18, 10),
    // body
    {
      // neck and head
      points: [
        [53, 37],
        [60, 28],
        [59, 18],
        [53, 11],
        [56, 4],
        [64, 3],
        [69, 8],
        [74, 11],
        [75, 17],
        [71, 14],
        [66, 12]
      ]
    },
    { points: [[22, 40], [12, 36], [16, 44]] },
    // tail feathers
    { points: [[40, 52], [40, 96], [48, 96]] },
    // the leg it stands on
    { points: [[44, 52], [52, 64], [42, 68]] },
    // the tucked-up leg
    oval(64, 7, 1.2)
  ],
  snake: [
    {
      closed: true,
      points: [
        ...Array.from({ length: 50 }, (_, i) => {
          const x = 4 + i * 1.6;
          const w = 5 * Math.min(1, i / 15);
          return (
            /** @type {Point} */
            [x, 55 + 14 * Math.sin(x / 11) - w]
          );
        }),
        ...Array.from({ length: 50 }, (_, j) => {
          const i = 49 - j;
          const x = 4 + i * 1.6;
          const w = 5 * Math.min(1, i / 15);
          return (
            /** @type {Point} */
            [x, 55 + 14 * Math.sin(x / 11) + w]
          );
        })
      ]
    },
    oval(86, SNAKE_HEAD_Y, 7, 5),
    // head
    { points: [[93, SNAKE_HEAD_Y], [98, SNAKE_HEAD_Y], [101, SNAKE_HEAD_Y - 3]] },
    // forked tongue
    { points: [[98, SNAKE_HEAD_Y], [101, SNAKE_HEAD_Y + 3]] },
    oval(88, SNAKE_HEAD_Y - 2, 1.2)
  ],
  turtle: [
    {
      closed: true,
      points: [
        ...Array.from({ length: 40 }, (_, i) => {
          const a = Math.PI * (1 - i / 39);
          return (
            /** @type {Point} */
            [50 + 30 * Math.cos(a), 56 - 26 * Math.sin(a)]
          );
        })
      ]
    },
    { points: [[26, 46], [50, 42], [74, 46]] },
    // the shell's pattern
    { points: [[50, 30], [50, 42]] },
    { points: [[78, 52], [86, 48]] },
    // neck
    oval(90, 46, 6, 5),
    // head
    oval(92, 44, 1.1),
    { points: [[30, 56], [28, 66], [36, 66], [37, 56]] },
    // legs
    { points: [[62, 56], [62, 66], [70, 66], [70, 56]] },
    { points: [[20, 54], [14, 58]] }
    // tail
  ]
};

// src/bursts.js
var GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
var FIREBALL_SPEED = 6;
var SATURN_BALL = 4;
var SATURN_RING = 11.25;
var SHAPE_SPEED = 8;
function particle({ x, y, hue, options: o, random: r, size = 1 }, overrides = {}) {
  const init = {
    x,
    y,
    angle: r.range(0, Math.PI * 2),
    speed: r.int(1, 10),
    hue,
    brightness: inRange(r, o.brightness, true),
    decay: inRange(r, o.decay),
    friction: o.friction,
    gravity: o.gravity,
    trail: o.explosion,
    lineWidth: inRange(r, o.lineWidth.explosion),
    flicker: r.int(0, 100) <= o.flickering,
    ...overrides
  };
  return new Particle({ ...init, speed: init.speed * size });
}
__name(particle, "particle");
var bursts = {
  peony: /* @__PURE__ */ __name((c) => Array.from({ length: c.count }, () => particle(c)), "peony"),
  // Evenly spaced angles and one shared speed: friction and gravity act the same
  // on every particle, so the ring stays a circle as it drifts and fades.
  ring: /* @__PURE__ */ __name((c) => {
    const speed = c.random.range(6, 9);
    const decay = inRange(c.random, c.options.decay);
    const offset = c.random.range(0, Math.PI * 2);
    return Array.from(
      { length: c.count },
      (_, i) => particle(c, { angle: offset + i / c.count * Math.PI * 2, speed, decay })
    );
  }, "ring"),
  // Long-lived gold strands that droop further than a peony.
  willow: /* @__PURE__ */ __name((c) => Array.from(
    { length: c.count },
    () => particle(c, {
      hue: c.random.range(35, 48),
      speed: c.random.range(2, 8),
      decay: inRange(c.random, c.options.decay) * 0.4,
      friction: Math.max(c.options.friction, 0.96),
      gravity: c.options.gravity * 0.5,
      trail: c.options.explosion * 3,
      brightness: c.random.range(55, 70),
      flicker: false
    })
  ), "willow"),
  // Flickers, then each particle pops into a few tiny sparks near the end.
  crackle: /* @__PURE__ */ __name((c) => Array.from({ length: c.count }, () => particle(c, { flicker: true, crackleAt: c.random.range(0.2, 0.4) })), "crackle"),
  // A ball of fire: a white flash and a glow, then flames blasting out as a
  // round ball (a sunflower spread fills the disc evenly; one shared friction
  // keeps it round as it grows) around a blue heart; then they rise
  // and cool to red, with gold embers, then smoke as the flames die. Its own
  // colours; the hue is unused. Under reduced motion there is no flash of light.
  fireball: /* @__PURE__ */ __name((c) => {
    const r = c.random;
    const s = c.size ?? 1;
    const smoke = Math.floor(c.count * 0.15);
    const embers = Math.floor(c.count * 0.25);
    const flames = Math.max(1, c.count - smoke - embers - (c.calm ? 1 : 3));
    const offset = r.range(0, Math.PI * 2);
    return [
      ...c.calm ? [] : [new Flash(c.x, c.y, 45 * s), new Glow(c.x, c.y, 120 * s)],
      new Core(c.x, c.y, FIREBALL_SPEED * 10 * 0.6 * s, 20 * s),
      ...Array.from({ length: flames }, (_, i) => {
        const reach = Math.sqrt((i + 0.5) / flames);
        return new Flame({
          x: c.x + r.range(-4, 4) * s,
          y: c.y + r.range(-4, 4) * s,
          angle: offset + i * GOLDEN_ANGLE + r.range(-0.15, 0.15),
          speed: FIREBALL_SPEED * reach * r.range(0.92, 1.08) * s,
          radius: r.range(14, 28) * s,
          life: r.int(45, 80),
          buoyancy: Flame.BUOYANCY * s,
          blue: 1 - reach
        });
      }),
      ...Array.from(
        { length: embers },
        () => particle(c, {
          hue: r.range(25, 45),
          speed: r.range(2, 9),
          brightness: r.range(60, 75),
          decay: r.range(0.02, 0.04),
          gravity: c.options.gravity * 0.6,
          flicker: true
        })
      ),
      ...Array.from(
        { length: smoke },
        () => new Smoke({
          x: c.x + r.range(-35, 35) * s,
          y: c.y + r.range(-30, 5) * s,
          delay: r.int(25, 45),
          life: r.int(60, 90),
          drift: r.range(-0.6, 0.6) * s,
          rise: r.range(0.4, 0.9) * s,
          radius: r.range(16, 26) * s
        })
      )
    ];
  }, "fireball"),
  // A ball of sparks in the launch colour inside one flattened, tilted ring in the
  // opposite colour. Shared friction keeps the ball round and the ring an ellipse.
  // The ring gets twice the ball's share again, so it reads as a dense band.
  saturn: /* @__PURE__ */ __name((c) => {
    const r = c.random;
    const ball = Math.max(1, Math.round(c.count * 0.55));
    const ring = Math.max(0, 2 * (c.count - ball));
    const decay = inRange(r, c.options.decay);
    const ringHue = (c.hue + 180) % 360;
    const tilt = r.range(-0.6, 0.6);
    const flat = r.range(0.22, 0.38);
    const offset = r.range(0, Math.PI * 2);
    return [
      ...Array.from(
        { length: ball },
        (_, i) => particle(c, {
          angle: offset + i * GOLDEN_ANGLE,
          speed: SATURN_BALL * Math.sqrt((i + 0.5) / ball),
          decay
        })
      ),
      ...Array.from({ length: ring }, (_, i) => {
        const a = offset + i / ring * Math.PI * 2;
        const x = Math.cos(a);
        const y = Math.sin(a) * flat;
        const rx = x * Math.cos(tilt) - y * Math.sin(tilt);
        const ry = x * Math.sin(tilt) + y * Math.cos(tilt);
        return particle(c, { angle: Math.atan2(ry, rx), speed: SATURN_RING * Math.hypot(rx, ry), hue: ringHue, decay });
      })
    ];
  }, "saturn"),
  // One outline picked at random. Each spark launches at a point of the outline,
  // so the outline grows and drifts as a whole; one decay, so it fades as a whole.
  // A star's eyes are two small fireworks: sparks around each eye's point.
  shapes: /* @__PURE__ */ __name((c) => {
    const r = c.random;
    const names = Object.keys(shapes);
    const name = names[r.int(0, names.length - 1)];
    const decay = inRange(r, c.options.decay);
    const eyeCount = name === "star" ? Math.min(c.count - 1, 2 * Math.max(3, Math.round(c.count * 0.08))) : 0;
    const shape = shapes[name](c.count - eyeCount, r);
    const eyes = shape.eyes ?? [];
    const eyeHue = (c.hue + 60) % 360;
    return [
      ...shape.points.map(([x, y]) => particle(c, { angle: Math.atan2(y, x), speed: SHAPE_SPEED * Math.hypot(x, y), decay })),
      ...Array.from({ length: eyes.length ? eyeCount : 0 }, (_, i) => {
        const [ex, ey] = eyes[i % eyes.length];
        const a = r.range(0, Math.PI * 2);
        const pop = r.range(0.3, 0.9);
        const vx = ex * SHAPE_SPEED + Math.cos(a) * pop;
        const vy = ey * SHAPE_SPEED + Math.sin(a) * pop;
        return particle(c, { angle: Math.atan2(vy, vx), speed: Math.hypot(vx, vy), hue: eyeHue, decay, flicker: true });
      })
    ];
  }, "shapes"),
  // A zoo animal's outline picked at random, facing left or right, built like
  // `shapes`. Twice the count, since legs, tails and trunks need the points.
  animals: /* @__PURE__ */ __name((c) => {
    const r = c.random;
    const names = Object.keys(animals);
    const name = names[r.int(0, names.length - 1)];
    const decay = inRange(r, c.options.decay);
    const facing = r.next() < 0.5 ? 1 : -1;
    return drawing(animals[name], c.count * 2).map(
      ([x, y]) => particle(c, { angle: Math.atan2(y, x * facing), speed: SHAPE_SPEED * Math.hypot(x, y), decay })
    );
  }, "animals")
};
function crackleSparks(parent, r, max) {
  return Array.from(
    { length: Math.max(0, Math.min(max, r.int(3, 5))) },
    () => new Particle({
      x: parent.x,
      y: parent.y,
      angle: r.range(0, Math.PI * 2),
      speed: r.range(1, 3),
      hue: parent.hue,
      brightness: 85,
      decay: r.range(0.06, 0.1),
      friction: 0.9,
      gravity: parent.gravity * 0.5,
      trail: 2,
      lineWidth: 1,
      flicker: true
    })
  );
}
__name(crackleSparks, "crackleSparks");

// src/engine.js
var STEP_MS = 1e3 / 60;
var MAX_FRAME_MS = 250;
var MAX_PENDING_STEPS = 1e4;
var _Engine = class _Engine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./options.js').Options} options live options object (updated in place)
   * @param {Random} random seeded generator for everything that shapes the show
   * @param {Partial<Env>} [env] injectable for tests
   */
  constructor(canvas, options, random, env = {}) {
    /** @type {string | undefined} the unknown mouse.projectile already warned about */
    __publicField(this, "warnedProjectile");
    /** @type {ProjectileClass | undefined} set by Xploders */
    __publicField(this, "defaultProjectile");
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("xploders: canvas 2D context unavailable");
    this.ctx = ctx;
    this.options = options;
    this.random = random;
    this.calm = false;
    const flicker = new Random();
    this.flickerRandom = () => this.calm ? 1 : flicker.next();
    this.pointer = null;
    this.resolve = () => void 0;
    this.raf = env.raf ?? ((cb) => requestAnimationFrame(cb));
    this.caf = env.caf ?? ((id) => cancelAnimationFrame(id));
    this.now = env.now ?? (() => performance.now());
    this.trail = (env.createCanvas ?? createCanvas)(1, 1);
    const trailCtx = this.trail.getContext("2d");
    if (!trailCtx) throw new Error("xploders: canvas 2D context unavailable");
    this.trailCtx = /** @type {any} */
    trailCtx;
    this.projectiles = [];
    this.particles = [];
    this.width = 0;
    this.height = 0;
    this.trailDpr = 1;
    this.running = false;
    this.autoLaunch = false;
    this.launchClock = 0;
    this.launchAt = 0;
    this.accumulator = 0;
    this.lastTime = 0;
    this.pendingSteps = 0;
    this.visible = true;
    this.idleSteps = 0;
    this.drewDebug = false;
    this.frameId = null;
    this.onEmpty = null;
    this.onExplode = null;
    this.stepCount = 0;
    this.lastBurst = void 0;
    this.tick = this.tick.bind(this);
  }
  /**
   * Sets the drawing size in CSS pixels and the matching backing store.
   * @param {number} width
   * @param {number} height
   */
  resize(width, height) {
    const dpr = globalThis.devicePixelRatio || 1;
    this.width = Math.max(0, width);
    this.height = Math.max(0, height);
    this.trailDpr = this.options.trailResolution === "half" ? Math.min(dpr, Math.max(1, dpr / 2)) : dpr;
    for (
      const [c, ctx, ratio] of
      /** @type {const} */
      [
        [this.canvas, this.ctx, dpr],
        [this.trail, this.trailCtx, this.trailDpr]
      ]
    ) {
      c.width = Math.round(this.width * ratio);
      c.height = Math.round(this.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    this.options.boundaries.width = this.width;
    this.options.boundaries.height = this.height;
  }
  get empty() {
    return this.projectiles.length === 0 && this.particles.length === 0;
  }
  startLoop() {
    if (this.running) return;
    this.running = true;
    this.lastTime = this.now();
    this.accumulator = 0;
    this.frameId = this.raf(this.tick);
  }
  stopLoop() {
    this.running = false;
    if (this.frameId !== null) this.caf(this.frameId);
    this.frameId = null;
  }
  clear() {
    this.projectiles.length = 0;
    this.particles.length = 0;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.trailCtx.clearRect(0, 0, this.width, this.height);
  }
  /** @param {number} now */
  tick(now) {
    if (!this.running) return;
    this.accumulator += Math.min(Math.max(0, now - this.lastTime), MAX_FRAME_MS);
    this.lastTime = now;
    try {
      while (this.accumulator >= STEP_MS) {
        this.step();
        this.accumulator -= STEP_MS;
        this.pendingSteps = Math.min(this.pendingSteps + 1, MAX_PENDING_STEPS);
        this.idleSteps = this.empty ? this.idleSteps + 1 : 0;
      }
      if (this.pendingSteps > 0 && this.shouldDraw()) {
        this.draw(this.pendingSteps);
        this.pendingSteps = 0;
      }
    } catch (error) {
      console.error("xploders: a frame failed", error);
      this.accumulator = 0;
      this.pendingSteps = 0;
    }
    if (this.running) this.frameId = this.raf(this.tick);
    if (this.empty && this.onEmpty) this.onEmpty();
  }
  /**
   * Whether a frame would show anything new: not while the canvas is out of view,
   * nor once the sky has been empty long enough for its trails to fade out (unless
   * the boundaries outline is, or was last, showing). Skipped steps are drawn later,
   * so the trails fade by the same amount either way.
   */
  shouldDraw() {
    if (!this.visible) return false;
    if (this.options.boundaries.debug || this.drewDebug) return true;
    return !(this.empty && this.idleSteps > this.fadeSteps());
  }
  /** Steps for a trail to fade below one 8-bit level at the `opacity` option's rate. */
  fadeSteps() {
    const o = this.options.opacity;
    if (!(o > 0) || o >= 1) return 1;
    return Math.ceil(Math.log(1 / 256) / Math.log(1 - o)) + 1;
  }
  /** One fixed 1/60 s step of the whole show. */
  step() {
    this.stepCount++;
    const o = this.options;
    if (this.pointer?.active && o.mouse.click && this.projectiles.length < o.mouse.max) {
      const Cls = this.resolve(o.mouse.projectile);
      if (Cls) this.launch(1, Cls);
      else if (this.warnedProjectile !== o.mouse.projectile) {
        this.warnedProjectile = o.mouse.projectile;
        console.warn(`xploders: mouse.projectile "${o.mouse.projectile}" is not a registered type; nothing launched`);
      }
    }
    if (this.autoLaunch && !this.calm && o.intensity > 0) {
      this.launchClock += STEP_MS * o.intensity * Math.PI / 1e3;
      if (this.launchClock > this.launchAt) {
        this.launch(1);
        this.launchClock = 0;
        this.launchAt = inRange(this.random, o.delay, true);
      }
    }
    const projectiles = this.projectiles;
    this.projectiles = [];
    for (const p of projectiles) {
      if (p.exploded) continue;
      try {
        p.update();
        if (p.shouldExplode()) {
          p.exploded = true;
          this.lastBurst = void 0;
          p.explode(this);
          this.onExplode?.(p, this.lastBurst);
        } else {
          this.projectiles.push(p);
        }
      } catch (error) {
        console.error("xploders: removed a projectile that threw", error);
      }
    }
    const particles = this.particles;
    this.particles = [];
    let live = particles.length;
    let failed = 0;
    let firstError;
    for (const p of particles) {
      try {
        if (p.update() && p instanceof Particle) {
          const sparks = crackleSparks(p, this.random, Math.floor(this.options.maxParticles) - live + 1);
          this.particles.push(...sparks);
          live += sparks.length;
        }
      } catch (error) {
        if (!failed++) firstError = error;
        live--;
        continue;
      }
      if (p.dead) live--;
      else this.particles.push(p);
    }
    if (failed) console.error(`xploders: removed ${failed} particle(s) that threw`, firstError);
  }
  /** @returns {number} how many more particles fit under maxParticles */
  capacity() {
    return Math.max(0, Math.floor(this.options.maxParticles) - this.particles.length);
  }
  /**
   * Launches projectiles from `rocketsPoint` at the bottom edge towards random
   * targets inside the boundaries, as fireworks-js does.
   * @param {number} count
   * @param {ProjectileClass} [Cls] defaults to the class registered as 'rocket'
   * @param {Record<string, any>} [extra] merged into each projectile's init (e.g. chicken options)
   */
  launch(count, Cls = this.defaultProjectile, extra = {}) {
    if (!Cls || this.width <= 0 || this.height <= 0) return;
    const o = this.options;
    const r = this.random;
    const a = this.targetArea();
    for (let i = 0; i < count && this.projectiles.length < o.maxProjectiles; i++) {
      const x = this.width * inRange(r, o.rocketsPoint, true) / 100;
      const target = this.pointer?.target() ?? {
        x: r.int(Math.min(a.left, a.right), Math.max(a.left, a.right)),
        y: r.int(Math.min(a.top, a.bottom), Math.max(a.top, a.bottom))
      };
      const size = { width: this.width, height: this.height };
      const hue = inRange(r, o.hue, true);
      this.projectiles.push(new Cls({ x, y: this.height, target, size, hue, options: o, random: r, engine: this, ...extra }));
    }
  }
  /**
   * Where random targets go, CSS px from the canvas's top left: `boundaries` margins,
   * with fireworks-js's box (right margin twice `x`, bottom at half the height) where
   * `right` or `bottom` is null.
   * @returns {{left: number, top: number, right: number, bottom: number}}
   */
  targetArea() {
    const b = this.options.boundaries;
    return {
      left: b.x,
      top: b.y,
      right: b.right == null ? b.width - b.x * 2 : b.width - b.right,
      bottom: b.bottom == null ? b.height * 0.5 : b.height - b.bottom
    };
  }
  /**
   * Adds an explosion's particles, trimmed to fit under `maxParticles`.
   * @param {number} x
   * @param {number} y
   * @param {number} hue
   * @param {import('./options.js').BurstStyle} [style] defaults to the `burst` option
   * @param {number} [size] how far it spreads, 1 by default
   * @param {number} [particles] how many sparks, the `particles` option by default (a small burst wants fewer)
   */
  burst(x, y, hue, style, size = 1, particles = this.options.particles) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const o = this.options;
    const choice = style ?? (Array.isArray(o.burst) ? this.random.pick(o.burst) : o.burst);
    const make = bursts[choice] ?? bursts.peony;
    this.lastBurst = bursts[choice] ? choice : "peony";
    const count = Math.min(Math.floor(particles), this.capacity());
    if (count <= 0) return;
    this.particles.push(...make({ x, y, hue, count, options: o, random: this.random, calm: this.calm, size }).slice(0, this.capacity()));
  }
  /**
   * Adds particles of any kind (feathers...), as many as fit under `maxParticles`.
   * @param {ParticleLike[]} particles
   */
  addParticles(particles) {
    this.particles.push(...particles.slice(0, this.capacity()));
  }
  /** @param {number} steps physics steps since the last draw */
  draw(steps) {
    const { ctx, trailCtx: tc, width, height, options: o } = this;
    if (width <= 0 || height <= 0 || this.canvas.width === 0 || this.canvas.height === 0) return;
    const fade = 1 - (1 - o.opacity) ** steps;
    tc.globalCompositeOperation = "destination-out";
    tc.fillStyle = `rgba(0, 0, 0, ${fade})`;
    tc.fillRect(0, 0, width, height);
    tc.globalCompositeOperation = "lighter";
    tc.lineCap = o.lineStyle;
    tc.lineJoin = "round";
    this.drawLayer(tc, "trail");
    tc.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.trail, 0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();
    this.drewDebug = o.boundaries.debug;
    if (o.boundaries.debug) {
      const a = this.targetArea();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(a.left, a.top, a.right - a.left, a.bottom - a.top);
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      for (const x of [a.left, a.right]) for (const y of [a.top, a.bottom]) ctx.fillRect(x - 3, y - 3, 6, 6);
    }
    this.drawLayer(ctx, "sprite");
  }
  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {'trail' | 'sprite'} layer
   */
  drawLayer(ctx, layer) {
    const behind = [];
    const front = [];
    for (const p of this.particles) if ((p.layer ?? "trail") === layer) (p.behind ? behind : front).push(p);
    let failed = this.drawParticles(ctx, behind);
    for (const p of this.projectiles) {
      if (p.layer !== layer) continue;
      try {
        p.draw(ctx);
      } catch (error) {
        console.error("xploders: removed a projectile that threw while drawing", error);
        this.projectiles = this.projectiles.filter((q) => q !== p);
      }
    }
    failed += this.drawParticles(ctx, front);
    if (failed) this.particles = this.particles.filter((p) => !p.dead);
  }
  /**
   * Draws particles; one that throws is marked dead and the first error logged.
   * @param {CanvasRenderingContext2D} ctx
   * @param {ParticleLike[]} list
   * @returns {number} how many failed
   */
  drawParticles(ctx, list) {
    let failed = 0;
    for (const p of list) {
      try {
        p.draw(ctx, this.flickerRandom);
      } catch (error) {
        if (!failed++) console.error("xploders: removed a particle that threw while drawing", error);
        p.dead = true;
      }
    }
    return failed;
  }
};
__name(_Engine, "Engine");
var Engine = _Engine;

// src/options.js
function defaultOptions() {
  return {
    intensity: 30,
    delay: { min: 30, max: 60 },
    rocketsPoint: { min: 50, max: 50 },
    traceSpeed: 10,
    acceleration: 1.05,
    traceLength: 3,
    hue: { min: 0, max: 360 },
    particles: 50,
    explosion: 5,
    friction: 0.95,
    gravity: 1.5,
    decay: { min: 0.015, max: 0.03 },
    brightness: { min: 50, max: 80 },
    flickering: 50,
    lineWidth: { trace: { min: 1, max: 2 }, explosion: { min: 1, max: 3 } },
    lineStyle: "round",
    opacity: 0.5,
    boundaries: { x: 50, y: 50, right: null, bottom: null, width: 0, height: 0, debug: false },
    autoresize: true,
    burst: "peony",
    maxParticles: 4e3,
    maxProjectiles: 100,
    mouse: { click: false, move: false, max: 1, projectile: "rocket" },
    reducedMotion: "auto",
    trailResolution: "full",
    theme: "64bit"
  };
}
__name(defaultOptions, "defaultOptions");
var UNSAFE_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var isPlainObject = /* @__PURE__ */ __name((v) => typeof v === "object" && v !== null && !Array.isArray(v), "isPlainObject");
function deepMerge(target, source) {
  const t2 = target;
  for (const [key, value] of Object.entries(source)) {
    if (value === void 0 || UNSAFE_KEYS.has(key)) continue;
    if (isPlainObject(value) && isPlainObject(t2[key])) deepMerge(t2[key], value);
    else t2[key] = Array.isArray(value) ? [...value] : value;
  }
  return target;
}
__name(deepMerge, "deepMerge");

// src/themes.js
var DEFAULT_THEME = "64bit";
var THEMES = ["64bit", "retro"];
function pickTheme(themes, name) {
  const art = name && themes[name] || themes[DEFAULT_THEME] || Object.values(themes)[0];
  if (!art) throw new Error("xploders: a character has no art in any theme");
  return art;
}
__name(pickTheme, "pickTheme");

// src/projectile.js
var _Projectile = class _Projectile {
  /** @param {ProjectileInit} init */
  constructor({ x, y, target, size, hue, options, random, engine, theme }) {
    this.engine = engine;
    this.x = x;
    this.y = y;
    this.target = target;
    this.size = size;
    this.layer = "trail";
    this.hue = hue;
    this.theme = theme ?? options.theme ?? DEFAULT_THEME;
    this.options = options;
    this.random = random;
    this.age = 0;
    this.exploded = false;
    this.burst = void 0;
    const g = _Projectile.gravity;
    const rise = Math.max(0, y - target.y);
    const v = (g + Math.sqrt(g * g + 8 * g * rise)) / 2;
    this.vy = -v;
    const steps = rise > 0 ? v / g : 1;
    this.vx = (target.x - x) / steps;
  }
  update() {
    this.vy += _Projectile.gravity;
    this.moveTo(this.x + this.vx, this.y + this.vy);
    this.age++;
  }
  /**
   * Subclasses move through this rather than assigning `x`/`y` (in a JS
   * subclass, that assignment would declare a new property for the type checker).
   * @param {number} x
   * @param {number} y
   */
  moveTo(x, y) {
    this.x = x;
    this.y = y;
  }
  /** Default trigger: the top of the arc. */
  shouldExplode() {
    return this.vy >= 0;
  }
  /**
   * Called once when `shouldExplode` first returns true.
   * @param {import('./engine.js').Engine} engine
   */
  explode(engine) {
    engine.burst(this.x, this.y, this.hue, this.burst);
  }
  /**
   * @param {CanvasRenderingContext2D} _ctx
   */
  draw(_ctx) {
  }
};
__name(_Projectile, "Projectile");
/** Downward acceleration of the default arc, px/step^2. */
__publicField(_Projectile, "gravity", 0.15);
var Projectile = _Projectile;

// src/projectiles/rocket.js
var _Rocket = class _Rocket extends Projectile {
  /** @param {import('../projectile.js').ProjectileInit} init */
  constructor(init) {
    super(init);
    const { options: o } = init;
    this.sx = init.x;
    this.sy = init.y;
    this.speed = o.traceSpeed;
    this.acceleration = o.acceleration;
    this.angle = Math.atan2(init.target.y - init.y, init.target.x - init.x);
    this.totalDistance = Math.hypot(init.target.x - init.x, init.target.y - init.y);
    this.brightness = init.random.int(50, 70);
    this.arrived = false;
    this.lineWidth = inRange(init.random, o.lineWidth.trace);
    this.coordinates = Array.from({ length: Math.max(1, Math.floor(o.traceLength)) }, () => [init.x, init.y]);
  }
  update() {
    this.coordinates.pop();
    this.coordinates.unshift([this.x, this.y]);
    this.speed *= this.acceleration;
    const vx = Math.cos(this.angle) * this.speed;
    const vy = Math.sin(this.angle) * this.speed;
    if (Math.hypot(this.x + vx - this.sx, this.y + vy - this.sy) >= this.totalDistance) {
      this.moveTo(this.target.x, this.target.y);
      this.arrived = true;
    } else {
      this.moveTo(this.x + vx, this.y + vy);
    }
    this.age++;
  }
  shouldExplode() {
    return this.arrived;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const [tx, ty] = this.coordinates[this.coordinates.length - 1];
    ctx.beginPath();
    ctx.lineWidth = this.lineWidth;
    ctx.moveTo(tx, ty);
    ctx.lineTo(this.x, this.y);
    ctx.strokeStyle = `hsla(${this.hue}, 100%, ${this.brightness}%, 1)`;
    ctx.stroke();
  }
};
__name(_Rocket, "Rocket");
var Rocket = _Rocket;

// src/feather.js
var retroFeathers = Sprite.fromPixels(
  [
    ["...w", "..wg", ".wg.", "g..."],
    ["....", "wwww", ".ggg", "...."],
    ["w...", "gw..", ".gw.", "...g"]
  ],
  { ".": null, w: "#ffffff", g: "#c8c6d8" }
);
var _Feather = class _Feather {
  /** @param {FeatherInit} init */
  constructor({ x, y, scale, random: r, sprite = retroFeathers, pixelSize = 1 }) {
    const angle = r.range(0, Math.PI * 2);
    const speed = r.range(2.5, 6);
    this.baseX = x;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 1.5;
    this.scale = scale;
    this.sprite = sprite;
    this.pixelSize = pixelSize;
    this.swayAmp = r.range(6, 12);
    this.swayFreq = r.range(0.05, 0.08);
    this.phase = r.range(0, Math.PI * 2);
    this.life = r.int(120, 180);
    this.age = 0;
    this.dead = false;
    this.layer = "sprite";
  }
  /** @returns {boolean} never pops */
  update() {
    this.vx *= 0.92;
    this.vy = Math.min(this.vy * 0.92 + 0.05, _Feather.FALL_SPEED);
    this.baseX += this.vx;
    this.y += this.vy;
    this.age++;
    this.x = this.baseX + Math.sin(this.age * this.swayFreq + this.phase) * this.swayAmp;
    if (this.age >= this.life) this.dead = true;
    return false;
  }
  /** Which pose: the way it is swinging. */
  get frame() {
    const swing = Math.cos(this.age * this.swayFreq + this.phase);
    return swing > 0.35 ? 0 : swing < -0.35 ? 2 : 1;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const alpha = Math.min(1, (this.life - this.age) / _Feather.FADE_STEPS);
    this.sprite.draw(ctx, this.frame, this.x, this.y, { scale: this.scale * this.pixelSize, alpha });
  }
};
__name(_Feather, "Feather");
__publicField(_Feather, "FALL_SPEED", 0.7);
// px/step, slow and steady
__publicField(_Feather, "FADE_STEPS", 40);
var Feather = _Feather;

// src/art/chicken.js
var palette = {
  ".": null,
  k: "#2b1e24",
  // outline
  w: "#ffffff",
  // feathers
  g: "#c8c6d8",
  // shade
  s: "#8f8ca8",
  // deep shade
  r: "#e8323a",
  // comb and wattle
  y: "#f7b02f",
  // beak and feet
  o: "#c86f14"
  // beak and feet shade
};
var body = [
  "................",
  "..........r.r...",
  ".........krrrk..",
  "........kwwwwwk.",
  "........kwwwkwyy",
  "........kwwwwwko",
  ".kk.....kwwwwrk.",
  "kwwk....kwwwwrk.",
  "kwgwk..kwwwwwk..",
  "kwggwkkwwwwwwk..",
  ".kwgwwwwwwwwwk..",
  ".kwggwwwwwwwgk..",
  "..kgggwwwwwggk..",
  "...kkgggggggk...",
  ".....kykkyk.....",
  ".....yo..yo....."
];
var wingMid = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "....kkkkk.......",
  "...kwwwwgk......",
  "...kwwwggk......",
  "....kgggk.......",
  ".....kkk........",
  "................",
  "................"
];
var wingUp = [
  "................",
  "................",
  "...k.k.k........",
  "..kwkwkwk.......",
  "..kwwwwgk.......",
  "...kwwggk.......",
  "...kwggsk.......",
  "....kgssk.......",
  "....kssk........",
  ".....kk.........",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................"
];
var wingDown = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "....kkkkkk......",
  "....kwwwwgk.....",
  ".....kwggsk.....",
  "......kgsk......",
  ".......kk.......",
  "................"
];
var panicFace = [
  ".........r.r.r..",
  "................",
  "................",
  "................",
  "...........kk.yy",
  "...........kk..y",
  "..............yo",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................"
];
var ruffle = [
  "................",
  "................",
  "..............w.",
  "................",
  "................",
  "................",
  "w...............",
  "................",
  "................",
  "................",
  "...............w",
  "................",
  "................",
  "..............w.",
  "................",
  "................"
];
function compose(base, ...overlays) {
  return base.map(
    (row, y) => [...row].map((ch, x) => {
      let out = ch;
      for (const o of overlays) {
        const c = o[y][x];
        if (c === " ") out = ".";
        else if (c !== ".") out = c;
      }
      return out;
    }).join("")
  );
}
__name(compose, "compose");
var flapFrames = [compose(body, wingUp), compose(body, wingMid), compose(body, wingDown), compose(body, wingMid)];
var panicFrames = [compose(body, wingUp, panicFace, ruffle), compose(body, wingDown, panicFace)];

// src/art/paint.js
var LIGHT = (() => {
  const v = [-0.5, -0.65, 0.6];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();
function shade(nx, ny, steps, bias = 0) {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + bias;
  const t2 = Math.min(1, Math.max(0, (lit + 0.25) / 1.15));
  return Math.round((1 - t2) * (steps - 1));
}
__name(shade, "shade");
var _Grid = class _Grid {
  /**
   * @param {number} width
   * @param {number} height
   */
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.px = Array.from({ length: height }, () => Array(width).fill("."));
  }
  /** @param {number} x @param {number} y @param {string} ch */
  set(x, y, ch) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 0 && iy >= 0 && ix < this.width && iy < this.height) this.px[iy][ix] = ch;
  }
  /** @param {number} x @param {number} y */
  get(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height ? this.px[y][x] : ".";
  }
  /**
   * A filled ellipse shaded as a lit dome.
   * @param {number} cx
   * @param {number} cy
   * @param {number} rx
   * @param {number} ry
   * @param {string} ramp palette characters, light to dark
   * @param {{angle?: number, bias?: number, rim?: string, rimAt?: number, rimAll?: boolean, only?: (x: number, y: number) => boolean}} [opts]
   *   angle: radians clockwise; bias: brighter or darker; rim: a character for the outer band (from `rimAt`, 0 to 1,
   *   of the radius) on the side away from the light, or all round with `rimAll`; only: paint only where this is true
   */
  ellipse(cx, cy, rx, ry, ramp, { angle = 0, bias = 0, rim, rimAt = 0.82, rimAll = false, only } = {}) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const reach = Math.max(rx, ry) + 1;
    for (let y = Math.floor(cy - reach); y <= Math.ceil(cy + reach); y++) {
      for (let x = Math.floor(cx - reach); x <= Math.ceil(cx + reach); x++) {
        const dx = x - cx;
        const dy = y - cy;
        const u = (dx * c + dy * s) / rx;
        const v = (-dx * s + dy * c) / ry;
        const r2 = u * u + v * v;
        if (r2 > 1 || only && !only(x, y)) continue;
        const nx = u * c - v * s;
        const ny = u * s + v * c;
        const away = nx * LIGHT[0] + ny * LIGHT[1] < 0;
        if (rim && (away || rimAll) && r2 > rimAt * rimAt) this.set(x, y, rim);
        else this.set(x, y, ramp[shade(nx, ny, ramp.length, bias)]);
      }
    }
    return this;
  }
  /**
   * A filled polygon, shaded top to bottom across its own height (or one character).
   * @param {[number, number][]} points
   * @param {string} ramp light to dark; one character paints it flat
   */
  polygon(points, ramp) {
    const ys = points.map(([, y]) => y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    for (let y = Math.floor(top); y <= Math.ceil(bottom); y++) {
      const cy = y;
      const xs = [];
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[(i + 1) % points.length];
        if (y0 <= cy && y1 > cy || y1 <= cy && y0 > cy) xs.push(x0 + (cy - y0) / (y1 - y0) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      const t2 = bottom > top ? (cy - top) / (bottom - top) : 0;
      const ch = ramp[Math.min(ramp.length - 1, Math.floor(t2 * ramp.length))];
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.set(x, y, ch);
      }
    }
    return this;
  }
  /**
   * A one-pixel line.
   * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {string} ch
   */
  line(x0, y0, x1, y1, ch) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, ch);
    return this;
  }
  /**
   * Outlines the drawing: every empty pixel next to a painted one (up, down, left or right) gets `ch`.
   * @param {string} ch
   */
  outline(ch) {
    const edge = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.px[y][x] !== ".") continue;
        const near = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
        if (near.some((n) => n !== "." && n !== ch)) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.px[y][x] = ch;
    return this;
  }
  /** @returns {Grid} a copy to paint over */
  copy() {
    const g = new _Grid(this.width, this.height);
    g.px = this.px.map((row) => [...row]);
    return g;
  }
  /** @returns {string[]} the rows, for Sprite.fromPixels */
  rows() {
    return this.px.map((row) => row.join(""));
  }
};
__name(_Grid, "Grid");
var Grid = _Grid;

// src/art/chicken64.js
var palette2 = {
  ".": null,
  k: "#1e1418",
  // outline
  K: "#6b5a62",
  // lines inside the drawing
  W: "#ffffff",
  // feathers, light to dark
  w: "#f2eee6",
  v: "#dcd5c9",
  s: "#bbb1a3",
  d: "#8d8376",
  R: "#ff6e5c",
  // comb and wattle, light to dark
  r: "#e2323e",
  q: "#a3182a",
  Q: "#600c1a",
  Y: "#ffe37c",
  // beak and feet, light to dark
  y: "#f8b834",
  o: "#d3801e",
  O: "#8f4a0e",
  m: "#5e0e1c"
  // inside the beak
};
var SIZE = 48;
var FEATHERS = "Wwvsd";
var RED = "Rrq Q".replace(" ", "");
var GOLD = "YyoO";
function hen(wing, panic) {
  const g = new Grid(SIZE, SIZE);
  g.ellipse(11, 16, 6, 2.6, FEATHERS, { angle: -1.15, rim: "K" });
  g.ellipse(9, 20, 7, 3, FEATHERS, { angle: -0.85, rim: "K" });
  g.ellipse(8, 24, 7, 3, FEATHERS, { angle: -0.5, rim: "K" });
  for (const x of [19, 25]) {
    g.polygon(
      [
        [x - 1, 39],
        [x + 1, 39],
        [x + 1, 44],
        [x - 1, 44]
      ],
      GOLD.slice(1)
    );
    g.polygon(
      [
        [x - 3, 44],
        [x + 3, 44],
        [x + 4, 46],
        [x - 4, 46]
      ],
      GOLD
    );
  }
  g.ellipse(21, 30, 14, 11, FEATHERS);
  g.ellipse(29, 27, 8, 9, FEATHERS, { bias: 0.05 });
  g.ellipse(32, 19, 6, 7, FEATHERS, { bias: 0.1 });
  g.ellipse(35, 13, 6.5, 6, FEATHERS, { bias: 0.15 });
  const wings = {
    up: { cx: 18, cy: 16, rx: 9.5, ry: 4, angle: -1.25 },
    mid: { cx: 19, cy: 30, rx: 9.5, ry: 5, angle: 0.15 },
    down: { cx: 20, cy: 37, rx: 9.5, ry: 4, angle: 0.65 }
  };
  const wg = wings[wing];
  g.ellipse(wg.cx, wg.cy, wg.rx, wg.ry, "wvsd", { angle: wg.angle, rim: "K", rimAt: 0.86, rimAll: true });
  const c = Math.cos(wg.angle);
  const s = Math.sin(wg.angle);
  for (const across of [-0.3, 0.35]) {
    const bx = wg.cx - s * wg.ry * across;
    const by = wg.cy + c * wg.ry * across;
    g.line(bx - c * wg.rx * 0.15, by - s * wg.rx * 0.15, bx - c * wg.rx * 0.8, by - s * wg.rx * 0.8, "K");
  }
  g.ellipse(34, 8, 4, 1.6, RED);
  g.ellipse(31, 6.5, 2.2, 2.2, RED);
  g.ellipse(34, 5.3, 2.6, 2.6, RED);
  g.ellipse(37.2, 6.5, 2.2, 2.2, RED);
  g.ellipse(39.5, 19.5, 1.8, 2.7, RED);
  if (panic) {
    g.polygon(
      [
        [40, 10.5],
        [45.5, 11.5],
        [40, 13]
      ],
      GOLD.slice(0, 2)
    );
    g.polygon(
      [
        [40, 14],
        [44.5, 16.5],
        [40, 16.5]
      ],
      GOLD.slice(1, 3)
    );
    g.polygon(
      [
        [40, 13],
        [43, 13],
        [43, 14],
        [40, 14]
      ],
      "m"
    );
    g.ellipse(36.5, 11.5, 2.3, 2.3, "W");
    g.set(37, 12, "k");
    for (const [x, y] of [
      [34, 10],
      [34, 13],
      [39, 10],
      [39, 13],
      [36, 9],
      [37, 9],
      [36, 14],
      [37, 14]
    ]) {
      g.set(x, y, "K");
    }
    for (const [x0, y0, x1, y1] of [
      [27, 18, 25, 15],
      [12, 31, 9, 33],
      [30, 39, 32, 42],
      [17, 41, 15, 43]
    ]) {
      g.line(x0, y0, x1, y1, "v");
    }
  } else {
    g.polygon(
      [
        [40, 11],
        [45.5, 13.5],
        [40, 15.5]
      ],
      GOLD
    );
    g.line(41, 13.5, 44, 13.5, "O");
    g.set(36, 11, "k");
    g.set(37, 11, "k");
    g.set(36, 12, "k");
    g.set(37, 12, "k");
    g.set(36, 11, "W");
  }
  return g.outline("k").rows();
}
__name(hen, "hen");
var flapFrames2 = [hen("up", false), hen("mid", false), hen("down", false), hen("mid", false)];
var panicFrames2 = [hen("up", true), hen("down", true)];
function feather(angle) {
  const g = new Grid(12, 12);
  g.ellipse(6, 6, 5, 1.8, FEATHERS, { angle, rim: "K" });
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  g.line(6 - c * 5, 6 - s * 5, 6 + c * 4, 6 + s * 4, "s");
  return g.outline("k").rows();
}
__name(feather, "feather");
var featherFrames = [feather(-0.75), feather(0), feather(0.75)];

// src/projectiles/chicken.js
var FLAP_FPS = 12;
var PANIC_FPS = 20;
var _Chicken = class _Chicken extends Projectile {
  /** @param {import('../projectile.js').ProjectileInit & ChickenOptions} init */
  constructor(init) {
    super(init);
    const d = _Chicken.defaults;
    const r = init.random;
    this.layer = /** @type {const} */
    "sprite";
    this.art = pickTheme(new.target.themes, this.theme);
    this.scale = init.scale ?? d.scale;
    this.speed = init.speed ?? d.speed;
    this.panicSteps = init.panicSteps ?? d.panicSteps;
    this.featherCount = init.feathers ?? d.feathers;
    const flight = init.flight ?? d.flight;
    this.flight = flight === "random" ? r.next() < 0.5 ? "rise" : "cross" : flight;
    const half = this.art.sprite.frameWidth * this.art.pixelSize * this.scale / 2;
    if (this.flight === "cross") {
      const fromLeft = r.next() < 0.5;
      const startY = init.target.y + r.range(-40, 40);
      this.startX = fromLeft ? -half : init.size.width + half;
      this.startY = Math.min(Math.max(startY, half), Math.max(half, init.size.height * 0.6));
    } else {
      this.startX = init.x;
      this.startY = init.y + half;
    }
    this.moveTo(this.startX, this.startY);
    const dx = init.target.x - this.startX;
    const dy = init.target.y - this.startY;
    this.distance = Math.hypot(dx, dy);
    this.dirX = this.distance ? dx / this.distance : 0;
    this.dirY = this.distance ? dy / this.distance : -1;
    this.travelled = 0;
    this.flip = dx < 0 || dx === 0 && r.next() < 0.5;
    this.bobAmp = this.scale;
    this.bobRate = FLAP_FPS / 4 * 2 * Math.PI / 60;
    this.panicAge = -1;
    this.flash = false;
  }
  get panicking() {
    return this.panicAge >= 0;
  }
  update() {
    this.age++;
    if (this.panicking) {
      this.panicAge++;
      const r = this.random;
      const shake = Math.max(1, this.scale / 2);
      this.moveTo(this.target.x + r.range(-shake, shake), this.target.y + r.range(-shake, shake));
      this.flash = !this.engine?.calm && this.panicAge % 6 < 2;
      return;
    }
    this.travelled = Math.min(this.distance, this.travelled + this.speed);
    const bob = Math.sin(this.age * this.bobRate) * this.bobAmp;
    this.moveTo(
      this.startX + this.dirX * this.travelled - this.dirY * bob,
      this.startY + this.dirY * this.travelled + this.dirX * bob
    );
    if (this.travelled >= this.distance) this.panicAge = 0;
  }
  shouldExplode() {
    return this.panicking && this.panicAge >= this.panicSteps;
  }
  /** @param {import('../engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, this.hue, this.burst);
    engine.addParticles(
      Array.from(
        { length: this.featherCount },
        () => new Feather({
          x: this.x,
          y: this.y,
          scale: Math.max(1, this.scale - 1),
          random: this.random,
          sprite: this.art.feather,
          pixelSize: this.art.feather ? this.art.pixelSize : 1
        })
      )
    );
  }
  /** Index into its theme's sprite for the current step. */
  get frame() {
    if (this.panicking) return 4 + Math.floor(this.panicAge * PANIC_FPS / 60) % 2;
    return Math.floor(this.age * FLAP_FPS / 60) % 4;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    this.art.sprite.draw(ctx, this.frame, this.x, this.y, { scale: this.scale * this.art.pixelSize, flip: this.flip, flash: this.flash });
  }
};
__name(_Chicken, "Chicken");
/** Defaults for every chicken; per launch: `show.launch('chicken', 1, {flight: 'cross'})`. */
__publicField(
  _Chicken,
  "defaults",
  /** @type {Required<ChickenOptions>} */
  {
    flight: "random",
    scale: 3,
    speed: 3,
    panicSteps: 30,
    feathers: 16
  }
);
/**
 * Art per theme. Frames 0-3 flap (up, mid, down, mid), 4-5 panic, facing right. Replace a theme's
 * `sprite` with your own art in the same layout, or add a theme under a new name.
 * @type {Record<string, ChickenArt>}
 */
__publicField(_Chicken, "themes", {
  "64bit": {
    sprite: Sprite.fromPixels([...flapFrames2, ...panicFrames2], palette2),
    pixelSize: 1 / 3,
    feather: Sprite.fromPixels(featherFrames, palette2)
  },
  retro: { sprite: Sprite.fromPixels([...flapFrames, ...panicFrames], palette), pixelSize: 1 }
});
var Chicken = _Chicken;

// src/art/font.js
var font = {
  J: ["..#", "..#", "..#", "#.#", ".##"],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  G: [".##", "#..", "#.#", "#.#", ".##"],
  O: [".#.", "#.#", "#.#", "#.#", ".#."],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"],
  "-": ["...", "...", "###", "...", "..."],
  "!": [".#.", ".#.", ".#.", "...", ".#."]
};
function stamp(grid, text, ink, x0, y0) {
  for (const ch of text) {
    const glyph = font[ch];
    if (!glyph) throw new Error(`xploders: no glyph for "${ch}"`);
    glyph.forEach((line, dy) => {
      for (let dx = 0; dx < line.length; dx++) if (line[dx] === "#") grid[y0 + dy][x0 + dx] = ink;
    });
    x0 += glyph[0].length + 1;
  }
}
__name(stamp, "stamp");
function textWidth(text) {
  return [...text].reduce((w, ch) => w + (font[ch]?.[0].length ?? 3) + 1, -1);
}
__name(textWidth, "textWidth");

// src/art/jug.js
var palette3 = {
  ".": null,
  k: "#2b1e24",
  // outline
  B: "#7a3f1d",
  // brown glaze
  b: "#a35a2a",
  // glaze highlight
  d: "#4f2611",
  // glaze shade
  c: "#efe2c0",
  // cream stoneware
  h: "#fbf4e0",
  // cream highlight
  s: "#c9b48a",
  // cream shade
  u: "#2f4fa8",
  // cobalt lettering
  m: "#c8281e",
  // red lettering
  n: "#b98a4e",
  // cork
  N: "#8a6232",
  // cork shade
  r: "#d8d0b8",
  // rag
  q: "#a39a80",
  // rag shade
  R: "#e8401c",
  // flame edge
  o: "#ffa21f",
  // flame
  y: "#fff27a",
  // flame core
  w: "#ffffff"
  // flame heart
};
var WIDTH = 31;
var CENTER = 15;
var CORK_ROW = 9;
var halfWidths = [2, 2, 2, 3, 4, 6, 8, 10, 11, 12, 13, ...Array(16).fill(14), 13, 13, 12, 10];
var HEIGHT = CORK_ROW + halfWidths.length;
var GLAZE_END = CORK_ROW + 11;
var lettering = [
  { text: "JUG-O-", colour: "u", row: 23 },
  { text: "BOOM", colour: "m", row: 29 }
];
var flameA = ["...R...", "..RoR..", ".RoyoR.", ".oywyo.", ".oywyo.", "..oyo..", "...o..."];
var flameB = ["..R....", ".RoR...", ".Royo..", ".oywyoR", ".oywyo.", "..oyo..", "...o..."];
var flameC = flameB.map((row) => [...row].reverse().join(""));
function blank() {
  return Array.from({ length: HEIGHT }, () => Array(WIDTH).fill("."));
}
__name(blank, "blank");
function paintJug() {
  const g = blank();
  halfWidths.forEach((hw, i) => {
    const y = CORK_ROW + i;
    const left = CENTER - hw;
    const right = CENTER + hw;
    const last = i === halfWidths.length - 1;
    for (let x = left; x <= right; x++) {
      if (y < CORK_ROW + 3) {
        g[y][x] = x === left || x === right ? "k" : x === right - 1 ? "N" : "n";
        continue;
      }
      if (last || x === left || x === right) {
        g[y][x] = "k";
        continue;
      }
      const drip = y === GLAZE_END && [4, 5, 11, 18, 19, 24].includes(x);
      const glazed = y < GLAZE_END || drip;
      if (glazed) g[y][x] = x === left + 1 || x === left + 2 ? "b" : x >= right - 2 ? "d" : "B";
      else g[y][x] = x === left + 1 ? "h" : x >= right - 2 || y >= HEIGHT - 3 ? "s" : "c";
    }
  });
  for (let x = CENTER - 2; x <= CENTER + 2; x++) g[CORK_ROW + 3][x] = "d";
  for (const [dy, x] of [
    [3, 19],
    [3, 20],
    [3, 21],
    [3, 22],
    [3, 23],
    [4, 24],
    [5, 25],
    [6, 26],
    [7, 27],
    [8, 28],
    [9, 28]
  ]) {
    const y = CORK_ROW + dy;
    g[y][x] = "k";
    if (g[y][x + 1] === ".") g[y][x + 1] = "d";
  }
  g[CORK_ROW - 1][CENTER - 1] = "r";
  g[CORK_ROW - 1][CENTER] = "q";
  g[CORK_ROW - 1][CENTER + 1] = "r";
  g[CORK_ROW - 2][CENTER] = "r";
  for (const { text, colour, row } of lettering) stamp(g, text, colour, CENTER - Math.floor(textWidth(text) / 2), row);
  return g;
}
__name(paintJug, "paintJug");
function withFlame(jug3, flame) {
  const g = jug3.map((row) => [...row]);
  const x0 = CENTER - 3;
  flame.forEach((line, y) => {
    for (let dx = 0; dx < line.length; dx++) if (line[dx] !== ".") g[y][x0 + dx] = line[dx];
  });
  return g.map((row) => row.join(""));
}
__name(withFlame, "withFlame");
var jug = paintJug();
var frames = [withFlame(jug, flameA), withFlame(jug, flameB), withFlame(jug, flameC)];
var shardFrames = [
  ["kB.", "BBb", ".Bk"],
  [".kB", "kBB", "Bd."],
  ["Bb.", "dBk", "..."],
  ["kc.", "cch", ".ck"],
  [".kc", "kcs", "cs."],
  ["ch.", "sck", "..."]
];

// src/shard.js
var jugShards = Sprite.fromPixels(shardFrames, palette3);
var _Shard = class _Shard {
  /** @param {ShardInit} init */
  constructor({ x, y, scale, random: r, sprite = jugShards, pixelSize = 1 }) {
    const angle = r.range(0, Math.PI * 2);
    const speed = r.range(2, 7);
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 2.5;
    this.scale = scale;
    this.sprite = sprite;
    this.pixelSize = pixelSize;
    this.frame = r.int(0, sprite.frames - 1);
    this.rotation = r.range(0, Math.PI * 2);
    this.spin = r.range(-0.3, 0.3);
    this.life = r.int(70, 110);
    this.age = 0;
    this.dead = false;
    this.layer = "sprite";
  }
  /** @returns {boolean} never pops */
  update() {
    this.vx *= 0.99;
    this.vy += _Shard.GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    this.rotation += this.spin;
    this.age++;
    if (this.age >= this.life) this.dead = true;
    return false;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const alpha = Math.min(1, (this.life - this.age) / _Shard.FADE_STEPS);
    this.sprite.draw(ctx, this.frame, this.x, this.y, { scale: this.scale * this.pixelSize, alpha, rotation: this.rotation });
  }
};
__name(_Shard, "Shard");
__publicField(_Shard, "GRAVITY", 0.22);
// px/step^2
__publicField(_Shard, "FADE_STEPS", 30);
var Shard = _Shard;

// src/art/jug64.js
var palette4 = {
  ".": null,
  k: "#1e1418",
  // outline
  g: "#ffe9cf",
  // glaze glint
  H: "#c97a42",
  // glaze, light to dark
  b: "#a35a2a",
  B: "#7a3f1d",
  d: "#4f2611",
  D: "#2e1408",
  h: "#fffaf0",
  // cream stoneware, light to dark
  c: "#efe2c0",
  C: "#dccaa0",
  s: "#c0aa80",
  S: "#8f7a55",
  u: "#3557b8",
  // cobalt lettering and its shadow
  U: "#1b2c66",
  m: "#d22d20",
  // red lettering and its shadow
  M: "#7a140e",
  n: "#c99a5c",
  // cork, light to dark
  N: "#9a7040",
  P: "#6a4a26",
  r: "#e6dfca",
  // rag, light to dark
  q: "#b0a68a",
  Q: "#7e7560",
  R: "#e8401c",
  // flame, outside in
  o: "#ff9a1f",
  y: "#ffe36a",
  w: "#fffbe8"
};
var WIDTH2 = 93;
var HEIGHT2 = 120;
var CENTER2 = 46;
var K = 3;
var CORK_ROW2 = 9 * K;
var RETRO_HALF = [2, 2, 2, 3, 4, 6, 8, 10, 11, 12, 13, ...Array(16).fill(14), 13, 13, 12, 10];
var GLAZE = "gHbBdD";
var CREAM = "hcCsS";
function halfWidth(y) {
  const t2 = Math.min(RETRO_HALF.length - 1, Math.max(0, (y - CORK_ROW2 - 1) / K));
  const i = Math.floor(t2);
  const f = t2 - i;
  const a = RETRO_HALF[i];
  const b = RETRO_HALF[Math.min(RETRO_HALF.length - 1, i + 1)];
  return (a + (b - a) * f) * K + 1;
}
__name(halfWidth, "halfWidth");
function glazeEnd(x) {
  let drip = 0;
  for (const rx of [4, 5, 11, 18, 19, 24]) drip = Math.max(drip, 4 * Math.exp(-(((x - (rx * K + 1)) / 2.2) ** 2)));
  return 20 * K + Math.sin(x * 0.45) * 0.8 + drip;
}
__name(glazeEnd, "glazeEnd");
function letter(g, text, ink, shadow, y0) {
  const k = 2;
  const width = [...text].reduce((w, ch) => w + (font[ch][0].length + 1) * k, -k);
  for (
    const [dx, dy, col] of
    /** @type {[number, number, string][]} */
    [
      [1, 1, shadow],
      [0, 0, ink]
    ]
  ) {
    let x0 = CENTER2 - Math.floor(width / 2);
    for (const ch of text) {
      const glyph = font[ch];
      glyph.forEach((line, gy) => {
        for (let gx = 0; gx < line.length; gx++) {
          if (line[gx] !== "#") continue;
          for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) g.set(x0 + gx * k + i + dx, y0 + gy * k + j + dy, col);
        }
      });
      x0 += (glyph[0].length + 1) * k;
    }
  }
}
__name(letter, "letter");
function paintJug2() {
  const g = new Grid(WIDTH2, HEIGHT2);
  const handle = [
    [3, 19],
    [3, 23],
    [4, 24.5],
    [5, 25.6],
    [6, 26.6],
    [7, 27.5],
    [8, 28],
    [9.5, 28]
  ].map(([dy, x]) => [x * K + 1, (9 + dy) * K + 1]);
  for (let i = 0; i + 1 < handle.length; i++) {
    const [x0, y0] = handle[i];
    const [x1, y1] = handle[i + 1];
    for (let w = -2; w <= 2; w++) g.line(x0 + w * 0.3, y0 + w, x1 + w * 0.3, y1 + w, w < 0 ? "H" : w > 1 ? "D" : "B");
  }
  const bodyTop = CORK_ROW2;
  const bottom = HEIGHT2 - 2;
  for (let y = bodyTop; y <= bottom; y++) {
    const hw = halfWidth(y);
    for (let x = Math.ceil(CENTER2 - hw); x <= Math.floor(CENTER2 + hw); x++) {
      const nx = (x - CENTER2) / hw;
      if (y < CORK_ROW2 + 3 * K) {
        g.set(x, y, "nNP"[shade(nx, -0.3, 3)]);
        continue;
      }
      if (y < CORK_ROW2 + 4 * K) {
        g.set(x, y, "bBd"[shade(nx, 0, 3)]);
        continue;
      }
      const ny = Math.max(-0.6, Math.min(0.85, (y - 88) / 34));
      if (y < glazeEnd(x)) {
        g.set(x, y, GLAZE[Math.max(1, shade(nx * 0.95, ny * 0.6 - 0.2, GLAZE.length, -0.35))]);
      } else {
        g.set(x, y, CREAM[shade(nx * 0.95, ny, CREAM.length)]);
      }
    }
  }
  for (let y = CORK_ROW2 + 5 * K; y < 57; y++) {
    const x = Math.round(CENTER2 - halfWidth(y) * 0.52);
    const end = y < CORK_ROW2 + 7 * K || y > 53;
    g.set(x, y, end ? "H" : "g");
    g.set(x + 1, y, "H");
  }
  letter(g, "JUG-O-", "u", "U", 23 * K - 1);
  letter(g, "BOOM", "m", "M", 29 * K);
  g.ellipse(CENTER2, CORK_ROW2 - 3, 5, 3, "rqQ");
  g.ellipse(CENTER2 - 1, CORK_ROW2 - 7, 2.5, 3, "rqQ", { angle: 0.3 });
  return g;
}
__name(paintJug2, "paintJug");
function withFlame2(jug3, lean, grow) {
  const g = jug3.copy();
  const base = CORK_ROW2 - 8;
  for (
    const [scale, ch] of
    /** @type {[number, string][]} */
    [
      [1, "R"],
      [0.75, "o"],
      [0.5, "y"],
      [0.25, "w"]
    ]
  ) {
    const h = 15 * grow * scale + 2;
    const r = 5.5 * scale + 1;
    for (let i = 0; i <= 20; i++) {
      const t2 = i / 20;
      const cx = CENTER2 + lean * 3 * t2 * t2;
      const cy = base - t2 * h + r * 0.4;
      const rr = r * Math.sqrt(1 - t2) * (1 - 0.15 * t2);
      g.ellipse(cx, cy, Math.max(0.6, rr), Math.max(0.6, rr * 0.9), ch);
    }
  }
  return g.outline("k").rows();
}
__name(withFlame2, "withFlame");
var jug2 = paintJug2();
var frames2 = [withFlame2(jug2, 0, 1), withFlame2(jug2, -1, 0.92), withFlame2(jug2, 1, 0.96)];
function shard(points, ramp) {
  const g = new Grid(9, 9);
  g.polygon(points, ramp);
  return g.outline("k").rows();
}
__name(shard, "shard");
var shardFrames2 = [
  shard(
    [
      [1, 2],
      [6, 1],
      [7, 5],
      [3, 7]
    ],
    "HbBd"
  ),
  shard(
    [
      [2, 1],
      [7, 3],
      [5, 7],
      [1, 5]
    ],
    "bBdD"
  ),
  shard(
    [
      [1, 3],
      [7, 2],
      [4, 7]
    ],
    "HbB"
  ),
  shard(
    [
      [1, 2],
      [6, 1],
      [7, 6],
      [2, 7]
    ],
    "hcCs"
  ),
  shard(
    [
      [2, 1],
      [7, 4],
      [3, 7],
      [1, 4]
    ],
    "cCsS"
  ),
  shard(
    [
      [1, 1],
      [7, 3],
      [3, 7]
    ],
    "hcC"
  )
];

// src/projectiles/jug.js
var FLAME_FPS = 12;
var WICK = 17;
var _Jug = class _Jug extends Projectile {
  /** @param {import('../projectile.js').ProjectileInit & JugOptions} init */
  constructor(init) {
    const d = _Jug.defaults;
    const scale = init.scale ?? d.scale;
    const r = init.random;
    const x = init.size.width * inRange(r, init.launchPoint ?? d.launchPoint) / 100;
    const art = pickTheme(new.target.themes, init.theme ?? init.options.theme);
    super({ ...init, x, y: init.y + art.sprite.frameHeight * art.pixelSize * scale / 2 });
    this.art = art;
    this.layer = /** @type {const} */
    "sprite";
    this.scale = scale;
    this.shardCount = init.shards ?? d.shards;
    this.burst = init.burst ?? "fireball";
    this.burstSize = init.burstSize ?? d.burstSize;
    const direction = this.vx > 0 ? 1 : this.vx < 0 ? -1 : r.next() < 0.5 ? 1 : -1;
    this.spin = direction * (init.spin ?? d.spin) * r.range(0.7, 1.3);
    this.rotation = r.range(-0.3, 0.3);
  }
  /** Where the wick flame is now, after the tumble. */
  get wick() {
    const reach = WICK * this.scale;
    return { x: this.x + Math.sin(this.rotation) * reach, y: this.y - Math.cos(this.rotation) * reach };
  }
  update() {
    super.update();
    this.rotation += this.spin;
    if (this.age % 3 === 0) this.engine?.addParticles([this.ember()]);
  }
  /** A spark off the burning wick, left behind as a trail. */
  ember() {
    const r = this.random;
    const { x, y } = this.wick;
    return new Particle({
      x,
      y,
      angle: r.range(0, Math.PI * 2),
      speed: r.range(0.3, 1.2),
      hue: r.range(25, 45),
      brightness: r.range(55, 70),
      decay: r.range(0.05, 0.09),
      friction: 0.92,
      gravity: -0.4,
      // drifts up, like sparks off a flame
      trail: 3,
      lineWidth: r.range(1, 2),
      flicker: true
    });
  }
  /** @param {import('../engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, this.hue, this.burst, this.burstSize);
    engine.addParticles(
      Array.from(
        { length: this.shardCount },
        () => new Shard({ x: this.x, y: this.y, scale: this.scale, random: this.random, sprite: this.art.shards, pixelSize: this.art.pixelSize })
      )
    );
  }
  /** Index into its theme's sprite for the current step. */
  get frame() {
    return Math.floor(this.age * FLAME_FPS / 60) % 3;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    this.art.sprite.draw(ctx, this.frame, this.x, this.y, { scale: this.scale * this.art.pixelSize, rotation: this.rotation });
  }
};
__name(_Jug, "Jug");
/** Defaults for every jug; per launch: `show.launch('jug', 1, {spin: 0})`. */
__publicField(
  _Jug,
  "defaults",
  /** @type {Required<Omit<JugOptions, 'burst'>>} */
  {
    scale: 2,
    spin: 0.05,
    shards: 12,
    burstSize: 3,
    launchPoint: { min: 10, max: 90 }
  }
);
/**
 * Art per theme. Frames 0-2: the wick flame flickering, upright, wick at the top. `shards`: the
 * stoneware pieces. Replace a theme's art, or add a theme under a new name.
 * @type {Record<string, import('../themes.js').ThemeArt & {shards: Sprite}>}
 */
__publicField(_Jug, "themes", {
  "64bit": {
    sprite: Sprite.fromPixels(frames2, palette4),
    pixelSize: 1 / 3,
    shards: Sprite.fromPixels(shardFrames2, palette4)
  },
  retro: { sprite: Sprite.fromPixels(frames, palette3), pixelSize: 1, shards: jugShards }
});
var Jug = _Jug;

// src/milk.js
var _Milk = class _Milk {
  /** @param {MilkInit} init */
  constructor({ x, y, scale, random: r, glint = false }) {
    const angle = r.range(0, Math.PI * 2);
    const speed = r.range(2, 8);
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 2;
    this.radius = r.range(0.6, 1.3) * scale;
    this.glint = glint;
    this.life = r.int(40, 70);
    this.age = 0;
    this.dead = false;
    this.layer = "sprite";
  }
  get alpha() {
    return Math.min(1, (this.life - this.age) / _Milk.FADE_STEPS);
  }
  /** @returns {boolean} never pops */
  update() {
    this.vx *= 0.98;
    this.vy += _Milk.GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    this.age++;
    if (this.age >= this.life) this.dead = true;
    return false;
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    const alpha = this.alpha;
    if (!(alpha > 0)) return;
    const speed = Math.hypot(this.vx, this.vy);
    const stretch = 1 + Math.min(1, speed / 8);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.atan2(this.vy, this.vx));
    ctx.beginPath();
    ctx.ellipse(0, 0, this.radius * stretch, this.radius, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#fbfdff";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(120, 140, 170, 0.6)";
    ctx.stroke();
    if (this.glint) {
      ctx.beginPath();
      ctx.ellipse(-this.radius * stretch * 0.15, this.radius * 0.35, this.radius * stretch * 0.7, this.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(190, 205, 230, 0.55)";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(this.radius * stretch * 0.35, -this.radius * 0.4, this.radius * 0.35, this.radius * 0.25, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
    ctx.restore();
  }
};
__name(_Milk, "Milk");
__publicField(_Milk, "GRAVITY", 0.25);
// px/step^2
__publicField(_Milk, "FADE_STEPS", 20);
var Milk = _Milk;

// src/art/cow.js
var palette5 = {
  ".": null,
  k: "#2b1e24",
  // outline and spots
  w: "#ffffff",
  // hide
  g: "#c8c6d8",
  // hide shade
  p: "#f4a3b4",
  // nose, ear, udder
  P: "#c8607a",
  // nostrils, tongue
  h: "#efe2c0",
  // horns
  n: "#5a4636",
  // hooves
  r: "#e8323a",
  // open mouth
  // steak
  D: "#8a4a22",
  // grilled meat
  d: "#5e2e12",
  // grill marks
  f: "#e9c79a",
  // fat rim
  b: "#f6f0e2"
  // bone
};
var WIDTH3 = 24;
var HEIGHT3 = 16;
var body2 = [
  "........................",
  ".................h....h.",
  ".............kk.kkkkkkkk",
  ".............kpkkwkkwwwk",
  "..kkkkkkkkkkkkkkkwkwwkwk",
  ".kwwkkkwwwwwkkwwwwwwwwwk",
  "kkwkkkkwwwwkkkwwwwpppppk",
  "kkgwkkwwwwwwkkwwwkpPpPpk",
  "kkgwwwwwwkwwwwwwwkpppppk",
  "kkggwwwwwwwwwwwggkkkkkk.",
  ".kgggwwwwwwwwwgggk......",
  "..kgggggggppggggkk......"
];
var excitedHead = (
  /** @type {[number, number, string][]} */
  [
    [21, 4, "k"],
    [21, 5, "k"],
    [17, 8, "kpkrrk"],
    [17, 9, ".krPPk"],
    [18, 10, "kkkk"]
  ]
);
var LEGS = [2, 6, 11, 15];
function paintLegs(g, kick) {
  LEGS.forEach((x, i) => {
    const shift = [0, 0, kick[i] > 0 ? 1 : kick[i] < 0 ? -1 : 0, kick[i]];
    for (let row = 12; row < HEIGHT3; row++) {
      const dx = shift[row - 12];
      const hoof = row === HEIGHT3 - 1;
      g[row][x + dx] = "k";
      g[row][x + dx + 1] = hoof ? "n" : "w";
      g[row][x + dx + 2] = "k";
    }
    g[11][x + 1] = g[11][x + 1] === "p" ? "p" : "g";
  });
}
__name(paintLegs, "paintLegs");
function cow(kick, excited = false) {
  const g = [...body2.map((row) => [...row]), ...Array.from({ length: HEIGHT3 - body2.length }, () => Array(WIDTH3).fill("."))];
  paintLegs(g, kick);
  if (excited) {
    for (const [x, y, line] of excitedHead) {
      for (let dx = 0; dx < line.length; dx++) if (line[dx] !== ".") g[y][x + dx] = line[dx];
    }
  }
  return g.map((row) => row.join(""));
}
__name(cow, "cow");
var floatFrames = [cow([0, 0, 0, 0]), cow([-1, 1, -1, 1]), cow([0, 0, 0, 0]), cow([1, -1, 1, -1])];
var mooFrames = [cow([-1, -1, 1, 1], true), cow([1, 1, -1, -1], true)];
var HEAD = { x: 20, y: 4 };
var MOO = "MOO!";
var BUBBLE_BODY = 5 + 4;
var BUBBLE_WIDTH = textWidth(MOO) + 6;
var BUBBLE_HEIGHT = BUBBLE_BODY + 3;
function bubble(side) {
  const w = BUBBLE_WIDTH;
  const g = Array.from({ length: BUBBLE_HEIGHT }, () => Array(w).fill("."));
  const last = BUBBLE_BODY - 1;
  for (let y = 0; y < BUBBLE_BODY; y++) {
    for (let x = 0; x < w; x++) {
      const outerCorner = (y === 0 || y === last) && (x === 0 || x === w - 1);
      const innerCorner = (y === 1 || y === last - 1) && (x === 1 || x === w - 2);
      const edge = y === 0 || y === last || x === 0 || x === w - 1;
      if (!outerCorner) g[y][x] = edge || innerCorner ? "k" : "w";
    }
  }
  stamp(g, MOO, "k", 3, 2);
  const tail = (
    /** @type {[number, number, string][]} */
    [
      [4, last, "w"],
      [5, last, "w"],
      [3, last + 1, "k"],
      [4, last + 1, "w"],
      [5, last + 1, "k"],
      [2, last + 2, "k"],
      [3, last + 2, "k"],
      [4, last + 2, "k"],
      [1, last + 3, "k"]
    ]
  );
  for (const [x, y, px] of tail) g[y][side === "left" ? x : w - 1 - x] = px;
  return g.map((row) => row.join(""));
}
__name(bubble, "bubble");
var bubbleFrames = [bubble("left"), bubble("right")];
var steak = ["..kkkkkk.", ".kfbbbbDk", "kDDdbDdDk", "kDdDbDDdk", "kdDDbdDDk", ".kDdbDdk.", "..kkkkk.."];
var steakFrames = [steak, steak.map((row) => [...row].reverse().join(""))];

// src/art/cow64.js
var palette6 = {
  ".": null,
  k: "#1e1418",
  // outline
  W: "#ffffff",
  // hide, light to dark
  w: "#f1eee8",
  v: "#d9d4cc",
  s: "#b4ada3",
  X: "#4a4450",
  // spots, light to dark
  x: "#2c2732",
  z: "#17131b",
  p: "#ffb3c2",
  // nose, ear, udder, light to dark
  P: "#f08aa2",
  q: "#c45a76",
  h: "#f6ead0",
  // horns
  H: "#c9b48c",
  n: "#6b5444",
  // hooves
  N: "#3e2f25",
  r: "#e8323a",
  // open mouth
  R: "#7a1020",
  // the bubble
  b: "#ffffff",
  B: "#dfe3ec",
  g: "#8b90a0",
  // lettering shadow
  // steak
  D: "#9a5428",
  // grilled meat, light to dark
  d: "#7a3f1c",
  e: "#55270f",
  G: "#2e1408",
  // grill marks
  f: "#f0d3a6",
  // fat rim
  F: "#d4ae7c",
  o: "#fbf6ea",
  // bone, light to dark
  O: "#d8cdb6"
};
var WIDTH4 = 72;
var HEIGHT4 = 48;
var HIDE = "Wwvs";
var SPOT = "Xxz";
var PINK = "pPq";
var HEAD2 = { x: 61, y: 13 };
var LEGS2 = [10, 22, 37, 49];
function leg(g, x, kick, far) {
  const ramp = far ? "vs" : "Wwv";
  const foot = x + kick * 3;
  g.polygon(
    [
      [x - 3, 30],
      [x + 3, 30],
      [foot + 3, 43],
      [foot - 3, 43]
    ],
    ramp
  );
  g.polygon(
    [
      [foot - 3, 43],
      [foot + 3, 43],
      [foot + 3, 46],
      [foot - 3, 46]
    ],
    "nN"
  );
}
__name(leg, "leg");
function cow2(kick, excited) {
  const g = new Grid(WIDTH4, HEIGHT4);
  leg(g, LEGS2[1], kick[1], true);
  leg(g, LEGS2[3], kick[3], true);
  g.line(8, 15, 5, 22, "v");
  g.line(5, 22, 4, 29, "v");
  g.line(9, 15, 6, 22, "s");
  g.ellipse(4, 31, 2.2, 3, SPOT);
  g.ellipse(30, 22, 23, 11, HIDE);
  g.ellipse(50, 18, 8, 9, HIDE, { bias: 0.05 });
  g.ellipse(61, 15, 8, 9, HIDE, { bias: 0.1 });
  const onHide = /* @__PURE__ */ __name((x, y) => "Wwvs".includes(g.get(x, y)), "onHide");
  g.ellipse(20, 17, 8, 5, SPOT, { angle: 0.3, only: onHide });
  g.ellipse(38, 25, 6, 4.5, SPOT, { angle: -0.2, only: onHide });
  g.ellipse(10, 24, 4, 5.5, SPOT, { only: onHide });
  g.ellipse(46, 15, 3.5, 3, SPOT, { only: onHide });
  g.ellipse(56.5, 8.5, 3, 2.5, SPOT, { angle: 0.4, only: onHide });
  g.ellipse(31, 33, 4.5, 3, PINK);
  leg(g, LEGS2[0], kick[0], false);
  leg(g, LEGS2[2], kick[2], false);
  g.ellipse(56, 4.5, 1.6, 2.6, "hH", { angle: -0.4 });
  g.ellipse(67, 4.5, 1.6, 2.6, "hH", { angle: 0.4 });
  g.ellipse(51, 9, 4, 2.2, PINK, { angle: -0.5 });
  g.ellipse(65.5, 22, 6, 5, PINK);
  g.set(64, 21, "q");
  g.set(68, 21, "q");
  if (excited) {
    g.ellipse(62, 12, 3.2, 3.6, "k");
    g.ellipse(62, 12, 2.2, 2.6, "W");
    g.set(62, 12, "k");
    g.set(62, 13, "k");
    g.ellipse(65, 28, 4, 3, "rR");
    g.ellipse(65.5, 29.5, 2.2, 1.3, "Pq");
  } else {
    g.ellipse(62.5, 12.5, 1.7, 2, "z");
    g.set(62, 11, "W");
    g.line(62, 26, 68, 26, "q");
  }
  return g.outline("k").rows();
}
__name(cow2, "cow");
var floatFrames2 = [cow2([0, 0, 0, 0], false), cow2([-1, 1, -1, 1], false), cow2([0, 0, 0, 0], false), cow2([1, -1, 1, -1], false)];
var mooFrames2 = [cow2([-1, -1, 1, 1], true), cow2([1, 1, -1, -1], true)];
var BUBBLE_WIDTH2 = 69;
var BUBBLE_HEIGHT2 = 36;
var BUBBLE_BODY2 = 27;
function bubble2(side) {
  const g = new Grid(BUBBLE_WIDTH2, BUBBLE_HEIGHT2);
  const near = /* @__PURE__ */ __name((x) => side === "left" ? x : BUBBLE_WIDTH2 - 1 - x, "near");
  g.ellipse(34, 13, 32.5, 12.5, "bbbB");
  g.polygon(
    [
      [near(10), BUBBLE_BODY2 - 6],
      [near(18), BUBBLE_BODY2 - 3],
      [near(4), BUBBLE_HEIGHT2 - 2]
    ],
    "bB"
  );
  const k = 3;
  const text = "MOO!";
  const width = [...text].reduce((w, ch) => w + (font[ch][0].length + 1) * k, -k);
  for (
    const [dx, dy, ink] of
    /** @type {[number, number, string][]} */
    [
      [1, 1, "g"],
      [0, 0, "k"]
    ]
  ) {
    let x0 = 35 - Math.floor(width / 2);
    for (const ch of text) {
      const glyph = font[ch];
      glyph.forEach((line, gy) => {
        for (let gx = 0; gx < line.length; gx++) {
          if (line[gx] !== "#") continue;
          for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) g.set(x0 + gx * k + i + dx, 6 + gy * k + j + dy, ink);
        }
      });
      x0 += (glyph[0].length + 1) * k;
    }
  }
  return g.outline("k").rows();
}
__name(bubble2, "bubble");
var bubbleFrames2 = [bubble2("left"), bubble2("right")];
function steak2() {
  const g = new Grid(27, 21);
  g.ellipse(13, 10.5, 12, 8.5, "fF");
  g.ellipse(13.5, 11, 10.5, 7, "Dde", { bias: 0.1 });
  for (const off of [-8, -2, 4, 10]) {
    for (let i = 0; i <= 14; i++) {
      const x = Math.round(7 + off + 4 * i / 14);
      const y = 4 + i;
      if ("Dde".includes(g.get(x, y))) g.set(x, y, "G");
    }
  }
  g.polygon(
    [
      [6, 5],
      [20, 5],
      [20, 7],
      [6, 7]
    ],
    "oO"
  );
  g.polygon(
    [
      [12, 7],
      [14, 7],
      [14, 17],
      [12, 17]
    ],
    "oO"
  );
  return g.outline("k").rows();
}
__name(steak2, "steak");
var t = steak2();
var steakFrames2 = [t, t.map((row) => [...row].reverse().join(""))];

// src/projectiles/cow.js
var LEG_FPS = 10;
var MOO_FPS = 12;
var _Cow = class _Cow extends Projectile {
  /** @param {import('../projectile.js').ProjectileInit & CowOptions} init */
  constructor(init) {
    const d = _Cow.defaults;
    const r = init.random;
    const scale = init.scale ?? d.scale;
    const x = init.size.width * inRange(r, init.launchPoint ?? d.launchPoint) / 100;
    super({ ...init, x });
    this.layer = /** @type {const} */
    "sprite";
    this.art = pickTheme(new.target.themes, this.theme);
    this.scale = scale;
    this.speed = init.speed ?? d.speed;
    this.hoverSteps = init.hoverSteps ?? d.hoverSteps;
    this.mooSteps = init.mooSteps ?? d.mooSteps;
    this.steakCount = init.steaks ?? d.steaks;
    this.milkCount = init.milk ?? d.milk;
    this.startX = x;
    this.startY = init.y + this.art.sprite.frameHeight * this.art.pixelSize * scale / 2;
    this.moveTo(this.startX, this.startY);
    const distance = Math.hypot(init.target.x - this.startX, init.target.y - this.startY);
    this.floatSteps = Math.max(30, Math.round(distance / this.speed));
    this.flip = init.target.x < this.startX;
    this.bobRate = 2 * Math.PI / 50;
    this.phase = "float";
    this.phaseAge = 0;
  }
  get mooing() {
    return this.phase === "moo";
  }
  update() {
    if (this.phase === "float" && this.phaseAge >= this.floatSteps) this.next("hover");
    if (this.phase === "hover" && this.phaseAge >= this.hoverSteps) this.next("moo");
    this.age++;
    this.phaseAge++;
    const bob = Math.sin(this.age * this.bobRate) * this.scale;
    if (this.phase === "float") {
      const p = this.phaseAge / this.floatSteps;
      const eased = 1 - (1 - p) ** 3;
      this.moveTo(
        this.startX + (this.target.x - this.startX) * eased,
        this.startY + (this.target.y - this.startY) * eased + bob * p
      );
    } else if (this.phase === "hover") {
      this.moveTo(this.target.x, this.target.y + bob);
    } else if (this.engine?.calm) {
      this.moveTo(this.target.x, this.target.y);
    } else {
      const r = this.random;
      const shake = this.scale / 2;
      const bounce = -Math.abs(Math.sin(this.phaseAge * 0.5)) * this.scale * 2;
      this.moveTo(this.target.x + r.range(-shake, shake), this.target.y + bounce + r.range(-shake, shake));
    }
  }
  /** @param {'hover' | 'moo'} phase */
  next(phase) {
    this.phase = phase;
    this.phaseAge = 0;
  }
  shouldExplode() {
    return this.mooing && this.phaseAge >= this.mooSteps;
  }
  /** @param {import('../engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, this.hue, this.burst);
    const { x, y, random } = this;
    engine.addParticles([
      ...Array.from({ length: this.steakCount }, () => new Shard({ x, y, scale: Math.max(1, this.scale - 1), random, sprite: this.art.steaks, pixelSize: this.art.pixelSize })),
      ...Array.from({ length: this.milkCount }, () => new Milk({ x, y, scale: this.scale, random, glint: this.art.milkGlint }))
    ]);
  }
  /** Index into its theme's sprite for the current step. */
  get frame() {
    if (this.mooing) return 4 + Math.floor(this.phaseAge * MOO_FPS / 60) % 2;
    return Math.floor(this.age * LEG_FPS / 60) % 4;
  }
  /**
   * Where the speech bubble goes: above the head on the side the cow faces, or the
   * other side if that runs off the canvas, then kept inside it.
   * @returns {{x: number, y: number, frame: number, scale: number}} its centre, frame and scale
   */
  bubblePlace() {
    const s = this.scale * this.art.pixelSize;
    const pop = Math.min(1, 0.6 + 0.1 * this.phaseAge);
    const { sprite, head, bubble: bubble3 } = this.art;
    const headX = this.x + (this.flip ? -1 : 1) * (head.x + 0.5 - sprite.frameWidth / 2) * s;
    const headY = this.y + (head.y + 0.5 - sprite.frameHeight / 2) * s;
    const w = bubble3.frameWidth * s;
    const h = bubble3.frameHeight * s;
    const reach = w / 2 - s;
    let right = !this.flip;
    if (right && headX + reach + w / 2 > this.size.width) right = false;
    else if (!right && headX - reach - w / 2 < 0) right = true;
    const x = Math.min(Math.max(headX + (right ? reach : -reach), w / 2), Math.max(w / 2, this.size.width - w / 2));
    const y = Math.max(headY - 2 * s - h / 2, h / 2);
    return { x, y, frame: right ? 0 : 1, scale: s * pop };
  }
  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    this.art.sprite.draw(ctx, this.frame, this.x, this.y, { scale: this.scale * this.art.pixelSize, flip: this.flip });
    if (this.mooing) {
      const b = this.bubblePlace();
      this.art.bubble.draw(ctx, b.frame, b.x, b.y, { scale: b.scale });
    }
  }
};
__name(_Cow, "Cow");
/** Defaults for every cow; per launch: `show.launch('cow', 1, {scale: 4})`. */
__publicField(
  _Cow,
  "defaults",
  /** @type {Required<CowOptions>} */
  {
    scale: 3,
    speed: 3,
    hoverSteps: 18,
    mooSteps: 30,
    steaks: 8,
    milk: 16,
    launchPoint: { min: 10, max: 90 }
  }
);
/**
 * Art per theme. Frames 0-3 legs kicking, 4-5 excited (mouth open), facing right. `bubble`:
 * frame 0 with its tail on the left (for a bubble right of the head), 1 on the right. `steaks`:
 * the T-bones. `head`: where the head is, in sprite pixels, for placing the bubble. `milkGlint`:
 * shiny milk. Replace a theme's art, or add a theme under a new name.
 * @type {Record<string, import('../themes.js').ThemeArt & {bubble: Sprite, steaks: Sprite, head: {x: number, y: number}, milkGlint?: boolean}>}
 */
__publicField(_Cow, "themes", {
  "64bit": {
    sprite: Sprite.fromPixels([...floatFrames2, ...mooFrames2], palette6),
    pixelSize: 1 / 3,
    bubble: Sprite.fromPixels(bubbleFrames2, palette6),
    steaks: Sprite.fromPixels(steakFrames2, palette6),
    head: HEAD2,
    milkGlint: true
  },
  retro: {
    sprite: Sprite.fromPixels([...floatFrames, ...mooFrames], palette5),
    pixelSize: 1,
    bubble: Sprite.fromPixels(bubbleFrames, palette5),
    steaks: Sprite.fromPixels(steakFrames, palette5),
    head: HEAD
  }
});
var Cow = _Cow;

// src/pointer.js
var _Pointer = class _Pointer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./options.js').Options} options live options
   * @param {() => {width: number, height: number}} size the drawing size in CSS px
   * @param {() => void} onPress called when a hold starts with `click` on
   */
  constructor(canvas, options, size, onPress) {
    this.canvas = canvas;
    this.options = options;
    this.size = size;
    this.onPress = onPress;
    this.x = 0;
    this.y = 0;
    this.known = false;
    this.active = false;
    this.savedTouchAction = null;
    this.down = this.down.bind(this);
    this.up = this.up.bind(this);
    this.move = this.move.bind(this);
    this.leave = this.leave.bind(this);
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerleave", this.leave);
    this.sync();
  }
  /** Applies option changes: `touch-action: none` only while `click` is on, so dragging doesn't scroll. */
  sync() {
    const style = this.canvas.style;
    if (this.options.mouse.click && this.savedTouchAction === null) {
      this.savedTouchAction = style.touchAction ?? "";
      style.touchAction = "none";
    } else if (!this.options.mouse.click && this.savedTouchAction !== null) {
      style.touchAction = this.savedTouchAction;
      this.savedTouchAction = null;
    }
    if (!this.options.mouse.click) this.active = false;
  }
  /** @param {PointerEvent} e */
  locate(e) {
    const rect = this.canvas.getBoundingClientRect();
    const { width, height } = this.size();
    this.x = rect.width ? (e.clientX - rect.left) * width / rect.width : 0;
    this.y = rect.height ? (e.clientY - rect.top) * height / rect.height : 0;
    this.known = true;
  }
  /** @param {PointerEvent} e */
  down(e) {
    const { click, move } = this.options.mouse;
    if (!click && !move) return;
    this.locate(e);
    if (!click) return;
    this.active = true;
    try {
      this.canvas.setPointerCapture?.(e.pointerId);
    } catch {
    }
    this.onPress();
  }
  /** @param {PointerEvent} e */
  up(e) {
    if (this.active || this.options.mouse.move) this.locate(e);
    this.active = false;
  }
  /** @param {PointerEvent} e */
  move(e) {
    if (this.options.mouse.click || this.options.mouse.move) this.locate(e);
  }
  /** @param {PointerEvent} e */
  leave(e) {
    if (!this.canvas.hasPointerCapture?.(e.pointerId)) this.active = false;
    this.known = false;
  }
  /** @returns {{x: number, y: number} | null} where pointer-aware launches should aim */
  target() {
    const { move } = this.options.mouse;
    return this.active || move && this.known ? { x: this.x, y: this.y } : null;
  }
  dispose() {
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.down);
    c.removeEventListener("pointerup", this.up);
    c.removeEventListener("pointercancel", this.up);
    c.removeEventListener("pointermove", this.move);
    c.removeEventListener("pointerleave", this.leave);
    if (this.savedTouchAction !== null) c.style.touchAction = this.savedTouchAction;
    this.savedTouchAction = null;
    this.active = false;
  }
};
__name(_Pointer, "Pointer");
var Pointer = _Pointer;

// src/index.js
var registry = /* @__PURE__ */ new Map();
registry.set("rocket", Rocket);
registry.set("chicken", Chicken);
registry.set("jug", Jug);
registry.set("cow", Cow);
function typeName(p) {
  for (const [name, cls] of registry) if (cls === p.constructor) return name;
  return void 0;
}
__name(typeName, "typeName");
var isCanvas = /* @__PURE__ */ __name((el) => typeof /** @type {any} */
el.getContext === "function", "isCanvas");
var _Xploders = class _Xploders extends EventTarget {
  /**
   * @param {Element} target a canvas, or a container to create a canvas in
   * @param {XplodersOptions} [options]
   * @param {Partial<import('./engine.js').Env> & {matchMedia?: (query: string) => MediaQueryList}} [env]
   *   for tests: stand-ins for requestAnimationFrame, the clock, canvas creation and matchMedia
   */
  constructor(target, options = {}, env) {
    super();
    this.options = deepMerge(defaultOptions(), options);
    this.container = target;
    this.ownsCanvas = !isCanvas(target);
    if (isCanvas(target)) {
      this.canvas = target;
    } else {
      this.canvas = document.createElement("canvas");
      Object.assign(this.canvas.style, { display: "block", width: "100%", height: "100%" });
      target.append(this.canvas);
    }
    this.random = new Random(this.options.seed);
    this.engine = new Engine(this.canvas, this.options, this.random, env);
    this.engine.defaultProjectile = registry.get("rocket");
    this.engine.resolve = (name) => registry.get(name);
    this.engine.onExplode = (p, burst) => {
      const detail = { x: p.x, y: p.y, type: typeName(p), projectile: p, burst, hue: p.hue, step: this.engine.stepCount };
      this.dispatchEvent(new CustomEvent("explode", { detail }));
    };
    this.pointer = new Pointer(this.canvas, this.options, () => this.engine, () => this.pressed());
    this.engine.pointer = this.pointer;
    const matchMedia = env?.matchMedia ?? globalThis.matchMedia;
    this.reducedMotionQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    this.syncMotion = this.syncMotion.bind(this);
    this.reducedMotionQuery?.addEventListener?.("change", this.syncMotion);
    this.syncMotion();
    this.waiters = [];
    this.updateSize();
    this.resizeObserver = null;
    if (typeof ResizeObserver === "function") {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.options.autoresize) this.updateSize();
      });
      this.resizeObserver.observe(this.container);
    }
    this.visibilityObserver = null;
    if (typeof IntersectionObserver === "function") {
      this.visibilityObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) this.engine.visible = entry.isIntersecting;
      });
      this.visibilityObserver.observe(this.canvas);
    }
  }
  /**
   * Make a projectile type available to `launch` by name.
   * @param {string} name
   * @param {ProjectileClass} cls
   */
  static register(name, cls) {
    registry.set(name, cls);
  }
  /** Calm mode on or off, from the `reducedMotion` option and the visitor's setting. */
  syncMotion() {
    const mode = this.options.reducedMotion;
    this.engine.calm = mode === "always" || mode === "auto" && Boolean(this.reducedMotionQuery?.matches);
  }
  /** True while reduced motion has calmed the show. */
  get calm() {
    return this.engine.calm;
  }
  /** A pointer hold started: on a stopped show, run until the sky is empty, as `launch` does. */
  pressed() {
    if (!this.engine.running) {
      this.engine.autoLaunch = false;
      this.engine.onEmpty = () => this.stop();
      this.engine.startLoop();
    }
  }
  get isRunning() {
    return this.engine.running;
  }
  /** The live options object. */
  get currentOptions() {
    return this.options;
  }
  /** Runs the show, auto-launching at `intensity`. */
  start() {
    this.engine.onEmpty = null;
    this.engine.autoLaunch = true;
    this.engine.startLoop();
    return this;
  }
  /**
   * Stops and clears the show.
   * @param {boolean} [dispose] also stop following the size and remove a canvas this show created
   */
  stop(dispose = false) {
    this.engine.stopLoop();
    this.engine.autoLaunch = false;
    this.engine.onEmpty = null;
    this.engine.clear();
    if (dispose) {
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      this.visibilityObserver?.disconnect();
      this.visibilityObserver = null;
      this.pointer.dispose();
      this.reducedMotionQuery?.removeEventListener?.("change", this.syncMotion);
      if (this.ownsCanvas) this.canvas.remove();
    }
    for (const resolve of this.waiters.splice(0)) resolve();
    return this;
  }
  /** Freezes or resumes the show, keeping everything in the sky. */
  pause() {
    if (this.engine.running) this.engine.stopLoop();
    else this.engine.startLoop();
    return this;
  }
  /** Removes everything in the sky; the show keeps running. */
  clear() {
    this.engine.clear();
    return this;
  }
  /**
   * Launches rockets (`launch(5)`) or any registered type (`launch('chicken', 2)`).
   * `init` goes to each projectile, e.g. `launch('chicken', 1, {flight: 'cross'})`.
   * On a stopped show the loop runs until the sky is empty, without auto-launch.
   * @param {string | number} [typeOrCount]
   * @param {number} [count]
   * @param {Record<string, any>} [init]
   */
  launch(typeOrCount = 1, count = 1, init = {}) {
    const type = typeof typeOrCount === "string" ? typeOrCount : "rocket";
    const n = typeof typeOrCount === "number" ? typeOrCount : count;
    const Cls = registry.get(type);
    if (!Cls) throw new Error(`xploders: unknown projectile type "${type}"`);
    if (!this.engine.running) {
      this.engine.autoLaunch = false;
      this.engine.onEmpty = () => this.stop();
      this.engine.startLoop();
    }
    this.engine.launch(n, Cls, init);
    return this;
  }
  /**
   * Launches one projectile that explodes at (x, y), in CSS pixels from the canvas's top left.
   * @param {number} x
   * @param {number} y
   * @param {string} [type]
   * @param {Record<string, any>} [init]
   */
  launchAt(x, y, type = "rocket", init = {}) {
    return this.launch(type, 1, { ...init, target: { x, y } });
  }
  /**
   * Stops auto-launching and resolves once everything in the sky has burnt out.
   * @param {boolean} [dispose] as for `stop`
   * @returns {Promise<void>}
   */
  waitStop(dispose = false) {
    this.engine.autoLaunch = false;
    return new Promise((resolve) => {
      this.waiters.push(resolve);
      if (!this.engine.running || this.engine.empty) this.stop(dispose);
      else this.engine.onEmpty = () => this.stop(dispose);
    });
  }
  /** @param {XplodersOptions} options merged into the live options */
  updateOptions(options) {
    const trailResolution = this.options.trailResolution;
    deepMerge(this.options, options);
    if (this.options.trailResolution !== trailResolution) this.engine.resize(this.engine.width, this.engine.height);
    this.pointer.sync();
    this.syncMotion();
    return this;
  }
  /**
   * Resizes the drawing, by default to the canvas's own size on the page.
   * @param {{width?: number, height?: number}} [size] CSS pixels
   */
  updateSize(size = {}) {
    const measured = size.width === void 0 && size.height === void 0;
    const { width = this.canvas.clientWidth, height = this.canvas.clientHeight } = size;
    this.engine.resize(width, height);
    if (measured) {
      if (this.canvas.clientWidth !== width) this.canvas.style.width = `${width}px`;
      if (this.canvas.clientHeight !== height) this.canvas.style.height = `${height}px`;
    }
    return this;
  }
  /**
   * Where random targets go: the `boundaries` box, CSS px from the canvas's top left.
   * @returns {{left: number, top: number, right: number, bottom: number}}
   */
  get targetArea() {
    return this.engine.targetArea();
  }
  /** @param {Partial<import('./options.js').Boundaries>} boundaries */
  updateBoundaries(boundaries) {
    deepMerge(this.options.boundaries, boundaries);
    return this;
  }
};
__name(_Xploders, "Xploders");
/** The built-in art themes, the default ('64bit') first. A character's `themes` may add more. */
__publicField(_Xploders, "themes", THEMES);
var Xploders = _Xploders;
var index_default = Xploders;
export {
  Chicken,
  Cow,
  DEFAULT_THEME,
  Feather,
  Flame,
  Glow,
  Jug,
  Milk,
  Particle,
  Projectile,
  Random,
  Rocket,
  Shard,
  Smoke,
  Sprite,
  Xploders,
  bursts,
  index_default as default,
  defaultOptions,
  parsePixels,
  pickTheme
};
//# sourceMappingURL=xploders.mjs.map
