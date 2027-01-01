# Decisions

Short notes on choices that aren't obvious from the code.

## One canvas behind every page

Loading the city costs about 2.5 MB for the first view. Doing that again on every page would be slow, so the canvas sits in the root layout and stays when the page changes. Pages tell it where to look. It stops drawing when no page shows it.

## The city starts late

The words, the fonts and one still picture come first. The engine is a separate download that starts when the browser is idle. With "save data" on, it waits until you ask.

## Timetable, not live tracking

There is no open live feed for the metro or the buses. Trains are placed by the public timetable, to the second, and the site says so wherever it shows them.

## Own shaders, no map service

Map services need keys, have limits and cost money when a page becomes popular. They also all look alike. The city here is drawn from files in the repository, with one set of light, haze and shadow shared by every material.

## Boxes, on purpose

Most buildings on the map are an outline without a height. Extruding 845,000 exact outlines would be about ten times the data, for shapes that are still guessed in the third dimension. A turned box of the same area reads the same from the air. Thirty landmarks are modelled by hand instead.

## `unsafe-inline` for scripts

Next.js puts page data in inline scripts. A nonce would avoid that, but then every page would have to be built for each request. The site shows no content from users, so static pages with a strict policy for everything else were the better trade.

## Kannada and English at the same size

On a name board in Karnataka, Kannada isn't a subtitle. Both names are set in the same typeface family, Anek, which was drawn for many Indian scripts at once.
