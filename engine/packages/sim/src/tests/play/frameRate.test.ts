import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import {
  FRAME_BREAKPOINTS,
  FRAME_RATE_KITS,
  ingameFps,
  timerKind,
  timerScale,
  withTargetFps,
} from '../../frameRate'
import type { ReactionCore } from '../../reactionCore'
import { createVerdantDew } from '../../verdantDew'
import { hitFrames, play } from '../kit'

// Source: lego102lego's frame rate document (2026-12-20), whose tables use the limiter's target
const SOURCE = "lego102lego's frame rate document"

const gaps = (frames: number[]) => frames.slice(1).map((f, i) => f - frames[i])
const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length

describe('target frame rate', () => {
  it.each([
    [57, 57.32614, 1.026121],
    [116, 117.3561, 0.946786],
    [117, 118.3796, 1.055925],
    [217, 221.7778, 0.901804],
    [277, 284.8166, 0.877758],
    [278, 285.8736, 1.166016],
    [384, 399.1304, 0.835149],
    [385, 400.2104, 1.249343],
    [625, 665.7423, 0.751041],
  ])(`%i FPS runs and times as ${SOURCE} lists`, (target, fps, timer) => {
    expect(Math.abs(ingameFps(target) / fps - 1)).toBeLessThan(0.002)
    expect(Math.abs((timerScale(target) * 0.980392) / timer - 1)).toBeLessThan(
      0.002
    )
  })

  it.each([
    [116, 5.676],
    [384, 5.01],
  ])(`Gravity Interference at %i FPS keeps the ratio to 5.883 s of ${SOURCE}`, (target, seconds) => {
    expect(timerScale(target)).toBeCloseTo(seconds / 5.883, 2)
  })

  it('is 1 at 60 FPS, unset, or not a number, and finite at any target', () => {
    expect(timerScale()).toBe(1)
    expect(timerScale(60)).toBe(1)
    expect(timerScale(Number.NaN)).toBe(1)
    for (const fps of [-5, 0, 1, 30, 1000, 2000, 1e9])
      expect(timerScale(fps)).toBeGreaterThan(0.4)
    expect(timerScale(1e9)).toBeLessThan(2)
  })

  it.each([
    ['fast', [94, 104, 116, 131, 151, 178, 217, 277, 384, 625]],
    ['slow', [57, 95, 105, 117, 120, 132, 152, 179, 218, 278, 385, 626]],
    ['neutral', [90, 99, 109, 123, 140, 163, 196, 244, 322, 477]],
    // (timers as at 60 FPS)
    ['neutral', [60, 91, 101, 112, 126, 144, 167, 200, 249, 329, 486]],
  ] as const)(`%s frames as ${SOURCE} lists them: %j`, (kind, targets) => {
    expect(targets.filter((fps) => timerKind(fps) !== kind)).toEqual([])
  })

  it('a breakpoint is the last fast target and the first slow one', () => {
    expect(timerKind()).toBe('neutral')
    expect(FRAME_BREAKPOINTS.map(({ fast }) => fast)).toEqual([
      116, 131, 151, 178, 217, 277, 384,
    ])
    for (const { fast, slow } of FRAME_BREAKPOINTS) {
      expect([timerKind(fast), timerKind(slow)]).toEqual(['fast', 'slow'])
      expect(timerScale(fast)).toBeLessThan(timerScale(fast - 1))
      expect(timerScale(slow)).toBeGreaterThan(timerScale(slow + 1))
    }
  })

  it('60 FPS is no edit', () => {
    expect(withTargetFps({ edits: {}, targetFps: 384 }, 60)).toEqual({
      edits: {},
    })
    expect(withTargetFps({ edits: {} }, 5000).targetFps).toBe(1000)
  })

  /** The kits tested below, against what the document measures or by what the timer changes */
  const MEASURED: CharacterKey[] = [
    'Albedo',
    'Chasca',
    'Dehya',
    'Durin',
    'Furina',
    'Iansan',
    'Ifa',
    'Kachina',
    'Kinich',
    'Mitya',
    'Mualani',
    'Neuvillette',
    'Nicole',
    'Qiqi',
    'Sandrone',
    'Skirk',
    'TravelerPyro',
    'Wanderer',
    'Xilonen',
    'Xingqiu',
    'Yelan',
    'YumemizukiMizuki',
    'Zibai',
  ]
  // The interval of every `nth` hit with the label (2 hits a tick, or a repeating pattern)
  const CASES: [CharacterKey, string, string, number, number?][] = [
    ['Anastasya', 'E', 'Palestar Crown (Cryo)', 120, 2],
    ['Arlecchino', 'E', 'Blood-Debt Directive', 300],
    ['Chiori', 'E', 'Tamoto', 216],
    ['Emilie', 'E', 'Lumidouce Case (Level 1)', 90],
    ['HuTao', 'E CA', 'Blood Blossom', 240],
    ['Kaeya', 'Q', 'Glacial Waltz', 120, 3],
    ['KamisatoAyaka', 'Q', 'Soumetsu (cutting)', 15],
    ['Mavuika', 'E', 'Rings of Searing Radiance', 120],
    ['Navia', 'Q', 'Cannon Fire Support', 132, 3],
    ['Odette', 'E', '"Plume" Dance Move', 234],
    ['Rosaria', 'Q', 'Rites of Termination (DoT)', 120],
    ['TravelerCryo', 'E', 'Frostpierce Star', 176, 2],
    ['Chevreuse', 'hE', 'Short-Range Rapid Interdiction Fire (Heal)', 120],
    ['Venti', 'Q', "Wind's Grand Ode", 24],
    ['Vodyanitsa', 'E', "Horn of Spring's Call", 180],
    ['Xiangling', 'E', 'Guoba Flame', 100],
    ['Columbina', 'E', 'Gravity Ripple', 117],
    ['Escoffier', 'E', 'Frosty Parfait', 58.5],
    ['Ineffa', 'E', 'Birgitta Discharge', 119],
    ['Xiangling', 'Q', 'Pyronado', 73],
    ['YaeMiko', 'E', 'Sesshou Sakura (level 1)', 176],
    ['Citlali', 'Q E', 'Frostfall Storm', 59],
  ]
  it('covers the listed kits', () => {
    const tested = [...CASES.map(([k]) => k), ...MEASURED]
    expect([...new Set(tested)].sort()).toEqual([...FRAME_RATE_KITS].sort())
  })
  it.each(
    CASES
  )('%s: the ticks of %s follow the timer, without drift', (who, action, label, interval, nth = 1) => {
    const at = (targetFps?: number) =>
      hitFrames(
        play(`${who} ${action} W25`, [who], { targetFps }),
        label
      ).filter((_, i) => i % nth === 0)
    expect(at().length).toBeGreaterThan(1)
    expect(at(60)).toEqual(at())
    for (const fps of [undefined, 117, 384]) {
      const frames = at(fps)
      const expected = interval * timerScale(fps)
      // (the first and last tick are each rounded; more than that is drift)
      expect(Math.abs(mean(gaps(frames)) - expected)).toBeLessThanOrEqual(
        1 / gaps(frames).length
      )
      for (const gap of gaps(frames))
        expect(Math.abs(gap - expected)).toBeLessThanOrEqual(1)
    }
    expect(at(384).length).toBeGreaterThanOrEqual(at().length)
    expect(at(117).length).toBeLessThanOrEqual(at().length)
  })

  it('Ayaka: the Burst keeps its 19 cuts and the bloom, over a duration the timer sets', () => {
    const at = (label: string, targetFps?: number) =>
      hitFrames(
        play('KamisatoAyaka Q W10', ['KamisatoAyaka'], { targetFps }),
        label
      )
    for (const fps of [undefined, 120, 277, 385]) {
      const cuts = at('Soumetsu (cutting)', fps)
      expect(cuts).toHaveLength(19)
      expect(at('Soumetsu (bloom)', fps)).toEqual([
        cuts[0] + Math.round(300 * timerScale(fps)),
      ])
    }
  })

  it('Escoffier: the ticks fill the 20 s of Cold Storage Mode', () => {
    const ticks = (targetFps?: number) =>
      hitFrames(
        play('Escoffier E W25', ['Escoffier'], { targetFps }),
        'Frosty Parfait'
      ).length
    // 20 s at 58.5 frames a tick, scaled; a timer as at real time (99 FPS) loses none
    expect([60, 99, 117, 385, 384].map(ticks)).toEqual([21, 21, 20, 17, 25])
  })

  it('Xiangling: Guoba breathes fire only while it lasts', () => {
    const flames = (targetFps?: number) =>
      hitFrames(
        play('Xiangling E W10', ['Xiangling'], { targetFps }),
        'Guoba Flame'
      ).length
    expect([60, 117, 384, 385].map(flames)).toEqual([4, 4, 4, 3])
  })

  // A drain or gain per second runs at the timer's pace: points moved in the same 4 s
  it.each<[CharacterKey, string, string]>([
    ['Chasca', 'E', 'Nightsoul points'],
    ['Iansan', 'E', 'Nightsoul points'],
    ['Ifa', 'E', 'Nightsoul points'],
    ['Kachina', 'E', 'Nightsoul points'],
    ['Kinich', 'E', 'Nightsoul points'],
    ['Mualani', 'E', 'Nightsoul points'],
    ['Skirk', 'E', "Serpent's Subtlety"],
    ['TravelerPyro', 'E', 'Nightsoul points'],
    ['Wanderer', 'E', 'Kuugoryoku Points'],
    ['Xilonen', 'E', 'Nightsoul points'],
    ['Zibai', 'E', 'Phase Shift Radiance'],
  ])('%s: %s moves its %s at the pace of the timer', (who, action, name) => {
    const moved = (targetFps?: number) => {
      const windows = (
        play(`${who} ${action} W20`, [who], { targetFps }).resources ?? []
      ).filter((w) => w.owner === who && w.name === name)
      const value = (t: number) =>
        Number(windows.find((w) => w.start <= t && t < w.end)?.value)
      return Math.abs(value(300) - value(60))
    }
    const base = moved()
    expect(base).toBeGreaterThan(5)
    for (const fps of [117, 277, 384, 385])
      expect(Math.abs(moved(fps) - base / timerScale(fps))).toBeLessThan(2.1)
  })

  it('Neuvillette: the waves of a Charged Attack', () => {
    const waves = (targetFps: number) =>
      hitFrames(
        play('Neuvillette CA W10', ['Neuvillette'], { targetFps }),
        'Equitable Judgment'
      ).length
    expect([60, 57, 117, 120, 277, 385, 626].map(waves)).toEqual([
      8, 9, 9, 9, 7, 10, 12,
    ])
  })

  it('Yumemizuki Mizuki: the clouds, and the ones Revelation enhances', () => {
    const clouds = (targetFps: number) => {
      const sim = play(
        'Bennett E Q -> Xingqiu E Q -> YumemizukiMizuki E W12',
        ['YumemizukiMizuki', 'Bennett', 'Xingqiu'],
        { targetFps }
      )
      const enhanced = hitFrames(
        sim,
        'Dreamdrifter Continuous Attack (Revelation)'
      ).length
      const plain = hitFrames(sim, 'Dreamdrifter Continuous Attack').length
      return [plain + enhanced, enhanced]
    }
    expect([60, 120, 277].map(clouds)).toEqual([
      [14, 4],
      [13, 3],
      [15, 4],
    ])
    // (the document: 11 clouds at 278, 15 at 384; about 2 enhanced at 626)
    expect(Math.abs(clouds(278)[0] - 11)).toBeLessThanOrEqual(1)
    expect(Math.abs(clouds(384)[0] - 15)).toBeLessThanOrEqual(1)
    expect(clouds(626)[1]).toBe(2)
  })

  it.each([
    [116, 199, 227],
    [118, 211, 239],
  ])("Citlali: the Burst's Skull at %i FPS lands %i to %i frames in", (targetFps, from, to) => {
    const skull = (roll: number) =>
      hitFrames(
        play('Citlali Q W10', ['Citlali'], { targetFps, random: () => roll }),
        'Spiritvessel Skull'
      )[0]
    expect(Math.abs(skull(0) - from)).toBeLessThanOrEqual(5)
    expect(Math.abs(skull(0.999) - to)).toBeLessThanOrEqual(5)
  })

  it('Durin: the Burst keeps its ticks over a duration the timer sets', () => {
    for (const fps of [undefined, 117, 384]) {
      const ticks = hitFrames(
        play('Durin Q W25', ['Durin'], { targetFps: fps }),
        'Dragon of White Flame'
      )
      expect(ticks).toHaveLength(20)
      expect(
        Math.abs(ticks[19] - ticks[0] - 19 * 58.8 * timerScale(fps))
      ).toBeLessThan(2)
    }
  })

  it("the Salon and Herald of Frost last by the timer, the Salon's up to a limit", () => {
    const last = (who: CharacterKey, node: string, targetFps?: number) =>
      play(`${who} E W40`, [who], { targetFps })
        .hits.filter((h) => h.path[1] === node)
        .at(-1)!.t
    expect(last('Furina', 'usherDmg', 384)).toBeLessThan(
      last('Furina', 'usherDmg')
    )
    expect(last('Furina', 'usherDmg', 626)).toBeLessThan(1830)
    expect(last('Qiqi', 'tickDmg', 384)).toBeLessThan(last('Qiqi', 'tickDmg'))
    expect(last('Qiqi', 'tickDmg', 385)).toBeGreaterThan(
      last('Qiqi', 'tickDmg')
    )
  })

  it("Sandrone: a charge's hits follow each other by the timer", () => {
    const span = (targetFps?: number) => {
      const hits = play('Sandrone CA W5', ['Sandrone'], { targetFps }).hits
      const beams = hits.filter((h) => h.path[0] === 'charged')
      return beams.at(-1)!.t - beams[0].t
    }
    for (const fps of [120, 277, 384])
      expect(Math.abs(span(fps) - span() * timerScale(fps))).toBeLessThan(2)
  })

  // The document's seconds between two refreshes of the Polestar Field's stacks
  it.each([
    [217, 3.8],
    [218, 4.24],
    [383, 3.7],
    [387, 4.7],
  ])('the Polestar Field at %i FPS refreshes every %f s', (targetFps, seconds) => {
    const starts = play(
      'YaeMiko E E E W1 -> Sandrone E W20',
      ['Sandrone', 'YaeMiko'],
      { targetFps }
    )
      .buffWindows.filter((w) => w.path[1] === 'polestarStacks')
      .map((w) => w.start)
    expect(starts.length).toBeGreaterThan(1)
    expect(Math.abs(gaps(starts)[0] / 60 - seconds)).toBeLessThan(0.12)
  })

  // At most one per interval: the shortest time between two
  it.each<[string, CharacterKey[], string, number]>([
    [
      'Albedo E -> Xiangling Q N5 N5 N5 N5 N5 N5',
      ['Albedo', 'Xiangling'],
      'blossom',
      120,
    ],
    [
      'Dehya E -> Xiangling Q N5 N5 N5 N5 N5 N5',
      ['Dehya', 'Xiangling'],
      'fieldDmg',
      150,
    ],
    [
      'Xingqiu Q -> Xiangling N5 N5 N5 N5 N5',
      ['Xingqiu', 'Xiangling'],
      'Raincutter (Hydro sword)',
      60,
    ],
    [
      'Yelan Q -> Xiangling N5 N5 N5 N5 N5',
      ['Yelan', 'Xiangling'],
      'Exquisite Throw',
      60,
    ],
  ])('%s: the shortest interval follows the timer', (text, members, node, interval) => {
    const shortest = (targetFps?: number) => {
      const at = play(text, members, { targetFps })
        .hits.filter((h) => h.path[1] === node || h.label === node)
        .map((h) => h.t)
      // (a wave's hits are up to 12 frames apart)
      const waves = at.filter((t, i) => i === 0 || t - at[i - 1] > 12)
      return Math.min(...gaps(waves))
    }
    for (const fps of [undefined, 117, 384]) {
      expect(shortest(fps)).toBeGreaterThanOrEqual(
        Math.floor(interval * timerScale(fps))
      )
      expect(shortest(fps)).toBeLessThan(interval * timerScale(fps) + 13)
    }
  })

  it('Mitya gains a Beacon, and Nicole observes a member, by the timer', () => {
    const starts = (
      text: string,
      members: CharacterKey[],
      node: string,
      targetFps?: number
    ) =>
      play(text, members, { targetFps })
        .buffWindows.filter((w) => w.path[1] === node && w.value)
        .map((w) => w.start)
    for (const fps of [undefined, 117, 384]) {
      const scale = timerScale(fps)
      const beacons = starts(
        'Mitya E -> Kaeya E W3',
        ['Mitya', 'Kaeya'],
        'gradientBeacons',
        fps
      )
      expect(gaps(beacons)).toContain(Math.round(90 * scale))
      const observed = (rate?: number) =>
        starts(
          'Nicole E -> Xiangling W8',
          ['Nicole', 'Xiangling'],
          'a1GuidanceActive',
          rate
        )[0]
      expect(observed(fps) - observed()).toBe(Math.round(180 * scale) - 180)
    }
  })

  it('Burning ticks by the timer, without drift', () => {
    const burning = (targetFps?: number) =>
      hitFrames(
        play('Nahida E -> Bennett E W20', ['Nahida', 'Bennett'], { targetFps }),
        'Burning'
      )
    for (const fps of [undefined, 117, 384]) {
      const frames = burning(fps)
      expect(frames.length).toBeGreaterThan(3)
      expect(
        Math.abs(mean(gaps(frames)) - 15 * timerScale(fps))
      ).toBeLessThanOrEqual(1 / gaps(frames).length)
    }
  })

  it.each([
    undefined,
    117,
    277,
    384,
    385,
  ])('Lunar-Charged at %s FPS: its ICD ends on the 6-frame check the timer sets', (targetFps) => {
    const strikes = hitFrames(
      play('Xingqiu Q E -> Ineffa E W20', ['Ineffa', 'Xingqiu'], {
        targetFps,
      }),
      'Lunar-Charged'
    )
    expect(Math.min(...gaps(strikes))).toBe(
      6 * Math.round(21 * timerScale(targetFps))
    )
  })

  it.each([
    undefined,
    117,
    384,
    385,
  ])('Verdant Dew at %s FPS: one per 146 frames on the timer', (targetFps) => {
    const dew = createVerdantDew({
      dewRate: () => 1,
    } as unknown as ReactionCore)
    dew.openDew(1000, timerScale(targetFps))
    let first = 0
    while (dew.dewAt(first) < 1) first++
    expect(first).toBe(Math.ceil(146 * timerScale(targetFps)))
  })

  it.each([
    undefined,
    117,
    384,
    385,
  ])('Stellar Swirl at %s FPS: the vortex detonates on the timer', (targetFps) => {
    const sim = play(
      'Ganyu E Q -> Odette E Q -> Sucrose E W8',
      ['Odette', 'Sucrose', 'Ganyu'],
      { targetFps }
    )
    const swirl = sim.hits.find((h) => h.path[1] === 'stellarSwirl')!
    const [detonation] = hitFrames(sim, 'Stellar Swirl Detonation (1 stacks)')
    expect(detonation - swirl.t).toBe(Math.round(181 * timerScale(targetFps)))
  })

  // The document's seconds between two Heritages: 21.02 at 60 FPS, 20.86 at 384, 21.26 at 385
  it.each([
    [undefined, 1200],
    [384, 1191],
    [385, 1216],
  ])('Thrilling Tales at %s FPS is ready again after %i frames', (targetFps, cooldown) => {
    const heritages = (wait: number) =>
      play(
        `Sucrose N1 -> Bennett W1 -> Sucrose W${wait}f -> Bennett W1`,
        ['Sucrose', 'Bennett'],
        {
          targetFps,
          gear: {
            Sucrose: { weapon: 'ThrillingTalesOfDragonSlayers', refinement: 5 },
          },
        }
      ).buffWindows.filter((w) => w.path[1] === 'Heritage' && w.recipient)
    const [first, second] = heritages(cooldown)
    const spare = second.start - first.start - cooldown
    expect(spare).toBeGreaterThanOrEqual(0)
    expect(heritages(cooldown - spare)).toHaveLength(2)
    expect(heritages(cooldown - spare - 1)).toHaveLength(1)
  })

  it('Columbina: Gravity fills on the timer', () => {
    const interferences = (targetFps?: number) =>
      hitFrames(
        play(
          'Columbina E -> Ineffa E -> Xingqiu Q N5 N5 N5 N5 N5',
          ['Columbina', 'Ineffa', 'Xingqiu'],
          { targetFps }
        ),
        'Gravity Interference (Lunar-Charged)'
      )
    // 60 Gravity at 0.5 every 3 frames
    for (const fps of [undefined, 116, 384, 385])
      for (const gap of gaps(interferences(fps)))
        expect(Math.abs(gap - 360 * timerScale(fps))).toBeLessThanOrEqual(1)
    expect(interferences(384).length).toBeGreaterThan(2)
  })

  it('says what it covers, only away from 60 FPS', () => {
    const notes = (targetFps?: number) =>
      play('Xiangling Q', ['Xiangling', 'Bennett'], {
        targetFps,
      }).notes.filter((n) => n.startsWith('Frame rate'))
    expect(notes()).toEqual([])
    expect(notes(60)).toEqual([])
    expect(notes(384)).toHaveLength(1)
    expect(notes(384)[0]).toContain(
      '(fast frames): changes the timers of Xiangling.'
    )
  })
})
