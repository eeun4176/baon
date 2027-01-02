// @ts-check
/*
 * add-entry.spec.js · The Add window in the browser, with a fake Neon (tests/fake-neon.js).
 * Phone and tablet: the number pad's keys, the pad stepping aside while typing a note, a wallet that is short,
 * which wallets each list offers, moving between savings, hidden balances, editing, and Home's empty states.
 * Desktop: typing with no click, Home updating at once, dividing by 0, Esc order, the remembered calculator.
 * The sums themselves are tested in src/add/keypad.test.ts. Sizes of small phones: usability.spec.js.
 */
import { test, expect } from '@playwright/test';
import { addExpense, amountsIn, live, savedRecords, setUp, setUpWallets, settled, showsAmount, walletOf } from './steps.js';

// The parts of Home and of the Add window these tests look at.
const todayCard = (page) => page.getByRole('region', { name: 'Today', exact: true });
const entriesOf = (page) => page.getByRole('region', { name: 'Today’s entries', exact: true });
const addWindow = (page) => page.getByRole('dialog', { name: 'Add', exact: true });
const pad = (dialog) => dialog.getByRole('group', { name: 'Calculator', exact: true });
const button = (dialog, name) => dialog.getByRole('button', { name, exact: true });

/** The closed wallet's total on Home. */
const showsTotal = (page, total) => expect(walletOf(page).getByText(total, { exact: true }).filter({ visible: true }).first()).toBeVisible();

/** Opens the Add window from Home's Today card and waits until it stops sliding. */
async function openAdd(page) {
  await todayCard(page).getByRole('button', { name: 'Add entry', exact: true }).click();
  await settled(addWindow(page));
  return addWindow(page);
}

/** Presses number pad keys by name. */
async function press(dialog, ...keys) {
  for (const key of keys) await button(dialog, key).click();
}

/** Opens a wallet list ("Pay from", "From"…) and returns it. */
async function openList(dialog, label) {
  await dialog.getByRole('button', { name: new RegExp(`^${label}: `) }).click();
  const list = dialog.getByRole('listbox', { name: label, exact: true });
  await expect(list).toBeVisible();
  return list;
}

/** One wallet in an open list ("Cash" is not "Cash savings" or "GCash"). */
const option = (list, wallet) => list.getByRole('option', { name: wallet === 'Cash' ? /\bCash(?! savings)/ : wallet });

/** Picks a wallet and waits until it's the one shown. */
async function pickWallet(dialog, label, wallet) {
  await option(await openList(dialog, label), wallet).click();
  await expect(dialog.getByRole('listbox')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: `${label}: ${wallet}, ` })).toBeVisible();
}

test('the number pad starts open on a touch tablet, and its keys work out the amount', async ({ page, context }) => {
  test.slow(); // about 30 key presses; WebKit on a PC draws the blurred page behind without the graphics card
  await setUp(page, context);
  await page.setViewportSize({ width: 820, height: 1180 });
  const dialog = await openAdd(page);
  await expect(pad(dialog)).toBeVisible();
  await expect(button(dialog, 'Calculator')).toHaveAttribute('aria-pressed', 'true');

  await press(dialog, '2', 'Plus', '3', 'Times', '4');
  await showsAmount(dialog, '₱14');
  await press(dialog, 'Equals', 'Backspace'); // 14 → 1
  await showsAmount(dialog, '₱1');
  await press(dialog, 'Clear all');
  await showsAmount(dialog, '₱0');
  await press(dialog, '2', '00', 'Plus', '1', '0', 'Percent');
  await showsAmount(dialog, '₱220');
  await press(dialog, 'Clear all', '5', '0', 'Minus', '9', 'Divide', '2');
  await showsAmount(dialog, '₱45.50');
  await press(dialog, 'Clear all', '1', '5', 'Point', '2', '5');
  await showsAmount(dialog, '₱15.25');
  await expect(button(dialog, 'Save ₱15.25')).toBeVisible();
});

test('phone: the sheet only slides up; it never jumps past its place', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 390, height: 844 });
  // Focusing a button that is still below the screen once scrolled the window while it was sliding.
  await page.evaluate(() => {
    window.jumped = 0;
    const look = () => {
      window.jumped = Math.max(window.jumped, document.querySelector('dialog')?.scrollTop ?? 0);
      requestAnimationFrame(look);
    };
    look();
  });
  await openAdd(page);
  expect(await page.evaluate(() => window.jumped)).toBe(0);
});

test('phone: the pad steps aside while typing a note, and the next tap on a category counts', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = await openAdd(page);
  await press(dialog, '1', '5');
  await expect(pad(dialog)).toBeVisible();

  await dialog.getByLabel('Note').tap();
  await expect(pad(dialog)).toBeHidden();
  await expect(button(dialog, 'Save ₱15')).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.type('Jeep 2');
  await expect(dialog.getByLabel('Note')).toHaveValue('Jeep 2');
  await showsAmount(dialog, '₱15'); // the 2 went to the note

  // A real tap: the pad comes back under the finger, so the tap must not land on something else.
  await dialog.getByRole('radio', { name: 'Food' }).tap();
  await expect(dialog.getByRole('radio', { name: 'Food' })).toBeChecked();
  await expect(pad(dialog)).toBeVisible();
  await showsAmount(dialog, '₱15');

  await dialog.getByRole('switch', { name: 'Split the bill' }).tap();
  await dialog.getByRole('textbox', { name: 'Who are you splitting with?' }).tap();
  await expect(pad(dialog)).toBeHidden();
});

test('phone: when the wallet is short, the amount and both choices fit in place of Save, and the pad can come back', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 320, height: 568 }); // the smallest phone
  const dialog = await openAdd(page);
  await press(dialog, '2', '00', '0');
  await expect(dialog.getByRole('button', { name: 'Pay from: Cash, Short by ₱1,000', exact: true })).toBeVisible();
  await button(dialog, 'Save ₱2,000').click();
  const anyway = button(dialog, 'Save anyway');
  await expect(anyway).toBeVisible();
  await settled(dialog);
  for (const part of [dialog.getByRole('status').filter({ hasText: 'Amount: ₱2,000' }), dialog.getByRole('button', { name: /^Add the missing ₱1,000/ }), anyway, button(dialog, 'Change the amount')]) {
    await expect(part).toBeInViewport({ ratio: 0.99 });
  }

  await expect(button(dialog, 'Save ₱2,000')).toBeHidden(); // the choices took its place

  await button(dialog, 'Change the amount').click();
  await expect(anyway).toHaveCount(0);
  await press(dialog, 'Backspace', '5'); // 2000 → 200 → 2005
  await showsAmount(dialog, '₱2,005');
  await button(dialog, 'Save ₱2,005').click();
  await anyway.click();
  await expect(dialog).toBeHidden();
  await showsTotal(page, '−₱1,005');
});

test('Pay from and Put it in list spending wallets only; Move lists every wallet and can swap them', async ({ page, context }) => {
  test.slow(); // the longest one here: adds wallets, then opens six lists
  await setUpWallets(page, context); // spending: Cash, BPI, GCash · savings: Cash savings, MariBank
  await live(walletOf(page), 'link', 'Move money').click(); // from Home's wallet: the same window, on Move
  const dialog = addWindow(page);
  await settled(dialog);
  const tab = (name) => dialog.getByRole('tab', { name, exact: true });
  await expect(tab('Move')).toHaveAttribute('aria-selected', 'true');
  for (const side of ['From', 'To']) {
    const list = await openList(dialog, side);
    await expect(list.getByRole('option')).toHaveCount(5);
    for (const wallet of ['Cash', 'BPI', 'GCash', 'Cash savings', 'MariBank']) await expect(option(list, wallet)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
  }

  const sides = async (from, to) => {
    await expect(dialog.getByRole('button', { name: `From: ${from}, ` })).toBeVisible();
    await expect(dialog.getByRole('button', { name: `To: ${to}, ` })).toBeVisible();
  };
  await pickWallet(dialog, 'From', 'MariBank');
  await pickWallet(dialog, 'To', 'BPI');
  await pickWallet(dialog, 'To', 'MariBank'); // the other side's wallet: they trade places
  await sides('BPI', 'MariBank');
  await button(dialog, 'Swap From and To').click();
  await sides('MariBank', 'BPI');

  for (const [name, label] of [['Expense', 'Pay from'], ['Money in', 'Put it in']]) {
    await tab(name).click();
    await expect(dialog.getByRole('button', { name: `${label}: MariBank` })).toHaveCount(0); // savings can't stay picked
    const list = await openList(dialog, label);
    await expect(list.getByRole('option')).toHaveCount(3);
    for (const wallet of ['Cash', 'BPI', 'GCash']) await expect(option(list, wallet)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
  }
});

test('moving from one savings wallet to another leaves the daily budget alone', async ({ page, context }) => {
  await setUpWallets(page, context, [['MariBank', '300', 'Savings']]);
  /** Every amount on the Today card: left today, left until the next allowance, this week. */
  const budget = async () => (await todayCard(page).innerText()).match(/₱\s*[\d,.]+/g);
  const before = await budget();
  expect(before?.length).toBeGreaterThan(1);

  const dialog = await openAdd(page);
  await dialog.getByRole('tab', { name: 'Move', exact: true }).click();
  await pickWallet(dialog, 'From', 'MariBank');
  await pickWallet(dialog, 'To', 'Cash savings');
  await expect(button(dialog, 'Move money')).toHaveAttribute('aria-disabled', 'true');
  await press(dialog, '5', '0');
  await button(dialog, 'Move ₱50').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Moved ₱50 to Cash savings', { exact: true })).toBeVisible();

  await expect(entriesOf(page).getByRole('listitem')).toHaveCount(1);
  expect(await budget()).toEqual(before);
  await live(walletOf(page), 'button', 'Show cards').click();
  for (const balance of ['₱250', '₱50']) await showsTotal(page, balance); // MariBank, then Cash savings
});

test('balances hidden on Home stay hidden in the Add window, also when the wallet is short', async ({ page, context }) => {
  await setUp(page, context);
  await live(walletOf(page), 'button', 'Hide balances').click();
  await expect(live(walletOf(page), 'button', 'Show balances')).toHaveCount(1);
  const dialog = await openAdd(page);
  const payFrom = button(dialog, 'Pay from: Cash, ₱ ••••');
  await expect(payFrom).toBeVisible();
  await press(dialog, '5', '0');
  await expect(payFrom).toBeVisible();
  await press(dialog, '00'); // ₱5,000, more than there is
  await showsAmount(dialog, '₱5,000');
  await expect(payFrom).toBeVisible();
  expect(await amountsIn(await openList(dialog, 'Pay from'))).toEqual([]);
  await page.keyboard.press('Escape');
  await dialog.getByRole('tab', { name: 'Move', exact: true }).click();
  await expect(button(dialog, 'From: Cash, ₱ ••••')).toBeVisible();
  await expect(button(dialog, 'To: Cash savings, ₱ ••••')).toBeVisible();

  // The two choices and the saved message don't say how much was missing, or the balance could be worked out.
  await dialog.getByRole('tab', { name: 'Expense', exact: true }).click();
  await button(dialog, 'Save ₱5,000').click();
  await expect(dialog.getByRole('alert')).toContainText('Cash doesn’t have enough.');
  expect(await amountsIn(dialog.getByRole('alert'))).toEqual([]);
  await button(dialog, 'Add the missing money in, then save').click();
  await expect(page.getByText('Added the missing money to Cash · Saved ₱5,000 · Fare')).toBeVisible();
});

test('editing a move to a wallet that was removed leaves its money where it was', async ({ page, context }) => {
  test.slow();
  await setUpWallets(page, context, [['BPI', '0']]);
  for (const [from, to] of [['Cash', 'BPI'], ['BPI', 'Cash']]) { // there and back, so BPI is empty and can go
    await page.goto('/?add=1&mode=transfer');
    const dialog = addWindow(page);
    await settled(dialog);
    if (!(await dialog.getByRole('button', { name: `From: ${from}, ` }).isVisible())) await pickWallet(dialog, 'From', from);
    if (!(await dialog.getByRole('button', { name: `To: ${to}, ` }).isVisible())) await pickWallet(dialog, 'To', to);
    await press(dialog, '1', '00');
    await dialog.getByLabel('Note').fill(`To ${to}`);
    await button(dialog, 'Move ₱100').click();
    await expect(dialog).toBeHidden();
  }
  await page.goto('/me');
  await page.getByRole('button', { name: /^Edit BPI/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove wallet' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.goto('/');
  await entriesOf(page).getByRole('button', { name: /^To BPI/ }).click();
  const edit = page.getByRole('dialog', { name: 'Edit entry' });
  await expect(edit.getByRole('button', { name: /^To: BPI/ })).toBeVisible();
  await edit.getByLabel('Note').fill('Fixed note');
  await button(edit, 'Save changes').click();
  await expect(edit).toBeHidden();
  await showsTotal(page, '₱1,000');
});

test('an entry can be edited: its amount and its day', async ({ page, context }) => {
  await setUp(page, context);
  await addExpense(page, 50, 'Food', 'Lunch test');
  await entriesOf(page).getByRole('button', { name: /^Lunch test, −₱50/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit entry' });
  await settled(dialog);
  await showsAmount(dialog, '₱50');
  await expect(dialog.getByLabel('Note')).toHaveValue('Lunch test');
  await expect(dialog.getByRole('radio', { name: 'Food' })).toBeChecked();
  await press(dialog, 'Clear all', '8', '0');
  await expect(button(dialog, 'Pay from: Cash, ₱920 left')).toBeVisible(); // ₱1,000 − ₱80: the old ₱50 doesn't count
  await expect(dialog.getByText('Today', { exact: true })).toBeVisible();
  const yesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date(Date.now() - 86_400_000));
  await dialog.locator('input[type="date"]').fill(yesterday);
  await expect(dialog.getByText('Yesterday', { exact: true })).toBeVisible();
  await button(dialog, 'Save changes').click();
  await expect(dialog).toBeHidden();

  await showsTotal(page, '₱920');
  await expect(entriesOf(page)).toContainText('No entries yet today');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('button', { name: /^Lunch test, −₱80, Food/ })).toHaveCount(1);
});

test('empty Home sections say how to start, and make room once there is an entry', async ({ page, context }) => {
  await setUp(page, context);
  const entries = entriesOf(page);
  const headsUp = page.getByRole('region', { name: 'Heads up', exact: true });
  const ipon = page.getByRole('region', { name: 'Ipon cast', exact: true });
  const streak = (name) => page.getByRole('link', { name, exact: true });
  await expect(streak('No streak yet')).toHaveAttribute('data-tier', 'none');
  await expect(entries).toContainText('No entries yet today');
  await expect(headsUp).toContainText('All quiet');
  await expect(headsUp.getByRole('link', { name: 'Add a bill' })).toHaveAttribute('href', '/plan');
  await expect(ipon).toContainText('Plant your first ipon');
  await expect(ipon.getByRole('link', { name: 'Start saving' })).toHaveAttribute('href', '/plan');

  await addExpense(page, 50, 'Food', 'Lunch test');
  await expect(entries).not.toContainText('No entries yet today');
  await expect(entries.getByRole('listitem')).toHaveCount(1);
  await expect(streak('1-day streak')).toHaveAttribute('data-tier', 'orange');

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(entries).toContainText('No entries yet today');
  await expect(streak('No streak yet')).toBeVisible();
  await showsTotal(page, '₱1,000');
});

test('with no money yet, Today’s Add allowance opens Money in and fills the card', async ({ page, context }) => {
  await setUp(page, context, { cash: '0' });
  const today = todayCard(page);
  await expect(today.getByRole('button', { name: 'Add entry', exact: true })).toBeVisible();
  await expect(today.getByRole('button', { name: 'How it’s counted', exact: true })).toBeVisible();
  const addAllowance = today.getByRole('link', { name: 'Add allowance' });
  await addAllowance.click();
  const dialog = addWindow(page);
  await settled(dialog);
  await expect(dialog.getByRole('tab', { name: 'Money in', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(button(dialog, 'Add money')).toHaveAttribute('aria-disabled', 'true');
  await press(dialog, '1', '5', '00');
  await button(dialog, 'Add ₱1,500').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Added ₱1,500 · Allowance', { exact: true })).toBeVisible();
  await expect(addAllowance).toHaveCount(0);
  await showsTotal(page, '₱1,500');
  await expect(today.getByRole('button', { name: 'Add entry', exact: true })).toBeVisible();
  await expect(today.getByRole('button', { name: 'How it’s counted', exact: true })).toBeVisible();
});

test.describe('desktop', () => {
  test.use({ isMobile: false, hasTouch: false }); // a real mouse and keyboard, so the calculator starts hidden

  /** Setup at phone size (desktop skips the Welcome screen), then a wide window. */
  async function setUpDesktop(page, context, wallets = []) {
    await setUpWallets(page, context, wallets);
    await page.setViewportSize({ width: 1280, height: 800 });
  }

  test('typing 200+10% with no click saves ₱220, and Home changes at once', async ({ page, context }) => {
    await setUpDesktop(page, context);
    await page.evaluate(() => { document.body.dataset.sameVisit = 'yes'; }); // gone after a reload
    const dialog = await openAdd(page);
    await expect(button(dialog, 'Save expense')).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.type('200+10%');
    await showsAmount(dialog, '₱220');
    await expect(button(dialog, 'Pay from: Cash, ₱780 left')).toBeVisible();
    await expect(button(dialog, 'Save ₱220')).toBeEnabled();
    await page.keyboard.press('Enter');

    await expect(dialog).toBeHidden();
    await expect(page.getByText(/^Saved ₱220 · /)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeVisible();
    await expect(entriesOf(page).getByRole('listitem')).toHaveCount(1);
    await expect(entriesOf(page).getByRole('listitem')).toContainText('−₱220');
    await showsTotal(page, '₱780');
    await expect(page.locator('body')).toHaveAttribute('data-same-visit', 'yes');
  });

  test('Enter never saves a date that can’t be right: half-typed, a year like 0027, or a day to come', async ({ page, context }) => {
    await setUpDesktop(page, context);
    const dialog = await openAdd(page);
    await page.keyboard.type('50');
    for (const day of ['0027-01-05', '2099-01-05']) {
      await dialog.getByLabel('Date', { exact: true }).fill(day);
      await dialog.getByLabel('Date', { exact: true }).press('Enter');
      await expect(dialog.getByRole('alert')).toHaveText('Check the date.');
    }
    expect(Object.values(await savedRecords(page)).filter((r) => r.kind === 'expense')).toEqual([]);
  });

  test('numbers typed in "Last until" stay there, and amounts go up to seven digits', async ({ page, context }) => {
    await setUpDesktop(page, context);
    const dialog = await openAdd(page);
    await page.keyboard.type('1234567');
    await showsAmount(dialog, '₱1,234,567');
    await dialog.getByRole('tab', { name: 'Money in', exact: true }).click();
    await dialog.getByRole('radio', { name: 'Scholarship' }).click();
    await dialog.getByRole('switch', { name: 'Make it last until' }).click();
    await dialog.getByLabel('Last until', { exact: true }).click({ position: { x: 24, y: 20 } });
    await page.keyboard.type('15');
    await showsAmount(dialog, '₱1,234,567');
    await dialog.getByLabel('Last until', { exact: true }).fill('2099-01-05');
    await button(dialog, 'Add ₱1,234,567').click();
    await expect(dialog).toBeHidden();
    await showsTotal(page, '₱1,235,567');
  });

  test('a sum divided by 0 can’t be saved', async ({ page, context }) => {
    await setUpDesktop(page, context);
    const dialog = await openAdd(page);
    await page.keyboard.type('10/4'); // on Home, / jumps to the search box; here it must divide
    await showsAmount(dialog, '₱2.50');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('0');
    const save = button(dialog, 'Save expense');
    await expect(save).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Enter');
    await save.dispatchEvent('click'); // the button alone must refuse too
    await expect(dialog.getByRole('alert')).toBeVisible(); // it says why
    await expect(dialog).toBeVisible();
    await button(dialog, 'Close').click();
    await expect(dialog).toBeHidden();
    await expect(entriesOf(page)).toContainText('No entries yet today');
    await showsTotal(page, '₱1,000');
  });

  test('wallet list: Esc closes it before the window; arrows and Enter pick without saving', async ({ page, context }) => {
    await setUpDesktop(page, context, [['BPI', '500']]);
    const dialog = await openAdd(page);
    await page.keyboard.type('50');
    const list = await openList(dialog, 'Pay from');
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(dialog).toBeVisible();

    await openList(dialog, 'Pay from');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    await expect(button(dialog, 'Pay from: BPI, ₱450 left')).toBeVisible();
    await page.keyboard.type('0'); // typing still goes to the amount
    await showsAmount(dialog, '₱500');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(entriesOf(page)).toContainText('No entries yet today');
  });

  test('the calculator stays open or closed, as it was left', async ({ page, context }) => {
    await setUpDesktop(page, context);
    await page.goto('/?add=1');
    const dialog = addWindow(page);
    const toggle = button(dialog, 'Calculator');
    for (const open of [false, true, false]) {
      await expect(toggle).toHaveAttribute('aria-pressed', String(open));
      await expect(pad(dialog)).toBeVisible({ visible: open });
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(!open));
      await page.reload();
    }
  });
});
