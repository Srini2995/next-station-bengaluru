import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { withoutCity } from './helpers';

const pages = [
  '/',
  '/explore',
  '/places',
  '/places/vidhana-soudha',
  '/places/statue-of-prosperity',
  '/metro',
  '/metro/majestic',
  '/about',
  '/nowhere',
];

test.beforeEach(async ({ page }) => withoutCity(page));

for (const path of pages) {
  test(`${path} is accessible, fits the screen and has no errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !(path === '/nowhere' && m.text().includes('404')))
        errors.push(m.text());
    });
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    await page.waitForTimeout(600);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(wide).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .exclude('.labels')
      .analyze();
    expect(
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('every page has its own title, description, address and share picture', async ({
  request,
  baseURL,
}) => {
  const map = await (await request.get('/sitemap.xml')).text();
  const paths = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
  expect(paths).toHaveLength(5 + 100 + 88);
  const titles = new Set<string>();
  const images = new Set<string>();
  for (const path of paths) {
    const r = await request.get(path);
    expect(r.status(), path).toBe(200);
    const html = await r.text();
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    expect(title, path).toBeTruthy();
    titles.add(title!);
    expect(html.match(/<meta name="description" content="([^"]{50,210})"/), path).toBeTruthy();
    expect(new URL(html.match(/<link rel="canonical" href="([^"]+)"/)![1]!).pathname, path).toBe(
      path,
    );
    images.add(new URL(html.match(/<meta property="og:image" content="([^"]+)"/)![1]!).pathname);
  }
  expect(titles.size).toBe(paths.length);
  for (const image of images)
    expect((await request.get(`${baseURL}${image}`)).status(), image).toBe(200);
});

test('links and pictures on the main pages work', async ({ page, request }) => {
  test.slow();
  const seen = new Set<string>();
  for (const path of ['/', '/places', '/metro', '/about', '/places/lalbagh', '/metro/mg-road']) {
    await page.goto(path);
    const found = await page.evaluate(() => [
      ...[...document.querySelectorAll('a[href]')].map((a) => (a as HTMLAnchorElement).href),
      ...[...document.querySelectorAll('img')].flatMap((i) => [
        i.src,
        ...[
          ...(i.srcset || '').split(','),
          ...[...(i.parentElement?.querySelectorAll('source') ?? [])].flatMap((s) =>
            s.srcset.split(','),
          ),
        ]
          .map((s) => s.trim().split(' ')[0]!)
          .filter(Boolean),
      ]),
    ]);
    for (const url of found) {
      const u = new URL(url, page.url());
      if (u.origin === new URL(page.url()).origin) seen.add(u.pathname);
    }
  }
  for (const path of seen) expect((await request.get(path)).status(), path).toBeLessThan(400);
});

test('security headers are set', async ({ request }) => {
  const h = (await request.get('/')).headers();
  expect(h['content-security-policy']).toContain("default-src 'self'");
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['x-powered-by']).toBeUndefined();
});
