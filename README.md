# de_czuczor

Office team shooter for the browser. Two modes: team deathmatch and bomb. Up to 10 v 10, bots fill empty seats.

## Run it

```
npm install
npm start          # http://localhost:8080
npm test           # full bot matches, then a real server with network clients
```

Open the page, choose **Join the match** for the shared game or **Play against bots** for practice in your own tab.

## Put it on GitHub Pages

`.github/workflows/pages.yml` publishes the folder `public/` after each push to `main`. Switch it on once: **Settings > Pages > Source: GitHub Actions**. Pages has no game server, so only **Play against bots** is offered there. For matches with other people, use the server below.

## Put it on Kubernetes

```
docker build -t <registry>/czuczor:0.1.0 .
docker push <registry>/czuczor:0.1.0
# set the image and host name in k8s/czuczor.yaml
kubectl apply -f k8s/czuczor.yaml
```

One pod holds one match in memory. Keep it at one replica. Set `JOIN_CODE` through the `czuczor` secret if the address is public.

## Settings

| Variable | Default | |
| --- | --- | --- |
| `MODE` | `tdm` | `tdm` or `bomb` |
| `TEAM_SIZE` | `10` | seats per team, filled with bots |
| `BOT_SKILL` | `0.9` | 0.55 easy, 1.35 hard |
| `KILL_LIMIT`, `MATCH_SECONDS` | `75`, `600` | team deathmatch |
| `ROUNDS_TO_WIN` | `7` | bomb mode |
| `MAX_PLAYERS` | `24` | people, not bots |
| `IDLE_SECONDS` | `180` | then a bot takes the seat |
| `JOIN_CODE` | none | asked on the join screen |
| `ALLOW_ORIGIN` | none | other web addresses allowed to connect, comma separated |

## Where things are

- `public/map.js` builds the whole office from the floor plan. The server and the browser read the same file.
- `public/sim.js` movement, collision, bullets, weapon numbers, path-finding.
- `public/game.js` rules, damage, bomb, bots. Runs on the server and in practice.
- `public/dress.js` adds detail that nobody can touch: window frames, ledges, broken wall tops, container fittings, radiators, cables, loose bricks and torn plaster at wall breaches, sockets and pipes on walls, sprinkler pipes.
- `public/rooms.js` adds close detail to sofas, seats, plants, server racks, box piles and drink machines, and `public/furniture.js` to chairs, desks, monitors, keyboards, desk screens, cabinets and fridges. Only the full version (Auto and High) draws it; phones do not get it.
- `public/engine.js` renderer. `public/post.js` contact shadows and edge smoothing. `public/guns.js` weapon shapes. `public/moves.js` your own hands and reloads. `public/gait.js` how other players walk, turn, reload and fall. `public/models.js` hands, red dot and players. `public/client.js` prediction and effects.
- `public/audio.js` plays the sounds: distance, walls, echo of the room, a limit on how many play at once. The sounds are in `snd.mp3` and `snd_own.mp3` (full version) or `snd_lo.mp3` (phones), and `snd.json` says where each one starts.
- `tools/` makes the textures, characters and baked light. After changing `map.js`, `dress.js`, `rooms.js` or `furniture.js`:

```
cd tools
g++ -O3 -march=native -ffast-math -o bake bake.cpp -lpthread
node export.js 2048 && ./bake 32 170 && python3 encode.py && node plan.js
```

The characters are in `sculpt_people.py` and `sculpt_hands.py`, the gloves of the other players are in `sculpt_gloves.py`, extra detail for desktop browsers is in `sculpt_gear.py`, the shape and mesh code is in `sculpt_field.py`, and `sculpt.py` runs them all. It writes `chars.json` (every device) and `chars_near.json` (desktop only).

`python3 textures.py` and `python3 sculpt.py` need numpy, scipy, opencv, scikit-image and fast-simplification.

`python3 sounds.py <gun recordings> <impact sounds>` makes the four `snd` files. It needs numpy, scipy and ffmpeg, and the recordings below in two folders on your computer (they are not in this repository).

## Licences

Textures and models are made by this project. three.js is MIT, ws is MIT. The sounds are a mix of calculated sounds and recordings in the public domain (CC0, no credit needed, but thank you):

- Guns: [The Free Firearm Sound Library](https://github.com/buddingmonkey/FreeFirearmsSFXLibrary) by Ben Jaszczak and others (commit `beb2f40`): AR-15, Walther PPQ, Benelli Nova and Tikka.
- Steps, impacts and glass: [Impact Sounds](https://github.com/Boyquotes/kenney-impact-sounds-for-godot) by Kenney (commit `999dd16`).
