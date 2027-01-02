// @ts-check
/*
 * wallets.spec.js · Adding and changing wallets in the browser, with a fake Neon (tests/fake-neon.js): the 3-step
 * Add wallet pop-up opened from Home (going back, sums, the card, groups, Undo), the one-page Edit wallet with its real
 * balance and one Undo, wallets an older Baon saved, and small and wide screens in light and dark.
 * The clock stands still on Monday Nov 16, 2026: 6 days to the next baon.
 */
import { test, expect } from '@playwright/test';
import { addExpense, addWallet, fits, live, nameBox, savedRecords, setUp, settled, showsAmount, startWallet, typeAmount, walletOf } from './steps.js';

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2026-11-16T12:00:00+08:00')));

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const adding = (page) => page.getByRole('dialog', { name: 'Add wallet', exact: true });
const editing = (page, name) => page.getByRole('dialog', { name: `Edit ${name}`, exact: true });
const saveOf = (dialog) => dialog.getByRole('button', { name: /^(Save|Match and save)$/ }); // it says "Match" while the real balance differs
const toast = (page) => page.getByRole('status').filter({ hasText: /./ });
const go = (page, tab) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: tab, exact: true }).click(); // not a fresh load: the toast stays
const openAdd = (page) => live(walletOf(page), 'button', 'Add wallet').click();
const heading = (page) => adding(page).getByRole('heading');
const byName = async (page, name) => Object.values(await savedRecords(page)).find((r) => r.name === name);
const group = (page, name) => walletOf(page).getByRole('button', { name: new RegExp(`^${name} ?\\d`) }).locator('xpath=../..');
/** Opens a wallet on Me by its name. */
const openEdit = (page, name) => page.getByRole('button', { name: new RegExp(`^Edit ${name}, `) }).and(page.locator(':visible')).click();

/** The wallets' total, and the daily budget on Home and on Plan, which must be the same. Ends on Home. */
async function money(page, budget) {
  await go(page, 'Plan');
  await page.getByRole('button', { name: /^Class days/ }).waitFor();
  const hero = page.getByRole('region', { name: 'Before your next baon', exact: true });
  await expect(hero).toContainText(`Daily budget ${budget} →`);
  await go(page, 'Home');
  await button(page, 'How it’s counted').click();
  await expect(page.getByRole('dialog', { name: 'How it’s counted', exact: true }).getByText(`₱0 spent of ${budget}`)).toBeVisible();
  await page.keyboard.press('Escape');
}
const PLANNED = ['school', 's1', { id: 's1', title: 'Org fee', template: 'org', estimatedCentavos: 6000, dueDate: '2026-11-20', status: 'planned' }]; // so Plan shows its daily budget

test('add a wallet from Home: going back keeps everything, sums work, and Undo takes it away', async ({ page, context }) => {
  test.slow(); // a whole visit, mostly calculator taps
  await setUp(page, context);
  await savedRecords(page, [PLANNED]);
  await page.reload();
  await money(page, '₱166');
  await openAdd(page);
  const dialog = adding(page), step = dialog.getByRole('progressbar'), next = button(dialog, 'Next');
  await expect(heading(page)).toHaveText('What is it for?');
  await expect(step).toHaveAttribute('aria-valuetext', 'Step 1 of 3');
  await expect(button(dialog, 'Back')).toHaveCount(0);
  await expect(dialog.locator('[aria-pressed="true"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: /^Savings/ }).click();

  await expect(heading(page)).toHaveText('How much is in it?');
  await expect(step).toHaveAttribute('aria-valuetext', 'Step 2 of 3');
  await expect(button(dialog, 'Start at ₱0')).toBeVisible();
  for (const [sum, why] of [['5-9', 'That’s below ₱0'], ['5/0', 'Can’t divide by 0']]) {
    await typeAmount(dialog, sum);
    await showsAmount(dialog, why);
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await next.click({ force: true }); // it looks faded, but says why
    await expect(dialog.getByRole('alert')).toHaveText(why);
    await expect(heading(page)).toHaveText('How much is in it?');
  }
  await typeAmount(dialog, '5000*2');
  await showsAmount(dialog, '₱10,000');
  await typeAmount(dialog, '250+49');
  await showsAmount(dialog, '₱299');
  await next.click();

  const card = dialog.getByRole('article'), save = button(dialog, 'Add wallet');
  await expect(heading(page)).toHaveText('Name your wallet');
  await expect(card).toContainText('₱299');
  await expect(card.getByText('Savings')).toHaveCount(2); // its type and its bottom line
  await expect(save).toBeDisabled();
  await button(dialog, 'BPI').click(); // a quick name
  await expect(nameBox(dialog)).toHaveValue('BPI');
  await dialog.getByLabel('Interest a year').fill('4.25');
  await dialog.getByRole('radio', { name: 'Yellow' }).click();
  await expect(card).toContainText('4.25% a year');
  await expect(card).toHaveCSS('color', /^(rgb\((20|29|30), (20|31), (20|30)\)|color)/); // dark text on yellow

  await button(dialog, 'Back').click();
  await showsAmount(dialog, '₱299');
  await button(dialog, 'Back').click();
  await expect(dialog.locator('[aria-pressed="true"]')).toHaveText(/^Savings/);
  await dialog.getByRole('button', { name: /^Spending/ }).click();
  await showsAmount(dialog, '₱299');
  await next.click();
  await expect(nameBox(dialog)).toHaveValue('BPI');
  await expect(dialog.getByLabel('Interest a year')).toHaveValue('4.25');
  await expect(dialog.getByRole('radio', { name: 'Yellow' })).toBeChecked();
  await save.click();

  await expect(dialog).toBeHidden();
  await expect(toast(page)).toContainText('Added BPI · ₱299');
  await expect(walletOf(page)).toContainText('₱1,299');
  const { id, ...saved } = await byName(page, 'BPI');
  expect(saved).toEqual({ name: 'BPI', type: 'spending', openingCentavos: 29900, interestRate: 4.25, color: '#F5A524', archived: false });
  await button(toast(page), 'Undo').click();
  await expect(walletOf(page)).not.toContainText('₱1,299');
  await expect.poll(async () => (await byName(page, 'BPI')).archived).toBe(true);
  await money(page, '₱166');

  await openAdd(page); // fresh again
  await expect(heading(page)).toHaveText('What is it for?');
  await expect(dialog.locator('[aria-pressed="true"]')).toHaveCount(0);
  await dialog.getByRole('button', { name: /^Spending/ }).click();
  await expect(button(dialog, 'Start at ₱0')).toBeVisible();
  await page.keyboard.press('Escape');
  await addWallet(page, 'Maya', '200');
  await money(page, '₱200'); // 1,200 ÷ 6
});

test('₱0 and a sum that ends at ₱0 are fine, and a double tap adds one wallet', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'GCash', '0');
  await expect(toast(page)).toContainText('Added GCash · ₱0');
  const dialog = await startWallet(page, '5-5');
  await expect(dialog.getByRole('article')).toContainText('₱0');
  await nameBox(dialog).fill(' My   own  bank ');
  await button(dialog, 'Add wallet').evaluate((el) => new Promise((resolve) => { el.click(); setTimeout(() => resolve(el.click()), 0); }));
  await expect(dialog).toBeHidden();
  const all = Object.values(await savedRecords(page)).filter((r) => r.name === 'My own bank');
  expect(all).toHaveLength(1);
  expect(all[0].openingCentavos).toBe(0);
});

test('a name Baon doesn’t know goes where the student says; a name it knows decides for itself', async ({ page, context }) => {
  await setUp(page, context);
  const wallet = walletOf(page), dialog = adding(page), kind = (name) => button(dialog, name);
  await live(wallet, 'button', 'Show cards').click();
  await live(wallet, 'button', 'Add a bank').click(); // the tile says it's a bank
  await dialog.getByRole('button', { name: /^Savings/ }).click();
  await button(dialog, 'Start at ₱0').click();
  await expect(dialog.getByRole('group', { name: 'Quick names' })).toBeVisible();
  await nameBox(dialog).fill('Rural coop');
  await expect(dialog.getByRole('group', { name: 'Quick names' })).toHaveCount(0);
  await expect(kind('a bank')).toHaveAttribute('aria-pressed', 'true');
  await button(dialog, 'Add wallet').click();
  await expect(group(page, 'Banks')).toContainText('Rural coop');
  await expect(live(wallet, 'button', 'Add a bank')).toHaveCount(0);
  expect(await byName(page, 'Rural coop')).toMatchObject({ group: 'banks', type: 'savings' });

  await wallet.getByRole('button', { name: /^Banks/ }).click(); // folded: a new wallet there opens it again
  for (const [name, pick, place, saved] of /** @type {const} */ ([['School pay', 'an e-wallet', 'E-wallets', 'ewallets'], ['Alkansya', null, 'Other', undefined], ['GoTyme', null, 'Banks', undefined]])) {
    await startWallet(page, '0');
    await nameBox(dialog).fill(name);
    if (name === 'GoTyme') await expect(kind('a bank')).toHaveCount(0);
    else for (const other of ['a bank', 'an e-wallet']) await expect(kind(other)).toHaveAttribute('aria-pressed', 'false');
    if (pick) await kind(pick).click();
    await button(dialog, 'Add wallet').click();
    await expect(dialog).toBeHidden();
    await expect(group(page, place).getByText(name, { exact: true })).toBeVisible();
    expect((await byName(page, name)).group).toBe(saved);
  }
  await page.reload();
  await live(wallet, 'button', 'Show cards').click();
  await expect(group(page, 'E-wallets')).toContainText('School pay');
});

test('a name already used, a second account at a bank, and too much interest are caught', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'BPI', '500');
  const dialog = await startWallet(page, '100'), save = button(dialog, 'Add wallet'), alert = dialog.getByRole('alert');
  await nameBox(dialog).fill('b p i');
  await save.click();
  await expect(alert).toHaveText('You already have a wallet with that name.');
  await nameBox(dialog).fill('BPI payroll');
  await dialog.getByLabel('Interest a year').fill('20.01');
  await save.click();
  await expect(alert).toContainText('up to 20%');
  await dialog.getByLabel('Interest a year').fill('20');
  await save.click();
  await expect(alert).toContainText('You already have BPI (₱500). Is this a different account?');
  await button(dialog, 'Cancel').click();
  await expect(save).toBeVisible();
  await save.click();
  await button(dialog, 'Add anyway').click();
  await expect(dialog).toBeHidden();
  await expect(walletOf(page)).toContainText('₱1,600');
});

test('balances hidden on Home stay hidden in the "different account" question', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'BPI', '777');
  await live(walletOf(page), 'button', 'Hide balances').click();
  const dialog = await startWallet(page, '5');
  await nameBox(dialog).fill('BPI Savings');
  await button(dialog, 'Add wallet').click();
  await expect(dialog.getByRole('alert')).toContainText('different account');
  await expect(dialog).not.toContainText('777');
});

test('the pencil on Home edits a wallet there, in cards and list; a hidden balance stays hidden', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'GCash', '777');
  const wallet = walletOf(page), dialog = editing(page, 'GCash'), pencil = live(wallet, 'button', 'Edit GCash');
  await live(wallet, 'button', 'Show cards').click();
  await live(wallet, 'button', 'Hide GCash balance').click();
  await pencil.click();
  await expect(dialog.getByRole('article')).toContainText('••••');
  await expect(dialog).not.toContainText('777');
  await expect(dialog.getByLabel('Real balance')).toHaveValue('');
  await dialog.getByLabel('Real balance').fill('.'); // not an amount yet
  await expect(dialog).not.toContainText('777');
  await dialog.getByLabel('Real balance').fill('');
  await nameBox(dialog).fill('GCash main');
  await saveOf(dialog).click();
  await expect(toast(page)).toContainText('Renamed to GCash main');
  expect(Object.values(await savedRecords(page)).filter((r) => r.kind?.startsWith('adjust'))).toEqual([]); // the balance wasn't touched
  await live(wallet, 'button', 'Show GCash main balance').click();
  await live(wallet, 'button', 'Wallet options').click();
  await live(wallet, 'button', 'List view').click();
  await live(wallet, 'button', 'Edit GCash main').click();
  await expect(editing(page, 'GCash main').getByLabel('Real balance')).toHaveValue('777');
  await page.keyboard.press('Escape');
  await live(wallet, 'button', 'Edit Cash').click();
  await expect(editing(page, 'Cash').getByLabel('Real balance')).toBeDisabled();
});

test('edit a wallet: its name, color and real balance in one Save, and one Undo for all of it', async ({ page, context }) => {
  test.slow();
  await setUp(page, context);
  await savedRecords(page, [PLANNED]);
  await page.reload();
  await addWallet(page, 'GCash', '200');
  await money(page, '₱200');
  const before = await savedRecords(page), gcash = Object.values(before).find((r) => r.name === 'GCash');
  const added = async () => Object.entries(await savedRecords(page)).filter(([id]) => !(id in before)).map(([, r]) => r);
  await go(page, 'Me');

  await openEdit(page, 'GCash');
  const dialog = editing(page, 'GCash'), real = dialog.getByLabel('Real balance'), save = saveOf(dialog);
  await expect(real).toHaveValue('200');
  await expect(button(dialog, 'Remove wallet')).toBeDisabled();
  await expect(dialog).toContainText('To remove it, move its money out first.');
  await save.click(); // nothing changed: it just closes
  await expect(dialog).toBeHidden();
  expect(await savedRecords(page)).toEqual(before);

  await openEdit(page, 'GCash');
  await nameBox(dialog).fill('GCash main');
  await dialog.getByRole('radio', { name: 'Yellow' }).click();
  await real.fill('260');
  await expect(dialog.getByRole('tablist', { name: 'Why is it higher?' }).getByRole('tab', { name: 'Not logged' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('article')).toContainText('₱260');
  await save.click();
  await expect(toast(page)).toContainText('GCash main updated · +₱60');
  await expect(dialog).toBeHidden();
  expect((await savedRecords(page))[gcash.id]).toEqual({ ...gcash, name: 'GCash main', color: '#F5A524' });
  const [fix] = await added();
  expect(fix).toEqual({ id: fix.id, kind: 'adjust-up', amountCentavos: 6000, walletId: gcash.id, occurredAt: fix.occurredAt });
  expect(fix.occurredAt).toBe('2026-11-16T04:00:00.000Z');
  await button(toast(page), 'Undo').click();
  await expect.poll(() => savedRecords(page)).toEqual(before);
  await money(page, '₱200');

  // Lower: one entry that isn't spending, so the daily budget follows but nothing counts as spent.
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  await real.fill('');
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText('Enter how much is in it now.');
  await real.fill('80');
  await save.click();
  await expect(toast(page)).toContainText('GCash updated · −₱120');
  expect((await added())[0]).toMatchObject({ kind: 'adjust-down', amountCentavos: 12000 });
  await money(page, '₱180');
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  await expect(dialog).toContainText('It already has entries.');
  await expect(dialog.getByRole('button', { name: /^Savings/ })).toBeDisabled();
});

test('edit: the type of an unused wallet, interest, Cash, the first savings wallet and removing', async ({ page, context }) => {
  test.slow();
  await setUp(page, context);
  await savedRecords(page, [PLANNED]);
  await page.reload();
  await addWallet(page, 'BPI', '200');
  await go(page, 'Me');
  await openEdit(page, 'BPI');
  const bpi = editing(page, 'BPI');
  await bpi.getByRole('button', { name: /^Savings/ }).click();
  await saveOf(bpi).click();
  await expect(toast(page)).toContainText('BPI saved');
  await money(page, '₱166'); // kept apart now

  await go(page, 'Me');
  await openEdit(page, 'BPI');
  await bpi.getByLabel('Real balance').fill('300');
  await expect(bpi.getByRole('tablist', { name: 'Why is it higher?' }).getByRole('tab', { name: 'Interest' })).toHaveAttribute('aria-selected', 'true');
  await saveOf(bpi).click();
  await expect(bpi.getByRole('alert')).toContainText('more interest than ₱300 earns in a whole year');
  await button(bpi, 'Yes, some was').click();
  await saveOf(bpi).click();
  await expect(toast(page)).toContainText('+₱100');
  const fix = Object.values(await savedRecords(page)).find((r) => r.kind === 'adjust-up');
  expect(fix.reason).toBeUndefined();

  await openEdit(page, 'BPI');
  await bpi.getByLabel('Real balance').fill('301.50');
  await saveOf(bpi).click();
  await expect(toast(page)).toContainText('+₱1.50');
  expect(Object.values(await savedRecords(page)).filter((r) => r.reason === 'interest')).toHaveLength(1);

  await openEdit(page, 'Cash');
  await expect(editing(page, 'Cash').getByLabel('Real balance')).toBeDisabled();
  await expect(editing(page, 'Cash').getByLabel('Interest a year')).toHaveCount(0);
  await expect(button(editing(page, 'Cash'), 'Remove wallet')).toHaveCount(0);
  await expect(editing(page, 'Cash')).toContainText('Cash is always for spending.');
  await page.keyboard.press('Escape');
  await openEdit(page, 'Cash savings');
  await expect(editing(page, 'Cash savings').getByRole('button', { name: /^Spending/ })).toBeDisabled();
  await expect(button(editing(page, 'Cash savings'), 'Remove wallet')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await addWallet(page, 'Maya', '0');
  await openEdit(page, 'Maya');
  await button(editing(page, 'Maya'), 'Remove wallet').click();
  await expect(toast(page)).toContainText('Removed Maya');
  await expect(page.getByRole('button', { name: /^Edit Maya/ })).toHaveCount(0);
  await button(toast(page), 'Undo').click();
  await expect(page.getByRole('button', { name: /^Edit Maya/ }).and(page.locator(':visible'))).toHaveCount(1);
});

test('edit: if the balance entry can’t be saved, the wallet stays as it was', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'GCash', '200');
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  const before = await savedRecords(page), dialog = editing(page, 'GCash');
  await nameBox(dialog).fill('GCash main');
  await dialog.getByLabel('Real balance').fill('260');
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...rest) {
      if (value?.type === 'transaction') { IDBObjectStore.prototype.put = real; throw new DOMException('full', 'QuotaExceededError'); }
      return real.call(this, value, ...rest);
    };
  });
  await saveOf(dialog).click();
  await expect(dialog.getByRole('alert')).toHaveText('Couldn’t save. Try again.');
  await expect.poll(() => savedRecords(page)).toEqual(before);
  await saveOf(dialog).click(); // now it works
  await expect(page.getByRole('button', { name: 'Edit GCash main, ₱260' }).and(page.locator(':visible'))).toHaveCount(1);
  expect(Object.values(await savedRecords(page)).filter((r) => r.kind === 'adjust-up')).toHaveLength(1);
});

test.describe('wallets an older Baon saved', () => {
  const wallet = (id, name, type, pesos, extra = {}) => ['wallet', id, { id, name, type, openingCentavos: pesos * 100, archived: false, ...extra }];
  const OLD = [
    wallet('o-jar', 'Alkansya', 'savings', 50), // no group, no color, a name Baon doesn't know
    wallet('o-mari', 'MariBank', 'savings', 3000, { interestRate: 3.255, color: '#112233', design: 'dots', goalName: 'Laptop', goalCentavos: 2000000, goalDate: '2027-03-01' }),
    wallet('o-pay', 'Allowance card', 'spending', 200, { design: 'a-newer-design' }),
    wallet('o-long', 'Extraordinarilylongnamewithoutspaces1234', 'spending', 0),
    wallet('o-low', 'Maya', 'spending', 0), // below ₱0 by its entry
    wallet('o-gone', 'GoTyme', 'spending', 100, { archived: true }),
    ['transaction', 't-low', { id: 't-low', kind: 'expense', amountCentavos: 2000, walletId: 'o-low', categoryId: 'food', occurredAt: '2026-11-15T12:00:00+08:00' }],
    PLANNED,
  ];
  const old = Object.fromEntries(OLD.map(([, id, data]) => [id, data]));
  const oldNow = async (page) => Object.fromEntries(Object.entries(await savedRecords(page)).filter(([id]) => id in old));

  test.beforeEach(async ({ page, context }) => {
    await setUp(page, context);
    await savedRecords(page, OLD);
    await page.reload();
    await expect(walletOf(page)).toContainText('₱4,230'); // 1,000 + 50 + 3,000 + 200 − 20
  });

  test('they all show, and opening them changes nothing', async ({ page }) => {
    await money(page, '₱196'); // (1,000 + 200 − 20) ÷ 6
    await live(walletOf(page), 'button', 'Show cards').click();
    await expect(group(page, 'Banks')).toContainText('MariBank');
    for (const name of ['Alkansya', 'Allowance card', 'Cash savings']) await expect(group(page, 'Other')).toContainText(name);
    await expect(walletOf(page)).not.toContainText('GoTyme');
    await go(page, 'Me');
    for (const name of ['Alkansya', 'MariBank', 'Allowance card', 'Extraordinarilylongnamewithoutspaces1234', 'Maya', 'Cash', 'Cash savings']) {
      await openEdit(page, name);
      await saveOf(editing(page, name)).click(); // nothing changed
      await expect(editing(page, name)).toBeHidden();
    }
    expect(await oldNow(page)).toEqual(old);
    await expect(toast(page)).toHaveCount(0);
  });

  test('changing one thing keeps every other field, and Undo gives the old wallet back', async ({ page }) => {
    await go(page, 'Me');
    for (const [name, edit, id, changed] of /** @type {[string, (d: import('@playwright/test').Locator) => Promise<void>, string, object][]} */ ([
      ['Alkansya', (d) => nameBox(d).fill('Ipon jar'), 'o-jar', { name: 'Ipon jar' }],
      ['MariBank', (d) => nameBox(d).fill('MariBank 2'), 'o-mari', { name: 'MariBank 2' }],
      ['MariBank', (d) => d.getByLabel('Interest a year').fill('3.5'), 'o-mari', { interestRate: 3.5 }],
      ['Allowance card', (d) => d.getByRole('radio', { name: 'Teal' }).click(), 'o-pay', { color: '#01A3A4' }],
    ])) {
      await test.step(JSON.stringify(changed), async () => {
        await openEdit(page, name);
        await edit(editing(page, name));
        await saveOf(editing(page, name)).click();
        await expect.poll(() => oldNow(page)).toEqual({ ...old, [id]: { ...old[id], ...changed } });
        await button(toast(page), 'Undo').click();
        await expect.poll(() => oldNow(page)).toEqual(old);
      });
    }
    await money(page, '₱196');
  });

  test('a wallet below ₱0 can be matched to what is really there', async ({ page }) => {
    await go(page, 'Me');
    await openEdit(page, 'Maya');
    const dialog = editing(page, 'Maya'), real = dialog.getByLabel('Real balance');
    await expect(real).toHaveValue('');
    await real.fill('0');
    await saveOf(dialog).click();
    await expect(toast(page)).toContainText('Maya updated · +₱20');
    await money(page, '₱200');
  });
});

/** Walks through both wallet pop-ups and checks that they fit, in light and dark. */
async function walk(page, sizes) {
  for (const [width, height] of sizes) {
    for (const colorScheme of /** @type {const} */ (['light', 'dark'])) {
      await test.step(`${width}×${height} ${colorScheme}`, async () => {
        const where = (what) => `${what} at ${width}×${height} ${colorScheme}`;
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.goto('/');
        await openAdd(page);
        const dialog = adding(page), next = button(dialog, 'Next'), save = button(dialog, 'Add wallet');
        await fits(dialog, dialog.getByRole('button', { name: /^Savings/ }), where('step 1'));
        await dialog.getByRole('button', { name: /^Savings/ }).click();
        await fits(dialog, button(dialog, 'Start at ₱0'), where('step 2, empty'));
        await typeAmount(dialog, '5-9');
        await next.click({ force: true });
        await fits(dialog, next, where('step 2, below ₱0'));
        await typeAmount(dialog, '1234567.89');
        await showsAmount(dialog, '₱1,234,567.89');
        await fits(dialog, next, where('step 2, long'));
        await next.click();
        await fits(dialog, save, where('step 3'));
        await nameBox(dialog).fill('My school cooperative account');
        await dialog.getByRole('radio', { name: 'Yellow' }).click();
        await fits(dialog, save, where('step 3, unknown name'));
        const card = await dialog.getByRole('article').boundingBox();
        expect(Math.round(card?.width ?? 0)).toBe(200);
        await nameBox(dialog).fill('GCash 2');
        await save.click();
        await expect(dialog.getByRole('alert')).toContainText('different account');
        await fits(dialog, button(dialog, 'Add anyway'), where('step 3, question'));
        await page.keyboard.press('Escape');

        await page.goto('/me');
        await openEdit(page, 'GCash');
        const edit = editing(page, 'GCash');
        await fits(edit, saveOf(edit), where('edit'));
        await edit.getByLabel('Real balance').fill('1234600');
        await fits(edit, saveOf(edit), where('edit, higher'));
      });
    }
  }
}

test('both pop-ups fit small phones, in light and dark', async ({ page, context }) => {
  test.setTimeout(150_000);
  await setUp(page, context);
  await addWallet(page, 'GCash', '1234567.89');
  await walk(page, [[320, 640], [375, 667], [390, 844]]);
});

test('a phone on its side: the calculator and Next can be reached', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 844, height: 390 });
  await openAdd(page);
  const dialog = adding(page);
  await dialog.getByRole('button', { name: /^Spending/ }).click();
  await settled(dialog);
  await button(dialog, 'Equals').click({ trial: true, timeout: 5000 });
  await button(dialog, 'Start at ₱0').click({ trial: true, timeout: 5000 });
});

test.describe('desktop', () => {
  test.use({ isMobile: false, hasTouch: false }); // a real mouse and keyboard, so the calculator starts hidden

  test('both pop-ups fit a wide screen, in light and dark', async ({ page, context }) => {
    test.slow();
    await setUp(page, context);
    await addWallet(page, 'GCash', '1234567.89');
    await walk(page, [[1440, 900]]);
  });

  test('keyboard only: type, Enter goes on, and focus returns to the button that opened it', async ({ page, context }) => {
    await setUp(page, context);
    await page.setViewportSize({ width: 1440, height: 900 });
    const plus = live(walletOf(page), 'button', 'Add wallet'), dialog = adding(page);
    await plus.focus();
    await page.keyboard.press('Enter');
    await expect(heading(page)).toHaveText('What is it for?');
    await page.keyboard.press('Enter'); // nothing picked yet: stays
    await expect(heading(page)).toHaveText('What is it for?');
    await dialog.getByRole('button', { name: /^Spending/ }).click();
    await expect(dialog.getByRole('group', { name: 'Calculator', exact: true })).toBeHidden();
    await page.keyboard.type('250+49');
    await showsAmount(dialog, '₱299');
    await page.keyboard.press('Enter');
    await expect(nameBox(dialog)).toBeFocused();
    await page.keyboard.type('Maya');
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(walletOf(page)).toContainText('₱1,299');
    await expect(plus).toBeFocused();

    for (const close of [() => page.keyboard.press('Escape'), () => button(dialog, 'Close').click(), () => page.mouse.click(5, 5)]) {
      await plus.click();
      await settled(dialog);
      await close();
      await expect(dialog).toBeHidden();
      await expect(plus).toBeFocused();
    }
  });

  test('the closed wallet’s title and plus are never covered, also while its cards are out', async ({ page, context }) => {
    test.slow(); // three wallets to add first
    await setUp(page, context);
    for (const [name, pesos] of [['BPI', '500'], ['GCash', '250'], ['GoTyme', '100']]) await addWallet(page, name, pesos);
    await addExpense(page, 20, 'Food', 'Lunch');
    for (const width of [360, 700, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const wallet = walletOf(page), cards = await live(wallet, 'button', 'Open wallet').boundingBox();
      if (!cards) throw new Error('no wallet to hover');
      await page.mouse.move(cards.x + cards.width / 2, cards.y + 8);
      await settled(wallet);
      const covered = await wallet.evaluate((el) => [el.querySelector('h2')?.firstChild, el.querySelector('[aria-label="Add wallet"]')].filter((part) => {
        const range = document.createRange();
        if (part) range.selectNode(part);
        const title = range.getBoundingClientRect(); // the words themselves, not their whole row
        return [...el.querySelectorAll('.slip')].map((slip) => slip.getBoundingClientRect()).some((card) => card.left < title.right && card.right > title.left && card.top < title.bottom && card.bottom > title.top);
      }).length);
      expect(covered, `${width}px: cards over the title or the plus`).toBe(0);
    }
  });
});
