import { expect, test } from '@playwright/test';

/** One run through the real 3D city, drawn in software: it loads, trains move, and you can ride. */
test('the city loads and you can get on a train', async ({ page }) => {
  test.setTimeout(240_000);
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
