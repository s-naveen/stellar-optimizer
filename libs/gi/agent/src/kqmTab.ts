import { toPercent } from '@genshin-optimizer/common/util'
import {
  KQM_LEVEL,
  kqmBuildRarity,
  kqmBuildRollValue,
} from '@genshin-optimizer/engine/optimizers/kqm'
import { allSubstatKeys } from '@genshin-optimizer/gi/consts'
import { KQM_FIXED_ROLLS } from '@genshin-optimizer/gi/solver'
import type { AgentCall } from './context'
import { rounded } from './describe'
import type { StandardBuildsRun } from './standardBuilds'
import { runDps, standardBuilds } from './standardBuilds'
import type { AskedBuild, AskedTeam, WholeTeam } from './team'
import { fourStarPieces } from './team'

/*
 * The KQM tab finds its builds itself, keeping to a weapon, sets and main stats it is given. So it
 * can show a team as it was played here unless something of it is the player's own.
 */

/** Whether its pieces are the best its sets come in */
function hasBestPieces(build: AskedBuild) {
  const pieces = Object.values(build.pieces ?? {})
  const isBest = ({ rarity, level }: (typeof pieces)[number]) =>
    (rarity === 5 && level === 20) || (rarity === 4 && level === 16)
  const fourStars = pieces.filter(({ rarity }) => rarity === 4).length
  return (
    !pieces.length ||
    (pieces.every(isBest) && fourStars === fourStarPieces(build))
  )
}

/** A substat's value has two decimals: its rolls are whole by less than this */
const ROUNDED = 0.01

/** Whether its substats are KQM-standard ones: whole rolls, two of each and the free ones */
function hasStandardSubstats({ sets = {}, substats = {} }: AskedBuild) {
  const rolls = allSubstatKeys.map(
    (key) =>
      (substats[key] ?? 0) / toPercent(kqmBuildRollValue({ sets }, key), key)
  )
  const whole = rolls.map(Math.round)
  const free = whole.reduce((sum, count) => sum + count - KQM_FIXED_ROLLS, 0)
  return (
    rolls.every((count, i) => Math.abs(count - whole[i]!) < ROUNDED) &&
    whole.every((count) => count >= KQM_FIXED_ROLLS) &&
    free === kqmBuildRarity({ sets }).rolls
  )
}

function isBuildForKqmTab(build: AskedBuild) {
  const { weapon, sets, substats, stats } = build
  const counts = Object.values(sets ?? { any: 4 }).join()
  return (
    !stats &&
    (!weapon || weapon.level === KQM_LEVEL) &&
    (counts === '4' || counts === '2,2') &&
    (!substats || hasStandardSubstats(build)) &&
    hasBestPieces(build)
  )
}

/** Whether the KQM tab can show a team that was asked for like this */
export function isForKqmTab({ members, fill = {} }: AskedTeam) {
  const talents = new Set(
    members.flatMap(({ talent }) => Object.values(talent))
  )
  return (
    !Object.keys(fill).length &&
    talents.size === 1 &&
    (talents.has(9) || talents.has(10)) &&
    members.every(
      ({ level, build }) => level === KQM_LEVEL && isBuildForKqmTab(build)
    )
  )
}

/**
 * Whether it does: whether its builds for the team make this DPS too. Substats that were given for
 * another weapon, or two pieces each of two sets where four of one are better, do less.
 */
export async function isOnKqmTab(
  asked: WholeTeam,
  dps: number,
  { names, host, isCancelled }: AgentCall,
  run?: StandardBuildsRun
) {
  if (!isForKqmTab(asked)) return false
  const shown =
    run ??
    (await standardBuilds(asked, names, {
      gender: host.database.gender,
      isCancelled,
    }))
  return !!shown && rounded(runDps(shown)) === dps
}
