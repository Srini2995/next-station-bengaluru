# Decisions

Short notes on choices that aren't obvious from the code.

## One canvas behind every page

Loading the city costs about 2.5 MB for the first view. Doing that again on every page would be slow, so the canvas sits in the root layout and stays when the page changes. Pages tell it where to look. It stops drawing when no page shows it.

## The city starts late

The words, the fonts and one still picture come first. The engine is a separate download that starts when the browser is idle. With "save data" on, it waits until you ask.

## Timetable, not live tracking

There is no open live feed for the metro or the buses. Trains are placed by the public timetable, to the second, and the site says so wherever it shows them.

## Houses step aside

A camera close to a car in a narrow street sees mostly walls. Games solve this by moving the camera, which makes it jump. Here the houses move: in the vertex shader, every house and tree between the camera and what it follows sinks until you can look over it, and comes back up when you have passed. The line of sight is two uniforms in `engine/env.ts`. Station roofs fade out in the same way.

## Up goes forward

On the journey, scrolling down moves the trip forward. With the arrow keys that felt the wrong way round, as if the up key drove the car backwards. So once the 3D city is there, up goes forward and down goes back. Page Up, Page Down, Space and the wheel still do what they do on every page.

## The weather is asked by the browser

Open-Meteo is free without a key for sites like this one, and its limits count for each address. If our server asked, all visitors would share one limit with other sites at the same host. So each browser asks for itself, and when there is no answer the site says nothing.

## Two shapes for every vehicle

Close up a car has about 1,400 triangles, with round wheels and glass that mirrors the sky. Further away than 45 to 190 metres, depending on the computer, it is a box with the same colours.

## Own shaders, no map service

Map services need keys, have limits and cost money when a page becomes popular. They also all look alike. The city here is drawn from files in the repository, with one set of light, haze and shadow shared by every material.

## Boxes, on purpose

Most buildings on the map are an outline without a height. Extruding 845,000 exact outlines would be about ten times the data, for shapes that are still guessed in the third dimension. A turned box of the same area reads the same from the air. Fifty landmarks are modelled by hand instead.

## `unsafe-inline` for scripts

Next.js puts page data in inline scripts. A nonce would avoid that, but then every page would have to be built for each request. The site shows no content from users, so static pages with a strict policy for everything else were the better trade.

## Kannada and English at the same size

On a name board in Karnataka, Kannada isn't a subtitle. Both names are set in the same typeface family, Anek, which was drawn for many Indian scripts at once.
