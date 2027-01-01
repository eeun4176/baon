/*
 * Home.tsx · Today at a glance (Home v4 design).
 * Answers three things: how much can I spend, what needs attention, what did I log today?
 * Header: date, greeting, streak and search (matches show under it; Enter opens History). On phones the
 *   streak, a search button and the avatar sit at the top right, and the button opens the search box.
 * Two columns that never affect each other's height, stacked when they don't fit side by side:
 *   left = Today, One-tap add, the wallet, Today's entries; right = Spent per day, Heads up, Ipon cast,
 *   Usual expenses. Then the backup reminder.
 * The "device almost full" warning goes above everything: new entries may not save.
 * School set-asides and category limits live in Plan; bigger charts in History.
 * UpdateNotice: "New version ready" / what's new, at the bottom.
 * A section with no data yet shows a drawing and how to start it (EmptyState.tsx).
 * The "Today" card: what's safe to spend (or "over" / "spent"), Left until · Class days left ·
 *   This week (with a change badge against last week), and a split bar of "left to spend"
 *   vs "held back" (school, utang, money for later), drawn like Plan's. Its amounts are hidden while the
 *   wallet's "Hide balances" is on. Before any money or entry it asks for the allowance instead of the stats.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { manilaDate, weekday } from '../budget/days.ts'
import { filterEntries, weekTrend } from '../history/history.ts'
import { TxRow } from '../history/TxRow.tsx'
import { formatPeso } from '../ledger/money.ts'
import { Avatar } from '../me/Avatar.tsx'
import { useSession } from '../session.ts'
import { useAddDialog } from '../shell/useAddDialog.ts'
import { StreakFlame } from '../streak/StreakFlame.tsx'
import { useStreak } from '../streak/useStreak.ts'
import { Pill, Icon, Page, SplitBar, type IconName } from '../ui/kit.tsx'
import { BackupReminder } from '../backup/BackupReminder.tsx'
import { AllowanceCheckIn } from './AllowanceCheckIn.tsx'
import { EmptyState, WalletArt } from './EmptyState.tsx'
import { firstName, randomGreeting } from './greetings.ts'
import { HeadsUp } from './HeadsUp.tsx'
import { OneTapAdd } from './OneTapAdd.tsx'
import { useSearchShortcut } from '../ui/useSearchShortcut.ts'
import { SavingsCard } from './SavingsCard.tsx'
import { SpentPerDay } from './SpentPerDay.tsx'
import { TodayEntries } from './TodayEntries.tsx'
import { UpdateNotice } from './UpdateNotice.tsx'
import { UsualExpenses } from './UsualExpenses.tsx'
import { StorageWarning } from './StorageWarning.tsx'
import { WalletSection } from './WalletSection.tsx'
import { useToday, type Today } from './useToday.ts'
import { allHidden, MASK } from './walletPrefs.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const LONG = [tr('Sunday'), tr('Monday'), tr('Tuesday'), tr('Wednesday'), tr('Thursday'), tr('Friday'), tr('Saturday')]
const shortDay = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short' }) // phones: "Left until Sat"
const breakDay = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric' })
const dateLine = new Intl.DateTimeFormat(LOCALE, { timeZone: 'Asia/Manila', weekday: 'long', month: 'short', day: 'numeric' })

/** "4 class days", "1 day"… the days the money covers. */
function daysText(t: Today): string {
  const n = t.allowance.countClassDays && !t.breakUntil ? t.budgetDays.length : t.result.budgetDays
  return t.allowance.countClassDays && !t.breakUntil
    ? n === 1 ? tr('{0} class day', n) : tr('{0} class days', n)
    : n === 1 ? tr('{0} day', n) : tr('{0} days', n)
}

/** Gray stat tile inside the Today card. */
function Stat({ title, value, sub, className = '' }: { title: ReactNode; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 rounded-[18px] bg-page px-3.5 py-3 lg:rounded-[20px] lg:px-4 lg:py-3.5 ${className}`}>
      <span className="truncate text-xs font-extrabold text-muted lg:text-[0.8125rem]">{title}</span>
      <span className="text-[1.1875rem] font-black tracking-tight lg:text-xl">{value}</span>
      {sub && <span className="text-xs font-extrabold">{sub}</span>}
    </div>
  )
}

/**
 * "This week" tile: spent Sunday → today, with the peso difference against the same days last week
 * in a badge (red ↑ more, green ↓ less). `peso` formats an amount, or hides it.
 */
function WeekTile({ today, peso }: { today: string; peso: (centavos: number) => string }) {
  const { transactions } = useSession()
  const w = weekTrend(transactions, today)
  const up = w.diff !== null && w.diff > 0
  const down = w.diff !== null && w.diff < 0
  const tone = up ? 'bg-trend-up/8 text-trend-up' : 'bg-trend-down/10 text-trend-down'
  const diff = up || down ? peso(Math.abs(w.diff!)) : null
  return (
    <Stat
      title={tr('This week')}
      value={<span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="min-w-0 max-w-full [overflow-wrap:anywhere]">{peso(w.now)}</span>
        {diff && (
          <span key={w.diff} className={`hidden h-6 animate-pop items-center gap-0.5 rounded-full px-2 text-xs font-black tracking-normal whitespace-nowrap lg:inline-flex ${tone}`}>
            <Icon name={up ? 'arrow-up' : 'arrow-down'} className="size-[0.8125rem] shrink-0" />{up ? tr('{0} more', diff) : tr('{0} less', diff)}</span>
        )}
        {w.diff === null && <span className="hidden text-xs font-extrabold tracking-normal whitespace-nowrap text-muted lg:inline">{tr('No trend')}</span>}
      </span>}
      sub={w.diff === null
        ? <span className="text-muted lg:hidden">{tr('No comparison')}</span>
        : diff
          ? (
            <span className="lg:hidden">
              <span key={w.diff} className={`inline-flex animate-pop items-center gap-0.5 rounded-full px-1.5 py-1 text-[0.625rem] whitespace-nowrap ${tone}`}>
                <Icon name={up ? 'arrow-up-right' : 'arrow-down-right'} className="size-3 shrink-0 stroke-[2.5]" />
                <span>{up ? '+' : '−'}{diff}</span> <span>{tr('vs last week')}</span>
              </span>
            </span>
          )
          : <span className="text-muted">{tr('Same as last week')}</span>}
    />
  )
}

/** Blue-tint note with an info icon (or a link when `to` is given). */
function Note({ children, to }: { children: ReactNode; to?: string }) {
  const body = (
    <>
      <Icon name="info" className="mt-0.5 size-[1.125rem] shrink-0" />
      <span className="text-[0.8125rem] leading-snug font-semibold lg:text-sm">{children}</span>
    </>
  )
  // No flex-basis here: notes sit in a column, where a basis would set their height, not width.
  const cls = 'flex items-start gap-2 rounded-2xl bg-blue-tint px-3 py-2.5 text-blue lg:rounded-[18px] lg:px-3.5 lg:py-3'
  return to ? <Link to={to} className={`${cls} hover:underline`}>{body}</Link> : <p className={cls}>{body}</p>
}

/** The "Today" card. `onCheckIn`: "It came" while waiting after "Not yet". */
function TodayHero({ t, onCheckIn }: { t: Today; onCheckIn?: () => void }) {
  const { open } = useAddDialog()
  const { wallets, walletPrefs, transactions, snapshots, saveSnapshot, showToast } = useSession()
  const hidden = allHidden(walletPrefs, wallets.filter((w) => !w.archived).map((w) => w.id))
  const peso = hidden ? () => MASK : formatPeso
  const [showHow, setShowHow] = useState(false)
  const r = t.result
  const over = r.isClassDay && r.leftToday < 0
  const spentOnDayOff = !r.isClassDay && r.spentToday > 0 // not "over": it comes out of the next class days
  const snap = snapshots.find((s) => s.date === r.today)
  const held = r.setAside + r.owed + r.forLater
  const left = Math.max(0, r.readyToSpend)
  const empty = !transactions.length && r.inWallets === 0 && held === 0 // no money and no entry yet
  const offerNoSpend = !empty && r.isClassDay && !t.breakUntil && !snap?.noSpend && !transactions.some((tx) => manilaDate(tx.occurredAt) === r.today)

  const [chipIcon, chipText, chipTone]: [IconName, string, 'gray' | 'amber'] = t.breakUntil
    ? ['pause', tr('On break'), 'gray']
    : !r.isClassDay ? ['calendar', tr('No class today'), 'gray']
    : over ? ['info', tr('Over today'), 'amber'] : ['calendar', tr('Class day'), 'gray']
  const [amount, suffix] = empty ? [0, tr('left today')] : over ? [-r.leftToday, tr('over')] : spentOnDayOff ? [r.spentToday, tr('spent')] : r.isClassDay ? [r.leftToday, tr('left today')] : [0, tr('planned')]

  /** "No spending today": counts as logged for the streak, with Undo. */
  async function markNoSpend() {
    const today = snap ?? { date: r.today, dailyBudgetCentavos: r.dailyBudget, isClassDay: r.isClassDay }
    await saveSnapshot({ ...today, noSpend: true })
    showToast({ message: tr('Logged: no spending today'), undo: () => saveSnapshot({ ...today, noSpend: false }) })
  }

  const notes = [
    over && <Note key="over">{tr('It’s okay. Tomorrow’s budget adjusts.')}</Note>,
    spentOnDayOff && <Note key="off">{tr('Comes out of your next class days. Streak is safe.')}</Note>,
    t.breakUntil && <Note key="break">{tr('{0} · Streak paused', t.breakUntil === r.today ? tr('No classes today') : tr('No classes until {0}', breakDay.format(new Date(`${t.breakUntil}T00:00:00Z`))))}</Note>,
    r.overspent && <Note key="overspent">{tr('{0} more spent than you have. Log any money that came in.', peso(-r.inWallets))}</Note>,
    r.holdsExceedMoney && <Note key="holds" to="/breakdown">{tr('{0} more held back than you have. See how it’s counted', peso(-r.readyToSpend))}</Note>,
  ].filter(Boolean)

  return (
    <section aria-labelledby="today-title" className="flex animate-rise flex-col gap-3.5 rounded-[30px] bg-card px-5 py-[1.375rem] lg:gap-[1.125rem] lg:rounded-[2rem] lg:p-[1.625rem]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="today-title" className="font-black lg:text-[1.0625rem]">{tr('Today')}</h2>
        <Pill tone={chipTone} className="h-7 gap-1.5 px-2.5 lg:h-8 lg:px-3 lg:text-[0.8125rem]"><Icon name={chipIcon} className="size-3.5 lg:size-4" />{chipText}</Pill>
      </div>

      <div className="flex flex-wrap items-end gap-x-7 gap-y-3">
        <p className="flex items-baseline gap-1 font-black tracking-tighter lg:gap-1.5" aria-live="polite">
          <span className="text-[1.875rem] text-muted/80 lg:text-4xl">₱</span>
          <span key={amount} className={`animate-pop text-[clamp(3rem,16vw,3.75rem)] leading-[0.95] lg:text-[5rem] ${empty ? 'text-bar' : ''}`}>{peso(amount).slice(1).trim()}</span>
          <span className="ml-1 text-lg tracking-normal lg:text-xl">{suffix}</span>
        </p>
        {notes.length > 0 && <div className="flex min-w-60 flex-1 flex-col gap-2 lg:mb-1.5">{notes}</div>}
      </div>

      {empty ? (
        <EmptyState row art={<WalletArt />} title={tr('When does your baon arrive?')} text={tr('Add your allowance and Baon splits it into a daily budget.')}
          action={{ label: tr('Add allowance'), icon: 'plus', to: '?add=1&mode=income' }} className="flex-wrap rounded-3xl bg-page px-5 py-[1.125rem]" />
      ) : <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-2.5">
        <Stat title={<><span className="lg:hidden">{tr('Left until {0}', shortDay.format(new Date(`${t.allowance.nextDate}T00:00:00Z`)))}</span><span className="hidden lg:inline">{tr('Left until {0}', LONG[weekday(t.allowance.nextDate)])}</span></>} value={peso(left)} sub={<span className="text-muted lg:hidden">{tr('for {0}', daysText(t))}</span>} />
        <Stat className="hidden lg:flex" title={t.allowance.countClassDays && !t.breakUntil ? tr('Class days left') : tr('Days left')} value={daysText(t)} />
        <WeekTile today={r.today} peso={peso} />
      </div>}

      {held > 0 && (
        <div className="flex flex-col gap-1.5 lg:gap-2">
          <SplitBar
            className="h-2.5 lg:h-3"
            label={tr('{0} left to spend, {1} held back', peso(left), peso(held))}
            parts={[{ amount: left, color: 'bg-blue' }, { amount: held, color: 'bg-map-1' }]}
          />
          <div className="flex justify-between gap-3 text-xs font-extrabold text-muted lg:text-[0.8125rem]">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-blue" /><span className="lg:hidden">{tr('{0} left', peso(left))}</span><span className="hidden lg:inline">{tr('{0} left to spend', peso(left))}</span></span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-map-1" />{tr('{0} held back', peso(held))}</span>
          </div>
        </div>
      )}

      {/* Labels never break mid-phrase; if both can't fit (narrow phone, big system font) the second drops to its own full-width row. */}
      <div className="mt-auto flex flex-wrap gap-2 lg:gap-2.5">
        <button type="button" onClick={() => open()} className="flex min-h-[3.125rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-blue px-3.5 font-extrabold text-white hover:shadow-[0_10px_24px_-8px_rgba(30,94,255,0.6)] lg:flex-none lg:px-6">
          <Icon name="plus" className="size-5 shrink-0" /> {tr('Add entry')}</button>
        {/* Phone: its own screen. Desktop: the sum opens right here. */}
        <Link to="/breakdown" className="flex min-h-[3.125rem] flex-1 items-center justify-center whitespace-nowrap rounded-full bg-pebble px-3.5 font-extrabold hover:bg-pebble-2 lg:hidden">{tr('How it’s counted')}</Link>
        <button type="button" aria-expanded={showHow} onClick={() => setShowHow((s) => !s)} className="hidden min-h-[3.125rem] items-center rounded-full bg-pebble px-6 font-extrabold hover:bg-pebble-2 lg:flex">
          {tr('How it’s counted')}</button>
      </div>
      {showHow && (
        <p className="hidden animate-rise flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-[20px] bg-page px-4 py-3.5 text-sm font-semibold lg:flex">
          <span>{tr('{0} spendable', peso(r.inWallets))}</span><span className="text-muted">−</span>
          <span>{tr('{0} held back', peso(held))}</span><span className="text-muted">=</span>
          <span className="font-black text-blue">{tr('{0} for {1}', peso(left), daysText(t))}</span>
          <Link to="/breakdown" className="ml-auto font-extrabold text-blue hover:underline">{tr('Details')}</Link>
        </p>
      )}

      {(t.allowance.lateFrom && onCheckIn) || offerNoSpend ? (
        <div className="-mt-1 flex flex-wrap gap-x-4">
          {t.allowance.lateFrom && onCheckIn && (
            <button type="button" onClick={onCheckIn} className="min-h-11 font-extrabold text-blue hover:underline">{tr('Waiting for your baon · It came')}</button>
          )}
          {offerNoSpend && (
            <button type="button" onClick={markNoSpend} className="min-h-11 font-extrabold text-blue hover:underline">{tr('No spending today? Tap to log it')}</button>
          )}
        </div>
      ) : null}
    </section>
  )
}

/**
 * Search box: matching entries appear right under it as you type; Enter opens them all in History.
 * Phones show it only while `open`; `onClose`: Escape in an empty box.
 */
function HomeSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { transactions, wallets } = useSession()
  const navigate = useNavigate()
  const searchInput = useRef<HTMLInputElement>(null)
  useSearchShortcut(searchInput)
  useEffect(() => {
    if (open) searchInput.current?.focus()
  }, [open])
  const [query, setQuery] = useState('')
  const q = query.trim()
  const matches = q ? filterEntries(transactions, wallets, q, null).reverse() : [] // newest first
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        if (q) navigate(`/history?q=${encodeURIComponent(q)}`)
      }}
      className={`relative z-20 max-lg:col-span-2 max-lg:mt-2.5 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:w-[19.875rem] lg:self-end ${open ? '' : 'max-lg:hidden'}`}
    >
      <label className="flex min-h-12 items-center gap-2.5 rounded-full bg-card px-[1.125rem] focus-within:ring-2 focus-within:ring-blue">
        <Icon name="search" className="size-5 shrink-0 text-muted" />
        <span className="sr-only">{tr('Search entries')}</span>
        <input
          ref={searchInput}
          type="search"
          aria-keyshortcuts="/"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            setQuery('')
            if (!query) onClose()
          }}
          placeholder={tr('Search entries')}
          className="min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:text-muted"
        />
        <kbd aria-hidden="true" className="hidden shrink-0 rounded-full bg-page px-2 py-1 text-[10px] font-black text-muted lg:inline-flex">/</kbd>
      </label>
      {q && (
        <div className="absolute top-full right-0 mt-2 w-full animate-rise rounded-2xl border border-pebble lg:w-96 bg-card p-2 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]">
          {matches.length ? (
            <>
              <ul className="divide-y divide-page">
                {matches.slice(0, 5).map((tx, i) => <TxRow key={tx.id} tx={tx} wallets={wallets} withDay index={i} />)}
              </ul>
              {matches.length > 5 && (
                <button type="submit" className="mt-1 min-h-11 w-full rounded-xl font-extrabold text-blue hover:bg-page">{tr('See all {0} in History', matches.length)}</button>
              )}
            </>
          ) : (
            <p className="p-3 font-semibold text-muted">{tr('Nothing matches that search.')}</p>
          )}
        </div>
      )}
    </form>
  )
}

/** Home screen. */
export function Home() {
  const { name } = useSession()
  const t = useToday()
  const streak = useStreak()
  const [pick] = useState(Math.random) // same greeting all visit; the name updates if it syncs
  const [checkingIn, setCheckingIn] = useState(false) // "It came" while waiting after "Not yet"
  const [searching, setSearching] = useState(false) // phone: the search box is open
  const searchButton = useRef<HTMLButtonElement>(null)
  const greeting = randomGreeting(name, pick)
  const greetingName = firstName(name)
  const greetingNameStart = greetingName ? greeting.lastIndexOf(greetingName) : -1
  const today = t.result.today

  return (
    <Page>
      {/* Phone: tools on top, a gap, the date with the greeting under it, then the search box while it's open.
          Desktop: date and greeting on the left, streak and search on the right. */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-1 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:gap-x-3.5 lg:px-0">
        <p className="text-xs font-bold tracking-[0.08em] text-muted uppercase max-lg:col-span-2 lg:text-[0.8125rem]">{dateLine.format(new Date())}</p>
        <div className="flex items-center gap-3.5 max-lg:order-first max-lg:col-span-2 max-lg:mb-5 max-lg:justify-self-end lg:row-span-2 lg:self-end">
          <StreakFlame days={streak.current} />
          <button ref={searchButton} type="button" aria-expanded={searching} aria-label={tr('Search entries')} title={tr('Search entries')} onClick={() => setSearching(!searching)} className="grid size-12 shrink-0 place-items-center rounded-full bg-card lg:hidden">
            <Icon name={searching ? 'x' : 'search'} className="size-5" />
          </button>
          <Link to="/me" aria-label={tr('Me')} title={tr('Me')} className="rounded-full lg:hidden"><Avatar className="size-12" /></Link>
        </div>
        <h1 className="mt-0.5 truncate text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] max-lg:col-span-2 lg:row-start-2 lg:text-[2.125rem]" title={greeting}>
          {greetingNameStart < 0 ? greeting : (
            <>
              {greeting.slice(0, greetingNameStart)}
              <strong className="font-extrabold">{greetingName}</strong>
              {greeting.slice(greetingNameStart + greetingName.length)}
            </>
          )}
        </h1>
        <HomeSearch key={String(searching)} open={searching} onClose={() => { setSearching(false); searchButton.current?.focus() }} />
      </header>

      <StorageWarning className="mt-3.5 lg:mt-5" />

      {/* items-start: a tall column never stretches the other. flex-wrap: they stack by themselves when narrow.
          The clip (at the screen edge) keeps cards that fly out of the wallet from making the page scroll sideways. */}
      <div className="-mx-4 mt-3.5 overflow-x-clip px-4 md:-mx-8 md:px-8 lg:mt-5">
        <div className="flex flex-wrap items-start gap-3.5 lg:gap-[1.125rem]">
          <div className="flex min-w-0 flex-[2_1_27rem] flex-col gap-3.5 lg:gap-[1.125rem]">
            {t.result.allowanceDue || (checkingIn && t.allowance.lateFrom) ? (
              <AllowanceCheckIn t={t} onCancel={t.result.allowanceDue ? undefined : () => setCheckingIn(false)} />
            ) : (
              <TodayHero t={t} onCheckIn={() => setCheckingIn(true)} />
            )}
            <OneTapAdd />
            <WalletSection />
            <TodayEntries today={today} />
          </div>
          <div className="flex min-w-[min(100%,18.125rem)] flex-[1_1_15.625rem] flex-col gap-3.5 lg:gap-[1.125rem]">
            <SpentPerDay today={today} budget={t.result.dailyBudget} />
            <HeadsUp today={today} />
            <SavingsCard t={t} />
            <UsualExpenses />
          </div>
        </div>
      </div>

      <BackupReminder className="mt-3.5 lg:mt-5" />
      <UpdateNotice />
    </Page>
  )
}
