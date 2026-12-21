import {
  FRAME_BREAKPOINTS,
  ingameFps,
  MAX_TARGET_FPS,
  MIN_TARGET_FPS,
  timerKind,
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
  const kind = timerKind(target)
  const kinds = {
    fast: t('teamOpt.frameRate.fast', 'Fast frames'),
    neutral: t('teamOpt.frameRate.neutral', 'Neutral frames'),
    slow: t('teamOpt.frameRate.slow', 'Slow frames'),
  }
  const presets = [
    { name: kinds.neutral, targets: [DEFAULT_FPS] },
    { name: kinds.fast, targets: FRAME_BREAKPOINTS.map((b) => b.fast) },
    { name: kinds.slow, targets: FRAME_BREAKPOINTS.map((b) => b.slow) },
  ]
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
        {presets.map(({ name, targets }) => (
          <Box key={name} role="group" aria-label={name} sx={{ mt: 1 }}>
            <Typography sx={type.label}>{name}</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {targets.map((fps) => (
                <Button
                  key={fps}
                  size="small"
                  color={fps === target ? 'primary' : 'inherit'}
                  aria-pressed={fps === target}
                  onClick={() => set(fps)}
                  sx={{ minWidth: 0, px: 0.75 }}
                >
                  {fps}
                </Button>
              ))}
            </Box>
          </Box>
        ))}
        <Typography sx={{ ...type.label, mt: 1 }}>
          {t('teamOpt.frameRate.interval', {
            defaultValue: '{{kind}}. Tick intervals: {{change}}%',
            kind: kinds[kind],
            change: `${change > 0 ? '+' : ''}${change.toFixed(1)}`,
          })}
        </Typography>
        <Typography sx={{ ...type.label, mt: 1 }}>
          {t(
            'teamOpt.frameRate.help',
            'The game rounds each frame to whole milliseconds, so timers run ahead on fast frames and behind on slow ones: the tick intervals of Skills and Bursts, energies that drain or fill, and some reactions. 1 FPS can turn one into the other. The rotation’s notes name the members it changes; action speed and hitlag are not counted.'
          )}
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
