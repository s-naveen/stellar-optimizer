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

/**
 * How much longer a timer's interval is than at 60 FPS, where the kits' frame data was counted:
 * below 1 on a "fast" frame rate, above 1 on a "slow" one
 */
export const timerScale = (targetFps?: number) =>
  targetFps === undefined || !Number.isFinite(targetFps)
    ? 1
    : timerRate(ingameFps(targetFps)) / timerRate(FPS)

/** The kits that play their ticks by `SimContext.timerScale` */
export const FRAME_RATE_KITS: readonly CharacterKey[] = [
  'Citlali',
  'Columbina',
  'Escoffier',
  'Ineffa',
  'Xiangling',
  'YaeMiko',
]

/** What a simulation away from 60 FPS covers */
export function frameRateNote(targetFps: number, members: CharacterKey[]) {
  const covered = members.filter((m) => FRAME_RATE_KITS.includes(m))
  return `Frame rate ${targetFps} FPS: ${
    covered.length
      ? `changes the tick intervals of ${covered
          .map((m) => (m === 'Xiangling' ? 'Xiangling (Burst)' : m))
          .join(', ')}`
      : 'changes nothing for this team'
  }. Its effects on other members, reactions, action speed and hitlag are not modelled.`
}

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
