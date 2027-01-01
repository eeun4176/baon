/*
 * Calculator.tsx · The number pad of the Add window. Phones: always there. Wider screens: a panel beside the
 * form that the calculator button shows or hides, with the sum written above the keys.
 * What each key does is in keypad.ts.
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

/** The pad. `sum`: the sum typed so far; `hot`: the key just typed on a keyboard, shown as pressed; `className` says when it shows. */
export function Calculator({ sum, hot, onPress, className }: { sum: string; hot: Key | null; onPress: (key: Key) => void; className: string }) {
  return (
    <div role="group" aria-label={tr('Calculator')}
      className={`relative shrink-0 pt-2 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-4 before:bg-linear-to-t before:from-card before:to-transparent sm:min-w-0 sm:animate-fade sm:flex-col sm:gap-3 sm:rounded-[1.625rem] sm:bg-page sm:px-3.5 sm:pt-4.5 sm:pb-3.5 sm:before:hidden ${className}`}>
      <div aria-hidden="true" className="hidden min-h-13 flex-1 flex-col justify-between gap-1.5 px-1.5 sm:flex">
        <span className="text-sm font-black">{tr('Calculator')}</span>
        <span className="text-right text-lg leading-snug font-extrabold text-muted [overflow-wrap:anywhere]">{sum}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {KEYS.map((key) => {
          const k = SPECIAL[key]
          return (
            <button key={key} type="button" aria-label={k?.name} onClick={() => onPress(key)}
              className={`grid h-[clamp(2.125rem,5.7dvh,2.875rem)] place-items-center rounded-[0.9375rem] bg-page text-xl font-black hover:brightness-97 active:brightness-92 sm:h-16 sm:rounded-[1.25rem] sm:bg-card sm:text-[1.375rem] ${k?.look ?? ''} ${hot === key ? 'scale-95 brightness-92' : ''}`}>
              {k?.icon ? <Icon name={k.icon} className="size-5.5" /> : k?.text ?? key}
            </button>
          )
        })}
      </div>
    </div>
  )
}
