/*
 * Calculator.tsx · The one number pad of Add entry, Add to Plan and the wallet pop-up. In the two forms, wide screens
 * show it as a panel beside the form with the sum written above its keys. What each key does is in keypad.ts.
 */
import type { Key } from './keypad.ts'
import { Icon, type IconName } from '../ui/kit.tsx'
import { tr } from '../i18n/i18n.ts'

const OPERATOR = 'bg-blue-tint! text-blue'
const TOOL = 'bg-pebble-2! text-lg!'

// Keys with an icon or a spoken name; the rest show and say their own text.
const SPECIAL: Partial<Record<Key, { name: string; icon?: IconName; text?: string; look?: string }>> = {
  ac: { name: tr('Clear all'), text: 'AC', look: TOOL },
  '%': { name: tr('Percent'), icon: 'percent', look: TOOL },
  back: { name: tr('Backspace'), icon: 'backspace', look: TOOL },
  '/': { name: tr('Divide'), icon: 'divide', look: OPERATOR },
  '*': { name: tr('Times'), icon: 'x', look: OPERATOR },
  '-': { name: tr('Minus'), icon: 'minus', look: OPERATOR },
  '+': { name: tr('Plus'), icon: 'plus', look: OPERATOR },
  '.': { name: tr('Point') },
  '=': { name: tr('Equals'), icon: 'equal', look: 'bg-blue! text-white' },
}
const KEYS: Key[] = ['ac', '%', 'back', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '00', '0', '.', '=']

/** The pad. `sum`: the sum typed so far, or why it's `wrong` (red); `hot`: the key just typed on a keyboard, shown as pressed; `beside`: a panel of its own where there's room; `className` says when it shows. */
export function Calculator({ sum, wrong = false, hot, onPress, beside = false, className = '' }: { sum: string; wrong?: boolean; hot: Key | null; onPress: (key: Key) => void; beside?: boolean; className?: string }) {
  return (
    <div role="group" aria-label={tr('Calculator')} className={`flex-col gap-3 ${beside ? 'min-[51.5rem]:mt-5 min-[51.5rem]:rounded-[1.625rem] min-[51.5rem]:bg-page min-[51.5rem]:px-3.5 min-[51.5rem]:pt-[1.125rem] min-[51.5rem]:pb-3.5' : ''} ${className}`}>
      {beside && (
        <p aria-hidden="true" className={`hidden min-h-10 flex-1 items-end justify-end overflow-hidden px-1.5 text-right text-lg leading-[1.3] font-extrabold [overflow-wrap:anywhere] min-[51.5rem]:flex ${wrong ? 'text-trend-up' : 'text-muted'}`}>{sum}</p>
      )}
      <div className="grid grid-cols-4 gap-[0.4375rem] sm:gap-2">
        {KEYS.map((key) => {
          const k = SPECIAL[key]
          return (
            <button key={key} type="button" aria-label={k?.name} onClick={() => onPress(key)}
              className={`grid h-[clamp(2.25rem,5.6dvh,3rem)] place-items-center rounded-2xl bg-page text-xl font-black hover:brightness-97 active:scale-95 active:brightness-92 sm:h-[clamp(2.25rem,6dvh,3.375rem)] sm:rounded-[1.125rem] sm:text-[1.3125rem] ${beside ? 'min-[51.5rem]:h-[clamp(2.25rem,6.4dvh,3.625rem)] min-[51.5rem]:bg-card' : ''} ${k?.look ?? ''} ${hot === key ? 'scale-95 brightness-92' : ''}`}>
              {k?.icon ? <Icon name={k.icon} className="size-5.5" /> : k?.text ?? key}
            </button>
          )
        })}
      </div>
    </div>
  )
}
