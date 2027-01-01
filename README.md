# Next Station, Bengaluru

ಮುಂದಿನ ನಿಲ್ದಾಣ, ಬೆಂಗಳೂರು

**Live: https://next-station-bengaluru.vercel.app**

Bengaluru in 3D, as it is this minute. Every metro train is where the timetable puts it, the sun is where it really is, and 845,000 buildings stand where they stand.

![The first screen: the name of the city in Kannada and English, above Cubbon Park, Vidhana Soudha and UB City](docs/home.jpg)

## What you can do

| Page       | What is there                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/`        | One day in the city, from sunrise at Nandi Hills to the lights at night. Or pick any of the 100 places and fly there             |
| `/explore` | The whole map. Ride any metro train or bus. Drive a car or an auto with the arrow keys, or walk. Plan a trip, and move the clock |
| `/places`  | 100 places with their story, hours, nearest station, and one thing few people know                                               |
| `/metro`   | Trains out now, first and last trains, a fare finder, and a page for each of the 88 stations                                     |
| `/about`   | What is real, what is a guess, where the data comes from, and who took the photos                                                |

## Run it

You need Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. All the data is in the repository. Nothing needs a key or an account.

## Check it

```bash
npm run verify      # formatting, lint, types, unit tests, build
npm run test:e2e    # real browser: accessibility, search, planner, links, SEO tags, and one ride in the 3D city
```

The first browser test run needs `npx playwright install chromium`. GitHub Actions runs all of it on every push.

## How it is built

- **Next.js 16, React 19, TypeScript.** About 190 pages, all static. There is no server code, no database and no paid service. The weather comes straight from Open-Meteo, which needs no key.
- **Three.js with its own shaders.** One canvas lives behind every page, so the city stays loaded while you read. It starts after the page itself, and never on a page that doesn't show it.
- **The map is packed small.** 645 squares of 2 km, about 10 MB in all. The browser fetches only the squares near the camera.
- **It adjusts itself.** The engine times its own frames and moves between five levels of detail. Without WebGL the site shows still pictures, and everything except the rides still works.

More about why: [docs/DECISIONS.md](docs/DECISIONS.md). More about the data and how to rebuild it: [docs/DATA.md](docs/DATA.md). The brief it was built from: [docs/PROMPT.md](docs/PROMPT.md).

## Where things are

| Folder       | What is in it                                                                |
| ------------ | ---------------------------------------------------------------------------- |
| `engine/`    | The 3D city: ground, roads, buildings, trees, metro, buses, landmarks, light |
| `lib/`       | Timetables, routes, fares, the sun, and trip planning. No React, all tested  |
| `content/`   | Places, the words of the journey, stations, photo credits                    |
| `components` | The pages' parts, by page                                                    |
| `scripts/`   | Python that turns open data into `public/data`, and the picture tool         |

## Licences

The code is under the [MIT licence](LICENSE). The data and the photos are not:

- `public/data/`, `content/metro.json`, `content/bus.json` and the other map files are made from [OpenStreetMap](https://www.openstreetmap.org/copyright) and the [BMRCL](https://github.com/Vonter/bmrcl-gtfs) and [BMTC](https://github.com/Vonter/bmtc-gtfs) GTFS datasets by Vivek Matthew, all under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/). Heights come from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
- `public/photos/` are from Wikimedia Commons. The author and licence of each one are in `content/photos.json` and on `/about`.
- The weather is by [Open-Meteo](https://open-meteo.com/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It is free for sites without ads or subscriptions.
- The fonts are [Anek](https://github.com/EkType/Anek) and [Tiro Kannada](https://github.com/TiroTypeworks/Indigo), under the SIL Open Font Licence.

This is an independent project. It is not connected with BMRCL or BMTC, and it shows timetables, not live positions. Check with them before a trip that matters.
