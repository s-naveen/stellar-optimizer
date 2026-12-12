import type { SimHit } from '@genshin-optimizer/engine/sim'
import type { ElementWithPhyKey } from '@genshin-optimizer/gi/consts'
import { ElementIcon } from '@genshin-optimizer/gi/svgicons'
import { alpha, Box, ButtonBase, Tooltip } from '@mui/material'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { AURA_NAME } from './auras'
import type { AuraKey, HitReaction } from './timelineModel'
import { amplifiedBy, hitReaction } from './timelineModel'
import { focusSx, numSx, quickSx, tokens } from './ui'

const NAMES: Record<string, string> = {
  vaporize: 'Vaporize',
  melt: 'Melt',
  spread: 'Spread',
  aggravate: 'Aggravate',
  overloaded: 'Overloaded',
  superconduct: 'Superconduct',
  electrocharged: 'Electro-Charged',
  lunarcharged: 'Lunar-Charged',
  burning: 'Burning',
  bloom: 'Bloom',
  hyperbloom: 'Hyperbloom',
  burgeon: 'Burgeon',
  lunarbloom: 'Lunar-Bloom',
  shattered: 'Shattered',
  lunarcrystallize: 'Lunar-Crystallize',
  stellarswirl: 'Stellar Swirl',
  stellarconduct: 'Stellar Conduct',
}
const ELEMENT_NAMES: Record<string, string> = {
  ...AURA_NAME,
  anemo: 'Anemo',
  geo: 'Geo',
}

/** A reaction's name ("Vaporize", a Swirl by the element it swirled: "Swirl · Hydro") */
export function reactionName(t: TFunction, reaction: HitReaction) {
  if (reaction.palette === 'swirl') {
    const element = reaction.elements[1] ?? ''
    return t('teamOpt.timeline.reaction.swirlOf', {
      defaultValue: 'Swirl · {{element}}',
      element: t(
        `teamOpt.timeline.aura.${element as AuraKey}`,
        ELEMENT_NAMES[element] ?? element
      ),
    })
  }
  return t(
    `teamOpt.timeline.reaction.${reaction.key}`,
    NAMES[reaction.key] ?? reaction.key
  )
}

/**
 * A reaction's glyph: the two elements that met, side by side in a disc, ringed in the reaction's
 * colour (the timeline's mark for a reaction, the chips' and the detailed view's too)
 */
export const glyphSx = (
  left: string,
  right: string,
  ring: string,
  size = 9,
  ringWidth = 1.5
) => ({
  width: size,
  height: size,
  borderRadius: '50%',
  flexShrink: 0,
  background: `linear-gradient(90deg, ${left} 0 50%, ${right} 50%)`,
  boxShadow: `0 0 0 ${ringWidth}px ${ring}`,
})

/** An element's colour, from the theme's palette */
export const elementColor = (palette: unknown, element: string) =>
  (palette as Record<string, { main?: string } | undefined>)[element]?.main ??
  '#999'

/**
 * A reaction's swatch, as the lanes mark it: a bead ringed in its colour (a hit it amplified), or
 * its caret (its own damage)
 */
export const markSwatchSx = (
  palette: unknown,
  reaction: Pick<HitReaction, 'own' | 'elements'>,
  color: string
) =>
  reaction.own
    ? {
        width: 7,
        height: 6,
        flexShrink: 0,
        bgcolor: color,
        clipPath: 'polygon(50% 0, 100% 100%, 0 100%)',
      }
    : {
        width: 6,
        height: 6,
        borderRadius: '50%',
        flexShrink: 0,
        bgcolor: elementColor(palette, reaction.elements[0] ?? ''),
        boxShadow: `0 0 0 1.5px ${color}`,
        mx: 0.25,
      }

/** A reaction's colour, from the theme's palette */
export const reactionColor = (
  palette: unknown,
  reaction: Pick<HitReaction, 'palette'>
) =>
  (palette as Record<string, { main?: string } | undefined>)[reaction.palette]
    ?.main

/**
 * The reactions in the rotations shown, a chip each: the elements that meet in it, its colour,
 * its name and how many there are. A click picks it out on the timeline, again puts it back.
 */
export function ReactionChips({
  reactions,
  pick,
  onPick,
}: {
  reactions: readonly (HitReaction & { count: number })[]
  pick?: string
  onPick: (key: string | undefined) => void
}) {
  const { t } = useTranslation('page_team')
  if (!reactions.length) return null
  return (
    <Box
      role="group"
      aria-label={t('teamOpt.timeline.reactions', 'Reactions')}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        mb: 1,
        // (a phone: one line that scrolls)
        flexWrap: { xs: 'nowrap', sm: 'wrap' },
        overflowX: { xs: 'auto', sm: 'visible' },
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      {reactions.map((reaction) => {
        const on = pick === reaction.key
        const name = reactionName(t, reaction)
        return (
          <Tooltip
            key={reaction.key}
            arrow
            describeChild
            title={
              on
                ? t('teamOpt.timeline.reactionShown', {
                    defaultValue: 'Showing all again',
                    name,
                  })
                : t('teamOpt.timeline.reactionPick', {
                    defaultValue:
                      '{{name}} on the timeline: its hits stay, the rest fade',
                    name,
                  })
            }
          >
            <ButtonBase
              aria-pressed={on}
              onClick={() => onPick(on ? undefined : reaction.key)}
              sx={(theme) => {
                const color =
                  reactionColor(theme.palette, reaction) ??
                  theme.palette.text.primary
                return {
                  flexShrink: 0,
                  height: 26,
                  px: 0.75,
                  gap: 0.6,
                  borderRadius: tokens.radius.pill,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'text.primary',
                  border: `1px solid ${on ? color : tokens.hairlineStrong}`,
                  bgcolor: on ? alpha(color, 0.14) : 'transparent',
                  ...quickSx,
                  ...focusSx,
                  '&:hover': {
                    bgcolor: on ? alpha(color, 0.2) : tokens.hover,
                  },
                  '& .swatch': markSwatchSx(theme.palette, reaction, color),
                }
              }}
            >
              <Box
                component="span"
                sx={{ display: 'inline-flex', alignItems: 'center' }}
              >
                {reaction.elements.map((element) => (
                  <ElementIcon
                    key={element}
                    ele={element as ElementWithPhyKey}
                    iconProps={{
                      sx: { fontSize: 14, color: `${element}.main` },
                    }}
                  />
                ))}
              </Box>
              <span className="swatch" />
              <span>{name}</span>
              <Box
                component="span"
                sx={{ color: 'text.secondary', fontWeight: 600, ...numSx }}
              >
                {reaction.count}
              </Box>
            </ButtonBase>
          </Tooltip>
        )
      })}
    </Box>
  )
}

/** The reaction a hit amplified, after its name ("Vaporize ×1.5"); none for other hits */
export function ReactionTag({
  hit,
}: {
  hit: Pick<SimHit, 'path' | 'reaction' | 'tag' | 'element'>
}) {
  const { t } = useTranslation('page_team')
  const reaction = hitReaction(hit)
  if (!reaction || !hit.reaction) return null
  const by = amplifiedBy(hit)
  return (
    <Box
      component="span"
      sx={(theme) => {
        const color =
          reactionColor(theme.palette, reaction) ?? theme.palette.text.primary
        return {
          flexShrink: 0,
          fontSize: 11.5,
          fontWeight: 650,
          lineHeight: '18px',
          px: 0.6,
          borderRadius: tokens.radius.control,
          color,
          border: `1px solid ${alpha(color, 0.5)}`,
          whiteSpace: 'nowrap',
          ...numSx,
        }
      }}
    >
      {reactionName(t, reaction)}
      {by ? ` ×${by}` : ''}
    </Box>
  )
}
