import type { StatGain } from '@genshin-optimizer/engine/optimizers/team'
import { statGains } from '@genshin-optimizer/engine/optimizers/team'
import type { AttackHitData } from '@genshin-optimizer/engine/team'
import { sameBuff } from '@genshin-optimizer/engine/team'
import type { TeamOptAttack } from '@genshin-optimizer/gi/db'
import { stateAt } from '@genshin-optimizer/gi/ui'
import type { TeamBuff } from './buffs'
import { listedStat } from './buffs'

/** What a buff gives the attacker on a hit */
export interface BuffGains {
  /** The attacker's stats with the buff, against without it */
  all: StatGain[]
  /** Of `all`, what the buff gives itself */
  own: StatGain[]
  /**
   * Of `all`, what comes through another buff, whose own amount this one raises (ATK for a teammate
   * whose A4 turns it into DMG Bonus, a talent it upgrades): part of that buff's amount too
   */
  through: { buff: TeamBuff; gains: StatGain[] }[]
}

/** An attack, and its hit as computed */
export interface ComputedHit {
  attack: TeamOptAttack
  data: AttackHitData
}

export interface HitCalculation {
  /** `attack` with a buff off for all its hits */
  without: (attack: TeamOptAttack, buff: TeamBuff) => TeamOptAttack
  compute: (attack: TeamOptAttack) => AttackHitData | undefined
}

const differs = (a: number, b: number) =>
  Math.abs(a - b) > 1e-6 * Math.max(Math.abs(a), Math.abs(b))
/** Nothing of `whole` but rounding */
const isNone = (part: number, whole: number) =>
  Math.abs(part) <= 1e-6 * Math.abs(whole)

const gainOf = (gains: readonly StatGain[], key: string) =>
  gains.find((g) => g.key === key)?.value ?? 0

/** How much of `stat` `buff` lists as given, on its owner's sheet during a hit */
function listed(buff: TeamBuff, stat: string, { attack, data }: ComputedHit) {
  const { owner } = buff.ref
  if (owner === 'team' || !buff.fields) return 0
  const state =
    attack.states?.find((s) => sameBuff(s, buff.ref))?.value ?? buff.value
  return listedStat(stateAt(buff.fields, state), data.team[owner]?.target, stat)
}

/**
 * What a buff gives the attacker: `on`, the hit with it, against `off`, without it. What comes
 * through one of the `others` is told apart: the part that is gone while that one is off. Not for
 * two that only work together, where neither gives anything without the other.
 */
export function buffGains(
  on: ComputedHit,
  off: ComputedHit,
  others: readonly TeamBuff[],
  { without, compute }: HitCalculation
): BuffGains {
  const all = statGains(on.data.target, off.data.target)
  let own = all
  const through: BuffGains['through'] = []
  let [withIt, withoutIt] = [on.attack, off.attack]
  for (const other of others) {
    // (a stat the hit took earlier, as the buffs were then: theirs may differ from now)
    const snapshotted = on.attack.statSnapshots?.some(
      (s) => s.buff && sameBuff(s.buff, other.ref)
    )
    const raised = own.filter(({ key }) => {
      const now = listed(other, key, on)
      return now !== 0 && (snapshotted || differs(now, listed(other, key, off)))
    })
    if (!raised.length) continue
    const [a, b] = [without(withIt, other), without(withoutIt, other)]
    const [dataA, dataB] = [compute(a), compute(b)]
    if (!dataA || !dataB) continue
    const rest = statGains(dataA.target, dataB.target)
    const gains = raised.flatMap(({ key, value }) => {
      const left = gainOf(rest, key)
      const part = value - left
      const needsIt = isNone(left, value) && !listed(other, key, off)
      // (more without the other than with it: that one stood in for this buff, e.g. the same bonus
      // from both presses of a Skill)
      const standsIn = part * value < 0 || Math.abs(part) > Math.abs(value)
      return needsIt || standsIn || isNone(part, value)
        ? []
        : [{ key, value: part }]
    })
    if (!gains.length) continue
    through.push({ buff: other, gains })
    own = own.flatMap((g) => {
      const value = g.value - gainOf(gains, g.key)
      return isNone(value, g.value) ? [] : [{ ...g, value }]
    })
    withIt = a
    withoutIt = b
  }
  return { all, own, through }
}

/** Whether a buff (`on`, `off`: the hit with and without it) gives nothing while `other` is off */
export function needsBuff(
  on: ComputedHit,
  off: ComputedHit,
  other: TeamBuff,
  { without, compute }: HitCalculation
) {
  const a = compute(without(on.attack, other))
  const b = compute(without(off.attack, other))
  return !!a && !!b && !statGains(a.target, b.target).length
}

/** The same stats by the same amounts */
export const sameGains = (a: readonly StatGain[], b: readonly StatGain[]) =>
  a.length === b.length &&
  a.every(({ key, value }) => !differs(value, gainOf(b, key)))
