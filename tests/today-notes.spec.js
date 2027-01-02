// @ts-check
/*
 * today-notes.spec.js · The small "i" button in Home's Today card and the notes it opens, with a fake Neon
 * (tests/fake-neon.js): which notes show, its color and count, closing it, and that nothing moves.
 * The clock stands still on a Monday. Every mix of notes: src/home/notes.test.ts.
 */
import { test, expect } from '@playwright/test';
import { addExpense, amountsIn, live, setUp, settled, walletOf } from './steps.js';

const SUNDAY = '2026-11-15', MONDAY = '2026-11-16';
const clockOn = (page, day) => page.clock.setFixedTime(new Date(`${day}T12:00:00+08:00`));
test.beforeEach(({ page }) => clockOn(page, MONDAY));

const todayCard = (page) => page.getByRole('region', { name: 'Today', exact: true });
const icon = (page) => todayCard(page).getByRole('button', { name: /\bnotes? for today$/ });
const list = (page) => todayCard(page).getByRole('list');
const addWindow = (page) => page.getByRole('dialog', { name: 'Add', exact: true });

/** Each note's text, top to bottom. */
const notesIn = (page) => list(page).getByRole('listitem').evaluateAll((notes) => notes.map((note) => [...note.querySelectorAll('p')].map((p) => p.textContent)));

const BELOW_ZERO = ['₱14.92 below zero', 'Log money in'], OVER = ['It’s okay', 'Tomorrow’s budget adjusts'];
const IN_ADVANCE = ['Spent in advance', 'from next class days'], BREAK = ['Streak paused', 'until Nov 20'];

/** Spends `pesos`, more than Cash holds, with "Save anyway". */
async function overspend(page, pesos) {
  await page.goto('/?add=1');
  const dialog = addWindow(page);
  await settled(dialog);
  for (const digit of pesos) await dialog.getByRole('button', { name: digit === '.' ? 'Point' : digit, exact: true }).click();
  await dialog.getByRole('button', { name: /^Save ₱/ }).click();
  await dialog.getByRole('button', { name: 'Save anyway' }).click();
  await expect(dialog).toBeHidden();
}

/** On Plan: a break from today until `day`. Ends on Home. */
async function takeBreak(page, day) {
  await page.goto('/plan');
  await page.getByRole('button', { name: /^Class days: / }).click();
  const dialog = page.getByRole('dialog', { name: 'Class days' });
  await dialog.getByRole('switch', { name: 'On a break' }).click();
  await dialog.getByLabel('Until').fill(day);
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/');
}

/** The color token the button's text has: 'red', 'blue', or its plain color. */
const colorOf = (button) => button.evaluate((el) => {
  const red = document.body.appendChild(document.createElement('i'));
  red.style.color = 'var(--color-trend-up)';
  const isRed = getComputedStyle(el).color === getComputedStyle(red).color;
  red.remove();
  return isRed ? 'red' : el.classList.contains('text-blue') ? 'blue' : getComputedStyle(el).color;
});

test('no note, no icon; then 1, 2 and 3 notes, in order, and red for a money problem', async ({ page, context }) => {
  await setUp(page, context, { cash: '100' }); // ₱16 a day
  await expect(icon(page)).toHaveCount(0);

  await addExpense(page, 50, 'Food', 'Lunch test');
  await expect(icon(page)).toHaveAccessibleName('1 note for today');
  await expect(icon(page)).toHaveText('');
  await expect.poll(() => colorOf(icon(page))).toBe('blue');
  await expect(list(page)).toBeHidden();
  await icon(page).click();
  expect(await notesIn(page)).toEqual([OVER]);

  await overspend(page, '64.92');
  await expect(icon(page)).toHaveAccessibleName('2 notes for today');
  await expect(icon(page)).toHaveText('2');
  await expect.poll(() => colorOf(icon(page))).toBe('red');
  await icon(page).click();
  expect(await notesIn(page)).toEqual([BELOW_ZERO, OVER]);

  await takeBreak(page, '2026-11-20');
  await expect(icon(page)).toHaveAccessibleName('3 notes for today');
  await expect(icon(page)).toHaveText('3');
  await expect.poll(() => colorOf(icon(page))).toBe('red');
  await icon(page).click();
  expect(await notesIn(page)).toEqual([BELOW_ZERO, IN_ADVANCE, BREAK]);

  await page.goto('/');
  await live(walletOf(page), 'button', 'Hide balances').click();
  await icon(page).click();
  await expect(list(page)).toContainText('₱ •••• below zero');
  expect(await amountsIn(list(page))).toEqual([]);
});

test('a no-class day and a break that ends today', async ({ page, context }) => {
  await clockOn(page, SUNDAY);
  await setUp(page, context, { classDays: true });
  await addExpense(page, 50, 'Food', 'Lunch test');
  await icon(page).click();
  expect(await notesIn(page)).toEqual([['Streak is safe', 'Taken from next class days']]);
  await takeBreak(page, SUNDAY); // just today
  await expect(icon(page)).toHaveAccessibleName('1 note for today');
  await icon(page).click();
  expect(await notesIn(page)).toEqual([['Streak paused', 'No classes today']]);
});

test('a tap outside, the icon again and Esc close the list, with the keyboard too', async ({ page, context }) => {
  await setUp(page, context, { cash: '100' });
  await overspend(page, '114.92');
  await expect(icon(page)).toHaveAttribute('aria-expanded', 'false');
  for (const close of [
    () => todayCard(page).getByRole('heading', { name: 'Today' }).click(),
    () => icon(page).click(),
    () => page.keyboard.press('Escape'),
  ]) {
    await icon(page).click();
    await expect(icon(page)).toHaveAttribute('aria-expanded', 'true');
    await list(page).getByText('It’s okay').click(); // a tap inside keeps it open
    await expect(list(page)).toBeVisible();
    await close();
    await expect(list(page)).toBeHidden();
    await expect(icon(page)).toHaveAttribute('aria-expanded', 'false');
  }
  await expect(icon(page)).toBeFocused(); // Esc

  await page.keyboard.press('Enter');
  const link = list(page).getByRole('link', { name: 'Log money in' });
  await expect(link).toBeVisible();
  await link.focus();
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
  await expect(icon(page)).toBeFocused();
});

test('“Log money in” closes the list and opens Add on Money in; closing that gives focus back to the icon', async ({ page, context }) => {
  await setUp(page, context, { cash: '100' });
  await overspend(page, '114.92');
  for (const [open, close] of [
    [(link) => link.click(), () => addWindow(page).getByRole('button', { name: 'Close', exact: true }).click()],
    [(link) => link.press('Enter'), () => page.keyboard.press('Escape')],
    [(link) => link.click(), () => page.goBack()],
  ]) {
    await icon(page).click();
    await open(list(page).getByRole('link', { name: 'Log money in' }));
    await settled(addWindow(page));
    await expect(addWindow(page).getByRole('tab', { name: 'Money in', exact: true })).toHaveAttribute('aria-selected', 'true');
    await close();
    await expect(addWindow(page)).toBeHidden();
    await expect(list(page)).toBeHidden();
    await expect(icon(page)).toBeFocused();
    expect(new URL(page.url()).search).toBe('');
  }
});

test('the list lies over the card: nothing moves, sticks out or covers it', async ({ page, context }) => {
  test.slow(); // three widths: about 14 s in WebKit, over the 30 s limit on a busy computer
  await setUp(page, context, { cash: '100' });
  const height = async () => (await todayCard(page).boundingBox())?.height;
  const header = async () => (await todayCard(page).getByRole('heading', { name: 'Today' }).locator('..').boundingBox())?.height;
  const empty = await header();
  for (const pesos of ['999999', '234668.89']) await overspend(page, pesos); // the number pad takes 6 digits
  await takeBreak(page, '2026-11-20');
  for (const [width, viewHeight] of [[320, 700], [390, 844], [1280, 800]]) {
    await test.step(`${width}px`, async () => {
      await page.setViewportSize({ width, height: viewHeight });
      await settled(todayCard(page));
      if (width === 390) expect(await header()).toBeCloseTo(empty ?? 0, 0); // as tall as without notes
      const before = await height();
      await icon(page).click();
      await settled(list(page));
      expect(await height()).toBe(before);
      await expect(list(page)).toContainText('₱1,234,567.89 below zero');
      const found = await list(page).evaluate((el) => {
        const box = el.getBoundingClientRect(), head = /** @type {Element} */ (el.offsetParent).getBoundingClientRect();
        const on = [[box.left + 24, box.top + 4], [box.right - 24, box.top + 4], [box.left + 24, box.bottom - 4], [box.right - 24, box.bottom - 4], [box.left + box.width / 2, box.top + box.height / 2]];
        return {
          gap: Math.round(box.top - head.bottom), right: Math.round(head.right - box.right), width: Math.round(box.width), room: Math.round(head.width),
          covered: on.some(([x, y]) => !el.contains(document.elementFromPoint(x, y))),
          cut: [...el.querySelectorAll('*')].some((e) => e.getBoundingClientRect().right > box.right || e.getBoundingClientRect().left < box.left),
          sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      expect(found).toEqual({ gap: 10, right: 0, width: Math.min(300, found.room), room: found.room, covered: false, cut: false, sideways: false });
      await icon(page).click();
    });
  }
});
