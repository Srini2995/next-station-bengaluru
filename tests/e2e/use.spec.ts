import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { withoutCity } from './helpers';

test.beforeEach(async ({ page }) => withoutCity(page));

test('the journey starts, and its strip map follows along', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bengaluru');
  await page.getByRole('link', { name: 'Start the day' }).click();
  await expect(page.getByRole('heading', { name: /Nandi Hills/ })).toBeInViewport();
  await expect(page.locator('.strip [aria-current=step]')).toHaveText('Nandi Hills');
  // A phone shows only this stop and the next one.
  const stop = isMobile ? 'Hebbal' : 'Lalbagh';
  await page.locator('.strip a', { hasText: stop }).click();
  await expect(page.locator('.strip [aria-current=step]')).toHaveText(stop);
});

test('any place can be picked inside the journey', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'All places', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Places' });
  await expect(panel.getByRole('heading', { name: '100 places' })).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(100);
  const { violations } = await new AxeBuilder({ page }).include('.visit').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await panel.getByRole('searchbox').fill('karaga');
  await panel.getByRole('button', { name: /Dharmaraya/ }).click();
  await expect(panel.getByRole('heading', { name: /Dharmaraya Swamy Temple/ })).toBeVisible();
  await expect(page).toHaveURL(/see=dharmaraya-temple/);
  const card = await new AxeBuilder({ page }).include('.visit').analyze();
  expect(card.violations.map((v) => v.id)).toEqual([]);
  await panel.getByRole('button', { name: 'Kote Venkataramana Temple' }).click();
  await expect(panel.getByRole('heading', { name: /Kote Venkataramana/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the trip' }).first().click();
  await expect(panel).toBeHidden();
  await expect(page).not.toHaveURL(/see=/);
  // A link straight to a place.
  await page.goto('/?see=lalbagh');
  await expect(panel.getByRole('heading', { name: /Lalbagh/ })).toBeVisible();
});

test('search finds places by their other names, with the keyboard', async ({ page }) => {
  await page.goto('/explore');
  const box = page.getByRole('combobox', { name: 'Find a place, a station or a bus' });
  await box.fill('ulsoor');
  await expect(page.getByRole('option').first()).toContainText('Halasuru');
  await box.fill('glass house');
  await box.press('Enter');
  await expect(page.getByRole('heading', { name: /Lalbagh/ })).toBeVisible();
  await box.fill('kia 9');
  await expect(page.getByRole('option').first()).toContainText('Bus KIA 9');
  await box.fill('qqqq');
  await expect(page.getByText('Nothing by that name')).toBeVisible();
});

test('the planner compares metro, auto, car and walking', async ({ page }) => {
  await page.goto('/explore');
  await page
    .getByRole('combobox', { name: 'Find a place, a station or a bus' })
    .fill('electronic city');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Get there' }).click();
  await expect(page.getByText(/Purple Line|Green Line/).first()).toBeVisible();
  await expect(page.getByText(/About ₹\d+ by the meter/)).toBeVisible();
  await page.getByRole('button', { name: 'Swap from and to' }).click();
  await expect(page.getByRole('combobox', { name: 'From' })).toHaveValue(/Electronic City/);
});

test('fares and next trains answer on a station page', async ({ page }) => {
  // A Tuesday, 11:00 in Bengaluru.
  await page.clock.setFixedTime(new Date('2027-01-05T05:30:00Z'));
  await page.goto('/metro/mg-road');
  await expect(page.getByRole('heading', { name: 'Towards Whitefield' })).toBeVisible();
  await expect(page.locator('.screen li').first()).toContainText(/min|now/);
  await page.getByLabel('To', { exact: true }).selectOption({ label: 'Whitefield' });
  await expect(page.locator('.fare-sum')).toContainText('₹');
  await expect(page.locator('.fare-sum')).toContainText('Purple Line');
});

test('the menu works on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only on small screens');
  await page.goto('/about');
  await page.getByText('Menu', { exact: true }).click();
  await page.getByRole('link', { name: 'Places', exact: true }).click();
  await expect(page).toHaveURL(/\/places$/);
});

test('works without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    ...(baseURL ? { baseURL } : {}),
  });
  const page = await context.newPage();
  await page.goto('/places/bull-temple');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bull Temple');
  await expect(page.getByText('Few people know')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('The day starts on a hill')).toBeVisible();
  await context.close();
});
