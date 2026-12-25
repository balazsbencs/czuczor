# de_czuczor: handover

Browser team shooter set in Balázs's office, rebuilt from its floor plan as a ruin. Started in a Claude chat in December 2026. README.md covers running, deploying and settings; this file covers what was decided, what is unproven, and what bites.

## Decided by Balázs
- Look: "Last light" (low amber sun). Dark, but never pitch dark. Debris, smoke, creative light and shadow.
- Sites: canteen is A, orange desks are B. Defenders start at the logo wall, attackers at the far east lounge.
- The office jokes and graffiti stay.
- It must work for 10 v 10. The first map was too tight and had too much debris that blocked walking.
- The visuals should impress: detailed textures, effects and lights, and standout water reflections.
- Two versions of the picture (24 December 2026): a lighter one for iOS, the full one for desktop browsers. Touch devices start Light, others Auto. New detail goes to the desktop first; add it to Light only if the memory and frame time below stay the same.
- Browser first, Unreal possibly later. He can host the server on Kubernetes.

## Chosen along the way, not confirmed by him
Teams "On-call" and "Contractors", the four weapons and their numbers, paper instead of blood, the invented terrace lane, bot names, match lengths.

## State
- Works in tests: both modes, bots, practice in the page, the WebSocket server with two network clients. `npm test` covers match flow, bots, join code, origin check, speed-hack limit, bad messages.
- Fixed on 24 December: nobody carried the bomb in the first round, and bots could walk into a wall for up to a minute after a fight.

## Not tested
- Frame rate on an office laptop. This is still the biggest unknown. Only one computer was measured (Apple M2 Pro, 24 December 2026, time for one frame at six fixed cameras, window 1512 x 860). High about 12 ms, Auto about 10 ms at full resolution; the first version needs 4.6 ms. Phone picture (852 x 393) drawn on the same computer: 3.8 ms, about 3.0 ms at the lowest resolution, first version 1.8 ms. A real phone is much slower.
- The Docker image was never built and the Kubernetes files were never applied. Image and host name in k8s/czuczor.yaml are placeholders.
- Real network latency, and more than two people at once.
- Phones other than his iPhone. On 24 December 2026 iOS Safari reloaded the page again and again there (too much memory). After the memory and sharpness work below he confirmed, with the game as a home screen app: it loads and is playable. Keep the memory peak and the Light frame time at that level. Later that day he confirmed that the full map on Light also loads there with his usual apps open.

## Open: bomb mode favours attackers
With bots only, attackers win about 60% of rounds (753 rounds), nearly all by wiping out the defenders. An earlier 52/48 result no longer holds. Holding attackers back longer at the start (`gate`: 3, 5 or 7 s) made no clear difference, so it is still 3. If you change `gate`, also change `left() > 107` in `public/client.js` (round time minus gate). Bots rarely plant at A. Team deathmatch is even. Next things to try: defender posts and rotation in `decide()` and `brief()`, cover at B. Check with people before tuning hard.

## Waiting for his answers
Does it run smoothly on an office laptop? Does shooting feel right, are bots too easy or hard? Is there anywhere people still get stuck?

## Things that bite
- `public/map.js` is deterministic. Any change to geometry, even one extra random call, invalidates the baked light: re-export, re-bake and re-encode (README). If only props changed shape, `./bake 1 170 v` redoes just the props, but it needs an existing `bake.bin` with the same wall layout. `bake.bin` is not in the package, so the first bake must be a full one.
- `export.js` must report under 2048 used rows. If not, lower `DENS` in `public/pack.js`.
- Baked prop light is read by point number, so Node and the browser must build the same number of points. `Math.hypot` differs in its last digit between them. Until 24 December 2026 this gave Chrome 159 32 extra points, and players and many props read the light of a wrong place. Use `parts(L, seg)` in `map.js` for segment counts, never a bare `Math.ceil`. `test/assets.js` checks this. Only Node 24 and Chrome 159 were compared directly, not Safari or Firefox.
- The server builds the map with `solidOnly`, without props. The full map needs about 500 MB for a moment, and the pod limit is 512 MiB.
- Memory on phones: the browser builds the map with `compact` (32-bit lists, no `bake`), and Light uses `coarse` (also no soft edges). In `coarse`, `props.vid` holds the number of each point in the full map, because baked light is read by that number. The engine drops its copies after the upload, so `E.map.props.pos` is null in the page. In iOS Safari the web process peak went from 662 MB (menu) to about 440 MB (match); runs differ.
- `public/boot.js` notes each start step. If the phone closes the page, the next visit names the step and waits for a tap, so there is no reload loop. The note goes after 6 calm seconds in the menu or 12 in a match, because a swipe away looks the same as a crash. "Start with fewer objects" (`bare` in `map.js`) leaves out everything from `dress.js`; the phone remembers it until a Graphics button is tapped. On phones the page waits between steps, so the browser can take memory back. `ROOM` in `map.js` must stay above the number of points on the phone. The loading screen shows the version on Pages.
- On 24 December 2026 the GitHub Pages version (home screen app) crashed on his iPhone at the first picture, while the same files from `server.js` loaded. The cause is not proven. The simulator does not have the memory limit of a phone, so it cannot show this fault. After that, waste was removed (Light no longer builds the near player meshes; raw mesh lists are released): iOS Safari peak about 505 to 430 MB while loading. It then loaded on his phone with all other apps closed and "fewer objects", which points to memory. Next a leak was removed: `X` and `Z` keep everything inside `buildMap` alive, and the phone lists stayed there (54 MB). In a match iOS Safari now holds about 175 to 295 MB, before 390 (iPhone 17 simulator, page process only; the graphics process has about 140 MB more). `test/assets.js` checks the leak.
- Meshes from `join()` in `models.js` lose their arrays after the upload. Calculate what you need from the points before that.
- Breaches, wall fittings and sprinkler pipes in `dress.js` read `marks.breaches` and `marks.walls`. `office()` there puts the small things on desks, tables, cabinets, fridges and drink machines (`marks.desks`, `tables`, `cabinets`, `vends`, `screens`). `box()` takes two random numbers on each call and `cyl()` takes none: if you replace a box in `map.js` with something round, add `R(); R();`, or the colliders move. The wetness map also holds the distance to fires (b) and to roof holes (a), for soot and water stains.
- `vtx.png` has 3 rows of data for each 1024 points and is 3822 pixels high now. Graphics cards with a 4096 limit stop at about 1.39 million points.
- `public/dress.js` runs last inside `map.js`, after every other random call. Keep it last. It must not add colliders. A change there needs a props-only bake.
- `props.fine` lists the small edge triangles. The engine draws them only within 24 m of the camera.
- `public/moves.js` holds how your own hands, the magazine, the slide, the bolt and the pump move (reload and shots). It is only for show and never changes a reload time. In `guns.js`, `K.part(id)` says which part the next pieces belong to: 0 gun, 2 magazine or shell, 3 slide, bolt or pump. Parts 1 and 4 are the left and the right hand (`models.js`).
- Your own gun always uses the detailed mesh (`GUNS3.hi`), also on Light. It is drawn first (`renderOrder = -1`), and that pays back most of its cost: keep it. Cloth folds on your own sleeves run only with `uDeep`.
- Players and your own gun get a weak fill light in dark places (`low` in `engine.js`). It changes how easy players are to see: check both teams with it.
- `public/gait.js` moves the other players. The neck has a fixed place and the hip hangs below it, so the drawn head stays within 5 cm of its hit zone in `sim.js`. `test/people.js` checks that, foot slide (before: 2.3 m/s on the floor) and falls. If you change hit heights in `sim.js`, change `NECK` and `NECK_CROUCH` too. Bone 11 is the magazine.
- Bone 12 is the left hand on a long gun (`hold` in `tools/sculpt_gloves.py`, shaped in gun space). It turns with the gun and the wrist bends. `WRIST` is in both `gait.js` and `sculpt_gloves.py`. `info[weapon].hold` in `guns.js` is the place where the gun rests on the hand; `L` is only for your own hand. The chest turns by `BLADE`, or the arm is too short (before 25 December 2026 the shotgun hand missed by 5 to 9 cm). `test/people.js` checks that the hand is on the gun. Known rest: the shotgun hand slips by up to 5 cm when a player looks almost straight down (pitch below -1). The pistol still uses two closed fists.
- Team colour that you can see on a posed player (light mesh: phones, and desktop past 9 m), before and after that change: On-call 383 to 387 cm2 from the front, +2% over four sides; Contractors 1012 to 881 cm2 from the front, -4% over four sides. The Contractors still show 2.3 times as much from the front (before: 2.6). Do not let this gap grow.
- Guns have three levels in `guns.js`: `hi` your own hands, `mid` near players on desktop, `lo` all others. `mid` leaves out pieces below 5 mm, because they only glitter. Do not let `mid` change `hi` or `lo`: phones use both. Ten near players cost 0.2 ms more with `mid` and the new hand (High, M2 Pro); the phone picture costs the same.
- He found that light rays below the broken ceiling hid players (24 December 2026). Now the rays are bright above head height and thin below it, `thinHaze` in `engine.js` limits the sum of rays and smoke, and the three smoke clouds below the large holes are thinner. Measured on High as the contrast that a player 3 m behind a ray keeps, same places before and after: 35 places at 9 m, mean 0.52 to 0.82, lowest 0.19 to 0.43 (that one is behind the smoke of a fire); 23 places at 19 m, mean 0.53 to 0.78, lowest 0.11 to 0.54. The thinner clouds came after that. These numbers are for On-call; Contractors get nearly the same (35 places: 0.50 to 0.83). If you make rays or haze stronger, check this again.
- Carpet and woven cloth (`m` 1 and 8) must not get the sharper texture levels (`crisp`): the fine grid turns into rings.
- The shape of the smoke has a fixed seed in `engine.js` (1229683). Before, it came from the number of map points, so each new prop changed all haze, and once it hid distant players outdoors.
- GitHub Pages serves `public/` as plain files below `/czuczor/`: use relative paths only. `tools/site.sh` puts all files of a version in one folder and points `index.html` to it with `<base>`, because Pages lets browsers keep files for some minutes. Without that, a phone could load a new `map.js` with an old `vtx.png`. Pages must be switched on in the repository settings (Source: GitHub Actions).
- `pages.yml` waits until GitHub lists the upload before it publishes. Do not remove this step: `deploy-pages` asked one second after the upload, found 0 files and failed (3 times on 24 and 25 December 2026). If it still fails, split it into a build job and a deploy job.
- Players have two meshes (`teams` near, `far` past 9 m). The shadow and mirror passes always use the far one.
- `chars.json` (light mesh, hands, palette) is for every device. `chars_near.json` (detailed mesh, second head of each team) loads only when Light is off, so phones never download it. Both come from `tools/sculpt.py`. Shapes only for the detailed mesh are in `tools/sculpt_gear.py` or behind `f.fine`; without that flag they change the phone mesh too. Player ids choose the head (`id >> 1`), five of each kind in a team of ten.
- The detailed mesh must not be larger than the light one: an edge that you see but cannot hit is unfair. `test/assets.js` allows 12 mm. Keep the amount of team colour (`TINT`, `TINTP`) nearly the same on both heads: seen from the front, the second On-call head makes the full figure 5% less blue, the Contractors are equal.
- Ten detailed players near the camera cost 1.6 ms more than the version before (15.2 to 16.8 ms, High, M2 Pro, 24 December 2026). Other views cost the same as before.
- `test/assets.js` finds baked light with the wrong number of rows. It cannot find a map change that keeps the same number of points.
- After moving walls or cover also run `node tools/nav.js` (lane widths, run times, sightlines) and `node tools/plan.js` (minimap).
- `npm test` fails at random in about 1 of 6 runs: `bomb: no bot stuck while walking`, 8 to 10 s. The game before the graphics work does the same (3 of 16 runs, now 2 of 16). It is an open bot problem. A failure there also skips `test/net.js`, so run that one by hand.
- `sim.js` runs on both ends. Client and server must ship the same version or prediction drifts.
- In `engine.js` the alpha channel of the scene holds depth. Anything blended over the scene must leave alpha alone (see `over`).
- On Auto, `E.adapt` switches off contact shadows and the High-only wall layers (`uDeep`) first, then lowers the resolution by 10%, then removes the water mirror, then lowers the resolution to `MIN_PX`. Do not lower `MIN_PX`: on 24 December 2026 he found the picture blurred and distant players hard to aim at. The old lower limit was 640 x 295 on a phone.
- Sharpness matters to him. The last step in `post.js` sharpens, most in the distance (alpha of `comp` says how distant). Pixel budgets are in `size()` in `index.html`: Light 1.0, Auto 2.4, High 3.0 million.

## Pictures without a graphics card
`pip install playwright && playwright install chromium`, then
`python3 tools/stage.py tools/scenes.json 1280 720` (posed scenes), `python3 tools/play.py dml` (real page on desktop, phone, landscape), `python3 tools/bomb.py` (bomb round). Images land in `shots/`.
