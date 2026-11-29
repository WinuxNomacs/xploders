// The battle page's rules: aliens from xploders-game attack its home town, and the library's weapons fired at
// them hit as in the game. No DOM: battle.js draws it, test/range.test.js tests it.
// Units are xploders-game's: game pixels (drawn at SCALE CSS px each), y down from the top, seconds.
// Aliens' own behaviour is in aliens.js.
import * as art from './art/game/index.js'
import { stepAlien } from './aliens.js'

/** CSS px per game pixel: the game draws xploders at half a game pixel per pixel, so this keeps its proportions. */
export const SCALE = 2

/** The numbers, from xploders-game's Tuning.swift (2026-11-29) unless marked as the demo's own. */
export const TUNING = {
  dropSeconds: 9, // the game: about 9 at 22 px/s; here whatever the window's height
  sway: 10,
  fall: 300,
  person: { w: 9, h: 15, speed: [6, 10], turnRate: 0.15, walkShare: 0.8 },
  /** demo's own: how close a grunt or tank makes a person flee, how much faster they run, how long they stay down */
  flee: { near: 40, speed: 1.3 },
  downSeconds: 4,
  ground: 16,
  /** the game's screen: 220 px tall with the ground at 204; heights "below the top" are measured on it */
  gameGround: 204,
  /** demo's own: no more drops while this many aliens are alive, so an unattended page doesn't fill up */
  maxAliens: 12,
  /** demo's own: how long a dead alien stays, then fades; how long a dropped chute fades */
  corpseSeconds: 2,
  fadeSeconds: 1,
  flashSeconds: 0.08,
  bubbleFirst: 1,
  bubbleRegrow: 4,
  supportReach: 60,
  carryGap: 4,
  rescueSpeed: 16,
  building: { hp: 6, damagedBelow: 0.6 },
  /** demo's own: a building rebuilds after this long without a hit; a person carried off walks back in after this */
  rebuildSeconds: 10,
  returnSeconds: 3,
  bomb: { damage: 2, radius: 20 },
  bolt: { speed: 130, damage: 1, radius: 9, personChance: 0.3 },
}

/**
 * Each alien kind: hit box, hit points, its chute (art and canopy size) if it drops in, and on the ground its walk
 * speed, reach and attack interval (a wider alien reaches further by half its extra width).
 * @typedef {{w: number, h: number, hp: number, chute?: {art: ArtName, w: number, h: number}, walk?: number, reach?: number, attackEvery?: number, fallCost?: number, armour?: boolean}} Spec
 * @type {Record<AlienKind, Spec>}
 */
export const SPECS = {
  grunt: { w: 14, h: 20, hp: 1, chute: { art: 'chute', w: 30, h: 15 }, walk: 12, reach: 12, attackEvery: 1, fallCost: 1 },
  tank: { w: 22, h: 25, hp: 2, chute: { art: 'tankChute', w: 44, h: 20 }, walk: 6, reach: 16, attackEvery: 1.5, fallCost: 0.5, armour: true },
  bomber: { w: 40, h: 18, hp: 2 },
  abductor: { w: 32, h: 18, hp: 2 },
  flyer: { w: 22, h: 12, hp: 1 },
  support: { w: 28, h: 16, hp: 2 },
}

/** What each weapon's burst does: reach (game px), damage, whether it hits only the nearest, whether armour halves it. */
export const WEAPONS = {
  rocket: { reach: 11, damage: 1, single: true, armoured: true },
  jug: { reach: 22, damage: 2, single: false, armoured: false },
  chicken: { reach: 14, damage: 1, single: false, armoured: false },
  cow: { reach: 20, damage: 2, single: false, armoured: false },
  egg: { reach: 7, damage: 1, single: false, armoured: false },
  steak: { reach: 8, damage: 1, single: true, armoured: false },
  milkjug: { reach: 12, damage: 1, single: false, armoured: false },
}

/** How many eggs a chicken throws, steaks and milk jugs a cow. */
export const THROWS = { eggs: 8, steaks: 6, milkJugs: 3 }

/** Scenes: which aliens drop, by weight; the weapon that answers them. Invasion's weights are the demo's own. */
export const SCENES = {
  grunts: { label: 'Grunts', weapon: 'rocket', drops: { grunt: 1 } },
  tanks: { label: 'Tanks', weapon: 'jug', drops: { tank: 1 } },
  bombers: { label: 'Bombers', weapon: 'jug', drops: { bomber: 1 } },
  abductors: { label: 'Abductors', weapon: 'rocket', drops: { abductor: 1 } },
  flyers: { label: 'Fast flyers', weapon: 'cow', drops: { flyer: 1 } },
  supports: { label: 'Supports', weapon: 'chicken', drops: { support: 1, grunt: 3 } },
  invasion: { label: 'Invasion', weapon: 'rocket', drops: { grunt: 4, tank: 1, bomber: 1, abductor: 1, flyer: 1, support: 0.7 } },
}

/** demo's own: the most of each flying kind alive at once */
const MOST = { bomber: 3, abductor: 2, flyer: 3, support: 2 }

/** The home town's buildings in the game's order (Theme.swift). */
export const BUILDINGS = ['hometownBrickShops', 'hometownApartments', 'hometownTownHall', 'hometownDiner', 'hometownWaterTower']

/** @typedef {keyof typeof art} ArtName */
/** @typedef {'grunt' | 'tank' | 'bomber' | 'abductor' | 'flyer' | 'support'} AlienKind */
/** @typedef {keyof typeof WEAPONS} Weapon */

/**
 * @typedef {object} Alien
 * @property {AlienKind} kind
 * @property {number} x the bottom middle of its hit box, game px
 * @property {number} y
 * @property {number} hp
 * @property {number} level 0-2 (alien levels 1-3)
 * @property {'drift' | 'walk' | 'attack' | 'fly' | 'fall' | 'dead'} state
 * @property {boolean} dying falling dead (false: falling alive after a shot chute)
 * @property {number} vx
 * @property {number} vy
 * @property {number} age seconds since it came
 * @property {number} phase sway phase
 * @property {boolean} flip facing left
 * @property {string} anim
 * @property {number} animTime seconds into its animation
 * @property {number} flash seconds of hit flash left
 * @property {'none' | 'waiting' | 'up' | 'popped'} bubble a support's shield on it
 * @property {number} bubbleTime seconds until the bubble grows
 * @property {Person | null} target the person it goes for
 * @property {Building | null} goal the building it goes for
 * @property {number} timer seconds until its next act
 * @property {number} cooldown seconds until it may attack again
 * @property {boolean} struck whether this attack has landed its blow
 * @property {string} step its stage in its own behaviour (aliens.js)
 * @property {number} count stops made (fast flyer)
 * @property {number} stopX where it stops next (fast flyer)
 * @property {Person | null} captive the person it carries (abductor)
 * @property {number} alpha
 */

/**
 * @typedef {object} Person
 * @property {'man' | 'woman'} kind
 * @property {number} x
 * @property {number} y feet
 * @property {number} dir -1 or 1
 * @property {number} speed
 * @property {'walk' | 'flee' | 'down' | 'carried' | 'rescue'} state
 * @property {string} anim
 * @property {number} animTime
 * @property {number} downTime seconds lying down
 */

/**
 * @typedef {object} Building
 * @property {ArtName} name
 * @property {number} x middle
 * @property {number} w
 * @property {number} h
 * @property {number} hp
 * @property {number} sinceHit seconds
 */

/**
 * Bombs and bolts on their way, chutes left to fade, bubbles popping.
 * @typedef {object} Thing
 * @property {'bomb' | 'bolt' | 'chute' | 'pop'} kind
 * @property {ArtName} art
 * @property {string} anim
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} animTime
 * @property {number} alpha
 * @property {{x: number, y: number} | null} [aim] a bolt's goal
 * @property {Building | null} [building] what a bomb or bolt is going for
 * @property {number} [scale] a bubble's size
 */

/**
 * An explosion the town's attackers set off, for the page to show.
 * @typedef {{x: number, y: number, kind: 'bomb' | 'bolt'}} Boom
 */

/**
 * @param {{x: number, y: number}} p
 * @param {{left: number, top: number, right: number, bottom: number}} r
 */
export function distanceToRect(p, r) {
  const dx = Math.max(r.left - p.x, 0, p.x - r.right)
  const dy = Math.max(r.top - p.y, 0, p.y - r.bottom)
  return Math.hypot(dx, dy)
}

/** @param {Alien} a */
export function bodyRect(a) {
  const { w, h } = SPECS[a.kind]
  return { left: a.x - w / 2, right: a.x + w / 2, top: a.y - h, bottom: a.y }
}

/** @param {Alien} a @returns {{x: number, y: number}} */
export const centre = (a) => ({ x: a.x, y: a.y - SPECS[a.kind].h / 2 })

/** Where a dropping alien's chute art is anchored (its strings' bottom): at its shoulders. @param {Alien} a */
export const chuteAnchor = (a) => ({ x: a.x, y: a.y - SPECS[a.kind].h + 2 })

/** The chute's canopy: the top rows of its art. @param {Alien} a */
export function chuteRect(a) {
  const chute = /** @type {{art: ArtName, w: number, h: number}} */ (SPECS[a.kind].chute)
  const at = chuteAnchor(a)
  const top = at.y - (art[chute.art].anchor?.y ?? 0) + 1
  return { left: a.x - chute.w / 2, right: a.x + chute.w / 2, top, bottom: top + chute.h }
}

/** @param {ArtName} name */
export const frameSize = (name) => {
  const rows = art[name].anims[Object.keys(art[name].anims)[0]].frames[0]
  return { w: rows[0].length, h: rows.length }
}

/**
 * Where to draw a frame so its anchor (the bottom middle of its hit box) lands on (x, y): the frame's centre.
 * @param {ArtName} name
 * @param {number} x
 * @param {number} y
 * @param {boolean} [flip]
 */
export function placement(name, x, y, flip = false) {
  const { w, h } = frameSize(name)
  const ax = art[name].anchor?.x ?? w / 2
  const ay = art[name].anchor?.y ?? h
  return { x: flip ? x + ax - w / 2 : x - ax + w / 2, y: y - ay + h / 2 }
}

/**
 * The frame to show `time` seconds into an animation; `loop` false holds the last.
 * @param {ArtName} name
 * @param {string} anim
 * @param {number} time
 * @param {boolean} [loop]
 */
export function frameAt(name, anim, time, loop = true) {
  const { seconds, frames } = art[name].anims[anim]
  const f = Math.floor(time / seconds)
  return loop ? f % frames.length : Math.min(f, frames.length - 1)
}

/** @param {ArtName} name @param {string} anim */
export const duration = (name, anim) => art[name].anims[anim].seconds * art[name].anims[anim].frames.length

/** Animations played once (and held), not looped. */
const ONCE = new Set(['die', 'attack', 'grab', 'bomb', 'fire'])

/**
 * An alien's frame: its first animation looping while it falls alive, the one-off animations played once and held.
 * @param {Alien} a
 */
export function alienFrame(a) {
  if (a.state === 'fall' && !a.dying) return frameAt(a.kind, Object.keys(art[a.kind].anims)[0], a.age)
  return frameAt(a.kind, a.anim, a.animTime, !ONCE.has(a.anim))
}

/**
 * A person's frame; lying down: falling, flat, then the dizzy stars until they get up.
 * @param {Person} p
 */
export function personFrame(p) {
  if (p.state === 'rescue') return 0
  if (p.state !== 'down') return frameAt(p.kind, p.anim, p.animTime)
  const t = p.downTime
  if (t < 0.25 || t > TUNING.downSeconds - 0.25) return 0
  if (t < 0.5 || t > TUNING.downSeconds - 0.5) return 1
  return 2 + (Math.floor(t / 0.25) % 2)
}

/** @param {Building} b @returns {'intact' | 'damaged' | 'ruined'} */
export const buildingState = (b) => (b.hp <= 0 ? 'ruined' : b.hp < TUNING.building.hp * TUNING.building.damagedBelow ? 'damaged' : 'intact')

/** A bubble's size (times its art's) to cover an alien: the art fits a grunt; wider aliens get a wider one. @param {Alien} a */
export const bubbleScale = (a) => Math.max(1, (SPECS[a.kind].w + 8) / 27)

/**
 * Buildings along the ground: the home town's five in order, repeated while they fit, spaced evenly.
 * @param {number} width game px
 * @returns {{name: ArtName, x: number}[]} x is each building's middle
 */
export function layOutTown(width) {
  const gap = 6
  /** @type {ArtName[]} */
  const names = []
  let used = gap
  for (let i = 0; ; i++) {
    const name = /** @type {ArtName} */ (BUILDINGS[i % BUILDINGS.length])
    const w = frameSize(name).w
    if (used + w + gap > width) break
    names.push(name)
    used += w + gap
  }
  const total = names.reduce((sum, n) => sum + frameSize(n).w, 0)
  const space = (width - total) / (names.length + 1)
  let x = space
  return names.map((name) => {
    const w = frameSize(name).w
    const b = { name, x: x + w / 2 }
    x += w + space
    return b
  })
}

export class Range {
  /**
   * @param {object} opts
   * @param {number} opts.width game px
   * @param {number} opts.height game px
   * @param {import('../src/random.js').Random} opts.random
   * @param {number} [opts.dropEvery] seconds between drops; 0 drops none
   * @param {number | 'mix'} [opts.level] alien level 1-3, or a mix
   * @param {keyof typeof SCENES} [opts.scene]
   */
  constructor({ width, height, random, dropEvery = 2.5, level = 'mix', scene = 'grunts' }) {
    this.random = random
    this.dropEvery = dropEvery
    this.level = level
    /** @type {keyof typeof SCENES} */
    this.scene = scene
    /** @type {Alien[]} */
    this.aliens = []
    /** @type {Person[]} */
    this.people = []
    /** @type {Thing[]} */
    this.things = []
    /** @type {Building[]} */
    this.town = []
    /** @type {Boom[]} explosions since the page last took them */
    this.booms = []
    /** @type {number[]} when carried-off people walk back in */
    this.returns = []
    this.width = 0
    this.height = 0
    this.time = 0
    this.untilDrop = 1
    this.resize(width, height)
  }

  /** The ground's top: where feet stand. */
  get groundY() {
    return this.height - TUNING.ground
  }

  /**
   * A height given as "below the top" of the game's 220 px screen, here: the same height over the ground.
   * @param {number} belowTop
   */
  belowTop(belowTop) {
    return this.groundY - (TUNING.gameGround - belowTop)
  }

  /** The middle share of the width people walk in and aliens drop over. */
  get walkArea() {
    const margin = (this.width * (1 - TUNING.person.walkShare)) / 2
    return { left: margin, right: this.width - margin }
  }

  /** Not dead nor falling dead. @param {Alien} a */
  alive(a) {
    return a.state !== 'dead' && !(a.state === 'fall' && a.dying)
  }

  /**
   * @param {number} width game px
   * @param {number} height game px
   */
  resize(width, height) {
    const shift = this.height ? height - this.height : 0
    this.width = width
    this.height = height
    const old = this.town
    this.town = layOutTown(width).map(({ name, x }, i) => {
      const was = old[i]?.name === name ? old[i] : null
      const h = art[name].anchor?.y ?? frameSize(name).h
      return { name, x, w: frameSize(name).w, h, hp: was?.hp ?? TUNING.building.hp, sinceHit: was?.sinceHit ?? 0 }
    })
    const { left, right } = this.walkArea
    for (const p of this.people) {
      p.x = Math.min(Math.max(p.x, left), right)
      p.y = Math.min(p.y + shift, this.groundY)
    }
    for (const a of this.aliens) a.y = Math.min(a.y + shift, this.groundY)
    for (const t of this.things) t.y += shift
    const want = Math.max(6, Math.round(width / 100))
    this.people.length = Math.min(this.people.length, want)
    while (this.people.length + this.returns.length < want) this.addPerson()
  }

  /**
   * Adds a person walking, at a random spot or walking in from a side.
   * @param {boolean} [fromSide]
   */
  addPerson(fromSide = false) {
    const { left, right } = this.walkArea
    const [lo, hi] = TUNING.person.speed
    const dir = this.random.next() < 0.5 ? -1 : 1
    this.people.push({
      kind: this.people.length % 2 ? 'woman' : 'man',
      x: fromSide ? (dir > 0 ? left : right) : this.random.range(left, right),
      y: this.groundY,
      dir,
      speed: this.random.range(lo, hi),
      state: 'walk',
      anim: 'walk',
      animTime: this.random.range(0, 1),
      downTime: 0,
    })
  }

  /**
   * Starts a scene: clears the aliens and everything in flight, rebuilds the town, brings everyone back.
   * @param {keyof typeof SCENES} scene
   * @returns {string} the weapon that answers it
   */
  setScene(scene) {
    this.scene = scene
    this.aliens = []
    this.things = []
    this.booms = []
    this.returns = []
    this.people = []
    for (const b of this.town) [b.hp, b.sinceHit] = [TUNING.building.hp, 0]
    this.resize(this.width, this.height)
    this.untilDrop = 1
    return SCENES[scene].weapon
  }

  /**
   * A new alien with its fields set.
   * @param {AlienKind} kind
   * @param {number} x
   * @param {number} y
   * @param {Alien['state']} state
   * @returns {Alien}
   */
  make(kind, x, y, state) {
    const level = this.level === 'mix' ? this.random.int(0, 2) : this.level - 1
    return {
      kind, x, y, state, level, hp: SPECS[kind].hp, dying: false, vx: 0, vy: 0, age: 0,
      phase: this.random.range(0, Math.PI * 2), flip: false, anim: Object.keys(art[kind].anims)[0], animTime: 0,
      flash: 0, bubble: 'none', bubbleTime: 0, target: null, goal: null, timer: 0, cooldown: 0, struck: false,
      step: 'enter', count: 0, stopX: 0, captive: null, alpha: 1,
    }
  }

  /**
   * Drops an alien in, by default one of the scene's at random. Grunts and tanks parachute in over the walk area;
   * flying kinds come in from a side.
   * @param {AlienKind} [kind]
   * @param {number} [x] where a parachuter drops
   * @returns {Alien | null} null when the scene's aliens are all at their most
   */
  drop(kind, x) {
    const k = kind ?? this.pick()
    if (!k) return null
    let a
    if (SPECS[k].chute) {
      const { left, right } = this.walkArea
      a = this.make(k, x ?? this.random.range(left, right), -2, 'drift') // just above the top
    } else {
      const fromLeft = this.random.next() < 0.5
      a = this.make(k, fromLeft ? -30 : this.width + 30, 0, 'fly')
      a.flip = !fromLeft
      /** @type {Record<string, number[]>} how far below the top of the game's screen each flies in */
      const heights = { bomber: [50, 80], abductor: [40, 75], flyer: [40, 110], support: [28, 45] }
      const [lo, hi] = heights[k] ?? [40, 80]
      a.y = this.belowTop(this.random.range(lo, hi))
    }
    this.aliens.push(a)
    return a
  }

  /** One of the scene's kinds, by weight, leaving out flying kinds at their most; null when none may come. @returns {AlienKind | null} */
  pick() {
    const drops = Object.entries(SCENES[this.scene].drops).filter(([kind]) => {
      const most = MOST[/** @type {keyof typeof MOST} */ (kind)]
      return !most || this.aliens.filter((a) => a.kind === kind && this.alive(a)).length < most
    })
    if (drops.length === 0) return null
    let roll = this.random.next() * drops.reduce((sum, [, w]) => sum + w, 0)
    for (const [kind, w] of drops) {
      roll -= w
      if (roll < 0) return /** @type {AlienKind} */ (kind)
    }
    return /** @type {AlienKind} */ (drops[drops.length - 1][0])
  }

  /** Drift speed: a drop from the top reaches the ground in `dropSeconds`. */
  get driftSpeed() {
    return (this.groundY + 2) / TUNING.dropSeconds
  }

  /**
   * A weapon's burst at (x, y), as in the game: a single-hit weapon hits the nearest body or chute in reach, the
   * others everything in reach.
   * @param {string | undefined} weapon an `explode` event's type; other types (the town's own blasts) hit nothing
   * @param {number} x game px
   * @param {number} y game px
   * @param {boolean} [flash] show hit flashes (not under reduced motion)
   * @returns {{alien: Alien, part: 'body' | 'chute' | 'bubble'}[]} what it hit
   */
  burst(weapon, x, y, flash = true) {
    const w = WEAPONS[/** @type {Weapon} */ (weapon)]
    if (!w) return []
    /** @type {{alien: Alien, part: 'body' | 'chute', distance: number}[]} */
    const reached = []
    for (const a of this.aliens) {
      if (!this.alive(a) || a.state === 'fall') continue
      const body = distanceToRect({ x, y }, bodyRect(a))
      if (body <= w.reach) reached.push({ alien: a, part: 'body', distance: body })
      if (a.state === 'drift') {
        const chute = distanceToRect({ x, y }, chuteRect(a))
        if (chute <= w.reach) reached.push({ alien: a, part: 'chute', distance: chute })
      }
    }
    if (reached.length === 0) return []
    const targets = w.single ? [reached.reduce((best, r) => (r.distance < best.distance ? r : best))] : reached
    // bodies first, so an area burst that reaches both damages an alien before it cuts its chute
    targets.sort((p, q) => (p.part === q.part ? 0 : p.part === 'body' ? -1 : 1))
    /** @type {{alien: Alien, part: 'body' | 'chute' | 'bubble'}[]} */
    const hits = []
    for (const t of targets) {
      const a = t.alien
      if (!this.alive(a)) continue
      if (t.part === 'body') {
        hits.push({ alien: a, part: this.damage(a, w.damage, w.armoured, flash) })
      } else if (a.state === 'drift') {
        if (flash) a.flash = TUNING.flashSeconds
        this.cutChute(a)
        hits.push({ alien: a, part: 'chute' })
      }
    }
    return hits
  }

  /**
   * Hits an alien: its bubble takes it if it has one; armour halves an armoured hit.
   * @param {Alien} a
   * @param {number} amount
   * @param {boolean} armoured whether armour halves it (the rocket)
   * @param {boolean} [flash]
   * @returns {'body' | 'bubble'}
   */
  damage(a, amount, armoured, flash = true) {
    if (a.bubble === 'up') {
      a.bubble = 'popped'
      a.bubbleTime = TUNING.bubbleRegrow
      const c = centre(a)
      this.things.push({ kind: 'pop', art: 'bubble', anim: 'pop', x: c.x, y: c.y, vx: 0, vy: 0, animTime: 0, alpha: 1, scale: bubbleScale(a) })
      return 'bubble'
    }
    if (flash) a.flash = TUNING.flashSeconds
    a.hp -= SPECS[a.kind].armour && armoured ? amount / 2 : amount
    if (a.hp <= 1e-9) this.kill(a)
    return 'body'
  }

  /** A chute shot: the alien falls, dead (a grunt) or to lose part of its hit points on landing (a tank). @param {Alien} a */
  cutChute(a) {
    this.dropChute(a, 'torn')
    a.state = 'fall'
    a.vy = this.driftSpeed
    a.dying = (SPECS[a.kind].fallCost ?? 1) >= 1
    if (a.dying) [a.anim, a.animTime] = ['die', 0]
    a.bubble = 'none'
  }

  /** @param {Alien} a @param {'torn' | 'drift'} anim */
  dropChute(a, anim) {
    const chute = SPECS[a.kind].chute
    if (!chute) return
    const at = chuteAnchor(a)
    this.things.push({
      kind: 'chute', art: chute.art, anim, x: at.x, y: at.y, vx: 0, vy: 0,
      animTime: anim === 'drift' ? duration(chute.art, 'drift') : 0, alpha: 1,
    })
  }

  /** @param {Alien} a */
  kill(a) {
    a.bubble = 'none'
    a.target = null
    if (a.captive) this.release(a)
    a.anim = 'die'
    a.animTime = 0
    if (a.state === 'walk' || a.state === 'attack') {
      a.state = 'dead'
      return
    }
    if (a.state === 'drift') this.dropChute(a, 'torn')
    a.state = 'fall'
    a.dying = true
    a.vy = Math.max(a.vy, 0)
  }

  /** An abductor lets go: a carried person parachutes down, one being grabbed walks away. @param {Alien} a */
  release(a) {
    const p = /** @type {Person} */ (a.captive)
    a.captive = null
    if (p.state !== 'carried') return
    if (p.y >= this.groundY - 1) {
      p.y = this.groundY
      p.state = 'walk'
      p.anim = 'walk'
    } else {
      p.state = 'rescue'
      p.anim = 'panic'
    }
  }

  /**
   * Where each of a cow's steaks goes: aliens in view, fast flyers first, then the nearest, shared out in turn;
   * a steak whose alien dies turns to the nearest live one.
   * @param {number} x the burst, game px
   * @param {number} y
   * @returns {((x: number, y: number) => {x: number, y: number} | null)[]} one seeker per steak, game px
   */
  seekers(x, y) {
    const inView = this.aliens.filter((a) => this.alive(a) && a.state !== 'fall' && a.x > 0 && a.x < this.width && a.y > 0)
    inView.sort((p, q) => {
      if ((p.kind === 'flyer') !== (q.kind === 'flyer')) return p.kind === 'flyer' ? -1 : 1
      return Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y)
    })
    return Array.from({ length: THROWS.steaks }, (_, i) => {
      /** @type {Alien | null} */
      let mine = inView.length ? inView[i % inView.length] : null
      return (sx, sy) => {
        if (!mine || !this.alive(mine)) {
          mine = null
          let best = Infinity
          for (const a of this.aliens) {
            const d = this.alive(a) && a.state !== 'fall' ? Math.hypot(a.x - sx, a.y - sy) : Infinity
            if (d < best) [mine, best] = [a, d]
          }
        }
        return mine ? centre(mine) : null
      }
    })
  }

  /** @param {Person} p */
  knockDown(p) {
    if (p.state !== 'walk' && p.state !== 'flee') return
    p.state = 'down'
    p.anim = 'down'
    p.animTime = 0
    p.downTime = 0
  }

  /**
   * A bomb's or bolt's blow: damage to a building, people near knocked down.
   * @param {number} x
   * @param {number} y
   * @param {Building | null} building
   * @param {number} damage
   * @param {number} radius
   * @param {'bomb' | 'bolt'} kind
   */
  blow(x, y, building, damage, radius, kind) {
    if (building) {
      building.hp = Math.max(0, building.hp - damage)
      building.sinceHit = 0
    }
    for (const p of this.people) {
      if (Math.hypot(p.x - x, p.y - TUNING.person.h / 2 - y) <= radius + TUNING.person.h / 2) this.knockDown(p)
    }
    this.booms.push({ x, y, kind })
  }

  /** The standing building whose walls or roof (x, y) is in, if any. @param {number} x @param {number} y */
  buildingAt(x, y) {
    for (const b of this.town) {
      if (buildingState(b) !== 'ruined' && Math.abs(x - b.x) <= b.w / 2 && y >= this.groundY - b.h) return b
    }
    return null
  }

  /** A building left standing, at random, or null. */
  someBuilding() {
    const standing = this.town.filter((b) => buildingState(b) !== 'ruined')
    return standing.length ? this.random.pick(standing) : null
  }

  /** @param {number} [dt] seconds */
  step(dt = 1 / 60) {
    this.time += dt
    if (this.dropEvery > 0) {
      this.untilDrop -= dt
      if (this.untilDrop <= 0) {
        if (this.aliens.filter((a) => this.alive(a)).length < TUNING.maxAliens) this.drop()
        this.untilDrop = this.dropEvery
      }
    }
    for (const a of this.aliens) this.stepCommon(a, dt)
    this.aliens = this.aliens.filter((a) => a.alpha > 0 && a.x > -80 && a.x < this.width + 80 && a.y > -200)
    this.stepBubbles(dt)
    for (const p of this.people) this.stepPerson(p, dt)
    this.people = this.people.filter((p) => p.y > -40)
    for (const t of this.things) this.stepThing(t, dt)
    this.things = this.things.filter((t) => t.alpha > 0 && t.y < this.height + 60)
    for (const b of this.town) {
      b.sinceHit += dt
      if (b.hp < TUNING.building.hp && b.sinceHit >= TUNING.rebuildSeconds) b.hp = TUNING.building.hp
    }
    while (this.returns.length && this.returns[0] <= this.time) {
      this.returns.shift()
      this.addPerson(true)
    }
  }

  /** What every alien does whatever its kind: age, flash, falls and deaths; the rest is in aliens.js. @param {Alien} a @param {number} dt */
  stepCommon(a, dt) {
    a.age += dt
    a.animTime += dt
    a.flash = Math.max(0, a.flash - dt)
    if (a.state === 'fall') {
      a.vy += TUNING.fall * dt
      a.y += a.vy * dt
      if (a.y >= this.groundY) {
        a.y = this.groundY
        if (a.dying) {
          a.state = 'dead'
          // a parachuter plays its death on landing; a craft has played its going down already
          if (SPECS[a.kind].chute) [a.anim, a.animTime] = ['die', 0]
        } else {
          // a tank whose chute was shot: the landing costs it part of its hit points
          a.hp -= SPECS[a.kind].hp * (SPECS[a.kind].fallCost ?? 1)
          a.state = 'walk'
          a.anim = 'walk'
          if (a.hp <= 1e-9) this.kill(a)
        }
      }
    } else if (a.state === 'dead') {
      if (a.animTime > duration(a.kind, 'die') + TUNING.corpseSeconds) a.alpha -= dt / TUNING.fadeSeconds
    } else {
      stepAlien(this, a, dt)
    }
  }

  /** A support shields the aliens in the column under it: a bubble each that blocks one hit and grows back. @param {number} dt */
  stepBubbles(dt) {
    const supports = this.aliens.filter((a) => a.kind === 'support' && this.alive(a) && a.step !== 'enter')
    for (const a of this.aliens) {
      if (a.kind === 'support' || !this.alive(a) || a.state === 'fall') continue
      if (!supports.some((s) => Math.abs(s.x - a.x) <= TUNING.supportReach)) {
        a.bubble = 'none'
        continue
      }
      if (a.bubble === 'none') [a.bubble, a.bubbleTime] = ['waiting', TUNING.bubbleFirst]
      if (a.bubble === 'waiting' || a.bubble === 'popped') {
        a.bubbleTime -= dt
        if (a.bubbleTime <= 0) a.bubble = 'up'
      }
    }
  }

  /** @param {Person} p @param {number} dt */
  stepPerson(p, dt) {
    p.animTime += dt
    if (p.state === 'carried') return // the abductor moves them
    if (p.state === 'rescue') {
      p.y += TUNING.rescueSpeed * dt
      if (p.y >= this.groundY) {
        p.y = this.groundY
        p.state = 'walk'
        p.anim = 'walk'
        this.things.push({ kind: 'chute', art: 'rescueChute', anim: 'drift', x: p.x, y: p.y - TUNING.person.h, vx: 0, vy: 0, animTime: duration('rescueChute', 'drift'), alpha: 1 })
      }
      return
    }
    if (p.state === 'down') {
      p.downTime += dt
      if (p.downTime >= TUNING.downSeconds) {
        p.state = 'walk'
        p.anim = 'walk'
        p.animTime = 0
      }
      return
    }
    let threat = null
    for (const a of this.aliens) {
      if (a.state !== 'walk' && a.state !== 'attack') continue
      if (Math.abs(a.x - p.x) <= TUNING.flee.near && (!threat || Math.abs(a.x - p.x) < Math.abs(threat.x - p.x))) threat = a
    }
    if (threat) {
      if (p.state !== 'flee') p.animTime = 0
      p.state = 'flee'
      p.anim = 'panic'
      p.dir = p.x >= threat.x ? 1 : -1
    } else {
      if (p.state === 'flee') p.animTime = 0
      p.state = 'walk'
      p.anim = 'walk'
      if (this.random.next() < TUNING.person.turnRate * dt) p.dir = -p.dir
    }
    const { left, right } = this.walkArea
    const speed = p.speed * (p.state === 'flee' ? TUNING.flee.speed : 1)
    p.x += p.dir * speed * dt
    if (p.x < left || p.x > right) {
      p.x = Math.min(Math.max(p.x, left), right)
      if (p.state === 'walk') p.dir = -p.dir
    }
  }

  /** Bombs and bolts fly; chutes and pops play out and fade. @param {Thing} t @param {number} dt */
  stepThing(t, dt) {
    t.animTime += dt
    if (t.kind === 'bomb') {
      t.vy += TUNING.fall * dt
      t.y += t.vy * dt
      const b = this.buildingAt(t.x, t.y)
      if (b || t.y >= this.groundY) {
        this.blow(t.x, Math.min(t.y, this.groundY), b, TUNING.bomb.damage, TUNING.bomb.radius, 'bomb')
        t.alpha = 0
      }
    } else if (t.kind === 'bolt') {
      const aim = /** @type {{x: number, y: number}} */ (t.aim)
      const d = Math.hypot(aim.x - t.x, aim.y - t.y)
      const move = TUNING.bolt.speed * dt
      if (d <= move) {
        const b = t.building && buildingState(t.building) !== 'ruined' ? t.building : null
        this.blow(aim.x, aim.y, b, TUNING.bolt.damage, TUNING.bolt.radius, 'bolt')
        t.alpha = 0
      } else {
        t.vx = ((aim.x - t.x) / d) * TUNING.bolt.speed
        t.vy = ((aim.y - t.y) / d) * TUNING.bolt.speed
        t.x += t.vx * dt
        t.y += t.vy * dt
      }
    } else {
      if (t.anim === 'torn') {
        t.vy += TUNING.fall * 0.2 * dt
        t.y += t.vy * dt
      }
      if (t.animTime > duration(t.art, t.anim)) t.alpha = t.kind === 'pop' ? 0 : t.alpha - dt / TUNING.fadeSeconds
    }
  }
}
