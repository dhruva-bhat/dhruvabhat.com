// Personalities layered over the block-stacking scene. The simulation decides what each agent is doing; this
// decides how each one feels about it, through a running mood, one feeling of its own (patience, boredom,
// a train of thought), and its own reading of the same moment.
//
// Ears (0): reserved and dry on the surface; particular, quietly competent, and soft on the other two
//   underneath. Deadpans, raises a brow, rolls its eyes at the prankster, and smiles when it thinks nobody is
//   looking. Pranked too often, it runs out of patience and gets even.
// Antenna (1): sunny, loud and impulsive. Boredom turns into pranks: zaps, sticky notes, "boo!". Lives for a
//   reaction, feels bad when it goes too far, and apologises.
// Crest (2): the thinker. Gentle, absent-minded, a little anxious. Gets lost in thought, is fascinated by
//   small things, and keeps the notes it's pranked with.
import { roundRect } from '../canvas'
import { clamp, lerp, pickRandom, randomBetween, smooth, TAU, type Point } from '../math'
import { stateEmotion } from './poses'
import type { Agent, Emotion, SceneState } from './types'

const EARS = 0
const IMP = 1
const SAGE = 2
const BASE_MOOD = [0, 0.6, 0.2]

const SAY = {
  cheer: ['wow.', 'riveting.', 'congrats, i guess.', 'sure.', 'ok. that was good.', '…fine. nice.'],
  bad: ['figures.', 'classic.', 'as expected.'],
  prankedMild: ['cute.', 'mm-hm.', 'hilarious.'],
  prankedMid: ['really?', 'every time.', 'again?'],
  prankedDone: ['enough.', 'ok. my turn.', 'i will end you.'],
  impCheer: ['yay!', 'again!', 'woo!'],
  sorry: ['sorry!!', 'too far?', 'friends?'],
  thought: ['hm.', '…', '?', 'π', '∑', 'λ', '∞', 'why?', 'wait…'],
}

type Reaction = {
  emo: Emotion
  t: number
  dur: number
  /** Look at another agent, a fixed direction, or the cursor; or roll the eyes. */
  lookAt?: number
  look?: Point
  lookCursor?: boolean
  roll?: boolean
  tilt?: number
}
type Mind = { mood: number; react: Reaction | null; recent: Emotion[]; base: Emotion | null; lens: Emotion | null; tilt: number; cheeredAt: number; pokes: number[] }
type Note = { on: number; text: string; t: number; x: number; y: number; vy: number; fall: number; kept: number; fly: { from: Point; t: number } | null; felt: boolean }
type Step = { emo?: Emotion; glyph: string; dur: number; tilt?: number; hopped?: boolean }

export type PersonaState = {
  t: number
  minds: Mind[]
  later: { at: number; fn: () => void }[]
  patience: number
  boredom: number
  prank: { kind: 'zap' | 'note' | 'boo'; target: number; t: number; stage: number; payback: boolean } | null
  apology: { t: number; payback: boolean; done: boolean; heart: number } | null
  think: { next: number; t: number; steps: Step[] }
  glance: number
  quips: { who: number; text: string; t: number }[]
  notes: Note[]
  zap: boolean
}

/** What the simulation lets personalities do to an agent. */
export type PersonaHooks = { hop: (a: Agent) => void }

export function createPersona(): PersonaState {
  const mind = (i: number): Mind => ({ mood: BASE_MOOD[i], react: null, recent: [], base: null, lens: null, tilt: 0, cheeredAt: -9, pokes: [] })
  return {
    t: 0,
    minds: [mind(0), mind(1), mind(2)],
    later: [],
    patience: 1,
    boredom: randomBetween(0.1, 0.4),
    prank: null,
    apology: null,
    think: { next: randomBetween(4, 8), t: -1, steps: [] },
    glance: randomBetween(6, 10),
    quips: [],
    notes: [],
    zap: false,
  }
}

/** Weighted choice that avoids repeating an agent's last two reactions. */
function choose(m: Mind, options: [Emotion, number][]): Emotion {
  const usable = options.filter(([, w]) => w > 0)
  const fresh = usable.filter(([e]) => !m.recent.slice(-2).includes(e))
  const list = fresh.length ? fresh : usable
  let r = Math.random() * list.reduce((s, [, w]) => s + w, 0)
  for (const [e, w] of list) {
    r -= w
    if (r <= 0) return e
  }
  return list[list.length - 1][0]
}

const baseOf = (a: Agent, t: number): Emotion => (a.emoQ.length ? a.emoQ[0][0] : stateEmotion(a, t))
/** Faces that belong to a task or a state the personality shouldn't paper over. */
const LOCKED: Emotion[] = ['effort', 'asleep', 'dizzy', 'angry']
const HAPPY: Emotion[] = ['happy', 'proud', 'laugh']
/** Mid-task or mid-air: no pranks on or by these (walking about with a block is fair game). */
const busy = (a: Agent) => a.st === 'pick' || a.st === 'place' || a.st === 'react' || a.y < -2
const head = (a: Agent): Point => ({ x: a.x, y: a.y - 62 })

function react(P: PersonaState, i: number, emo: Emotion, dur: number, extra: Partial<Reaction> = {}) {
  const m = P.minds[i]
  m.react = { emo, t: 0, dur, ...extra }
  m.recent.push(emo)
  if (m.recent.length > 4) m.recent.shift()
}
function say(P: PersonaState, who: number, text: string, delay = 0) {
  P.quips = P.quips.filter((q) => q.who !== who)
  P.quips.push({ who, text, t: -delay })
}
function muse(P: PersonaState, glyph: string, dur = 1.8) {
  P.think.t = 0
  P.think.steps = [{ glyph, dur }]
}
const later = (P: PersonaState, delay: number, fn: () => void) => P.later.push({ at: P.t + delay, fn })

/** How each agent reads the scene's own emotion. Returns null to show it as it is. */
function lens(P: PersonaState, a: Agent, base: Emotion): Emotion | null {
  const m = P.minds[a.i]
  if (a.i === EARS) {
    if (HAPPY.includes(base)) return choose(m, [['amused', 3 + m.mood * 3], ['fond', 1.5], ['content', 1], ['deadpan', 1]])
    if (base === 'sad') {
      if (Math.random() < 0.35) say(P, a.i, pickRandom(SAY.bad), 0.4)
      return choose(m, [['unimpressed', 3], ['deadpan', 2]])
    }
    if (base === 'surprised') {
      react(P, a.i, 'surprised', 0.35) // composure back almost at once
      return 'skeptic'
    }
    if (base === 'wink') return 'skeptic'
    if (base === 'love') return 'flustered'
  }
  if (a.i === IMP) {
    if (base === 'happy') return choose(m, [['happy', 2], ['laugh', 2], ['proud', 1.5]])
    if (base === 'sad') {
      react(P, a.i, 'sad', 0.9)
      return Math.random() < 0.3 ? 'sheepish' : 'happy' // never down for long
    }
  }
  if (a.i === SAGE) {
    if (base === 'happy' || base === 'proud') {
      const e = choose(m, [['content', 3], ['fascinated', 1.5], ['eureka', 1.2], ['dreamy', 1.2]])
      if (e === 'eureka') muse(P, 'bulb', 1.6)
      return e
    }
    if (base === 'laugh') return 'content'
    if (base === 'surprised') return choose(m, [['fascinated', 3], ['puzzled', 1.2]])
    if (base === 'sad') {
      if (Math.random() < 0.5) muse(P, pickRandom(['hm.', 'why?', '?']), 2)
      return choose(m, [['pensive', 3], ['puzzled', 2]])
    }
  }
  return null
}

/** The scene's own feeling for an agent changed: read it in character, and let the others notice good news. */
function notice(sc: SceneState, a: Agent, base: Emotion) {
  const P = sc.persona
  const m = P.minds[a.i]
  if (base === m.base) return
  m.base = base
  m.lens = lens(P, a, base)
  if (HAPPY.includes(base)) {
    m.mood = Math.min(1, m.mood + 0.15)
    for (const o of sc.agents) if (o !== a && !HAPPY.includes(baseOf(o, sc.t))) onCheer(P, sc, o.i, a.i)
  }
}

function restFace(P: PersonaState, a: Agent): Emotion {
  if (a.i === EARS) return P.patience < 0.35 ? 'unimpressed' : P.minds[EARS].mood > 0.35 ? 'amused' : 'deadpan'
  if (a.i === IMP) return P.boredom > 0.75 ? 'bored' : Math.sin(P.t * 0.4) > 0 ? 'happy' : 'neutral'
  if (P.minds[SAGE].mood > 0.3) return 'content'
  return Math.sin(P.t * 0.23) > 0.45 ? 'dreamy' : 'neutral'
}

/** Somebody else just lit up. */
function onCheer(P: PersonaState, sc: SceneState, i: number, who: number) {
  const m = P.minds[i]
  if (P.t - m.cheeredAt < 3) return
  m.cheeredAt = P.t
  if (i === EARS) {
    const e = choose(m, [['deadpan', 2.5], ['amused', 1.5 + m.mood * 2], ['fond', who === SAGE ? 2.5 : 0.6], ['skeptic', 1.5]])
    if (e === 'deadpan') {
      say(P, i, pickRandom(SAY.cheer), 0.5)
      react(P, i, 'unimpressed', 1.6, { lookAt: who })
    } else react(P, i, e, randomBetween(1.2, 2), { lookAt: who })
  } else if (i === IMP) {
    react(P, i, choose(m, [['laugh', 2], ['happy', 2], ['proud', 1.5]]), 1.4, { lookAt: who })
    if (Math.random() < 0.4) say(P, i, pickRandom(SAY.impCheer))
    P.boredom = Math.max(0, P.boredom - 0.15)
  } else if (sc.agents[i].st !== 'act' || Math.random() < 0.55) {
    react(P, i, choose(m, [['content', 3], ['fascinated', 1.5], ['dreamy', 1]]), 1.6, { lookAt: who })
  }
}

function prankLands(P: PersonaState, sc: SceneState, hooks: PersonaHooks) {
  const pr = P.prank
  if (!pr) return
  const tg = sc.agents[pr.target]
  const mt = P.minds[pr.target]
  if (pr.kind === 'boo') say(P, IMP, 'boo!')
  if (pr.kind === 'note') {
    P.notes.push({ on: pr.target, text: pickRandom(['hi', 'boop', ':)', 'kick me', 'hello']), t: 0, x: 0, y: 0, vy: 0, fall: -1, kept: -1, fly: { from: head(sc.agents[IMP]), t: 0 }, felt: false })
    return
  }
  hooks.hop(tg)
  react(P, pr.target, 'surprised', 0.3)
  if (pr.target === EARS) {
    const p = P.patience
    P.patience = Math.max(0, p - 0.34)
    mt.mood -= 0.25
    if (p > 0.66) {
      const e = choose(mt, [['unimpressed', 3], ['deadpan', 1.5], ['amused', 1.2]])
      later(P, 0.3, () => {
        react(P, EARS, e, 2.2, { lookAt: IMP, roll: e === 'unimpressed' })
        if (e !== 'amused' && Math.random() < 0.6) say(P, EARS, pickRandom(SAY.prankedMild))
        if (e === 'amused') later(P, 1.4, () => react(P, EARS, 'deadpan', 1.2, { lookAt: IMP })) // catches itself smiling
      })
    } else if (p > 0.33) {
      later(P, 0.3, () => {
        react(P, EARS, 'annoyed', 2.4, { lookAt: IMP, roll: Math.random() < 0.5 })
        say(P, EARS, pickRandom(SAY.prankedMid), 0.2)
      })
    } else {
      later(P, 0.3, () => {
        react(P, EARS, 'annoyed', 2.6, { lookAt: IMP })
        say(P, EARS, pickRandom(SAY.prankedDone), 0.2)
      })
      pr.payback = true
    }
  } else {
    // the thinker treats a prank as a puzzle, or a gift
    const e = choose(mt, [['puzzled', 3], ['fascinated', 2], ['flustered', 1.5]])
    later(P, 0.3, () => {
      react(P, SAGE, e, 2.2, { lookAt: IMP, tilt: e === 'puzzled' ? -0.12 : 0.1 })
      if (e !== 'flustered') muse(P, e === 'fascinated' ? 'oh!' : '?', 1.8)
    })
  }
}

export function updatePersona(sc: SceneState, dt: number, hooks: PersonaHooks) {
  const P = sc.persona
  const [ears, imp, sage] = sc.agents
  P.t += dt
  P.zap = false
  const due = P.later.filter((l) => l.at <= P.t)
  P.later = P.later.filter((l) => l.at > P.t)
  due.forEach((l) => l.fn())

  for (const a of sc.agents) {
    const m = P.minds[a.i]
    m.mood += (BASE_MOOD[a.i] - m.mood) * dt * 0.05
    if (m.react) {
      m.react.t += dt
      if (m.react.t > m.react.dur) m.react = null
    }
    notice(sc, a, baseOf(a, sc.t))
  }
  P.patience = Math.min(1, P.patience + dt * 0.008)

  /* ---- Antenna: boredom, then mischief, then a prank, then maybe sorry ---- */
  if (!P.prank && !P.apology) {
    // boredom builds slower while it has a job to do, and waits for a free moment to act
    P.boredom = Math.min(1.5, P.boredom + dt * (busy(imp) ? 0.02 : 0.045) * (P.minds[IMP].react ? 0.4 : 1))
    if (P.boredom > 1 && !busy(imp)) {
      const free = [EARS, SAGE].filter((i) => !busy(sc.agents[i]) && baseOf(sc.agents[i], sc.t) !== 'asleep')
      if (free.length) {
        const target = free.length > 1 ? (Math.random() < (P.patience > 0.2 ? 0.7 : 0.35) ? EARS : SAGE) : free[0]
        P.prank = { kind: pickRandom(['zap', 'note', 'boo'] as const), target, t: 0, stage: 0, payback: false }
        react(P, IMP, 'mischief', 1.25, { lookAt: target })
        P.boredom = randomBetween(0, 0.2)
      }
    }
  }
  const pr = P.prank
  if (pr) {
    pr.t += dt
    if (pr.kind === 'zap' && pr.t > 1.2 && pr.t < 1.5) P.zap = true
    if (pr.stage === 0 && pr.t > 1.3) {
      pr.stage = 1
      prankLands(P, sc, hooks)
      react(P, IMP, pr.kind === 'note' ? 'wink' : 'laugh', pr.kind === 'note' ? 0.9 : 2, { lookAt: pr.target })
    }
    if (pr.stage === 1 && pr.kind === 'note' && pr.t > 2.3) {
      pr.stage = 2
      react(P, IMP, 'laugh', 1.6, { lookAt: pr.target })
    }
    if (pr.t > 3.6) {
      if (pr.payback) P.apology = { t: 0, payback: true, done: false, heart: -1 }
      else if (pr.target === EARS && P.patience < 0.45 && Math.random() < 0.6) P.apology = { t: 0, payback: false, done: false, heart: -1 }
      P.prank = null
    }
  }
  const ap = P.apology
  if (ap) {
    ap.t += dt
    if (ap.payback && !ap.done) {
      ap.done = true
      // Ears returns the favour with a note of its own
      P.notes.push({ on: IMP, text: 'no.', t: 0, x: 0, y: 0, vy: 0, fall: -1, kept: -1, fly: { from: head(ears), t: 0 }, felt: false })
      react(P, EARS, 'amused', 2.6, { lookAt: IMP })
      later(P, 0.45, () => react(P, IMP, 'surprised', 0.5))
      later(P, 1, () => {
        react(P, IMP, 'sheepish', 2.4, { lookAt: EARS })
        say(P, IMP, pickRandom(SAY.sorry))
      })
      P.patience = 0.75
    } else if (!ap.payback && !ap.done && ap.t > 0.3) {
      ap.done = true
      ap.heart = 0
      react(P, IMP, 'sheepish', 2.6, { lookAt: EARS })
      say(P, IMP, pickRandom(SAY.sorry))
      later(P, 1.4, () => {
        const e = choose(P.minds[EARS], [['flustered', 2], ['fond', 1.5], ['amused', 1.5]])
        react(P, EARS, e, 2.2, e === 'flustered' ? { look: { x: -Math.sign(imp.x - ears.x), y: 0.4 } } : { lookAt: IMP })
        P.patience = Math.min(1, P.patience + 0.45)
      })
    }
    if (ap.heart >= 0) ap.heart += dt
    if (ap.t > 4) P.apology = null
  }

  /* ---- notes: worn until noticed; Ears peels them off, Crest keeps them ---- */
  for (const n of P.notes) {
    n.t += dt
    const wearer = sc.agents[n.on]
    if (n.kept >= 0) {
      n.kept += dt
      const k = Math.min(1, dt * 5)
      n.x += (sage.x - n.x) * k
      n.y += (sage.y - 20 - n.y) * k
    } else if (n.fall < 0) {
      const h = head(wearer)
      const tx = h.x + 16
      const ty = h.y + 6
      if (n.fly) {
        n.fly.t += dt * 1.6
        const q = smooth(Math.min(1, n.fly.t))
        n.x = lerp(n.fly.from.x, tx, q)
        n.y = lerp(n.fly.from.y, ty, q) - Math.sin(q * Math.PI) * 40
        if (n.fly.t >= 1) n.fly = null
      } else {
        n.x = tx
        n.y = ty
      }
      const notice = n.on === IMP ? 3.2 : 6
      if (n.t > notice - 1.2 && !n.felt && !P.minds[n.on].react) {
        n.felt = true
        react(P, n.on, n.on === EARS ? 'skeptic' : n.on === SAGE ? 'puzzled' : 'sheepish', 1.2, { look: { x: 1, y: -1 }, tilt: n.on === SAGE ? -0.1 : 0 })
      }
      if (n.t > notice) {
        if (n.on === SAGE) {
          n.kept = 0
          react(P, SAGE, 'fascinated', 2, { look: { x: 0.6, y: 0.4 }, tilt: 0.1 })
          muse(P, 'oh!', 1.4)
        } else {
          n.fall = 0
          if (n.on === EARS) {
            const e = choose(P.minds[EARS], [['unimpressed', 3], ['annoyed', P.patience < 0.4 ? 2 : 0.5], ['amused', 1]])
            react(P, EARS, e, 2, { lookAt: IMP, roll: e === 'unimpressed' })
            if (Math.random() < 0.5) say(P, EARS, pickRandom(SAY.prankedMild))
          } else react(P, IMP, 'laugh', 1.6, { lookAt: EARS }) // laughs at itself
        }
      }
    } else {
      n.fall += dt
      n.vy += 260 * dt
      n.y = Math.min(-4, n.y + n.vy * dt)
      n.x += 30 * dt
    }
  }
  P.notes = P.notes.filter((n) => n.fall < 1.4 && n.kept < 0.9)

  /* ---- Ears on its own: glances at the others, privately ---- */
  if (!P.minds[EARS].react) {
    P.glance -= dt
    if (P.glance <= 0) {
      P.glance = randomBetween(7, 13)
      const impLooking = Math.sign(ears.x - imp.x) === imp.dir
      if ((sage.st === 'act' || P.think.t >= 0) && Math.random() < 0.6) {
        react(P, EARS, 'fond', 1.6, { lookAt: SAGE })
        if (impLooking) later(P, 1, () => react(P, EARS, 'flustered', 1.2, { look: { x: -Math.sign(imp.x - ears.x), y: 0.3 } })) // caught
      } else if (P.minds[IMP].react?.emo === 'laugh') react(P, EARS, 'unimpressed', 1.4, { lookAt: IMP, roll: true })
      else react(P, EARS, pickRandom<Emotion>(['deadpan', 'skeptic']), 1.4, { lookAt: pickRandom([IMP, SAGE]) })
    }
  }

  /* ---- Crest: trains of thought ---- */
  const th = P.think
  if (th.t < 0) {
    th.next -= dt
    if (th.next <= 0 && !P.minds[SAGE].react && !busy(sage)) {
      const steps: Step[] = [{ emo: 'pensive', glyph: pickRandom(SAY.thought), dur: randomBetween(1.8, 2.8) }]
      if (Math.random() < 0.6) steps.push({ emo: 'puzzled', glyph: pickRandom(['?', 'hm.', 'wait…']), dur: randomBetween(1.4, 2.2), tilt: -0.1 })
      const end = Math.random()
      if (end < 0.4) steps.push({ emo: 'eureka', glyph: 'bulb', dur: 1.6 })
      else if (end < 0.65) steps.push({ emo: 'content', glyph: '…', dur: 1.2 })
      th.steps = steps
      th.t = 0
      th.next = randomBetween(8, 15)
    }
  } else {
    th.t += dt
    const cur = currentStep(P)
    if (!cur) th.t = -1
    else if (cur.emo === 'eureka' && !cur.hopped) {
      cur.hopped = true
      hooks.hop(sage)
    }
  }

  for (const q of P.quips) q.t += dt
  P.quips = P.quips.filter((q) => q.t < 2.2)

  // ease each agent's head tilt toward what its face calls for
  for (const a of sc.agents) {
    const m = P.minds[a.i]
    const cur = a.i === SAGE ? currentStep(P) : null
    let goal = m.react?.tilt ?? cur?.tilt ?? 0
    if (a.i === EARS && m.react?.emo === 'skeptic') goal = -0.05
    if (a.i === IMP && !m.react && Math.sin(P.t * 0.4) > 0) goal = Math.sin(P.t * 2.2) * 0.04 // humming along
    m.tilt += (goal - m.tilt) * Math.min(1, dt * 6)
  }
}

function currentStep(P: PersonaState): Step | null {
  const th = P.think
  if (th.t < 0) return null
  let acc = 0
  for (const s of th.steps) {
    if (th.t < acc + s.dur) return s
    acc += s.dur
  }
  return null
}

/** The face to draw for an agent, given the scene's own emotion for it. */
export function personaFace(sc: SceneState, a: Agent, base: Emotion, hovered: boolean): Emotion {
  const P = sc.persona
  if (LOCKED.includes(base)) return base
  notice(sc, a, base)
  const m = P.minds[a.i]
  if (m.react) return m.react.emo
  const step = a.i === SAGE ? currentStep(P) : null
  if (step?.emo && (base === 'neutral' || base === 'focus' || base === 'sleepy')) return step.emo
  if (base === 'neutral') {
    if (hovered) return a.i === EARS ? 'flustered' : a.i === IMP ? 'love' : 'fascinated'
    return restFace(P, a)
  }
  return m.lens ?? base
}

/** Where an agent's eyes go when its personality has somewhere to look, else null. */
export function personaGaze(sc: SceneState, a: Agent): Point | null {
  const r = sc.persona.minds[a.i].react
  if (!r) return null
  if (r.roll && r.t > 0.4 && r.t < 1.3) {
    const an = Math.PI * (1 + (r.t - 0.4) / 0.9)
    return { x: a.x + Math.cos(an) * 50, y: a.y - 38 - 30 + Math.sin(an) * 40 }
  }
  if (r.lookAt !== undefined) return head(sc.agents[r.lookAt])
  if (r.look) return { x: a.x + r.look.x * 50, y: a.y - 38 + r.look.y * 50 }
  if (r.lookCursor && sc.mouse.inside) return sc.mouse
  return null
}

export const personaTilt = (sc: SceneState, a: Agent) => sc.persona.minds[a.i].tilt

/** A visitor poked an idle agent: each answers in character, and repeated pokes escalate. */
export function personaPoke(sc: SceneState, a: Agent) {
  const P = sc.persona
  const m = P.minds[a.i]
  m.pokes = m.pokes.filter((t) => P.t - t < 5).concat(P.t)
  const n = m.pokes.length
  if (a.i === EARS) {
    if (n === 1) {
      react(P, EARS, choose(m, [['skeptic', 3], ['deadpan', 1.5], ['amused', 1]]), 1.8, { lookCursor: true })
      if (Math.random() < 0.5) say(P, EARS, pickRandom(['yes?', 'hm?', 'hello.']))
    } else if (n === 2) {
      react(P, EARS, 'unimpressed', 2, { lookCursor: true, roll: true })
      say(P, EARS, pickRandom(['can i help you?', 'what.', 'still here.']))
    } else {
      react(P, EARS, 'annoyed', 2.2, { lookCursor: true })
      say(P, EARS, pickRandom(['stop.', 'ok. enough.', 'i am working.']))
      P.patience = Math.max(0, P.patience - 0.15)
    }
  } else if (a.i === IMP) {
    react(P, IMP, n >= 3 ? 'wink' : choose(m, [['laugh', 3], ['happy', 2], ['proud', 2]]), 1.6, { lookCursor: true })
    say(P, IMP, n >= 3 ? pickRandom(['ok ok!', 'my turn next!', 'hehe']) : pickRandom(['hehe', 'again!', 'boop!', 'hi!!']))
    P.boredom = Math.min(0.95, P.boredom + 0.25) // it gets ideas
  } else {
    react(P, SAGE, n >= 2 ? 'fascinated' : 'puzzled', 2, { lookCursor: true, tilt: n >= 2 ? 0.12 : -0.12 })
    muse(P, n >= 2 ? 'hello?' : '?', 1.6)
  }
}

/* ---------- the extras: quips, thoughts, notes, the zap, a peace offering ---------- */
const SERIF = "'Cormorant Garamond', Georgia, serif"

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, alpha: number) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.font = `italic 600 15px ${SERIF}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const w = ctx.measureText(text).width + 16
  roundRect(ctx, x - w / 2, y - 10, w, 20, 10)
  ctx.fillStyle = 'rgba(20,24,26,0.88)'
  ctx.fill()
  ctx.strokeStyle = '#5a6467'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#e8eded'
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}

function thought(ctx: CanvasRenderingContext2D, x: number, y: number, glyph: string, t: number, alpha: number) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = '#f2f5f5'
  if (glyph === 'bulb') {
    const g = ctx.createRadialGradient(x + 8, y, 1, x + 8, y, 20)
    g.addColorStop(0, 'rgba(255,225,130,0.5)')
    g.addColorStop(1, 'rgba(255,225,130,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x + 8, y, 20, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#ffe08a'
    ctx.beginPath()
    ctx.arc(x + 8, y - 1, 6 + Math.sin(t * 8) * 0.4, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#9aa1a3'
    ctx.fillRect(x + 5, y + 4, 6, 4)
    ctx.restore()
    return
  }
  for (const [dx, dy, r] of [[-9, 22, 2], [-5, 14, 3.2]]) {
    ctx.beginPath()
    ctx.arc(x + dx, y + dy, r, 0, TAU)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(x + 8, y, Math.max(17, glyph.length * 4.4), 12, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#23282b'
  ctx.font = `italic 600 15px ${SERIF}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(glyph, x + 8, y + 0.5)
  ctx.restore()
}

export function drawPersona(ctx: CanvasRenderingContext2D, sc: SceneState) {
  const P = sc.persona
  const [ears, imp, sage] = sc.agents
  // the zap: a crackle from the antenna to the target's head
  if (P.zap && P.prank) {
    const a = { x: imp.x, y: imp.y - 73 }
    const b = head(sc.agents[P.prank.target])
    ctx.save()
    ctx.strokeStyle = 'rgba(200,228,255,0.95)'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    for (let k = 1; k < 7; k++) {
      const q = k / 7
      ctx.lineTo(lerp(a.x, b.x, q) + randomBetween(-5, 5), lerp(a.y, b.y, q) - Math.sin(q * Math.PI) * 30 + randomBetween(-5, 5))
    }
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
    ctx.restore()
  }
  // sticky notes (Ears's payback note is blue)
  for (const n of P.notes) {
    ctx.save()
    ctx.translate(n.x, n.y)
    ctx.rotate(0.22 + (n.fall >= 0 ? n.fall * 3 : Math.sin(P.t * 3 + n.t) * 0.04))
    if (n.kept >= 0) ctx.globalAlpha *= Math.max(0, 1 - n.kept / 0.9)
    ctx.fillStyle = n.on === IMP ? '#9fd6f2' : '#f2dd6b'
    ctx.fillRect(-9, -9, 18, 18)
    ctx.fillStyle = 'rgba(0,0,0,0.12)'
    ctx.fillRect(-9, -9, 18, 3.5)
    ctx.fillStyle = '#3a3320'
    ctx.font = `italic 700 7px ${SERIF}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(n.text, 0, 1.5)
    ctx.restore()
  }
  // Antenna's peace offering floats over to Ears
  const ap = P.apology
  if (ap && ap.heart >= 0 && ap.heart < 2.4) {
    const q = Math.min(1, ap.heart / 1.4)
    const a = head(imp)
    const b = head(ears)
    const x = lerp(a.x, b.x, smooth(q))
    const y = a.y - 14 - Math.sin(q * Math.PI) * 26
    const s = 1 + Math.max(0, ap.heart - 1.4) * 0.6
    ctx.save()
    ctx.globalAlpha *= clamp((2.4 - ap.heart) * 2, 0, 1)
    ctx.translate(x, y)
    ctx.scale(s, s)
    ctx.fillStyle = '#ff8fab'
    ctx.beginPath()
    ctx.moveTo(0, 5)
    ctx.bezierCurveTo(-8, -1, -4, -7, 0, -3)
    ctx.bezierCurveTo(4, -7, 8, -1, 0, 5)
    ctx.fill()
    ctx.restore()
  }
  // Crest's train of thought
  const th = P.think
  if (th.t >= 0) {
    let acc = 0
    for (const s of th.steps) {
      if (th.t < acc + s.dur) {
        const local = th.t - acc
        const h = head(sage)
        thought(ctx, h.x + 24, h.y - 30, s.glyph, P.t, clamp(Math.min(local * 4, (s.dur - local) * 4, th.t * 3), 0, 1))
        break
      }
      acc += s.dur
    }
  }
  // quips
  for (const q of P.quips) {
    if (q.t <= 0) continue
    const h = head(sc.agents[q.who])
    pill(ctx, h.x, h.y - 24 - q.t * 6, q.text, clamp(Math.min(q.t * 5, (2.2 - q.t) * 2), 0, 1))
  }
}

