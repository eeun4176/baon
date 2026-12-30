// @ts-check
/*
 * usability.spec.js · Add and wallet pop-ups are easy to use, with a fake Neon (tests/fake-neon.js):
 * undoing a new wallet takes its money back, Save stays on screen on small phones, Move says From and To,
 * wallet names get their error in view, and typing in a desktop pop-up never opens another page.
 */
import { test, expect } from '@playwright/test';
import { setUp } from './steps.js';

/** Me → Add a wallet, saved with a name and an amount. */
async function addWallet(page, name, pesos) {
  await page.getByRole('button', { name: /^Add (a )?wallet$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a wallet' });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('How much is in it now?').fill(pesos);
  await dialog.getByRole('button', { name: 'Add wallet' }).click();
  await expect(dialog).toBeHidden();
}

/** Waits until a pop-up has finished sliding in, so positions measured one after another can be compared. */
async function settled(dialog) {
  await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
}

test('undoing a new wallet takes its money out of the budget', async ({ page, context }) => {
  await setUp(page, context);
  await page.goto('/me');
  await addWallet(page, 'BPI', '500');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: /^Edit BPI/ })).toHaveCount(0);
  await page.goto('/breakdown');
  await expect(page.getByText('₱1,000', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('₱1,500', { exact: true })).toHaveCount(0);
});

for (const [width, height] of [[390, 844], [390, 664], [320, 568]]) {
  test(`Save, the keypad and the amount fit on a ${width}×${height} phone`, async ({ page, context }) => {
    await setUp(page, context);
    await page.setViewportSize({ width, height });
    await page.goto('/?add=1');
    const dialog = page.getByRole('dialog', { name: 'Add' });
    await settled(dialog);
    for (const key of ['1', '0']) await expect(dialog.getByRole('button', { name: key, exact: true })).toBeInViewport({ ratio: 0.99 });
    await expect(dialog.getByRole('button', { name: 'Save expense' })).toBeInViewport({ ratio: 0.99 });
    await expect(dialog.getByText('How much did you spend?')).toBeInViewport({ ratio: 0.99 });
    // The wallet must not hide behind the keypad on a common phone, or money comes out of the wrong one unnoticed.
    if (height > 800) {
      const wallet = await dialog.getByRole('tab', { name: 'Cash', exact: true }).boundingBox();
      const key = await dialog.getByRole('button', { name: '1', exact: true }).boundingBox();
      expect((wallet?.y ?? 9999) + (wallet?.height ?? 0)).toBeLessThanOrEqual(key?.y ?? 0);
    }
  });
}

test('Move labels both wallets and never scrolls sideways', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/me');
  for (const name of ['GCash', 'GoTyme', 'MariBank']) await addWallet(page, name, '10');
  await page.goto('/?add=1&mode=transfer');
  const dialog = page.getByRole('dialog', { name: 'Add' });
  await settled(dialog);
  await expect(dialog.getByText('From', { exact: true })).toBeVisible();
  const label = await dialog.getByText('From', { exact: true }).boundingBox();
  const firstKey = await dialog.getByRole('button', { name: '1', exact: true }).boundingBox();
  expect((label?.y ?? 9999) + (label?.height ?? 0)).toBeLessThanOrEqual(firstKey?.y ?? 0); // not behind the keypad
  await expect(dialog.getByText('To', { exact: true })).toBeVisible();
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
});

test('a wallet name already used shows its error in view', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/me');
  await addWallet(page, 'MariBank', '10');
  await page.getByRole('button', { name: /^Add (a )?wallet$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a wallet' });
  await dialog.getByLabel('Name').fill('mari bank');
  await dialog.getByLabel('Name').press('Enter');
  await expect(dialog.getByRole('alert')).toHaveText('You already have a wallet with that name.');
  await expect(dialog.getByRole('alert')).toBeInViewport({ ratio: 0.99 });
  await expect(dialog.getByLabel('Name')).toBeInViewport({ ratio: 0.99 });
  // Same bank under another name: the question must be in view too.
  await dialog.getByLabel('Name').fill('MariBank payroll');
  await dialog.getByLabel('Name').press('Enter');
  await expect(dialog.getByRole('button', { name: 'Add anyway' })).toBeInViewport({ ratio: 0.99 });
});

test('desktop: a pop-up starts in its first field and letters never open another page', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/me');
  await page.getByRole('button', { name: /^Add (a )?wallet$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a wallet' });
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await dialog.getByRole('button', { name: 'Close' }).focus();
  await page.keyboard.type('qwa');
  await expect(dialog).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/me');
});

test('Plan points to Move for savings goals', async ({ page, context }) => {
  await setUp(page, context);
  await page.goto('/plan');
  await expect(page.getByText('Add → Move puts money toward it.')).toBeVisible();
});
