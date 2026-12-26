# Blakeley Village 2021

A walkable 3D model of Blakeley Village, 4747 30th Ave NE, Seattle, as it stood in 2021. It runs in the browser with three.js, on computers, phones and Quest headsets.

- `site/` is the whole website. It needs no build step: serve the folder and open `index.html`.
- `tools/` holds the scripts that made the data and the tests. They expect the scan and map downloads, which are not included.

## Controls

- **Computer:** W A S D to move, mouse to look, Shift to go faster.
- **Phone:** the stick to move, drag to look.
- **Quest, hands:** pinch with the left hand and drag to walk; pinch with the right hand and drag sideways to turn. Keep the palms turned away from you.
- **Quest, controllers:** left stick to walk, hold the left trigger to go faster, right stick to turn.

VR needs an `https` address.

## Sources

- Scan: King County 2021 lidar, USGS 3DEP. Aerial photo: USDA NAIP 2017, via USGS.
- Maps: © OpenStreetMap contributors, ODbL.
- Surfaces and skies: Poly Haven, CC0. Cars and furniture: Mint, CC0.
- Hand and controller shapes: WebXR Input Profiles, MIT (`site/vr/LICENSE.md`).

What is measured, what follows photos and what is a guess is listed on the start page.
