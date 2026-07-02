/**
 * scroll-choreography.js — the centerpiece.
 *
 * One scrubbed GSAP/ScrollTrigger timeline maps scroll progress 0→1 of the
 * tall `.stage` section across five phases:
 *
 *   A  Hero rest (p=0)          jar small (0.42) + tilted top-right + idle float,
 *                               giant ghost wordmark behind it
 *   B  Approach   (0.00–0.24)   jar GROWS to full size while doing one full
 *                               showcase revolution and straightening upright;
 *                               camera eases in; hero copy + ghost type blur,
 *                               fade and drift out
 *   C  Unscrew / emerge         cap UNSCREWS (2.25 mechanical turns) as it
 *      (0.26–0.62)              rises, then tips off to the side; capsules
 *                               rise out through the neck and ARC outward to
 *                               their anchors
 *   D  Settle + callouts        ingredients settle, hairline connectors draw
 *      (0.56–0.80)              in, callout cards fade in (staggered)
 *   E  Release    (0.82–1.0)    staggered departure — each capsule drifts up
 *                               and out on its own beat, the jar lifts and
 *                               eases away under the statement handoff scrim
 *
 * State that both the timeline and the per-frame update() need to share (the
 * jar's scroll-driven scale/spin/tilt, the exit lift) lives on a plain `state`
 * object so GSAP scrubs the numbers and update() composes them into the
 * Object3D transforms once per frame — the two never write the same property.
 *
 * DESIGN NOTE — why no ScrollTrigger `pin`: the canvas and the story overlay
 * are both `position: fixed`, so the scene is *already* visually pinned. The
 * `.stage` section is a transparent, tall scroll-driver; mapping its scroll to
 * this timeline gives the same pinned feel without pin-spacing quirks, and the
 * 3D→2D projection (below) keeps the DOM callouts glued to their ingredients.
 *
 * All phase breakpoints & easings live in CONFIG for one-place retuning.
 */
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { framingFor, REST_TILT_Z } from './bottle.js';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  idleFadeBy: 0.12, // idle float fades out by this progress
  bottleStartScale: 0.42, // hero rest size as a fraction of full framing scale
  growSpinY: Math.PI * 2, // one full showcase revolution (ends wordmark-front)
  unscrewRotation: Math.PI * 4.5, // 2.25 turns; +y = CCW from above = unscrew
  lidRise: 0.55, // vertical travel during the unscrew turns
  lidLift: 1.4, // tip-off travel above the neck (stays in frame at wide z)
  exitLift: 4.6, // world units the rig drifts up — fully clear of frame by p=1
  atmoBlur: 14, // px blur the hero atmosphere reaches as it fades out
  camera: {
    rest: { x: 0, y: 0.1, z: 6.9 },
    approach: { x: 0, y: 0.05, z: 6.3 },
    wide: { x: 0.12, y: 0.0, z: 7.9 },
    settle: { x: 0, y: 0.05, z: 7.5 },
  },
  card: { gap: 30, margin: 16 },
};

export function createChoreography({ stage, bottle, callouts, dom }) {
  const { camera } = stage;
  const {
    group,
    lidGroup,
    ingredientsGroup,
    ingredientMeshes,
    heroPieces,
    heroPiecesGroup,
    layoutHeroPieces,
    restLidY,
    neckTopY,
  } = bottle;

  const camTarget = new THREE.Vector3(0, 0.1, 0);
  const tmp = new THREE.Vector3();

  // Shared, scrubbed state → composed into transforms in update() each frame.
  const state = {
    bottleScale: CONFIG.bottleStartScale, // 0..1 of fullScale (grows in phase B)
    spinY: 0, // showcase revolution while growing (phase B)
    tiltZ: REST_TILT_Z, // rest lean (top to viewer's right) → 0 upright
    exitY: 0, // upward drift on release (phase E)
    piecesDrift: 0, // ambient hero pieces disperse on approach (phase B)
  };

  // Responsive framing: scale + lift the rig, and tighten the ingredient
  // scatter on portrait so pills/cards stay on-screen. Recomputed on every
  // refresh() so orientation changes are honoured — the scatter tweens read
  // mesh.userData.target via function-based end values (re-evaluated by
  // invalidateOnRefresh), not values baked in at build time.
  let baseGroupY = 0;
  let fullScale = 1; // framing scale at 100%; update() multiplies by bottleScale
  function frame() {
    const f = framingFor(window.innerWidth, window.innerHeight);
    fullScale = f.scale;
    group.scale.setScalar(fullScale * state.bottleScale);
    group.position.y = f.baseY;
    baseGroupY = f.baseY;

    const portrait = window.innerWidth / window.innerHeight < 0.9;
    const sx = portrait ? 0.6 : 1;
    const sy = portrait ? 0.95 : 1;
    ingredientMeshes.forEach((mesh) => {
      const a = mesh.userData.anchor;
      if (!mesh.userData.target) mesh.userData.target = new THREE.Vector3();
      mesh.userData.target.set(a.x * sx, a.y * sy, a.z);
    });

    // Ambient hero pieces: pull the spread inside the visible frustum width
    // (camera half-width at z=0 ≈ tan(fov/2)·camZ·aspect); hide them entirely
    // on tall phones where they'd crowd the jar.
    const aspect = window.innerWidth / window.innerHeight;
    heroPiecesGroup.visible = aspect >= 0.7;
    const spread = Math.min(1, (2.37 * aspect) / 4.2);
    layoutHeroPieces(spread, aspect < 1 ? 0.9 : 1);
  }
  frame();

  // Per-callout draw state (0→1) tweened by the timeline, applied in update().
  callouts.forEach((c) => {
    c.draw = { v: 0 };
    c.w = 0;
    c.h = 0;
  });
  measure();

  // Hero atmosphere: everything that blurs / fades / drifts up on approach.
  // Priming an inline blur(0px) lets GSAP interpolate the filter smoothly.
  const heroAtmo = [
    dom.heroEyebrow,
    dom.heroCard,
    dom.heroSpecs,
    dom.heroTag,
    dom.heroHint,
  ].filter(Boolean);
  gsap.set(heroAtmo, { filter: 'blur(0px)' });

  // Giant serif wordmark behind the jar. The choreography owns the inner word
  // (transform/opacity only — no filter); revealHero owns the #ghost container.
  const ghostWord = dom.ghost ? dom.ghost.querySelector('.ghost__word') : null;

  // ── Pointer: parallax + pill hover ─────────────────────────────────────────
  // tx/ty are raw NDC targets from mousemove; x/y are the lerped values the
  // parallax composition reads (smoothed in update()). Raycasting uses the raw
  // values so hover hit-testing never lags the actual cursor.
  const pointerState = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointerMove = (e) => {
    pointerState.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointerState.ty = -(e.clientY / window.innerHeight) * 2 + 1;
  };
  window.addEventListener('mousemove', onPointerMove, { passive: true });

  // Ghost drifts a few px with the cursor for depth (x/y only — the reveal
  // owns the container's scale/opacity, the scroll fade owns the inner word).
  const ghostX = dom.ghost ? gsap.quickTo(dom.ghost, 'x', { duration: 0.8, ease: 'power2' }) : null;
  const ghostY = dom.ghost ? gsap.quickTo(dom.ghost, 'y', { duration: 0.8, ease: 'power2' }) : null;

  // Pill hover: mint emissive glow on the mesh + highlight on its callout
  // card, bidirectional (hovering the card lights the pill too). GSAP owns
  // mesh transforms, so the hover effect is material-only — no scale fights.
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  ingredientMeshes.forEach((mesh) => {
    if (mesh.material.emissive) mesh.material.emissive.set(0xa8d5bc);
    mesh.material.emissiveIntensity = 0;
  });
  callouts.forEach((c) => {
    c.hot = 0;
    c.wasHot = false;
    c.domHot = false;
    c.el.addEventListener('mouseenter', () => (c.domHot = true));
    c.el.addEventListener('mouseleave', () => (c.domHot = false));
  });

  let progress = 0;

  // ── Master timeline ───────────────────────────────────────────────────────
  const tl = gsap.timeline({
    defaults: { ease: 'power3.inOut' },
    scrollTrigger: {
      trigger: '#stage',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progress = self.progress;
      },
    },
  });

  // Phase B — jar grows + spins + straightens, camera approaches, hero fades --
  tl.to(state, { bottleScale: 1, duration: 0.22, ease: 'power2.out' }, 0);
  tl.to(state, { spinY: CONFIG.growSpinY, duration: 0.24, ease: 'power2.inOut' }, 0);
  tl.to(state, { tiltZ: 0, duration: 0.2, ease: 'power2.out' }, 0);
  tl.to(camera.position, { ...CONFIG.camera.approach, duration: 0.24 }, 0);
  tl.to(camTarget, { y: 0.22, duration: 0.5 }, 0);
  tl.to(
    heroAtmo,
    {
      autoAlpha: 0,
      y: -64,
      filter: `blur(${CONFIG.atmoBlur}px)`,
      duration: 0.18,
      stagger: 0.02,
      ease: 'power2.in',
    },
    0.03
  );
  if (ghostWord) {
    tl.to(
      ghostWord,
      { autoAlpha: 0, scale: 1.12, yPercent: -8, duration: 0.2, ease: 'power2.in' },
      0.04
    );
  }
  // Ambient pieces scatter outward and shrink away as the jar takes the stage.
  tl.to(state, { piecesDrift: 1, duration: 0.16, ease: 'power2.in' }, 0.02);
  tl.to(dom.stageEyebrow, { autoAlpha: 1, duration: 0.12, ease: 'power2.out' }, 0.22);

  // Phase C — camera pulls wide; cap unscrews, then tips off; capsules emerge --
  tl.to(camera.position, { ...CONFIG.camera.wide, duration: 0.28 }, 0.26);

  // Unscrew: mechanical turns, linear against scroll (scrub IS the motor).
  tl.to(
    lidGroup.rotation,
    { y: CONFIG.unscrewRotation, duration: 0.12, ease: 'none' },
    0.26
  );
  tl.to(
    lidGroup.position,
    { y: restLidY + CONFIG.lidRise, duration: 0.12, ease: 'power1.in' },
    0.26
  );
  // Tip-off: free of the threads, the cap drifts up-left and tumbles.
  tl.to(
    lidGroup.position,
    { y: restLidY + CONFIG.lidLift, x: -1.9, z: 0.2, duration: 0.14, ease: 'power3.out' },
    0.38
  );
  tl.to(
    lidGroup.rotation,
    {
      z: 0.55,
      x: 0.25,
      y: CONFIG.unscrewRotation + 0.6, // residual spin decays
      duration: 0.14,
      ease: 'power3.out',
    },
    0.38
  );

  // Capsules: rise THROUGH the neck first, then arc outward to their anchors.
  // The arc is produced by easing x/z (power2.out) differently from y
  // (power1.inOut) — no motion-path plugin needed. Function-based end values +
  // invalidateOnRefresh let targets follow orientation changes.
  ingredientMeshes.forEach((mesh, i) => {
    const s = 0.36 + i * 0.012; // staggered emergence
    const r = mesh.userData.restRotation;
    const mouthX = (Math.random() - 0.5) * 0.12;
    const mouthZ = (Math.random() - 0.5) * 0.12;

    // Stage 1 — up and out of the mouth.
    tl.to(
      mesh.position,
      { x: mouthX, y: neckTopY + 0.4, z: mouthZ, duration: 0.05, ease: 'power1.in' },
      s
    );
    tl.to(mesh.scale, { x: 1, y: 1, z: 1, duration: 0.04, ease: 'power2.out' }, s);

    // Stage 2 — arc to the anchor (axes split for the curved path).
    tl.to(
      mesh.position,
      {
        x: () => mesh.userData.target.x,
        z: () => mesh.userData.target.z,
        duration: 0.13,
        ease: 'power2.out',
      },
      s + 0.05
    );
    tl.to(
      mesh.position,
      {
        y: () => mesh.userData.target.y,
        duration: 0.13,
        ease: 'power1.inOut',
      },
      s + 0.05
    );
    tl.to(mesh.rotation, { x: r.x, y: r.y, z: r.z, duration: 0.18, ease: 'power2.out' }, s);
  });

  // Phase D — camera settles, connectors draw, callouts fade in --------------
  tl.to(camera.position, { ...CONFIG.camera.settle, duration: 0.28 }, 0.56);
  tl.to(camTarget, { y: 0.12, duration: 0.3 }, 0.6);

  callouts.forEach((c, i) => {
    tl.to(c.draw, { v: 1, duration: 0.1, ease: 'power2.out' }, 0.58 + i * 0.015);
    tl.to(c.el, { autoAlpha: 1, duration: 0.12, ease: 'power2.out' }, 0.6 + i * 0.012);
  });

  // Phase E — staggered release: each capsule departs on its own beat, the
  // cap keeps drifting, and the jar lifts away under the handoff scrim -------
  tl.to(
    [dom.connectors, dom.callouts, dom.stageEyebrow],
    { autoAlpha: 0, duration: 0.08, ease: 'power2.inOut' },
    0.82
  );
  ingredientMeshes.forEach((mesh, i) => {
    const s = 0.82 + i * 0.008;
    tl.to(
      mesh.position,
      {
        y: () => mesh.userData.target.y + 1.6,
        x: () => mesh.userData.target.x * 1.15,
        duration: 0.12,
        ease: 'power1.in',
      },
      s
    );
    tl.to(mesh.scale, { x: 0.6, y: 0.6, z: 0.6, duration: 0.12, ease: 'power1.in' }, s);
  });
  tl.to(
    lidGroup.position,
    { y: restLidY + CONFIG.lidLift + 1.4, x: -2.6, duration: 0.14, ease: 'power1.in' },
    0.84
  );
  tl.to(state, { exitY: CONFIG.exitLift, duration: 0.16, ease: 'power1.inOut' }, 0.84);
  tl.to(state, { bottleScale: 0.9, duration: 0.14, ease: 'power1.in' }, 0.86);

  // ── Per-frame update: idle float + composed transforms + 3D→2D projection ──
  const W = () => window.innerWidth;
  const H = () => window.innerHeight;

  function update(time) {
    // Idle float — strongest at rest, but it never fades to zero: `ambient`
    // keeps the jar breathing (micro bob/sway) through every phase so the
    // model is always subtly alive, even while the timeline is dwelling.
    const idle = Math.max(0, 1 - progress / CONFIG.idleFadeBy);
    const ambient = 0.25 + 0.75 * idle;

    // Smoothed pointer for parallax; the jar leans a few degrees toward the
    // cursor (strongest at rest, still faintly present through the story).
    pointerState.x += (pointerState.tx - pointerState.x) * 0.06;
    pointerState.y += (pointerState.ty - pointerState.y) * 0.06;
    if (ghostX) {
      ghostX(pointerState.x * 12);
      ghostY(-pointerState.y * 9);
    }

    group.rotation.y =
      state.spinY +
      Math.sin(time * 0.18) * 0.1 * ambient +
      Math.sin(time * 0.07) * 0.018 + // slow second component, non-repeating feel
      pointerState.x * 0.1 * ambient;
    group.rotation.x = -pointerState.y * 0.045 * ambient;
    group.rotation.z = state.tiltZ + Math.sin(time * 0.3) * 0.012 * ambient;
    group.position.y =
      baseGroupY + state.exitY + Math.sin(time * 0.5) * 0.04 * ambient;
    // Scroll-driven size: small at rest, full by the time the lid opens.
    group.scale.setScalar(fullScale * state.bottleScale);

    // The scattered pills breathe too. GSAP owns each mesh's own transform,
    // so we bob their PARENT group — the exploded diagram drifts gently and
    // the projected callouts/connectors track it, never a frozen frame.
    ingredientsGroup.position.y = Math.sin(time * 0.45) * 0.035;
    ingredientsGroup.rotation.y = Math.sin(time * 0.2) * 0.014;

    // Ambient hero pieces: idle bob + slow tumble at rest; on approach they
    // drift outward/up and shrink to nothing (state.piecesDrift 0→1).
    const drift = state.piecesDrift;
    for (let i = 0; i < heroPieces.length; i++) {
      const p = heroPieces[i];
      const u = p.userData;
      const away = u.pos.x >= 0 ? 1 : -1;
      p.position.x = u.pos.x + away * drift * 2.2;
      p.position.y =
        u.pos.y + drift * 1.4 + Math.sin(time * 0.5 + u.bobPhase) * 0.07 * idle;
      p.position.z = u.pos.z;
      p.scale.setScalar(u.baseScale * Math.max(0.001, 1 - drift));
      p.rotation.y = u.bobPhase + time * u.spin;
      p.rotation.x = u.bobPhase * 0.9 + Math.sin(time * 0.25 + u.bobPhase) * 0.18;
    }

    camera.lookAt(camTarget);

    // Keep the camera matrix current for projection; each projected mesh
    // refreshes its own world matrix (incl. parents) inside getWorldPosition().
    camera.updateMatrixWorld();

    // Pill hover raycast — only while the exploded diagram is on stage.
    const hoverWindow = progress > 0.5 && progress < 0.88;
    let hoveredIdx = -1;
    if (hoverWindow) {
      ndc.set(pointerState.tx, pointerState.ty);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(ingredientMeshes, false);
      if (hits.length) hoveredIdx = ingredientMeshes.indexOf(hits[0].object);
    }

    const w = W();
    const h = H();
    const gap = CONFIG.card.gap;
    const margin = CONFIG.card.margin;
    const minTop = 84; // clear the navbar

    for (let i = 0; i < callouts.length; i++) {
      const c = callouts[i];

      // Hover heat eases in/out; drives the mesh glow, the card highlight
      // class and a mint connector. Runs before the on-screen check so heat
      // still decays for pills that drift out of frame.
      const hotTarget = hoverWindow && (i === hoveredIdx || c.domHot) ? 1 : 0;
      c.hot += (hotTarget - c.hot) * 0.12;
      if (c.mesh.material.emissive) c.mesh.material.emissiveIntensity = c.hot * 0.55;
      const isHot = c.hot > 0.35;
      if (isHot !== c.wasHot) {
        c.wasHot = isHot;
        c.el.classList.toggle('is-hot', isHot);
        if (isHot) c.line.setAttribute('stroke', '#a8d5bc');
        else c.line.removeAttribute('stroke');
      }

      c.mesh.getWorldPosition(tmp);
      tmp.project(camera);

      const onscreen = tmp.z < 1 && tmp.x > -1.6 && tmp.x < 1.6;
      if (!onscreen) {
        c.el.style.visibility = 'hidden';
        c.line.setAttribute('stroke-opacity', '0');
        c.circle.setAttribute('fill-opacity', '0');
        continue;
      }
      c.el.style.visibility = '';

      const sx = (tmp.x * 0.5 + 0.5) * w;
      const sy = (-tmp.y * 0.5 + 0.5) * h;

      if (!c.w) measureOne(c);
      let left = c.side === 'right' ? sx + gap : sx - gap - c.w;
      // Keep the card on-screen; connector then meets its (clamped) inner edge.
      left = Math.max(margin, Math.min(left, w - margin - c.w));
      let top = sy - c.h / 2;
      top = Math.max(minTop, Math.min(top, h - margin - c.h));
      const connX = c.side === 'right' ? left : left + c.w;
      const connY = top + c.h / 2;

      c.el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;

      // Hairline connector + node dot.
      c.line.setAttribute('x1', sx.toFixed(1));
      c.line.setAttribute('y1', sy.toFixed(1));
      c.line.setAttribute('x2', connX.toFixed(1));
      c.line.setAttribute('y2', connY.toFixed(1));
      c.circle.setAttribute('cx', sx.toFixed(1));
      c.circle.setAttribute('cy', sy.toFixed(1));

      const len = Math.hypot(connX - sx, connY - sy);
      const d = c.draw.v;
      c.line.setAttribute('stroke-dasharray', len.toFixed(1));
      c.line.setAttribute('stroke-dashoffset', (len * (1 - d)).toFixed(1));
      c.line.setAttribute('stroke-opacity', d > 0.001 ? '1' : '0');
      c.circle.setAttribute('fill-opacity', d > 0.2 ? String(Math.min(1, (d - 0.2) / 0.3)) : '0');
    }
  }

  function measureOne(c) {
    c.w = c.el.offsetWidth || 180;
    c.h = c.el.offsetHeight || 70;
  }
  function measure() {
    callouts.forEach(measureOne);
  }

  function refresh() {
    frame();
    measure();
    ScrollTrigger.refresh();
  }

  function kill() {
    window.removeEventListener('mousemove', onPointerMove);
    tl.scrollTrigger && tl.scrollTrigger.kill();
    tl.kill();
  }

  return { update, refresh, measure, kill, getProgress: () => progress };
}
