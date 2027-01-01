// @ts-check
/*
 * usability.spec.js · Add and wallet pop-ups are easy to use, with a fake Neon (tests/fake-neon.js):
 * undoing a new wallet takes its money back, the amount, number pad and Save stay put on small phones while
 * the middle scrolls, Move says From and To,
 * wallet names get their error in view, and typing in a desktop pop-up never opens another page.
 */
import { test, expect } from '@playwright/test';
import { addWallet, setUp, settled } from './steps.js';

test('undoing a new wallet takes its money out of the budget', async ({ page, context }) => {
  await setUp(page, context);
  await page.goto('/me');
  await addWallet(page, 'BPI', '500');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: /^Edit BPI/ })).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'How it’s counted', exact: true }).click();
  const how = page.getByRole('dialog', { name: 'How it’s counted', exact: true });
  await expect(how.getByText('₱1,000', { exact: true }).first()).toBeVisible();
  await expect(how.getByText('₱1,500', { exact: true })).toHaveCount(0);
});

for (const [width, height] of [[390, 844], [390, 664], [320, 568]]) {
  test(`the amount, number pad and Save stay put on a ${width}×${height} phone`, async ({ page, context }) => {
    await setUp(page, context);
    await page.setViewportSize({ width, height });
    await page.goto('/?add=1');
    const dialog = page.getByRole('dialog', { name: 'Add' });
    await settled(dialog);
    const fixed = [
      dialog.getByRole('status').filter({ hasText: /^Amount/ }),
      ...['Clear all', '1', '0', 'Equals'].map((key) => dialog.getByRole('button', { name: key, exact: true })),
      dialog.getByRole('button', { name: 'Save expense' }),
    ];
    for (const part of fixed) await expect(part).toBeInViewport({ ratio: 0.99 });
    // The wallet must not hide behind the keypad on a common phone, or money comes out of the wrong one unnoticed.
    if (height > 800) {
      const wallet = await dialog.getByRole('button', { name: /^Pay from: Cash/ }).boundingBox();
      const key = await dialog.getByRole('button', { name: 'Clear all', exact: true }).boundingBox();
      expect((wallet?.y ?? 9999) + (wallet?.height ?? 0)).toBeLessThanOrEqual(key?.y ?? 0);
    }

    // With every category out, the last choice can be scrolled to, and only the middle moves.
    await dialog.getByRole('button', { name: 'More', exact: true }).click();
    const places = () => Promise.all(fixed.map((part) => part.boundingBox()));
    await dialog.getByLabel('Note').scrollIntoViewIfNeeded();
    const before = await places();
    const split = dialog.getByRole('switch', { name: 'Split the bill' });
    await split.scrollIntoViewIfNeeded();
    await expect(split).toBeInViewport({ ratio: 0.99 });
    expect(await places()).toEqual(before);
    for (const part of fixed) await expect(part).toBeInViewport({ ratio: 0.99 });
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
