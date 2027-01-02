// @ts-check
/*
 * steps.js · Shared student actions for the Playwright tests: set up a new account with the fake
 * Neon sign-in, add wallets, type an amount on the calculator, add an expense, and add something to Plan. Also the small helpers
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

/** Opens Add wallet (on Me, or Home's plus) and goes to its last step: `type` ("Spending" or "Savings"), then the amount. */
export async function startWallet(page, pesos, type = 'Spending') {
  await page.getByRole('button', { name: /^Add (a )?wallet$/ }).and(page.locator(':not([inert] *)')).click();
  const dialog = page.getByRole('dialog', { name: 'Add wallet', exact: true });
  await dialog.getByRole('button', { name: new RegExp(`^${type}`) }).click();
  if (Number(pesos)) await typeAmount(dialog, pesos);
  await dialog.getByRole('button', { name: /^(Next|Start at ₱0)$/ }).click();
  return dialog;
}

/** The name box of a wallet pop-up. */
export const nameBox = (dialog) => dialog.getByRole('textbox', { name: 'Name', exact: true });

/** Adds a wallet: what it's for, its amount and its name. A name Baon doesn't know is added as a bank. */
export async function addWallet(page, name, pesos, type = 'Spending') {
  const dialog = await startWallet(page, pesos, type);
  await nameBox(dialog).fill(name);
  const add = dialog.getByRole('button', { name: 'Add wallet', exact: true });
  if (await add.isDisabled()) await dialog.getByRole('button', { name: /^Bank/ }).click();
  await add.click();
  await expect(dialog).toBeHidden();
}

const KEYS = { '.': 'Point', '+': 'Plus', '-': 'Minus', '*': 'Times', '/': 'Divide' }; // the calculator's keys with a name of their own

/** Types an amount or a sum ("250+49") in place of what's there: on the calculator where it shows, else on the keyboard. */
export async function typeAmount(dialog, text) {
  await dialog.getByRole('status').first().click(); // the amount, before any toast; out of a name or date box, which hides the calculator on phones
  const pad = dialog.getByRole('group', { name: 'Calculator', exact: true });
  if (await pad.isVisible()) {
    for (const key of ['Clear all', ...String(text)]) await pad.getByRole('button', { name: KEYS[key] ?? key, exact: true }).click();
  } else {
    await dialog.page().keyboard.press('Delete');
    await dialog.page().keyboard.type(String(text));
  }
}

/** The big amount of a pop-up says exactly this: "₱299", or why it can't be saved. */
export const showsAmount = (dialog, amount) => expect(dialog.getByRole('status').getByText(amount.startsWith('₱') ? `Amount: ${amount}` : amount, { exact: true }).first()).toBeVisible();

const WALLETS = [['BPI', '500'], ['MariBank', '300', 'Savings'], ['GCash', '250']]; // + Cash ₱1,000 from setup → Banks ₱800

/** Setup plus a few wallets (through Me's own dialog), ending on Home. */
export async function setUpWallets(page, context, wallets = WALLETS) {
  await setUp(page, context);
  await page.goto('/me');
  for (const [name, pesos, type] of wallets) await addWallet(page, name, pesos, type);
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

/**
 * A pop-up fits its screen: `save` is in view, nothing scrolls sideways or sticks out, no short text breaks into two
 * lines, and every control can be reached: scrolled into view, it's on top at its middle and nothing covers it.
 */
export async function fits(dialog, save, where) {
  await settled(dialog);
  await expect(save, where).toBeInViewport({ ratio: 0.99 });
  const wrong = await dialog.evaluate((el) => {
    const out = [], shown = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.sr-only, svg');
    const sheet = el.firstElementChild?.getBoundingClientRect() ?? el.getBoundingClientRect();
    const name = (e) => e.getAttribute('aria-label') || e.textContent?.trim().slice(0, 40) || e.tagName;
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways');
    for (const e of [...el.querySelectorAll('*')].filter(shown)) {
      const box = e.getBoundingClientRect();
      if (box.right > sheet.right + 1 || box.left < sheet.left - 1) out.push(`sticks out: ${name(e)}`);
      if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX) && !e.matches('input')) out.push(`scrolls sideways: ${name(e)}`);
      if (e.matches('button, h2, h2 *, button *, label span') && !e.children.length && e.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(e);
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top / 6))).size > 1) out.push(`wraps: ${name(e)}`);
      }
    }
    for (const e of [...el.querySelectorAll('button, input')].filter(shown)) {
      e.scrollIntoView({ block: 'nearest' });
      const box = e.getBoundingClientRect(), top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!top || !(e.contains(top) || top.contains(e) && !top.matches('button'))) out.push(`covered: ${name(e)} by ${top && name(top)}`);
    }
    return out;
  });
  expect(wrong, where).toEqual([]);
}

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

/** On Plan: opens "Add to Plan" on a tab ('Bill', 'School'…), fills its boxes by label, and saves unless `save` is false. `aside: false` switches "Set aside now" off. */
export async function addToPlan(page, tab, boxes = {}, { save = true, aside = true } = {}) {
  await page.getByRole('button', { name: 'Add to Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add to Plan', exact: true });
  await dialog.getByRole('tab', { name: tab, exact: true }).click();
  await fillPlan(dialog, boxes);
  if (!aside) await dialog.getByRole('switch', { name: 'Set aside now' }).click();
  if (save) await savePlan(dialog);
  return dialog;
}

/** Fills one of Plan's pop-ups by label: { Amount: '300', Due: '2026-11-20' }. The amount is a box only when paying; elsewhere it's the calculator's. */
export async function fillPlan(dialog, boxes) {
  await expect(dialog).toBeVisible();
  for (const [label, value] of Object.entries(boxes)) {
    if (label === 'Amount' && !(await dialog.getByLabel('Amount').count())) await typeAmount(dialog, value);
    else await dialog.getByLabel(label).fill(value);
  }
}

/** Presses the main button of one of Plan's pop-ups, which closes it. */
export async function savePlan(dialog) {
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog).toBeHidden();
}

/** On Plan: sets a limit of `pesos` on a category. */
export async function addLimit(page, category, pesos) {
  const dialog = await addToPlan(page, 'Limit', { Amount: pesos }, { save: false });
  await dialog.getByRole('radio', { name: category }).click();
  await savePlan(dialog);
}

/**
 * The test student's saved records, straight from the browser's encrypted database (as src/vault/vault.ts stores them).
 * `put`: first saves these [type, id, data] as they are, skipping the app's checks, like records an older Baon left. Reload to see them.
 * Returns id → data.
 */
export const savedRecords = (page, put = []) => page.evaluate(async (put) => {
  const USER = 'test-user-0001', VERSION = 2;
  /** @type {(r: IDBRequest) => Promise<any>} */
  const done = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const db = await done(indexedDB.open(`sbt_${USER}`));
  const meta = await done(db.transaction('meta').objectStore('meta').get('vault'));
  const key = await crypto.subtle.unwrapKey('raw', meta.wrappedDek.ciphertext, meta.deviceKey, { name: 'AES-GCM', iv: meta.wrappedDek.iv }, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const cipher = (id, type, v, iv) => ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`${USER}|${id}|${type}|${v}`) });
  for (const [type, id, data] of put) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(cipher(id, type, VERSION, iv), key, new TextEncoder().encode(JSON.stringify(data)));
    await done(db.transaction('records', 'readwrite').objectStore('records').put({ id, type, v: VERSION, iv, ciphertext }));
  }
  const rows = await done(db.transaction('records').objectStore('records').getAll());
  db.close();
  const open = async (r) => [r.id, JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(cipher(r.id, r.type, r.v, r.iv), key, r.ciphertext)))];
  return Object.fromEntries(await Promise.all(rows.map(open)));
}, put);
