import { attackHitData } from '@genshin-optimizer/engine/team'
import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import type { TeamOptAttack } from '@genshin-optimizer/gi/db'
import { describe, expect, it } from 'vitest'
import { type TestMember, testTeam } from '../tests/testTeam'
import { limitOfCopies, withBuffLimit, withoutBuff } from './AttackEditor'
import { buffGains, needsBuff } from './buffGains'
import { describe as describeBuff, type TeamBuff } from './buffs'

type Switch = [
  owner: CharacterKey,
  item: string,
  condition: string,
  value?: string,
]

/** A hit of `attacker` with the `switches` on, and what each of them gives it */
function hitWith(
  members: TestMember[],
  path: string[],
  switches: Switch[],
  extra: Partial<TeamOptAttack> = {}
) {
  const { database, teamId, dataFor } = testTeam(members)
  const attacker = members[0].key
  const teamData = dataFor(attacker)
  const buffs = switches.map(([owner, item, condition, value = 'on']) => {
    const ref = { owner, path: [item, condition] }
    return {
      ref,
      key: `${owner}.${item}.${condition}`,
      value,
      ...describeBuff(ref, value, teamData),
    } as TeamBuff
  })
  const attack: TeamOptAttack = {
    path,
    hits: 1,
    hitMode: 'avgHit',
    onField: attacker,
    states: buffs.map(({ ref, value }) => ({ ...ref, value })),
    ...extra,
  }
  const calculation = {
    without: (a: TeamOptAttack, b: TeamBuff) => withoutBuff(a, b, buffs),
    compute: (a: TeamOptAttack) =>
      attackHitData(database, teamId, 'F', {
        attack: a,
        characterKey: attacker,
      }),
  }
  const hits = (buff: TeamBuff) => {
    const off = calculation.without(attack, buff)
    return [
      { attack, data: calculation.compute(attack)! },
      { attack: off, data: calculation.compute(off)! },
    ] as const
  }
  const find = (name: string) => buffs.find((b) => b.key.endsWith(name))!
  return {
    gains: (name: string) => {
      const buff = find(name)
      const found = buffGains(
        ...hits(buff),
        buffs.filter((b) => b !== buff),
        calculation
      )
      const at = (list: { key: string; value: number }[], key: string) =>
        list.find((g) => g.key === key)?.value ?? 0
      // whatever is told apart, it adds up to what the hit loses
      for (const { key, value } of found.all)
        expect(
          at(found.own, key) +
            found.through.reduce((n, { gains }) => n + at(gains, key), 0)
        ).toBeCloseTo(value, 9)
      return {
        all: (key: string) => at(found.all, key),
        own: (key: string) => at(found.own, key),
        through: Object.fromEntries(
          found.through.map(({ buff, gains }) => [
            buff.key,
            (key: string) => at(gains, key),
          ])
        ),
      }
    },
    needs: (name: string, other: string) =>
      needsBuff(...hits(find(name)), find(other), calculation),
  }
}

describe('what a buff gives through another', () => {
  const enlightenment: Switch[] = [
    ['Pingmo', 'Pingmo', 'lockEnlightened'],
    ['Shenhe', 'Shenhe', 'lockEnlightened'],
    ['Pingmo', 'Pingmo', 'grandAccord'],
    ['Pingmo', 'Pingmo', 'a4Panorama'],
    ['Shenhe', 'Shenhe', 'asc4', 'press'],
  ]
  const team = (attacker: TestMember, atk = false): TestMember[] => [
    attacker,
    {
      key: 'Pingmo',
      weapon: atk ? 'SkywardAtlas' : 'ThrillingTalesOfDragonSlayers',
      ...(atk && { set: 'NoblesseOblige' as const }),
    },
    { key: 'Shenhe', weapon: 'FavoniusLance' },
  ]
  const skirk = { key: 'Skirk', weapon: 'CalamityOfEshu' } as const
  const a4 = 'Pingmo.Pingmo.a4Panorama'

  it('says ATK for a teammate’s A4 is in that A4, and no more than it', () => {
    const { gains } = hitWith(team(skirk), ['skill', '0'], enlightenment)
    const whole = gains('a4Panorama')
    expect(whole.own('cryo_dmg_')).toBeCloseTo(whole.all('cryo_dmg_'), 9)
    expect(whole.through).toEqual({})
    for (const name of ['Pingmo.lockEnlightened', 'grandAccord']) {
      const found = gains(name)
      expect(found.own('cryo_dmg_')).toBe(0)
      expect(found.through[a4]('cryo_dmg_')).toBeGreaterThan(0)
      expect(found.through[a4]('cryo_dmg_')).toBeLessThan(
        whole.all('cryo_dmg_')
      )
    }
  })

  it('keeps what an upgraded talent and its ATK each add apart', () => {
    const { gains } = hitWith(team(skirk), ['skill', '0'], enlightenment)
    const found = gains('Shenhe.lockEnlightened')
    expect(found.through['Shenhe.Shenhe.asc4']('skill_dmg_')).toBeCloseTo(
      found.all('skill_dmg_'),
      9
    )
    expect(found.through[a4]('cryo_dmg_')).toBeCloseTo(
      found.all('cryo_dmg_'),
      9
    )
  })

  it('leaves an upgrade with its own buff when two forms of the talent stand in for each other', () => {
    const { gains } = hitWith(
      team(skirk),
      ['skill', '0'],
      [...enlightenment, ['Shenhe', 'Shenhe', 'asc4Hold', 'hold']]
    )
    const found = gains('Shenhe.lockEnlightened')
    for (const move of ['normal', 'charged', 'plunging', 'skill', 'burst'])
      expect(found.own(`${move}_dmg_`)).toBeCloseTo(0.2, 9)
    expect(Object.keys(found.through)).toEqual([a4])
  })

  it('two that only work together are not each other’s part', () => {
    const { gains, needs } = hitWith(
      team({ key: 'Ganyu', weapon: 'AmosBow' }),
      ['charged', 'frostflake'],
      [...enlightenment, ['Ganyu', 'Ganyu', 'lockEnlightened']]
    )
    for (const name of ['Pingmo.lockEnlightened', 'grandAccord'])
      expect(gains(name).own('atk_')).toBeCloseTo(0.3, 9)
    expect(needs('Pingmo.lockEnlightened', 'grandAccord')).toBe(true)
    expect(needs('grandAccord', 'Pingmo.lockEnlightened')).toBe(true)
  })

  it('splits EM given to the attacker and to who shares it', () => {
    const { gains } = hitWith(
      [
        { key: 'Klee', weapon: 'DodocoTales' },
        { key: 'Sucrose', weapon: 'SacrificialFragments' },
        { key: 'Venti', weapon: 'ElegyForTheEnd' },
      ],
      ['charged', 'dmg'],
      [
        ['Venti', 'ElegyForTheEnd', 'ThePartingRefrain'],
        ['Sucrose', 'Sucrose', 'skillHit', 'hit'],
      ]
    )
    const found = gains('ElegyForTheEnd.ThePartingRefrain')
    expect(found.all('eleMas')).toBeCloseTo(120, 6)
    expect(found.own('eleMas')).toBeCloseTo(100, 6)
    expect(found.through['Sucrose.Sucrose.skillHit']('eleMas')).toBeCloseTo(
      20,
      6
    )
  })

  it('gives a flat amount without the percentage’s share of the base', () => {
    const { gains } = hitWith(
      [
        skirk,
        {
          key: 'Bennett',
          weapon: 'AlleyFlash',
          set: 'NoblesseOblige',
          constellation: 1,
        },
      ],
      ['skill', '0'],
      [
        ['Bennett', 'NoblesseOblige', 'set4'],
        ['Bennett', 'Bennett', 'activeInArea', 'activeInArea'],
      ]
    )
    expect(gains('set4').all('atk_')).toBeCloseTo(0.2, 9)
    expect(gains('set4').all('atk')).toBe(0)
    expect(gains('activeInArea').all('atk')).toBeGreaterThan(300)
    expect(gains('activeInArea').all('atk_')).toBe(0)
  })

  it('two unrelated buffs of the same amount don’t need each other', () => {
    const { gains, needs } = hitWith(
      [
        skirk,
        {
          key: 'Zhongli',
          weapon: 'BlackTassel',
          set: 'TenacityOfTheMillelith',
        },
        { key: 'Shenhe', weapon: 'FavoniusLance', set: 'NoblesseOblige' },
      ],
      ['skill', '0'],
      [
        ['Zhongli', 'TenacityOfTheMillelith', 'skill', 'cast'],
        ['Shenhe', 'NoblesseOblige', 'set4'],
      ]
    )
    expect(gains('TenacityOfTheMillelith.skill').own('atk_')).toBeCloseTo(0.2)
    expect(gains('NoblesseOblige.set4').own('atk_')).toBeCloseTo(0.2)
    expect(needs('TenacityOfTheMillelith.skill', 'NoblesseOblige.set4')).toBe(
      false
    )
  })
})

describe('the hits of a party switch', () => {
  const copy = (owner: CharacterKey) =>
    ({
      ref: { owner, path: [owner, 'grandAccord'] },
      key: `${owner}.grandAccord`,
      value: 'on',
      fromRotation: true,
    }) as TeamBuff
  const copies = [copy('Pingmo'), copy('Shenhe')]
  const attack: TeamOptAttack = {
    path: ['skill', '0'],
    hits: 4,
    hitMode: 'avgHit',
    states: copies.map(({ ref, value }) => ({ ...ref, value })),
  }
  const limited = (...hits: (number | undefined)[]) =>
    limitOfCopies(
      hits.reduce<TeamOptAttack>(
        (a, n, i) => withBuffLimit(a, copies[i].ref, n),
        attack
      ),
      copies
    )?.hits

  it('are those of the copies that are up', () => {
    expect(limited(undefined, undefined)).toBeUndefined()
    expect(limited(0, undefined)).toBeUndefined()
    expect(limited(undefined, 0)).toBeUndefined()
    expect(limited(0, 3)).toBe(3)
    expect(limited(2, 3)).toBe(3)
    expect(limited(0, 0)).toBe(0)
  })
})
