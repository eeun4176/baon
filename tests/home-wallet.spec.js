// @ts-check
/*
 * home-wallet.spec.js · Home v4 in the browser, with a fake Neon (tests/fake-neon.js): the wallet
 * (closed, open, customize), hidden balances and card looks that stay after a reload and offline,
 * lists that stop at 3 items, the phone header with search, keyboard focus, quick taps and failed saves,
 * "Add a bank" / "Add an e-wallet" for a missing group, and the streak flame that stands still.
 * Desktop checks set the account up at phone size first (desktop skips the Welcome screen), then widen.
 */
import { test, expect } from '@playwright/test';
import { addExpense, addLimit, addToPlan, addWallet, amountsIn, live, setUp, setUpWallets, walletOf } from './steps.js';

/** Phone: picks something from the open wallet's ⋮ menu. */
async function pickOption(wallet, name) {
  await live(wallet, 'button', 'Wallet options').click();
  await live(wallet, 'button', name).click();
  await expect(live(wallet, 'button', name)).toHaveCount(0); // the menu closes
}

/** The random IVs of every stored record of one type: they change on each save, so this shows when a save has landed. */
const stamp = (page, type) => page.evaluate((wanted) => new Promise((resolve, reject) => {
  const open = indexedDB.open('sbt_test-user-0001');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const all = open.result.transaction('records').objectStore('records').index('type').getAll(wanted);
    all.onerror = () => reject(all.error);
    all.onsuccess = () => { open.result.close(); resolve(all.result.map((r) => `${r.id}:${r.iv}`).join('|')); };
  };
}), type);

/** Does something that must be saved ('settings' = wallet choices, 'wallet' = a card's look), and waits until it's stored. */
async function saves(page, type, action) {
  const before = await stamp(page, type);
  await action();
  await expect.poll(() => stamp(page, type), { message: `nothing was saved (${type})` }).not.toBe(before);
}

/** Waits for running animations to end (endless ones, like a pulse, are left out), so sizes can be compared. */
const still = (page) => page.evaluate(() => Promise.allSettled(
  document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));

/** The page never scrolls sideways. */
const fitsWidth = (page, what) => expect.poll(
  () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  { message: `${what} scrolls sideways` }).toBeLessThanOrEqual(0);

/** Keyboard focus is on a button or link inside `region` that can be seen and used. */
const focusIsIn = (region, when) => expect.poll(() => region.evaluate((el) => {
  const a = document.activeElement;
  return !!a && el.contains(a) && a.matches('button, a[href]') && a.checkVisibility({ visibilityProperty: true }) && !a.closest('[inert]');
}), { message: `focus after ${when} is not on a visible control` }).toBe(true);

/** Names of everything Tab stops at inside the wallet, starting from One-tap add just above it. */
async function tabStops(page) {
  await page.locator('section[aria-labelledby="onetap-title"]').getByRole('button', { name: 'Edit' }).focus();
  const names = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const name = await walletOf(page).evaluate((el) => {
      const a = document.activeElement;
      return a && el.contains(a) ? a.getAttribute('aria-label') ?? a.textContent?.trim() ?? '' : null;
    });
    if (name !== null) names.push(name);
    else if (names.length) break; // went past the wallet
  }
  return names;
}

test('wallet: open, grid or list, fold a group, hide balances, and all of it stays after a reload', async ({ page, context }) => {
  test.slow(); // many steps: about 22 s in WebKit, too close to the 30 s limit on a slow computer
  await setUpWallets(page, context);
  await page.setViewportSize({ width: 390, height: 844 });
  const wallet = walletOf(page);

  await test.step('closed: only its own controls', async () => {
    for (const name of ['Open wallet', 'Show cards', 'Customize wallet and cards', 'Hide balances']) await expect(live(wallet, 'button', name)).toHaveCount(1);
    await expect(live(wallet, 'link', 'Move money')).toHaveCount(1);
    for (const name of ['Close wallet', 'Hide BPI balance', 'Edit BPI', 'Done']) await expect(live(wallet, 'button', name)).toHaveCount(0);
  });

  await test.step('open: ⋮, Move and Close in line with the total; Customize and view are in the ⋮ menu', async () => {
    await live(wallet, 'button', 'Show cards').click();
    await expect(live(wallet, 'button', 'Close wallet')).toHaveCount(1);
    for (const name of ['Open wallet', 'Show cards', 'Customize wallet and cards', 'Customize', 'List view', 'Grid view']) await expect(live(wallet, 'button', name)).toHaveCount(0);
    await expect(live(wallet, 'group', 'View')).toHaveCount(0); // phone: one button, not two
    await still(page);
    const box = async (role, name) => {
      const b = await live(wallet, role, name).boundingBox();
      if (!b) throw new Error(`${name} is not on screen`);
      return { left: b.x, right: b.x + b.width, middle: b.y + b.height / 2 };
    };
    const row = [await box('button', 'Hide balances'), await box('button', 'Wallet options'), await box('link', 'Move money'), await box('button', 'Close wallet')];
    for (const [i, b] of row.entries()) {
      if (i) expect(row[i - 1].right).toBeLessThanOrEqual(b.left);
      expect(Math.abs(b.middle - row[0].middle)).toBeLessThanOrEqual(2); // the eye is on the total's line
    }
    await live(wallet, 'button', 'Wallet options').click();
    for (const name of ['Customize', 'List view']) await expect(live(wallet, 'button', name)).toBeInViewport({ ratio: 0.99 });
    await live(wallet, 'button', 'Customize').press('Escape');
    await expect(live(wallet, 'button', 'Customize')).toHaveCount(0);
    await expect(live(wallet, 'button', 'Wallet options')).toBeFocused();
    await live(wallet, 'button', 'Wallet options').click();
    await live(wallet, 'button', 'Close wallet').press('Enter');
    await live(wallet, 'button', 'Show cards').click();
    await expect(live(wallet, 'button', 'Customize')).toHaveCount(0); // the menu doesn't stay open
    await still(page);
  });

  await test.step('folding a group keeps its total', async () => {
    for (const group of [/^E-wallets/, /^Other/]) await expect(wallet.getByRole('button', { name: group })).toHaveAttribute('aria-expanded', 'true');
    const banks = wallet.getByRole('button', { name: /^Banks/ });
    await expect(banks).toHaveAttribute('aria-expanded', 'true');
    await expect(live(wallet, 'button', 'Hide BPI balance')).toHaveCount(1);
    await saves(page, 'settings', () => banks.click());
    await expect(banks).toHaveAttribute('aria-expanded', 'false');
    await expect(banks).not.toContainText('₱800'); // the total sits beside the button
    await expect(wallet.getByText('₱800', { exact: true }).filter({ visible: true })).toHaveCount(1);
    for (const name of ['Hide BPI balance', 'Edit BPI']) await expect(live(wallet, 'button', name)).toHaveCount(0);
  });

  await test.step('grid → list', async () => {
    await saves(page, 'settings', () => pickOption(wallet, 'List view'));
  });

  await test.step('after a reload it is closed, still a list, still folded', async () => {
    await page.reload();
    await live(wallet, 'button', 'Show cards').click();
    await live(wallet, 'button', 'Wallet options').click();
    await expect(live(wallet, 'button', 'Grid view')).toHaveCount(1); // offers the other one
    await expect(live(wallet, 'button', 'List view')).toHaveCount(0);
    const banks = wallet.getByRole('button', { name: /^Banks/ });
    await expect(banks).toHaveAttribute('aria-expanded', 'false');
    await saves(page, 'settings', () => banks.click());
  });

  await test.step('hide one balance', async () => {
    await saves(page, 'settings', () => live(wallet, 'button', 'Hide BPI balance').click());
    await expect(live(wallet, 'button', 'Show BPI balance')).toHaveCount(1);
    await expect(live(wallet, 'button', 'Hide MariBank balance')).toHaveCount(1);
    await expect(wallet.getByText('₱500', { exact: true }).filter({ visible: true })).toHaveCount(0);
    await expect(wallet.getByText('₱ ••••', { exact: true }).filter({ visible: true }).first()).toBeVisible();
    await expect(live(wallet, 'button', 'Hide balances')).toHaveCount(1); // some still show
  });

  await test.step('hide all: no amount left anywhere, also after a reload', async () => {
    await saves(page, 'settings', () => live(wallet, 'button', 'Hide balances').click());
    await expect(live(wallet, 'button', 'Show balances')).toHaveCount(1);
    expect(await amountsIn(wallet)).toEqual([]);
    await page.reload();
    await expect(live(wallet, 'button', 'Show balances')).toHaveCount(1);
    expect(await amountsIn(wallet)).toEqual([]);
  });

  await test.step('show one while all are hidden: only that one', async () => {
    await live(wallet, 'button', 'Show cards').click();
    await live(wallet, 'button', 'Show BPI balance').click();
    await expect(wallet.getByText('₱500', { exact: true }).filter({ visible: true }).first()).toBeVisible();
    for (const name of ['Show Cash balance', 'Show MariBank balance', 'Show GCash balance']) await expect(live(wallet, 'button', name)).toHaveCount(1);
  });

  await test.step('every state fits a small phone', async () => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await fitsWidth(page, `the open wallet (list) at ${width}px`);
      await pickOption(wallet, 'Grid view');
      await fitsWidth(page, `the open wallet (grid) at ${width}px`);
      await pickOption(wallet, 'Customize');
      await expect(page.getByRole('region', { name: 'Customize', exact: true })).toBeVisible();
      await fitsWidth(page, `Customize at ${width}px`);
      await page.getByRole('button', { name: 'Done', exact: true }).click();
      await pickOption(wallet, 'List view');
    }
  });
});

test('customize: a design and color for the wallet and a card stay after a reload; Reset brings back Plain and Auto', async ({ page, context }) => {
  await setUpWallets(page, context, [['BPI', '500']]);
  const wallet = walletOf(page);
  const customize = page.getByRole('region', { name: 'Customize', exact: true });
  const choice = (group, name) => customize.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true });
  const picked = async (design, color) => {
    await expect(choice('Design', design)).toHaveAttribute('aria-pressed', 'true');
    await expect(choice('Color', color)).toHaveAttribute('aria-pressed', 'true');
    for (const group of ['Design', 'Color']) await expect(customize.getByRole('group', { name: group, exact: true }).getByRole('button', { pressed: true })).toHaveCount(1);
  };
  const target = async (name) => {
    await choice('What to customize', `Customize ${name}`).click();
    await expect(choice('What to customize', `Customize ${name}`)).toHaveAttribute('aria-pressed', 'true');
  };

  await live(wallet, 'button', 'Customize wallet and cards').click();
  await target('Wallet');
  await expect(customize.getByRole('group', { name: 'Design', exact: true }).getByRole('button')).toHaveCount(8);
  await expect(customize.getByRole('group', { name: 'Color', exact: true }).getByRole('button')).toHaveCount(10); // Auto + 8 + Custom
  await picked('Plain', 'Auto');
  await expect(customize.getByRole('button', { name: 'Reset Wallet', exact: true })).toHaveCount(0);
  await saves(page, 'settings', () => choice('Design', 'Waves').click());
  await saves(page, 'settings', () => choice('Color', 'Pink').click());
  await picked('Waves', 'Pink');
  await expect(customize.getByRole('button', { name: 'Reset Wallet', exact: true })).toBeVisible();

  await target('BPI');
  await picked('Plain', 'Auto'); // the wallet's look doesn't leak into the card
  await saves(page, 'wallet', () => choice('Design', 'Stars').click());
  await saves(page, 'wallet', () => choice('Color', 'Green').click());
  await customize.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(live(wallet, 'button', 'Open wallet')).toHaveCount(1); // came from closed

  await page.reload();
  await live(wallet, 'button', 'Show cards').click();
  await live(wallet, 'button', 'Wallet options').click();
  await live(wallet, 'button', 'Customize').click();
  await customize.getByRole('button', { name: 'Customize BPI', exact: true }).click();
  await expect(choice('What to customize', 'Customize BPI')).toHaveAttribute('aria-pressed', 'true');
  await picked('Stars', 'Green');
  await saves(page, 'wallet', () => customize.getByRole('button', { name: 'Reset BPI', exact: true }).click());
  await picked('Plain', 'Auto');
  await expect(customize.getByRole('button', { name: 'Reset BPI', exact: true })).toHaveCount(0);
  await target('Wallet');
  await picked('Waves', 'Pink');
  await customize.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(live(wallet, 'button', 'Close wallet')).toHaveCount(1); // came from open
});

test('customize: a custom color can be mixed for the wallet and a card; it stays after a reload and Auto takes it off', async ({ page, context }) => {
  await setUpWallets(page, context, [['BPI', '500']]);
  const wallet = walletOf(page);
  const customize = page.getByRole('region', { name: 'Customize', exact: true });
  const mixer = customize.getByRole('group', { name: 'Custom color', exact: true });
  const slider = (name) => mixer.getByRole('slider', { name, exact: true });
  const color = (name) => customize.getByRole('group', { name: 'Color', exact: true }).getByRole('button', { name, exact: true });
  const target = (name) => customize.getByRole('button', { name: `Customize ${name}`, exact: true }).click();
  const open = () => live(wallet, 'button', 'Customize wallet and cards').click();

  await open();
  await target('Wallet');
  await expect(mixer).toHaveCount(0);
  await color('Custom').click();
  await saves(page, 'settings', () => slider('Color').fill('120'));
  await expect(color('Custom')).toHaveAttribute('aria-pressed', 'true');
  await target('BPI');
  await expect(color('Auto')).toHaveAttribute('aria-pressed', 'true'); // the wallet's color doesn't leak into the card

  // A real drag: the color shows at once and is saved once, on letting go.
  await slider('Color').scrollIntoViewIfNeeded();
  const box = await slider('Color').boundingBox();
  const before = await stamp(page, 'wallet');
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await expect(color('Custom')).toHaveAttribute('aria-pressed', 'true');
  expect(await stamp(page, 'wallet')).toBe(before);
  await page.mouse.up();
  await expect.poll(() => stamp(page, 'wallet')).not.toBe(before);
  const mixed = await slider('Color').inputValue();
  expect(Number(mixed)).toBeGreaterThan(150); // about the middle: blue-green
  expect(Number(mixed)).toBeLessThan(210);

  await page.reload();
  await open();
  await target('BPI');
  await color('Custom').click();
  expect(Math.abs(Number(await slider('Color').inputValue()) - Number(mixed))).toBeLessThanOrEqual(2); // rounding
  await target('Wallet');
  await expect(slider('Color')).toHaveValue('120');
  await target('BPI');
  await saves(page, 'wallet', () => color('Auto').click());
  await expect(color('Auto')).toHaveAttribute('aria-pressed', 'true');
  await expect(mixer).toHaveCount(0);
});

test('offline: looks and hidden balances are saved and still there after a reload with no internet', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright runs offline service workers in Chromium only (real iPhones do support them)');
  await setUpWallets(page, context, [['BPI', '500']]);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);

  const wallet = walletOf(page);
  const pick = (name) => page.getByRole('region', { name: 'Customize', exact: true }).getByRole('button', { name, exact: true });
  await live(wallet, 'button', 'Customize wallet and cards').click();
  await pick('Customize Wallet').click();
  await saves(page, 'settings', () => pick('Dots').click());
  await pick('Customize BPI').click();
  await saves(page, 'wallet', () => pick('Teal').click());
  await pick('Done').click();
  await saves(page, 'settings', () => live(wallet, 'button', 'Hide balances').click());

  await page.reload(); // still offline
  await expect(live(wallet, 'button', 'Show balances')).toHaveCount(1);
  await live(wallet, 'button', 'Customize wallet and cards').click();
  await pick('Customize Wallet').click();
  await expect(pick('Dots')).toHaveAttribute('aria-pressed', 'true');
  await pick('Customize BPI').click();
  await expect(pick('Teal')).toHaveAttribute('aria-pressed', 'true');
  await context.setOffline(false);
});

test('Heads up and Today’s entries show 3 items at most, what is due first', async ({ page, context }) => {
  await setUp(page, context);
  const entries = page.getByRole('region', { name: 'Today’s entries', exact: true });
  const headsUp = page.getByRole('region', { name: 'Heads up', exact: true });
  await expect(entries.getByText('No entries yet today')).toBeVisible();
  await expect(headsUp).toContainText('All quiet');

  await page.goto('/plan');
  for (const category of ['Fare', 'Food', 'School', 'Load']) await addLimit(page, category, '5');
  await addToPlan(page, 'School', { 'What for?': 'Lab fee', Amount: '50', Due: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date()) });

  // Four entries, each using up a limit → 1 due item + 4 limits, and one entry too many.
  await page.goto('/');
  for (const name of ['Jeep, ₱15', 'Lunch, ₱80', 'Print, ₱5', 'Load, ₱50']) {
    await page.getByRole('button', { name: `Add ${name}`, exact: true }).click();
    await expect(page.getByText(`Saved ${name.split(', ')[1]} · ${name.split(',')[0]}`)).toBeVisible();
  }
  await expect(headsUp.getByRole('listitem')).toHaveCount(3);
  await expect(headsUp.getByRole('listitem').first()).toContainText('Lab fee');
  for (const i of [1, 2]) await expect(headsUp.getByRole('listitem').nth(i)).toContainText('limit');
  await expect(headsUp.getByRole('link', { name: 'Open Plan' })).toHaveAttribute('href', '/plan');

  await expect(entries.getByRole('listitem')).toHaveCount(3);
  await expect(entries).not.toContainText('Jeep'); // the oldest one is left out
  await expect(entries.getByRole('link', { name: 'See all entries' })).toHaveAttribute('href', '/history');
});

test('the open wallet offers a bank or an e-wallet only while there is none', async ({ page, context }) => {
  await setUp(page, context);
  const wallet = walletOf(page);
  for (const [added, missing] of [[null, ['Add a bank', 'Add an e-wallet']], ['BPI', ['Add an e-wallet']], ['GCash', []]]) {
    if (added) {
      await page.goto('/me');
      await addWallet(page, added, '100');
      await page.goto('/');
    }
    await live(wallet, 'button', 'Show cards').click();
    await expect(live(wallet, 'button', 'Close wallet')).toHaveCount(1);
    for (const name of ['Add a bank', 'Add an e-wallet']) await expect(live(wallet, 'button', name)).toHaveCount(missing.includes(name) ? 1 : 0);
    for (const name of missing) { // it opens right here, not on Me
      await live(wallet, 'button', name).click();
      await expect(page.getByRole('dialog', { name: 'Add wallet' }).getByRole('heading')).toHaveText('What is it for?');
      expect(new URL(page.url()).pathname).toBe('/');
      await page.keyboard.press('Escape');
    }
  }
});

test('phone header: no logo or name; streak, search and account; search fits small phones', async ({ page, context }) => {
  await setUp(page, context);
  await addExpense(page, 50, 'Food', 'Lunch test');
  await page.setViewportSize({ width: 390, height: 844 });
  const main = page.getByRole('main');
  await expect(main.getByText('Baon', { exact: true })).toHaveCount(0);
  await expect(main.locator('img[src*="logo"]')).toHaveCount(0);

  const tools = [main.getByRole('link', { name: /^\d+-day streak$/ }), main.getByRole('button', { name: 'Search entries', exact: true }), main.getByRole('link', { name: 'Me', exact: true })];
  const boxes = [];
  for (const tool of tools) {
    await expect(tool).toBeVisible();
    boxes.push(await tool.boundingBox());
  }
  const [streak, search, me] = boxes.map((b) => ({ left: b?.x ?? 0, right: (b?.x ?? 0) + (b?.width ?? 0), bottom: (b?.y ?? 0) + (b?.height ?? 0), middle: (b?.y ?? 0) + (b?.height ?? 0) / 2 }));
  expect(streak.right).toBeLessThanOrEqual(search.left);
  expect(search.right).toBeLessThanOrEqual(me.left);
  expect(me.right).toBeGreaterThan(390 - 40); // top right
  expect(Math.abs(streak.middle - me.middle)).toBeLessThanOrEqual(4);
  const greeting = await main.getByRole('heading', { level: 1 }).boundingBox();
  const date = await main.locator('header > p').boundingBox();
  const dateBottom = (date?.y ?? 0) + (date?.height ?? 0);
  expect(date?.y ?? 0).toBeGreaterThanOrEqual(me.bottom + 12); // a gap, then the date
  expect(greeting?.y ?? 0).toBeGreaterThanOrEqual(dateBottom);
  expect((greeting?.y ?? 0) - dateBottom).toBeLessThanOrEqual(12); // the greeting right under it

  const seen = main.getByText('Lunch test').filter({ visible: true });
  const before = await seen.count();
  await tools[1].click();
  const box = page.getByRole('searchbox', { name: 'Search entries' });
  await expect(box).toBeVisible();
  await expect(page.locator('input[type="search"]')).toHaveCount(1);
  await box.fill('lunch te');
  await expect.poll(() => seen.count()).toBeGreaterThan(before);
  await fitsWidth(page, 'search results at 390px');
  await box.fill('zzz');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await expect(page.getByText('Nothing matches that search.')).toBeInViewport({ ratio: 0.99 });
    await fitsWidth(page, `the open search at ${width}px`);
  }
  await box.fill('lunch te');
  await fitsWidth(page, 'search results at 320px');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/history\?q=lunch/);
});

test('one-tap buttons on a phone: short ones are narrow, longer names get more room, up to half the row', async ({ page, context }) => {
  await setUp(page, context);
  await page.setViewportSize({ width: 390, height: 844 });
  const section = page.locator('section[aria-labelledby="onetap-title"]');
  const row = section.locator('[aria-label="One-tap add"]');
  const half = await row.evaluate((el) => (el.clientWidth - 8) / 2); // 8px: the gap between two
  /** Each button's width, and which of its texts (name, amount) are cut off. */
  const pills = async () => {
    await still(page);
    return row.getByRole('button').evaluateAll((all) => all.map((b) => ({
      width: b.getBoundingClientRect().width,
      cut: [...b.querySelectorAll('span > span')].filter((s) => s.scrollWidth > s.clientWidth).map((s) => s.textContent),
    })));
  };

  const short = await pills();
  expect(short).toHaveLength(4);
  for (const { width, cut } of short) {
    expect(width).toBeLessThan(half - 10);
    expect(Math.abs(width - short[0].width)).toBeLessThanOrEqual(1);
    expect(cut).toEqual([]);
  }

  await section.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  for (const [from, to] of [['Jeep ₱15', 'Tricycle'], ['Lunch ₱80', 'Lunch with my classmates']]) {
    await dialog.getByRole('button', { name: from }).click();
    await dialog.getByLabel('Name').fill(to);
    await dialog.getByRole('button', { name: 'Done' }).click();
  }
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
  const [tricycle, long] = await pills();
  expect(tricycle.cut, 'a name that fits in half the row is cut off').toEqual([]);
  expect(Math.abs(long.width - half), 'a long name does not get half the row').toBeLessThanOrEqual(1);
  expect(long.cut).toEqual(['Lunch with my classmates']); // the amount stays whole
  await fitsWidth(page, 'Home at 390px');
});

test('keyboard: focus stays on a visible control, and Tab never reaches a hidden state', async ({ page, context, browserName }) => {
  await setUpWallets(page, context, [['BPI', '500'], ['GCash', '250']]);
  const wallet = walletOf(page);
  const customize = page.getByRole('region', { name: 'Customize', exact: true });

  await live(wallet, 'button', 'Open wallet').press('Enter');
  await expect(live(wallet, 'button', 'Close wallet')).toHaveCount(1);
  await focusIsIn(wallet, 'opening');
  await live(wallet, 'button', 'Edit BPI').press('Enter');
  const edit = page.getByRole('dialog', { name: 'Edit BPI', exact: true });
  await expect(edit).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(edit).toBeHidden();
  await expect(live(wallet, 'button', 'Edit BPI')).toBeFocused();
  await live(wallet, 'button', 'Wallet options').press('Enter');
  await live(wallet, 'button', 'Customize').press('Enter');
  await expect(customize).toBeVisible();
  await focusIsIn(customize, 'Customize');
  await customize.getByRole('button', { name: 'Done', exact: true }).press('Enter');
  await expect(live(wallet, 'button', 'Close wallet')).toHaveCount(1);
  await focusIsIn(wallet, 'Done');

  // WebKit skips buttons on Tab unless a system setting is on, so the Tab order is checked in Chromium.
  if (browserName === 'chromium') {
    await wallet.getByRole('button', { name: /^Banks/ }).press('Enter');
    await still(page);
    const open = await tabStops(page);
    expect(open).toEqual(expect.arrayContaining(['Close wallet', 'Move money', 'Hide balances', 'Hide GCash balance', 'Edit GCash']));
    for (const name of ['Open wallet', 'Show cards', 'Hide BPI balance', 'Edit BPI', 'Done']) expect(open).not.toContain(name);
  }

  await live(wallet, 'button', 'Close wallet').press('Enter');
  await expect(live(wallet, 'button', 'Open wallet')).toHaveCount(1);
  await focusIsIn(wallet, 'closing');
  if (browserName === 'chromium') {
    await still(page);
    expect((await tabStops(page)).sort()).toEqual(['Add wallet', 'Customize wallet and cards', 'Hide balances', 'Move money', 'Open wallet', 'Show cards']);
  }
});

test('customizing with the wallet’s top scrolled away brings Customize into view', async ({ page, context }) => {
  test.slow(); // five wallets to add first
  await setUpWallets(page, context, [['BPI', '500'], ['MariBank', '300', 'Savings'], ['Maya', '250'], ['GCash', '100'], ['Baon jar', '50']]);
  await page.setViewportSize({ width: 390, height: 844 });
  const wallet = walletOf(page);
  await live(wallet, 'button', 'Show cards').click();
  await still(page);
  await live(wallet, 'button', 'Edit Baon jar').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await live(wallet, 'button', 'Wallet options').evaluate((el) => { el.focus({ preventScroll: true }); el.click(); });
  await live(wallet, 'button', 'Customize').evaluate((el) => el.click()); // no scrolling back up to it
  await still(page);
  const done = page.getByRole('region', { name: 'Customize', exact: true }).getByRole('button', { name: 'Done', exact: true });
  await expect(done).toBeInViewport({ ratio: 0.99 });

  // With the wallet's top in view, Done and Close leave the page where it is.
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
  const before = await scrolled();
  await done.click();
  await still(page);
  expect(await scrolled(), 'Done scrolled the page').toBe(before);
  await live(wallet, 'button', 'Close wallet').click();
  await still(page);
  expect(await scrolled(), 'Close scrolled the page').toBe(before);
});

test('folding a group while scrolled down keeps it under the finger', async ({ page, context }) => {
  await setUpWallets(page, context, [['BPI', '500'], ['MariBank', '300', 'Savings'], ['GoTyme', '100'], ['GCash', '250']]);
  await page.setViewportSize({ width: 390, height: 844 });
  const wallet = walletOf(page);
  await live(wallet, 'button', 'Show cards').click();
  await still(page);
  const banks = wallet.getByRole('button', { name: /^Banks/ });
  await banks.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 100));
  const top = () => banks.evaluate((el) => el.getBoundingClientRect().top);
  for (const expanded of ['false', 'true']) {
    const before = await top();
    await banks.click();
    await expect(banks).toHaveAttribute('aria-expanded', expanded);
    await still(page);
    expect(Math.abs(await top() - before), `the group jumped (aria-expanded=${expanded})`).toBeLessThanOrEqual(2);
  }
});

test('on a 320px phone, the card picker and the top category link are 44px targets', async ({ page, context }) => {
  await setUpWallets(page, context, [['BPI', '500'], ['Maya', '250'], ['GCash', '100']]);
  await addExpense(page, 50, 'Food', 'Lunch');
  await page.setViewportSize({ width: 320, height: 700 });
  await live(walletOf(page), 'button', 'Customize wallet and cards').click();
  await still(page);
  const targets = [...await page.getByRole('group', { name: 'What to customize', exact: true }).getByRole('button').all(), page.getByRole('link', { name: /^Food took/ })];
  expect(targets.length).toBeGreaterThan(5);
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
});

test('Hide balances also hides every amount on the Today card and in its pop-up, and shows them again', async ({ page, context }) => {
  await setUpWallets(page, context);
  const today = page.getByRole('region', { name: 'Today', exact: true });
  /** Amounts in the "How it's counted" pop-up; it closes again, because the eye is behind it. */
  const inPopUp = async () => {
    await today.getByRole('button', { name: 'How it’s counted', exact: true }).click();
    const how = page.getByRole('dialog', { name: 'How it’s counted', exact: true });
    await expect(how).toBeVisible();
    const amounts = await amountsIn(how);
    await page.keyboard.press('Escape');
    await expect(how).toBeHidden();
    return amounts;
  };
  expect((await amountsIn(today)).length).toBeGreaterThan(0);
  expect((await inPopUp()).length).toBeGreaterThan(0);
  await saves(page, 'settings', () => live(walletOf(page), 'button', 'Hide balances').click());
  await expect.poll(() => amountsIn(today)).toEqual([]);
  await expect(today).toContainText('••••');
  expect(await inPopUp()).toEqual([]);
  await page.reload();
  await expect(today).toContainText('••••');
  expect(await amountsIn(today)).toEqual([]);
  expect(await inPopUp()).toEqual([]);
  await live(walletOf(page), 'button', 'Show balances').click();
  await expect.poll(async () => (await amountsIn(today)).length).toBeGreaterThan(0);
  expect((await inPopUp()).length).toBeGreaterThan(0);
});

test('Usual expenses: tapping a row shows its amount in the donut, tapping again the total', async ({ page, context }) => {
  await setUp(page, context);
  await addExpense(page, 60, 'Food', 'Lunch');
  await addExpense(page, 40, 'Fare', 'Jeep');
  await page.goto('/');
  const card = page.getByRole('region', { name: 'Usual expenses' });
  const donut = card.getByRole('img');
  const food = card.getByRole('button', { name: /Food/ });
  await expect(donut).toContainText('₱100');
  await food.click();
  await expect(food).toHaveAttribute('aria-pressed', 'true');
  await expect(donut).toContainText('₱60');
  await expect(donut).toContainText('Food');
  await food.click();
  await expect(donut).toContainText('₱100');
});

test('removing the only wallet still showing does not reveal the total of the hidden ones', async ({ page, context }) => {
  await setUpWallets(page, context, [['BPI', '0']]);
  const wallet = walletOf(page);
  await live(wallet, 'button', 'Show cards').click();
  for (const button of await wallet.locator('button[aria-label^="Hide "][aria-label$=" balance"]:not([aria-label="Hide BPI balance"])').and(page.locator(':not([inert] *)')).all().then((all) => Promise.all(all.map((b) => b.getAttribute('aria-label'))))) {
    await saves(page, 'settings', () => live(wallet, 'button', button).click());
  }
  await page.goto('/me');
  await page.getByRole('button', { name: /^Edit BPI/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove wallet' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto('/');
  await expect(live(wallet, 'button', 'Show cards')).toHaveCount(1);
  expect(await amountsIn(wallet)).toEqual([]);
  await saves(page, 'settings', () => live(wallet, 'button', 'Show balances').click()); // one tap shows them all
  await expect(live(wallet, 'button', 'Hide balances')).toHaveCount(1);
  await expect(wallet.getByText('₱ ••••', { exact: true })).toHaveCount(0);
});

test('quick taps all count, also when leaving Home at once; a look that can’t be saved says so', async ({ page, context }) => {
  await setUpWallets(page, context, [['BPI', '500'], ['Maya', '250']]);
  const wallet = walletOf(page);
  const customize = page.getByRole('region', { name: 'Customize', exact: true });
  const pick = (name) => customize.getByRole('button', { name, exact: true });
  const open = () => live(wallet, 'button', 'Customize wallet and cards').click();
  const looks = { 'Customize Wallet': ['Green', 'Coins'], 'Customize BPI': ['Red', 'Stars'], 'Customize Maya': ['Pink', 'Waves'] };

  await open();
  // One tap per task with nothing in between: faster than any finger.
  await customize.evaluate(async (el, names) => {
    for (const name of names) {
      [...el.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)?.click();
      await new Promise((next) => setTimeout(next));
    }
  }, [...Object.entries(looks).flat(2), 'Done']);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'History' }).click();
  await expect(page).toHaveURL(/\/history/);
  const allThere = async () => {
    await open();
    for (const [target, look] of Object.entries(looks)) {
      await pick(target).click();
      for (const name of look) await expect(pick(name)).toHaveAttribute('aria-pressed', 'true');
    }
  };
  // Back inside the app: a card shows a look only once it's stored, so this also waits for the last save.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click();
  await allThere();
  await page.reload();
  await allThere();

  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await pick('Customize BPI').click();
  await pick('Teal').click();
  await expect(page.getByText('Couldn’t save. Try again.')).toBeVisible();
  await expect(pick('Red')).toHaveAttribute('aria-pressed', 'true'); // back to what is stored
});

test.describe('desktop', () => {
  test.use({ isMobile: false, hasTouch: false }); // a real mouse, so hover styles apply

  test('the streak flame stands still, and plays on hover without changing size', async ({ page, context }) => {
    await setUp(page, context);
    await addExpense(page, 50, 'Food', 'Lunch');
    await page.setViewportSize({ width: 1280, height: 800 });
    const flame = page.getByRole('link', { name: '1-day streak', exact: true });
    const playing = () => flame.evaluate((el) => el.getAnimations({ subtree: true }).length);
    await page.mouse.move(0, 0);
    await expect.poll(playing).toBe(0);
    await flame.scrollIntoViewIfNeeded(); // or hovering scrolls it, and its place changes
    const box = await flame.boundingBox();
    await flame.hover();
    await expect.poll(playing).toBeGreaterThan(0);
    expect(await flame.boundingBox()).toEqual(box);
    await page.mouse.move(0, 0);
    await expect.poll(playing).toBe(0);
  });

  test('hovering or focusing the closed wallet, or opening it, never moves the rest of the page', async ({ page, context }) => {
    await setUpWallets(page, context);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    const wallet = walletOf(page);
    await expect(live(wallet, 'button', 'Open wallet')).toHaveCount(1);
    await expect(page.locator('input[type="search"]')).toHaveCount(1);
    await expect(page.getByRole('searchbox', { name: 'Search entries' })).toBeVisible();

    /** Top and height of one named card, in page coordinates. */
    const place = (name) => page.getByRole('region', { name, exact: true }).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [Math.round(r.top + window.scrollY), Math.round(r.height)];
    });
    const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
    const rightColumn = async () => [await place('Spent per day'), await place('Ipon cast'), await place('Usual expenses')];
    await still(page);
    const [height, closed, right, today] = [await pageHeight(), await place('Wallets'), await rightColumn(), await place('Today')];

    const cards = await live(wallet, 'button', 'Open wallet').boundingBox();
    if (!cards) throw new Error('The closed wallet has no cards to hover');
    await page.mouse.move(cards.x + cards.width / 2, cards.y + 10); // the top: the pocket covers the lower part
    await still(page);
    expect([await pageHeight(), await place('Wallets')], 'hover moved the page').toEqual([height, closed]);
    await page.mouse.move(0, 0);
    await live(wallet, 'button', 'Open wallet').focus();
    await still(page);
    expect([await pageHeight(), await place('Wallets')], 'focus moved the page').toEqual([height, closed]);

    await live(wallet, 'button', 'Open wallet').press('Enter');
    const view = wallet.getByRole('group', { name: 'View', exact: true });
    await expect(view.getByRole('button', { name: 'Grid view', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await still(page);
    expect((await place('Wallets'))[1], 'the wallet did not open').toBeGreaterThan(closed[1]);
    expect([await rightColumn(), await place('Today')], 'opening the wallet changed another card').toEqual([right, today]);

    await view.getByRole('button', { name: 'List view', exact: true }).click();
    await expect(view.getByRole('button', { name: 'List view', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(view.getByRole('button', { name: 'Grid view', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await still(page);
    expect(await rightColumn(), 'the list changed the right column').toEqual(right);
  });
});
