// What the battle page's chicken and cow throw when they burst, as in xploders-game (not in the library): eggs,
// homing steaks and milk jugs, ported from the game's FX (Chicken.swift, Cow.swift), plus Blast, an explosion
// the town's attackers set off (bombs, bolts). Each is a library projectile, so the show moves, draws and bursts
// it, and its `explode` event tells the page where to resolve its hit. Units: CSS px per 1/60 s step (the game's
// FX work in xploders px, which are CSS px here).
import { Projectile, Sprite, Cow, pickTheme } from './xploders.mjs'

// Original pixel art drawn for the demo.
const eggArt = Sprite.fromPixels(
  [['.kk.', 'kwwk', 'kwwk', 'kwgk', '.kk.']],
  { '.': null, k: '#5a4a3f', w: '#fff8ec', g: '#e6dcc8' },
)
const jugArt = Sprite.fromPixels(
  [['.kkk.', '.kbk.', 'kwwwk', 'kwbwk', 'kwwwk', 'kwwgk', '.kkk.']],
  { '.': null, k: '#2b3a55', w: '#ffffff', g: '#d8e2f0', b: '#4f7fd0' },
)

/**
 * Turns `vx, vy` toward a point, speeding up to `max` (the game's HomingSteak).
 * @param {{x: number, y: number, vx: number, vy: number}} p
 * @param {{x: number, y: number}} goal
 * @param {number} max
 * @param {number} turn share of the change taken each step
 */
export function steer(p, goal, max, turn) {
  const dx = goal.x - p.x
  const dy = goal.y - p.y
  const d = Math.max(1e-6, Math.hypot(dx, dy))
  const speed = Math.min(max, Math.hypot(p.vx, p.vy) + 0.25)
  p.vx += ((dx / d) * speed - p.vx) * turn
  p.vy += ((dy / d) * speed - p.vy) * turn
}

/** @typedef {import('../src/projectile.js').ProjectileInit & {floor?: number}} ThrownInit */

/** An egg from a burst chicken: thrown out, it falls, and splats when its time is up or it lands. */
export class Egg extends Projectile {
  /** @param {ThrownInit} init */
  constructor(init) {
    super({ ...init, target: { x: init.x, y: init.y } })
    const r = this.random
    const angle = r.range(0, Math.PI * 2)
    const speed = r.range(0.8, 2.4)
    this.life = r.int(14, 24)
    this.floor = init.floor ?? Infinity
    this.vx = Math.cos(angle) * speed
    this.vy = Math.sin(angle) * speed - 1
    this.layer = /** @type {const} */ ('sprite')
    this.hue = 50
  }

  shouldExplode() {
    if (this.y >= this.floor) {
      this.moveTo(this.x, this.floor)
      return true
    }
    return this.age >= this.life
  }

  /** @param {import('../src/engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, 50, 'peony', 0.25, 6)
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    eggArt.draw(ctx, 0, this.x, this.y, { scale: 2, rotation: Math.atan2(this.vy, this.vx) + Math.PI / 2 })
  }
}

/**
 * A steak from a burst cow: thrown out upward, it turns toward what `seek` gives (the page's aliens) and bursts
 * on arrival, on the ground or after 2.5 s.
 */
export class Steak extends Projectile {
  static maxSpeed = 7
  static turn = 0.14
  static life = 150
  static arrive = 5

  /** @param {ThrownInit & {seek?: (x: number, y: number) => {x: number, y: number} | null}} init */
  constructor(init) {
    super({ ...init, target: { x: init.x, y: init.y } })
    const r = this.random
    const angle = r.range(-Math.PI * 0.9, -Math.PI * 0.1)
    const speed = r.range(2, 3.5)
    this.frame = r.int(0, 1)
    this.floor = init.floor ?? Infinity
    this.seek = init.seek ?? (() => null)
    /** @type {{x: number, y: number} | null} */
    this.goal = null
    this.vx = Math.cos(angle) * speed
    this.vy = Math.sin(angle) * speed
    this.layer = /** @type {const} */ ('sprite')
    this.hue = 20
    this.art = pickTheme(Cow.themes, this.theme)
  }

  update() {
    this.age++
    this.goal = this.seek(this.x, this.y)
    if (this.goal) steer(this, this.goal, Steak.maxSpeed, Steak.turn)
    else this.vy += Projectile.gravity
    this.moveTo(this.x + this.vx, this.y + this.vy)
  }

  shouldExplode() {
    if (this.goal && Math.hypot(this.goal.x - this.x, this.goal.y - this.y) <= Steak.arrive) return true
    if (this.y >= this.floor) {
      this.moveTo(this.x, this.floor)
      return true
    }
    return this.age >= Steak.life
  }

  /** @param {import('../src/engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, this.hue, 'peony', 0.3, 8)
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    // twice the size of the cow's show steaks, as in the game, so they can be followed
    this.art.steaks.draw(ctx, this.frame, this.x, this.y, { scale: 4 * this.art.pixelSize, rotation: Math.atan2(this.vy, this.vx) })
  }
}

/** A milk jug from a burst cow: lobbed out, it bursts like a small grenade when its time is up or it lands. */
export class MilkJug extends Projectile {
  /** @param {ThrownInit} init */
  constructor(init) {
    super({ ...init, target: { x: init.x, y: init.y } })
    const r = this.random
    const angle = r.range(0, Math.PI * 2)
    const speed = r.range(1.5, 3.5)
    this.life = r.int(24, 40)
    this.rotation = r.range(0, Math.PI * 2)
    this.spin = r.range(-0.25, 0.25)
    this.floor = init.floor ?? Infinity
    this.vx = Math.cos(angle) * speed
    this.vy = Math.sin(angle) * speed - 2
    this.layer = /** @type {const} */ ('sprite')
    this.hue = 210
  }

  update() {
    super.update()
    this.rotation += this.spin
  }

  shouldExplode() {
    if (this.y >= this.floor) {
      this.moveTo(this.x, this.floor)
      return true
    }
    return this.age >= this.life
  }

  /** @param {import('../src/engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, 210, 'peony', 0.4, 12)
  }

  /** @param {CanvasRenderingContext2D} ctx */
  draw(ctx) {
    jugArt.draw(ctx, 0, this.x, this.y, { scale: 2, rotation: this.rotation })
  }
}

/** An explosion where a bomb or bolt hits the town: it bursts at once, and hurts no alien. */
export class Blast extends Projectile {
  /** @param {import('../src/projectile.js').ProjectileInit & {style?: import('../src/index.js').BurstStyle, blastSize?: number, sparks?: number}} init */
  constructor(init) {
    super({ ...init, target: { x: init.x, y: init.y } })
    this.style = init.style ?? 'fireball'
    this.blastSize = init.blastSize ?? 0.6
    this.sparks = init.sparks ?? 20
  }

  update() {
    this.age++
  }

  shouldExplode() {
    return true
  }

  /** @param {import('../src/engine.js').Engine} engine */
  explode(engine) {
    engine.burst(this.x, this.y, this.hue, this.style, this.blastSize, this.sparks)
  }
}
