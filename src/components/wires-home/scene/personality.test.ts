import { describe, expect, it } from 'vitest'
import { personaFace, personaPoke, updatePersona } from './personality'
import { createScene } from './simulation'

const tick = (scene: ReturnType<typeof createScene>, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) updatePersona(scene.state, 1 / 60, { hop: () => {} })
}

describe('agent personalities', () => {
  it('reads the same good news differently for each agent', () => {
    const scene = createScene(true)
    const sc = scene.state
    const seen = [new Set<string>(), new Set<string>(), new Set<string>()]
    for (let round = 0; round < 30; round++) {
      scene.reactAll([['neutral', 0.2], ['happy', 2]])
      tick(scene, 0.3)
      sc.agents.forEach((a) => seen[a.i].add(personaFace(sc, a, 'happy', false)))
    }
    // the reserved one never beams, the thinker never laughs out loud
    expect([...seen[0]].some((e) => e === 'happy' || e === 'proud' || e === 'laugh')).toBe(false)
    expect(seen[2].has('laugh')).toBe(false)
    expect(seen.every((s) => s.size > 1)).toBe(true)
  })

  it('leaves task faces alone', () => {
    const { state: sc } = createScene(true)
    for (const a of sc.agents) {
      expect(personaFace(sc, a, 'effort', false)).toBe('effort')
      expect(personaFace(sc, a, 'asleep', false)).toBe('asleep')
    }
  })

  it('the reserved one gets short with repeated pokes', () => {
    const scene = createScene(true)
    const sc = scene.state
    const ears = sc.agents[0]
    personaPoke(sc, ears)
    tick(scene, 0.1)
    personaPoke(sc, ears)
    tick(scene, 0.1)
    personaPoke(sc, ears)
    expect(personaFace(sc, ears, 'neutral', false)).toBe('annoyed')
    expect(sc.persona.quips.some((q) => q.who === 0)).toBe(true)
  })

  it('a bored prankster eventually pranks someone', () => {
    const scene = createScene(true)
    const sc = scene.state
    sc.persona.boredom = 0.99
    let pranked = false
    for (let t = 0; t < 4 && !pranked; t += 1 / 60) {
      updatePersona(sc, 1 / 60, { hop: () => {} })
      pranked = sc.persona.prank !== null
    }
    expect(pranked).toBe(true)
  })
})
