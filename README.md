# VIRIDIS — 3D scroll-driven supplement site (prototype)

A single-page, scroll-driven 3D product site built as a portfolio piece, in a
dark premium register: a glossy near-black jar with a wrapped oversize wordmark
rests tilted in the hero, in front of a **giant serif-italic ghost wordmark that
the 3D jar genuinely occludes** (the type layer sits under the transparent
canvas). As you scroll, the jar **grows, does a full showcase spin and
straightens**, the **cap visibly unscrews and tips off**, the **ingredients rise
out of the mouth and arc** into an exploded product diagram, **hairline
connectors draw in** to labeled callout cards glued to each ingredient — then
everything departs in a **staggered release under a gradient handoff** into the
next section.

> **VIRIDIS** is a placeholder brand invented for this prototype. Not a real
> product; no claims implied.

## Stack

- **Vite** (vanilla JS, ES modules) — no framework, no UI kit, hand-written CSS.
- **Three.js** (r0.169) — `WebGLRenderer`, IBL via `RoomEnvironment`, procedural
  placeholder bottle. `GLTFLoader` + `DRACOLoader` are wired for the future GLB.
- **GSAP + ScrollTrigger** — one scrubbed timeline drives the whole story.
- **Lenis** — smooth scroll, synced to the GSAP ticker and ScrollTrigger.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static bundle in /dist
npm run preview  # serve the build
```

## How it works

- **One fixed canvas + one fixed overlay.** The tall `.stage` section is a
  transparent scroll-driver; the canvas and the story DOM are `position: fixed`,
  so the scene is visually "pinned" without ScrollTrigger pin-spacing quirks.
  (See the design note at the top of `src/three/scroll-choreography.js`.)
- **Scrubbed choreography, phases A→E** (tilted rest → grow + spin + approach →
  unscrew / tip-off / arc emergence → settle + callouts → staggered release).
  All phase breakpoints and easings live in one `CONFIG` object for retuning.
- **Ghost type occlusion via layering** — the giant italic wordmark is a fixed
  DOM layer *below* the transparent WebGL canvas (`--z-ghost: 0` <
  `--z-canvas: 1` < `--z-content: 2`), so the rendered jar occludes the letters
  for free and sections still slide over the scene for the handoff.
- **3D → 2D projection.** Each frame, every ingredient's world position is
  projected to screen coords (`vector.project(camera)`); the callout cards and
  SVG hairlines follow, clamped on-screen and reversible under scrub.
- **Three boot paths** — full experience, `prefers-reduced-motion` (static
  scene + accessible ingredient grid), and no-WebGL (graceful DOM fallback).
- **Responsive framing** — the rig scales down and lifts on portrait so the
  hero copy never lands on the bottle (`framingFor` in `bottle.js`).

## Project structure

```
index.html
src/
  main.js                      boot order & orchestration
  data/ingredients.js          single source of truth (drives meshes + callouts)
  styles/{tokens,base,sections}.css
  three/
    scene.js                   renderer, camera, lights, IBL, resize
    bottle.js                  procedural bottle + ingredients + framing
    scroll-choreography.js     scrubbed timeline + connector projection
  ui/{navbar,reveals,cursor}.js
public/
  favicon.svg
  models/README.md             GLB swap-in instructions
```

## Swapping in the real bottle

The bottle is procedural for the prototype. To use the AI-generated model, drop
`bottle.glb` in `public/models/` and call `loadBottleGLB()` instead of
`createBottle()` — it maps the named `Body` / `Lid` nodes into the same rig, so
the choreography keeps working unchanged. Details in
[`public/models/README.md`](public/models/README.md).

## Out of scope (prototype)

Real GLB, functional Products / About pages (styled-only), backend / cart /
forms, and final copy — all intentionally deferred.
