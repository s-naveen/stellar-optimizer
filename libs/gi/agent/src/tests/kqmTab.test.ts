import type { KqmBuild } from '@genshin-optimizer/engine/optimizers/kqm'
import { beforeAll, describe, expect, it } from 'vitest'
import type { MemberInput, TeamInput } from '../catalog/inputs'
import { isForKqmTab } from '../kqmTab'
import type { AgentNames } from '../names'
import { loadNames } from '../names'
import { withStandardBuilds } from '../standardBuilds'
import type { AskedTeam } from '../team'
import { askedTeam, teamInputOf } from '../team'
import { englishText } from './englishText'

let names: AgentNames
beforeAll(async () => {
  names = await loadNames(englishText)
})

const asked = (input: TeamInput) =>
  askedTeam(input, names, () => {
    throw new Error('nobody is equipped here')
  })
const isFor = (member: Partial<MemberInput>, team: Partial<TeamInput> = {}) =>
  isForKqmTab(asked({ members: [{ character: 'Hu Tao', ...member }], ...team }))

const mains = { sands: 'eleMas', goblet: 'pyro_dmg_', circlet: 'critRate_' }
const found = (sets: KqmBuild['sets'], rolls: KqmBuild['rolls']) =>
  ({
    weapon: { key: 'DragonsBane', refinement: 5 },
    sets,
    mains,
    rolls,
  }) as KqmBuild
/** A team as an agent sends it back, once builds were found for it */
function sentBack(sets: KqmBuild['sets'], rolls: KqmBuild['rolls']) {
  const filled = withStandardBuilds(
    asked({ members: [{ character: 'Hu Tao' }] }),
    { builds: { HuTao: found(sets, rolls) } }
  )
  return teamInputOf(filled as AskedTeam, names)
}

describe('a team for the KQM tab', () => {
  it('has builds that are found there too, whatever of them was asked for', () => {
    expect(isFor({})).toBe(true)
    expect(isFor({ constellation: 1, weapon: { name: 'Homa' } })).toBe(true)
    expect(isFor({ artifacts: { sets: { Crimson: 4 } } })).toBe(true)
    expect(isFor({ artifacts: { sets: { Crimson: 2, Wanderer: 2 } } })).toBe(
      true
    )
    expect(isFor({ artifacts: { sands: 'eleMas' } })).toBe(true)
    expect(isFor({ talents: { auto: 9, skill: 9, burst: 9 } })).toBe(true)
  })

  it('has nothing of a player’s own', () => {
    const substats = { critRate_: 31.1, critDMG_: 62.2, eleMas: 61, hp_: 9.3 }
    expect(isFor({ artifacts: { substats } })).toBe(false)
    expect(isFor({ stats: { hp: 31000, critRate_: 70 } })).toBe(false)
    const pieces = { flower: { rarity: 5, level: 16 } }
    expect(isFor({ artifacts: { pieces } })).toBe(false)
  })

  it('has nothing that tab has no setting for', () => {
    expect(isFor({ level: 80 })).toBe(false)
    expect(isFor({ talents: { auto: 10, skill: 9, burst: 9 } })).toBe(false)
    expect(isFor({ talents: { auto: 6, skill: 6, burst: 6 } })).toBe(false)
    expect(isFor({ weapon: { name: 'Homa', level: 80 } })).toBe(false)
    expect(isFor({ artifacts: { sets: { Crimson: 2 } } })).toBe(false)
    expect(isFor({ artifacts: { sets: {} } })).toBe(false)
    expect(isFor({}, { fill: { artifacts: 'good' } })).toBe(false)
  })

  it('can have the builds that were found for it before', () => {
    const fiveStars = sentBack(
      { CrimsonWitchOfFlames: 4 },
      { critRate_: 6, critDMG_: 10, eleMas: 4 }
    )
    expect(isForKqmTab(asked(fiveStars))).toBe(true)
    const fourStars = sentBack(
      { Instructor: 4 },
      { critRate_: 2, critDMG_: 6, eleMas: 4 }
    )
    expect(fourStars.members[0]!.artifacts!.pieces).toBeDefined()
    expect(isForKqmTab(asked(fourStars))).toBe(true)
    fiveStars.members[0]!.artifacts!.substats!.critDMG_! += 1
    expect(isForKqmTab(asked(fiveStars))).toBe(false)
  })
})
