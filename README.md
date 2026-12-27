# Blakeley Village 2021

A walkable 3D model of Blakeley Village, 4747 30th Ave NE, Seattle, as it stood in 2021. It runs in the browser with three.js, on computers, phones and Quest headsets.

- `site/` is the whole website. It needs no build step: serve the folder and open `index.html`.
- `tools/` holds the scripts that made the data and the tests. They expect the scan and map downloads, which are not included.

## Controls

- **Computer:** W A S D to move, mouse to look, Shift to go faster. M opens the settings while you walk (hour, season, weather, sounds); `[` and `]` change the hour.
- **Phone:** the stick to move, drag to look, the Settings button for the rest.
- **Quest, hands:** pinch with the left hand and drag to walk; pinch with the right hand and drag sideways to turn. Keep the palms turned away from you. Tap the band on the left wrist for the menu. Tap the watch on the right wrist to change the hour, or pinch its rim and turn it.
- **Quest, controllers:** left stick to walk, hold the left trigger to go faster, right stick to turn, X for the menu (point at it with the right controller and press the trigger), A and B to change the hour.

From more than about 8 meters away the rooms are not drawn. Each window then shows one small picture of its own room, with the distance of everything in it, so the room still shifts as you walk past (`site/js/peep.js`, and `lookin()` in `kit.js`). The pictures are taken in the browser, nearest window first, and again when the hour, weather or furniture changes.

A stand-alone headset gets a lighter version of the same village (`site/js/lite.js`): pieces with the same material are drawn together, all rooms and shadows are prepared while loading, and mirrors only shine. `tools/vrprof.cjs` times a walk in an emulated headset.

VR needs an `https` address.

## Light

`site/js/clock.js` works out where the sun stands over Seattle for each hour of four days: April 13, June 21, October 20 and December 21. `tools/gi.py` (outdoors) and `tools/rooms.py` (rooms) bake the light that bounces off walls, ground and furniture for each of their 48 daylight hours, and apart from that for the sky and the lamps. The page mixes these for the hour and the weather (`mix.js`). Sun shadows are drawn once per hour and kept (`shade.js`).

## Trees and surroundings

`grow.js` grows each tree's branches to the height and width the scan shows, and `crown.js` sets sprays of leaves on the twigs. `tools/leaves.py` models those sprays leaf by leaf. `yards.js` has the bin yards, `nordheim.js` the student housing to the west, `entry.js` the way in from 30th Avenue, and `play.js` the two play structures. `tools/lots.py` lays out the parking lots and the ground around them.

## Sources

- Scan: King County 2021 lidar, USGS 3DEP. Aerial photo: USDA NAIP 2017, via USGS.
- Maps: © OpenStreetMap contributors, ODbL.
- Surfaces and clouds: Poly Haven, CC0. Furniture: Mint, CC0.
- Parked cars: [OpenX Assets](https://github.com/vevalabs/openx-assets) by Dogan Ulus, after models by [Daniel Zhabotinsky](https://sketchfab.com/DanielZhabotinsky), [Armored Wave](https://sketchfab.com/armoredwave), [razor24](https://sketchfab.com/razor24) and [wintrez](https://sketchfab.com/wintrez), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: hidden parts removed, simplified, recoloured, plain plates (`tools/carsource.py`, `carseen.py`, `carpack.py`, `carlod.mjs`).
- Sounds from Freesound, both CC0: [children in a playground](https://freesound.org/s/242920/) by acollier123, [crowd chatter](https://freesound.org/s/608996/) by Psykophobia.
- Hand and controller shapes: WebXR Input Profiles, MIT (`site/vr/LICENSE.md`).

What is measured, what follows photos and what is a guess is listed on the start page.
