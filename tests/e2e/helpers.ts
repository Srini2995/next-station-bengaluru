import type { Page } from '@playwright/test';

/** Most tests are about the pages, not the 3D city. Without WebGL the site shows its still pictures. */
export async function withoutCity(page: Page) {
  await sunny(page);
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith('webgl')
        ? null
        : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
}

/** The same weather in every test, whatever it is like outside. */
export const sunny = (page: Page) =>
  page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        current: { temperature_2m: 26.4, cloud_cover: 30, precipitation: 0, weather_code: 1 },
      },
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
