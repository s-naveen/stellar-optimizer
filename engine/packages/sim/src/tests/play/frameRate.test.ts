import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import {
  FRAME_RATE_KITS,
  ingameFps,
  timerScale,
  withTargetFps,
} from '../../frameRate'
import { hitFrames, play } from '../kit'

// Source: lego102lego's frame rate document (2026-12-14), whose tables use the limiter's target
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

  it('60 FPS is no edit', () => {
    expect(withTargetFps({ edits: {}, targetFps: 384 }, 60)).toEqual({
      edits: {},
    })
    expect(withTargetFps({ edits: {} }, 5000).targetFps).toBe(1000)
  })

  const CASES: [CharacterKey, string, string, number][] = [
    ['Columbina', 'E', 'Gravity Ripple', 117],
    ['Escoffier', 'E', 'Frosty Parfait', 58.5],
    ['Ineffa', 'E', 'Birgitta Discharge', 119],
    ['Xiangling', 'Q', 'Pyronado', 73],
    ['YaeMiko', 'E', 'Sesshou Sakura (level 1)', 176],
    ['Citlali', 'Q E', 'Frostfall Storm', 59],
  ]
  it('covers the listed kits', () => {
    expect(CASES.map(([k]) => k).sort()).toEqual([...FRAME_RATE_KITS].sort())
  })
  it.each(
    CASES
  )('%s: the ticks of %s follow the timer, without drift', (who, action, label, interval) => {
    const at = (targetFps?: number) =>
      hitFrames(play(`${who} ${action} W25`, [who], { targetFps }), label)
    expect(at().length).toBeGreaterThan(3)
    expect(at(60)).toEqual(at())
    for (const fps of [undefined, 117, 384]) {
      const frames = at(fps)
      const expected = interval * timerScale(fps)
      expect(Math.abs(mean(gaps(frames)) - expected)).toBeLessThan(0.5)
      for (const gap of gaps(frames))
        expect(Math.abs(gap - expected)).toBeLessThanOrEqual(1)
    }
    expect(at(384).length).toBeGreaterThanOrEqual(at().length)
    expect(at(117).length).toBeLessThanOrEqual(at().length)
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
    expect(notes(384)[0]).toContain('tick intervals of Xiangling (Burst).')
  })
})
