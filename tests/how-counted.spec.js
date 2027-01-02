// @ts-check
/*
 * how-counted.spec.js · Home's "How it's counted" pop-up and "Spent per day" card in the browser, with a
 * fake Neon (tests/fake-neon.js). The clock stands still on a Monday, so the numbers are the same whatever
 * the real date is; moving it to Tuesday gives a past day with the budget the app really saved that day.
 * Setup's allowance comes on Sunday: 6 days on Monday, 5 on Tuesday. The sums: src/home/howCounted.test.ts.
 */
import { test, expect } from '@playwright/test';
import { fakeNeon } from './fake-neon.js';
import { addExpense, addToPlan, amountsIn, live, setUp, settled, walletOf } from './steps.js';

const SUNDAY = '2026-11-15', MONDAY = '2026-11-16', TUESDAY = '2026-11-17';
const clockOn = (page, day) => page.clock.setFixedTime(new Date(`${day}T12:00:00+08:00`));
test.beforeEach(({ page }) => clockOn(page, MONDAY));

const todayCard = (page) => page.getByRole('region', { name: 'Today', exact: true });
const howButton = (page) => todayCard(page).getByRole('button', { name: 'How it’s counted', exact: true });
const howWindow = (page) => page.getByRole('dialog', { name: 'How it’s counted', exact: true });
const spentCard = (page) => page.getByRole('region', { name: 'Spent per day', exact: true });
const spentDays = (page) => spentCard(page).getByRole('group', { name: 'Last 7 days', exact: true }).getByRole('button');

/** Opens the pop-up and waits until it stops moving. */
async function openHow(page) {
  await howButton(page).click();
  await expect(howWindow(page)).toBeVisible();
  await settled(howWindow(page));
  return howWindow(page);
}

/** On Plan: sets money aside for a school expense, ending on Home (by a fresh load, unless `goHome` does it another way). */
async function holdBack(page, title, pesos, goHome = () => page.goto('/')) {
  await page.goto('/plan');
  await addToPlan(page, 'School', { 'What for?': title, Amount: pesos }); // due before the next baon, so "Set aside now" is on
  await goHome();
}

/** The big number and the word after it: "₱34 over" → ['34', 'over']. */
const headline = async (region) => /₱\s*([\d,.]*\d)\s*(left|over|spent|planned)/.exec((await region.textContent()) ?? '')?.slice(1);

/** The days in the pop-up: one row of at most 5 buttons, today first, one of them open. */
const daysIn = (dialog) => dialog.getByRole('group', { name: 'Next days', exact: true }).getByRole('button');

/** What a screen reader says for each day: "Today, Thu 31: ₱128", "Fri 1: ₱228". */
const dayNames = (dialog) => daysIn(dialog).evaluateAll((days) => days.map((day) => day.getAttribute('aria-label')));

/** How the row of days sits on the screen. `cut`: days whose text sticks out or wraps; `sideways`: the row, the pop-up or the page is wider than its space. */
const rowOf = (dialog) => daysIn(dialog).evaluateAll((days) => {
  const box = (e) => e.getBoundingClientRect();
  const spaces = [document.documentElement];
  for (let e = days[0].parentElement; e && spaces.at(-1)?.tagName !== 'DIALOG'; e = e.parentElement) spaces.push(e);
  return {
    lines: new Set(days.map((day) => Math.round(box(day).top))).size,
    cut: days.filter((day) => {
      const texts = document.createTreeWalker(day, NodeFilter.SHOW_TEXT), range = document.createRange();
      while (texts.nextNode()) {
        range.selectNodeContents(texts.currentNode);
        const text = box(range);
        if (range.getClientRects().length > 1 || text.left < box(day).left - 0.5 || text.right > box(day).right + 0.5) return true;
      }
      return false;
    }).map((day) => day.textContent),
    sideways: spaces.some((e) => e.scrollWidth > e.clientWidth + 1),
  };
});

/** Texts that stick out of any box they are in, so they are cut off or drawn over something else. */
const cutOff = (region) => region.evaluate((el) => {
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const out = [];
  while (texts.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(texts.currentNode);
    const text = range.getBoundingClientRect();
    const boxes = [];
    for (let e = texts.currentNode.parentElement; e && el.contains(e); e = e.parentElement) boxes.push(e.getBoundingClientRect());
    if (boxes.some((box) => box.width === 1)) continue; // only for screen readers
    if (boxes.some((box) => text.left < box.left - 0.5 || text.right > box.right + 0.5)) out.push(texts.currentNode.textContent);
  }
  return out;
});

for (const [width, height] of [[390, 844], [1280, 800]]) {
  test(`${width}px: the button opens one pop-up; Esc, X and a click outside close it and give focus back`, async ({ page, context }) => {
    await setUp(page, context);
    await page.setViewportSize({ width, height });
    const url = page.url();
    const ways = {
      Esc: () => page.keyboard.press('Escape'),
      X: () => howWindow(page).getByRole('button', { name: 'Close', exact: true }).click(),
      'a click outside': () => page.mouse.click(8, 8),
    };
    for (const [way, close] of Object.entries(ways)) {
      await test.step(way, async () => {
        const dialog = await openHow(page);
        await expect(dialog).toBeFocused(); // not the X
        await expect(page.getByRole('dialog')).toHaveCount(1);
        await dialog.getByRole('heading', { name: 'How it’s counted' }).click(); // a click inside keeps it open
        await expect(dialog).toBeVisible();
        await close();
        await expect(dialog).toBeHidden();
        await expect(howButton(page)).toBeFocused();
        expect(page.url()).toBe(url);
        // The old strip and the way to the old page are gone.
        await expect(todayCard(page).getByText(/spendable/)).toHaveCount(0);
        for (const name of ['Details', 'How it’s counted']) await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0);
      });
    }
  });
}

test('a drag across the pop-up’s edge, either way, keeps it open', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 1280, height: 800 });
  const dialog = await openHow(page);
  await dialog.getByRole('heading', { name: 'How it’s counted' }).hover();
  await page.mouse.down(); // like selecting text
  await page.mouse.move(8, 8, { steps: 5 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.down(); // and back in
  await dialog.getByRole('heading', { name: 'How it’s counted' }).hover();
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(8, 8); // a plain click there still closes it
  await expect(dialog).toBeHidden();
});

test('the second tap of a double tap, landing outside the new pop-up, keeps it open', async ({ page, context }) => {
  await setUp(page, context);
  // Both taps are made inside the page: sent from the test, a slow machine could make the second one too late to count as a double tap.
  await howButton(page).evaluate(async (button) => {
    button.click();
    while (!document.querySelector('dialog[open]')) await new Promise(requestAnimationFrame);
    for (const type of ['pointerdown', 'pointerup', 'click']) document.querySelector('dialog[open]')?.dispatchEvent(new PointerEvent(type, { bubbles: true }));
  });
  await expect(howWindow(page)).toBeVisible();
  await settled(howWindow(page));
  await page.mouse.click(8, 8); // later, a tap outside closes it
  await expect(howWindow(page)).toBeHidden();
});

test('a day without class: the Today card and the pop-up agree, and spending is never over', async ({ page, context }) => {
  await clockOn(page, SUNDAY);
  await setUp(page, context, { classDays: true }); // ₱1,000 for the 6 class days after today
  for (const [spend, number] of [[0, ['0', 'planned']], [50, ['50', 'spent']]]) {
    if (spend) await addExpense(page, spend, 'Food', 'Lunch test');
    await expect.poll(() => headline(todayCard(page))).toEqual(number);
    const dialog = await openHow(page);
    expect(await headline(dialog)).toEqual(number);
    await expect(dialog.getByText('No class today', { exact: true })).toBeVisible();
    const today = daysIn(dialog).first(); // open, but without an amount
    await expect(today).toHaveAccessibleName('Today, Sun 15: No class');
    await expect(today).toHaveAttribute('aria-pressed', 'true');
    await expect(today).toHaveText(/^Today\s*No class$/);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  await expect(spentCard(page).getByText('of ₱158 a day', { exact: true })).toBeVisible(); // ₱950 for those 6 days
  await expect(spentDays(page).last()).toHaveAccessibleName('Today: ₱50');
});

test('a day without class right before the allowance has no daily budget to name', async ({ page, context }) => {
  await clockOn(page, SUNDAY);
  await setUp(page, context, { classDays: true, next: MONDAY });
  await addExpense(page, 70, 'Food', 'Lunch test');
  await expect(spentCard(page).getByText('₱10', { exact: true })).toBeVisible(); // ₱70 in 7 days
  await expect(spentCard(page).getByText('a day', { exact: true })).toBeVisible(); // not "of ₱0 a day"
});

test('the days left: today first and open; opening another day closes it, by mouse and by keyboard', async ({ page, context }) => {
  await clockOn(page, '2026-12-31'); // a Thursday
  await setUp(page, context, { classDays: true, next: '2027-01-05', cash: '912' }); // ₱228 for 4 class days
  await addExpense(page, 100, 'Food', 'Lunch test');
  await expect.poll(() => headline(todayCard(page))).toEqual(['128', 'left']);
  await howButton(page).press('Enter');
  const dialog = howWindow(page);
  /** The whole row, with `open` as the only open day: [what a screen reader says, pressed, what the eye sees]. */
  const shows = (open) => expect.poll(() => daysIn(dialog).evaluateAll((days) => days.map((day) => [day.getAttribute('aria-label'), day.getAttribute('aria-pressed'), day.innerText.replace(/\s+/g, ' ').trim()])))
    .toEqual([['Today, Thu 31: ₱128', 'Today ₱128', 'Thu 31'], ['Fri 1: ₱228', 'Fri ₱228', 'Fri 1'], ['Sat 2: ₱228', 'Sat ₱228', 'Sat 2'], ['Sun 3: No class', 'Sun No class', 'Sun 3'], ['Mon 4: ₱228', 'Mon ₱228', 'Mon 4']]
      .map(([label, wide, narrow], i) => [label, String(i === open), i === open ? wide : narrow]));
  await shows(0);

  // By keyboard: past X, Spending wallets and Held back, then one stop for each day.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await expect(daysIn(dialog).first()).toBeFocused();
  await page.keyboard.press('Tab');
  await shows(0); // reaching a day doesn't open it
  await page.keyboard.press('Enter');
  await shows(1);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await shows(2);

  // By mouse or finger. The second time, the day is already open: nothing changes.
  for (const day of [3, 3, 0]) {
    await daysIn(dialog).nth(day).click();
    await shows(day);
  }
});

// The allowance stays on Jan 5 and the clock moves closer to it: 7 days left, 6, 5 and 1.
for (const [width, height] of [[320, 700], [390, 844], [1280, 800]]) {
  test(`${width}px: at most 5 days, from today on, in one row with every amount in full`, async ({ page, context }) => {
    test.slow(); // four days, each with fresh page loads
    await page.setViewportSize({ width, height });
    await clockOn(page, '2026-12-29');
    await setUp(page, context, { next: '2027-01-05', cash: '56290' }); // ₱11,258 a day when 5 days are left
    for (const [today, ...days] of [
      ['2026-12-29', 'Today, Tue 29', 'Wed 30', 'Thu 31', 'Fri 1', 'Sat 2'],
      ['2026-12-30', 'Today, Wed 30', 'Thu 31', 'Fri 1', 'Sat 2', 'Sun 3'], // the next day: one gone, one added
      ['2026-12-31', 'Today, Thu 31', 'Fri 1', 'Sat 2', 'Sun 3', 'Mon 4'],
      ['2027-01-04', 'Today, Mon 4'],
    ]) {
      await test.step(days[0], async () => {
        await clockOn(page, today);
        await page.goto('/');
        if (today === '2026-12-31') await addExpense(page, '0.50', 'Food', 'Candy test');
        const dialog = await openHow(page);
        await expect.poll(async () => (await dayNames(dialog)).map((name) => name?.split(':')[0])).toEqual(days);
        if (today === '2026-12-31') {
          await expect(daysIn(dialog).first()).toHaveAccessibleName('Today, Thu 31: ₱11,257.50');
          await expect(daysIn(dialog).first()).toContainText('₱11,257.50');
        }
        for (const day of [daysIn(dialog).last(), daysIn(dialog).first()]) {
          await expect.poll(() => rowOf(dialog)).toEqual({ lines: 1, cut: [], sideways: false });
          await day.click();
          await expect(day).toHaveAttribute('aria-pressed', 'true');
        }
        await expect.poll(() => rowOf(dialog)).toEqual({ lines: 1, cut: [], sideways: false });
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
      });
    }
  });
}

test('Spending wallets and Held back open one at a time', async ({ page, context }) => {
  await setUp(page, context);
  await holdBack(page, 'Lab fee', '50');
  const dialog = await openHow(page);
  const wallets = dialog.getByRole('button', { name: /^Spending wallets/ });
  const held = dialog.getByRole('button', { name: /^Held back/ });
  const savings = dialog.getByText('Not counted', { exact: true });
  const labFee = dialog.getByText('Lab fee', { exact: true });
  /** Which rows are open, and that only their lines show. */
  const shows = async (walletsOpen, heldOpen) => {
    await expect(wallets).toHaveAttribute('aria-expanded', String(walletsOpen));
    await expect(held).toHaveAttribute('aria-expanded', String(heldOpen));
    await expect(savings).toBeVisible({ visible: walletsOpen });
    await expect(labFee).toBeVisible({ visible: heldOpen });
  };
  await expect(wallets).toContainText('₱1,000');
  await expect(held).toContainText(/−\s?₱50/);
  await expect(dialog.getByText('₱950', { exact: true })).toBeVisible(); // ready to spend
  await shows(false, false);
  await wallets.click();
  await shows(true, false);
  await held.click();
  await shows(false, true);
  await held.click();
  await shows(false, false);
});

test('with nothing held back, Held back shows ₱0 and doesn’t open', async ({ page, context }) => {
  await setUp(page, context);
  const held = (await openHow(page)).getByRole('button', { name: /^Held back/ });
  await expect(held).toContainText('₱0');
  await expect(held).toHaveAttribute('aria-disabled', 'true');
  await held.click({ force: true });
  await expect(held).not.toHaveAttribute('aria-expanded', 'true');
});

test('Held back closes when its last item goes away while the pop-up is open', async ({ page, context }) => {
  // The message with Undo leaves after 5 seconds: a minute instead, so a slow machine still finds it.
  await page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = (run, ms, ...args) => real(run, ms === 5000 ? 60_000 : ms, ...args);
  });
  await setUp(page, context);
  await holdBack(page, 'Lab fee', '50', () => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click()); // a fresh load would drop the message
  const dialog = await openHow(page);
  const held = dialog.getByRole('button', { name: /^Held back/ });
  await held.click();
  await expect(dialog.getByText('Lab fee', { exact: true })).toBeVisible();
  // Undo is behind the pop-up, so only a script can press it: it stands in for a change synced from another device.
  await page.getByText('Undo', { exact: true }).evaluate((undo) => undo.click());
  await expect(held).toContainText('₱0');
  await expect(held).toHaveAttribute('aria-expanded', 'false');
  await expect(dialog.locator(`#${await held.getAttribute('aria-controls')}`)).toBeHidden(); // no empty space left open
});

test('the note about too much held back opens the pop-up too', async ({ page, context }) => {
  // ₱50 set aside out of ₱100, then ₱70 logged for yesterday: ₱30 left. (Plan never sets aside more than there is.)
  await setUp(page, context, { cash: '100' });
  await holdBack(page, 'Lab fee', '50');
  await addExpense(page, 70, 'Food', 'Lunch test', SUNDAY);
  const icon = todayCard(page).getByRole('button', { name: '1 note for today', exact: true });
  const seeWhy = todayCard(page).getByRole('button', { name: 'See why', exact: true });
  for (const open of [() => seeWhy.click(), () => seeWhy.press('Enter')]) {
    await icon.click();
    await expect(todayCard(page).getByRole('listitem')).toHaveText('₱20 shortfor plans · See why');
    await open();
    await expect(howWindow(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(howWindow(page)).toBeHidden();
    await expect(seeWhy).toHaveCount(0); // the list closed too
    await expect(icon).toBeFocused();
  }
});

test('the pop-up has the Today card’s number, before and after an expense and when over', async ({ page, context }) => {
  await setUp(page, context); // ₱1,000 for 6 days: ₱166 a day
  for (const { expense, number, spent, today, after } of [
    { expense: 0, number: ['166', 'left'], spent: '₱0 spent of ₱166', today: '₱166', after: '₱166' },
    { expense: 50, number: ['116', 'left'], spent: '₱50 spent of ₱166', today: '₱116', after: '₱166' },
    { expense: 150, number: ['34', 'over'], spent: '₱200 spent of ₱166', today: '₱0', after: '₱160' }, // ₱800 for the other 5 days
  ]) {
    await test.step(spent, async () => {
      if (expense) await addExpense(page, expense, 'Food', 'Lunch test');
      await expect.poll(() => headline(todayCard(page))).toEqual(number);
      const dialog = await openHow(page);
      expect(await headline(dialog)).toEqual(number);
      await expect(dialog).toContainText(`${number[1]} today`);
      await expect(dialog.getByText(spent, { exact: true })).toBeVisible();
      expect(await dayNames(dialog)).toEqual([`Today, Mon 16: ${today}`, ...['Tue 17', 'Wed 18', 'Thu 19', 'Fri 20'].map((day) => `${day}: ${after}`)]);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
  }
});

test('hidden balances leave no amount in the pop-up', async ({ page, context }) => {
  await setUp(page, context);
  await holdBack(page, 'Lab fee', '50');
  await live(walletOf(page), 'button', 'Hide balances').click();
  await expect(todayCard(page)).toContainText('••••');
  const dialog = await openHow(page);
  await expect(dialog).toContainText('••••');
  expect(await amountsIn(dialog)).toEqual([]);
  for (const row of [/^Spending wallets/, /^Held back/]) {
    await dialog.getByRole('button', { name: row }).click();
    await expect(dialog.getByRole('button', { name: row })).toHaveAttribute('aria-expanded', 'true');
    expect(await amountsIn(dialog)).toEqual([]);
  }
  expect(await dayNames(dialog)).toEqual(['Today, Mon 16', 'Tue 17', 'Wed 18', 'Thu 19', 'Fri 20'].map((day) => `${day}: ₱ ••••`));
  await daysIn(dialog).nth(1).click();
  await expect(daysIn(dialog).nth(1)).toHaveText(/^Tue\s*₱ ••••$/);
  expect(await amountsIn(dialog)).toEqual([]);
});

test('Spent per day with no spending yet shows ₱0 and “Nothing yet”', async ({ page, context }) => {
  await setUp(page, context);
  await expect(spentCard(page).getByText('₱0', { exact: true })).toBeVisible();
  await expect(spentCard(page).getByText('Nothing yet', { exact: true })).toBeVisible();
  await expect(spentDays(page)).toHaveCount(7);
});

test('₱12,500.75 is never shortened or cut off', async ({ page, context }) => {
  await setUp(page, context, { cash: '20000' }); // ₱3,333 a day
  await addExpense(page, 12500.75, 'School', 'Laptop test');
  for (const [width, height] of [[320, 700], [390, 844], [1280, 800]]) {
    await test.step(`${width}px`, async () => {
      await page.setViewportSize({ width, height });
      await spentDays(page).last().hover();
      await expect(spentCard(page).getByText('₱12,500.75', { exact: true })).toBeVisible();
      await expect(spentCard(page).getByText('₱9,167.75 over', { exact: true })).toBeVisible();
      expect(await cutOff(spentCard(page))).toEqual([]);

      const dialog = await openHow(page);
      expect(await headline(dialog)).toEqual(['9,167.75', 'over']);
      await expect(dialog.getByText('₱12,500.75 spent of ₱3,333', { exact: true })).toBeVisible();
      await dialog.getByRole('button', { name: /^Spending wallets/ }).click();
      await settled(dialog);
      expect(await cutOff(dialog)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }
});

test('Spent per day: picking a day shows it, and only a day over its own budget is dark', async ({ page, context }) => {
  await setUp(page, context);
  await addExpense(page, 300, 'Food', 'Sunday test', SUNDAY); // before the app was opened: no saved budget
  await addExpense(page, 200, 'Food', 'Monday test'); // ₱700 for 6 days: ₱116 a day, ₱84 over
  await clockOn(page, TUESDAY);
  await page.goto('/');
  await addExpense(page, 50, 'Food', 'Tuesday test'); // ₱500 for 5 days: ₱100 a day

  const card = spentCard(page);
  const day = (name) => spentDays(page).and(page.getByRole('button', { name, exact: true }));
  const shows = async (amount, caption) => {
    await expect(card.getByText(amount, { exact: true })).toBeVisible();
    await expect(card.getByText(caption, { exact: true })).toBeVisible();
  };
  const average = () => shows('₱79', 'of ₱100 a day'); // ₱550 in 7 days, to the nearest peso
  const sunday = 'Sunday: ₱300', monday = 'Monday: ₱200, ₱84 over budget', today = 'Today: ₱50 of ₱100';

  await average();
  await day(monday).hover();
  await shows('₱200', '₱84 over');
  await page.mouse.move(0, 0);
  await average();
  await day(sunday).focus();
  await shows('₱300', 'Sunday');
  await day(sunday).blur();
  await average();
  await day(today).click();
  await shows('₱50', 'Today');
  await card.getByRole('heading', { name: 'Spent per day' }).click();
  await average();

  /** The days with a bar in this color token. */
  const painted = (token) => spentDays(page).evaluateAll((days, name) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.background = `var(${name})`;
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return days.filter((d) => [...d.querySelectorAll('*')].some((e) => getComputedStyle(e).backgroundColor === color)).map((d) => d.getAttribute('aria-label'));
  }, token);
  expect(await painted('--color-ink')).toEqual([monday]);
  expect(await painted('--color-blue')).toEqual([today]);
});

test('the old /breakdown page is gone', async ({ page, context }) => {
  await fakeNeon(context);
  await page.goto('/breakdown');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
