// Personalities layered over whatever scene is running. The scene decides what each robot is doing; this
// decides how each one feels about it. Every robot has a mood that drifts, a running feeling of its own
// (patience, boredom, wonder), and its own reading of the same moment, so a cheer, a surprise or a prank
// gets a different answer depending on who it lands on, how their day is going and what they did last.
//
// Ears: reserved and dry on the surface. Underneath it is particular, quietly competent, and soft on the
//   other two, especially the thinker, though it would never say so. It deadpans, raises one brow, rolls its
//   eyes at the prankster, and lets a smile slip when it thinks nobody is looking. Pranked too often, its
//   patience runs out and it gets even.
// Antenna: sunny, loud and impulsive. Gets bored fast, and boredom turns into pranks. Lives for a reaction,
//   especially from Ears, feels bad when it pushes too far, and apologises. Bounces back from anything.
// Crest: the thinker. Gentle, absent-minded, a little anxious. Gets lost in trains of thought, turns
//   problems over, is fascinated by small things, reads whenever it can, and keeps the notes it's pranked with.

const rand = (a, b) => a + Math.random() * (b - a)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }

const EARS = 0, IMP = 1, SAGE = 2
const lerpTo = (a, b) => a + (b - a) * 0.6
const BASE_MOOD = [0, 0.6, 0.2]
const SAY = {
  cheer: ['wow.', 'riveting.', 'congrats, i guess.', 'sure.', 'ok. that was good.', '…fine. nice.', 'mm.'],
  bad: ['figures.', 'classic.', 'as expected.', 'great.'],
  prankedMild: ['cute.', 'mm-hm.', 'wow.', 'hilarious.'],
  prankedMid: ['really?', 'every time.', 'again?', 'unbelievable.'],
  prankedDone: ['enough.', 'ok. my turn.', 'i will end you.'],
  cursor: ['can i help you?', 'hm?', 'yes?'],
  impCheer: ['yay!', 'again!', 'woo!', 'nice!!'],
  sorry: ['sorry!!', 'too far?', 'friends?'],
  sage: ['hm.', '…', '?', 'π', '∑', 'λ', '∞', 'why?', 'wait…'],
}

// weighted choice that avoids repeating the robot's last two reactions
function choose(m, options) {
  const usable = options.filter(([, w]) => w > 0)
  const fresh = usable.filter(([e]) => !m.recent.slice(-2).includes(e))
  const list = fresh.length ? fresh : usable
  let r = Math.random() * list.reduce((s, [, w]) => s + w, 0)
  for (const option of list) { r -= option[1]; if (r <= 0) return option[0] }
  return list.length ? list[list.length - 1][0] : 'idle'
}

const cast = (bots) => [EARS, IMP, SAGE].map((i) => bots.find((b) => b.i === i) || bots[i])
const asleep = (b) => b.zzz || b.sceneEmo === 'sleep'
const head = (b) => ({ x: b.x, y: b.y + b.dy - 62 })
const lookingAt = (from, to) => Math.sign(to.x - from.x) === Math.sign(from.lx) && Math.abs(from.lx) > 0.4

function setup(S) {
  const mind = (i) => ({ mood: BASE_MOOD[i], react: null, recent: [], sustain: null, scene: undefined, lastHop: 0, tilt: 0, tiltGoal: 0 })
  return (S.persona = {
    t: 0,
    m: [mind(0), mind(1), mind(2)],
    later: [],
    patience: 1, // Ears
    boredom: rand(0.1, 0.4), // Antenna
    prank: null,
    apology: null,
    think: { next: rand(4, 8), t: -1, steps: [] }, // Crest
    glance: rand(6, 10), // Ears
    cursorSaid: -99,
    quips: [],
    notes: [],
  })
}
// timed follow-ups run on the scene clock, so they stay in step when a tab is hidden or fast-forwarded
const later = (P, delay, fn) => P.later.push({ at: P.t + delay, fn })

/* ---------- reactions ---------- */
function react(P, b, emo, dur, extra = {}) {
  const m = P.m[b.i]
  m.react = { emo, t: 0, dur, ...extra }
  m.recent.push(emo); if (m.recent.length > 4) m.recent.shift()
}
function say(P, b, text, delay = 0) { P.quips = P.quips.filter((q) => q.b !== b); P.quips.push({ b, text, t: -delay }) }
function muse(P, glyph, dur = 1.8) { P.think.t = 0; P.think.steps = [{ glyph, dur }] }

// what the scene's own feeling (b.emo) turns into, per robot
function interpret(P, b, s, team) {
  const m = P.m[b.i], [, imp] = team
  if (b.i === EARS) {
    if (s === 'happy') {
      const watched = lookingAt(imp, b)
      const e = choose(m, [['amused', 3 + m.mood * 3], ['proud', 2.5], ['fond', 1.5], ['flustered', watched ? 1.5 : 0.2], ['deadpan', 1]])
      if (e === 'flustered') { react(P, b, 'flustered', 1.4, { look: { x: -Math.sign(imp.x - b.x) * 0.9, y: 0.4 } }); return 'amused' }
      return e
    }
    if (s === 'sad') { if (Math.random() < 0.35) say(P, b, pick(SAY.bad), 0.4); return choose(m, [['unimpressed', 3], ['annoyed', 1.5], ['deadpan', 2]]) }
    if (s === 'wow') { react(P, b, 'wow', 0.35); return 'skeptic' } // composure back almost at once
    if (s === 'focus') return 'deadpan'
  }
  if (b.i === IMP) {
    if (s === 'happy') return choose(m, [['gleeful', 3], ['laugh', 2], ['excited', 2.5]])
    if (s === 'sad') { react(P, b, 'sad', 0.9); return Math.random() < 0.3 ? 'sheepish' : 'gleeful' } // never down for long
    if (s === 'wow') return 'excited'
    if (s === 'focus') return P.boredom > 0.6 ? 'mischief' : 'focus'
  }
  if (b.i === SAGE) {
    if (s === 'happy') { const e = choose(m, [['content', 3], ['fascinated', 2], ['eureka', 1.2], ['dreamy', 1.2]]); if (e === 'eureka') muse(P, 'bulb', 1.6); return e }
    if (s === 'sad') { if (Math.random() < 0.5) muse(P, pick(['hm.', 'why?', '?']), 2); return choose(m, [['pensive', 3], ['puzzled', 2]]) }
    if (s === 'wow') { const e = choose(m, [['fascinated', 3], ['puzzled', 1.2]]); m.tiltGoal = e === 'fascinated' ? 0.1 : -0.12; return e }
    if (s === 'focus') return 'absorbed'
  }
  return null
}

// somebody else is celebrating
function onCheer(P, b, who) {
  const m = P.m[b.i]
  if (b.i === EARS) {
    const e = choose(m, [['quip', 2.5], ['amused', 1.5 + m.mood * 2], ['fond', who.i === SAGE ? 2.5 : 0.6], ['skeptic', 1.5], ['none', 1]])
    if (e === 'quip') { say(P, b, pick(SAY.cheer), 0.5); react(P, b, 'unimpressed', 1.6, { lookAt: who }) }
    else if (e !== 'none') react(P, b, e, rand(1.2, 2), { lookAt: who })
  } else if (b.i === IMP) {
    const e = choose(m, [['excited', 3], ['gleeful', 2], ['cheer', 1.5]])
    react(P, b, e === 'cheer' ? 'excited' : e, 1.5, { lookAt: who })
    if (e === 'cheer') { say(P, b, pick(SAY.impCheer)); b.hop = Math.max(b.hop, 1) }
    P.boredom = Math.max(0, P.boredom - 0.15)
  } else {
    if (b.book && Math.random() < 0.45) return // too absorbed to notice
    react(P, b, choose(m, [['content', 3], ['fascinated', 1.5], ['dreamy', 1]]), 1.6, { lookAt: who })
  }
}

function onCursorNear(P, b) {
  if (P.m[b.i].react) return
  if (b.i === EARS) {
    react(P, b, 'skeptic', 1.8, { lookCursor: true })
    if (P.t - P.cursorSaid > 40 && Math.random() < 0.5) { P.cursorSaid = P.t; say(P, b, pick(SAY.cursor), 0.4) }
  } else if (b.i === IMP) { react(P, b, pick(['excited', 'gleeful', 'wink']), 1.4, { lookCursor: true }); if (Math.random() < 0.4) b.hop = 1 }
  else if (!b.book || Math.random() < 0.3) { react(P, b, 'fascinated', 2.4, { lookCursor: true, tilt: 0.12 }); muse(P, '?', 1.6) }
}

/* ---------- pranks ---------- */
function prankLands(P, team) {
  const pr = P.prank, [ears, imp] = team, tg = pr.target, mt = P.m[tg.i]
  if (pr.kind === 'boo') say(P, imp, 'boo!')
  if (pr.kind === 'note') { P.notes.push({ on: tg, text: pick(['hi', 'boop', ':)', 'kick me', 'hello']), t: 0, fall: -1, x: 0, y: 0, vy: 0 }); return }
  tg.hop = 1
  if (tg === ears) {
    const p = P.patience
    P.patience = Math.max(0, p - 0.34); mt.mood -= 0.25
    react(P, tg, 'wow', 0.3)
    if (p > 0.66) {
      const e = choose(mt, [['unimpressed', 3], ['deadpan', 1.5], ['amused', 1.2]])
      later(P, 0.3, () => {
        react(P, tg, e, 2.2, { lookAt: imp, roll: e === 'unimpressed' })
        if (e !== 'amused' && Math.random() < 0.6) say(P, tg, pick(SAY.prankedMild))
        if (e === 'amused') later(P, 1.4, () => react(P, tg, 'deadpan', 1.2, { lookAt: imp })) // catches itself smiling
      })
    } else if (p > 0.33) {
      later(P, 0.3, () => { react(P, tg, 'annoyed', 2.4, { lookAt: imp, roll: Math.random() < 0.5 }); say(P, tg, pick(SAY.prankedMid), 0.2) })
    } else {
      later(P, 0.3, () => { react(P, tg, 'annoyed', 2.6, { lookAt: imp }); say(P, tg, pick(SAY.prankedDone), 0.2) })
      pr.payback = true
    }
  } else {
    // the thinker treats a prank as a puzzle, or a gift
    mt.mood -= 0.05
    const e = choose(mt, [['puzzled', 3], ['fascinated', 2], ['flustered', 1.5]])
    react(P, tg, 'wow', 0.3)
    later(P, 0.3, () => { react(P, tg, e, 2.2, { lookAt: imp, tilt: e === 'puzzled' ? -0.12 : 0.1 }); if (e !== 'flustered') muse(P, e === 'fascinated' ? 'oh!' : '?', 1.8) })
  }
}

/* ---------- the main tick ---------- */
export function persona(S, dt) {
  const bots = S.bots
  if (!bots || bots.length < 3) return
  const P = S.persona || setup(S), team = cast(bots), [ears, imp, sage] = team
  P.t += dt
  imp.zap = false
  const due = P.later.filter((l) => l.at <= P.t); P.later = P.later.filter((l) => l.at > P.t); due.forEach((l) => l.fn())

  for (const b of team) {
    const m = P.m[b.i]
    b.sceneEmo = b.emo
    m.mood += (BASE_MOOD[b.i] - m.mood) * dt * 0.05
    if (m.react) { m.react.t += dt; if (m.react.t > m.react.dur) m.react = null }
    // the scene's feeling changed: read it in character
    if (b.sceneEmo !== m.scene) { m.scene = b.sceneEmo; m.sustain = asleep(b) ? null : interpret(P, b, b.sceneEmo, team) }
    // somebody hopped for joy
    if (b.hop > 0.95 && m.lastHop <= 0.95 && !(P.prank && P.prank.target === b)) {
      m.mood = Math.min(1, m.mood + 0.15)
      for (const o of team) if (o !== b && !asleep(o)) onCheer(P, o, b)
    }
    m.lastHop = b.hop
  }
  P.patience = Math.min(1, P.patience + dt * 0.008)

  // the cursor drifting close to someone
  if (S.mouse) for (const b of team) {
    const near = Math.hypot(S.mouse.x + (S.cam || 0) - b.x, S.mouse.y - (b.y - 40)) < 70
    if (near && !b.wasNear && !asleep(b)) onCursorNear(P, b)
    b.wasNear = near
  }

  /* ---- Antenna: boredom, then mischief, then a prank, then maybe sorry ---- */
  if (!asleep(imp) && !P.prank && !P.apology) {
    P.boredom += dt * 0.045 * (P.m[IMP].react ? 0.4 : 1)
    if (P.boredom > 1) {
      const target = Math.random() < (P.patience > 0.2 ? 0.7 : 0.35) ? ears : sage
      if (!asleep(target)) { P.prank = { kind: pick(['zap', 'note', 'boo']), target, t: 0, stage: 0 }; react(P, imp, 'mischief', 1.25, { lookAt: target }) }
      P.boredom = rand(0, 0.2)
    }
  }
  const pr = P.prank
  if (pr) {
    pr.t += dt
    if (pr.kind === 'zap' && pr.t > 1.2 && pr.t < 1.5) imp.zap = true
    if (pr.stage === 0 && pr.t > 1.3) {
      pr.stage = 1; prankLands(P, team)
      react(P, imp, pr.kind === 'note' ? 'wink' : 'laugh', pr.kind === 'note' ? 0.9 : 2, { lookAt: pr.target })
    }
    if (pr.stage === 1 && pr.kind === 'note' && pr.t > 2.3) { pr.stage = 2; react(P, imp, 'laugh', 1.6, { lookAt: pr.target }) }
    if (pr.t > 3.6) {
      if (pr.payback) P.apology = { t: 0, payback: true }
      else if (pr.target === ears && P.patience < 0.45 && Math.random() < 0.6) P.apology = { t: 0 }
      P.prank = null
    }
  }
  const ap = P.apology
  if (ap) {
    ap.t += dt
    if (ap.payback && !ap.done) {
      ap.done = true
      // Ears returns the favour: a note of its own, slapped on Antenna
      P.notes.push({ on: imp, text: 'no.', t: 0, fall: -1, x: 0, y: 0, vy: 0, fly: { from: head(ears), t: 0 } })
      react(P, ears, 'amused', 2.6, { lookAt: imp })
      later(P, 0.45, () => react(P, imp, 'wow', 0.5))
      later(P, 1, () => { react(P, imp, 'sheepish', 2.4, { lookAt: ears }); say(P, imp, pick(SAY.sorry)) })
      P.patience = 0.75
    } else if (!ap.payback && !ap.done && ap.t > 0.3) {
      ap.done = true; ap.heart = 0
      react(P, imp, 'sheepish', 2.6, { lookAt: ears }); say(P, imp, pick(SAY.sorry))
      later(P, 1.4, () => {
        const e = choose(P.m[EARS], [['flustered', 2], ['fond', 1.5], ['amused', 1.5]])
        react(P, ears, e, 2.2, e === 'flustered' ? { look: { x: -Math.sign(imp.x - ears.x), y: 0.4 } } : { lookAt: imp })
        P.patience = Math.min(1, P.patience + 0.45)
      })
    }
    if (ap.heart !== undefined) ap.heart += dt
    if (ap.t > 4) P.apology = null
  }

  /* ---- notes: worn until noticed; Ears peels them off, Crest keeps them ---- */
  for (const n of P.notes) {
    n.t += dt
    const wearer = n.on
    if (n.kept !== undefined) {
      // tucked away into Crest's pocket for safekeeping
      n.kept += dt; const h = head(sage)
      n.x += (sage.x - n.x) * Math.min(1, dt * 5); n.y += (h.y + 42 - n.y) * Math.min(1, dt * 5)
      if (n.kept > 0.9) n.gone = true
    } else if (n.fall < 0) {
      const h = head(wearer), tx = h.x + 16, ty = h.y + 6
      if (n.fly) { n.fly.t += dt * 2.2; const q = ease(n.fly.t); n.x = n.fly.from.x + (tx - n.fly.from.x) * q; n.y = n.fly.from.y + (ty - n.fly.from.y) * q - Math.sin(q * Math.PI) * 30; if (n.fly.t >= 1) n.fly = null }
      else { n.x = tx; n.y = ty }
      const notice = wearer === imp ? 3.2 : 6
      if (n.t > notice - 1.2 && !n.felt && !P.m[wearer.i].react) {
        n.felt = true
        react(P, wearer, wearer === ears ? 'skeptic' : wearer === sage ? 'puzzled' : 'sheepish', 1.2, { look: { x: 1, y: -1 }, tilt: wearer === sage ? -0.1 : 0 })
      }
      if (n.t > notice) {
        if (wearer === sage) { n.kept = 0; react(P, sage, 'fascinated', 2, { look: { x: 0.6, y: 0.4 }, tilt: 0.1 }); muse(P, 'oh!', 1.4) }
        else {
          n.fall = 0
          if (wearer === ears) { const e = choose(P.m[EARS], [['unimpressed', 3], ['annoyed', P.patience < 0.4 ? 2 : 0.5], ['amused', 1]]); react(P, ears, e, 2, { lookAt: imp, roll: e === 'unimpressed' }); if (Math.random() < 0.5) say(P, ears, pick(SAY.prankedMild)) }
          else react(P, imp, 'laugh', 1.6, { lookAt: ears }) // laughs at itself
        }
      }
    } else { n.fall += dt; n.vy += 260 * dt; n.y += n.vy * dt; n.x += 30 * dt; if (n.fall > 1.4) n.gone = true }
  }
  P.notes = P.notes.filter((n) => !n.gone)

  /* ---- Ears on its own: glances at the others, privately ---- */
  if (!asleep(ears) && !P.m[EARS].react) {
    P.glance -= dt
    if (P.glance <= 0) {
      P.glance = rand(7, 13)
      if ((sage.book || P.think.t >= 0) && Math.random() < 0.6) {
        react(P, ears, 'fond', 1.6, { lookAt: sage })
        if (lookingAt(imp, ears)) later(P, 1, () => react(P, ears, 'flustered', 1.2, { look: { x: -Math.sign(imp.x - ears.x), y: 0.3 } })) // caught
      } else if (P.m[IMP].react && P.m[IMP].react.emo === 'laugh') react(P, ears, 'unimpressed', 1.4, { lookAt: imp, roll: true })
      else react(P, ears, pick(['deadpan', 'skeptic']), 1.4, { lookAt: pick([imp, sage]) })
    }
  }

  /* ---- Crest: trains of thought ---- */
  const th = P.think
  let thought = null
  if (!asleep(sage)) {
    if (th.t < 0) {
      th.next -= dt
      if (th.next <= 0 && !P.m[SAGE].react) {
        // wonder about something, turn it over, and maybe land somewhere
        const steps = [{ emo: sage.book ? 'dreamy' : 'pensive', glyph: pick(SAY.sage), dur: rand(1.8, 2.8) }]
        if (Math.random() < 0.6) steps.push({ emo: 'puzzled', glyph: pick(['?', 'hm.', 'wait…']), dur: rand(1.4, 2.2), tilt: -0.1 })
        const end = Math.random()
        if (end < 0.4) steps.push({ emo: 'eureka', glyph: 'bulb', dur: 1.6 })
        else if (end < 0.65) steps.push({ emo: 'content', glyph: '…', dur: 1.2 })
        th.steps = steps; th.t = 0; th.next = rand(8, 15)
      }
    } else {
      th.t += dt
      let acc = 0
      for (const s of th.steps) { if (th.t < acc + s.dur) { thought = s; break } acc += s.dur }
      if (!thought) th.t = -1
      else if (thought.emo === 'eureka' && !thought.hopped) { thought.hopped = true; sage.hop = Math.max(sage.hop, 0.6) }
    }
  }

  /* ---- settle what each face shows this frame ---- */
  for (const b of team) {
    b.hopScale = b === ears && !(P.prank && P.prank.target === ears) ? 0.45 : 1 // only ever a small hop, unless startled
    if (asleep(b)) { b.tilt = 0; b.face = null; continue }
    const m = P.m[b.i], r = m.react
    let emo, tilt = 0
    if (r) {
      emo = r.emo
      if (r.lookAt) { b.lx = clamp((r.lookAt.x - b.x) / 50, -1, 1); b.ly = -0.1 }
      if (r.look) { b.lx = r.look.x; b.ly = r.look.y }
      if (r.lookCursor && S.mouse) { b.lx = clamp((S.mouse.x + (S.cam || 0) - b.x) / 60, -1, 1); b.ly = clamp((S.mouse.y - (b.y - 40)) / 60, -1, 1) }
      if (r.roll && r.t > 0.4 && r.t < 1.3) { const a = Math.PI * (1 + (r.t - 0.4) / 0.9); b.lx = Math.cos(a) * 0.9; b.ly = -0.5 + Math.sin(a) * 0.7 }
      if (r.tilt !== undefined) tilt = r.tilt
    } else if (b === sage && thought && thought.emo) {
      emo = thought.emo; tilt = thought.tilt || 0
      if (!sage.book) { sage.lx = emo === 'pensive' ? -0.4 : 0.5; sage.ly = emo === 'pensive' ? 0.5 : -0.8 }
    } else if (b.sceneEmo === 'idle' || !m.sustain) {
      emo = restFace(P, b)
    } else { emo = m.sustain; tilt = m.tiltGoal }
    if (!r && S.mouse && b.sceneEmo === 'idle' && !b.book) {
      const dx = S.mouse.x + (S.cam || 0) - b.x, dy = S.mouse.y - (b.y - 40)
      if (Math.hypot(dx, dy) < 260) { b.lx = lerpTo(b.lx, clamp(dx / 80, -1, 1)); b.ly = lerpTo(b.ly, clamp(dy / 80, -1, 1)) }
    }
    if (b === sage && b.book && !r && !(thought && thought.emo)) { emo = 'absorbed'; b.lx = Math.sin(P.t * 1.3) * 0.5; b.ly = 0.8 } // reading the lines
    if (b === imp && (emo === 'gleeful' || emo === 'happy')) tilt = Math.sin(P.t * 2.2) * 0.05 // humming along
    if (b === ears && emo === 'skeptic') tilt = -0.05
    b.face = emo || b.sceneEmo // what the face shows; b.emo stays the scene's own
    m.tilt += (tilt - m.tilt) * Math.min(1, dt * 6)
    b.tilt = m.tilt
  }
  for (const q of P.quips) q.t += dt
  P.quips = P.quips.filter((q) => q.t < 2.2)
  P.thought = thought
}

// a robot under a world point (market scenes scroll, so account for the camera)
export function botAt(S, p) {
  if (!S.bots || !p) return null
  const x = p.x + (S.cam || 0)
  return S.bots.find((b) => Math.abs(x - b.x) < 30 && p.y < b.y + b.dy - 6 && p.y > b.y + b.dy - 70) || null
}

// you poked a robot: each answers in character, and repeated pokes escalate
export function poke(S, target) {
  const P = S.persona || setup(S), b = target, m = P.m[b.i]
  P.pokes = P.pokes || [[], [], []]
  P.pokes[b.i] = P.pokes[b.i].filter((t) => P.t - t < 5).concat(P.t)
  const n = P.pokes[b.i].length
  if (asleep(b)) { b.hop = 0.4; return }
  if (b.i === EARS) {
    if (n === 1) { react(P, b, choose(m, [['skeptic', 3], ['deadpan', 1.5], ['amused', 1]]), 1.8, { lookCursor: true }); if (Math.random() < 0.5) say(P, b, pick(['yes?', 'hm?', 'hello.'])) }
    else if (n === 2) { react(P, b, 'unimpressed', 2, { lookCursor: true, roll: true }); say(P, b, pick(['can i help you?', 'what.', 'still here.'])) }
    else { react(P, b, 'annoyed', 2.2, { lookCursor: true }); say(P, b, pick(['stop.', 'ok. enough.', 'i am working.'])); P.patience = Math.max(0, P.patience - 0.15) }
    b.hop = Math.max(b.hop, 0.5)
  } else if (b.i === IMP) {
    react(P, b, n >= 3 ? 'wink' : choose(m, [['laugh', 3], ['gleeful', 2], ['excited', 2]]), 1.6, { lookCursor: true })
    say(P, b, n >= 3 ? pick(['ok ok!', 'my turn next!', 'hehe']) : pick(['hehe', 'again!', 'boop!', 'hi!!']))
    b.hop = 1; P.boredom = Math.min(0.95, P.boredom + 0.25) // it gets ideas
  } else {
    if (b.book && n === 1) { react(P, b, 'dreamy', 1.6, { lookCursor: true }); muse(P, 'oh, hi', 1.4) }
    else { react(P, b, n >= 2 ? 'fascinated' : 'puzzled', 2, { lookCursor: true, tilt: n >= 2 ? 0.12 : -0.12 }); muse(P, n >= 2 ? 'hello?' : '?', 1.6) }
    b.hop = Math.max(b.hop, 0.4)
  }
}

function restFace(P, b) {
  if (b.i === EARS) return P.patience < 0.35 ? 'unimpressed' : P.m[EARS].mood > 0.35 ? 'amused' : 'deadpan'
  if (b.i === IMP) return P.boredom > 0.75 ? 'bored' : P.boredom > 0.45 ? 'idle' : Math.sin(P.t * 0.4) > 0 ? 'gleeful' : 'happy'
  if (b.book) return 'absorbed'
  if (P.m[SAGE].mood > 0.3) return 'content'
  return Math.sin(P.t * 0.23) > 0.45 ? 'dreamy' : 'idle' // drifting off now and then
}

/* ---------- drawing the extras ---------- */
function thoughtBubble(ctx, x, y, text, t, a) {
  ctx.save(); ctx.globalAlpha = a
  ctx.fillStyle = 'rgba(245,247,247,0.92)'
  for (const [dx, dy, r] of [[-9, 22, 2], [-5, 14, 3.2]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill() }
  ctx.beginPath(); ctx.ellipse(x + 8, y, Math.max(17, text.length * 4.2), 12, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#20262a'; ctx.font = 'italic 600 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 8, y + 0.5 + Math.sin(t * 2) * 0.6)
  ctx.restore()
}
function bulb(ctx, x, y, t) {
  ctx.save()
  const g = ctx.createRadialGradient(x, y, 1, x, y, 22); g.addColorStop(0, 'rgba(255,225,130,0.55)'); g.addColorStop(1, 'rgba(255,225,130,0)')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill()
  ctx.shadowColor = 'rgba(255,220,120,0.9)'; ctx.shadowBlur = 10 + Math.sin(t * 8) * 3
  ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill()
  ctx.shadowBlur = 0; ctx.fillStyle = '#9aa1a3'; ctx.fillRect(x - 3, y + 5, 6, 4)
  ctx.restore()
}
function pill(ctx, x, y, text, a) {
  ctx.save(); ctx.globalAlpha = a
  ctx.font = '500 11px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const w = ctx.measureText(text).width + 14
  ctx.fillStyle = 'rgba(10,9,8,0.82)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 9, w, 18, 9); ctx.fill()
  ctx.fillStyle = '#ecd3aa'; ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}
function heartAt(ctx, x, y, s, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s)
  ctx.shadowColor = 'rgba(255,120,150,0.9)'; ctx.shadowBlur = 8; ctx.fillStyle = '#ff8fab'
  ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-8, -1, -4, -7, 0, -3); ctx.bezierCurveTo(4, -7, 8, -1, 0, 5); ctx.fill()
  ctx.restore()
}

export function drawPersona(ctx, S) {
  const P = S.persona, v = S.v
  if (!P || !v || !S.bots) return
  const [ears, imp, sage] = cast(S.bots)
  ctx.save(); ctx.translate(v.cx, v.gy); ctx.scale(v.s, v.s); ctx.translate(-(S.cam || 0), 0)
  // the zap: a crackle from the antenna to the target's head
  if (imp.zap && P.prank) {
    const a = { x: imp.x, y: imp.y + imp.dy - 72 }, b = head(P.prank.target)
    ctx.save(); ctx.strokeStyle = 'rgba(190,225,255,0.95)'; ctx.lineWidth = 1.6; ctx.shadowColor = 'rgba(160,210,255,1)'; ctx.shadowBlur = 10
    ctx.beginPath(); ctx.moveTo(a.x, a.y)
    for (let k = 1; k < 7; k++) { const q = k / 7; ctx.lineTo(a.x + (b.x - a.x) * q + rand(-5, 5), a.y + (b.y - a.y) * q - Math.sin(q * Math.PI) * 26 + rand(-5, 5)) }
    ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore()
  }
  // sticky notes (Ears's payback note is blue)
  for (const n of P.notes) {
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(0.22 + (n.fall >= 0 ? n.fall * 3 : Math.sin(P.t * 3 + n.t) * 0.04))
    if (n.kept !== undefined) ctx.globalAlpha = Math.max(0, 1 - n.kept / 0.9)
    ctx.fillStyle = n.on === imp ? '#9fd6f2' : '#f2dd6b'; ctx.fillRect(-8, -8, 16, 16)
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-8, -8, 16, 3)
    ctx.fillStyle = '#3a3320'; ctx.font = '600 5.5px ui-sans-serif, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.text, 0, 1.5)
    ctx.restore()
  }
  // Antenna's peace offering
  const ap = P.apology
  if (ap && ap.heart !== undefined && ap.heart < 2.4) {
    const q = Math.min(1, ap.heart / 1.4), a = head(imp), b = head(ears)
    heartAt(ctx, a.x + (b.x - a.x) * ease(q), a.y - 14 - Math.sin(q * Math.PI) * 24, 1 + Math.max(0, ap.heart - 1.4) * 0.6, Math.min(1, (2.4 - ap.heart) * 2))
  }
  // Crest's train of thought
  const th = P.think
  if (th.t >= 0 && !sage.zzz) {
    const h = head(sage)
    let acc = 0
    for (const s of th.steps) {
      if (th.t < acc + s.dur) {
        const local = th.t - acc, a = Math.max(0, Math.min(1, local * 4, (s.dur - local) * 4, th.t * 3))
        if (s.glyph === 'bulb') bulb(ctx, h.x + 22, h.y - 28, P.t)
        else thoughtBubble(ctx, h.x + 22, h.y - 28, s.glyph, P.t, a)
        break
      }
      acc += s.dur
    }
  }
  // quips
  for (const q of P.quips) if (q.t > 0) { const h = head(q.b); pill(ctx, h.x, h.y - 22 - q.t * 6, q.text, Math.min(1, q.t * 5, (2.2 - q.t) * 2)) }
  ctx.restore()
}
