# Features

What each feature is for, how it works, and where its code lives. For how the app is put together (storage, encryption, sync), see [Architecture](architecture.md).

Each feature has:

- **Use case:** a student and what they want to do.
- **How it works:** the rules, with a worked example where numbers are involved.
- **Code:** the file that holds the rules.

Money is in whole centavos in the code. The examples use pesos.

---

## Getting started

### Onboarding

**Use case:** Ana installs Baon for the first time. She wants to set it up once and then use it without internet.

**How it works:**

1. Welcome (phones only) → **Sign in** with Google or a 6-digit email code. This is the only step that needs internet.
2. **Whose device?** "Just me" (My device mode) or "Shared with family or classmates" (Shared device mode, which adds "Make a passphrase").
3. **Your baon:** how much, how often (Daily, Weekly, Every 2 weeks, Monthly or Irregular), when the next one comes, and which days are class days.
4. **Your money now:** what's in each wallet today.
5. Home opens.

If the account already has records online (from another device), Baon says "Welcome back" and downloads them instead of asking again. If Baon can't check (no internet, server trouble), it also goes to "Welcome back", which says what went wrong with Try again, so an existing account never gets the setup questions by mistake; only an account with nothing online is asked them. "Restore a backup" on "Whose device?" fills Baon from a backup file.

**Code:** `src/onboarding/Onboarding.tsx`

### Several accounts on one phone, and the lock screen

**Use case:** Ben and his sister share one phone. Each wants their own records, and neither should see the other's.

**How it works:** each account has its own records and its own key. With more than one account, Baon opens on "Who's using Baon?". In Shared device mode, Baon asks for the passphrase every time it opens, and again after a minute away. "Remove from this device" (Me → Security) syncs every change first, then deletes the account from this device only. If that upload fails, nothing is removed. Signing in on any phone brings the records back.

**Signing out (My device mode)** ends the online sign-in and shows "You're signed out"; the records stay on the phone. **"Continue as …" signs in again first** (Google or email code, same account only), so sync, which needs that sign-in, picks up again by itself. Without internet, "Continue without syncing" opens the records, and Me → Backup offers "Sign in again" later.

**Code:** `src/lock/`, `src/lock/SignedOut.tsx`, `src/App.tsx`

---

## Home

**Layout:** Home answers three things: how much can I spend, what needs attention, and what did I log today?

- **Phones**, one column: Today → One-tap add → Wallet → Today's entries → Spent per day → Heads up → Ipon cast → Usual expenses → backup reminder.
- **Desktop**, two columns: left = Today, One-tap add, Wallet, Today's entries; right = Spent per day, Heads up, Ipon cast, Usual expenses. Then the backup reminder. The columns never change each other's height, and they stack by themselves when they don't fit side by side.
- The storage warning goes above everything. **Spent per day** is the average of the last 7 days beside 7 slim bars. A full bar is that day's whole budget: light blue is within it, blue is today, dark is over it. A day with no budget of its own (no class, or none saved) is never dark. Pointing at or tapping a day shows that day (`src/home/SpentPerDay.tsx`). Bigger charts are in History → Charts; bills, school expenses and category limits are in Plan.
- The phone header has the streak, a search button and the profile picture at the top right, then the date and greeting together below them. The search button opens the search box.
- **Nothing yet:** a section with no real data shows a small drawing, what it is for, and how to start (`src/home/EmptyState.tsx`):

| Section | Shows when | Button |
|---|---|---|
| Today | No entries at all, ₱0 to spend and nothing held back. The stats are replaced; Add entry and How it's counted stay | Add allowance → Add window, Money in |
| Wallet (open) | No bank or no e-wallet yet: one dashed tile for each | Add a bank, Add an e-wallet → the Add wallet pop-up |
| Today's entries | Nothing logged today | Add entry |
| Spent per day | Nothing spent in the last 7 days: ₱0, "Nothing yet" and empty bars, no drawing | None |
| Heads up | Nothing due and no limit almost used | Add a bill → Plan |
| Ipon cast | No logged class day in the last 4 weeks | Start saving → Plan |
| Usual expenses | Nothing spent in the last 7 days | None |

### Safe to spend today

**Use case:** Carlo has ₱1,500 until his next baon on Saturday. He wants to know how much he can spend today without running out before then.

**How it works:**

```
Ready to spend   = money in spending wallets - money held back
Held back        = school set-asides + utang still owed + money kept for later
Budget days left = today up to the day before the next allowance
                   (class days only, if that option is on; at least 1)
Daily budget     = Ready to spend / Budget days left, rounded down to whole pesos
Left for today   = Daily budget - what was spent today
```

**Example:** ₱1,000 in wallets, ₱100 set aside for printing, 6 class days left → (₱1,000 − ₱100) / 6 = **₱150 a day**. After a ₱60 lunch, Home shows **₱90 left today**.

Going over never blocks anything. Home shows "₱30 over", and the next days' budget gets a little smaller. "How it's counted" opens a pop-up with the sum: today's number, the spending wallets, what is held back (the 2 nearest plans, then the rest added up, when there are more than 3), what is ready to spend, and today with the next 4 days in one row (fewer when the next allowance is closer). One day is open and shows its amount (today at first); the others show their weekday and date, and a tap opens one and closes the other. A day that doesn't count is gray and says "No class".

The "Today" card also shows: "Left until Saturday", "Class days left", and this week's spending against last week's (a green ↓ is less, a red ↑ is more). A split bar shows "left to spend" against "held back".

**Notes:** a small "i" beside the day label opens the notes for today over the card. It shows the count when there are 2 or 3 (never more), is red when one is about a money problem and blue otherwise, and is not there without notes. Top to bottom:

| Note | Shows when |
|---|---|
| **₱14.92 below zero** · Log money in → Add window, Money in | The spending wallets add up to below ₱0 |
| **₱50 short** · for plans · See why → How it's counted | The wallets are fine, but more is held back than they hold |
| **It's okay** · Tomorrow's budget adjusts | Over today's budget on a day that counts |
| **Streak is safe** · Taken from next class days | Spent on a no-class day |
| **Spent in advance** · from next class days | Over today's budget while on a break |
| **Streak paused** · until Nov 20 (or "No classes today" when the break ends today) | On a break |

**Code:** `src/budget/safeToSpend.ts`, `src/home/Home.tsx`, `src/home/HowItsCounted.tsx`, `src/home/howCounted.ts`, `src/home/TodayNotes.tsx`, `src/home/notes.ts`

### "Did your baon arrive?"

**Use case:** Saturday comes, but Dana's baon is late.

**How it works:** on the allowance day, Home asks before showing the number:

| Answer | What happens |
|---|---|
| **Yes, ₱1,500** | Logs the allowance as money in and moves the next date one cycle ahead |
| **Not yet** | "When do you think it'll come?" Tomorrow / In 3 days / In a week. What's left is spread over those days, and Baon asks again then. "My baon came" stays on Home meanwhile. The usual day is kept, so one late baon doesn't shift the schedule |
| **A different amount** | Pick the amount, wallet and next date |

Every answer can be undone.

**Code:** `src/home/AllowanceCheckIn.tsx`

### Streak (on Home and its own page)

**Use case:** Eli wants a reason to log every day, even on days he goes over.

**How it works:** the streak counts logged class days. Logging honestly is what counts, not staying under budget.

| Day | Effect |
|---|---|
| Class day, something logged (or "No spending today"), under budget | +1 |
| Class day, logged, **over** budget | +1 too (dark on the spending map) |
| Class day, nothing logged | Breaks the streak, unless a free pass covers it |
| Not a class day | Nothing |
| Inside a "No classes" break | Frozen: nothing |
| Today, nothing logged yet | Nothing yet; the day isn't over |

**Free pass:** +1 every Monday. A saved pass covers a forgotten class day by itself. You can save up to 1, up to 3 with a 10+ day streak, and up to 5 at 100+.

Home's header shows the flame and the number; tapping it opens the Streak page. The flame is gray only at 0 days: orange from 1, blue from 30, violet from 100.

The **Streak page** adds:

- **Progress to the next goal** (3, 7, 14, 30, 50, 100, 200, 365 days, then every 100): "5 more days to a 14-day streak". "Best!" shows when today's streak is the best one.
- **This week:** ✓ for logged days, a dashed circle for no-class days, a ticket for a day a free pass covered.
- **Best streak, free passes saved, on-budget days** (all time).
- **Spending map**, 3 or 6 months: one square per day (darker blue = more of that day's budget used, dark = over). Tap a day to see what it meant, e.g. "Logged · 62% of that day's ₱150 budget" or "No class: doesn't affect your streak".
- **This month so far:** logged days, spent, on budget, over budget.
- **"Share"**, which makes a story-size picture with no amounts and no name.

"Match my balance" entries never count as logging a day.

**Code:** `src/streak/streak.ts`, `src/streak/Streak.tsx`, `src/streak/share.ts`

### Ipon cast

**Use case:** Faye wonders: "If I keep spending like this, how much could I save by the end of the semester?"

**How it works:**

1. Look at the **last 28 days**. Keep only **logged class days** (the streak's ✓ days, over-budget days included). Breaks, days off and days with nothing logged are skipped.
2. For each kept day: **left over = that day's budget − what was spent** (negative when over).
3. **Average** those amounts, cut to whole pesos.
4. **Per month** = average × the budget days in the next 30 days (class days only if that option is on, otherwise all 30). **6 months** = per month × 6.

**Example:** daily budget ₱150. Over 10 logged class days, Faye spent ₱120 a day on average, so ₱30 was left per day. With 22 class days in the next 30 days:

- ₱30 × 22 = **₱660 a month**
- ₱660 × 6 = **₱3,960 in 6 months**

What the card shows:

| Situation | Card says |
|---|---|
| No entries at all yet | "Plant your first ipon", with Start saving (opens Plan) |
| Fewer than 5 logged class days in the last 4 weeks | "Log 3 more class days to see this." (so one lucky day doesn't promise too much) |
| Average left over is above ₱0 | "₱660 a month", and a line from now to "June · ₱3,960" (6 months from today) |
| Exactly on budget, or less than ₱1 a day left | "Right on budget. ₱20 less a day saves about ₱440 a month." (₱20 × 22 days) |
| Average is below ₱0 (over budget) | "Over budget lately. ₱20 less a day saves about ₱440 a month." |

The line is straight because the estimate is the same amount every month. The arrow opens Plan, where the savings goals are.

Each day's budget is the one Baon saved when it was opened that day, so editing an old expense compares it with that day's budget, not today's. A logged day with no saved budget is skipped.

**Code:** `iponOutlook` in `src/home/savings.ts`, card in `src/home/SavingsCard.tsx`

### Usual expenses

**Use case:** Gio wants to see at a glance what eats most of his baon.

**How it works:** a donut of the last 7 days' spending by category: the top 4 categories, plus **Others** for the rest (5 slices at most), biggest first. The list shows each share as a whole percent. Tapping a row shows that category's amount in the donut's center and grays out the other slices; tapping it again shows the total.

**Big amounts:** the donut's middle uses a short amount so it always fits (`formatPesoShort` in `src/ledger/money.ts`): exact under ₱10,000 ("₱8,697.50"), whole pesos under ₱100,000 ("₱99,999"), then "₱123.5K" or "₱1.2M". The sentence under the donut and screen readers get the exact amount. A share that rounds to 0 shows as "<1%".

Under the donut, the top category in words. **Example:** Gio spent ₱820 on Food out of ₱1,200 → "Food took ₱820 (68%)". Tapping it opens History → Charts (`/history?view=charts`). With nothing spent in the last 7 days it says so; before the first expense ever, it says "Nothing to compare yet".

**Code:** `usualExpenses` and `topSpending` in `src/home/savings.ts`, `src/home/UsualExpenses.tsx`

### One-tap add

**Use case:** Hana takes the same ₱15 jeep every morning and wants to log it in one tap.

**How it works:** each button ("Jeep ₱15", "Lunch ₱80", "Print ₱5", "Load ₱50" to start) logs the expense right away, using the button's wallet (or the last-used one), then shows Undo for 5 seconds. "Edit" adds (up to 8), edits, reorders or deletes buttons. After the same expense (same name, amount and category) is logged 3 times, Home offers to make it a button. "No thanks" is remembered.

**Code:** `src/home/OneTapAdd.tsx`, `src/add/presets.ts`

### Wallet

**Use case:** Bea wants to see all her money at a glance, but not while a classmate is looking at her screen.

**How it works:** every wallet the student keeps, in one wallet with three states. It starts closed after a reload.

- **Closed:** bills for Cash and up to 4 cards in a pocket, with the total. Hovering, or reaching it with the keyboard, spreads the cards without moving the page.
- **Open:** Cash first, then **Banks**, **E-wallets** and **Other** (sorted by the wallet's name, see Wallet cards), as cards or as a list. A group can be folded; its total still shows. "Add wallet" is under the last group. The pencil on a wallet opens **Edit wallet**, the same pop-up as on Me. On phones, Customize and cards/list are in the ⋮ menu beside the total.
- **Customize:** 8 designs (Plain, Waves, Bubbles, Dots, Stripes, Checks, Stars, Coins) and Auto, 8 colors or a custom one (mixed with three sliders: Color, Vividness, Brightness), for the wallet and for each card. Text on it turns white or dark, whichever reads better. Every tap saves right away. Cash is a bill, so it has no look.

**Hide balances:** the eye beside the total hides every balance, also of wallets added later, and every amount on the Today card and in "How it's counted". The eye on a card hides only that one; Edit wallet, opened from Home, keeps it hidden too. The total still counts it, so the hidden amount can be worked out from the rest. A group's total is hidden when every wallet in it is.

**What is saved:** the wallet's look, cards or list, folded groups and hidden balances are one encrypted settings record (`wallet-prefs`), so they work offline and sync. A card's color and design are on its own wallet record. The color is also used in Me; the design shows on Home only.

**Code:** `src/home/WalletSection.tsx`, `src/home/AddWallet.tsx`, `src/home/CardTile.tsx`, `src/home/CustomizeWallet.tsx`, `src/home/WalletArt.tsx`, `src/home/walletPrefs.ts` (saved choices), `src/ui/walletLook.ts` (designs and colors)

### Today's entries

The latest 3 entries of today, titled by category or kind, with the note and time under it and the wallet on the right. Tapping one opens it for editing. Beside the title: money that left (red) and came in (green) today. Moving money between the student's own wallets counts as neither. The arrow opens History.

**Code:** `src/home/TodayEntries.tsx`, `dayTotals` in `src/home/summary.ts`

### Reminders

| Card | Shows when | Goes away |
|---|---|---|
| Backup reminder | No backup yet and 3+ entries, **or** the last backup is 7+ days old and there are newer entries | After a backup, or "Later" (hidden 3 days on this browser) |
| Storage warning | The phone is almost out of space | When there's space again (it points to a backup meanwhile) |
| Heads up: due items | A bill or school expense is unpaid and due within 3 days, or overdue | When it's paid (Plan → Paid) or moved to a later date |
| Heads up: limits | A category limit is at 80% or more (see Category limits) | When a new allowance cycle starts, or the limit is raised or removed |

**Code:** `src/backup/BackupReminder.tsx` (`backupDue` in `src/backup/backup.ts`), `src/home/StorageWarning.tsx`, `src/home/HeadsUp.tsx` (`dueSoon` in `src/plan/school.ts`, `limitStatuses` in `src/plan/limits.ts`). Heads up shows 3 items at most, due items first; Plan has them all.

### Update notice

**Use case:** Joy keeps Baon open for days. She should know when a new version is in, and what's new after an update, without being nagged.

**How it works:** a dark bar fixed at the bottom of the screen, in the same spot as the "Saved ₱15 · Undo" toast (above the nav on phones, bottom center on desktop). It hides while a toast is showing.

| Case | Shows when | Buttons | Comes back? |
|---|---|---|---|
| **New version ready** | A new version took over while Baon was open (the service worker changed) | **Refresh** reloads; ✕ hides it | Not this visit; the next visit opens the new version anyway |
| **Baon just updated** | This device hasn't seen this release's news, and the student has entries from before the release (so new students aren't told about "new" things) | **What's new** opens a pop-up listing the new features and where to find them; ✕ closes | **Never**: any tap saves it as seen on this device |

For a new release, change `RELEASE` and the `NEWS` list in `src/home/UpdateNotice.tsx`. If the browser can't save (private window), the news may show again next time.

**Code:** `src/home/UpdateNotice.tsx`

---

## Adding entries

### Add (expense, money in, move, save)

**Use case:** Ivy buys a ₱45 notebook and wants to log it in a few seconds.

**How it works:** three tabs: Expense, Money in and Move. On phones it's a sheet from the bottom: the amount, the number pad and Save stay in place and only the middle scrolls. The pad steps aside while typing a note. On wider screens it's a window where typing works right away; the calculator opens beside the form with its button, and Baon remembers on this device if it was left open. Under the amount is the wallet, with what will be left in it ("from Cash ₱1,390 left"); tapping it lists the wallets. Move shows both wallets with a swap button between them. Amounts go up to ₱9,999,999.99. Enter saves. Esc closes an open wallet list first, then the window. Every entry can be edited or deleted later.

**The amount can be a sum.** × and ÷ go first, and a percent after + or − is a share of the total so far. **Examples:** 200 + 10% = ₱220, 2 + 3 × 4 = ₱14. Dividing by 0, ₱0, a total below zero or one over ₱9,999,999.99 can't be saved.

**Wallets:** Pay from and Put it in list spending wallets. From and To list every wallet, so cash savings can go straight to a bank savings wallet without touching the daily budget. Above each wallet is what it will have after the entry ("₱780 left", "Short by ₱100"). Wallets show the color and design picked in Customize, and balances hidden on Home stay hidden here.

**Categories:** Fare, Food, Load, School, Shopping, Health, Gifts, Fun and Other, plus the student's own (for example "Milk tea"). The most used come first; the rest are under More.

**Money in has a source:** Allowance, Scholarship, Salary / sideline, Gift or Other. Only the allowance answers "Did your baon arrive?" and starts a new category-limits cycle.

**Make it last until** (any money in except the allowance): spreads a big amount to a date. **Example:** ₱3,000 scholarship on Nov 10, lasting until Dec 14 (35 days), next allowance Nov 15. Nov 15 to Dec 14 is 30 of those days, so ₱2,571 is held back now and released a share at a time.

**Taking out more than a wallet holds** offers two choices:

- **"Add the missing ₱100 as money in, then save"**: logs both, so the wallet ends at exactly ₱0. One Undo removes both.
- **"Save anyway"**: the wallet goes below ₱0, and Home says how much more was spent than there was.

**Code:** `src/add/QuickAdd.tsx`, `src/add/EntryForm.tsx` (the layout, shared with Add to Plan), `src/add/keypad.ts` (the calculator), `src/add/WalletPicker.tsx`, `src/ledger/ledger.ts`

### Split the bill

**Use case:** Bea pays ₱600 for a group-project lunch for herself, Mia and Carlo, and wants her friends' shares tracked until they pay her back.

**How it works:** in Add → Expense (new entries only), turn on **Split the bill** and type the friends' names, separated by commas. The bill is split equally:

- **Bea's share** is saved as the expense (it counts as spending and toward category limits).
- **Each friend's share** is saved as a **Lent** utang from the same wallet, with the note "Split: Food" (or Bea's note). It shows on Plan → Utang as "Owed to you" until they pay back.
- All the entries are saved together; if one fails, none stay. One Undo removes them all.
- Leftover centavos go to Bea's share, so the parts always add up to the bill. Up to 10 friends; repeated names count once.

**Example:** ₱600 with Mia, Carlo → Bea's expense ₱200, Mia lent ₱200, Carlo lent ₱200. The wallet goes down ₱600. ₱100 with two friends → ₱33.34 for Bea, ₱33.33 each.

**Code:** `src/add/split.ts`, `src/add/QuickAdd.tsx`

---

## History

**Use case:** Jay wants to know where his money went this week, and find that ₱250 he can't remember.

**How it works:**

- **Search** the entries' text: note, category and wallet (Home's search box on desktop opens History with the results).
- **Show:** All · Today · Yesterday · This week · This month, plus a category dropdown. The total and "By category" follow the filter.
- **List or Charts:** day cards, or spent per day and spending by category.
- Tap any entry to **edit or delete** it. A "Balance adjusted" entry (from Match my balance) opens a small dialog with Delete instead; to change it, match the balance again.
- **Share:** a story-size "receipt" of today's, this week's or this month's spending: the total, then what was bought, grouped ("Jeep ×5"), biggest first. It shows notes and amounts, so Baon says so before sharing.

**Code:** `src/history/History.tsx`, `src/history/history.ts`, `src/history/shareSpending.ts`

---

## Plan

Plan answers one question: **what do I need to pay before my next baon, and is that money ready?**

- **Before your next baon:** the total to pay before the next allowance, how much of it is ready, and one button that sets the rest aside. It also says what the daily budget becomes. If the free money can't cover it, the card says how much is short. The daily budget is the same number as Home's.
- **Coming up:** bills, school expenses and utang you owe in one list by due date, with a "Next baon" line between what's due before and after it. An utang with no due date says "Anytime" and comes last. "Paid · 2" switches to what was paid, where Undo moves one back.
- **Add** opens one window for a Bill, School expense, Utang, Goal or Limit. Tapping any record's name opens the same window to change or delete it. It's laid out like Add: the amount first with its wallet under it, and the same calculator.

**Code:** `src/plan/Plan.tsx`, `src/plan/planMath.ts` (the sums), `src/plan/AddToPlan.tsx`

### Bills and school expenses

**Use case:** Kim's org fee of ₱300 is due in two weeks. She wants that money kept aside so she doesn't spend it on snacks.

**How it works:** Not set aside → **Set aside** → Paid.

- Only the money **set aside** is subtracted from "Safe to spend". It stays in the wallet.
- An item can be **partly set aside**: with ₱200 free, a ₱300 item gets ₱200, and the list says "₱200 of it is ready". Only free money can be set aside, soonest due first.
- **Paid** opens a pop-up with the amount and the wallet, laid out like Add. It creates the expense and uses up what was set aside in one step, so it's never counted twice. The part that was set aside doesn't count as that day's spending, so paying a planned bill doesn't make Home say "over". **Example:** ₱200 of a ₱300 fee was set aside → paying it counts as ₱100 spent today. History still shows the full ₱300.
- The **wallet** picked for an item is only the one **Paid** starts with. Saving the item doesn't move money or change the daily budget. Older items, or ones whose wallet was removed, start with the wallet used last.
- An item that isn't fully set aside can still be marked paid: tap its name, then "Already paid".
- **Repeats (bills):** Once, Weekly or Monthly, each saying what it means for the date picked ("Every Fri", "Every 8th"), for things like a load promo, a subscription or dorm rent. Paying a repeating bill adds the next one with the next due date and **₱0 set aside**, and the toast says when it's due. Undo removes the payment and the next one. Monthly bills keep the day of the month, or the month's last day when it's shorter (Jan 31 → Feb 28).
- Items due within 3 days (or overdue) show on Home under **Heads up**.

**Code:** `src/plan/school.ts`, `src/plan/ComingUp.tsx`, `src/plan/PayableForm.tsx`, `src/plan/PayDialog.tsx`

### Savings goals

**Use case:** Paolo is saving ₱20,000 for a laptop by March 1 and wants to know how much to put away each week.

**How it works:** Add → Goal asks what it's for, how much, (optionally) by when, and which Savings wallet it fills: one that has no goal yet, or a new one. The goal is stored on the wallet, so it syncs, and the progress is the wallet's real balance: Add → Move into the Savings wallet moves money toward it, a Move out of it moves it back. Each goal shows its percentage; tap it to see the money.

| Situation | Goal says |
|---|---|
| With a date | "₱1,334 a week" |
| No date | "₱15,000 to go" |
| Reached | "Goal reached" |
| The date passed | "Date passed" |

**Weekly amount** = what's left ÷ weeks left (days ÷ 7, rounded up, at least 1), rounded **up** to whole pesos so it's always enough. **Example:** ₱15,000 left, 10 weeks → ₱1,500 a week.

Deleting a goal keeps the wallet and its money.

**Code:** `src/plan/goals.ts`, `src/plan/SavingsGoals.tsx`, `src/plan/GoalForm.tsx`

### Utang

**Use case:** Leo borrows ₱200 from a classmate and lends ₱100 to another.

**How it works:** worked out from entries only. "I owe" puts the money **into** the wallet picked; "Owes me" takes it **from** that wallet, with a warning if it's short.

| Entry | Wallet | Budget |
|---|---|---|
| Borrowed | + | What's still owed is held back until it's paid back |
| Paid back | − | Releases that much of the hold; not spending |
| Lent | − | Not spending; not counted until it comes back |
| Got paid back | + | Counted again |

Plan draws both sides on a seesaw: the heavier one goes down. Tapping a side prints its receipt with every record. With no utang, both sides are dashed outlines, and tapping one adds an utang on that side. Part payments add up. What you owe is always ready in "Coming up", because it's held back. An utang with payments can't be deleted until its payments are deleted.

**Example:** Leo borrows ₱200 → his wallet goes up ₱200, but ₱200 is held back, so his daily budget doesn't change. He pays back ₱50 → the hold drops to ₱150.

**Code:** `src/ledger/utang.ts`, `src/plan/UtangScale.tsx`, `src/plan/UtangForm.tsx`, `src/plan/UtangArt.tsx` (the drawings)

### Class days and breaks

**Use case:** Mia has no classes on Wednesdays, and sembreak is coming.

**How it works:** the button beside "Add" shows the class days and opens a pop-up. Su–Sa toggles pick the class days. "Count only class days" makes the daily budget count only those days. **On a break** (suspension, holiday, sembreak) every day gets a budget and the streak is paused. A break can start today or later. Once it started, only its last day can change, so days that already passed keep their streak.

**Code:** `src/plan/ClassDays.tsx`, `src/budget/allowance.ts`

### Category limits

**Use case:** Noel wants to keep milk tea under ₱200 until his next baon.

**How it works:** a cap per category for one allowance cycle. The cycle starts on the day the latest allowance came in, so a late baon starts the cycle late too. Before the first allowance entry, everything logged so far counts. A paid bill counts with its full amount.

| Spent of the limit | Bar |
|---|---|
| Under 80% | Blue |
| 80% or more | Orange |
| 100% or more | Red, and "₱20 over" past the limit |

A limit is a reminder, never a block. Students can add their own categories here (Add → Limit → More). "Other" can't get a limit, because it's a mix.

**Code:** `src/plan/limits.ts`, `src/plan/CategoryLimits.tsx`, `src/plan/LimitForm.tsx`

---

## Me, backup and sync

### Me

**Use case:** Olive changed schools and wants to update her profile and allowance.

**How it works:** a profile card (photo, name, streak, level · school, device mode, Sign out or Lock), the dark "Your baon" card (amount, how often, next allowance, class days, Edit), and Wallets as colored cards (total, Move money, Add wallet; tap a card to rename, remove or match its balance). Then the tabs: Profile (display name; Email, read-only, the one the account signs in with, so students use it on their other devices; school, Senior high / College), Security (device mode, storage, remove from this device, delete account in red), Backup and Preferences (theme, install). Phones end with a Help & privacy link, since they have no sidebar.

**Code:** `src/me/Me.tsx`, `src/me/MeDialogs.tsx` (the allowance pop-up)

### Wallet cards

**Use case:** Bea keeps money in Cash, GCash, MariBank and a BPI savings account, and wants to tell them apart at a glance.

**How it works:**

- **Add wallet** (Home's + above the closed wallet, "Add wallet" under the open one, or Me → +), in 3 steps: what it's for (Spending or Savings), how much is in it (the calculator from Add; ₱0 is fine), and its name, yearly interest, kind (Bank or E-wallet) and color under a live card. Going back keeps everything. Typing the name detects Philippine banks and e-wallets (GCash, Maya, GoTyme, MariBank, SeaBank, BPI, BDO, Metrobank, Landbank, UnionBank and more), in any capitals or spacing ("GcaSH", "G Cash"), for its kind and its color; Me also shows a badge ("BPI", "G"). No logos. The kind is where Home lists it: a tap on Bank or E-wallet is kept whatever the name, and a name Baon doesn't know needs one. Renaming a wallet to another bank or e-wallet Baon knows lets the name decide again; to a name Baon doesn't know, it stays in its group. "Other" holds only Cash savings and wallets from before the kind was asked.
- **Edit wallet** (tap a card on Me, or the pencil on Home): the card with its real balance, name and interest, "What is it for?", and a red bin. Typing a number replaces the balance, + and − add to it (a hidden balance, or one below ₱0, is typed whole). Phones show either the keys or the fields. The bin asks first; a wallet with money in it offers Move money, from that wallet, instead. Its color is changed in Home's Customize.
- **Spending or Savings:** the first thing the student picks. A Savings wallet is their ipon: never counted as spendable. Money goes in and out with Add → Move. The type can change only while that's safe: not on Cash or the first Savings, and not once the wallet has entries or a goal. Then the choice is shown but off, with the reason.
- **No doubles:** a name that differs only in spaces, dashes or capitals ("Mari Bank" next to "MariBank") is blocked. A new name for a bank the student already has ("MariBank Savings") asks "You already have MariBank (₱1,000). Is this a different account?" with Add anyway / Cancel, so a real second account still works.
- **Card color:** Auto follows the name (so renaming re-detects); a name Baon doesn't know is charcoal (the first Savings is pink, Cash green). Picking one of 8 colors, or mixing one with Custom, while adding it or later in Home's Customize, stores it on the wallet. Card text is white or dark, whichever reads better.
- **Where:** Me shows full cards; Home has its own wallet (see Wallet). Wallets made before cards look detected right away (nothing to migrate). Cash and **Cash savings** (the savings wallet every account starts with: money kept at home) can't be removed; other wallets can once their balance is ₱0. Accounts made before 2026-12-30 called it "Savings"; Baon renames it to "Cash savings" when the account opens, but only while it still has that exact name.

**Code:** `src/ui/brand.ts` (`detectBrand`, `walletGroup`, `walletStyle`), `src/ui/WalletCard.tsx`, `src/home/AddWallet.tsx`, `src/home/EditWallet.tsx`, `src/home/LiveCard.tsx` (their card), `src/home/walletForm.ts`, `src/ledger/ledger.ts` (`typeLock`)

### Match my balance, interest rate and interest earned

**Use case:** Nina's MariBank app shows ₱1,250.37, but Baon says ₱1,248.10. The bank paid interest and Baon can't see that. Banks credit interest daily and change rates by balance tier, so the balance only changes when Nina matches it; an optional rate gives a rough estimate.

**How it works:**

- **Match my balance** (Me, or the pencil on Home → any wallet but Cash → tap its card): type what the app shows and save. Baon saves the difference as one entry: +₱2.27 here, or a minus for a fee. It isn't spending or money in, so charts, limits, Ipon cast and the streak ignore it; only the wallet's balance (and, for a spending wallet, Safe to spend) changes. Undo works. Not offered on Cash (a difference there is usually an expense that should be logged).
- **Why is it higher?** When the balance went up, saving asks **Interest** or **Not logged** first. Interest entries show as "Interest" in History and the CSV, and the wallet card shows **"₱48 interest this year"** (Manila calendar year). Older adjustments count as not logged.
- **Interest rate (optional)** on every wallet but Cash, up to 20% a year. The card shows **"≈ ₱25/mo at 3.75% · estimate"**. Formula, after the 20% tax on deposit interest (same for banks and e-wallet savings): balance × rate ÷ 100 × 0.8, ÷ 12 a month, rounded to the centavo. **It never changes the balance**: adding a guess every day would drift from the bank (tiers, daily compounding, tax rounding).
- **Too much interest?** If an Interest match is more than a whole year's worth on that balance (at the wallet's rate, or 5% without one), Baon asks: "That's more interest than ₱100 earns in a whole year. Was some of it money that wasn't logged?" → **Yes, some was** (switches to Not logged) or **No, all interest**.
- There's no separate "Log interest" button on purpose: Match my balance, with the real number from the bank app, is the only way interest gets in.

**Example:** MariBank at 3.75% with ₱10,000 → card "≈ ₱25/mo at 3.75% · estimate". The app later shows ₱10,024.60 → Match my balance → Interest → "₱24.60 interest this year". Matching ₱95.39 up to ₱100 as Interest asks first (a year at 3.75% is only ≈ ₱2.86).

**Code:** `src/home/EditWallet.tsx`, `src/ledger/ledger.ts` (`balanceFix`, `adjust-up` with `reason: 'interest'`, `interestEarned`), `src/add/AdjustmentDialog.tsx`

### Help & privacy

**Use case:** Rhea wants to know who can see her records, and why her streak didn't break when she went over.

**How it works:** "Your privacy, in plain words" (what's scrambled, what Baon receives, backups, what it can't protect; RA 10173), the three policies, a "Still stuck?" email card, and common questions. Topic chips (All, Budget, Streak, Money, Phone & backup) filter the questions; one answer is open at a time. On desktop the questions sit in two columns with topic tags.

**Code:** `src/help/Help.tsx`, `src/legal/`

### Sync

**Use case:** Paolo logs on his phone and checks on his laptop.

**How it works:** automatic for every signed-in account, with no switch and no code. It runs when Baon opens, when the student comes back to it, when the internet returns, 2 seconds after any change, and every 5 minutes while Baon is on screen. Records are scrambled before they leave the device. Details are in [Architecture](architecture.md#main-ideas).

**Code:** `src/sync/`

### Backup

**Use case:** Queenie wants a copy of her records she controls herself.

**How it works:** a backup is an encrypted file the student saves. Only their recovery code opens it, and Baon never uploads it. "Lost it? Make a new code" makes a new code; older backups still need the old one.

**Spreadsheet (CSV):** Me → Backup → "Download as a spreadsheet" saves every entry as `baon-entries-<date>.csv` for Excel, Google Sheets or Numbers. Columns: Date, Time (Manila), Type, Category, Wallet, To wallet, Amount (₱), Person, Note. Unlike a backup it is **not scrambled and can't be restored**, and the app says so. A note that starts with `=`, `+`, `-` or `@` gets a leading apostrophe, so a spreadsheet shows it as text instead of running it as a formula.

**Code:** `src/backup/` (`csv.ts` for the spreadsheet)

### Offline and install

**Use case:** Rico has no load on the way to school but still wants to log his fare.

**How it works:** after the first sign-in, every screen works offline. The service worker saves all the app's files on the first visit, including pages that download only when first opened. If a new version was deployed while Baon was open and a page's old file is gone, Baon reloads once to get the new version (`src/loadPage.ts`). Entries made offline sync when the internet is back. Install: Android (Chrome) menu ⋮ → Install app; iPhone (Safari) Share → Add to Home Screen; on a computer, the install icon in the address bar.

To test offline locally, use `npm run build` then `npm run preview` (`http://localhost:4173`). The dev server (`npm run dev`) has the service worker turned off.

**Code:** `vite.config.ts` (VitePWA), `src/install.ts`
