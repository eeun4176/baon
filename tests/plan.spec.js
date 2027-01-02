// @ts-check
/*
 * plan.spec.js · The Plan page in the browser, with a fake Neon (tests/fake-neon.js): setting money aside, paying and
 * Undo with the same daily budget on Plan and Home; utang; adding, changing and deleting each kind; the amount-first
 * pop-up and its calculator; class days and breaks; closing the pop-ups; failed saves; records an older Baon left; and
 * small and wide screens.
 * The clock stands still on Monday Nov 16, 2026. Setup's next baon comes on Sunday: 6 days. The sums: src/plan/planMath.test.ts.
 */
import { test, expect } from '@playwright/test';
import { addExpense, addLimit, addToPlan, fillPlan, fits, savedRecords, savePlan, settled, setUp, showsAmount } from './steps.js';

const MONDAY = '2026-11-16';
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(`${MONDAY}T12:00:00+08:00`)));

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const region = (page, name) => page.getByRole('region', { name, exact: true });
const popup = (page, name) => page.getByRole('dialog', { name, exact: true });
/** Taps a button that looks faded (aria-disabled) but still answers by saying what's missing. */
const tapFaded = async (target) => {
  await settled(target.locator('xpath=ancestor::dialog')); // `force` doesn't wait for the sheet to stop sliding up
  await target.click({ force: true });
};
const toast = (page) => page.getByRole('status').filter({ hasText: /./ });
const hero = (page) => region(page, 'Before your next baon');
const go = (page, tab) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: tab, exact: true }).click(); // not a fresh load: the toast stays

/** Setup, then the Plan page. */
async function openPlan(page, context, options) {
  await setUp(page, context, options);
  await go(page, 'Plan');
  await expect(page.getByRole('heading', { name: 'Plan', exact: true })).toBeVisible();
}

/** The lines of "Coming up" or "Paid", top to bottom: [name, note, amount, button], and "Next baon" for the line between. */
const lines = (page, list = 'Coming up') => region(page, list).getByRole('listitem').evaluateAll((rows) => rows.map((row) =>
  row.hasAttribute('data-baon') ? 'Next baon' : [...row.querySelectorAll(':scope > :nth-last-child(-n + 3)')].flatMap((cell) => cell.children.length ? [...cell.children].map((c) => c.textContent) : [cell.textContent]).join(' | ')));

/** Home's Today card and its "How it's counted" line: "₱66 left today · ₱50 spent of ₱116". Ends back on Plan. */
async function home(page) {
  await go(page, 'Home');
  const card = region(page, 'Today');
  const [, left] = /(₱\s*[\d,.]+\s*(?:left|over|spent))/.exec((await card.textContent()) ?? '') ?? [];
  await button(card, 'How it’s counted').click();
  const counted = await popup(page, 'How it’s counted').getByText(/ spent of /).textContent();
  await page.keyboard.press('Escape');
  await go(page, 'Plan');
  return `${left} · ${counted}`;
}

test('setting aside, paying and Undo: Plan and Home always have the same daily budget', async ({ page, context }) => {
  test.slow();
  await openPlan(page, context); // ₱1,000 for 6 days: ₱166
  await addToPlan(page, 'Bill', { 'What for?': 'Rent', Amount: '300', Due: '2026-11-18' }, { aside: false });
  await addToPlan(page, 'Bill', { 'What for?': 'Wi-Fi', Amount: '60', Due: '2026-11-20' }, { aside: false });
  await expect(hero(page)).toContainText('₱360to pay');
  await expect(hero(page)).toContainText('Daily budget ₱166 → ₱106'); // 1,000 ÷ 6, then 640 ÷ 6
  expect(await home(page)).toBe('₱166left · ₱0 spent of ₱166');

  // One of them: (1,000 − 300) ÷ 6
  const aside = async () => {
    await button(page, 'Set aside ₱300 for Rent').click();
    await expect(toast(page)).toContainText('₱300 set aside');
    await expect(hero(page)).toContainText('Daily budget ₱116 → ₱106');
  };
  await aside();
  expect(await home(page)).toBe('₱116left · ₱0 spent of ₱116');
  await button(toast(page), 'Undo').click();
  await expect(hero(page)).toContainText('Daily budget ₱166 → ₱106');
  expect(await home(page)).toBe('₱166left · ₱0 spent of ₱166');
  await aside();

  // Spending today lowers what's left, not the budget.
  await go(page, 'Home');
  await addExpense(page, 50, 'Food', 'Lunch test');
  await go(page, 'Plan');
  await expect(hero(page)).toContainText('Daily budget ₱116 → ₱106');
  expect(await home(page)).toBe('₱66left · ₱50 spent of ₱116');

  // Paying what was set aside changes neither, and Home never says "over".
  await button(page, 'Mark paid: Rent').click();
  await showsAmount(popup(page, 'Pay Rent'), '₱300');
  await savePlan(popup(page, 'Pay Rent'));
  await expect(toast(page)).toContainText('Rent paid · Next one due Dec 18');
  await expect(hero(page)).toContainText('Daily budget ₱116 → ₱106');
  expect(await home(page)).toBe('₱66left · ₱50 spent of ₱116');
  await go(page, 'Home');
  await expect(region(page, 'Wallets')).toContainText('₱650'); // 1,000 − 50 − 300
  await expect(region(page, 'Spent per day').getByRole('button', { name: 'Today: ₱350', exact: true })).toBeVisible(); // the real amount, not over
  await go(page, 'Plan');

  // The rest at once
  await button(hero(page), 'Set aside ₱60').click();
  await expect(hero(page)).toContainText('Everything is set aside');
  expect(await home(page)).toBe('₱56left · ₱50 spent of ₱106');
});

test('paying a monthly bill adds its next copy; Undo from the Paid list removes it, and that Undo brings both back', async ({ page, context }) => {
  await openPlan(page, context);
  await addToPlan(page, 'Bill', { 'What for?': 'Rent', Amount: '300', Due: '2026-11-18' });
  await expect.poll(async () => (await savedRecords(page))['day-2026-11-16'].dailyBudgetCentavos).toBe(11600); // (1,000 − 300) ÷ 6; saved a moment after the bill
  const before = await savedRecords(page);
  await button(page, 'Mark paid: Rent').click();
  await savePlan(popup(page, 'Pay Rent'));
  const COPY = ['Next baon', 'Rent | In 32 days | ₱300 | Set aside'];
  await expect.poll(() => lines(page)).toEqual(COPY);
  const paid = await savedRecords(page);
  expect(Object.keys(paid)).toHaveLength(Object.keys(before).length + 2); // the payment and the copy

  await button(page, 'Paid · 1').click();
  expect(await lines(page, 'Paid')).toEqual(['Rent | Paid | ₱300 | Undo']);
  await button(page, 'Move Rent back to Coming up').click();
  await expect(toast(page)).toContainText('Rent is back in Coming up');
  await expect.poll(() => lines(page)).toEqual(['Rent | In 2 days | ₱300 | Paid', 'Next baon']);
  await expect.poll(() => savedRecords(page)).toEqual(before);

  await button(toast(page), 'Undo').click();
  await expect.poll(() => savedRecords(page)).toEqual(paid);
  await expect(button(page, 'Coming up').or(button(page, 'Paid · 1'))).toBeVisible();
});

test('a bill’s wallet moves no money; Paid starts with it, and Undo of "Already paid" leaves no extra copy', async ({ page, context }) => {
  test.slow(); // two whole visits
  await openPlan(page, context);
  const rent = { id: 's-rent', title: 'Rent', template: 'other', estimatedCentavos: 30000, dueDate: '2026-11-18', status: 'planned', repeat: 'monthly' }; // an older one, with no wallet
  await savedRecords(page, [['wallet', 'gcash', { id: 'gcash', name: 'GCash', type: 'spending', openingCentavos: 50000, archived: false }], ['school', 's-rent', rent]]);
  await page.reload();
  const edit = popup(page, 'Edit Rent'), pay = popup(page, 'Pay Rent');
  const pickGCash = async () => {
    await button(page, 'Rent').click();
    await edit.getByRole('button', { name: /^Pay from: / }).click();
    await edit.getByRole('option', { name: /^GCash/ }).click();
  };
  await pickGCash();
  await button(edit, 'Already paid').click();
  await expect(button(pay, 'Paid from: GCash, ₱200 left')).toBeVisible();
  await savePlan(pay);
  await button(page, 'Paid · 1').click();
  await button(page, 'Move Rent back to Coming up').click();
  await expect.poll(async () => Object.values(await savedRecords(page)).filter((r) => r.title === 'Rent')).toEqual([rent]);

  const before = await home(page);
  await pickGCash();
  await savePlan(edit);
  expect(await home(page)).toBe(before);
  await button(page, 'Rent').click();
  await expect(edit.getByRole('button', { name: /^Pay from: GCash/ })).toBeVisible();
  await fillPlan(edit, { 'What for?': 'Dorm rent' }); // paying wouldn't save the new name
  await expect(button(edit, 'Already paid')).toHaveCount(0);
});

test('utang: paid in parts, always held back, and both receipts', async ({ page, context }) => {
  test.slow();
  await openPlan(page, context);
  await addToPlan(page, 'Utang', { 'Who?': 'Mia', Amount: '200', 'Pay back by': '2026-11-20' });
  expect(await lines(page)).toEqual(['Pay back Mia | In 4 days | ₱200 | Paid', 'Next baon']);
  await expect(hero(page)).toContainText('Everything is set aside');
  expect(await home(page)).toBe('₱166left · ₱0 spent of ₱166'); // borrowed money is never free money

  await button(page, 'Mark paid: Pay back Mia').click();
  const pay = popup(page, 'Pay back Mia');
  await showsAmount(pay, '₱200');
  await fillPlan(pay, { Amount: '200.01' });
  await pay.locator('button[type="submit"]').click();
  await expect(pay.getByRole('alert')).toHaveText('That’s more than the ₱200 left.');
  await fillPlan(pay, { Amount: '50' });
  await savePlan(pay);
  await expect(toast(page)).toContainText('Paid ₱50 back to Mia');
  expect(await lines(page)).toEqual(['Pay back Mia | In 4 days | ₱150 | Paid', 'Next baon']);
  expect(await home(page)).toBe('₱166left · ₱0 spent of ₱166');

  const lend = await addToPlan(page, 'Utang', {}, { save: false });
  await lend.getByRole('button', { name: /^Owes me/ }).click();
  await fillPlan(lend, { 'Who?': 'Ben', Amount: '100' });
  await savePlan(lend);
  const utang = region(page, 'Utang');
  await button(utang, 'You owe ₱150, show the records').click();
  await expect(utang.getByRole('listitem')).toHaveText(['Mia₱150Paid']);
  await button(utang, 'Owed to you ₱100, show the records').click();
  await expect(utang.getByRole('listitem')).toHaveText(['Ben₱100Paid']);
  await button(utang, 'Ben paid you ₱100').click();
  await savePlan(popup(page, 'Ben paid you back'));
  await expect(toast(page)).toContainText('₱100 is back in your baon');

  // An utang with a payment can't be deleted or go below what's paid; undoing that payment frees it.
  await button(region(page, 'Coming up'), 'Pay back Mia').click();
  const edit = popup(page, 'Edit Mia');
  await showsAmount(edit, '₱200'); // all of it, not what's left
  await expect(edit).toContainText('₱50 already paid');
  await button(edit, 'Delete').click();
  await expect(edit.getByRole('alert')).toHaveText('Delete the payments for this utang first.');
  await fillPlan(edit, { Amount: '40' });
  await button(edit, 'Save').click();
  await expect(edit.getByRole('alert')).toContainText('₱50 is already paid');
  await page.keyboard.press('Escape');
  await button(page, 'Paid · 1').click();
  await button(page, 'Move Pay back Mia back to Coming up').click();
  await expect.poll(() => lines(page)).toEqual(['Pay back Mia | In 4 days | ₱200 | Paid', 'Next baon']);
});

test('every kind can be added, changed and deleted, each with Undo', async ({ page, context }) => {
  test.slow(); // five kinds, mostly calculator taps
  await openPlan(page, context);
  /** Opens a record by its name, changes it, undoes that, then deletes it and undoes that too. */
  async function changeAndDelete(part, name, title, boxes, shown) {
    const open = () => button(region(page, part), name).click();
    const before = await savedRecords(page);
    await open();
    await fillPlan(popup(page, title), boxes);
    await savePlan(popup(page, title));
    await expect(region(page, part)).toContainText(shown);
    await button(toast(page), 'Undo').click();
    await expect(region(page, part)).not.toContainText(shown);
    await expect.poll(() => savedRecords(page)).toEqual(before);
    await open();
    await button(popup(page, title), 'Delete').click();
    await expect(popup(page, title)).toBeHidden();
    await expect(button(region(page, part), name)).toHaveCount(0);
    await button(toast(page), 'Undo').click();
    await expect(button(region(page, part), name)).toBeVisible();
    await expect.poll(() => savedRecords(page)).toEqual(before);
  }

  await test.step('bill', async () => {
    await addToPlan(page, 'Bill', { 'What for?': 'Rent', Amount: '99' });
    await changeAndDelete('Coming up', 'Rent', 'Edit Rent', { 'What for?': 'Wi-Fi', Amount: '120' }, 'Wi-Fi');
  });
  await test.step('school expense', async () => {
    await addToPlan(page, 'School', { 'What for?': 'Lab fee', Amount: '150', Due: '2026-12-01' });
    await changeAndDelete('Coming up', 'Lab fee', 'Edit Lab fee', { Amount: '180.50' }, '₱180.50');
  });
  await test.step('utang', async () => {
    await addToPlan(page, 'Utang', { 'Who?': 'Mia', Amount: '200' });
    await changeAndDelete('Coming up', 'Pay back Mia', 'Edit Mia', { 'Who?': 'Rei', Amount: '250' }, 'Pay back Rei');
  });
  await test.step('limit', async () => {
    await addLimit(page, 'Food', '300');
    await changeAndDelete('Category limits', 'Food', 'Edit Food limit', { Amount: '500' }, '₱500 left');
  });
  await test.step('goal, in a new savings wallet', async () => {
    const dialog = await addToPlan(page, 'Goal', { Amount: '20000', 'Saving for?': 'Laptop' }, { save: false });
    await dialog.getByRole('button', { name: /^Save in: / }).click();
    await dialog.getByRole('option', { name: 'New wallet', exact: true }).click();
    await savePlan(dialog);
    const goals = region(page, 'Savings goals');
    await expect(goals).toContainText('Laptop');
    await goals.getByRole('button', { name: /^Laptop ₱/ }).click();
    await fillPlan(popup(page, 'Edit Laptop'), { Amount: '18000' });
    await savePlan(popup(page, 'Edit Laptop'));
    await goals.getByRole('button', { name: /of ₱18,000, 0% saved$/ }).click(); // the percentage flips to the money
    await expect(goals).toContainText('of ₱18,000');
    await goals.getByRole('button', { name: /^Laptop/ }).first().click();
    await button(popup(page, 'Edit Laptop'), 'Delete').click();
    await expect(popup(page, 'Edit Laptop')).toBeHidden(); // its amount is a status too, like the toast
    await expect(toast(page)).toContainText('Goal removed. Your savings stay.');
    await expect(goals).not.toContainText('Laptop');
    await page.goto('/me');
    await expect(page.getByText('Laptop', { exact: true }).first()).toBeVisible(); // the wallet stays
  });
});

test('class days and breaks: the button on top, Home and days that already passed', async ({ page, context }) => {
  await openPlan(page, context, { classDays: true }); // Mon to Sat: 6 class days
  await button(page, 'Class days: Mon to Sat. Edit').click();
  const days = popup(page, 'Class days');
  for (const day of ['Tuesday', 'Thursday', 'Saturday']) await button(days, day).click();
  await savePlan(days);
  await expect(button(page, 'Class days: Mon, Wed, Fri. Edit')).toBeVisible();
  expect(await home(page)).toBe('₱333left · ₱0 spent of ₱333'); // 1,000 ÷ 3
  await button(toast(page), 'Undo').click();
  await button(page, 'Class days: Mon to Sat. Edit').click();

  await test.step('no day picked: says so, and saves nothing', async () => {
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) await button(days, day).click();
    await tapFaded(button(days, 'Pick at least one day'));
    await expect(days.getByRole('alert')).toHaveText('Pick at least one day');
    await page.keyboard.press('Escape');
    await expect(button(page, 'Class days: Mon to Sat. Edit')).toBeVisible();
  });

  await test.step('a break: wrong dates are refused; good ones count every day', async () => {
    await button(page, 'Class days: Mon to Sat. Edit').click();
    await days.getByRole('switch', { name: 'On a break' }).click();
    await fillPlan(days, { From: '2026-11-19', Until: '2026-11-18' });
    await tapFaded(button(days, 'Save'));
    await expect(days.getByRole('alert')).toHaveText('The last day can’t be before the first one.');
    await fillPlan(days, { From: '2026-11-15', Until: '2026-11-18' });
    await tapFaded(button(days, 'Save'));
    await expect(days.getByRole('alert')).toHaveText('Pick dates from today on.');
    await fillPlan(days, { From: MONDAY });
    await savePlan(days);
    await button(page, 'Class days: Break, Nov 16 to Nov 18. Edit').click();
  });

  await test.step('a started break keeps its first day, and switching it off leaves the days that passed', async () => {
    await page.clock.setFixedTime(new Date('2026-11-17T12:00:00+08:00'));
    await page.goto('/plan');
    await button(page, 'Class days: Break, Nov 16 to Nov 18. Edit').click();
    await expect(days.getByLabel('From')).toBeDisabled();
    await days.getByRole('switch', { name: 'On a break' }).click();
    await savePlan(days);
    await expect(button(page, 'Class days: Mon to Sat. Edit')).toBeVisible();
    await expect.poll(async () => (await savedRecords(page)).allowance.breaks).toEqual([{ from: MONDAY, to: MONDAY }]);
  });
});

test('Esc, the X and a tap outside close every pop-up, and nothing is saved', async ({ page, context }) => {
  await openPlan(page, context);
  await addToPlan(page, 'Bill', { 'What for?': 'Rent', Amount: '300', Due: '2026-11-18' });
  await expect.poll(async () => (await savedRecords(page))['day-2026-11-16'].dailyBudgetCentavos).toBe(11600); // saved a moment after the bill
  const before = await savedRecords(page);
  for (const [name, open] of /** @type {const} */ ([
    ['Add to Plan', () => button(page, 'Add to Plan').click()],
    ['Edit Rent', () => button(page, 'Rent').click()],
    ['Pay Rent', () => button(page, 'Mark paid: Rent').click()],
    ['Class days', () => page.getByRole('button', { name: /^Class days: / }).click()],
  ])) {
    await test.step(name, async () => {
      for (const close of [
        () => page.keyboard.press('Escape'),
        () => button(popup(page, name), 'Close').click(),
        () => page.mouse.click(5, 5),
      ]) {
        await open();
        await expect(popup(page, name)).toBeVisible();
        await settled(popup(page, name));
        await close();
        await expect(popup(page, name)).toBeHidden();
      }
    });
  }
  expect(await savedRecords(page)).toEqual(before);
});

test('an empty Plan says what to add, and each suggestion opens the right tab', async ({ page, context }) => {
  await openPlan(page, context);
  await expect(hero(page)).toContainText('₱0to pay');
  for (const text of ['Nothing coming up', 'Plant your first ipon', 'No utang. Tap a side to add', 'No limits yet']) await expect(page.getByText(text, { exact: true })).toBeVisible();
  for (const [name, tab] of [['Add a bill', 'Bill'], ['Field trip', 'School'], ['Set a goal', 'Goal'], ['Set a limit', 'Limit']]) {
    await button(page, name).click();
    await expect(popup(page, 'Add to Plan').getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true');
    if (name === 'Field trip') await expect(popup(page, 'Add to Plan').getByLabel('What for?')).toHaveValue(name);
    await page.keyboard.press('Escape');
  }
  for (const [spot, side] of [['Add what you owe', /^I owe/], ['Add what someone owes you', /^Owes me/]]) { // the two sides of the empty scale
    await button(page, spot).click();
    await expect(popup(page, 'Add to Plan').getByRole('button', { name: side })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
  }
});

test('not enough money: sets aside what there is, soonest due first, and says what is short', async ({ page, context }) => {
  await openPlan(page, context, { cash: '350' });
  await addToPlan(page, 'School', { 'What for?': 'Project', Amount: '200', Due: '2026-11-20' }, { aside: false });
  const rent = await addToPlan(page, 'Bill', { 'What for?': 'Rent', Amount: '400', Due: '2026-11-17' }, { save: false });
  await expect(rent).toContainText('Only ₱350 is free right now');
  await rent.getByRole('switch', { name: 'Set aside now' }).click();
  await expect(rent.getByRole('switch', { name: 'Set aside now' })).not.toBeChecked();
  await fillPlan(rent, { Amount: '300' });
  if (await rent.getByRole('switch', { name: 'Set aside now' }).isChecked()) await rent.getByRole('switch', { name: 'Set aside now' }).click();
  await savePlan(rent);

  await expect(hero(page)).toContainText('₱150 short'); // 500 to pay, 350 there
  await button(hero(page), 'Set aside ₱350').click();
  await expect(toast(page)).toContainText('₱350 set aside');
  expect(await lines(page)).toEqual(['Rent | Tomorrow | ₱300 | Paid', 'Project | ₱50 of it is ready | ₱200 | Set aside', 'Next baon']);
  await expect(hero(page)).toContainText('₱150 short');
  expect(await home(page)).toBe('₱0left · ₱0 spent of ₱0');
  await button(page, 'Set aside ₱150 for Project').click();
  await expect(toast(page)).toContainText('No free money left to set aside');
  await button(toast(page), 'Dismiss').click();

  // It can still be marked paid: only the ₱150 that wasn't set aside counts today.
  await button(page, 'Project').click();
  await button(popup(page, 'Edit Project'), 'Already paid').click();
  await savePlan(popup(page, 'Pay Project'));
  expect(await home(page)).toBe('₱150over · ₱150 spent of ₱0');
});

test('a double tap saves once; empty and zero amounts are refused', async ({ page, context }) => {
  await openPlan(page, context);
  const count = async (type) => Object.values(await savedRecords(page)).filter(type).length;
  const dialog = await addToPlan(page, 'Bill', {}, { save: false });
  const submit = dialog.locator('button[type="submit"]');
  for (const [boxes, why] of /** @type {const} */ ([
    [{}, 'Enter about how much it costs.'],
    [{ Amount: '300', 'What for?': '   ' }, 'What is it for?'],
    [{ Amount: '0', 'What for?': ' Rent ' }, 'Enter about how much it costs.'],
    [{ Amount: '5-5' }, 'Enter about how much it costs.'],
  ])) {
    await fillPlan(dialog, boxes);
    await tapFaded(submit);
    await expect(dialog.getByRole('alert')).toHaveText(why);
  }
  await fillPlan(dialog, { Amount: '300' });
  /** Two taps in a row, faster than a save (and than Playwright's own clicks, which wait for the button). */
  const twice = (target) => target.evaluate((el) => new Promise((resolve) => { el.click(); setTimeout(() => resolve(el.click()), 0); }));
  await twice(submit);
  await expect(dialog).toBeHidden();
  await expect.poll(() => count((r) => r.title === 'Rent')).toBe(1);

  await button(page, 'Mark paid: Rent').click();
  await twice(popup(page, 'Pay Rent').locator('button[type="submit"]'));
  await expect(popup(page, 'Pay Rent')).toBeHidden();
  await button(page, 'Paid · 1').click();
  expect(await count((r) => r.kind === 'expense')).toBe(1);
  expect(await count((r) => r.title === 'Rent')).toBe(2); // and its next copy
  await twice(button(page, 'Move Rent back to Coming up'));
  await expect.poll(() => count((r) => r.title === 'Rent')).toBe(1);
  expect(await count((r) => r.kind === 'expense')).toBe(0);
});

test('the amount comes first: each kind asks for it, switching keeps it, and sums work', async ({ page, context }) => {
  await openPlan(page, context);
  const dialog = await addToPlan(page, 'Bill', { Amount: '250+49' }, { save: false });
  const submit = dialog.locator('button[type="submit"]');
  for (const [tab, question] of [['School', 'How much will it cost?'], ['Utang', 'How much do you owe?'], ['Goal', 'How much do you need?'], ['Limit', 'Limit until next baon'], ['Bill', 'How much is the bill?']]) {
    await dialog.getByRole('tab', { name: tab, exact: true }).click();
    await expect(dialog.getByText(question, { exact: true })).toBeVisible();
    await showsAmount(dialog, '₱299');
  }
  for (const pill of ['Load promo', 'Rent', 'Wi-Fi', 'Subscription']) await expect(button(dialog, pill)).toHaveCount(0);

  await fillPlan(dialog, { 'What for?': 'Dorm' });
  for (const [sum, why] of [['5-9', 'That’s below ₱0'], ['5/0', 'Can’t divide by 0'], ['9999999*2', 'That’s too much to save']]) {
    await fillPlan(dialog, { Amount: sum });
    await showsAmount(dialog, why);
    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await tapFaded(submit);
    await expect(dialog.getByRole('alert')).toHaveText(why);
  }
  await fillPlan(dialog, { Amount: '5000*2', Due: '2026-12-20' });
  await expect(submit).toHaveText('Add ₱10,000');
  await savePlan(dialog);
  await expect.poll(async () => Object.values(await savedRecords(page)).find((r) => r.title === 'Dorm')).toMatchObject({ estimatedCentavos: 1000000, dueDate: '2026-12-20', repeat: 'monthly', kind: 'bill' });
});

test('a limit: the amount typed first stays when a category that already has one is picked', async ({ page, context }) => {
  await openPlan(page, context);
  await addLimit(page, 'Food', '300');
  const dialog = await addToPlan(page, 'Limit', { Amount: '500' }, { save: false });
  await dialog.getByRole('radio', { name: 'Food' }).click();
  await showsAmount(dialog, '₱500');
  await dialog.getByRole('radio', { name: 'Fare' }).click();
  await showsAmount(dialog, '₱500');
  await fillPlan(dialog, { Amount: '0' }); // nothing typed: the limit it has is a good start
  await dialog.getByRole('radio', { name: 'Food' }).click();
  await showsAmount(dialog, '₱300');
});

test('the edit window: no tabs, "Already paid" takes the typed amount along, and a passed goal date may stay', async ({ page, context }) => {
  await openPlan(page, context);
  await addToPlan(page, 'Bill', { Amount: '300', 'What for?': 'Rent', Due: '2026-11-18' }, { aside: false });
  await button(page, 'Rent').click();
  await expect(popup(page, 'Edit Rent').getByRole('tab')).toHaveCount(0);
  await fillPlan(popup(page, 'Edit Rent'), { Amount: '350' });
  await button(popup(page, 'Edit Rent'), 'Already paid').click();
  await showsAmount(popup(page, 'Pay Rent'), '₱350');
  await page.keyboard.press('Escape');

  const trip = { id: 'w-trip', name: 'Trip fund', type: 'savings', openingCentavos: 10000, goalName: 'Trip', goalCentavos: 50000, goalDate: '2026-11-01', archived: false };
  await savedRecords(page, [['wallet', 'w-trip', trip]]);
  await page.reload();
  const edit = popup(page, 'Edit Trip'), goals = region(page, 'Savings goals');
  await goals.getByRole('button', { name: /^Trip/ }).first().click();
  await fillPlan(edit, { 'By (optional)': '2026-11-16' }); // a newly picked day must still be ahead
  await tapFaded(button(edit, 'Save'));
  await expect(edit.getByRole('alert')).toHaveText('Pick a date after today, or leave it empty.');
  await fillPlan(edit, { 'By (optional)': '2026-11-01', 'Saving for?': 'Baguio trip' });
  await savePlan(edit);
  expect((await savedRecords(page))['w-trip']).toEqual({ ...trip, goalName: 'Baguio trip' });
});

test('dates that can’t be right are refused in every pop-up', async ({ page, context }) => {
  await openPlan(page, context);
  const before = await savedRecords(page);
  const dialog = await addToPlan(page, 'Bill', { Amount: '100' }, { save: false });
  for (const [tab, name, due] of [['Bill', 'What for?', 'Due'], ['School', 'What for?', 'Due'], ['Utang', 'Who?', 'Pay back by'], ['Goal', 'Saving for?', 'By (optional)']]) {
    await dialog.getByRole('tab', { name: tab, exact: true }).click();
    for (const day of ['0006-11-20', '1999-12-31', '2101-01-01']) {
      await fillPlan(dialog, { [name]: 'Test', [due]: day });
      await tapFaded(dialog.locator('button[type="submit"]'));
      await expect(dialog.getByRole('alert'), `${tab} ${day}`).toHaveText('Check the date.');
    }
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Class days: / }).click();
  const days = popup(page, 'Class days');
  await days.getByRole('switch', { name: 'On a break' }).click();
  await fillPlan(days, { Until: '2101-01-01' });
  await tapFaded(button(days, 'Save'));
  await expect(days.getByRole('alert')).toHaveText('Check the date.');
  expect(await savedRecords(page)).toEqual(before);
});

test('money set aside for later than the next baon can be short too, with nothing to pay before it', async ({ page, context }) => {
  await openPlan(page, context);
  await addToPlan(page, 'Bill', { Amount: '600', 'What for?': 'Rent', Due: '2026-11-30' });
  await button(page, 'Set aside ₱600 for Rent').click();
  await go(page, 'Home');
  await addExpense(page, 500, 'Food', 'Party'); // ₱500 left for the ₱600 set aside
  await go(page, 'Plan');
  await expect(hero(page)).toContainText('₱0to pay');
  await expect(hero(page)).toContainText('₱100 short');
});

test('a save that fails: nothing is half done, the toast shows an info sign, and trying again works', async ({ page, context }) => {
  test.slow();
  await openPlan(page, context);
  /** Makes the nth next save of a transaction or school record fail, once. */
  const failOn = (type, nth = 1) => page.evaluate(([type, nth]) => {
    const real = IDBObjectStore.prototype.put;
    let n = 0;
    IDBObjectStore.prototype.put = function (value, ...rest) {
      if (value?.type === type && ++n === nth) { IDBObjectStore.prototype.put = real; throw new DOMException('full', 'QuotaExceededError'); }
      return real.call(this, value, ...rest);
    };
  }, /** @type {[string, number]} */ ([type, nth]));
  await addToPlan(page, 'Bill', { Amount: '300', 'What for?': 'Rent', Due: '2026-11-18' });
  await button(page, 'Mark paid: Rent').click();
  await failOn('school');
  await popup(page, 'Pay Rent').locator('button[type="submit"]').click();
  await expect(popup(page, 'Pay Rent').getByRole('alert')).toHaveText('Couldn’t save. Try again.');
  await savePlan(popup(page, 'Pay Rent'));
  const paid = await savedRecords(page);
  expect(Object.values(paid).filter((r) => r.kind === 'expense')).toHaveLength(1);

  // Undoing the Undo: the payment and the next copy come back together, or neither does.
  const paidList = button(page, 'Paid · 1');
  for (const type of ['school', 'transaction']) {
    await expect(paidList.or(button(page, 'Coming up'))).toBeVisible();
    if (await paidList.isVisible()) await paidList.click(); // the second time, the Paid list is already showing
    await button(page, 'Move Rent back to Coming up').click();
    await expect(toast(page)).toContainText('Rent is back in Coming up');
    const moved = await savedRecords(page);
    await failOn(type);
    await button(toast(page), 'Undo').click();
    await expect(toast(page)).toContainText('Couldn’t save. Try again.');
    await expect(toast(page).locator('svg.lucide-info')).toHaveCount(1);
    expect(await savedRecords(page), `after a ${type} failed`).toEqual(moved);
    await button(toast(page), 'Dismiss').click();
    await button(page, 'Mark paid: Rent').click();
    await savePlan(popup(page, 'Pay Rent'));
    await expect(toast(page).locator('svg.lucide-check')).toHaveCount(1);
  }
});

test('a phone on its side: the calculator and the add button can be reached', async ({ page, context }) => {
  await openPlan(page, context);
  await page.setViewportSize({ width: 844, height: 390 });
  const dialog = await addToPlan(page, 'Bill', { Amount: '300', 'What for?': 'Rent' }, { save: false });
  await settled(dialog);
  await button(dialog, 'Equals').click({ trial: true, timeout: 5000 });
  await dialog.locator('button[type="submit"]').click({ trial: true, timeout: 5000 });
});

test('the Next baon circle sits on the same line as the other rows, clear of its words', async ({ page, context }) => {
  await openPlan(page, context);
  await addToPlan(page, 'Bill', { Amount: '300', 'What for?': 'Rent', Due: '2026-11-18' }, { aside: false });
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const [row, baon] = await page.locator('.plan-row').evaluateAll((rows) => rows.map((r) => {
      const circle = r.querySelector('.plan-rail > *')?.getBoundingClientRect(), words = [...r.children].at(-1)?.getBoundingClientRect();
      return { middle: (circle?.x ?? 0) + (circle?.width ?? 0) / 2, gap: (words?.x ?? 0) - (circle?.right ?? 0) };
    }));
    expect(Math.abs(baon.middle - row.middle), `${width}px`).toBeLessThan(1);
    expect(baon.gap, `${width}px`).toBeGreaterThanOrEqual(5.5);
  }
});

test('the add and edit windows fit small phones: Save in view, only the fields scroll, nothing cut or covered', async ({ page, context }) => {
  test.slow();
  await openPlan(page, context);
  await addToPlan(page, 'Bill', { Amount: '300', 'What for?': 'Rent', Due: '2026-11-18' }, { aside: false });
  for (const [width, height] of [[320, 640], [375, 667], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const dialog = await addToPlan(page, 'Bill', { Amount: '1234567.89' }, { save: false });
    for (const tab of ['Bill', 'School', 'Utang', 'Goal', 'Limit']) {
      await dialog.getByRole('tab', { name: tab, exact: true }).click();
      await fits(dialog, dialog.locator('button[type="submit"]'), `${tab} at ${width}px`);
    }
    await page.keyboard.press('Escape');
    await button(page, 'Rent').click();
    await fits(popup(page, 'Edit Rent'), button(popup(page, 'Edit Rent'), 'Save'), `Edit at ${width}px`);
    await page.keyboard.press('Escape');
  }
});

test.describe('desktop', () => {
  test.use({ isMobile: false, hasTouch: false }); // a real mouse and keyboard, so the calculator starts hidden

  test('typing and Enter add a bill; the calculator opens beside the form', async ({ page, context }) => {
    await openPlan(page, context);
    await page.setViewportSize({ width: 1440, height: 900 });
    await button(page, 'Add to Plan').click();
    const dialog = popup(page, 'Add to Plan'), pad = dialog.getByRole('group', { name: 'Calculator', exact: true });
    await settled(dialog);
    const box = async (part) => { const b = await part.boundingBox(); if (!b) throw new Error('not on screen'); return b; };
    const sheet = dialog.locator(':scope > div');
    await expect(pad).toBeHidden();
    const narrow = (await box(sheet)).width;
    await page.keyboard.type('250+49');
    await showsAmount(dialog, '₱299');
    await button(dialog, 'Calculator').click();
    await expect(pad).toBeVisible();
    await expect.poll(async () => Math.round((await box(sheet)).width)).toBeGreaterThan(Math.round(narrow) + 250);
    expect((await box(pad)).x).toBeGreaterThan((await box(dialog.getByLabel('Due'))).x);
    for (const tab of ['Bill', 'School', 'Utang', 'Goal', 'Limit']) {
      await dialog.getByRole('tab', { name: tab, exact: true }).click();
      await fits(dialog, dialog.locator('button[type="submit"]'), tab);
    }
    await dialog.getByRole('tab', { name: 'Bill', exact: true }).click();

    await page.keyboard.press('Enter'); // no name yet
    await expect(dialog.getByLabel('What for?')).toBeFocused();
    await page.keyboard.type('Dorm 2'); // digits go to the name now
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(toast(page)).toContainText('Dorm 2 added');
    await expect(region(page, 'Coming up')).toContainText('₱299');
    await expect(button(page, 'Add to Plan')).toBeFocused();

    // A year with too many digits must not break the window.
    await button(page, 'Add to Plan').click();
    await settled(dialog);
    await page.keyboard.type('50');
    await dialog.getByLabel('Due').focus();
    await page.keyboard.press('Tab');
    await dialog.getByLabel('Due').press('1');
    await page.keyboard.type('11820277');
    await expect(dialog.getByLabel('What for?')).toBeVisible();
    await page.keyboard.press('Escape');

    // No room beside it: below the amount. A press that starts inside never closes the window.
    await page.setViewportSize({ width: 700, height: 900 });
    await button(page, 'Add to Plan').click();
    await settled(dialog);
    await expect(pad).toBeVisible(); // still open: it was left that way
    expect((await box(pad)).y).toBeGreaterThan((await box(button(dialog, 'Calculator'))).y);
    await fits(dialog, dialog.locator('button[type="submit"]'), '700px');
    const name = await box(dialog.getByLabel('What for?'));
    await page.mouse.move(name.x + 20, name.y + 20);
    await page.mouse.down();
    await page.mouse.move(5, 5, { steps: 4 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();
  });
});

test.describe('records from an older Baon', () => {
  const noon = (day) => `${day}T12:00:00+08:00`;
  const school = (id, title, template, pesos, dueDate, status, extra = {}) => ['school', id, { id, title, template, estimatedCentavos: pesos * 100, dueDate, status, ...extra }];
  const tx = (id, kind, pesos, day, extra = {}) => ['transaction', id, { id, kind, amountCentavos: pesos * 100, walletId: 'gcash', occurredAt: noon(day), ...extra }];
  const OLD = [
    ['wallet', 'gcash', { id: 'gcash', name: 'GCash', type: 'spending', openingCentavos: 500000, archived: false }],
    ['wallet', 'w-laptop', { id: 'w-laptop', name: 'MariBank', type: 'savings', openingCentavos: 300000, goalName: 'Laptop', goalCentavos: 2000000, interestRate: 3.25, color: '#112233', design: 'dots', archived: false }], // no date
    ['wallet', 'w-trip', { id: 'w-trip', name: 'Alkansya', type: 'savings', openingCentavos: 10000, goalCentavos: 50000, goalDate: '2026-11-01', archived: false }], // no name, its date passed
    ['settings', 'allowance', { amountCentavos: 150000, frequency: 'weekly', nextDate: '2026-11-22', countClassDays: true, classWeekdays: [1, 2, 3, 4, 5], breaks: [{ from: '2026-10-26', to: '2026-10-30' }, { from: '2026-11-15', to: '2026-11-18' }] }],
    ['settings', 'own-categories', [{ id: 'own-milk', label: 'Milk tea' }, { id: 'own-old', label: 'Comics', removed: true }]],
    ['settings', 'category-limits', { snacks: 20000, 'own-milk': 15000, food: 30000 }],
    school('s-plan', 'PE uniform', 'uniform', 450, '2026-11-20', 'planned'),
    school('s-aside', 'Thesis printing', 'printing', 150, '2026-11-18', 'setAside'),
    school('s-week', 'Load promo', 'other', 99, '2026-11-15', 'planned', { repeat: 'weekly' }),
    school('s-month', 'Dorm rent', 'other', 3000, '2026-11-30', 'setAside', { repeat: 'monthly' }),
    school('s-paid', 'Field trip', 'trip', 250, '2026-11-10', 'setAside'),
    school('s-sub', 'Spotify', 'other', 149, '2026-11-05', 'setAside', { repeat: 'monthly' }),
    school('s-sub2', 'Spotify', 'other', 149, '2026-12-05', 'setAside', { repeat: 'monthly' }), // the old copy: set aside by itself
    tx('pay-trip', 'expense', 260, '2026-11-10', { categoryId: 'school', note: 'Field trip', linkedId: 's-paid' }),
    tx('pay-sub', 'expense', 149, '2026-11-05', { categoryId: 'school', note: 'Spotify', linkedId: 's-sub' }),
    tx('mia', 'borrow', 200, '2026-11-08', { person: 'Mia', dueDate: '2026-11-17', note: 'Lunch money' }),
    tx('mia-part', 'repay', 50, '2026-11-12', { person: 'Mia', linkedId: 'mia' }),
    tx('carlo', 'borrow', 80, '2026-11-09', { person: 'Carlo' }), // no date
    tx('kiel', 'lend', 150, '2026-11-07', { person: 'Kiel' }),
    tx('kiel-part', 'collect', 50, '2026-11-12', { person: 'Kiel', linkedId: 'kiel' }),
    tx('chips', 'expense', 170, '2026-11-13', { categoryId: 'snacks' }),
    tx('tea', 'expense', 160, '2026-11-13', { categoryId: 'own-milk' }),
  ];
  const ids = OLD.map(([, id]) => id);
  const old = Object.fromEntries(OLD.map(([, id, data]) => [id, data]));
  /** The saved records, only the old ones. */
  const oldNow = async (page) => Object.fromEntries(Object.entries(await savedRecords(page)).filter(([id]) => ids.includes(id)));

  test.beforeEach(async ({ page, context }) => {
    await setUp(page, context);
    await savedRecords(page, OLD);
    await page.goto('/plan');
    await expect(button(page, 'PE uniform')).toBeVisible();
  });

  test('everything shows in the new layout, and opening it changes nothing', async ({ page }) => {
    expect(await lines(page)).toEqual([
      'Load promo | 1 day late | ₱99 | Set aside', // planned: nothing set aside
      'Pay back Mia | Tomorrow | ₱150 | Paid',
      'Thesis printing | In 2 days | ₱150 | Paid',
      'PE uniform | In 4 days | ₱450 | Set aside',
      'Next baon',
      'Dorm rent | In 14 days | ₱3,000 | Paid',
      'Spotify | In 19 days | ₱149 | Paid',
      'Pay back Carlo | Anytime | ₱80 | Paid',
    ]);
    await expect(hero(page)).toContainText('₱849to pay');
    await expect(hero(page)).toContainText('₱300 ready');
    await expect(hero(page)).toContainText('₱549 not set aside');
    await expect(button(page, 'Class days: Break, Nov 15 to Nov 18. Edit')).toBeVisible();
    await expect(region(page, 'Savings goals').getByRole('listitem')).toHaveText(['Alkansya' + 'Date passed' + '20%', 'Laptop' + '₱17,000 to go' + '15%']);
    await expect(region(page, 'Category limits').getByRole('listitem')).toHaveText(['Milk tea₱10 over', 'Snacks₱30 left', 'Food₱300 left']);
    await button(page, 'You owe ₱230, show the records').click();
    await expect(region(page, 'Utang').getByRole('listitem')).toHaveText(['Mia₱150Paid', 'Carlo₱80Paid']);
    await button(page, 'Owed to you ₱100, show the records').click();
    await expect(region(page, 'Utang').getByRole('listitem')).toHaveText(['Kiel₱100Paid']);
    await button(page, 'Paid · 3').click();
    expect(await lines(page, 'Paid')).toEqual(['Pay back Mia | Paid back | ₱50 | Undo', 'Field trip | Paid | ₱260 | Undo', 'Spotify | Paid | ₱149 | Undo']);
    await button(page, 'Coming up').click();

    // Open and close everything, visit the other pages, and load again: the records are still exactly the old ones.
    for (const name of ['Load promo', 'Pay back Mia', 'Dorm rent', 'Pay back Carlo', 'Mark paid: Thesis printing', 'Milk tea', 'Snacks', 'Class days: Break, Nov 15 to Nov 18. Edit']) {
      await button(page, name).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    for (const tab of ['Home', 'History', 'Me', 'Plan']) await go(page, tab);
    await page.reload();
    await expect(button(page, 'PE uniform')).toBeVisible();
    expect(await oldNow(page)).toEqual(old);
  });

  test('changing one of each keeps every other field, and Undo gives the old record back', async ({ page }) => {
    /** Changes one record by its name: only `id` may change, into `expected`; Undo must restore it exactly. */
    async function change(part, name, title, edit, id, expected) {
      await test.step(title, async () => {
        await region(page, part).getByRole('button', { name }).first().click();
        await edit(popup(page, title));
        await savePlan(popup(page, title));
        await expect.poll(() => oldNow(page)).toEqual({ ...old, [id]: expected });
        await button(toast(page), 'Undo').click();
        await expect.poll(() => oldNow(page)).toEqual(old);
      });
    }
    const fill = (boxes) => (dialog) => fillPlan(dialog, boxes);
    await change('Coming up', 'PE uniform', 'Edit PE uniform', fill({ 'What for?': 'PE shirt' }), 's-plan', { ...old['s-plan'], title: 'PE shirt', kind: 'school', categoryId: 'school', walletId: 'gcash' });
    await change('Coming up', /^Thesis printing$/, 'Edit Thesis printing', fill({ Due: '2026-11-19' }), 's-aside', { ...old['s-aside'], dueDate: '2026-11-19', kind: 'school', categoryId: 'school', walletId: 'gcash' });
    await change('Coming up', /^Load promo$/, 'Edit Load promo', fill({ Due: '2026-11-17' }), 's-week', { ...old['s-week'], dueDate: '2026-11-17', kind: 'bill', categoryId: 'load', walletId: 'gcash' });
    const { repeat: _, ...once } = old['s-month'];
    await change('Coming up', /^Dorm rent$/, 'Edit Dorm rent', (dialog) => dialog.getByRole('button', { name: /^Once/ }).click(), 's-month', { ...once, kind: 'bill', categoryId: 'other', walletId: 'gcash' });
    await change('Coming up', /^Pay back Mia$/, 'Edit Mia', fill({ Amount: '220' }), 'mia', { ...old.mia, amountCentavos: 22000 });
    await change('Coming up', /^Pay back Carlo$/, 'Edit Carlo', fill({ 'Pay back by': '2026-12-01' }), 'carlo', { ...old.carlo, dueDate: '2026-12-01' });
    await change('Savings goals', /^Laptop/, 'Edit Laptop', fill({ Amount: '18000' }), 'w-laptop', { ...old['w-laptop'], goalCentavos: 1800000 });
    await change('Category limits', 'Snacks', 'Edit Snacks limit', fill({ Amount: '250' }), 'category-limits', { ...old['category-limits'], snacks: 25000 });
    await change('Category limits', 'Milk tea', 'Edit Milk tea limit', fill({ Amount: '175' }), 'category-limits', { ...old['category-limits'], 'own-milk': 17500 });
    await test.step('class days', async () => {
      await page.getByRole('button', { name: /^Class days: / }).click();
      await button(popup(page, 'Class days'), 'Saturday').click();
      await savePlan(popup(page, 'Class days'));
      await expect.poll(() => oldNow(page)).toEqual({ ...old, allowance: { ...old.allowance, classWeekdays: [1, 2, 3, 4, 5, 6] } });
    });
  });

  test('undoing an old payment keeps the next copy that has money set aside', async ({ page }) => {
    await button(page, 'Paid · 3').click();
    await button(page, 'Move Spotify back to Coming up').click();
    const { 'pay-sub': payment, ...rest } = old;
    await expect.poll(() => oldNow(page)).toEqual(rest);
    await button(toast(page), 'Undo').click();
    await expect.poll(() => oldNow(page)).toEqual({ ...rest, 'pay-sub': payment });
  });

  test('five goals, long names and big amounts fit from 320px to desktop, light and dark', async ({ page }) => {
    test.slow();
    const LONG = 'Extraordinarilylongnamewithoutspaces1234';
    await savedRecords(page, [
      ...[1, 2, 3].map((n) => ['wallet', `w${n}`, { id: `w${n}`, name: `${LONG.slice(0, 38)}${n}`, type: 'savings', openingCentavos: 999999999, goalName: LONG, goalCentavos: 999999999, archived: false }]),
      ['wallet', 'gcash', { ...old.gcash, openingCentavos: 999999999 }],
      school('s-long', LONG, 'other', 9999999.99, '2026-11-20', 'planned'),
      tx('long', 'borrow', 9999999.99, '2026-11-10', { person: LONG }),
      tx('long2', 'lend', 999999.99, '2026-11-10', { person: LONG }),
      ['settings', 'category-limits', { 'own-milk': 999999999, food: 999999999 }],
    ]);
    for (const [width, height] of [[320, 700], [390, 844], [768, 1024], [1440, 900]]) {
      for (const colorScheme of /** @type {const} */ (['light', 'dark'])) {
        await test.step(`${width}px ${colorScheme}`, async () => {
          await page.setViewportSize({ width, height });
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
          await page.reload();
          await expect(region(page, 'Savings goals').getByRole('listitem')).toHaveCount(5);
          await region(page, 'Utang').getByRole('button', { name: /^You owe.*show the records$/ }).click();
          const found = await page.evaluate(() => {
            const wide = document.documentElement.clientWidth, out = [];
            for (const el of document.querySelectorAll('main button, main span, main p, main b, main h2, main li')) {
              const box = el.getBoundingClientRect();
              if (box.width && !el.closest('[aria-hidden]') && (box.right > wide + 1 || box.left < -1)) out.push(el.textContent?.slice(0, 30));
            }
            return { sideways: document.documentElement.scrollWidth > wide, out };
          });
          expect(found).toEqual({ sideways: false, out: [] });
        });
      }
    }
  });
});
