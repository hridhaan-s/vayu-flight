# VAYU • Browser flight simulator

Open VAYU.html in Chrome with WebGL 2 and hardware acceleration. VAYU-v1.html preserves the original offline release. VAYU-v2.html preserves the previous simulator build. VAYU-playtest.html is the earlier V2 playtest.

The game is an unofficial Indian Air Force inspired project. It is for entertainment. It is unsuitable for flight training or navigation.

## Quick start

Select the current jet name to choose the Su-30MKI, Rafale, Tejas Mk 1 or Mirage 2000. Drag on the menu background to inspect the aircraft. Double-click the background to reset. Free flight in Ladakh opens on a low pass over a fictional river valley.

- Left-drag anywhere in the sky to steer. Drag up to climb and sideways to bank into turns. Release to centre the stick. Use L to level out.
- Right-drag or Shift-drag to look around. Shift + wheel adjusts chase distance. Z resets the camera. C cycles views.
- Move the THR lever, use the wheel, or press 0 through 9 to set throttle. 0 means idle and 9 means full dry thrust. Speed responds gradually to thrust, drag and gravity. AB and BRK toggle afterburner and braking. Space and B also work while held.
- X releases a visual flare sequence. Each flight starts with twelve sequences.
- The two circular gauges indicate speed and altitude. The cockpit adds an artificial horizon, engine and vertical speed instruments. AGL gives clearance above the terrain. The small green circle with wings shows the flight path.
- With a standard mapped controller, fly with the left stick, look with the right stick, and adjust throttle with the triggers. On touchscreens, drag the left stick to fly and swipe the sky to look around.

## Flying

Choose the aircraft and click the time of day to cycle golden hour, daylight and night. Setup changes wind, units, automatic levelling and engine state on runway starts.

- World map opens the location picker. Type a city and press Search, enter decimal latitude and longitude, or choose an airport from the scrollable results. Zoom and tap to move the pin. Fly over pin starts a local flight on approach to that point.
- Choose an airport result for a runway start or a final approach. The directory includes 2,422 scheduled airports with eligible runway data. Each has one strip. The airport scenery uses an approximation of the runway over aerial imagery.
- M opens the planner in flight. R repeats your start. Esc pauses. C cycles camera views, V looks down and T cycles lighting.
- Use the down arrow to pull up, up to dive, A/D to roll and Q/E for rudder or ground steering. W/S change throttle. Hold Space for afterburner. B brakes. G operates the landing gear and F cycles flaps.
- I toggles engine power and P toggles the parking brake on the ground. H toggles altitude hold. Brackets adjust pitch trim. L resets trim and commands level flight. Pilot input cancels altitude hold.
- For a first runway start, use the default running engines. In the game, hold Space, pull back as you reach about 300 km/h and retract gear after climbing. Try a final approach with calm wind and the initial controls untouched. Brake with B after touchdown.
- The original offline regions remain accessible from the terrain menu. Academy and time trial use assisted handling and fictional terrain. The world map always starts free flight.
- Desktop keyboard is recommended. Touch support is limited to basic manoeuvring, power, gear and menu actions.

## Scope

Free flight uses a simplified flight path model with gravity, atmospheric density, lift, induced and parasitic drag, throttle lag, fuel, wind, gear, flaps, angle of attack and load limits. The flight control system, masses, fuel, coefficients, field performance, operating limits and handling are estimates. There is no validated flight-test match, complete cockpit replication, or full rigid-body or engine simulation. The airframes use custom geometry with nominal length and span. See [HAL](https://hal-india.co.in/product/lca), [Dassault](https://www.dassault-aviation.com/en/defense/rafale/specifications-and-performance-data/) [Dassault Mirage 2000](https://www.dassault-aviation.com/en/defense/customer-support/operational-aircraft/mirage-2000/) and the [DRDO press digest](https://www.drdo.gov.in/drdo/sites/default/files/drdo-news-documents/NPC01March2022.pdf#page=22).

The world map is a local flat projection scaled at the starting latitude, limited to starts within 78° of the equator. Imagery is draped over elevation, with no individual 3D buildings. Imagery dates, detail and coverage vary. Night lights are synthetic. Streaming can fall behind the aircraft or fail on a slow connection. Scenery and landing tests may differ from real features. Flight time is capped on very slow frames.

## Data and distribution

Online flights send tile requests for the viewed area to Esri and AWS. Place searches use Open-Meteo / GeoNames. No GPS permission is required. The game does not save the pin to browser storage. OurAirports runway and airport data are bundled. The three fictional regions still work offline.

- [Esri imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) and [attribution guidance](https://developers.arcgis.com/documentation/mapping-apis-and-services/deployment/basemap-attribution/)
- [Mapzen elevation tiles](https://registry.opendata.aws/terrain-tiles/)
- [Open-Meteo search](https://open-meteo.com/en/docs/geocoding-api)
- [OurAirports](https://ourairports.com/data/)

Before public distribution, review service terms, attribution by region, permitted usage and quotas. No production hosting, commercial imagery access or official endorsement is provided.

## Development

Run `node preview.mjs` from this directory for a local preview at http://127.0.0.1:8787/. The preview refreshes on the main menu when a new standalone build is ready. In flight, reload using the update button when convenient. The current user service lasts for this login and can be stopped with `systemctl --user stop vayu-live`.

Run npm ci then bash build.sh to regenerate game.js and VAYU.html. The standalone build embeds Three.js, Leaflet, the airport directory, fonts and library licenses. Run node check.mjs to preview the standalone file in Chrome on Linux. Run node verify.mjs for scripted manoeuvre and flat-runway checks. airports.py regenerates the directory using the OurAirports airports.csv and runways.csv tables saved as /tmp/vayu-airports.csv and /tmp/vayu-runways.csv.

Run `node controls-test.mjs` with the preview running to check mouse steering, the throttle, camera orbit, flare controls and cockpit switching. Run `node flytest.mjs` for Chrome frame timings and captures.
