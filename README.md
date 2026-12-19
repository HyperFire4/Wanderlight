# Wanderlight

A first-person 3D exploration game that runs in the browser. No missions, no score: just wander.

**Region one: Kinara.** An island with mixed forests, a dirt trail, a wooden jetty and coconut palms, under a full day–night cycle with starry skies, shooting stars and auroras. Dive into the sea to find coral reefs, kelp forests, a deep trench, rock arches and stone spires, shipwrecks, a sunken temple, shrines, giant stone wheels and a drowned walled city.

## Controls

- **Glider:** jump or step off high ground, then press Space (or Jump) in the air. Look down to speed up, look up to slow down, A/D to turn. Rising air near the peak lifts you. Press Space again to let go. The wing flies about 7 m overhead, so look up to see it.
- **Underwater scooter:** R key, the Scooter button on mobile or the phone controller, or LB on a gamepad. Works in the water (about 15 m/s, 24 m/s with run).
- **Mounts menu:** the Mounts button (top right, or the round button on mobile and the phone controller) lists every ride.
- **Dragon (Nila):** press F, or pick Dragon in Mounts, and she flies to you from anywhere, even mid-glide or while swimming. Look to steer, W faster, S slower, Shift to sprint, Space to climb (or take off when on the ground or water), C to dive or land. She walks on the ground and on the sky islands, and dives into the sea. She uses a chase camera (the riding view will come back later). F again to get off; in the air you can open your glider. Gamepad: LB dragon, D-pad down scooter, D-pad up map, 
- **The open sea:** past about 460 m from Kinara the sea is too rough to swim, scoot or dive; Nila skims over it instead, kicking up spray and ripples. If you end up in it, she comes to fetch you.
- **The Skyward Reaches:** the world now reaches about 1350 m out. Around Kinara stand sea stacks, three giant stone arches and floating islands with waterfalls. Stack tops and the big floating islands can be landed on; the small rocks and the far horizon are scenery.
- **Highcrest, the castle island:** a big floating land far out from Kinara, well clear of every other island: a castle hill ringed by sandstone bastions, a rolling lowland with a lake and lakeside pavilion, a hamlet of timber-framed cottages with a well, a windmill whose sails turn, old ruins, a stone bridge, flower meadows, lantern-lit paths and two waterfalls. The castle (inspired by Hohenzollern Castle) is built of dressed stone blocks with slate roofs; it has a flagstone courtyard with a working fountain, flights of steps up to every door, statues in niches by the doors, on the gatehouse and along the palace front, corner stones and carved friezes, a pointed-arch arcade, a chapel with flying buttresses and a tall flèche, and gilded spires. At night the walls are floodlit and the windows glow. Every building is solid; the doors are shut for now. Interiors will be separate places you step into through the doors (see `interiors.js`).
- **Sky islands:** some carry old ruins, glowing crystal clusters or a small lantern shrine, and a few neighbours are joined by rope bridges you can walk across. Every island, rock, stack and arch is solid: Nila (and her chase camera) can no longer pass through them.
- **Sea stacks and arches:** layered rock with ledges, a wave-cut notch and fallen blocks at the waterline, and foam swirling round every foot.
- **Sound:** waterfalls roar as you come near, waves wash round the stacks, the wind rises the higher you fly, gulls call round the stacks by day and an owl hoots at night.
- **Mini map:** top-left, turns with you. Click it or press N for the whole island.

| Action | Computer | Phone |
|---|---|---|
| Walk / swim | W A S D | Left thumb |
| Look | Mouse | Right thumb |
| Run | Shift | Push the stick fully |
| Jump / swim up | Space | Jump / Up button |
| Dive | C | Dive button |
| Pause time | T | — |
| Hide interface | H | Button |
| Sound | M | Button |

## Phone controller and gamepads

- **Phone as controller:** open the game on a laptop or TV, scan the QR code on the start screen with your phone (or open `controller.html` and type the 6-letter code). The phone gets a thumbstick, a look pad, optional tilt-to-look, and Jump / Dive / Map / Time / Hide UI / Sound buttons. The devices connect peer-to-peer using the free PeerJS service (lowest delay on the same Wi-Fi). If a direct link can't get through, for example a phone on mobile data, controls go through a public MQTT relay instead, so it works on any network. The **Phone** button in the game shows the code again.
- **Low-latency phone link across networks (optional):** give the `api/turn.js` function TURN credentials through Vercel environment variables (see the comment at the top of that file: a free Metered / Open Relay account via `METERED_TURN_URL`, fixed credentials via `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`, or a Cloudflare key). The phone then connects directly even on mobile data instead of using the slower public relay. The controller shows the live connection type and delay (for example `Direct · 35 ms`).
- **Full-screen controller:** on Android, the controller goes full screen when you connect (or tap Full screen). On iPhone, use Share → Add to Home Screen and open it from the icon.
- **Gamepads (Xbox, PlayStation, generic):** left stick moves, right stick looks, A jumps / swims up / starts, B or LT dives, RB or L3 runs, X changes time of day, Y pauses time, D-pad up opens the map, Back hides the interface.

## Develop

```bash
npm install
npm run dev      # local dev server with hot reload
npm run build    # production build into dist/
npm run preview  # serve the production build
```

## Deploy on Vercel

Import this repository in Vercel. It detects Vite automatically (build command `npm run build`, output `dist`). Every push to `main` redeploys.

## Project structure

All source files sit at the top level so the repository can be updated with a simple drag-and-drop upload.

| Area | Files |
|---|---|
| Entry | `index.html`, `main.js`, `boot.js` |
| Controllers | `remote.js` (phone link and gamepads on the game screen), `controller.html`, `controller.js` (the phone controller page) |
| Engine | `scene.js`, `post.js`, `quality.js`, `loop.js` |
| World | `terrainfn.js`, `island.js`, `heightfield.worker.js`, `worldplan.js`, `terrain.js`, `sky.js`, `water.js`, `time.js` |
| Nature | `helpers.js`, `natureplan.js`, `trees.js`, `meadow.js`, `build.js` |
| Sky island details | `skydecor.js` (ruins, crystals, shrines, rope bridges) |
| Ambient sound | `ambience.js` |
| Castle textures | `castletex.js` (stone blocks, slate, flagstones drawn in code) |
| Castle interiors (to come) | `interiors.js` |
| Castle island | `castleplan.js` (layout, rooms for the future interiors, solid walls), `castle.js` (island, forest, waterfalls, far view, streaming), `castledetail.js` (full detail, downloaded only when you come near) |
| Sea | `materials.js`, `life.js`, `structures.js`, `placement.js` |
| Player and sound | `player.js`, `audio.js` |
| Shared | `util.js`, `noise.js` |

The world is generated procedurally at start-up. The castle island streams: from far away you see a light outline of the castle and stand-in trees; within about 360 m the full castle is downloaded and built a few milliseconds per frame, swapped in at 300 m and cleared away again past 470 m. Its forest switches to full trees patch by patch within about 190 m. Terrain heights are computed in background Web Workers, and shaders are compiled before the start button appears, so the page stays responsive while loading.

Built with [three.js](https://threejs.org/) and [Vite](https://vite.dev/).

## Credits

- Dragon model: [Demon_dragon](https://sketchfab.com/endlessvoidmc) by endlessvoidmc, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Recoloured red, gold and black, simplified and compressed for the web (`public/nila.glb`).
- Castle island: an original design built in code, inspired by the layout of [Hohenzollern Castle](https://sketchfab.com/3d-models/hohenzollern-castle-e846059e2d624910b4913d73899e4e3d) as captured by LZ Creation (CC BY 4.0), which was used as a reference only.
