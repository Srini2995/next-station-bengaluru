import { expect, test } from '@playwright/test';
import { sunny } from './helpers';

/** One run through the real 3D city, drawn in software: it loads, trains move, and you can ride. */
test('the city loads and you can get on a train', async ({ page }) => {
  test.setTimeout(240_000);
  await sunny(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/explore?level=0');
  await expect(page.locator('html')).toHaveAttribute('data-city', 'ready', { timeout: 150_000 });
  // Ten in the morning, when trains are running whatever the time of the test.
  await page.getByRole('slider', { name: 'Time of day' }).fill('600');
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Metro', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your ride' })).toContainText(
    /Next station|This station is/,
    { timeout: 30_000 },
  );
  await page.getByRole('button', { name: 'Get off' }).click();
  await expect(page.getByRole('region', { name: 'Your ride' })).toBeHidden({ timeout: 30_000 });
  // The airport bus, by its number.
  await page.getByRole('combobox', { name: /Find a place/ }).fill('kia9');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Your ride' })).toContainText('KIA-9', {
    timeout: 30_000,
  });
  expect(errors).toEqual([]);
});

test('the up key goes forward on the journey, and a car obeys the arrow keys', async ({ page }) => {
  test.setTimeout(240_000);
  await sunny(page);
  await page.goto('/?level=0');
  await expect(page.locator('html')).toHaveAttribute('data-city', 'ready', { timeout: 150_000 });
  await page.waitForTimeout(1000);
  const y = () => page.evaluate(() => scrollY);
  const hold = async (key: string, until: () => Promise<boolean>) => {
    await page.keyboard.down(key);
    await expect.poll(until, { timeout: 40_000 }).toBe(true);
    await page.keyboard.up(key);
    await page.waitForTimeout(1500);
  };
  await hold('ArrowUp', async () => (await y()) > 120);
  const far = await y();
  await hold('ArrowDown', async () => (await y()) < far - 40);
  // A quick tap counts too.
  const near = await y();
  await page.keyboard.press('ArrowUp');
  await expect.poll(y, { timeout: 20_000 }).toBeGreaterThan(near);
  await page.waitForTimeout(1500);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.strip [aria-current=step]')).toHaveText('Nandi Hills');

  await page.goto('/explore?level=0');
  await expect(page.locator('html')).toHaveAttribute('data-city', 'ready', { timeout: 150_000 });
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Car', exact: true }).click();
  const ride = page.getByRole('region', { name: 'Your ride' });
  await expect(ride).toContainText('to go', { timeout: 30_000 });
  await page.keyboard.down('ArrowUp');
  await expect(ride).toContainText('km/h', { timeout: 30_000 });
  await page.keyboard.up('ArrowUp');
  await ride.getByRole('button', { name: 'Let someone else drive' }).click();
  await expect(ride).toContainText('to go', { timeout: 30_000 });
});
