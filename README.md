# Blakeley Village 2021

A walkable 3D model of Blakeley Village, 4747 30th Ave NE, Seattle, as it stood in 2021. It runs in the browser with three.js, on computers, phones and Quest headsets.

- `site/` is the whole website. It needs no build step: serve the folder and open `index.html`.
- `tools/` holds the scripts that made the data and the tests. They expect the scan and map downloads, which are not included.

## Controls

- **Computer:** W A S D to move, mouse to look, Shift to go faster. M opens the settings while you walk (hour, season, weather, sounds, graphics); `[` and `]` change the hour. E picks up what the yellow dot marks, puts it down again, and works the kitchen shutter; a click throws. At a laptop E sits you down to write and Q picks the laptop up; Esc gets you up again.
- **Phone:** the stick to move, drag to look, the Settings button for the rest. Tap small things to pick them up, and a laptop to write.
- **Quest, hands:** pinch with the left hand and drag to walk; pinch with the right hand and drag sideways to turn. Keep the palms turned away from you. Tap the band on the left wrist for the menu. Tap the watch on the right wrist to change the hour, or pinch its rim and turn it. Pinch a small thing to pick it up, open the fingers to let go or throw; the right hand also fetches what it points at.
- **Quest, controllers:** left stick to walk, hold the left trigger to go faster, right stick to turn, the grips to pick things up, X for the menu (point at it with the right controller and press the trigger), A and B to change the hour.

From more than about 8 meters away the rooms are not drawn. Each window then shows one small picture of its own room, with the distance of everything in it, so the room still shifts as you walk past (`site/js/peep.js`, and `lookin()` in `kit.js`). The pictures are taken in the browser, nearest window first, and again when the hour, weather or furniture changes.

A stand-alone headset gets a lighter version of the same village (`site/js/lite.js`): pieces with the same material are drawn together, all rooms and shadows are prepared while loading, and mirrors only shine. `tools/vrprof.cjs` times a walk in an emulated headset.

VR needs an `https` address.

## Light

`site/js/clock.js` works out where the sun stands over Seattle for each hour of four days: April 13, June 21, October 20 and December 21. `tools/gi.py` (outdoors) and `tools/rooms.py` (rooms) bake the light that bounces off walls, ground and furniture for each of their 48 daylight hours, and apart from that for the sky and the lamps. The page mixes these for the hour and the weather (`mix.js`). Sun shadows are drawn once per hour and kept (`shade.js`).

## Things that move

`grab.js` lets you pick up, carry and throw the small things in the homes and three balls outside (`balls.js`), and moves the kitchen shutter of the community center. `aloft.js` has the crows (fall), the gulls (spring and summer) and the airliner with its contrail. `steady.js` calms the headset's hand tracking where one hand hides the other. `sound.js` plays the ambience, the calls and a footstep for each kind of ground.

## Sky

The clouds are computed, not drawn or photographed. `tools/skynoise.py` makes a volume of tiling noise, `tools/cloud.c` marches rays through it (heaps of cloud with thin ice cloud above, or a closed deck for gray days) and works out how much sun and sky light reaches the eye, and `tools/sky.py` does so for each of the 48 daylight hours: `site/data/sky_<season>_<part>.bin`. The page loads the three hours around the chosen one and colours them (`air.js`).

## Graphics

On a computer the settings have Low, Medium, High and Max (`LEVELS` in `main.js`): the size of the picture, the smoothing of edges, contact shade, the second shadow picture, and how far grass and full trees reach. Until you pick one, the page steps down by itself when it is slow, and it remembers your choice.

Max adds two things. `volume.js` marches the same clouds as `tools/cloud.c` in the graphics chip, a tile of the sky per picture, so that they drift and change; the sunlight dims when one passes the sun. `trace.js` traces rays through the solid parts of the village (about 1.15 million triangles, sorted by `bvh.js` when Max is first chosen): toward the sun, around each surface for bounced light, and mirrored in windows, car paint and puddles. Leaves, trunks and cars are not among the triangles; their shadows come from the shadow pictures and their mirror images from the picture of the surroundings. All of it runs in ordinary shaders, since a browser gives no access to a card's ray tracing cores.

## Rain and snow

`weather.js`: in rain the ground, plants, bark and boards turn darker and shinier where the sky reaches them, drops hang in grass and leaves near you, and paving carries a film of water that mirrors the sky and the buildings, with puddles in the dips. Snow is a switch of its own: it goes with a clear or a cloudy sky in winter, not with rain.

## Writing at the laptops

`thesis.js`: any laptop in the homes and the community center can be written on. Pick a term paper, a thesis or a dissertation and one of three made-up subjects, then type the text (computer) or tap the words that come next (phone, headset) before the deadline. Mistakes, silence and messages cost focus, focus makes the grade, and a dissertation ends with a defense. Unfinished work is kept in the browser. `tools/tests/thesistest.cjs` plays it from start to end.

## Snowmen

`snowman.js`: in winter, while snow lies, roll balls on any open ground except the parking lots and drives, stack them, and add stones, a carrot, sticks, a hat and a scarf. On a computer E does each step; in a headset, pinch low at the snow, push, lift and stack. They are kept in the browser.

## Light and air

Leaves throw a dappled shadow: `dapple()` in `shade.js` cuts round gaps across the line of the sun, shared by a whole crown, so that sun patches reach the ground while the crown looks as full as before. Leaves and grass glow when the sun is behind them (`kit.js`). `veil()` in `light.js` adds a thin haze that is thicker near the ground and brighter toward the sun; `air.js` sets how much by hour and weather. The asphalt has cracks, tar seams, new patches and oil spots (`worn()` in `site.js`, picture from `tools/cracks.py`); where they lie is made up, not surveyed.

Round the walker, computers draw a second, finer picture of the shadows (`near()` in `shade.js`, 1 to 1.5 cm per pixel), moved along in steps. `sunlit()` reads it: an edge is crisp where a thing touches the ground and softer the further away the caster is, as with the real sun. The headset keeps the one picture of the whole village. On clear days shade gets less skylight (`fill` in `air.js`), and the ground is darker under parked cars (`nearby()` in `turf.js`).

## Wear and contact shade

`site/js/age.js` ages the outside of the buildings: faded paint, single boards of another tone, dirt washed down in streaks and splashed up from the ground, green on the north side, a little flaking paint, moss on the roofs. It follows rules (height above the ground, side of the building), not the real walls. `tools/wear.py` paints the picture behind it.

`tools/ao.py` bakes the contact shade: how much of its surroundings, up to 1.6 m away, each spot of a wall, step or eave has close by, in 1/3 m cells (`site/tex/ao.webp`), and the same for the ground beside them, four points a metre (`site/tex/ao_g.webp`).

A phone builds all rooms and prepares its shaders while loading (`upfront()` in `main.js`), draws the shadows once an hour and sends new room light to the graphics chip in slices. `tools/phone.cjs` times a walk as a phone sees it.

## Buildings

`site/js/village.js` builds the houses from the scan and from Street View pictures of 2021 and 2025. The townhomes (A to F and H) come in two kinds: pairs under 10 m wide have a wide sliding door to the garden, wider ones a door, a picture window and an upper floor that stands out over them. `backSide()` makes the garden side: the roof that reaches out 1.4 m and steps back at the joints, a shed for every two homes with a storage closet for each, the walls between the patios, and the patios (`PATIO`). `tools/patio.py` paints those into the ground plan so that no grass grows on them (`patio.json` is the list as the page has it), and `bank()` in `kit.js` brings the lawn up to them. The flats (G, J and K) have storage towers between the balconies (`storeTower()`), and K a small side building. Heights of ridges, eaves, sheds and towers are the scan's; which homes have which door colour, what stands on the patios and what lies in the closets is made up unless a picture shows it.

## Trees and surroundings

`grow.js` grows each tree's branches to the height and width the scan shows, and `crown.js` sets sprays of leaves on the twigs. `tools/leaves.py` models those sprays leaf by leaf. `turf.js` sets grass, clover, ferns and fallen leaves on the ground around you (pictures from `tools/tufts.py`) and tells the ground where trunks and shrubs stand, for soil, shade and litter at their feet. `yards.js` has the bin yards, `nordheim.js` the student housing to the west, `entry.js` the way in from 30th Avenue, and `play.js` the two play structures. `tools/lots.py` lays out the parking lots and the ground around them. Where a neighboring building stands close, `lean.js` presses the crown together along the wall, so no branch goes through it.

U Village's parking garage follows the scan, not the map: OpenStreetMap has its north wall 2.4 m too close to the drive. The openings in its walls are a guess.

`uvillage.js` is the edge toward University Village along NE 49th St: the brick front of the garage building with the store above the parking, the dark store and the parking deck across the street, the white curb, both fences, the gate, the green sign, lamp posts and the street trees that the scan runs together. `trailside.js` is the west edge: the ramp to the Burke-Gilman Trail with its pipe rails and timber wall, the ivy, and the red hedge. `hotel.js` is the hotel behind that hedge. Places and heights are from the 2021 scan (walls, roof edges, gables, curb, fences, walks, ramp); colours, windows and rails follow Street View pictures of 2021 and 2025, and repeat where no picture shows a wall. Shops carry no names. `tools/patio.py` draws the walks, the ramp, the planting strip and the patios into the ground plan `site/tex/mask.png`; it runs after `tools/lots.py`.

## Sources

- Scan: King County 2021 lidar, USGS 3DEP. Aerial photo: USDA NAIP 2017, via USGS.
- Maps: © OpenStreetMap contributors, ODbL.
- Surfaces: Poly Haven, CC0. Furniture: Mint, CC0.
- Parked cars: [OpenX Assets](https://github.com/vevalabs/openx-assets) by Dogan Ulus, after models by [Daniel Zhabotinsky](https://sketchfab.com/DanielZhabotinsky), [Armored Wave](https://sketchfab.com/armoredwave), [razor24](https://sketchfab.com/razor24) and [wintrez](https://sketchfab.com/wintrez), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: hidden parts removed, simplified, recoloured, plain plates (`tools/carsource.py`, `carseen.py`, `carpack.py`, `carlod.mjs`).
- Sounds from Freesound, all CC0 (`tools/sound.py`, `tools/sound2.py`; `tools/hush.py` takes the songbirds out): [children in a playground by acollier123](https://freesound.org/s/242920/), [crowd chatter by Psykophobia](https://freesound.org/s/608996/), [day by conleec](https://freesound.org/s/149936/), [night by Federico_Casazza](https://freesound.org/s/539817/), [rain by ericnorcross81](https://freesound.org/s/573220/), [crow by qubodup](https://freesound.org/s/182090/), [crows by TRP](https://freesound.org/s/616975/), [crow by mudflea2](https://freesound.org/s/708181/), [gulls by kyles](https://freesound.org/s/637813/), [gulls by genghisattenborough](https://freesound.org/s/744592/), [airliner by CHallSmith](https://freesound.org/s/870469/), [concrete by JohnsonBrandEditing](https://freesound.org/s/244310/), [asphalt by tonu.muzic](https://freesound.org/s/877222/), [grass by ChloePieterse](https://freesound.org/s/764531/), [bark by pawsound](https://freesound.org/s/154849/), [wooden deck by PMarcy](https://freesound.org/s/399309/), [wooden stairs by RutgerMuller](https://freesound.org/s/51151/), [carpet by LewisEmmott5](https://freesound.org/s/732573/), [hard floor by SpliceSound](https://freesound.org/s/170506/), [snow by lwdickens](https://freesound.org/s/263490/).
- Hand and controller shapes: WebXR Input Profiles, MIT (`site/vr/LICENSE.md`).

What is measured, what follows photos and what is a guess is listed on the start page.
