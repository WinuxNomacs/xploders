// What each alien kind does on the battle page, from xploders-game's rules (Tuning.swift, Game.swift; game px and
// seconds). range.js handles what all share (falls, deaths, hits, bubbles) and calls stepAlien for the rest.
import { SPECS, TUNING, duration, frameAt } from './range.js'

/** @typedef {import('./range.js').Range} Range */
/** @typedef {import('./range.js').Alien} Alien */
/** @typedef {import('./range.js').Person} Person */

/** The game's numbers for the flying kinds. */
export const FLYING = {
  bomber: { speed: 36, firstBomb: 2, bombEvery: 2.6 },
  abductor: { cross: 50, dive: 48, rise: 26, drift: 14, grab: 0.8 },
  flyer: { speed: 150, minDash: 120, stops: 3, stopTime: 1, fireAt: 0.6 },
  support: { speed: 22, cross: 50 },
}

/**
 * One step of an alien's own behaviour (not falling or dead).
 * @param {Range} r
 * @param {Alien} a
 * @param {number} dt
 */
export function stepAlien(r, a, dt) {
  if (a.state === 'drift') drift(r, a, dt)
  else if (a.state === 'walk' || a.state === 'attack') hunt(r, a, dt)
  else if (a.kind === 'bomber') bomber(r, a, dt)
  else if (a.kind === 'abductor') abductor(r, a, dt)
  else if (a.kind === 'flyer') flyer(r, a, dt)
  else if (a.kind === 'support') support(r, a, dt)
}

/**
 * Moves an alien toward x at a speed, facing the way it goes; true once there.
 * @param {Alien} a
 * @param {number} x
 * @param {number} speed
 * @param {number} dt
 */
function toward(a, x, speed, dt) {
  const dx = x - a.x
  if (Math.abs(dx) > 0.5) a.flip = dx < 0
  a.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt)
  return Math.abs(x - a.x) < 0.5
}

/** Swaying down under its chute; on landing it drops the chute. @param {Range} r @param {Alien} a @param {number} dt */
function drift(r, a, dt) {
  a.y += r.driftSpeed * dt
  a.x += Math.cos(a.age * 1.6 + a.phase) * TUNING.sway * dt
  a.animTime = 0 // a still pose under the chute
  if (a.y >= r.groundY) {
    a.y = r.groundY
    r.dropChute(a, 'drift')
    a.state = 'walk'
    a.anim = 'walk'
  }
}

/** A grunt or tank on the ground: to the nearest person standing, and at them. @param {Range} r @param {Alien} a @param {number} dt */
function hunt(r, a, dt) {
  const spec = SPECS[a.kind]
  const reach = /** @type {number} */ (spec.reach)
  a.cooldown = Math.max(0, a.cooldown - dt)
  if (a.state === 'attack') {
    // the blow lands on the attack's third frame (the impact); the attack plays out whatever happens
    if (!a.struck && frameAt(a.kind, 'attack', a.animTime, false) >= 2) {
      a.struck = true
      const t = a.target
      if (t && Math.abs(t.x - a.x) <= reach + 4) r.knockDown(t)
    }
    if (a.animTime >= duration(a.kind, 'attack')) {
      a.state = 'walk'
      a.anim = 'walk'
      a.animTime = 0
      a.cooldown = /** @type {number} */ (spec.attackEvery)
    }
    return
  }
  /** @type {Person | null} */
  let target = null
  for (const p of r.people) {
    if (p.state !== 'walk' && p.state !== 'flee') continue
    if (!target || Math.abs(p.x - a.x) < Math.abs(target.x - a.x)) target = p
  }
  a.target = target
  if (!target) {
    a.animTime = 0 // stands about
    return
  }
  const dx = target.x - a.x
  a.flip = dx < 0
  if (Math.abs(dx) <= reach) {
    if (a.cooldown <= 0) [a.state, a.anim, a.animTime, a.struck] = ['attack', 'attack', 0, false]
    else a.animTime = 0
    return
  }
  a.x += Math.sign(dx) * Math.min(Math.abs(dx), /** @type {number} */ (spec.walk) * dt)
}

/** Hovers over a building and bombs it, then the next. @param {Range} r @param {Alien} a @param {number} dt */
function bomber(r, a, dt) {
  const f = FLYING.bomber
  if (a.anim === 'bomb' && a.animTime >= duration('bomber', 'bomb')) [a.anim, a.animTime] = ['fly', 0]
  if (!a.goal || a.goal.hp <= 0) {
    a.goal = r.someBuilding()
    a.step = 'enter'
  }
  if (!a.goal) return // nothing left standing: it hovers
  if (a.step === 'enter') {
    if (toward(a, a.goal.x, f.speed, dt)) [a.step, a.timer] = ['hover', f.firstBomb]
    return
  }
  a.timer -= dt
  if (a.timer <= 0) {
    a.timer = f.bombEvery
    a.anim = 'bomb'
    a.animTime = 0
    r.things.push({ kind: 'bomb', art: 'bomb', anim: 'fall', x: a.x, y: a.y, vx: 0, vy: 0, animTime: 0, alpha: 1, building: a.goal })
  }
}

/** Someone an abductor may go for: on their feet, in the walk area, not another abductor's. @param {Range} r @param {Alien} a */
function prey(r, a) {
  const { left, right } = r.walkArea
  const taken = new Set(r.aliens.filter((o) => o !== a && o.kind === 'abductor').map((o) => o.target))
  /** @type {Person | null} */
  let best = null
  for (const p of r.people) {
    if ((p.state !== 'walk' && p.state !== 'flee') || p.x < left || p.x > right || taken.has(p)) continue
    if (!best || Math.abs(p.x - a.x) < Math.abs(best.x - a.x)) best = p
  }
  return best
}

/** Flies in, dives at a person, grabs them and carries them off the top. @param {Range} r @param {Alien} a @param {number} dt */
function abductor(r, a, dt) {
  const f = FLYING.abductor
  const onFeet = (/** @type {Person | null} */ p) => p && (p.state === 'walk' || p.state === 'flee')
  if ((a.step === 'enter' || a.step === 'dive') && !onFeet(a.target)) {
    a.target = prey(r, a)
    if (!a.target) a.step = 'leave'
  }
  if (a.step === 'enter') {
    const t = /** @type {Person} */ (a.target)
    if (toward(a, t.x, f.cross, dt) || Math.abs(t.x - a.x) < 4) a.step = 'dive'
  } else if (a.step === 'dive') {
    const t = /** @type {Person} */ (a.target)
    toward(a, t.x, f.drift, dt)
    const grabY = t.y - TUNING.person.h - TUNING.carryGap
    a.y = Math.min(grabY, a.y + f.dive * dt)
    if (a.y >= grabY - 0.01) {
      a.step = 'grab'
      a.anim = 'grab'
      a.animTime = 0
      a.timer = f.grab
      a.captive = t
      t.state = 'carried'
      t.anim = 'panic'
    }
  } else if (a.step === 'grab' || a.step === 'rise') {
    const p = /** @type {Person} */ (a.captive)
    if (a.step === 'grab') {
      a.timer -= dt
      if (a.timer <= 0) [a.step, a.anim, a.animTime] = ['rise', 'fly', 0]
    } else {
      a.y -= f.rise * dt
    }
    p.x = a.x
    p.y = a.y + TUNING.carryGap + TUNING.person.h
    if (a.y < -30) {
      // carried off: they walk back in later, so the town never empties
      r.people = r.people.filter((q) => q !== p)
      r.returns.push(r.time + TUNING.returnSeconds)
      a.captive = null
      a.alpha = 0
    }
  } else {
    a.y -= f.rise * dt
    a.x += (a.flip ? -1 : 1) * f.cross * dt
    if (a.y < -30) a.alpha = 0
  }
}

/** Somewhere at least a dash away to stop next. @param {Range} r @param {Alien} a */
function nextStop(r, a) {
  const f = FLYING.flyer
  const lo = 20
  const hi = r.width - 20
  for (let i = 0; i < 8; i++) {
    const x = r.random.range(lo, hi)
    if (Math.abs(x - a.x) >= f.minDash) return x
  }
  return Math.abs(lo - a.x) > Math.abs(hi - a.x) ? lo : hi
}

/** Dashes, stops to fire a bolt at the town, three times, then leaves. @param {Range} r @param {Alien} a @param {number} dt */
function flyer(r, a, dt) {
  const f = FLYING.flyer
  if (a.step === 'enter') {
    if (!a.stopX) a.stopX = nextStop(r, a)
    a.anim = 'dash'
    if (toward(a, a.stopX, f.speed, dt)) [a.step, a.timer, a.struck] = ['stop', 0, false]
  } else if (a.step === 'stop') {
    a.timer += dt
    if (!a.struck && a.timer >= f.fireAt) {
      a.struck = true
      a.anim = 'fire'
      a.animTime = 0
      fireBolt(r, a)
    }
    if (a.timer >= f.stopTime) {
      a.count++
      a.stopX = a.count >= f.stops ? (a.x < r.width / 2 ? -60 : r.width + 60) : nextStop(r, a)
      a.step = a.count >= f.stops ? 'leave' : 'enter'
      a.anim = 'dash'
    }
  } else if (toward(a, a.stopX, f.speed, dt)) {
    a.alpha = 0 // gone off the side
  }
}

/** A bolt at a building (most often) or a person. @param {Range} r @param {Alien} a */
function fireBolt(r, a) {
  const standing = r.people.filter((p) => p.state === 'walk' || p.state === 'flee')
  const building = r.someBuilding()
  let aim = { x: a.x, y: r.groundY }
  /** @type {import('./range.js').Building | null} */
  let goal = null
  if (standing.length && (!building || r.random.next() < TUNING.bolt.personChance)) {
    const p = r.random.pick(standing)
    aim = { x: p.x, y: p.y - TUNING.person.h / 2 }
  } else if (building) {
    goal = building
    aim = { x: building.x + r.random.range(-building.w / 3, building.w / 3), y: r.groundY - r.random.range(building.h * 0.3, building.h * 0.9) }
  }
  const x = a.x + (a.flip ? -8 : 8)
  r.things.push({ kind: 'bolt', art: 'bolt', anim: 'fly', x, y: a.y - 4, vx: 0, vy: 0, animTime: 0, alpha: 1, aim, building: goal })
}

/** Comes in, then hovers over the middle of the other aliens, shielding those under it. @param {Range} r @param {Alien} a @param {number} dt */
function support(r, a, dt) {
  const f = FLYING.support
  const { left, right } = r.walkArea
  if (a.step === 'enter') {
    toward(a, Math.min(Math.max(a.x, left), right), f.cross, dt)
    if (a.x >= left && a.x <= right) a.step = 'follow'
    return
  }
  const others = r.aliens.filter((o) => o.kind !== 'support' && r.alive(o) && o.x > 0 && o.x < r.width)
  const x = others.length ? others.reduce((sum, o) => sum + o.x, 0) / others.length : r.width / 2
  toward(a, x, f.speed, dt)
  const shielding = others.some((o) => o.bubble === 'up' && Math.abs(o.x - a.x) <= TUNING.supportReach)
  if (a.anim !== (shielding ? 'shield' : 'fly')) [a.anim, a.animTime] = [shielding ? 'shield' : 'fly', 0]
}
