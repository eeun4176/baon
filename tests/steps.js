// @ts-check
/*
 * steps.js · Shared student actions for the Playwright tests: set up a new account with the fake
 * Neon sign-in, add wallets, and add an expense with the phone number pad. Also the small helpers
 * that more than one test file needs (the wallet section, amounts on screen, waiting for a pop-up).
 */
import { expect } from '@playwright/test';
import { fakeNeon } from './fake-neon.js';

/** Signs in (fake) and answers the setup questions: ₱1,500 weekly, `cash` pesos in the wallet; `classDays`: count only Monday to Saturday; `next`: the next allowance's day ("YYYY-MM-DD"), if it isn't the coming Sunday. */
export async function setUp(page, context, { cash = '1000', classDays = false, next = '' } = {}) {
  const neon = await fakeNeon(context);
  await page.goto('/');
  // Already signed in, so setup skips Welcome and Sign in.
  await expect(page.getByRole('heading', { name: 'Whose device is this?' })).toBeVisible();
  await expect.poll(() => neon.state.keyChecked).toBe(true); // the "records online?" check answered "no"
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Tell us about your baon' })).toBeVisible();
  await page.getByLabel('How much do you get?').fill('1500');
  if (next) await page.getByLabel('Next allowance').fill(next);
  if (!classDays) await page.getByRole('switch', { name: 'Count only class days' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'How much do you have now?' })).toBeVisible();
  await page.getByLabel('Cash in your wallet').fill(cash);
  await page.getByRole('button', { name: 'See my budget' }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  return neon;
}

/** On Me: adds a wallet with a name and an amount. Savings or spending follows from the name. */
export async function addWallet(page, name, pesos) {
  await page.getByRole('button', { name: /^Add (a )?wallet$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a wallet' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('How much is in it now?').fill(pesos);
  await dialog.getByRole('button', { name: 'Add wallet' }).click();
  await expect(dialog).toBeHidden();
}

const WALLETS = [['BPI', '500'], ['MariBank', '300'], ['GCash', '250']]; // + Cash ₱1,000 from setup → Banks ₱800 (MariBank is savings)

/** Setup plus a few wallets (through Me's own dialog), ending on Home. */
export async function setUpWallets(page, context, wallets = WALLETS) {
  await setUp(page, context);
  await page.goto('/me');
  for (const [name, pesos] of wallets) await addWallet(page, name, pesos);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
}

/** The wallet section on Home. */
export const walletOf = (page) => page.getByRole('region', { name: 'Wallets', exact: true });

/** A control a student can really reach: getByRole skips hidden ones but not `inert` ones, so leave those out too. */
export const live = (scope, role, name) =>
  scope.getByRole(role, { name, exact: true }).and(scope.page().locator(':not([inert], [inert] *)'));

/** Any peso amount left in `region`, in text (seen or not), aria-label or title. */
export const amountsIn = (region) => region.evaluate((el) =>
  [el.textContent ?? '', ...[el, ...el.querySelectorAll('*')].flatMap((e) => [e.getAttribute('aria-label') ?? '', e.getAttribute('title') ?? ''])]
    .filter((text) => /₱\s?\d/.test(text)));

/** Waits until a pop-up has finished sliding in, so positions can be compared (endless animations are left out). */
export const settled = (dialog) => dialog.evaluate((element) => Promise.allSettled(
  element.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));

/** Adds an expense with the phone number pad: amount in pesos, a category, a note, and a "YYYY-MM-DD" day if it isn't today. */
export async function addExpense(page, pesos, category, note, day = '') {
  await page.getByRole('button', { name: 'Add entry', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add' });
  for (const digit of String(pesos)) await dialog.getByRole('button', { name: digit === '.' ? 'Point' : digit, exact: true }).click();
  await dialog.getByRole('radio', { name: category }).click();
  await dialog.getByLabel('Note').fill(note);
  if (day) await dialog.locator('input[type="date"]').fill(day);
  await dialog.getByRole('button', { name: /^Save ₱/ }).click();
  await expect(dialog).toBeHidden();
}
