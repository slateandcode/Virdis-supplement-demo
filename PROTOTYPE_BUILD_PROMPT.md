# Build Prompt — 3D Supplement Site (Prototype Phase)

> Paste this whole document into Claude Code (or your build agent) as the spec for the **prototype phase**. It is intentionally exhaustive. Build exactly what is described; where something is marked **PLACEHOLDER**, stub it cleanly so it can be swapped later. Do not invent extra features or pages beyond what's specified.

---

## 0. TL;DR / What we're building

A single-page, scroll-driven **3D supplement product website** as a high-craft portfolio piece. A green supplement bottle sits in the hero. As the user scrolls, the camera moves, the **lid lifts off the bottle**, and the **ingredients float out and scatter around it**, with **hairline connector lines pointing to labeled callouts** describing each ingredient/benefit. The aesthetic is **modern-performance minimalism** — clinical, precise, lots of negative space, bottle-green + bone palette, grotesk typography.

This is a **prototype**: the goal is a convincing, polished, performant front-end skeleton with the 3D and scroll choreography working against a placeholder model. Real AI-generated bottle GLB, final copy, and the Products/About pages come later.

---

## 1. Project context & intent

- **Type:** Passion project / portfolio piece. The purpose is to demonstrate design + motion + front-end engineering skill. Therefore *everything* must be considered — not just the scroll animation. Typography, spacing, color, micro-interactions, and responsiveness are all judged.
- **Single live page:** Home. The other nav items exist for visual completeness only.
- **Bar to clear:** It should feel like a real premium DTC supplement brand site (reference register: AG1, Ritual, Huel, Form, Aesop's restraint). If a detail looks templated or default, it's wrong.

---

## 2. Tech stack (use exactly this)

- **Build tool:** Vite (vanilla, no framework).
- **Language:** Vanilla JavaScript (ES modules). TypeScript optional but not required — keep it simple and readable.
- **3D:** [Three.js](https://threejs.org) (latest stable), loaded as an npm module.
  - `GLTFLoader` for the bottle model.
  - `DRACOLoader` wired up in case the GLB is Draco-compressed.
  - Use a proper PBR lighting setup (see §7).
- **Scroll + animation:** [GSAP](https://gsap.com) with **ScrollTrigger**.
- **Smooth scroll:** [Lenis](https://github.com/darkroomengineering/lenis) (`@studio-freight/lenis` / `lenis`), synced to GSAP's ticker and to ScrollTrigger via `scrollerProxy`/`lenis.on('scroll', ScrollTrigger.update)`.
- **No** React, no Tailwind, no UI kits. Hand-write CSS (use CSS custom properties / design tokens — see §5).
- **Fonts:** self-host or Google Fonts; pick from the grotesk options in §6.

Project must run with `npm install` then `npm run dev`, and `npm run build` must produce a working static bundle.

---

## 3. File / folder structure

```
/
├─ index.html
├─ package.json
├─ vite.config.js
├─ /public
│   ├─ /models
│   │   └─ bottle-placeholder.glb     # PLACEHOLDER (see §8)
│   └─ /fonts                          # if self-hosting
├─ /src
│   ├─ main.js                         # entry: boot order, Lenis, GSAP, scene init
│   ├─ /styles
│   │   ├─ tokens.css                  # design tokens (color, type scale, spacing)
│   │   ├─ base.css                    # reset, typography base, layout primitives
│   │   └─ sections.css                # per-section styling
│   ├─ /three
│   │   ├─ scene.js                    # renderer, scene, camera, lights, resize
│   │   ├─ bottle.js                   # load GLB, materials, lid group, ingredient meshes
│   │   └─ scroll-choreography.js      # all scroll-linked 3D animation (GSAP timelines)
│   ├─ /ui
│   │   ├─ navbar.js                   # nav behavior, scroll state
│   │   ├─ reveals.js                  # masked text reveals, hairline draw-ins
│   │   └─ cursor.js                   # custom cursor / hover states (optional but desired)
│   └─ /data
│       └─ ingredients.js              # array of {name, blurb, anchorPoint} for callouts
└─ PROTOTYPE_BUILD_PROMPT.md
```

Keep modules small and single-purpose. Comment the non-obvious 3D and scroll math.

---

## 4. Page structure (top to bottom)

The page is one continuous scroll. Sections in order:

1. **Navbar** (fixed/sticky overlay).
2. **Hero** — brand name + bottle, static-feeling resting state.
3. **The Reveal / Explode** — pinned scroll section where the lid lifts and ingredients float out.
4. **Ingredient Callouts** — ingredients settled around the bottle, hairline lines to labeled benefit cards.
5. **A quiet brand/benefit statement section** — big type, lots of air (re-anchors the eye after the 3D drama).
6. **Footer** — minimal, brand mark, the styled-only nav links again, fine print.

> Sections 3 and 4 may be implemented as one long pinned scene with multiple sub-phases on a single GSAP timeline. That's preferred over separate pins.

---

## 5. Design tokens (define in `tokens.css`)

**Color** — bottle green system, never pure white:

```
--green-900: #14271E;   /* deepest, near-black green for text on light */
--green-700: #1B3A2F;   /* primary bottle green / brand anchor */
--green-500: #2E5A47;   /* mid green */
--sage-300:  #8FA99B;   /* muted sage, secondary / hairlines on light */
--bone:      #F4F1EA;   /* primary background (off-white, warm) */
--bone-dim:  #E9E4D8;   /* subtle panel / alt background */
--clay:      #C9B79C;   /* optional warm accent, use sparingly */
--line:      rgba(20,39,30,0.18);  /* hairline rule color */
```

Tune values for taste, but keep the relationships: deep green + warm bone + one muted accent. Pure `#FFFFFF` and pure `#000000` are banned for surfaces and text.

**Spacing** — 8px base scale (`--space-1: 8px` … `--space-12: 96px`, plus a couple larger section steps). Generous whitespace is mandatory.

**Hairlines** — 1px rules using `--line`. These are a real design motif (echoing the original sketch). Use them under the nav, between sections, and as the connector lines for callouts.

**Radii / shadows** — minimal. Prefer sharp or barely-rounded corners (2–4px). Avoid heavy drop shadows; if depth is needed, use very soft, low-opacity shadows only.

---

## 6. Typography — "Modern performance" direction

Grotesk-driven, **weight contrast not style contrast**. No serifs.

- **Display / headings:** a confident tight or wide grotesk at heavy weight. Use one of: **Space Grotesk**, **Familjen Grotesk**, **Geist**, or a PP Neue Montreal–style wide grotesk. Pick one and commit.
- **Body / UI:** same family at light/regular, OR a neutral grotesk sibling (Inter/Geist) if the display face lacks good text weights.
- **Labels / eyebrows / nav:** tracked-out (letter-spacing ~0.12–0.2em) **UPPERCASE small** labels. This is the clinical-precision signal.
- **Numbers / specs:** tabular figures.

**Type scale** (fluid with `clamp()`):

```
Display XL  (brand / hero)      clamp(3.5rem, 9vw, 8rem), weight 600–700, tight leading (~0.95), slight negative tracking
H2 (section)                    clamp(2rem, 4vw, 3.5rem)
H3                              clamp(1.25rem, 2vw, 1.75rem)
Body                            1rem–1.125rem, leading ~1.6
Label/eyebrow                   0.75rem, uppercase, tracked 0.16em
```

Set `font-feature-settings` for tabular nums where used. Render-quality matters: enable `-webkit-font-smoothing: antialiased` and good `text-rendering`.

---

## 7. 3D scene spec (`scene.js` + `bottle.js`)

**Renderer:** `WebGLRenderer` with `antialias: true`, `alpha: true` (transparent canvas over the bone background), `powerPreference: 'high-performance'`. Set `renderer.outputColorSpace = SRGBColorSpace`, `toneMapping = ACESFilmicToneMapping`, sensible `toneMappingExposure`. Cap `pixelRatio` at `Math.min(devicePixelRatio, 2)`.

**Camera:** `PerspectiveCamera`, modest FOV (~35–45) for a product-photography feel (less distortion). Position so the bottle sits centered in the hero.

**Lighting** (this is what makes it look premium — do not skimp):
- A soft environment / IBL using an HDRI or `RoomEnvironment` from `three/examples` for realistic PBR reflections on the bottle.
- A key light + fill + subtle rim/back light to define the bottle's edges against the bone background.
- Goal: clean studio-product lighting, soft speculars, no harsh blown highlights.

**Materials:** the bottle GLB should use PBR materials. The body reads as bottle-green glass or matte plastic (tunable). Lid as a slightly different finish (cap material). Ingredients as small pill/capsule/botanical meshes (see §8 placeholder).

**Canvas placement:** full-viewport fixed `<canvas>` behind the DOM content; DOM text sits over it. Pointer-events on canvas off unless interaction is added.

**Resize:** debounced resize handler updating camera aspect + renderer size + pixelRatio.

**Render loop:** single `requestAnimationFrame` loop (or GSAP ticker–driven) — do not spin up multiple loops.

---

## 8. Bottle model — PLACEHOLDER strategy

We do **not** have the final AI-generated bottle yet. For the prototype:

- Build a **procedural placeholder bottle** in Three.js if no GLB is provided: a `CylinderGeometry`/`LatheGeometry` body + a separate cap mesh, grouped so the **cap is its own object** (`bottleGroup` containing `bodyMesh` and `lidGroup`). This lets the explode animation move the lid independently.
- Create **8–12 small "ingredient" meshes** (mix of capsule-like rounded cylinders and small spheres/blobs) as a group, initially hidden/clustered inside or behind the bottle.
- Structure the code so swapping in a real `bottle.glb` later means: load GLB, find the named nodes (`Body`, `Lid`, etc.), and the rest of the choreography just works. Document the expected node names in a comment.

The placeholder must still look intentional and clean — correct proportions, good materials, good lighting. It should not look like a debug primitive.

---

## 9. Scroll choreography (`scroll-choreography.js`) — the centerpiece

Drive everything off **scroll progress** via a single pinned GSAP ScrollTrigger timeline (`scrub: true`). Lenis provides the smoothing. Phases, in order, mapped across scroll progress 0→1 of the pinned section:

**Phase A — Hero rest (progress 0):**
- Bottle centered, upright, gently lit. Brand name + tagline visible over/beside it.
- A subtle idle: very slow continuous rotation OR a slight float (independent of scroll, low amplitude). Keep it calm.

**Phase B — Approach (≈0.0–0.25):**
- Camera eases slightly closer / reframes. Hero text masks up and out. An eyebrow label for the next section reveals.

**Phase C — Lid lift / explode (≈0.25–0.5):**
- The **lid group lifts up and off** the bottle, with a slight tip/rotation, easing out.
- The **ingredient group emerges** from the bottle mouth and **scatters into orbiting positions** around the bottle (think exploded product diagram). Stagger their motion. Eased, mechanical, precise — not bouncy.

**Phase D — Settle + callouts (≈0.5–0.85):**
- Ingredients settle into stable anchor positions around the bottle (some left, some right, matching the original sketch's layout sensibility).
- **Hairline connector lines draw in** from each ingredient anchor to a **labeled callout card** (DOM element) — line uses `--line`, label uses small-caps + a short blurb. Lines should track the ingredient's projected 2D screen position (project 3D point → screen coords each frame so labels stay attached).
- Callout cards fade/mask in with a slight stagger.

**Phase E — Release (≈0.85–1.0):**
- Section unpins, scene eases to a calmer state, hand off to the quiet brand-statement section below.

**Implementation notes:**
- Map 3D positions/rotations to a normalized timeline so it's tunable in one place.
- Projecting 3D → 2D for the connector lines: use `vector.project(camera)` each frame for pinned phase; update line endpoints + label transforms.
- Everything must be **driven by scrub** (reversible, scrub-accurate), not fire-once triggers — except the idle float in Phase A.
- Provide a single config object at the top with all phase breakpoints and easing so it's easy to retune.

---

## 10. Navbar spec (`navbar.js`)

- Items: **Home**, **Products**, **About Us**. Layout: brand mark left, links right (or centered links — designer's call, keep it clean and tracked-out small-caps).
- **Home** is the only functional link (scrolls to top / is the active page; active state shown).
- **Products** and **About Us**: full hover states, `cursor: pointer`, underline-draw or color micro-interaction on hover — but clicking does nothing (or shows a tasteful "Coming soon" tooltip/toast). They must *feel* real.
- Navbar is fixed/overlay; on scroll past the hero it gets a subtle state change (e.g., bone background with hairline bottom border + slight shrink/condense). Smooth, not jarring.
- Fully responsive: collapses to a clean minimal menu on mobile (a simple toggle is fine; keep it on-brand).

---

## 11. Motion & micro-interaction principles

- **Easing:** tight, mechanical, "performance" feel. Favor `power3`/`power4` out and custom eases; avoid elastic/bounce.
- **Masked text reveals:** headings and labels reveal by sliding up from behind a clip mask (per-line for big headings).
- **Hairline draw-ins:** rules animate their width/scaleX from 0 on enter.
- **Hover states:** nav links, footer links, any button — all have a deliberate, quick micro-interaction.
- **Custom cursor (desired, optional):** a small minimal cursor dot that scales/changes on interactive elements. Degrade gracefully on touch.
- **Respect `prefers-reduced-motion`:** disable idle float, scrub-heavy motion, and reveals; show end-states statically.

---

## 12. Responsiveness

- Must work and look intentional on desktop, tablet, and mobile.
- The 3D scene scales down gracefully: on small screens, simplify (lower pixel ratio, possibly fewer ingredient meshes, reframed camera). The scroll story must still read.
- Type uses fluid `clamp()` scales. No horizontal overflow at any width. Test 360px → 1920px.

---

## 13. Performance & quality bar

- Target 60fps on a modern laptop for the scroll sequence; degrade thoughtfully on mobile.
- Lazy-init the 3D only after fonts/critical CSS; show a tasteful minimal **loader** (e.g., a hairline progress indicator or the brand mark) while the GLB + env load.
- Dispose/guard against memory leaks on resize.
- No layout shift; no console errors.
- Lighthouse: aim for strong performance given it's a heavy 3D page — at minimum no obvious red flags, good accessibility (focus states, alt text, semantic landmarks).
- Accessible: semantic HTML5 landmarks (`<nav> <main> <footer>`), keyboard-focusable nav, visible focus rings, sufficient color contrast for text.

---

## 14. Content / copy (placeholder, write tasteful stand-ins)

- **Brand name:** invent a clean modern-performance supplement name (e.g., a short coined word). Mark it clearly as placeholder.
- **Hero tagline:** one sharp line.
- **Ingredients (`data/ingredients.js`):** 6–10 entries, each `{ name, blurb }` with realistic-sounding supplement ingredients (Vitamin D3, Magnesium Glycinate, Ashwagandha, Zinc, B-Complex, Omega-3, etc.) and a one-line benefit blurb each.
- **Brand statement section:** 1–2 sentences of confident, minimal brand copy.
- Keep copy short, declarative, on-brand for the clinical-modern register. Lorem ipsum is not acceptable — write real-feeling stand-in copy.

---

## 15. Explicitly OUT of scope for this prototype

- Real AI-generated bottle GLB (placeholder is fine; keep swap-in clean).
- Functional Products / About Us pages (styled-only links).
- Backend, cart, e-commerce, forms, CMS.
- Final brand identity / logo design (use a clean text wordmark).
- Final copywriting.

---

## 16. Acceptance criteria (the build is "done" for prototype when…)

1. `npm install && npm run dev` runs with no errors; `npm run build` succeeds.
2. Navbar renders with Home (functional) + Products/About (styled-only, convincing hover states) and a scroll state change.
3. Hero shows the (placeholder) green bottle, well-lit, with display-type brand name and tagline, calm idle motion.
4. Scrolling drives, scrubbed and reversible: camera move → **lid lifts off** → **ingredients float out and scatter** → **hairline lines + labeled callouts attach to ingredients** → release.
5. Connector lines stay visually attached to their ingredients as the scene moves (3D→2D projection working).
6. Design system is real: bottle-green + bone palette via tokens, grotesk type scale, hairline motif, generous spacing, masked reveals, hover micro-interactions.
7. Fully responsive 360px→1920px with no overflow; `prefers-reduced-motion` respected.
8. No console errors; smooth performance on desktop; graceful mobile degradation.
9. Code is modular per §3, with the scroll choreography tunable from a single config and the GLB swap path documented.

---

## 17. Build order (do it in this sequence)

1. Vite scaffold, file structure, design tokens, fonts, base CSS.
2. Static DOM: navbar, hero layout, all sections, footer — fully styled & responsive, **no 3D yet**. Add masked reveals + hover states.
3. Three.js scene boot: renderer, camera, lights/env, placeholder bottle rendering statically in the hero, resize handling.
4. Lenis + GSAP + ScrollTrigger wiring; pin the explode section.
5. Scroll choreography phases A→E against the placeholder.
6. Connector lines + callout label attachment (3D→2D projection).
7. Loader, performance pass, reduced-motion, mobile degradation, polish.

Build phase 2 to a genuinely high finish before adding 3D — the static site alone should already look like a premium brand.

---

*End of prompt. Build the prototype to portfolio quality. When a decision is ambiguous, choose the more restrained, more premium option.*
