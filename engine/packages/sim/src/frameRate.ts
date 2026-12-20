import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import type { RotationTimingSettings } from './timing'
import { FPS } from './types'

/** The target frame rates a team can play at */
export const MIN_TARGET_FPS = 30
export const MAX_TARGET_FPS = 1000
/** A frame limiter's target frame time is cut by 0.1 ms (lego102lego's frame rate document) */
const LIMITER_OFFSET_MS = 0.1

const clampTarget = (fps: number) =>
  Math.min(MAX_TARGET_FPS, Math.max(MIN_TARGET_FPS, fps))

/** The frame rate the game runs at with a target; the default 60 is the game's own cap */
export const ingameFps = (targetFps = FPS) =>
  targetFps === FPS
    ? FPS
    : 1000 / (1000 / clampTarget(targetFps) - LIMITER_OFFSET_MS)

/** Real time per second of the game's energy-like timers: each frame counts as whole ms */
const timerRate = (fps: number) => {
  const ms = 1000 / fps
  return ms / Math.round(ms)
}

/** A timer's interval against 60 FPS, where frame data is counted: under 1 fast, over 1 slow */
export const timerScale = (targetFps?: number) =>
  targetFps === undefined || !Number.isFinite(targetFps)
    ? 1
    : timerRate(ingameFps(targetFps)) / timerRate(FPS)

/** How far from real time a timer still counts as neutral: it splits the document's lists */
const NEUTRAL_BAND = 0.025

/** "fast": timers run ahead of real time (ticks come sooner); "slow": they fall behind */
export type TimerKind = 'fast' | 'neutral' | 'slow'
export function timerKind(targetFps?: number): TimerKind {
  const rate = timerRate(ingameFps(targetFps))
  if (rate < 1 - NEUTRAL_BAND) return 'fast'
  return rate > 1 + NEUTRAL_BAND ? 'slow' : 'neutral'
}

/** The strongest fast and slow targets, 1 FPS apart where a frame lasts a half ms (3 to 9 ms) */
export const FRAME_BREAKPOINTS = [8, 7, 6, 5, 4, 3, 2].map((ms) => {
  const fast = Math.floor(1000 / (ms + 0.5 + LIMITER_OFFSET_MS))
  return { fast, slow: fast + 1 }
})

/** The kits with a tick interval, an energy or a duration that follows `SimContext.timerScale` */
export const FRAME_RATE_KITS: readonly CharacterKey[] = [
  'Albedo',
  'Anastasya',
  'Arlecchino',
  'Chasca',
  'Chevreuse',
  'Chiori',
  'Citlali',
  'Columbina',
  'Dehya',
  'Durin',
  'Emilie',
  'Escoffier',
  'Furina',
  'HuTao',
  'Iansan',
  'Ifa',
  'Ineffa',
  'Kachina',
  'Kaeya',
  'KamisatoAyaka',
  'Kinich',
  'Mavuika',
  'Mitya',
  'Mualani',
  'Navia',
  'Neuvillette',
  'Nicole',
  'Odette',
  'Qiqi',
  'Rosaria',
  'Sandrone',
  'Skirk',
  'TravelerCryo',
  'TravelerPyro',
  'Venti',
  'Vodyanitsa',
  'Wanderer',
  'Xiangling',
  'Xilonen',
  'Xingqiu',
  'YaeMiko',
  'Yelan',
  'YumemizukiMizuki',
  'Zibai',
]

/** What a simulation away from 60 FPS covers */
export function frameRateNote(targetFps: number, members: CharacterKey[]) {
  const covered = members.filter((m) => FRAME_RATE_KITS.includes(m))
  return `Frame rate ${targetFps} FPS (${timerKind(targetFps)} frames): ${
    covered.length
      ? `changes the timers of ${covered.join(', ')}`
      : 'changes no kit of this team'
  }. Burning, Lunar-Charged, Verdant Dew, the Polestar Field and Stellar Swirl's vortex follow it too. Its effects on action speed and hitlag are not modelled.`
}

type Timed = { timerScale: number }
/** The frames from a timer's tick `k` to the next, every `interval` (rounding does not add up) */
export const timerGap = (c: Timed, interval: number, k: number) =>
  Math.round((k + 1) * interval * c.timerScale) -
  Math.round(k * interval * c.timerScale)
/** Burning's ticks, 15 frames apart */
export const burningGap = (c: Timed, k: number) => timerGap(c, 15, k)
/** Lunar-Charged's 120-frame ICD, over by the next of its checks every 6: 21 of them apart */
export const lunarChargedIcd = (c: Timed) =>
  (Math.round(21 * c.timerScale) - 1) * 6

/** Timing with a typed target frame rate (60: no edit) */
export function withTargetFps(
  timing: RotationTimingSettings,
  targetFps: number
): RotationTimingSettings {
  const { targetFps: _previous, ...rest } = timing
  return targetFps === FPS
    ? rest
    : { ...rest, targetFps: clampTarget(targetFps) }
}
