/**
 * Takes the still pictures with the real engine: one for each place, and the share images.
 * Run `npm run build && npm start -- -p 3300` first, then `node scripts/pictures.mjs [id ...]`.
 */
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const base = process.env.BASE ?? 'http://localhost:3300';
const only = process.argv.slice(2);
// SHARD=2/8 takes every eighth picture, starting with the third.
const [shard, shards] = (process.env.SHARD ?? '0/1').split('/').map(Number);
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
  ],
});
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
});
page.on('pageerror', (e) => console.log(e.message));
await page.goto(`${base}/explore?level=2&pictures`);
await page.waitForSelector('html[data-city=ready]', { timeout: 240_000 });
await page.waitForFunction(() => 'cityViews' in globalThis);
await page.addStyleTag({
  content: '.top, .ex > :not(.ex-pad), nextjs-portal { display: none !important }',
});
await mkdir('public/stills', { recursive: true });
await mkdir('public/share', { recursive: true });

const views = await page.evaluate(() => globalThis.cityViews());
const font = async (name) => (await readFile(`app/fonts/${name}.woff2`)).toString('base64');
const fonts = `@font-face{font-family:L;src:url(data:font/woff2;base64,${await font('anek-latin')});font-weight:400 700;font-stretch:80% 125%}@font-face{font-family:K;src:url(data:font/woff2;base64,${await font('anek-kannada')});font-weight:400 700;unicode-range:U+0C80-0CFF,U+200C-200D}`;
const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });

async function share(id, image, kn, name, colour) {
  await card.setContent(`<style>${fonts}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:url(data:image/jpeg;base64,${image.toString('base64')}) center/cover;font-family:L,K;color:#fff;display:flex;flex-direction:column;justify-content:flex-end;padding:0 0 46px 46px}
    .b{align-self:flex-start;background:#0c2f24;border-radius:8px;box-shadow:inset 0 0 0 5px #0c2f24,inset 0 0 0 7px rgb(255 255 255/.75);padding:30px 44px 34px 38px;font-weight:650;font-size:${name.length > 26 ? 50 : 66}px;line-height:1.14;letter-spacing:-.015em;${colour ? `border-bottom:14px solid ${colour}` : ''}}.b div:first-child{line-height:1.25}
    .s{align-self:flex-start;margin-top:14px;background:#0c2f24;border-radius:6px;padding:9px 18px 11px;font-size:26px;font-weight:500}</style><div class="b"><div>${kn}</div><div>${name}</div></div><div class="s">Next Station, Bengaluru</div>`);
  await card.evaluate(() => document.fonts.ready);
  await sharp(await card.screenshot())
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(`public/share/${id}.jpg`);
}

for (const [i, v] of views.entries()) {
  if (i % shards !== shard) continue;
  if (only.length > 0 && !only.includes(v.id)) continue;
  await page.evaluate((view) => globalThis.cityPose(view), v);
  await page.waitForTimeout(1500);
  await page
    .waitForFunction(() => globalThis.cityReady(), null, { timeout: 90_000, polling: 500 })
    .catch(() => console.log('slow:', v.id));
  await page.waitForTimeout(2600);
  const shot = await page.screenshot({ timeout: 120_000 });
  for (const w of [800, 1280])
    await sharp(shot)
      .resize(w)
      .avif({ quality: w === 800 ? 48 : 46, effort: 6 })
      .toFile(`public/stills/${v.id}-${w}.avif`);
  await sharp(shot).resize(800).webp({ quality: 68 }).toFile(`public/stills/${v.id}-800.webp`);
  const photo = v.photo
    ? await readFile(`public/photos/${v.photo}-960.webp`).catch(() =>
        readFile(`public/photos/${v.photo}-480.webp`),
      )
    : shot;
  if (v.name)
    await share(
      v.id,
      await sharp(photo).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 88 }).toBuffer(),
      v.kn,
      v.name,
      v.colour,
    );
  console.log(v.id);
}
await browser.close();
