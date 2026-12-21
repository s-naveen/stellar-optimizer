// @vitest-environment jsdom
import { createTheme, ThemeProvider } from '@mui/material'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FrameRateChip } from './FrameRateChip'
import type { RotationTimingSettings } from './RotationTiming'

vi.mock('react-i18next', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-i18next')>()
  return {
    ...actual,
    useTranslation: () => ({
      t: (
        _key: string,
        opts?: string | { defaultValue?: string; [k: string]: unknown }
      ) => {
        if (typeof opts === 'string') return opts
        let out = opts?.defaultValue ?? _key
        if (opts)
          for (const [k, v] of Object.entries(opts))
            if (k !== 'defaultValue')
              out = out.replaceAll(`{{${k}}}`, String(v))
        return out
      },
    }),
  }
})

const theme = createTheme({ palette: { mode: 'dark' } })
const wrap = (node: ReactNode) => (
  <ThemeProvider theme={theme}>{node}</ThemeProvider>
)

afterEach(cleanup)

describe('FrameRateChip', () => {
  const open = (timing: RotationTimingSettings) => {
    const setTiming = vi.fn()
    render(wrap(<FrameRateChip timing={timing} setTiming={setTiming} />))
    fireEvent.click(screen.getByRole('button', { name: /FPS/ }))
    return setTiming
  }

  it('shows 60 by default and sets a fast target, keeping the other settings', () => {
    const setTiming = open({ edits: {}, swapFrames: 8 })
    expect(screen.getByRole('dialog').textContent).toContain(
      'Neutral frames. Tick intervals: 0.0%'
    )
    fireEvent.click(screen.getByRole('button', { name: '384' }))
    expect(setTiming).toHaveBeenCalledWith({
      edits: {},
      swapFrames: 8,
      targetFps: 384,
    })
  })

  it('shows what the target does, and 60 removes the edit', () => {
    const setTiming = open({ edits: {}, targetFps: 384 })
    expect(screen.getByRole('dialog').textContent).toContain(
      'Fast frames. Tick intervals: -14.9%'
    )
    fireEvent.click(screen.getByRole('button', { name: '60' }))
    expect(setTiming).toHaveBeenCalledWith({ edits: {} })
  })

  it('names a slow target, a typed one too, and offers the slow breakpoints', () => {
    const setTiming = open({ edits: {}, targetFps: 120 })
    expect(screen.getByRole('dialog').textContent).toContain(
      'Slow frames. Tick intervals: +5.0%'
    )
    const slow = screen.getByRole('group', { name: 'Slow frames' })
    fireEvent.click(within(slow).getByRole('button', { name: '385' }))
    expect(setTiming).toHaveBeenCalledWith({ edits: {}, targetFps: 385 })
  })
})
