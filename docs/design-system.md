# Design system

The look and feel of Baon, and the rules for adding to it. The tokens live in `src/index.css`; shared components live in `src/ui/`.

## Principles

- **One number first.** Home answers "how much can I spend today?" before anything else.
- **Plain words.** Short sentences a student understands at a glance. No technical terms.
- **Friendly, not childish.** Round shapes, one typeface, one accent color.
- **Phone first.** Every screen must work at 320px wide before it is done.
- **Balanced cards.** Cards in one row share a height, so each stretchable card has one part that grows.

## Colors

Colors are tokens. Use the token (`bg-card`, `text-muted`), never a raw color, so dark theme works by itself.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `ink` | `#1d1f1e` | `#eef0ef` | Text, selected chips |
| `page` | `#f3f4f4` | `#111312` | App background |
| `card` | `#ffffff` | `#1c1e1d` | Cards, navigation pill |
| `pebble` | `#eeefef` | `#272a28` | Secondary buttons, chips |
| `pebble-2` | `#e6e7e7` | `#303331` | Keypad tray, empty progress bars |
| `muted` | `#5f6361` | `#a5aaa7` | Secondary text |
| `blue` | `#1e5eff` | `#1e5eff` | Main buttons, links, active items |
| `blue-tint` | `#e8efff` | `#1a2747` | Soft badges, active navigation item |
| `hero` | `#1d1f1e` | `#2a2d2c` | Dark hero cards and toasts (dark in both themes) |
| `coin` | `#ffc94d` | same | The logo's coin |
| `red` | `#dc2626` | same | Destructive actions. At 10%, behind `trend-up` text: a money problem in Home's notes |
| `trend-up` | `#c81e1e` | `#f87171` | Text only: spending went up (with an up arrow and words), or a money problem |
| `trend-down` | `#15803d` | `#4ade80` | Text only: spending went down (with a down arrow and words) |
| `amber`, `amber-tint` | `#8a4b0f` on `#fff4e5` | `#f5b969` on `#3a2a14` | Warning chips and notes, like "Over today" on Home |
| `bar` | `#cfd0d0` | `#3a3e3c` | Gray chart bars, switch "off" track |
| `map-0` to `map-3`, `map-over` | gray, light blue, mid blue, blue, ink | | Spending map shades |
| `limit` | `#e5671a` | same | Heads up, and Plan from 80%: how much of a category limit is used |
| `goal` | `#d3e0ff` | `#22366f` | Plan: how far a savings goal is, behind its name |
| `gap` | `#c9d8ff` | `#30437c` | Plan: the part of the bar that isn't set aside yet |

Notes:
- Blue text on dark cards uses a lighter blue (`#7ea2ff`) so it stays readable.
- In light theme, `text-blue` on `bg-blue-tint` (same element) turns `#1442c4`, and `text-trend-down` on `bg-trend-down/10` turns `#11652f`: the plain tokens on their tints are just under 4.5:1. Rules in `src/index.css`.
- Date fields draw Baon's own chevron (gray, light and dark) instead of each browser's icon, and the whole field opens the picker (`src/index.css`).
- Theme choices: Light, Dark, or Device (follows the phone's setting).
- Onboarding is a white page with gray fields, so inside `.onboarding` the `page` and `card` colors trade places.

## Type

- **Typeface:** Nunito only, bundled with the app so it works offline.
- **Weights:** 600 body, 700 Home's date and small supporting text, 800 labels, 900 titles and money.
- **Base size:** 15px on phones and tablets, 14px on laptops (1024px and wider). Sizes are in `rem`, so the student's own browser text size still applies.
- **Money:** weight 900, with a smaller gray ₱ in front.

## Shape and spacing

- **Cards:** white, no border, corner radius 24px on phones and 28px on larger screens, padding 16px to 20px.
- **Buttons and chips:** fully round (pill). Main buttons are at least 56px tall.
- **Tap targets:** at least 44px.
- **Gaps:** 16px between cards on phones, 20px on desktop.
- **Layouts:** one column on phones; a 12-column grid on desktop (1024px and wider). Home has two columns, wide and narrow, that stack by themselves and never stretch each other. Plan uses the same widths for its two pairs: Before your next baon beside Savings goals, and Utang beside Category limits.
- **Home cards:** corner radius 26px on phones and 32px on desktop; "Today" is 30px on phones. Home's other cards (Spent per day, Heads up, Ipon cast, Usual expenses, Customize) are 28px everywhere. Gray stat tiles inside cards use `page`.
- **Plan:** only the two top cards are white (radius 32px everywhere). Coming up, Utang and Category limits sit on the page itself.

## Motion

Short and soft, with one easing everywhere. Students who turn on "Reduce motion" get a still app.

| Class | Used for |
|---|---|
| `animate-rise` | Cards and pages appearing |
| `animate-pop` | A number that just changed |
| `animate-sheet` | Phone pop-ups sliding up from the bottom |
| `animate-dialog` | Desktop pop-ups scaling in |
| `animate-grow-x`, `animate-grow-y` | Chart bars |
| `fold` | A part that opens and closes by height (Home's wallet). Shown while it has `data-on`; also set `inert` when closed |
| `purse`, `slip`, `wallet-card` | Home's wallet: cards spreading on hover, and flying out when it opens |
| `ipon-*` | The Ipon cast line drawing itself |
| `flame` | Home's streak flame: flicker, glow and sparks on hover, focus or press only. Nothing changes size |
| `plan-receipt` | Plan's utang receipt printing down from its slot |
| `art-float`, `art-sway` | The moving part of an empty section's drawing |
| `add-caret` | The blinking line after the amount in the Add window |
| `bn-*` | The onboarding picture (buddy bobbing, coins floating) |

## Shared components

In `src/ui/kit.tsx` unless noted. Reuse these before making a new one.

| Component | What it is |
|---|---|
| `Page`, `PageHeader` | The page area and its title row inside the app |
| `Screen`, `Title` | A full-height screen outside the app (lock, account picker) |
| `Card` | The white rounded card |
| `Button` | Full-width pill button: `primary` (blue), `secondary` (gray), `dark` (ink) |
| `Chip` | A pill the student can select |
| `Pill` | A small status label: gray or `amber` (heads-up) |
| `SplitBar` | One rounded bar per part, sized by amount, with a gap between (Home: left vs held back; Plan: ready vs not set aside) |
| `Switch` | On/off switch |
| `MoneyField`, `BigMoney` | Typing and showing peso amounts |
| `Segmented` | Tabs inside a page |
| `Icon` | Lucide icons; only the ones listed in `kit.tsx` are bundled |
| `Modal` (`ui/Modal.tsx`) | Pop-up for messages and short forms: a bottom sheet on phones, a centered dialog on desktop |
| `Sheet` (`ui/Sheet.tsx`) | The window of Add, Add to Plan and the wallet pop-ups: on phones its top and its button stay in place and only the middle scrolls; on a low wide screen the whole window scrolls. Wider screens: always centered |
| `EntrySheet`, `EntryForm` (`add/EntryForm.tsx`) | The layout Add, Add to Plan, Plan's Pay and Edit wallet share: tabs or a title, amount and wallet (or a wallet's card), fields, calculator, button. `TextBox`, `DateBox` and `MoreButton` (`add/EntryFields.tsx`) are its boxes |
| `WalletPicker` (`add/WalletPicker.tsx`) | Picks a wallet: a pill under the amount, or a box in Move |
| `ListPanel`, `useListbox` (`ui/Listbox.tsx`, `ui/useListbox.ts`) | The open list of a dropdown with pictures: under its button, or a small sheet on phones. Used by `WalletPicker` and "What is it for?" in Edit wallet |
| `useDialog` (`ui/useDialog.ts`) | What both do the same: Esc or a press outside closes, and focus goes back to the button that opened it |
| `AmountDisplay`, `Calculator`, `useAmount` (`add/`) | The big amount and the one calculator, shared by Add, Add to Plan, Pay and the wallet pop-ups |
| `CardTile` (`home/CardTile.tsx`) | A wallet as a card on Home |
| `LiveCard` (`home/LiveCard.tsx`) | The large card of the wallet pop-ups, which changes while the student types |
| `useDropdown` (`ui/useDropdown.ts`) | Open/closed state for a small menu under a button; a click elsewhere or Esc closes it |
| `WalletCard` (`ui/WalletCard.tsx`) | A wallet as a colored card (Me): badge, name, Spending/Savings, balance, interest earned this year. Look from `ui/brand.ts` |
| `EmptyState` (`home/EmptyState.tsx`) | A section of Home or Plan with no data yet: a drawing, a title, one sentence, and a button (a link or an action) that starts it. `row` puts the text beside the drawing |
| `PlanFields` (`plan/PlanFields.tsx`) | The labeled boxes, chips, switch rows and buttons of Plan's pop-ups |
| `Step` (`onboarding/Step.tsx`) | The frame around each onboarding step |

Patterns:
- **Short info goes in a pop-up**, not a new page.
- **Destructive actions are red** and ask first.
- **After a save or delete, show a toast**, with Undo where it makes sense. It is as wide as its message, and long text is cut with "…".
- **An empty section says what it is for** and offers the first step. Show this only when there is no real data.

## The streak flame

| Streak | Home | Other screens |
|---|---|---|
| 0 days | Gray, never moves | Orange |
| 1 to 29 days | Orange | Orange |
| 30 to 99 days | Blue | Blue |
| 100 days and up | Violet | Violet |
| Today not logged yet (class day) | Keeps its color | Gray |

- **Home** draws its own flame (`src/streak/StreakFlame.tsx`). The number, glow and sparks follow the flame's color; the colors are in `src/index.css` (`.flame`).
- **Other screens** use the pictures that `streakFlame()` in `src/streak/flame.ts` picks. The share picture always uses the colored flame.

## Writing

- Baon is English only. On-screen text still goes through `tr()` with a plain string, so a language can be added later.
- Helper text is one short sentence. If it isn't needed, remove it.
- Sentence case: only the first word starts with a capital ("Works offline", not "Works Offline"). Each part after a "·" starts with a capital too ("My device · Works offline"). Text that continues a number stays lowercase ("12 days in a row", "₱50 spent").
- A test fails if `tr()` gets anything but a plain string.
