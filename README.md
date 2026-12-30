# VAYU

## Game trailer

[![Watch the VAYU game trailer](media/trailer.gif)](https://hridhaan-s.github.io/vayu-flight/trailer.mp4)

Click the picture to watch the full trailer with sound (1 minute 36 seconds). It shows a take-off from Leh, the ten aircraft, the cockpit panel, the flight planner and radio navigation, mid-air refuelling, a carrier launch and landing, a dogfight and an ejection. Every shot was recorded in the game. The music was written for this trailer, so nobody else owns it. The file is also in this repo at [`media/trailer.mp4`](media/trailer.mp4).

## What it is

VAYU is a fighter jet flight simulator that runs in a web browser. You fly one of nine jets (Su-30MKI, Rafale, Tejas Mk 1, Mirage 2000, MiG-29UPG, MiG-21 Bison, Jaguar, MiG-27, and the AMCA, which is a concept that has not flown yet) or the LCH Prachand attack helicopter over the real Earth, drawn from satellite photos and real ground heights, and you can take off and land at about 6,400 real airports. On top of free flying there are dogfights against computer pilots, scrambles, emergencies, scripted missions and a test pilot mode where you change the aircraft and see what happens. It also has a flight academy with five lessons and a time trial through 14 gates, both on made-up terrain that works offline.

Play it at https://vayu-flight.vercel.app. It works with a keyboard and mouse, a gamepad, and by touch on tablets and phones.

Made by [Hridhaan Sahay](https://hridhaan.me). Open source under the MIT licence.

Fan-made. Not affiliated with the Indian Air Force.

For entertainment. Not for flight training or navigation.

## How to play

On the menu, pick a mode on the left, then an aircraft, an air base, the time of day and the clouds. Press `Fly now` or Enter. `World map` lets you start at any airport or map point instead.

The modes:

| Mode | What you do |
| --- | --- |
| Free flight | Fly anywhere. Start on the runway, on final approach (lined up to land) or already in the air. The helicopter is here too |
| Dogfight | Fight one to three bandits (enemy aircraft flown by the computer) with a gun and heat-seeking missiles. They shoot back. You choose how good they are and who starts behind whom. `Drone` is a practice target that never shoots, and a line at the bottom of the screen coaches you through each attack |
| Scramble | A raid is 40 km away and you are still on the runway. Take off, find them, stop them |
| Emergency | Something fails in flight: an engine fire, both engines dead, hydraulics, a jammed wheel, a fuel leak or battle damage. Get it back on the ground. Pick the helicopter and the list changes: engine fire, both engines out (autorotation), tail rotor failure, fuel leak or battle damage, with no ejection seat |
| Carrier | An aircraft carrier steaming into the wind in the Arabian Sea off Goa. Run up to full afterburner on the chocks, launch off the ski-jump, then come back and fly the ball down to an arrested landing on one of three wires. Miss them and it is a bolter: full power and go around. The landing safety officer talks you down and grades the pass. Three starts: on the deck, on a straight-in approach, or on the downwind leg of the landing pattern. The air sinks behind the ship, so the last seconds need a touch of power. The helicopter can lift off and land back on the moving deck |
| Missions | Five scripted jobs with radio calls and a score at the end: identify an unknown aircraft, bomb a radar site, refuel from a tanker in the air, land at night with little fuel, and a helicopter rescue of a pilot who ejected |
| Test pilot | Change the engine thrust, the weight, the wing, the nozzles or the fly-by-wire limiter, then fly the result. A card shows how the numbers changed |
| Academy | Five lessons on made-up terrain |
| Time trial | Fourteen gates against the clock on made-up terrain |

Every sortie in the real simulator is written up in the Logbook (top of the home screen): hours, flights, landings, deck traps, kills and losses, with your recent flights underneath. It is kept in the browser on your own device and nowhere else.

Free flight starts you on the runway. Hold Space for full power and steer with Q and E. Pull back with the Down arrow when you hear or see `ROTATE`, the call to lift the nose. Press G to raise the landing gear (the wheels) once you are climbing.

| Key | What it does |
| --- | --- |
| Down arrow / Up arrow | Pitch: nose up / nose down |
| A / D, or Left / Right arrow | Roll: tilt the wings left / right |
| Q / E | Rudder: swing the nose left / right. On the ground this steers the nose wheel |
| W / S | Throttle (engine power) up / down, while held |
| 0 to 9 | Set the throttle in steps. 0 is idle, 9 is full |
| Space | Afterburner (extra thrust that burns a lot of fuel), while held |
| W again at 100% | Locks the afterburner on. S turns it off |
| G | Landing gear up / down. Works in the air only |
| F | Flaps (wing panels that add lift at low speed), three positions. The Su-30MKI, MiG-29UPG, MiG-21 Bison, Jaguar and MiG-27 have them. The others move their own slats |
| B | Brake, while held: wheel brakes on the ground, airbrake (a panel that opens to slow the jet) in the air |
| L | Level the wings and fly level |
| H | Hold the current altitude. `[` and `]` change the selected altitude |
| K | Hold the selected heading. `-` and `=` change it |
| X | Release flares: bright decoys that pull heat-seeking missiles away from you. You get 12 per flight |
| Y | Master arm: weapons live / safe |
| Tab | Next weapon: gun, missiles, and bombs on the missions that carry them |
| Enter | Fire the gun (while held), launch a missile or drop a bomb |
| ` (backtick) | Next target |
| Backspace, twice | Eject. The canopy goes, the seat fires and you come down under a parachute |
| I | Engine start / stop |
| , and . | Left engine / right engine start or stop, on the twin-engine jets |
| P | Parking brake on the ground. Pause in the air |
| C | Next camera: chase, cockpit, far chase |
| V | Top view on / off |
| Z | Reset the camera view |
| M | Open the world map to fly somewhere else |
| T | Time of day: golden hour, daylight, night |
| O | Clouds: clear, few, scattered, broken |
| U | HUD mode: full, declutter (fewer symbols), off. The HUD (head-up display) is the green flight data drawn over the view |
| J | Radio channel: all, tower only, fighter controller only, off |
| \\ (or the ATC button) | Call the tower. A short menu opens: request landing and the radar steers you round to the runway with headings and heights, request take-off, ask for a low pass, or a radio check. Pick with the number keys. The same menu lists the nearest airfields: pick one and you get a marker and a heading to follow, and its own tower takes over as you arrive |
| / (or the TANKER button) | Call a tanker in free flight. It catches you up from behind in about a minute, moves in front, backs its basket onto your refuelling probe and fills your tanks. Fly level and steady and it does the rest. Press again to send it away. Jets only, and not the MiG-21 Bison, which has no refuelling probe |
| ; | Music station (live radio, or your own files). ' skips to the next track of your own files |
| N | Instrument panel show / hide |
| R | Restart the flight |
| Esc | Pause menu. Photo mode is in there: the moment freezes, the instruments hide, drag to look around, scroll or pinch to zoom, and Save photo keeps a high-resolution picture |
| ? | Pause and show the controls list |

G, F, H, K, I and the weapon keys do nothing in Academy and Time trial. Moving the stick cancels L and H.

The helicopter (last aircraft in Free flight) uses the same keys in a different way:

| Key | What it does in the helicopter |
| --- | --- |
| W / S | Hold to climb / descend. Let go and it holds its height. They move the lever (collective): above the middle it climbs, below it descends. On a touch screen the lever stays where you put it |
| Up / Down arrow | Speed up / slow down. Let go and it keeps that speed. Let go below 55 km/h and it stops in a hover |
| A / D, or Left / Right arrow | Slide sideways at low speed, bank and turn at speed |
| Q / E | Turn on the spot at low speed |
| L | Auto hover: stop and hold position from any speed |
| H | Hold the selected altitude |

There is no afterburner, no flaps, no gear lever and no ejection seat. If both engines stop it autorotates: the air flowing up through the rotor keeps it spinning, and the computer flares it on to the ground. `Setup` has a `Helicopter controls` switch. `Direct` gives you the raw lever and stick with none of this help.

- Mouse: left-drag to steer. Right-drag or Shift-drag to look around. The wheel changes the throttle. Shift + wheel zooms the camera.
- Tablet: the instrument panel has a stick, rudder buttons, two throttle levers and every switch drawn as a control you can touch, so the whole aircraft can be flown from the panel. Drag on the sky to look around.
- Phone: a stick appears at the bottom left, and a throttle lever with AB (afterburner) and BRK (brake) buttons at the bottom right, plus FIRE, weapon and flare buttons when you are armed. The `MORE` tray has the rest.
- Gamepad: the left stick flies, the right stick looks around, the triggers change the throttle.
- The instrument panel needs a window at least 980 pixels wide (900 on a touch screen). Its buttons do the same as the keys, and each one shows its key.

## Run it yourself

You need Node.js (it runs JavaScript outside the browser and comes with `npm`, its package installer), Google Chrome and an internet connection. Run these in the project folder:

1. `npm install` downloads the libraries into `node_modules/`. Do this once.
2. `bash build.sh VAYU.html` builds `VAYU.html`, the whole game in one file.
3. `node dev.mjs` serves `VAYU.html` at http://127.0.0.1:8790.

`bash build.sh` with no file name writes a test build to `build/dev.html` instead, so you can try a change without touching `VAYU.html`.

Open http://127.0.0.1:8790 in Chrome. Use that exact address, because the server refuses `localhost`. The page checks for a new build every 1.5 seconds. On the main menu it reloads by itself. In flight it shows a "New build ready" button instead. You can also open `VAYU.html` straight from disk.

The game needs WebGL2 (the browser feature for 3D drawing), which Chrome provides when hardware acceleration is on. Free flight needs the internet for map tiles (small square pieces of map that load as you move). Academy and Time trial work offline.

The build has three steps. First esbuild, a bundler (a tool that joins many JavaScript files into one), packs `src/world/city.worker.js` into `build/city.worker.txt`. Then it packs `main.js` and everything it imports into `game.js`. Last, `standalone.mjs` copies `index.html` and puts the styles, fonts and `game.js` inside it. Git does not store `node_modules/`, `game.js`, `build/` or `VAYU.html`. The steps above make them.

Two checks you can run:

- `node tools/fdm-check.mjs` runs the physics alone and prints numbers for each aircraft. It needs no browser.
- `node tools/play.mjs fly wait:5000 info fps` opens `build/dev.html` in Chrome without a window, presses `Fly now`, waits, then prints the flight state and the frame rate (pictures drawn per second). It expects Chrome at `/usr/bin/google-chrome`.

## Languages and tools

Languages and file formats:

- **JavaScript**: all the game code. The files are ES modules, which means they share code with `import` and `export`.
- **GLSL**: the language for shaders. A shader is a small program that runs on the graphics card. Here the shaders are written as strings inside the JavaScript. They draw the terrain, runway paint, buildings, clouds, shadows, runway lights, sky and engine flames.
- **HTML and CSS**: `index.html` is the page. `style.css` is its look: the menu, dialogs and buttons.
- **JSON**: a plain text format for data. Used for the airport database, the notes and the package list.
- **YAML**: another plain text format, used for settings. The deploy workflow is written in it.
- **Bash**: the Linux command shell. `build.sh` is a Bash script.
- **Python**: one old data script, `airports.py`.

Tools and libraries (code from other people that this project uses):

- **Node.js**: runs JavaScript outside the browser. The `.mjs` files are Node.js scripts: the build step, the local server and the test tools.
- **Three.js**: draws 3D through WebGL. Every 3D object in the game is made with it.
- **Leaflet**: an interactive map. It runs the world map in the flight planner.
- **esbuild**: the bundler that makes `game.js`.
- **playwright-core**: controls Chrome from a script, for automated tests.

Browser features:

- **WebGL2**: lets a page draw 3D with the graphics card.
- **Web Audio**: makes sound from code. The engine, tyre squeal, radio static and crash siren are all made this way. There are no sound files.
- **Web Speech**: turns text into speech. It speaks for the tower, the pilot and the cockpit warning voice.
- **Canvas 2D**: flat drawing. Used for the HUD, the instrument panel and the minimap.
- **Web Workers**: run code in the background, apart from the page, so heavy work does not freeze the game. Used to build the 3D buildings.

## What each file does

Game code in the root folder:

- `index.html`: the page skeleton. Two canvases (drawing areas) for the 3D view and the HUD, the main menu, the in-flight buttons and one dialog.
- `style.css`: all the styling. It also loads the fonts.
- `main.js`: the game shell. Menu, game loop (the code that runs for every picture drawn), keyboard, camera, landing score, the Academy and Time trial modes, and the glue between all the other modules.
- `input.js`: mouse steering, look-around, the throttle lever and wheel, and gamepad input.
- `jet.js`: builds the 3D aircraft from simple shapes (Su-30MKI, Rafale, Tejas Mk 1), their landing gear, and the sky reflection on the metal.
- `mirage.js`: the Mirage 2000 model.
- `exhaust.js`: engine nozzle flames.
- `effects.js`: flares and their smoke.
- `sound.js`: engine and wind sound.
- `scenery.js`: sky, sun, fog, water and the made-up terrain of the offline training range. It also gives the game the ground height at any point.
- `valley.js`: a river valley with bridges, a road, houses and trees for the offline range.
- `atlas.js`: the world map planner. Airport search, place search and runway choice.
- `leaflet.css`: Leaflet's own stylesheet, copied in with its image links removed.
- `barlow-latin-600-normal.woff2`, `barlow-condensed-latin-600-normal.woff2`, `barlow-condensed-latin-800-italic.woff2`: the font files.

`src/sim/` (the physics):

- `fdm.js`: the flight dynamics model, which is the physics. It works out the forces and torques (turning forces) on the jet, and it models the engine, fuel, landing gear springs, tyres and crashes. It also has the fly-by-wire logic: a computer between the stick and the control surfaces that keeps the jet inside safe limits. The helicopter lives here too: its rotor is worked out from blade pitch, rotor speed and the air flowing through it, with its own fly-by-wire and engine-out logic.
- `specs.js`: the numbers for each aircraft: size, mass, fuel, thrust, lift, drag and wheel positions. The helicopter's rotor, engine power and gearbox limit are here too.
- `atmosphere.js`: the standard atmosphere. Air temperature, pressure and density at a given height, and the airspeed a cockpit gauge would show.
- `trouble.js`: the Emergency mode. It breaks things (engine fire, dead engines, hydraulics, jammed gear, fuel leak, battle damage, bird strike, and for the helicopter a tail rotor failure) and scores how you handled it.
- `boat.js`: the Carrier mode. It holds the jet on the chocks until full power, tracks the approach against the glideslope and centreline of the angled deck, works out which arresting wire the hook catches (or calls a bolter or a wave-off), pulls the aircraft to a stop and grades the pass.
- `traffic.js`: the other aircraft in free flight: airliners with contrails, a transport and a pair of fighters working the airfield. Radar calls them out, they answer if you fly up beside them, and hitting one ends the flight. The tanker you call for fuel lives here too.
- `testbed.js`: the Test pilot mode. It builds a changed copy of an aircraft's numbers and works out the before and after figures for the card.

`src/combat/` (fighting):

- `arena.js`: runs a fight. It creates the bandits, steps their physics, keeps score and decides who has been hit.
- `pilot.js`: the computer pilot. It chooses what a bandit does each moment (turn in, climb away, shoot, break, drop flares) at three skill levels.
- `weapons.js`: the gun and missile numbers for each aircraft, bullet flight, missile guidance (how a missile steers at its target) and how flares fool it.
- `fx.js`: tracers (glowing bullets), missile trails, explosions and smoke. All of it is drawn with a few shared particle clouds so it stays fast.
- `gci.js`: the fighter controller on the radio, who calls out where the bandits are.

`src/missions/` (the scripted missions):

- `ops.js`: the five missions. Each one is a small script with stages, radio lines, a marker to fly to and a score. The bombs and the ground targets are here too.
- `craft.js`: the other aircraft you meet on missions: the airliner you intercept and the tanker you refuel from.

`src/world/` (the real Earth):

- `world.js`: ties the files below together for one location.
- `terrain.js`: the ground. It streams elevation (ground height) and satellite tiles into a quadtree (a square split into four smaller squares again and again, so land near you gets more detail). It also flattens the ground under runways.
- `surface.js`: the terrain shader. Haze, the curve of the Earth, shadows, shiny water, night lights, and the painted runways with their markings and numbers.
- `aero.js`: fetches OpenStreetMap vector tiles (map data sent as shapes, not pictures) and uses their runway lines to correct runway positions.
- `city.js`: loads the building tiles around the aircraft, draws them, and checks if you hit one.
- `city.worker.js`: the Web Worker that builds the buildings in the background.
- `blocks.js`: turns building outlines into 3D meshes (a mesh is a shape made of triangles) and takes roof colours from the satellite photo.
- `mvt.js`: reads the vector tile file format.
- `lights.js`: runway edge, threshold (runway start) and approach lights, and PAPI (four lights beside the runway that show if you are too high or too low).
- `clouds.js`: the 3D clouds, the white-out inside them, and their shadows.
- `shade.js`: shadows of the buildings and of the jet on the ground.
- `base.js`: what makes an airfield look military: shelters, hangars, a control tower, parked aircraft, trucks, the crash crew and a gate guardian (an old jet on a plinth).
- `ship.js`: the aircraft carrier. It builds the hull, the flight deck with its ski-jump and angled landing area, the island, wires, deck markings and wake, moves the ship through the water and tells the flight model where the deck is.
- `geo.js`: map math. Turns latitude and longitude into local metres and tile numbers.
- `airports.json`: the airport database. About 6,400 airports with their runways.

`src/ui/` (the displays) and `src/fx/` (effects):

- `src/ui/hud.js`: the green head-up display. Speed and altitude tapes, heading, pitch ladder, flight path marker, warnings, the landing score card and the radio text.
- `src/ui/minimap.js`: the moving map, made of satellite tiles with nearby runways drawn on it.
- `src/ui/radio.js`: tower and radar calls, other pilots on the radio, and the cockpit voice call-outs and warnings.
- `src/ui/panel.js`: the instrument panel. Gauges, warning lamps, a stick, throttle levers, switches and knobs you can click or touch.
- `src/world/base.js`: the airbase around each runway. Free flight → Start → Hangar (or Hangar start on the world map) adds a hollow hangar and a taxiway with a painted line to the runway.
- `tools/taxi-check.mjs`: holds full nose-wheel steering in every jet at taxi speeds and fails if one tips over.
- `src/ui/music.js`: the music. Live internet radio from Radio Paradise (main mix, rock, mellow, world, soul), plus one station that plays your own files. Song names come through `/radio/now`, which Vercel forwards to the station's public now-playing data.
- `src/fx/crash.js`: crash fire, smoke and debris. Also tyre smoke, sparks and the dust a rotor blows up.
- `src/fx/eject.js`: the ejection. Canopy, rocket seat, the pilot, the parachute and the landing.
- `src/fx/rotor.js`: the helicopter's sound. Blade thump, blade slap under load and the turbine whine.
- `src/models/heli.js`: builds the LCH Prachand helicopter model, its camouflage and its spinning rotor.
- `src/models/kit.js`: the shared shapes the newer jet models are built from: fuselage tubes, wings with a real aerofoil section, fins, nozzles, missiles, roundels and fin flashes.
- `src/models/squadron.js`: the MiG-29UPG, MiG-21 Bison, Jaguar, MiG-27 and AMCA models.

Build and tools:

- `build.sh`: the build script described above.
- `standalone.mjs`: joins the page, styles, fonts and `game.js` into one HTML file and adds the library licences.
- `dev.mjs`: the local live server. It serves `VAYU.html`, reloads the page after a new build, shows the notes, and writes page errors and frame rate to a log file.
- `notes.json`: the "just landed" notes shown on the local live page.
- `package.json`, `package-lock.json`: the libraries to install and their exact versions.
- `.github/workflows/deploy.yml`: a GitHub Actions workflow, which is a list of steps that GitHub runs on its own computers. On every push to `main` it installs the libraries, builds the game into `site/index.html` and hands that folder to GitHub Pages (GitHub's website hosting).
- `vercel.json`: build settings for Vercel, another website hosting service. Same install and build commands, same `site/` folder.
- `.gitignore`: what git should not store.
- `README.md`: this file.
- `tools/play.mjs`: a headless test driver (headless means Chrome runs without a window). It takes steps such as `fly`, `map:<place>`, `press:<key>`, `info`, `fps` and `shot:<name>`.
- `tools/fdm-check.mjs`: physics check. Prints top speed, turn, take-off and landing numbers for each aircraft.
- `tools/heli-check.mjs`: helicopter physics check. Start, lift-off, hover, dash, turn, quick stop, landing and an engine failure, at sea level, at Leh and at 5,000 m.
- `tools/trace.mjs`: physics check. Prints one Su-30MKI landing approach step by step.
- `tools/duel.mjs`: lets two computer pilots fight each other without a browser, to check that the bandits fly sensibly.
- `tools/glide.mjs`: physics check. Prints how far each jet glides with its engines off.
- `tools/airports.mjs`: downloads the OurAirports tables and builds `src/world/airports.json`.

Older leftovers from the first version. The current build does not use them:

- `instruments.js`: old round cockpit gauges. Nothing imports it.
- `airports.json` (root folder): old airport list, 2,422 airports with one runway each. Replaced by `src/world/airports.json`.
- `airports.py`: old Python script that made that list.
- `preview.mjs`: old preview server on port 8787. Replaced by `dev.mjs`.
- `check.mjs`: old script that opens `VAYU.html` in Chrome and saves a screenshot.
- `controls-test.mjs`: old control checks against the port 8787 server.
- `flytest.mjs`: old frame rate test with screenshots.
- `verify.mjs`: old scripted checks of the lessons, gates, take-off and landing.

## How the pieces fit

For every new picture on the screen (a frame), usually 60 times a second, the browser calls `frame()` in `main.js`, which does these steps in order:

1. Read the controls: held keys and the touch stick, plus mouse and gamepad through `input.js`.
2. Step the physics: `src/sim/fdm.js` works out the forces on the aircraft and moves it in fixed steps of 1/240 second, while Academy and Time trial use a simpler model inside `main.js`. Bandits, missiles and the mission script are stepped here too.
3. Copy the new position to the 3D jet model and place the camera.
4. Update the effects and the engine sound, and run the radio logic in `src/ui/radio.js`, which decides if the tower or the cockpit voice should speak.
5. Redraw the HUD and the instrument panel on their 2D canvases.
6. Let `src/world` load the terrain, buildings, clouds and runway lights needed around the aircraft, and update the shadows.
7. Draw the 3D scene with Three.js.

## Data and credits

- Satellite imagery: Esri World Imagery.
- Ground heights: Terrain Tiles, made by Mapzen and hosted on AWS.
- Buildings and runway outlines: OpenStreetMap contributors, served as vector tiles by OpenFreeMap.
- Airports and runways: OurAirports.
- Place search in the planner: the Open-Meteo geocoding service (it turns a place name into coordinates), which uses GeoNames data.
- Libraries: Three.js (MIT licence) and Leaflet (BSD 2-Clause licence).
- Typeface: Barlow and Barlow Condensed (SIL Open Font License).

The game shows this credit line during real-world flights:

```
Powered by Esri · Imagery © Esri, Maxar, Earthstar Geographics & contributors  ·  Elevation © Mapzen  ·  Map data © OpenStreetMap, OpenFreeMap  ·  OurAirports
```

Imagery and tile services have their own terms. Check them before hosting this publicly.

## Licence

VAYU's own code is open source under the MIT licence. See `LICENSE`. You can use it, change it and share it, as long as the copyright notice stays with it.

The map imagery, ground heights, map data, airport data, libraries and typefaces listed above are not covered by that licence. They keep their own terms.
