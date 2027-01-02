import { beforeAll, describe, expect, it, vi } from 'vitest'
import { SETTINGS, type Setting } from './settings'

/** What a page says of a team, by fight */
const DPS: Record<Setting, number> = {
  'abyss-pro': 72018,
  'abyss-normal': 69500,
  'abyss-casual': 61200,
  'stygian-pro': 61577,
  'stygian-normal': 58800,
  'stygian-casual': 48059,
}
/** The parts of it that are numbers (switched.mts) */
const partsOf = (dps: number) => [
  [`<strong>${dps}</strong>`],
  [
    '<table><tr><td>',
    `<details><summary>More</summary>${dps / 2}</details>`,
    '</td></tr></table>',
  ],
]
const lines = [
  ...new Set(SETTINGS.flatMap((setting) => partsOf(DPS[setting]).flat())),
]
const packed = {
  lines,
  fights: Object.fromEntries(
    SETTINGS.map((setting) => [
      setting,
      partsOf(DPS[setting]).map((part) =>
        part.map((line) => lines.indexOf(line))
      ),
    ])
  ),
}
const [first, second] = partsOf(DPS['abyss-pro']).map(
  (part) => `<!--[-->${part.join('\n')}<!--]-->`
)

const shown = () => document.querySelector('strong')!.textContent
const pressed = () =>
  [...document.querySelectorAll<HTMLButtonElement>('.fights button')]
    .filter((button) => button.ariaPressed === 'true')
    .map((button) => button.textContent)
const press = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.fights button')]
    .find((button) => button.textContent === name)!
    .click()
const told = vi.fn()

/** The page opened at an address, as the browser says it was */
async function open(address: string, type = 'navigate') {
  const group = (of: string, names: string[]) =>
    names
      .map(
        (name, i) =>
          `<button data-${of}="${name}" aria-pressed="${!i}">${name}</button>`
      )
      .join('')
  document.body.innerHTML = `<main>
<div class="fights">
<div>${group('mode', ['abyss', 'stygian'])}</div>
<div>${group('skill', ['pro', 'normal', 'casual'])}<button class="why">?</button></div>
<p><span data-in="abyss">Full Energy</span><span data-in="stygian" hidden>No Energy</span></p>
</div>
<h1>Hu Tao</h1>
${first}
<p>Calculated hit by hit.</p>
${second}</main>`
  // (jsdom has neither)
  for (const button of document.querySelectorAll<HTMLButtonElement>('button'))
    button.ariaPressed = button.getAttribute('aria-pressed')
  performance.getEntriesByType = () => [{ type } as never]
  history.replaceState(null, '', address)
  vi.resetModules()
  // @ts-expect-error a script of the pages, without types
  await import('./fight.js')
}

beforeAll(async () => {
  const file = new TextEncoder().encode(JSON.stringify(packed))
  vi.stubGlobal('fetch', async () => ({
    ok: true,
    arrayBuffer: async () => file,
  }))
  vi.stubGlobal(
    'Blob',
    class {
      constructor(readonly parts: Uint8Array[]) {}
      stream = () => this.parts[0]
    }
  )
  vi.stubGlobal('scrollBy', vi.fn())
  document.addEventListener('stellar-fight', (event) =>
    told((event as CustomEvent).detail)
  )
  await open('/hu-tao/?team=hu-tao')
})

describe('the buttons over the numbers', () => {
  it('leave the page as it is until one is pressed', () => {
    expect([shown(), pressed()]).toEqual(['72018', ['abyss', 'pro']])
  })

  it('show what is calculated for the fight chosen, and say so to the page', async () => {
    document.querySelector('details')!.open = true
    press('stygian')
    await vi.waitFor(() => expect(shown()).toBe('61577'))
    press('casual')
    await vi.waitFor(() => expect(shown()).toBe('48059'))
    expect(pressed()).toEqual(['stygian', 'casual'])
    expect(told.mock.calls).toEqual([['stygian-pro'], ['stygian-casual']])
    const details = document.querySelector('details')!
    expect([details.open, details.textContent]).toEqual([true, 'More24029.5'])
    expect(document.querySelector('h1')!.textContent).toBe('Hu Tao')
    const [full, none] = document.querySelectorAll<HTMLElement>('[data-in]')
    expect([full!.hidden, none!.hidden]).toEqual([true, false])
  })

  it('keep it in the address, beside what else is there, and for other pages', () => {
    expect(location.search).toBe('?team=hu-tao&fight=stygian-casual')
    expect(localStorage.getItem('stellar-fight')).toBe('stygian-casual')
  })

  it('follow what was chosen on another page, once it is gone back to', async () => {
    localStorage.setItem('stellar-fight', 'abyss-normal')
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    await vi.waitFor(() => expect(shown()).toBe('69500'))
    expect(location.search).toBe('?team=hu-tao&fight=abyss-normal')
    expect(told).toHaveBeenLastCalledWith('abyss-normal')
  })

  it('stay as they are where the address is an older one', () => {
    history.replaceState(null, '', '/hu-tao/?fight=stygian-pro#skill')
    dispatchEvent(new PopStateEvent('popstate'))
    expect(pressed()).toEqual(['abyss', 'normal'])
    expect(location.search).toBe('?fight=abyss-normal')
  })

  it('have the usual fight without a word in the address', async () => {
    press('pro')
    await vi.waitFor(() => expect(shown()).toBe('72018'))
    expect(location.search).toBe('')
    expect(localStorage.getItem('stellar-fight')).toBe('abyss-pro')
  })

  it('show what a link says, and the last one used on a page gone back to', async () => {
    await open('/hu-tao/?fight=stygian-casual')
    await vi.waitFor(() => expect(shown()).toBe('48059'))
    localStorage.setItem('stellar-fight', 'abyss-pro')
    await open('/hu-tao/?fight=stygian-casual', 'back_forward')
    expect([shown(), pressed()]).toEqual(['72018', ['abyss', 'pro']])
    expect(location.search).toBe('')
  })
})
