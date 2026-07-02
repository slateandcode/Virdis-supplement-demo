/**
 * main.js — boot order & orchestration.
 *
 *   tokens/base/section CSS → navbar → build data-driven DOM → fonts →
 *   { reduced | no-webgl | full }:
 *     full → stage + bottle + Lenis + GSAP/ScrollTrigger + choreography +
 *            single render loop (gsap.ticker) → hero reveal.
 *
 * Three boot paths keep the site graceful: prefers-reduced-motion and absent
 * WebGL both fall back to a static, accessible ingredient grid.
 */
import './styles/tokens.css';
import './styles/base.css';
import './styles/sections.css';

import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { ingredients as ALL, extraFacts } from './data/ingredients.js';
import { createStage } from './three/scene.js';
import { createBottle, framingFor, REST_TILT_Z } from './three/bottle.js';
import { createChoreography } from './three/scroll-choreography.js';
import { initNavbar } from './ui/navbar.js';
import { revealHero, initScrollReveals } from './ui/reveals.js';
import { initCursor } from './ui/cursor.js';
import { initPointerPolish } from './ui/magnetic.js';

gsap.registerPlugin(ScrollTrigger);

const SVGNS = 'http://www.w3.org/2000/svg';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const loader = document.getElementById('loader');
const loaderBar = document.getElementById('loader-bar');
const html = document.documentElement;

const setProgress = (p) => {
  if (loaderBar) loaderBar.style.width = `${Math.round(p * 100)}%`;
};
const hideLoader = () => {
  loader?.classList.add('is-done');
  document.body.classList.remove('is-loading');
};
const finishLoad = (after) => {
  setProgress(1);
  requestAnimationFrame(() => {
    hideLoader();
    ScrollTrigger.refresh();
    if (after) setTimeout(after, 260);
  });
};

// ── DOM builders (data-driven) ──────────────────────────────────────────────
function buildCallouts(list) {
  const calloutsEl = document.getElementById('callouts');
  const connectorsEl = document.getElementById('connectors');
  return list.map((ing, i) => {
    const li = document.createElement('li');
    li.className = `callout callout--${ing.side}`;
    const idx = String(i + 1).padStart(2, '0');
    li.innerHTML =
      `<span class="callout__index">${idx}</span>` +
      `<span class="callout__name">${ing.name}</span>` +
      `<span class="callout__dose">${ing.dose}</span>` +
      `<span class="callout__blurb">${ing.blurb}</span>`;
    calloutsEl.appendChild(li);

    const line = document.createElementNS(SVGNS, 'line');
    const circle = document.createElementNS(SVGNS, 'circle');
    circle.setAttribute('r', '2.5');
    connectorsEl.appendChild(line);
    connectorsEl.appendChild(circle);

    return { el: li, line, circle, side: ing.side };
  });
}

/* Supplement-facts rows inside the hero glass card (the 8 story compounds +
   the quieter 4 that complete the "12"). Hover expands it on fine pointers
   (pure CSS); tap toggles .is-open for touch. */
function buildHeroFacts() {
  const wrap = document.getElementById('hero-facts');
  const card = document.getElementById('hero-card');
  if (!wrap || !card) return;
  const list = wrap.querySelector('.hero__card-facts-list');
  list.innerHTML = [...ALL, ...extraFacts]
    .map((i) => `<li><span>${i.name}</span><span>${i.dose}</span></li>`)
    .join('');
  card.addEventListener('click', () => card.classList.toggle('is-open'));
}

function buildFormulaList(items) {
  const ul = document.getElementById('formula-list');
  if (!ul) return;
  ul.innerHTML = items
    .map((ing, i) => {
      const idx = String(i + 1).padStart(2, '0');
      return (
        `<li class="formula__item">` +
        `<span class="i-index">${idx} —</span>` +
        `<span class="i-name">${ing.name}</span>` +
        `<span class="i-dose">${ing.dose}</span>` +
        `<span class="i-blurb">${ing.blurb}</span>` +
        `</li>`
      );
    })
    .join('');
}

// ── Boot ────────────────────────────────────────────────────────────────────
async function boot() {
  setProgress(0.12);
  initNavbar();
  buildFormulaList(ALL);
  buildHeroFacts();

  // Wait for fonts so masked reveals & the canvas wordmark draw crisply.
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch (_) {
      /* non-fatal */
    }
  }
  setProgress(0.4);

  if (reduced) return bootStatic('is-reduced');

  // Fewer ingredient meshes on phones (perf + legibility).
  const count = window.innerWidth <= 600 ? 6 : ALL.length;
  const list = ALL.slice(0, count);

  const canvas = document.getElementById('webgl');
  let stage;
  try {
    stage = createStage(canvas);
  } catch (err) {
    console.warn('[viridis] WebGL unavailable — static fallback.', err);
    return bootStatic('no-webgl', { withReveals: true });
  }

  const bottle = createBottle({ ingredients: list });
  stage.scene.add(bottle.group);
  stage.scene.add(bottle.heroPiecesGroup); // world-space ambient pieces

  const setSize = () => stage.setSize(window.innerWidth, window.innerHeight);
  setSize();
  setProgress(0.7);

  initCursor({ reduced: false });
  initPointerPolish({ reduced: false });

  // Prime the hero reveal under the loader: GSAP owns the mask offset
  // (yPercent), and the loose bits start hidden — no flash before the intro.
  gsap.set('.overlay .mask > span', { yPercent: 110 });
  gsap.set(
    ['#hero-hint', '.hero__eyebrow-no', '#hero-card', '#hero-specs', '#hero-tag'],
    { autoAlpha: 0 }
  );
  gsap.set('#ghost', { autoAlpha: 0 }); // ghost wordmark resolves in with the intro

  // Build callout DOM, then the choreography over it.
  const calloutEls = buildCallouts(list);
  const dom = {
    overlay: document.getElementById('overlay'),
    ghost: document.getElementById('ghost'),
    heroEyebrow: document.getElementById('hero-eyebrow'),
    heroHint: document.getElementById('hero-hint'),
    heroCard: document.getElementById('hero-card'),
    heroSpecs: document.getElementById('hero-specs'),
    heroTag: document.getElementById('hero-tag'),
    stageEyebrow: document.getElementById('stage-eyebrow'),
    connectors: document.getElementById('connectors'),
    callouts: document.getElementById('callouts'),
  };
  const callouts = calloutEls.map((c, i) => ({
    ...c,
    mesh: bottle.ingredientMeshes[i],
  }));
  const choreo = createChoreography({ stage, bottle, callouts, dom });

  initScrollReveals({ reduced: false });

  // ── Lenis smooth scroll, synced to GSAP ticker + ScrollTrigger ───────────
  const lenis = new Lenis({ smoothWheel: true, lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  document.querySelectorAll('a[href="#top"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      lenis.scrollTo(0);
    })
  );

  // ── Single render loop (gsap.ticker), gated to the stage being in view ───
  let inView = true;
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => (inView = e.isIntersecting)),
    { rootMargin: '15% 0px' }
  );
  io.observe(document.getElementById('stage'));

  gsap.ticker.add((time) => {
    if (!inView) return;
    choreo.update(time);
    stage.render();
  });

  // Debounced resize: renderer + camera + card-size cache + ScrollTrigger.
  let rt;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        setSize();
        choreo.refresh();
      }, 150);
    },
    { passive: true }
  );

  stage.render(); // first paint before the curtain lifts
  finishLoad(() => revealHero({ reduced: false }));
}

/**
 * Static fallback path (reduced motion or no WebGL). Shows a calm, closed
 * bottle (if WebGL works) plus the accessible formula grid.
 * @param {'is-reduced'|'no-webgl'} mode
 */
function bootStatic(mode, { withReveals = false } = {}) {
  html.classList.add(mode);
  const formula = document.getElementById('formula');
  if (formula) formula.hidden = false;

  if (mode === 'is-reduced') {
    // Try a static 3D hero; if it fails, drop to pure DOM.
    const canvas = document.getElementById('webgl');
    try {
      const list = ALL.slice(0, window.innerWidth <= 600 ? 6 : ALL.length);
      const stage = createStage(canvas);
      const bottle = createBottle({ ingredients: list });
      stage.scene.add(bottle.group);
      stage.scene.add(bottle.heroPiecesGroup);
      const applyFraming = () => {
        const f = framingFor(window.innerWidth, window.innerHeight);
        bottle.group.scale.setScalar(f.scale);
        bottle.group.position.y = f.baseY;
        bottle.group.rotation.z = REST_TILT_Z; // static hero keeps the rest tilt
        // Same ambient-piece framing the choreography uses (see frame()).
        const aspect = window.innerWidth / window.innerHeight;
        bottle.heroPiecesGroup.visible = aspect >= 0.7;
        bottle.layoutHeroPieces(Math.min(1, (2.37 * aspect) / 4.2), aspect < 1 ? 0.9 : 1);
      };
      const setSize = () => {
        stage.setSize(window.innerWidth, window.innerHeight);
        applyFraming();
      };
      setSize();
      // Render a short burst so the IBL/textures settle, then stop.
      let frames = 0;
      const tick = () => {
        stage.render();
        if (++frames < 30) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      window.addEventListener(
        'resize',
        () => {
          setSize();
          stage.render();
        },
        { passive: true }
      );
    } catch (err) {
      html.classList.add('no-webgl');
      console.warn('[viridis] WebGL unavailable in reduced mode.', err);
    }
    finishLoad();
    return;
  }

  // no-webgl: motion is allowed, so still run reveals + hero intro.
  initCursor({ reduced: false });
  initPointerPolish({ reduced: false });
  if (withReveals) initScrollReveals({ reduced: false });
  finishLoad(() => revealHero({ reduced: false }));
}

// Kick off once the DOM is parsed (module scripts are deferred already).
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
