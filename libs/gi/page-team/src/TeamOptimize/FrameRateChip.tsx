import {
  FRAME_RATE_KITS,
  ingameFps,
  MAX_TARGET_FPS,
  MIN_TARGET_FPS,
  timerScale,
  withTargetFps,
} from '@genshin-optimizer/engine/sim'
import { Box, Button, Popover, Typography } from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SettingChip } from './RotationSettingChip'
import { FramesInput, type RotationTimingSettings } from './RotationTiming'
import { type } from './ui'

const DEFAULT_FPS = 60
/** The targets with the shortest tick intervals around them (just under a timer breakpoint) */
const FAST_TARGETS = [116, 151, 217, 277, 384]

/** The target frame rate: it changes how often some characters' Skills and Bursts tick */
export function FrameRateChip({
  timing,
  setTiming,
}: {
  timing: RotationTimingSettings
  setTiming: (timing: RotationTimingSettings) => void
}) {
  const { t } = useTranslation('page_team')
  const [anchor, setAnchor] = useState<HTMLElement>()
  const target = timing.targetFps ?? DEFAULT_FPS
  const edited = timing.targetFps !== undefined
  const change = (timerScale(target) - 1) * 100
  const label = t('teamOpt.frameRate.label', 'FPS')
  const title = t('teamOpt.frameRate.title', 'Target frame rate')
  const set = (fps: number) => setTiming(withTargetFps(timing, fps))
  return (
    <>
      <SettingChip
        label={label}
        value={`${target}`}
        edited={edited}
        dialogOpen={!!anchor}
        onClick={(event) => setAnchor(event.currentTarget)}
      />
      <Popover
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(undefined)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          role: 'dialog',
          'aria-label': title,
          sx: { width: 304, p: 2, mt: 0.75 },
        }}
      >
        <Typography sx={{ ...type.body, mb: 0.75 }}>{title}</Typography>
        <FramesInput
          large
          unit="FPS"
          value={target}
          defaultValue={DEFAULT_FPS}
          min={MIN_TARGET_FPS}
          max={MAX_TARGET_FPS}
          onChange={set}
          label={title}
          tip={t('teamOpt.frameRate.ingame', {
            defaultValue: '{{fps}} FPS in game',
            fps: ingameFps(target).toFixed(1),
          })}
        />
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
          {[DEFAULT_FPS, ...FAST_TARGETS].map((fps) => (
            <Button
              key={fps}
              size="small"
              color={fps === target ? 'primary' : 'inherit'}
              aria-pressed={fps === target}
              onClick={() => set(fps)}
              sx={{ minWidth: 0, px: 1 }}
            >
              {fps}
            </Button>
          ))}
        </Box>
        <Typography sx={{ ...type.label, mt: 1 }}>
          {t('teamOpt.frameRate.interval', {
            defaultValue: 'Tick intervals: {{change}}%',
            change: `${change > 0 ? '+' : ''}${change.toFixed(1)}`,
          })}
        </Typography>
        <Typography sx={{ ...type.label, mt: 1 }}>
          {t('teamOpt.frameRate.help', {
            defaultValue:
              'The game rounds each frame to whole milliseconds, so some Skills and Bursts tick faster or slower away from 60 FPS. Counted for {{names}} (Xiangling: her Burst only); other effects of the frame rate are not.',
            names: FRAME_RATE_KITS.map((k) =>
              t(`charNames_gen:${k}`, { defaultValue: k })
            ).join(', '),
          })}
        </Typography>
        <Typography sx={{ ...type.label, mt: 1 }}>
          {t(
            'teamOpt.frameRate.terms',
            'Unlocking the frame rate with third-party tools is against the game’s terms of service.'
          )}
        </Typography>
      </Popover>
    </>
  )
}
