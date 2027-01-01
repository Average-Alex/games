# games

Browser games, published at https://average-alex.github.io/games/

- `wheelie-city.html` + `wheelie-city/`: Wheelie City, an e-moto wheelie game on real city streets (Vancouver, LA, Las Vegas, Miami, New York).
- `ridgeline-rush.html`: Ridgeline Rush.

## Wheelie City: graphics overhaul (stages 1 to 10 done)

Done in stages: lighting, materials, roads, cars, people, bike, buildings, clutter, effects, optimisation.

**Stage 1, lighting** (`lighting.js`, plus `core.js` and `gfx.js`)
- Two layers of sun shadow: a sharp one round you, and a wide one out to 300 m on High and Ultra. On Ultra, shadows soften with distance from what casts them.
- One film curve (`FILM_GLSL` in `core.js`) on every quality level. On Ultra light stays linear until the colour grade.
- Sun, shade and exposure over the day are set in `LIGHT` and `balance()`. Each city's colour grade is in `GRADE`.
- Daytime punch (`LIGHT.day`): stronger sun, deeper contrast and colour, shops lit all day, and on Ultra sun glare with light shafts (`rayMat` in `gfx.js`).
- Four samples a pixel on Ultra. Bounced light is weaker, and its dot pattern is gone.

**Stage 2, materials** (`materials.js`, plus the road shader `addWetRoad` in `map.js`)
- `surface(material, kind)` lays a photographed surface over any colour: grain, bumps, roughness and shade in the crevices, then streaks, scratches, rust, dust and rain. The kinds are in the `SURFACES` table. It works by position in metres, so models need no texture coordinates. Low skips it.
- Roads: cracks, repair patches and oil. Pavements: gum and spills. Road paint wears through.
- Walls: brick, stucco, siding, concrete and rusting steel at full sharpness. The red of a facade's roughness map marks wall, not window.
- Car paint (`carPaintMat`): metal flakes, clear coat, road dust; windows and black trim get their own look. Cloth has a weave and creases.
- New CC0 textures come from `tools/fetch_assets.py` (`textures`); the script also draws the wear, grime and cloth-fold maps itself (`drawn`, `folds`).

**Stage 3, roads** (`roads.js`, plus `buildBase` and `addWetRoad` in `map.js`)
- `roadSheet()` draws one sheet of street details with their bumps: manholes, drains, cover plates, lane arrows, bike symbols, skid marks, tar-sealed cracks, trench repairs, leaves. `roadDecals()` lays them out, one mesh per tile. Not on Low.
- Each stretch of road knows its lanes (`laneInfo`), so tyre tracks, oil lines, gutter dirt and slab joints follow them.
- Curbs are 3 m stones with a gutter; painted near some corners; pavements ramp down at crossings with a bumpy yellow plate.
- `GeoBuf.face()` turns triangles the right way up. Without it the pavement on one side of each street was black.

**Stage 4, cars** (`cars.js`, plus `vehicles.js`, `drive.js`, `economy.js` and `map.js`)
- 23 real models (`CAR_MODELS`): 15 cars, and 8 trucks and buses. They're used for traffic, parked cars, police and the cars you drive. `TRAFFIC_MIX` and `PARKED_MIX` set how common each one is.
- One shader (`carMaterial`) does paint, flakes, clear coat, dust, scratches, rust, rain, dents and lamps. `carLook` gives each car its own mix; `dentCar` pushes in the side that was hit.
- Drawn in batches by `carsFrame()`, just before each frame: three levels of detail by distance, a soft shadow underneath, spinning and steering wheels, brake lights, signals and sirens. Low and Medium load half-size textures.
- If the models can't load, the old simple cars come back.
- Trucks and buses have dark windows with nothing inside. Police motorbikes and helicopters are still simple shapes.
- Rebuild from the downloaded `.glb` files: `python -I tools/build_car_textures.py <glb folder> <work folder>`, then `node tools/build_cars.mjs <glb folder> <work folder> <meshoptimizer folder> <driver.json>`. The driver is the game's own pedestrian, saved in a sitting pose.

Car model credits (also on the start screen). Both are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and were simplified, repacked and recoloured for this game:
- The 15 cars: [DanielZhabotinsky](https://sketchfab.com/DanielZhabotinsky) on Sketchfab.
- The trucks and buses: [Generic civil service vehicles pack](https://sketchfab.com/3d-models/generic-civil-service-vehicles-pack-8ff2a13f30914932a70c7950cfa58465) by comrade1280.

**Stage 5, people** (`folk.js`, plus `people.js`, `life.js`, `wardrobe.js`, `footcops.js`, `foot.js` and `play.js`)
- 61 realistic people with skeletons (`FOLK`): pedestrians, office, shop, building and hospital workers, police, children, and you. They have their own faces, hair and clothes; outfits and hair are recoloured, and skin tones and heights vary (`folkMat`), so a crowd repeats less. Which of them you load changes from one session to the next, and who you meet suits the area (`hoodRole`).
- Motion capture for standing, walking, running, talking, phoning, texting, dancing and cheering. `folkAlive` adds blinking, eyes and heads that follow you, and moving jaws.
- Limp bodies in crashes and when somebody is knocked down: `ragStart`, `ragStep`, `ragEnd`. Looks only; where a body ends up is still decided by the crash code.
- **Hands and habits** (`carry.js`): coffees, shopping bags, phones (texting, calling, filming a crash) and umbrellas when it rains. The arm that holds something takes its pose from a recorded movement while the rest of the body walks. People standing about wait, fidget, sip and check their phones, changing every few seconds; friends stop and talk face to face; some sit on benches. Everyone walks at the speed their own walk was recorded at.
- **Skin, cloth and builds** (`folkMat`): light reddens where it leaves the skin, cloth shows its threads up close, and bodies are slim, average or heavy.
- **You**: a long-sleeved top has contrast sleeves with piping, and on the bike you also get gloves and knee panels.
- Three levels of detail. Low loads 12 people, Medium 20, High 32, Ultra all; most of them load while you play.
- If they can't load, the old simple people come back.
- Files are in `wheelie-city/assets/people/rb/`. To rebuild: `python -I tools/build_people_textures.py <download folder> <work folder>`, then `node tools/build_people.mjs <download folder> <work folder> <node_modules with three 0.128 and fflate> <node_modules with meshoptimizer>`. `tools/people.json` lists who is used.

People and most movements: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence (`wheelie-city/assets/people/rb/LICENSE.md`), simplified and recoloured for this game.

**Stage 6, bikes** (`bikemodels.js`, plus `bike.js`, `play.js`, `drive.js`)
- Every bike you can ride is a real model with working forks, swingarm, wheels, steering and lamps. `BIKE_MODELS` says which model each bike uses; `modelBike()` puts it together and tells the rider where the grips, seat and pegs are.
- `bikedetail.js` (loaded before `bikemodels.js`) is what you see up close: shade in the gaps (worked out once per model, `bikeShade`), tyre lettering and scuffed treads, different metals (cast, brushed, brake discs, heat-stained exhausts, chain), race graphics (`bikeArt`, all made up for this game), and the chains, brake hoses and cables some models came without (`BIKE_CHAIN`, `BIKE_HOSE`).
- Bikes get dirty and scratched while you play: grass and sand cover them in mud or dust, rain washes it off, crashes leave scratches (`bikeWear`, `bikeScuff`). It is kept per bike until you reload the page, and doesn't change how the bike rides.
- Spokes turn into a soft disc at speed. Low has only the shade in the gaps; Medium has everything except the raised details.
- The dirt helmet is a model too. The street helmet (`fullFaceHelmet`) is made in code.
- If a model can't load, the old simple bike comes back.
- Rebuild from the downloaded `.glb` files: `node tools/build_bikes.mjs <glb folder> <meshoptimizer folder> [model…]`. Files are in `wheelie-city/assets/bikes/`.

Bike and helmet credits (also on the start screen). All from Sketchfab, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplified, repacked and recoloured for this game, with logos removed:
- [Talaria Sting](https://sketchfab.com/3d-models/talaria-sting-e-bike-e-moto-cdef74b4658049948b06afdda5ae0638) by rizzidybigmac
- [Stark Varg](https://sketchfab.com/3d-models/stark-varg-27a2bb8f641c478b81ab37356255d826) by tashatitsworth87
- [KTM 450 EXC](https://sketchfab.com/3d-models/ktm-450-exc-d4a99a39c0ff48378ba47af8f8b74dea) by Motocross 3D
- [2 Stroke Dirt-Bike](https://sketchfab.com/3d-models/2-stroke-dirt-bike-703c2391f70c47bea4f86412c8b4738b) by moto man 135
- [Yamaha YZF-R3 2017](https://sketchfab.com/3d-models/yamaha-yzf-r3-2017-e346487f74504cc780a4aa6b92c5ee24) by e-restrepo1114
- [CBR600RR](https://sketchfab.com/3d-models/cbr600rr-c55de4b5e63847e188add3736aed58bf) by Digital Sloppy
- [Z1000 2014](https://sketchfab.com/3d-models/z1000-2014-70cecfa5568347428c5ad72e9a156be9) by e-restrepo1114
- [Three Cylinder Naked Street Bike](https://sketchfab.com/3d-models/three-cylinder-naked-street-bike-0897a975845647919728095d117a6255) by Jamie Hamel-Smith
- [Electric Scooter](https://sketchfab.com/3d-models/electric-scooter-low-poly-game-ready-e22bffc784b04a93acc83599fa7a81c0) by Delandi
- [Dirtbike Helmet](https://sketchfab.com/3d-models/dirtbike-helmet-b9257d77a8ba437b8e4aa2cc1e7eb51e) by moto man 135

**Light and air** (`atmos.js`, plus `gfx.js`)
- Atmospheric scattering, volumetric light, glow from bright things (`GlowPass`) and a colour grade that follows the time of day (`LOOKS`, `gradeFrame`). Ultra only, because only Ultra has the extra picture passes.
- Relief on brick, bark, gravel and other surfaces (`relief` in `materials.js`): High and Ultra.

**Shops, homes and rooms** (`rooms.js`, `goods.js`, `furnish.js`, `props.js`, `shops.js`, `interiors.js`, `homes.js`, `levels.js`)
- `roomShell()` builds a room, `roomLit()` lights it (up to 12 lamps, shade in the corners, reflections of the room itself). `scanMat()` mixes clean, worn and dirty versions of a photographed floor or wall by height, along the paths people walk.
- `prop()` puts in one of 179 scanned objects; `stock()` and `gondola()` fill shelves with goods in made-up brands (`tools/build_goods.py`); garments are cut from the people models.
- `roomWarm()` hands the indoor shaders to the graphics driver while the city loads, so doors open without a long freeze. A new kind of indoor material should appear in one of `WARM.rooms`.
- `shopfront.js`: shop fronts with real frames, and furnished rooms behind the glass. The rooms are pictures with depth, taken in the game and packed by `tools/build_shopwin.py`.

**Ground** (`erosion.js`, plus `terrain.js`, `world.js` and `addGroundDetail` in `core.js`)
- Hydraulic erosion: `erode()` runs drops of rain down a height grid. It shapes the wild hills as a city loads (`erodeCity`; never within 80 m of a street, building or railway), the far mountains, and the fine gullies on open ground (`tools/build_erosion.mjs` makes that tile).
- Texture splatting (`SPLAT_GLSL`): rock, gravel, sand, cracked earth, leaf litter, soil and grass, chosen by slope and by where water ran, blended by the height of each. Not on Low.

**Voices, blood, interface** (`voice.js`, `blood.js`, `icons.js`, `ui.css`)
- Everyone is some kind of person (a grump, a gossip, a surfer, a nervous wreck, a granny...), with their own voice and their own lines: `tools/voice_people.py`. Police have two. The game says what the moment calls for; `voice.js` has them put it their way, and people standing together answer each other.
- To add lines or people: edit `tools/voice_people.py`, run `tools/voice_lines.mjs`, then `tools/build_voices.py`.
- Blood is drops that fly, land and leave marks, and pools that spread and dry.
- The phone, menus and map use line icons drawn for this game instead of emoji.

Objects: [Poly Haven](https://polyhaven.com/models) (CC0), simplified by `tools/build_props.py` and `tools/build_props.mjs`. Voices: made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0).

### Stage 7: buildings, and Miami's sky (2026-12-27)

- **Walls** (`facades.js`, Medium and up; Low keeps the painted walls): windows sit back in the wall with frames, sills and the sun's shadow in the opening. Behind the glass are rooms with lamps, blinds and curtains, and the glass reflects the city. Every wall fits a whole number of windows to its own length. Far away it all fades to something simpler.
- **Fittings** (`fittings.js`): scanned cornices, doors, shutters, window air conditioners, roof units and ducts, meter boxes and downpipes, drawn as instances near the player only. Backs of shops get shutters and pipes; poorer blocks get rust and graffiti, rich ones almost none.
- **Roofs**: thick parapets with a capping, a hut with a door, set-back machine floors and masts on towers.
- **Miami**: muted pastel walls, and Art Deco ledges, stripes and stepped fins on the low blocks (`isDeco`, `modular.js`). A new daytime sky, deep blue with white clouds. The day starts at 9:12 so the sun isn't straight ahead.
- **Sources**: the pieces are from Poly Haven's modular sets (CC0), as are the `white_stucco` texture and the `sunflowers_puresky` sky. The graffiti is drawn by `tools/fittings.py`.
- **Rebuilding**: `tools/fittings.py` picks the pieces, then `tools/build_props.py` and `tools/build_props.mjs` pack them into `assets/fittings`. For the sky: delete its `.jpg` and run `tools/fetch_assets.py skies`.

### Stage 8: street clutter (2026-12-27)

- **What's there** (`street.js`, Medium and up): hydrants, bins, rubbish bags, benches, power cabinets, wooden power poles with wires between them, wire fences round industrial yards, concrete blocks, picnic tables, cafe tables, planters, and piles of junk behind buildings. New York puts its bags on the kerb. Poorer streets get more rubbish and rust, rich ones hardly any. Everything is placed from the map's own numbers, so all online players start with the same street.
- **Loose things fly**: bins, bags, boxes, tyres, barrels, chairs and tables get knocked away by a bike or car (`STREET_LOOSE`), without changing how the bike rides. Each player sees only what they knock over themselves. Hydrants, benches, fences and poles are solid.
- **Built in code**: street lamps, traffic lights with hoods and a hand or walking figure for pedestrians, bus shelters with posters, and billboards on roofs and beside highways that light up at night.
- **Adverts**: every brand is made up. They're drawn in `tools/ads.html`; `tools/ads.mjs` turns that into the picture sheet.
- **Sources**: the models are from Poly Haven (CC0), put together by `tools/street.py` and packed by `tools/build_props.py` and `.mjs`.

### Stage 9: effects (2026-12-27)

Everything here is code: nothing to download. The new file is `wheelie-city/effects.js`; the particles themselves are still moved and lit on the graphics card by `wheelie-city/gfx.js`.

- **Dust and dirt**: sand and dry earth lift behind the wheels, a spinning back wheel throws clods, and a jump lands in a ring of dust. Fast and heavy traffic stirs up a dry street. Wet ground makes mud, not dust.
- **Tyre smoke**: burnouts, locked brakes and handbrake turns. Skid marks follow the slope and no longer break up at speed, and cars leave a pair of them (and screech, which they never did before).
- **Road spray**: on wet roads every wheel throws mist and drops, yours and the traffic's.
- **Exhaust**: petrol bikes and cars. Thin in the warm, white in the cold, blue-grey off a two-stroke, with a small pop of flame when you shut the throttle at high revs. Electric bikes have none.
- **Sparks** bounce off the road and slide.
- **After dark** smoke and spray are lit by the street lamps (and by your headlights when you drive a car; the bike has none).
- **Heat shimmer** (Ultra): over hot roads by day, with a mirage far ahead, and over engines, exhausts and jet nozzles. Strongest in Las Vegas, weakest in Vancouver, none in rain, fog or at night.
- **Bloom**: High now has it too (Ultra already did).
- **Motion blur only at speed**: it comes in at about 60 km/h and is full by 125. High gets a simpler version at the edges of the picture. The Motion blur setting turns both off.

Low and Medium get the particles only, fewer of them.

### Stage 10: smooth and quick (2026-12-27)

Nothing here changes how the game looks. The new file is `wheelie-city/perf.js`. The game also has its own copy of three.js r128 now, `wheelie-city/lib/three.r128.js`: the official file with a few small changes, each explained in `tools/patch_three.mjs`, which makes it.

- **Loading**: the graphics driver builds the shaders in the background instead of holding up the page. In Los Angeles on Ultra "Preparing graphics" went from about 10 seconds to 3.
- **No more freezes while riding**: something whose shader isn't ready is left out for a few frames instead of stopping the game. City tiles are built in small bites between frames (`baseSteps`, `detailSteps` in `map.js`: write new per-tile work as part of these, with a `yield` in long loops).
- **Pictures** are sent to the graphics card before they're first seen, then squeezed there to a quarter of the memory (BC7): about 700 to 1,000 MB less per city. Pictures that don't squeeze well stay as they were. Needs a desktop graphics card; others load smaller pictures on Low and Medium.
- **Fewer things to draw**: about a quarter less. A tile's walls throw their shadows as one shape, its traffic lights are one mesh, a skyline block has one roof mesh, and trees and poles behind you are skipped.
- **Things that never move** (tiles, land, skyline) are no longer worked out again every frame. `settle()` marks a tile as finished: don't move anything in it afterwards.
- **Lights that are off** cost nothing.
- **60 frames a second** is now the aim on every level (it was 28 on Ultra and 40 on the others). `governFrame` eases resolution and draw distance, takes a step back if it didn't help, and gives them back when there's room.

## Wheelie City: riding, sounds, aircraft, plants and online play (2026-12-28)

**Riding** (`ridermove.js`, plus `play.js`)
- The rider shifts their weight: leans into turns, pulls back for a wheelie, braces under braking.
- Ten tricks on 1 to 0 (`TRICKS`), stoppies on S+Q, swerves, and a switchover bonus for going straight from one trick to the next. In the air the same keys do ten others (`AIR_TRICKS`, posed in `ridermove.js`); each different one in a jump adds a quarter to the trick points.
- The camera moves further back for bigger vehicles.

**Sounds** (`audio.js`): tyres, wind, cars and aircraft are made in code. The bikes are recordings (`enginerec.js`), CC0 from Freesound except `surron`:

| Sound | Used by | Recording |
|---|---|---|
| `twostroke` | 125 SX, YZ250 | [Honda CR85, on board](https://freesound.org/people/Olympia_94/sounds/704792/) |
| `single` | CRF450R, 690 SMC R | [single cylinder, on board](https://freesound.org/people/lartti/sounds/517597/) |
| `single2` | Grom, 390 Duke | [single cylinder motorcycle](https://freesound.org/people/richwise/sounds/361407/) |
| `twin` | Ninja 250 and 400, YZF-R3 | [BMW F800GS](https://freesound.org/people/AlexanderChe/sounds/641223/) |
| `four` | Z900, CBR600RR | [Yamaha R6, on board](https://freesound.org/people/bodhistone/sounds/855305/) |
| `surron` | all electric bikes | "2025 surron light bee x raw sound and wheelie action" by Boog Black (a video's sound, supplied by the project owner; not CC0) |
| `electric` | the stand-up scooter | [electric scooter](https://freesound.org/people/IENBA/sounds/697379/) |

To use another recording: save it as `<freesound id>.mp3` or `.wav` in a folder, change that engine's line in `tools/build_engines.py` (the id, the stretches to use, the lowest and highest pitch), run `python tools/build_engines.py <folder> <engine>`, and raise `?v=` in `recLoad`. It needs a stretch of idling and a pull from low revs to high.

**Road widths** (`roadwidth.js`): the map gives centre lines and lane counts, not widths. Each street is widened to full-size lanes, parking lanes and shoulders as far as the buildings and the other carriageway beside it allow; old fronts standing at a narrow kerb are set back by up to 2.6 m, and the paving runs on to the shop doors.

**Neon** (`neon.js`): each city has its own night colours (`CYBER`): sky, ambient light, tubes on rooflines, towers and shopfronts with the glow they throw on walls and pavement, hanging signs, coloured lamps and windows, underglow on some cars, and the night's colour grade. The lamps, shopfronts and signs nearest the view are real lights (`cityLights`: 2 on Medium, 3 on High, 6 on Ultra).

**Road edges** (`barriers.js`): freeway medians are cast concrete barriers with their real cross-section and joints; bridges have parapets with a steel rail, street bridges a low wall with posts and two rails, footbridges a kerb, posts and bars.

**Aircraft** (`aircraft.js`, plus `air.js`): shaped helicopter, light plane, airliner and fighter, made in code.

**Grass and leaves** (`foliage.js`, plus `map.js` and `world.js`)
- Blades and folded leaves that stand out from the ground and branches, sway in the wind, bend away from whatever passes, and stay flattened for about 15 seconds. Clippings and leaves fly up.
- `FL_Q` sets how much grows, and how far out, on each quality level.

**Other riders** (`bots.js`): six to nine riders (by quality) out in the traffic on Sur-Rons and motorbikes, mostly in packs. Most ride as recklessly as you can: red lights, the wrong side of the road, through oncoming and crossing traffic, and they crash when they misjudge it (`BOT_WILD`, `BOT_ALONE`). They don't look for you, but most packs are sent out on streets going your way (`botOut`), and when you meet on your bike many say hello and fall in with you, up to seven at once (`botMeet`, `botJoin`; `BOT_OWN` sets how often and how many): most or all of the pack come along, any others carry on (`botWho`), and some packs do their own thing; they keep their own pace and moods and stay loosely with you (`botMind`), and after a few minutes head off again. On their own they sometimes pull over and hang out (`botOwnTime`). They take the ramps they come across (`botRamp`), packs often stay and hit one several times (`botLap`), and when you line up for a ramp most of those with you go too (`botYours`). They go round cars on either side, up the curb if the road is full, and off road when they feel like it (`botLine`, `botOff`). Hitting one never brings the police; they get up and get back on. Now and then a patrol car goes after one of them instead of you (`botCops`). They're drawn like online players (`netAs`, `placeRig`). `BOT_BIKES`, `BOT_TRICKS` and `BOT_KIT` at the top set what they ride, do and wear; `botPool()` sets how many.

**Bike mods and garage** (`mods.js`, `modparts.js`, `garage.js`): the Garage on your phone goes through the bikes, sells and fits parts (batteries, controllers, motors, exhausts, sprockets, brakes, suspension, tyres and so on), and paints them, zone by zone. `MODS` lists every part: which bikes it goes on, its price, what it does to the bike's numbers and how it looks. `bikeSpec()` works out the numbers with the parts on and `bikeNow()` is the bike you're on; the riding, the dials and the engine sound all read those. Parts stacked on parts give less and less (`MOD_CAP`), and the front never comes up by itself much more than on a big standard bike, so a fully built Light Bee rides like a Storm Bee rather than throwing you off. `modDress()` puts the parts you can see on the bike. Your bikes are saved on your machine (`wc-mods`); other players see yours, and what they send is checked first (`cleanFit`). The other riders turn up with random parts and lights (`botFit`), for looks only.

**People in cars and buses** (`sitters.js`): eight of the street people, sat down. Car drivers are the full models with their hands on the wheel; bus and truck seats show pictures of the same people, taken from 12 sides when the game starts and looked up in the window shader (`cabins.js`).

**Online play** (`online.js`, `lib/trystero.js`)
- Off until you choose Go online (O, the phone or the start menu). O opens the screen, Y accepts the latest request.
- Players in each city, streets of up to 8, friends by code, parties of up to 4 with teleport, and three jobs for two (`COOP_JOBS`).
- There is no game server. Browsers connect straight to each other (WebRTC) and find each other through public Nostr relays (`NET_RELAYS`). The relays see scrambled topic names, city counts, and friend messages locked with the friend code.
- Players who are connected can work out each other's internet address. The screen says so before you go online; Party only avoids it with strangers.
- There is no TURN server, so some pairs of home networks can't connect.
- Only the players are shared. Traffic, police, time and weather are each player's own.
- **On your phone (T, Friends):** the party, friends, invites, teleport, and the jobs for two, which are in the Jobs app as well. Teleporting to a friend who isn't in your party asks them first (`friendGo`, `friendComes`).
- **Riding along:** F by a party member's or friend's car (`rideWith`, `passFrame`). Sports cars and pickups take one passenger, the rest three.
- **Indoors:** players in the same room of the same building see each other (`netRoomNo`).
- **Fighting and robbing (`netFought`):** each player's own computer decides what happens to them, and only for someone allowed, close by and in the same place. A robbery takes 10% of the cash on you, $1,000 at most, and no more than once in 45 seconds. "Who can fight and rob you" is anyone, party and friends, or nobody.
- A block lasts until that player reloads the game.
- [Trystero](https://github.com/dmotz/trystero) and noble-secp256k1 are MIT; see `wheelie-city/lib/LICENSES.txt`.

## Wheelie City: gravity, day and night, living streets (2026-12-26)

**Physics** (`physics.js`, plus the hills in `terrain.js`). Nothing is glued to the road any more. Every vehicle, and you on foot, has a real height and vertical speed.
- Steep streets are cut level where they cross another street, as in real hilly cities. Ride up fast and the bike leaves the ground, flies, and has to be landed. `buildCrests()` makes these; `0.36` in it caps how steep they get.
- In the air: Shift or mouse back lifts the nose (hold for a backflip), Q drops it, 1-5 do tricks. Over-rotating, nosediving, landing sideways or landing too hard for that bike is a crash. Air time, distance, flips and cars jumped score points.
- Over a crest the tyres lose grip; in a dip the springs squash. A stopped bike or car rolls back on a hill unless you brake (car: Space).
- Cars jump, bounce on their suspension and take damage from hard landings. Crashes use momentum: a hit car is shoved, spun or thrown. Explosions throw cars and people. Traffic slows for blind crests; police don't.
- On foot: Space jumps. You can jump off roofs, falls hurt from about 3 m, F bails out of an aircraft in flight and Space opens the parachute.
- Wooden stunt ramps are placed round every city (orange triangles on the minimap), so flat Miami has jumps too.

**The ten graphics terms from the video**

| Term | Where |
|---|---|
| Modular buildings | `modular.js`: awnings, hanging signs, cornices, balconies, fire escapes, water tanks (not on Low) |
| Global illumination | `gfx.js` `giMat`: one bounce of light plus contact shadows (Ultra) |
| Clear coat | `daylight.js` `updatePaintEnv`: paint mirrors sky, rooftops and road |
| Spring suspension (cars) | `physics.js`: `spring()`, `carBody()`, `unitBody()` |
| Spring suspension (bikes, only what you see) | `suspension.js`: `SUSP_LOOK` has the travel and softness of each kind of bike |
| Spline traffic | `flow.js` `unitPlace`: Bezier curves through junctions |
| Crowd steering | `flow.js` `crowdSteer`: people avoid each other and obstacles, walk in pairs |
| Day-night cycle | `daylight.js`: a game hour is a minute; each city starts at its own hour |
| Emissive maps | `daylight.js` `dayGlow`: windows, shops, signs, neon, lamps and headlights come on at dusk |
| Screen space reflections | `gfx.js`, in `airMatPost`: wet streets mirror what stands over them (Ultra) |
| Motion blur | `gfx.js` (from the section below) |

Settings has a new **Time of day** option. "Each city's own (fixed)" brings back the look each city had before the clock.

## Wheelie City: sky, forests and a fighter jet (2026-12-26)

Clouds, haze, the computed sky and motion blur need **Ultra** and WebGL2. Mountain detail and forests are on High and Ultra. The jet and the particles are on every level.

- **Mountains and forests** (`world.js`, `gfx.js`): finer mountain meshes with ridges, and up to 42,000 instanced trees on the slopes and in the parks, with snow on the high ones.
- **PBR surfaces:** rock and snow on the mountains, rippling water, worn and scratched paint on the jet.
- **Atmosphere** (`gfx.js`, sky in `core.js`): the daytime sky is computed from scattering, and distance fades things into haze. Vegas keeps its photographed night sky.
- **Volumetric clouds:** a real layer from about 620 to 1750 m that you can fly through, with shadows on the ground. It follows the weather.
- **GPU particles:** missile smoke, fire, sparks, explosions, burnout smoke. Call `emit()`, or `gpuSmoke` / `gpuSparks` / `gpuBlast`.
- **Motion blur and colour grading:** switch in the menu (off by default if the system asks for reduced motion).
- **Fighter jet** (`jet.js`): on the long runways in Vancouver, LA, Vegas and Miami, or $3.4M in the phone's Aircraft app. New York has no runway, so fly one there. E fires a missile (locks on when the reticle holds a target), hold click for the cannon, full throttle for the afterburner. Enemy drones turn up in the air; each one shot down pays $750.
- **Fixed:** Miami didn't load at all (a missing bounding sphere on flat cities, `terrain.js`). Aircraft now hold their real altitude over hills and crash into mountains.
- **Speed** (Ultra, 1600x900, RTX 5080, Vancouver, median frame, against the previous version): street 4.7 ms (was 4.2), flying 3.1 ms (was 2.8). Not tried on a slower computer.

## Wheelie City: realism update (2026-11-20, local only, not pushed yet)

### Done

- **Real building heights.** OpenStreetMap had no height for 87% of Vancouver and 97% of Las Vegas buildings, so they were all 8–20 m. Heights now come from Overture Maps (`tools/overture_heights.py`, joined in `tools/build_maps.py`). That gave real heights to 137k more buildings in Vancouver and 61k more in Vegas, including the Strip towers. All five maps were rebuilt.
- **Photo skies** (Poly Haven HDRIs) per city, blending into real overcast, storm and mist skies as the weather changes. The sun light comes from the photo's own sun.
- **Real terrain and satellite ground** (`tools/build_terrain.py`):
  - real mountains round Vancouver (the North Shore), LA and Vegas
  - real aerial imagery past the streamed streets, with water that reflects the sky
- **Far skyline.** Every tall building in the city is drawn as a simple block in the distance, so landmarks and downtowns show from anywhere. Detailed buildings replace them as you get close.
- **Photo materials** (Poly Haven / ambientCG, all CC0; `tools/fetch_assets.py`):
  - photographed glass, office and brick tower facades with lit windows at night
  - lower buildings get photo walls (siding, stucco, brick, concrete) with windows that reflect the sky
  - real asphalt and sidewalk slabs, grass and gravel roofs
  - roads go dark and shiny in rain, with puddles
- **Trees** built from scanned real leaves, plus fir boughs and palm fronds, with leaf-shaped shadows.
- **Bikes, rider and cars:** clear-coat paint, fabric/denim/leather surface detail, and lamps and police lights that glow.
- **Correct colour handling** (sRGB) and higher-precision post-processing on Ultra, which fixed flickering walls.
- **Performance:** about 1,100 draw calls on Ultra, down from about 1,310 in the live version, at the same triangle count.
- **Credits** for all the new data sources are in the menu.
- **Hand-built landmarks** (`wheelie-city/landmarks.js`). Each one finds its building in the map, hides the plain block and puts a proper model in its place. They're always drawn, so you can steer by them from anywhere.
  - Las Vegas:
    - the Sphere, with its LED skin cycling through shows
    - the STRAT, with its legs, pod and mast
    - the High Roller wheel, with its colour-changing rim lights
  - Vancouver:
    - Harbour Centre's saucer and mast
    - Canada Place's five sails
    - Science World's geodesic dome
    - Lions Gate Bridge's towers and cables
  - New York: the Empire State Building's stepped crown and spire
- **Real people** (`wheelie-city/people.js`). Pedestrians use Quaternius' Universal Base Characters and Universal Animation Library (CC0): proper bodies, faces and hair, with real walk, jog, idle, talking, dance, hit and fall animations. The models come in underwear, so the clothes (t-shirts or long sleeves, trousers or shorts, shoes) are generated from the body surface at load. The files are built by `tools/people` (`npm install`, then `node build_people.mjs <folder with the unzipped packs>` and `build_textures.py`). If they fail to load, the old simple people are used.
- **Realistic rider.** The rider on the bike is the same human body, in your jersey and pants colours with boots and the helmet. The old built rider is kept as an invisible guide (tricks, standing and the crash ragdoll move it) and the body follows it with IK each frame.
- **On foot** (`wheelie-city/foot.js`). F hops off (the bike stays parked) and back on. WASD / Shift sprint / mouse look, over-the-shoulder camera. Fists, knife and pistol (1/2/3, click, right-click aim). People get hurt, go down and flee; robbing people (E); walk-in stores (buy weapons, ammo and first aid, sell stolen goods, shoplift, rob the till) and homes (break in, take valuables, rob the family, who call the police). Cash and the bag of stolen goods are saved. Blood sprays and pools, kept non-graphic. Interiors are built below the city at y = -800.
- **Cars, bikes and scooters** (`wheelie-city/drive.js`). On foot, F next to a traffic car (or a police car) hijacks it; F gets out and leaves it parked. Parked motorbikes and e-scooters (the new Segway Ninebot in `BIKES`) stand on the sidewalks round you; F takes one and leaves your own bike parked.
- **Key bubbles.** When something can be done, the key (E or F) floats over it with a label.
- **Online market** (T, anywhere): Glock 19, Desert Eagle, Uzi, AK-47, pump shotgun, ammo, body armour, first aid, delivered straight into your inventory (saved). Slots 1 fists, 2 knife, 3 pistols, 4 automatics, 5 shotgun; automatics fire while the button is held.
- **Wardrobe** (`wheelie-city/wardrobe.js`, button next to Ride): a dressing room with body, skin, hair, beard, top, bottoms and shoes; the look is saved and worn on foot and on the bike.
- **Interiors** (`wheelie-city/interiors.js`, `levels.js`). Restaurants/cafés/fast food (order food to heal, rob the register), bars and clubs (drinks make the view sway; lit dance floor, DJ, dancers), banks (rob the tellers, hold E to drill the vault while the armed guard shoots), clothes shops (shoplift off the racks; the changing room opens the wardrobe mid-game for $50), casinos (slots, roulette, blackjack, rob the cashier's cage). Every building's room is decorated and laid out differently (colours, furniture, half are mirrored). Doors open: a door swings open in the wall outside, and inside the double doors open as you walk up.
- **High-rises and malls.** Tall apartment and office towers have a lobby and elevators to every floor; each floor is a corridor of apartments (families) or offices (staff, laptops, a safe) to break into. Malls are a two-level concourse with eight walk-in shops (the real shops in that building where the map has them). Smaller buildings with several shops show a directory (E) to pick which one to go into; each shop is always the same room.
- **Police on foot** (`wheelie-city/footcops.js`). With a wanted level, officers come after you on foot (out of nearby police cars). Under 3 stars they arrest you if they're next to you for ~2 s (sprint away or fight); hit one, or aim a gun at one, and they shoot. If you hole up inside, they come in through the door after ~7 s. Officers can be shot.
- **Driving.** Any parked car along the curb can be taken (F), as well as traffic. Cars have a speedometer (speed, revs, gear, damage) and their own engine sound. The bike's engine is silent while you're off it.
- **On-foot controls:** A/D turn you and the camera swings round behind you (aiming keeps the old strafe). Holding people up indoors needs a weapon out, so walking into a shop is just shopping. Stolen goods sell at any store counter, or online (T) for less.
- **Blood** (kept non-graphic: no organs or dismemberment): heavier sprays that grow with repeated hits, splats where drops land, drip trails from the wounded, larger pools, red screen edges when you're hurt. It all dries up after about 35 s.
- **Burnouts.** Hold B (or S + W) while stopped: the back wheel spins with tyre smoke, rubber marks and a screech; burnout time scores on release. (Donuts were taken out.)
- **Taller malls.** Malls and big stores get 5–6 m floors instead of 3.2 m, and an outline mapped in parts now takes its biggest part's height (one small canopy had left Metropolis at Metrotown at 5 m).
- **No more grainy picture.** Film grain, lens fringing and most sharpening are off, and the auto-resolution never drops below 65%.
- **Car and cop fixes.** Cars now collide with the middle of the bike too, and slow bumps stop you instead of sliding you through. Under 3 stars, cops pace alongside you instead of ramming, and wheelies only get you noticed by a cop within 35 m (with a warning first).
- **Every shop fitted out for what it sells** (`wheelie-city/shops.js`): grocery/convenience (aisles, drink fridges, slushie machine), tech (TV wall, demo tables of phones), bike shops (bikes on the floor and wall, workbench), bookshops (bookcases, reading chair), pharmacies (white aisles, a pharmacy counter), hardware (tall racking, pegboard, plants) and gift shops. Colours, floor, aisles and fittings vary per shop, the shop's name is over the counter, and what you can pocket depends on the shop.
- **Weapons point forward** out of your hand (and guards' and police pistols), instead of following the hand bone sideways. The knife is bigger and brighter.
- **Deaths:** the dying person's previous animation now fades out, so bodies lie flat instead of half standing.
- **Hitting someone on the bike** throws you off (anything faster than walking pace), and they're hurt and bleeding; a hard hit kills them.
- **Police arrive by car:** officers on foot only come out of a police car that has pulled up near you (it stops with its lights on, the doors thump, two officers get out).
- **One speedometer for everything:** the car's dial (speed, revs or throttle, gear) is now top left on bikes, scooters and cars, scaled to each vehicle's top speed; cars also show damage.
- **The market (T) works from a car.**
- **SkyTrain robbery:** look at a passenger near your seat and press E; they hand over their wallet or phone and someone calls it in.
- **City moods:** each city keeps its own time of day and weather (LA golden hour, Vegas at night, NYC at dusk, Vancouver's rain and cloud, Miami sun). A brief all-sunny version was tried and reverted. Daytime skies for LA, Vegas and NYC were fetched for it and are still in `assets/sky` (`day_la`, `day_vegas`, `day_nyc`, Poly Haven CC0) for a future time-of-day option. Light concrete sidewalks and greyer roads were kept. `tools/fetch_assets.py skies` now only downloads skies it doesn't have yet.
- **Front yards:** streets of houses and apartments get a hedge, a stucco garden wall with pillars, or an open lawn with bushes in front of each lot (driveway gaps between), just behind the sidewalk. They're solid. Not drawn on Low quality.
- **New car models** (`vehicles.js` `carGeo`): rounded profiles, sides that tuck in under the sills and narrow at the shoulder, fenders that bulge over the wheels, door seams and chrome handles, a glasshouse with rubber seals, black window frames and B-pillars (windshield and rear window as glass, pillars painted), chrome-surround grilles and lower intakes, mirrors on stalks, headlights and tail lights that wrap round the corners (placed on the actual body surface), amber indicators, a rear light bar, dished alloy wheels with twin spokes and brake discs, black cladding on SUVs and pickups, a bed liner in pickups. Paint is less metallic and more clear-coated.
- **Leafy residential streets:** trees in most front yards and some along the curb on streets of houses, every city (palms mixed in in LA, Vegas and Miami). Not on Low.
- **House roofs:** small houses get pitched roofs (gable on plain four-cornered houses, hip roofs otherwise) with 40 cm overhanging eaves and fascia boards, real roof tiles lit by their slope, terracotta in the sunny cities and slate grey or brown elsewhere.
- **Road wear:** repaired patches, sealed crack lines and manhole covers on ordinary streets (not highways, not on Low).
- **Helicopters and planes** (`wheelie-city/air.js`). Small planes line up at the end of the runway (found automatically: the longest clear strip on the airfield) at the real airports inside each map: YVR, Santa Monica, Harry Reid, MIA. Helicopters sit near them, at New York's Downtown Manhattan and West 30th Street heliports, and on a helipad on the roof of some high-rises (elevator → Roof). F to get in/out (landed and stopped). Helicopter: W/S tilt, A/D or mouse turn, Space up, Shift down. Plane: W/S throttle, A/D or mouse bank, Space/Shift or mouse pitch; rotate at ~130 km/h, stalls below ~110. Land on roofs and walk about up there. Hitting buildings, landing hard or ditching in the water crashes. The theft gets reported after a while.
- **Aircraft only at real places** (`tools/extract_air.py` → `maps/air_<city>.json`, from the OSM extracts): a plane at the end of every real runway over 500 m, more parked on the real aprons, a helicopter on about half the real helipads and most heliports (on the roof when the pad is on a building). The elevator's Roof button only appears in buildings with a real rooftop helipad.
- **Homes by wealth** (`wheelie-city/homes.js`): every house's family is struggling, ordinary, well off or wealthy, from the real house size and neighbourhood (rich: Shaughnessy, Beverly Hills, Coral Gables, the Upper East Side...; poor: the Downtown Eastside, Skid Row, Overtown, Mott Haven...). Struggling: small, dim, crowded, an old TV and a cash jar. Well off: open plan, big TV, art, kitchen island, wine fridge, Rolex, jewellery, designer bag, a safe (hold E). Mansion: double-height marble hall, chandelier, staircase, a gallery of paintings ($3k-15k), grand piano, bar, indoor pool, gold statue, a vault (hold E), staff and an armed guard, and an alarm. Each home's style and layout comes from its own seed. Apartments: richer in rich areas and on the top floors (penthouses).
- **SkyTrain on foot:** after tapping in you walk freely (WASD and mouse) round the paid hall, the escalator and the whole platform among the people waiting; rob them (E); walk into an open train door to board; on the train stand up (W), walk the aisle, sit (E by a seat), rob anyone, and walk out of the open door at any stop. Tap out at the gates (E) to leave.
- **Witnesses:** the police only find out about a crime if a cop sees or hears it, or someone calls it in: the nearest person who saw it (or heard the gunshot) gets their phone out and takes 6–12 s to call 911; knock them out first and nobody calls. Indoors, someone inside calls unless nobody's left standing; bank alarms still go straight through.
- **Road markings:** two-way streets wider than a lane each way get solid white edge lines in from the curb.
- **Vegas neon.** The resort towers and casino roofs on the Strip now have neon bands round their tops, and the towers have light strips up their corners.

The work from the other Claude window (new street bikes, `transit.js` station walkthroughs, building parts) is included in these changes. A snapshot of it from before this update is kept at git ref `refs/backup/other-session`.

### Still to do

1. **Push it.** Nothing above is live yet.
2. **Load time.**
   - It takes about 47 s to load Vancouver in the slow software-rendered test browser.
   - I haven't measured the live version under the same conditions yet, so I don't know if that's slower than before.
   - Next: try it on the Chromebook. If it's slow, make Low/Med skip the photo facades and the far skyline.
3. **Chromebook frame rate.** Draw calls went down, but each pixel costs more (photo materials, sky, half-float post-processing). The governor lowers resolution automatically. It still needs a real Chromebook test.
4. **Time of day option.** A menu choice (or a day/night cycle) could use the daytime skies in `assets/sky` alongside each city's own mood.
5. **More landmarks.** Add more to `LANDMARK_SITES` in `landmarks.js` in the same way:
   - LA: Griffith Observatory, the Hollywood sign, the Capitol Records building
   - Miami: Freedom Tower
   - New York: One World Trade's spire, the Chrysler crown
   - Vegas: Paris's Eiffel tower, the Luxor pyramid
6. **Real 3D models** for the rider, bikes and cars. I found none under a free licence that I could use without an account, so these are still built from shapes with better materials.
7. **Engine upgrade** (three.js r128 → current): not done. Nothing above needed it, and it's a large, risky rewrite.
8. **Polish:**
   - NYC dusk is quite hazy.
   - Miami's asphalt looks slightly blue.
   - Trees only appear within about 250 m.
   - Far-skyline blocks have no podiums or roof detail.
9. **Licence note.** Vancouver's satellite imagery (Sentinel-2 cloudless 2024, EOX) is CC BY-NC-SA, which means non-commercial use only. That's fine for a free game. If the game ever makes money, rebuild with the 2016 imagery (CC BY) in `tools/build_terrain.py`.

### Rebuilding the data

All scripts run with the Python venv at `C:\Users\alexd\games-tools-venv`:

```
python tools/overture_heights.py C:/Users/alexd/games-osm        # building heights (Overture, via DuckDB)
python tools/build_maps.py C:/Users/alexd/games-osm [city]       # streets and buildings -> wheelie-city/maps
python tools/fetch_assets.py                                      # textures and skies -> wheelie-city/assets
python tools/build_terrain.py [city]                              # terrain and imagery -> wheelie-city/terrain
```

**Before each push, bump the `?v=` on the script tags in `wheelie-city.html`** (they all share one value). Browsers otherwise keep running old cached copies of the game files after an update.

The headless-Chrome tests live in `C:\Users\alexd\games-test`:
- `node test.mjs <city> <bike>` runs a full gameplay pass.
- `node probe.mjs <city> <steps.mjs>` takes scripted screenshots. Set the `PORT` and `ROOT` environment variables to run several at once.

## Wheelie City: riding on roofs, real doors and stairs, trains, building shapes (2026-12-27)

All made in code or from the CC0/MIT models already in the game: nothing new to download.

- **Riding:** ramps throw you high enough to land on roofs and the train deck; a high jump no longer kills you by itself. You can run over police. Less smoke.
- **People:** they get out of your way, tell you to back off, leave, or call the police if you go behind a counter (`react.js`).
- **Buildings you enter:** doors swing open onto the room (`doors.js`), lifts take time to ride, stairs are walked. Blood stays where it was spilled.
- **Trains (`trains.js`):** new cars, real people on board and on platforms, new piers and track. Cars now follow the slope of the track.
- **Police motorcycles (`copmoto.js`):** built on the detailed CBR model.
- **Building shapes (`massing.js`, Medium and up):** towers that step in, slanted and pointed tops, mansard roofs, bay windows, piers, sun ledges; walls with repairs and stains. `roofTop(b, x, z)` is the roof height at a spot: use it, not `MAP.bH[b]`, for anything that lands on a building.
- **Light:** Medium and High now get the daytime colour grade and shafts of sunlight (`effects.js`); stronger on Ultra (`atmos.js`). Night is unchanged.
- **Shop windows you see through (`windows.js`, Medium and up):** the room behind a shop window is the real one you walk into, with its people moving. Rooms near you are built ahead and drawn through the glass each frame (2 at once on Medium, 4 on High, 5 on Ultra: `WIN_MAX`); further off, and on Low, the glass shows pictures (`shopfront.js`). Room code works on `ROOM`; `winIn(c, fn)` runs something in a room that's standing behind a window, and anything fetched later for a room must go through `roomWith(g, fn)`.
- **Brighter days:** each city has its own daytime brightness (`DAY_EXP` in `lighting.js`, `DAY_GAIN` for the skies in `daylight.js`), with more light in the shade, bluer skies, lighter roads and stronger colours. Los Angeles and New York start in the afternoon instead of at sunset. The bike has no headlight; cars keep theirs.

## Wheelie City: made-up shop names, Vegas night sky, police helicopter (2026-12-27)

- **Shop names (`names.js`):** the map data still holds real business names, but none are shown as they are: `shopNames(m)` turns each one into a made-up name as the city loads. The same real name always gives the same made-up one, so chains stay chains and online players see the same signs. Theatres, casinos, malls and landmarks keep the map's names. New sign boards (`shopBoardTexture`), and boards no longer overlap.
- **Vegas night sky on Low, Medium and High (`vegasSky` in `core.js`):** city glow on the horizon, thin lit cloud, stars and the moon, in place of a flat grey sky. Ultra and the other cities are unchanged.
- **Police helicopter (`copheli.js`):** see-through windows, a cockpit with two officers, police paint, a searchlight and camera that follow you. It circles you and climbs over rooftops before crossing them.

## Wheelie City: Xbox controller (2026-12-27)

`pad.js` reads any controller the browser reports with the standard layout, once a frame (`padFrame`). Sticks and triggers go into `PAD` as smooth values (`gas`, `brk`, `steer`, `lean`, `fx`, `fy`, `col`, `lx`, `ly`) that the bike, car, aircraft and walking code add to the keyboard's. Buttons send the same key events as the keyboard, so a new key only needs a line in `PAD_KEYS`. On-screen hints switch to buttons while the controller is in use (`PAD.on`): pass new prompts through `padHtml`, `padSay` or `padKey`. Text boxes (map search, friend codes) still need a keyboard.

### Street materials

`wheelie-city/streets.js`: every street is split into stretches of 30 to 55 m paved at different times (fresh and dark to old, grey and cracked) that meet at tar seams; pavements are poured concrete slabs that follow the street (Miami keeps its pavers); soil and grass creep over kerbs and road edges along a ragged line in the colour of the ground beside them. Low draws a simpler version. Textures: the CC0 photographs already in `assets/tex` (ambientCG, Poly Haven).

Junctions, paint and repairs (`streets.js`, `roads.js`): tyre tracks and polished turning bends over every junction, sensor loops at the lights, lane paint that wears off where wheels cross it, rounded and scuffed kerbs, potholes, sealed cracks, cut patches, valve covers, oil and litter (all drawn by the game itself), and raised lane reflectors in Los Angeles and Las Vegas. Low keeps the tracks and worn paint only.

Cars (`cars.js`, `cabins.js`): lacquer that mirrors a sunlit and a shaded side of the street, metallic paint that deepens at an angle, brake dust and some black rims. The bus and truck models have solid panes for windows, so what's behind them (seats, passengers, the far windows, ceiling lights at night) is worked out in the shader by following each line of sight inside. The passengers are simple rounded shapes, not models.

Buildings (`facades.js`, `rooftops.js`, `fittings.js`; Medium and up; Low only gets lighter roofs): one long low front is drawn as several, each with its own colour and windows; windows come arched, narrow or in pairs, and walls get taller attic floors, stair bays, stone courses, corner stones and solid panels between the glass. Flat roofs have felt seams, patches and rain stains, and `dressRoof` puts stair houses, cooling units with ducts, vents, skylights, solar panels and terraces on them. Brick buildings have real iron fire escapes (`fireEscape`). None of the machines on roofs are solid.

The roof machines and fire escapes are Poly Haven models (CC0: `modular_fire_escape`, `modular_airduct_rectangular_01`, `modular_airduct_circular_01`, `modular_industrial_pipes_01`, `security_light`, `modular_factory_facade`), put together by `tools/rooftops.py`, which lists the steps to rebuild them.

Street clutter (`clutter.js`, with `street.js`; Medium and up): parking meters, mailboxes, newspaper boxes, bicycles on racks, wheelie bins, payphones, shop A-boards, dumpsters behind shops, crowd barriers, bollards, ice cream carts by parks, roadworks in the parking lane, scaffolding over the pavement (mostly New York), earth round pavement trees, and road signs (stop, speed limit, parking, one way, no entry, crossings; km/h in Vancouver). Most of it gets knocked over; mailboxes, phones, dumpsters, bollards, racks, carts and posts are solid. Things stand by the kerb or the wall, leaving the strip people walk on clear. Traffic doesn't obey the signs.

The models are by the people in [CREDITS.md](wheelie-city/assets/street/CREDITS.md) (CC-BY 4.0: keep that list with the files). `tools/clutter.json` says which model each piece is and how big; `tools/clutter.py` lists the steps to rebuild them. Signs, scaffolding and tree pits are made in code.

Effects, second pass (`rainfall.js`, `impacts.js`, with `gfx.js`; all code, nothing to download):

- **Rain (`rainfall.js`):** each drop is a streak as long as it travels while the shutter is open, lit by the sky and the street lamps. Drops splash on roads, pavements and car roofs, and rings spread in puddles and in the neon reflections (`RIPPLES`). `surfY(x, z)` is the height the road or pavement is drawn at: use it for anything that rests on the ground.
- **What a hit leaves (`impacts.js`):** broken glass and torn bodywork that stay where they land, papers and rubbish out of knocked-over boxes and bins, coins out of meters, a paper blowing down the street now and then, scorched road after an explosion. A hydrant hit at more than about 20 km/h comes off and shoots water for half a minute. Roadwork lamps blink after dark.
- **Explosions, sparks, splashes:** a hotter, torn fireball with black smoke and burning pieces; thinner sparks that cool from yellow to red; splashes made of drops instead of squares.
- **Fixed:** thin horizontal lines across wet roads at night on Ultra.

Speed (`depth.js`, `perf.js`, `fittings.js`, `windows.js`, `transit.js`): the same picture for much less work.

- **Depth (`depth.js`):** the depth buffer runs from 1 at the camera to 0 at the horizon in floating point, in place of a logarithmic one written per pixel, so the graphics card can pass over what's hidden behind something else. It needs `EXT_clip_control`; without it the game keeps the old way (add `?olddepth` to the address to try that). Things near you are drawn first. Shaders that read depth use `depthDist(d, logK)`; things painted on the road use `nearerGLSL(k)`. On Low to High the scene goes to a target of its own first (`drawCity`).
- **Lighter models (`assets/lods.bin`, `tools/build_lods.mjs`):** street furniture and roof machines have two lighter versions for further off and for their shadows. `fitFrame()` lists what's near, `fitView()` draws only what's in view. Goods behind shop windows are plainer until you're close. After changing a model, run the tool again and raise `lods.*?v=` in `props.js`.
- **Left out when it can't be seen:** what's in a shop but not visible through its glass, tunnels and trains under the street, things under about three pixels. Trains further than 150 m are one piece a car.
- **Hitches:** pictures are squeezed in strips, one a frame, and the program for it is tried out while the game loads (it used to stop the game for over half a second soon after you set off). Cushions in shop interiors are made once and reused.

`tools/build_lods.mjs` uses [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT); only its results are in the game.

**Los Angeles streets (`lively.js`)**: cafés with parasols, food trucks, ice cream and coffee carts, dancers with a crowd, joggers, banners on the lamp posts and stars in the pavement of Hollywood Boulevard; more people, traffic and parked cars. Any city gets the same with `lively: 1.55` in its entry in `core.js`. The trucks, carts, furniture and boombox are models the game already had; the parasols, awnings, signs and banners are drawn in code.

- **Cafés and music:** regulars fill the café chairs from the start (`cafeFolk`). The dancers' boomboxes play three tunes made by the browser itself, no recordings (`boombox.js`): they fade with distance, are muffled indoors, and stop if you knock the box over.

**Rich and poor areas (`income.js`, `hood.js`)**: every part of each city has an income, from 0 to 1 (`incomeAt`). For the US cities it is median household income by census tract; Vancouver's figures are rough ones by neighbourhood. It decides how worn the buildings and roads are, litter, graffiti and shut shops, bare yards and wire fences or hedges, trees and planters, which cars are parked and driving, and who is on the pavement.

- **Living on the street:** where it's poorest there are tents, tarps, bedrolls and trolleys along the pavement, and people sitting, sleeping or standing by them (`roughStreets`, `roughFolk`; Medium and up). They get out of your way, and on foot you can give them $5 (E).
- To rebuild the incomes: `python -I tools/build_income.py <folder>`; the top of the file says which Census files it needs. `FIX` holds the places where the figures mislead (student halls, Times Square).
- Source: US Census Bureau, American Community Survey 2018-2022, table B19013, and 2022 tract boundaries (public domain). This game is not endorsed or certified by the Census Bureau.

**Home base (`base.js`)**: a garage of your own in each city, free, in a real building near the starting point (`basePlace` picks it from the map, always the same one). Drive a car up to the shutter and press E to keep it, stolen ones too once you've lost the police: eight in each city, saved on your machine (`wc-base`). Inside you walk round them, drive one out, repair, customize or sell it, sleep, change clothes, and get at your bikes, the laptop and the bank. A car you've taken out is still yours, and back inside the next time you play, unless you wreck it. The Home base app on the phone takes you there with your bike or the car you're in, or to a home you've bought, but not with the police or anybody else after you, in the air or on a job (`baseWhyNot`).

**Your bikes on show (`bikerow.js`)**: all your bikes stand in the home base with their own paint and parts, the one you ride on the podium in the middle. Walk up to one to ride it out, or to paint and mod it.

**Customizing cars (`tune.js`)**: only on the lift in the home base, and only the cars you keep there or have bought. Engine, turbo, brakes, tyres and armour change how it drives; paint (any colour), finish (matte, satin, metallic, chrome, pearl), stripes, window tint, rims, wheel size, ride height, spoiler and underglow change how it looks. Point at a part to see it on the car before you pay; parts you've paid for stay yours and can be swapped for free. It's saved with the car, adds to what it sells for, and is sent to other players. Police cars and taxis keep their paint.

**Sparing the processor (`perf.js`)**: a frame limit (60 unless you choose 120 or none; 30 in menus, on the map and in another window), and people out of view, bones and cars that haven't changed are not worked out or sent to the graphics card again.

**Looking out (`outlook.js`)**: from indoors, the glass shows the real street as it is now (from a shop in a mall: the mall), drawn only while a window's in view. The mall's shop fronts show the real shops behind them (`windows.js`, `ROOM.mallUnits`), and the mall is kept as you left it while you're in one. On Low, pictures as before. In rooms built the other way round, printed things are turned back so they can be read (`rightWay` in `foot.js`).

**Up on the tracks (`tracks.js`)**: elevated lines stay up all the way (dips in the map's data round some stations are smoothed out), and near most elevated stations a concrete service ramp climbs from the street to the deck. Take a bike or a car up it and ride the rails: parapets keep you on, trains sound their horn, brake and back away (or hit you, if you give them no room), and the police on the street lose you; only the helicopter still sees you. Lines, stations and ramps are on both maps, every station has a lit T by its entrance, and the phone's train app lists the nearest ones with GPS.

**Using the graphics card (`perf.js`)**: one frame in eight is timed on the card (`GPUT`). If it has time to spare, the picture is drawn finer than the screen and shrunk to fit, a step at a time (Ultra up to twice, High 1.75, Medium 1.25, with a cap on the total; Low never), and where it got to is remembered. If the processor is what's slow, the resolution stays and only the draw distance comes in. Browsers without the timer (Firefox, Safari) work as before. `tools/patch_three.mjs` section 7 cuts the orders sent to the card by about a third: copies aren't laid out again at every draw, and poses are written over the last ones.

**Two-level rooms (`floors.js`, `levels.js`)**: the mall's escalators run, up on the right and down on the left, to a second floor with eight more shops (`ROOM.decks`). Stairs and escalators line you up with them if you come at them from the side.
