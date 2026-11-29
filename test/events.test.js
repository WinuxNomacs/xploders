import { describe, it, expect } from 'vitest'
import { Xploders, Projectile } from '../src/index.js'
import { fakeCanvas, fakeScheduler } from './helpers.js'

/** @param {Record<string, any>} [options] */
function show(options = {}) {
  const scheduler = fakeScheduler()
  const s = new Xploders(/** @type {any} */ (fakeCanvas()), { seed: 1, intensity: 0, ...options }, scheduler)
  /** @type {import('../src/index.js').ExplodeDetail[]} */
  const events = []
  s.addEventListener('explode', (e) => events.push(/** @type {import('../src/index.js').ExplodeEvent} */ (e).detail))
  return { s, scheduler, events }
}

describe('The explode event', () => {
  for (const type of ['rocket', 'chicken', 'jug', 'cow']) {
    it(`fires once when a ${type} explodes, where it exploded, naming its type and burst`, () => {
      const { s, scheduler, events } = show()
      s.launchAt(400, 200, type)
      /** @type {import('../src/projectile.js').Projectile | undefined} */
      let last
      for (let i = 0; i < 2000 && events.length === 0; i++) {
        last = s.engine.projectiles[0] ?? last
        scheduler.steps(1)
      }
      scheduler.steps(30)
      expect(events).toHaveLength(1)
      const e = events[0]
      expect(e.type).toBe(type)
      expect(e.projectile).toBe(last)
      expect(e.projectile.exploded).toBe(true)
      expect([e.x, e.y]).toEqual([e.projectile.x, e.projectile.y])
      expect(e.burst).toBe(type === 'jug' ? 'fireball' : 'peony')
      expect(e.hue).toBe(e.projectile.hue)
      expect(e.step).toBe(s.engine.stepCount - 30)
    })
  }

  it('puts a rocket\'s explosion at its target', () => {
    const { s, scheduler, events } = show()
    s.launchAt(300, 150)
    scheduler.steps(600)
    expect(events).toHaveLength(1)
    expect(Math.hypot(events[0].x - 300, events[0].y - 150)).toBeLessThan(10)
  })

  it('names the burst picked from a list of styles', () => {
    const { s, scheduler, events } = show({ burst: ['ring', 'willow'] })
    s.launch(6)
    scheduler.steps(600)
    expect(events).toHaveLength(6)
    for (const e of events) expect(['ring', 'willow']).toContain(e.burst)
  })

  it('still names the burst when the particle cap leaves no room for it', () => {
    const { s, scheduler, events } = show({ maxParticles: 0, burst: 'crackle' })
    s.launch(1)
    scheduler.steps(600)
    expect(events.map((e) => e.burst)).toEqual(['crackle'])
  })

  it('names a type registered by the page, and gives none for a class launched unregistered', () => {
    class Thing extends Projectile {}
    class Stray extends Projectile {}
    Xploders.register('thing', Thing)
    const { s, scheduler, events } = show()
    s.launch('thing')
    s.engine.launch(1, Stray)
    scheduler.steps(600)
    expect(events.map((e) => e.type).sort()).toEqual(['thing', undefined].sort())
  })

  it('gives a seeded show the same explosions at 30 and 144 frames a second', () => {
    /** @param {number} fps */
    const run = (fps) => {
      const { s, scheduler, events } = show({ intensity: 30, burst: ['peony', 'ring', 'fireball'] })
      s.start()
      for (let t = 0; t < 10000; t += 1000 / fps) scheduler.frame(1000 / fps)
      return events.filter((e) => e.step <= 550).map(({ x, y, type, burst, hue, step }) => ({ x, y, type, burst, hue, step }))
    }
    const at30 = run(30)
    expect(at30.length).toBeGreaterThan(5)
    expect(run(144)).toEqual(at30)
  })

  it('fires nothing when the sky is cleared before anything explodes', () => {
    const { s, scheduler, events } = show()
    s.launch('jug', 3)
    scheduler.steps(5)
    s.clear()
    scheduler.steps(600)
    expect(events).toEqual([])
  })
})
