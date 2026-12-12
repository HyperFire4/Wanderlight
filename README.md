# Wanderlight

A first-person 3D exploration game that runs in the browser. No missions, no score: just wander.

**Region one: Kinara.** An island with mixed forests, a dirt trail, a wooden jetty and coconut palms, under a full day–night cycle with starry skies, shooting stars and auroras. Dive into the sea to find coral reefs, kelp forests, a deep trench, rock arches and stone spires, shipwrecks, a sunken temple, shrines, giant stone wheels and a drowned walled city.

## Controls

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
| Engine | `scene.js`, `post.js`, `quality.js`, `loop.js` |
| World | `terrainfn.js`, `island.js`, `heightfield.worker.js`, `worldplan.js`, `terrain.js`, `sky.js`, `water.js`, `time.js` |
| Nature | `helpers.js`, `natureplan.js`, `trees.js`, `meadow.js`, `build.js` |
| Sea | `materials.js`, `life.js`, `structures.js`, `placement.js` |
| Player and sound | `player.js`, `audio.js` |
| Shared | `util.js`, `noise.js` |

The world is generated procedurally at start-up. Terrain heights are computed in background Web Workers, and shaders are compiled before the start button appears, so the page stays responsive while loading.

Built with [three.js](https://threejs.org/) and [Vite](https://vite.dev/).
