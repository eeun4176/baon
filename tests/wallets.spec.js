// @ts-check
/*
 * wallets.spec.js · Adding and changing wallets in the browser, with a fake Neon (tests/fake-neon.js): the 3-step
 * Add wallet pop-up opened from Home (going back, sums, the card, bank or e-wallet, Undo), Edit wallet with its real balance
 * typed on the card and one Undo, removing, wallets an older Baon saved, and small and wide screens in light and dark.
 * The clock stands still on Monday Nov 16, 2026: 6 days to the next baon.
 */
import { test, expect } from '@playwright/test';
import { addExpense, addWallet, fits, live, nameBox, savedRecords, setUp, settled, showsAmount, startWallet, typeAmount, walletOf } from './steps.js';

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2026-11-16T12:00:00+08:00')));

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const adding = (page) => page.getByRole('dialog', { name: 'Add wallet', exact: true });
const editing = (page, name) => page.getByRole('dialog', { name: `Edit ${name}`, exact: true });
const saveOf = (dialog) => dialog.getByRole('button', { name: /^(Save|Match and save)$/ }); // it says "Match" while the real balance differs
const kind = (dialog, name) => dialog.getByRole('group', { name: 'What kind is it?' }).getByRole('button', { name: new RegExp(`^${name}`) });
const typeBox = (dialog) => dialog.getByRole('button', { name: /^What is it for\? / });
/** Edit wallet's card says exactly this balance: "₱260". */
const showsReal = (dialog, amount) => expect(dialog.getByRole('status').getByText(`Real balance: ${amount}`, { exact: true })).toBeVisible();
const toast = (page) => page.locator('[role=status]:not(dialog *)').filter({ hasText: /./ });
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
  await expect(card).toContainText('Bank or e-wallet');
  await expect(card).toContainText('Savings');
  await expect(save).toBeDisabled();
  await nameBox(dialog).fill('BPI');
  await expect(kind(dialog, 'Bank')).toHaveAttribute('aria-pressed', 'true'); // Baon knows it
  await expect(card).toContainText('BPIBank');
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
  await expect(button(dialog, 'Add wallet')).toBeDisabled(); // no kind yet
  await nameBox(dialog).press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('Is it a bank or an e-wallet?');
  await kind(dialog, 'Bank').click();
  await button(dialog, 'Add wallet').evaluate((el) => new Promise((resolve) => { el.click(); setTimeout(() => resolve(el.click()), 0); }));
  await expect(dialog).toBeHidden();
  const all = Object.values(await savedRecords(page)).filter((r) => r.name === 'My own bank');
  expect(all).toHaveLength(1);
  expect(all[0].openingCentavos).toBe(0);
});

test('bank or e-wallet: a name Baon knows picks it, a tap is kept, and the wallet goes to that group', async ({ page, context }) => {
  await setUp(page, context);
  const wallet = walletOf(page), dialog = adding(page), on = (name, yes) => expect(kind(dialog, name)).toHaveAttribute('aria-pressed', String(yes));
  await live(wallet, 'button', 'Show cards').click();
  await live(wallet, 'button', 'Add a bank').click(); // the tile says it's a bank
  await dialog.getByRole('button', { name: /^Savings/ }).click();
  await button(dialog, 'Start at ₱0').click();
  await on('Bank', true);
  await nameBox(dialog).fill('GCash');
  await on('E-wallet', true);
  await nameBox(dialog).fill('Rural coop');
  await on('Bank', true);
  await button(dialog, 'Add wallet').click();
  await expect(group(page, 'Banks')).toContainText('Rural coop');
  await expect(live(wallet, 'button', 'Add a bank')).toHaveCount(0);
  expect(await byName(page, 'Rural coop')).toMatchObject({ group: 'banks', type: 'savings' });

  await wallet.getByRole('button', { name: /^Banks/ }).click(); // folded: a new wallet there opens it again
  for (const [name, pick, place, saved] of /** @type {const} */ ([['School pay', 'E-wallet', 'E-wallets', 'ewallets'], ['GoTyme', null, 'Banks', undefined], ['Maya Bank', 'Bank', 'Banks', 'banks']])) {
    await startWallet(page, '0');
    await nameBox(dialog).fill('GCash'); // typed first, then changed: only a tap stays
    await on('E-wallet', true);
    await nameBox(dialog).fill(name);
    if (name === 'School pay') for (const other of ['Bank', 'E-wallet']) await on(other, false);
    if (pick) await kind(dialog, pick).click();
    if (name === 'Maya Bank') {
      await nameBox(dialog).fill('Maya');
      await on('Bank', true);
      await nameBox(dialog).fill(name);
    }
    await button(dialog, 'Add wallet').click();
    await expect(dialog).toBeHidden();
    await expect(group(page, place).getByText(name, { exact: true })).toBeVisible();
    expect((await byName(page, name)).group).toBe(saved);
  }
  await page.reload();
  await live(wallet, 'button', 'Show cards').click();
  await expect(group(page, 'E-wallets')).toContainText('School pay');
  await expect(group(page, 'Banks')).toContainText('Maya Bank');

  await live(wallet, 'button', 'Edit School pay').click(); // renamed to one Baon knows: the name decides again
  await nameBox(editing(page, 'School pay')).fill('SeaBank');
  await saveOf(editing(page, 'School pay')).click();
  await expect(group(page, 'Banks')).toContainText('SeaBank');
});

test('a name already used, a second account at a bank, and too much interest are caught', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'BPI', '500');
  const dialog = await startWallet(page, '100'), save = button(dialog, 'Add wallet'), alert = dialog.getByRole('alert');
  await nameBox(dialog).fill('b p i');
  await kind(dialog, 'Bank').click();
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
  await expect(dialog).toContainText('Hidden. Type to change it');
  for (const typed of ['.', '5-9']) {
    await typeAmount(dialog, typed); // not an amount yet, or one that can't be
    await expect(dialog).not.toContainText('777');
  }
  await button(dialog, 'Clear all').click();
  await expect(dialog.getByRole('article')).toContainText('••••');
  await button(dialog, 'Calculator').click(); // phones: back to the fields
  await nameBox(dialog).fill('GCash main');
  await saveOf(dialog).click();
  await expect(toast(page)).toContainText('Renamed to GCash main');
  expect(Object.values(await savedRecords(page)).filter((r) => r.kind?.startsWith('adjust'))).toEqual([]); // the balance wasn't touched
  await live(wallet, 'button', 'Show GCash main balance').click();
  await live(wallet, 'button', 'Wallet options').click();
  await live(wallet, 'button', 'List view').click();
  await live(wallet, 'button', 'Edit GCash main').click();
  await showsReal(editing(page, 'GCash main'), '₱777');
  await page.keyboard.press('Escape');
  await live(wallet, 'button', 'Edit Cash').click();
  await expect(editing(page, 'Cash')).toContainText('To change the balance, log what you spent or got.');
});

test('edit a wallet: its name and real balance in one Save, and one Undo for all of it', async ({ page, context }) => {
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
  const dialog = editing(page, 'GCash'), save = saveOf(dialog);
  await showsReal(dialog, '₱200');
  await expect(dialog).toContainText('Same as in Baon');
  await save.click(); // nothing changed: it just closes
  await expect(dialog).toBeHidden();
  expect(await savedRecords(page)).toEqual(before);

  await openEdit(page, 'GCash');
  await nameBox(dialog).fill('GCash main');
  await typeAmount(dialog, '200+60');
  await showsReal(dialog, '₱260');
  await expect(dialog.getByRole('article')).toContainText('₱60 more than in Baon');
  await save.click();
  await expect(save).toBeHidden(); // the question takes its place
  await expect(dialog.getByRole('alert')).toContainText('Is it interest, or money you didn’t log?');
  await button(dialog, 'Not logged').click();
  await expect(toast(page)).toContainText('GCash main updated · +₱60');
  await expect(dialog).toBeHidden();
  expect((await savedRecords(page))[gcash.id]).toEqual({ ...gcash, name: 'GCash main' });
  const [fix] = await added();
  expect(fix).toEqual({ id: fix.id, kind: 'adjust-up', amountCentavos: 6000, walletId: gcash.id, occurredAt: fix.occurredAt });
  expect(fix.occurredAt).toBe('2026-11-16T04:00:00.000Z');
  await button(toast(page), 'Undo').click();
  await expect.poll(() => savedRecords(page)).toEqual(before);
  await money(page, '₱200');

  // Lower: one entry that isn't spending, so the daily budget follows but nothing counts as spent.
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  await typeAmount(dialog, '');
  await save.click({ force: true }); // it looks faded, but says why
  await expect(dialog.getByRole('alert')).toHaveText('Enter how much is in it now.');
  await typeAmount(dialog, '5-9');
  await save.click({ force: true });
  await expect(dialog.getByRole('alert')).toHaveText('That’s below ₱0');
  await typeAmount(dialog, '80');
  await expect(dialog.getByRole('article')).toContainText('₱120 less than in Baon');
  await save.click();
  await expect(toast(page)).toContainText('GCash updated · −₱120');
  expect((await added())[0]).toMatchObject({ kind: 'adjust-down', amountCentavos: 12000 });
  await money(page, '₱180');
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  await expect(dialog).toContainText('It already has entries.');
  await expect(typeBox(dialog)).toBeDisabled();

  // Small phones: the whole question fits, and so does Save under an error.
  for (const [width, height] of [[375, 553], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await settled(dialog); // it may still be sliding up
    await nameBox(dialog).fill('');
    await save.click({ force: true });
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(save).toBeInViewport({ ratio: 0.99 });
    await nameBox(dialog).fill('GCash');
    await typeAmount(dialog, '300');
    await save.click();
    for (const answer of ['Not logged', 'Interest']) await expect(button(dialog, answer)).toBeInViewport({ ratio: 0.99 });
  }
});

test('a double tap on Match and save only asks; it never answers the question', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'GCash', '200');
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  const dialog = editing(page, 'GCash'), save = saveOf(dialog), interest = button(dialog, 'Interest');
  await settled(dialog);
  await typeAmount(dialog, '300');
  const from = await save.boundingBox();
  await save.click();
  await settled(dialog);
  const to = await interest.boundingBox();
  await typeAmount(dialog, '300'); // takes the question away again
  await expect(save).toBeVisible();
  const x = to.x + to.width / 2, y = (Math.max(from.y, to.y) + Math.min(from.y + from.height, to.y + to.height)) / 2;
  expect(y).toBeLessThan(to.y + to.height); // where Save was, Interest now is
  await page.mouse.dblclick(x, y, { delay: 20 });
  await expect(interest).toBeVisible();
  await page.waitForTimeout(600); // a wrong answer would have saved by now
  await expect(interest).toBeVisible();
  expect(Object.values(await savedRecords(page)).filter((r) => r.kind === 'adjust-up')).toEqual([]);
  await interest.click(); // a real answer still works
  await button(dialog, 'No, all interest').click();
  await expect(toast(page)).toContainText('GCash updated · +₱100');
});

test('a wallet renamed to a name Baon doesn’t know stays with the e-wallets', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'GCash', '200');
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  const dialog = editing(page, 'GCash');
  await nameBox(dialog).fill('Load money');
  await expect(dialog.getByRole('article')).toContainText('E-wallet · Spending');
  await saveOf(dialog).click();
  await expect(toast(page)).toContainText('Renamed to Load money');
  expect((await byName(page, 'Load money')).group).toBe('ewallets');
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
  await expect(typeBox(bpi)).toContainText('Spending');
  await typeBox(bpi).click();
  await bpi.getByRole('option', { name: /^Savings/ }).click();
  await expect(typeBox(bpi)).toContainText('Savings');
  await expect(bpi.getByRole('article')).toContainText('Bank · Savings');
  await saveOf(bpi).click();
  await expect(toast(page)).toContainText('BPI saved');
  await money(page, '₱166'); // kept apart now

  await go(page, 'Me');
  await openEdit(page, 'BPI');
  await typeAmount(bpi, '300');
  await saveOf(bpi).click();
  await button(bpi, 'Interest').click();
  await expect(bpi.getByRole('alert')).toContainText('more interest than ₱300 earns in a whole year');
  await button(bpi, 'Yes, some was').click();
  await expect(toast(page)).toContainText('+₱100');
  const fix = Object.values(await savedRecords(page)).find((r) => r.kind === 'adjust-up');
  expect(fix.reason).toBeUndefined();

  await openEdit(page, 'BPI');
  await typeAmount(bpi, '301.50');
  await saveOf(bpi).click();
  await button(bpi, 'Interest').click();
  await expect(toast(page)).toContainText('+₱1.50');
  expect(Object.values(await savedRecords(page)).filter((r) => r.reason === 'interest')).toHaveLength(1);

  await openEdit(page, 'Cash');
  const cash = editing(page, 'Cash');
  await expect(cash.getByLabel('Interest a year')).toHaveCount(0);
  for (const name of ['Remove wallet', 'Calculator']) await expect(button(cash, name)).toHaveCount(0);
  await expect(typeBox(cash)).toHaveCount(0);
  await settled(cash);
  await page.keyboard.type('5'); // its balance can't be typed
  await expect(cash.getByRole('status')).toContainText('Balance: ₱1,000');
  await page.keyboard.press('Escape');
  await openEdit(page, 'Cash savings');
  await expect(typeBox(editing(page, 'Cash savings'))).toBeDisabled();
  await expect(button(editing(page, 'Cash savings'), 'Remove wallet')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await addWallet(page, 'Maya', '0');
  await openEdit(page, 'Maya');
  const maya = editing(page, 'Maya');
  await button(maya, 'Remove wallet').click();
  await expect(maya.getByRole('alert')).toContainText('Remove Maya?');
  await button(maya, 'Keep it').click();
  await expect(saveOf(maya)).toBeVisible();
  await button(maya, 'Remove wallet').click();
  await button(maya, 'Remove').click();
  await expect(toast(page)).toContainText('Removed Maya');
  await expect(page.getByRole('button', { name: /^Edit Maya/ })).toHaveCount(0);
  await button(toast(page), 'Undo').click();
  await expect(page.getByRole('button', { name: /^Edit Maya/ }).and(page.locator(':visible'))).toHaveCount(1);
});

test('a custom card color can be mixed while adding a wallet, and a picked color or Auto replaces it', async ({ page, context }) => {
  await setUp(page, context);
  await startWallet(page, '100');
  const dialog = adding(page), color = (name) => dialog.getByRole('radio', { name, exact: true });
  const slider = dialog.getByRole('group', { name: 'Custom color' }).getByRole('slider', { name: 'Color', exact: true });
  await nameBox(dialog).fill('BPI');
  await expect(slider).toHaveCount(0);
  const before = await dialog.getByRole('article').getAttribute('style');
  await color('Custom').click();
  await expect(slider).toBeInViewport({ ratio: 0.99 });
  await slider.fill('120');
  await expect(color('Custom')).toBeChecked();
  expect(await dialog.getByRole('article').getAttribute('style')).not.toBe(before); // the card follows
  await color('Auto').click();
  await expect(slider).toHaveCount(0);
  await expect(color('Auto')).toBeChecked();
  await color('Custom').click();
  await slider.fill('120');
  await button(dialog, 'Add wallet').click();
  await expect(dialog).toBeHidden();
  const mixed = (await byName(page, 'BPI')).color;
  expect(mixed).toMatch(/^#[0-9a-f]{6}$/);
  const [red, green, blue] = [1, 3, 5].map((i) => parseInt(mixed.slice(i, i + 2), 16));
  expect(green).toBeGreaterThan(Math.max(red, blue));
});

test('a wallet with money in it can’t be removed: Move money opens Move, from that wallet', async ({ page, context }) => {
  await setUp(page, context);
  for (const name of ['GCash', 'BPI']) await addWallet(page, name, '200');
  await addExpense(page, 20, 'Food', 'Lunch'); // Cash is the last one used
  await live(walletOf(page), 'button', 'Show cards').click();
  await live(walletOf(page), 'button', 'Edit GCash').click();
  await button(editing(page, 'GCash'), 'Remove wallet').click();
  await expect(editing(page, 'GCash').getByRole('alert')).toContainText('Move its money out first');
  await button(editing(page, 'GCash'), 'Move money').click();
  const move = page.getByRole('dialog', { name: 'Add', exact: true });
  await expect(move.getByRole('tab', { name: 'Move', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(move.getByRole('button', { name: /^From: GCash/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(move).toBeHidden();
  await expect(walletOf(page)).toBeVisible(); // still on Home
});

test('edit: if the balance entry can’t be saved, the wallet stays as it was', async ({ page, context }) => {
  await setUp(page, context);
  await addWallet(page, 'GCash', '200');
  await go(page, 'Me');
  await openEdit(page, 'GCash');
  const before = await savedRecords(page), dialog = editing(page, 'GCash');
  await nameBox(dialog).fill('GCash main');
  await typeAmount(dialog, '260');
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...rest) {
      if (value?.type === 'transaction') { IDBObjectStore.prototype.put = real; throw new DOMException('full', 'QuotaExceededError'); }
      return real.call(this, value, ...rest);
    };
  });
  await saveOf(dialog).click();
  await button(dialog, 'Not logged').click();
  await expect(dialog.getByRole('alert')).toHaveText('Couldn’t save. Try again.');
  await expect.poll(() => savedRecords(page)).toEqual(before);
  await saveOf(dialog).click(); // now it works
  await button(dialog, 'Not logged').click();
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
      ['Allowance card', async (d) => { await typeBox(d).click(); await d.getByRole('option', { name: /^Savings/ }).click(); }, 'o-pay', { type: 'savings' }],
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
    const dialog = editing(page, 'Maya');
    await showsReal(dialog, '−₱20');
    await button(dialog, 'Remove wallet').click();
    await expect(dialog.getByRole('alert')).toContainText('A wallet below ₱0 can’t be removed.');
    await button(dialog, 'Change balance').click();
    await typeAmount(dialog, '0');
    await showsReal(dialog, '₱0');
    await saveOf(dialog).click();
    await button(dialog, 'Not logged').click();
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
        await kind(dialog, 'E-wallet').click();
        await expect(save).toBeEnabled();
        const cardWidth = async (d) => Math.round((await d.getByRole('article').boundingBox())?.width ?? 0);
        const wide = await cardWidth(dialog);
        if (height >= 667) expect(wide, where('card')).toBe(width >= 640 ? 292 : 300);
        await nameBox(dialog).fill('GCash 2');
        await save.click();
        await expect(dialog.getByRole('alert')).toContainText('different account');
        await fits(dialog, button(dialog, 'Add anyway'), where('step 3, question'));
        await page.keyboard.press('Escape');

        await page.goto('/me');
        await openEdit(page, 'GCash');
        const edit = editing(page, 'GCash');
        await fits(edit, saveOf(edit), where('edit'));
        if (height >= 667) expect(await cardWidth(edit), where('both cards')).toBe(wide);
        await typeBox(edit).click();
        for (const name of ['Spending', 'Savings']) await expect(edit.getByRole('option', { name: new RegExp(`^${name}`) })).toBeInViewport({ ratio: 0.99 });
        await expect(edit.getByRole('listbox').getByText('What is it for?', { exact: true }))[width >= 640 ? 'toBeHidden' : 'toBeVisible'](); // the sheet's title, on phones only
        await page.keyboard.press('Escape'); // closes the list, not the window
        await expect(typeBox(edit)).toBeFocused();
        await typeAmount(edit, '1234600');
        await showsReal(edit, '₱1,234,600');
        await fits(edit, saveOf(edit), where('edit, higher'));
        await saveOf(edit).click();
        await fits(edit, button(edit, 'Interest'), where('edit, why it is higher'));
        await button(edit, 'Calculator').click();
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

  test('Edit wallet with a keyboard: a number replaces the balance, + adds to it, and Enter saves', async ({ page, context }) => {
    await setUp(page, context);
    await addWallet(page, 'GCash', '200');
    await page.setViewportSize({ width: 1440, height: 900 });
    await live(walletOf(page), 'button', 'Show cards').click();
    const pencil = live(walletOf(page), 'button', 'Edit GCash'), dialog = editing(page, 'GCash');
    await pencil.click();
    await settled(dialog);
    await page.keyboard.type('15');
    await showsReal(dialog, '₱15');
    await page.keyboard.press('Escape');
    await pencil.click();
    await settled(dialog);
    await page.keyboard.type('-50');
    await showsReal(dialog, '₱150');
    await nameBox(dialog).fill('GCash 2'); // digits in a box stay there
    await showsReal(dialog, '₱150');
    await nameBox(dialog).press('Enter');
    await expect(toast(page)).toContainText('GCash 2 updated · −₱50');
    await expect(dialog).toBeHidden();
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
