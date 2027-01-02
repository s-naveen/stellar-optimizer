import { KQM_REFINED_FREE } from '@genshin-optimizer/engine/optimizers/kqm'
import { allWeaponKeys } from '@genshin-optimizer/gi/consts'
import { getWeaponStat } from '@genshin-optimizer/gi/stats'
import weaponNames from '../../../../libs/gi/dm-localization/assets/locales/en/weaponNames_gen.json'
import { usualRefinement } from './refinement'

describe('the usual refinement', () => {
  it('is 1 for every 5★ but the ones that are refined for free', () => {
    const atFive = allWeaponKeys.filter((key) => {
      const { rarity } = getWeaponStat(key)
      return (
        rarity === 5 &&
        usualRefinement({ name: weaponNames[key], rarity }) === 5
      )
    })
    expect(atFive).toEqual(KQM_REFINED_FREE)
  })

  it('is 5 for a 4★', () => {
    expect(usualRefinement({ name: 'The Catch', rarity: 4 })).toBe(5)
  })
})
