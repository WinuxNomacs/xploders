import { Xploders, Sprite, Random } from './xploders.mjs'
import * as art from './art/game/index.js'
import { Range, SCALE, SCENES, THROWS, chuteAnchor, alienFrame, personFrame, frameAt, placement, centre, buildingState, bubbleScale, SPECS } from './range.js'
import { Egg, Steak, MilkJug, Blast } from './ordnance.js'

Xploders.register('egg', Egg)
Xploders.register('steak', Steak)
Xploders.register('milkjug', MilkJug)
Xploders.register('blast', Blast)

const town = /** @type {HTMLCanvasElement} */ (document.getElementById('town'))
const ctx = /** @type {CanvasRenderingContext2D} */ (town.getContext('2d'))
const sky = /** @type {HTMLElement} */ (document.getElementById('sky'))
const show = new Xploders(sky, { intensity: 0 }).start()
const range = new Range({ width: innerWidth / SCALE, height: innerHeight / SCALE, random: new Random() })

/** @param {string} id */
const el = (id) => /** @type {HTMLInputElement} */ (document.getElementById(id))

// Each weapon's burst hits as in the game; a chicken then throws its eggs, a cow its homing steaks and milk jugs.
show.addEventListener('explode', (e) => {
  const { x, y, type } = /** @type {import('../src/index.js').ExplodeEvent} */ (e).detail
  range.burst(type, x / SCALE, y / SCALE, !show.calm)
  const floor = range.groundY * SCALE
  if (type === 'chicken') show.launch('egg', THROWS.eggs, { x, y, floor })
  if (type === 'cow') {
    for (const seek of range.seekers(x / SCALE, y / SCALE)) {
      show.launch('steak', 1, { x, y, floor, seek: (/** @type {number} */ sx, /** @type {number} */ sy) => {
        const goal = seek(sx / SCALE, sy / SCALE)
        return goal && { x: goal.x * SCALE, y: goal.y * SCALE }
      } })
    }
    show.launch('milkjug', THROWS.milkJugs, { x, y, floor })
  }
})

/** The weapon a click fires: its library type and options. */
const WEAPON_TYPES = {
  rocket: { type: 'rocket', init: {} },
  jug: { type: 'jug', init: {} },
  chicken: { type: 'chicken', init: { flight: 'rise' } },
  cow: { type: 'cow', init: { steaks: 0 } }, // its steaks are the homing ones
}
/** @type {keyof typeof WEAPON_TYPES} */
let weapon = 'rocket'
/** @param {string} name */
function selectWeapon(name) {
  weapon = /** @type {keyof typeof WEAPON_TYPES} */ (name)
  for (const w of Object.keys(WEAPON_TYPES)) el(`w-${w}`).setAttribute('aria-pressed', String(w === weapon))
}
for (const w of Object.keys(WEAPON_TYPES)) el(`w-${w}`).addEventListener('click', () => selectWeapon(w))
selectWeapon('rocket')

show.canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || paused) return
  const box = show.canvas.getBoundingClientRect()
  const { type, init } = WEAPON_TYPES[weapon]
  show.launchAt(e.clientX - box.left, e.clientY - box.top, type, init)
})

const scene = /** @type {HTMLSelectElement} */ (/** @type {unknown} */ (el('scene')))
for (const [name, s] of Object.entries(SCENES)) scene.add(new Option(s.label, name))
scene.addEventListener('change', () => {
  show.clear()
  selectWeapon(range.setScene(/** @type {keyof typeof SCENES} */ (scene.value)))
})

let paused = false
el('pause').addEventListener('click', () => {
  paused = !paused
  show.pause()
  el('pause').setAttribute('aria-pressed', String(paused))
  el('pause').textContent = paused ? 'Resume' : 'Pause'
  if (!paused) last = performance.now()
})
const syncRate = () => {
  const v = Number(el('rate').value)
  range.dropEvery = v > 0 ? 10 / v : 0
  range.untilDrop = Math.min(range.untilDrop, range.dropEvery || Infinity)
}
el('rate').addEventListener('input', syncRate)
syncRate()
el('level').addEventListener('change', () => {
  const v = el('level').value
  range.level = v === 'mix' ? 'mix' : Number(v)
})

/** @type {Map<string, Sprite>} */
const sprites = new Map()
/** @param {keyof typeof art} name @param {string} anim @param {number} level */
function sprite(name, anim, level = 0) {
  const key = `${name}|${anim}|${level}`
  let s = sprites.get(key)
  if (!s) {
    s = Sprite.fromPixels(art[name].anims[anim].frames, art[name].palettes[level])
    sprites.set(key, s)
  }
  return s
}

/**
 * Draws a frame with its anchor at (x, y), game px.
 * @param {keyof typeof art} name
 * @param {string} anim
 * @param {number} frame
 * @param {number} x
 * @param {number} y
 * @param {{level?: number, flip?: boolean, flash?: boolean, alpha?: number, rotation?: number}} [opts]
 */
function put(name, anim, frame, x, y, { level = 0, flip = false, flash = false, alpha = 1, rotation = 0 } = {}) {
  const at = placement(name, x, y, flip)
  sprite(name, anim, level).draw(ctx, frame, at.x * SCALE, at.y * SCALE, { scale: SCALE, flip, flash, alpha: Math.max(0, alpha), rotation })
}

/**
 * Draws a frame centred on (x, y), game px, at `size` times the usual scale.
 * @param {keyof typeof art} name @param {string} anim @param {number} frame @param {number} x @param {number} y @param {number} size
 */
function centred(name, anim, frame, x, y, size) {
  sprite(name, anim).draw(ctx, frame, x * SCALE, y * SCALE, { scale: SCALE * size })
}

function resize() {
  const dpr = devicePixelRatio || 1
  town.width = Math.round(innerWidth * dpr)
  town.height = Math.round(innerHeight * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  range.resize(innerWidth / SCALE, innerHeight / SCALE)
}
addEventListener('resize', resize)
resize()

function draw() {
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  const ground = range.groundY
  for (const b of range.town) put(b.name, buildingState(b), 0, b.x, ground)
  ctx.fillStyle = '#3a3026'
  ctx.fillRect(0, ground * SCALE, innerWidth, innerHeight - ground * SCALE)
  ctx.fillStyle = '#5b4a38'
  ctx.fillRect(0, ground * SCALE, innerWidth, SCALE * 2)
  for (const t of range.things) {
    if (t.kind === 'chute') put(t.art, t.anim, frameAt(t.art, t.anim, t.animTime, false), t.x, t.y, { alpha: t.alpha })
  }
  for (const p of range.people) {
    if (p.state === 'rescue') put('rescueChute', 'drift', frameAt('rescueChute', 'drift', p.animTime), p.x, p.y - SPECS.grunt.h + 5)
    put(p.kind, p.anim, personFrame(p), p.x, p.y, { flip: p.dir < 0 })
  }
  for (const a of range.aliens) {
    if (a.state === 'drift') {
      const chute = /** @type {{art: keyof typeof art}} */ (SPECS[a.kind].chute)
      const at = chuteAnchor(a)
      put(chute.art, 'drift', frameAt(chute.art, 'drift', a.age), at.x, at.y)
    }
    put(a.kind, a.anim, alienFrame(a), a.x, a.y, { level: a.level, flip: a.flip, flash: a.flash > 0, alpha: a.alpha })
    if (a.bubble === 'up') {
      const c = centre(a)
      centred('bubble', 'hold', frameAt('bubble', 'hold', a.age), c.x, c.y, bubbleScale(a))
    }
  }
  for (const t of range.things) {
    if (t.kind === 'pop') centred('bubble', 'pop', frameAt('bubble', 'pop', t.animTime, false), t.x, t.y, t.scale ?? 1)
    else if (t.kind === 'bomb') put('bomb', 'fall', frameAt('bomb', 'fall', t.animTime), t.x, t.y)
    else if (t.kind === 'bolt') {
      // the bolt art points down: turn it along its flight
      put('bolt', 'fly', frameAt('bolt', 'fly', t.animTime), t.x, t.y, { rotation: Math.atan2(-t.vx, t.vy) })
    }
  }
}

/** The town's own explosions (bombs, bolts) as small fireballs; they hurt no alien. */
function showBooms() {
  for (const b of range.booms.splice(0)) {
    show.launch('blast', 1, { x: b.x * SCALE, y: b.y * SCALE, style: b.kind === 'bomb' ? 'fireball' : 'peony', blastSize: b.kind === 'bomb' ? 0.7 : 0.3, sparks: b.kind === 'bomb' ? 24 : 10 })
  }
}

// The town runs in fixed 1/60 s steps, like the show.
const STEP = 1 / 60
let last = performance.now()
let pending = 0
/** @param {number} now */
function frame(now) {
  if (!paused) {
    pending += Math.min(0.25, (now - last) / 1000)
    while (pending >= STEP) {
      range.step(STEP)
      pending -= STEP
    }
    showBooms()
  }
  last = now
  draw()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

Object.assign(window, { show, range, selectWeapon })
