# Data

| What                           | From                                                                | Licence       | Date                             |
| ------------------------------ | ------------------------------------------------------------------- | ------------- | -------------------------------- |
| Buildings, roads, water, parks | OpenStreetMap                                                       | ODbL          | 31 December 2026                 |
| Metro lines and timetable      | [Vonter/bmrcl-gtfs](https://github.com/Vonter/bmrcl-gtfs)           | ODbL          | 5 December 2026                  |
| Bus routes and timetable       | [Vonter/bmtc-gtfs](https://github.com/Vonter/bmtc-gtfs)             | ODbL          | 4 December 2026                  |
| Heights                        | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), SRTM | open          | 2000, in 90 m steps              |
| Weather                        | [Open-Meteo](https://open-meteo.com/), asked by the browser         | CC BY 4.0     | now, every 15 minutes            |
| Photos                         | Wikimedia Commons                                                   | various       | see `content/photos.json`        |
| Facts about places             | Wikipedia, Karnataka Tourism and official pages                     | our own words | the source is named on each page |

## Rebuilding it

1. Run the **Data** workflow on GitHub. It downloads the buildings and the photos and puts them on a branch called `raw-data`.
2. Put that branch, the two GTFS datasets and the OpenStreetMap extracts in one folder and point `NSB_RAW` at it.
3. Run the scripts in this order:

```bash
python3 scripts/build_metro.py
python3 scripts/build_ground.py
python3 scripts/build_bus.py
python3 scripts/build_tiles.py
```

They need numpy, pandas, shapely, scipy, mapbox-earcut and Pillow.

## The format

Each `.bin` file is gzip. Inside: four bytes with the length of a JSON header, the header, then plain arrays. The header says where each array starts and what type it has. Coordinates are metres east and south of Vidhana Soudha. `engine/data.ts` reads it with the browser's own `DecompressionStream`.

## What is estimated

- **Heights.** 15,912 of 845,752 buildings have one on the map. For the rest the script picks a number of floors from the size of the plot.
- **Street trees.** Planted along real streets by a rule, more of them in the older, greener areas.
- **Bus positions.** Even speed between the first and last stop of a trip.
- **Road and walking times.** Typical speeds for the hour, in `lib/fares.ts`.

## Changing a place

Edit `content/places.ts`. A test checks that hours and prices always have an official page behind them.
