/**
 * reveals.js — masked text reveals + hairline draw-ins.
 *
 *  • revealHero()        plays the overlay/hero copy in on load.
 *  • initScrollReveals() reveals the statement / formula / footer on enter.
 *
 * The mask offset is owned by GSAP (yPercent) — never a CSS %-translate, which
 * GSAP parses back into a stuck px `y`. main.js pre-sets the hero masks to
 * yPercent:110 (under the loader) so there is no flash before the reveal.
 *
 * When motion is reduced, both are no-ops — CSS leaves everything visible.
 */
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const EASE = 'power3.out';

export function revealHero({ reduced } = {}) {
  if (reduced) return;
  const overlay = document.getElementById('overlay');
  if (!overlay) return;

  const masks = overlay.querySelectorAll('.mask > span');
  const loose = [...overlay.querySelectorAll('[data-reveal]')].filter(
    (el) => !(el.parentElement && el.parentElement.classList.contains('mask'))
  );
  const hint = document.getElementById('hero-hint');

  const tl = gsap.timeline({ defaults: { ease: EASE } });
  // masks were pre-set to yPercent:110 in main.js; just slide them home.
  tl.to(masks, { yPercent: 0, duration: 1.05, stagger: 0.08 }, 0).fromTo(
    loose,
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.06 },
    0.15
  );
  // Giant ghost wordmark resolves in behind the jar. The container is the
  // intro's target; the scroll choreography owns the inner .ghost__word.
  const ghost = document.getElementById('ghost');
  if (ghost) {
    tl.fromTo(
      ghost,
      { autoAlpha: 0, scale: 0.97 },
      { autoAlpha: 1, scale: 1, duration: 1.4 },
      0.1
    );
  }
  if (hint) {
    tl.fromTo(hint, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.5);
  }
}

export function initScrollReveals({ reduced } = {}) {
  if (reduced) return;

  const scopes = ['#statement', '#ritual', '#cta', '#formula', '.footer']
    .map((s) => document.querySelector(s))
    .filter(Boolean);

  scopes.forEach((scope) => {
    // Masked line reveals (GSAP owns the yPercent offset).
    scope.querySelectorAll('.mask > span').forEach((el) => {
      gsap.fromTo(
        el,
        { yPercent: 110 },
        {
          yPercent: 0,
          duration: 1,
          ease: EASE,
          scrollTrigger: { trigger: el.closest('.mask'), start: 'top 88%' },
        }
      );
    });

    // Loose (non-masked) fades.
    scope.querySelectorAll('[data-reveal]').forEach((el) => {
      if (el.parentElement && el.parentElement.classList.contains('mask')) return;
      gsap.fromTo(
        el,
        { autoAlpha: 0, y: 18 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.9,
          ease: EASE,
          scrollTrigger: { trigger: el, start: 'top 90%' },
        }
      );
    });

    // Hairline draw-ins.
    scope.querySelectorAll('[data-line]').forEach((el) => {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.1,
          ease: 'power3.inOut',
          scrollTrigger: { trigger: el, start: 'top 92%' },
        }
      );
    });
  });
}
