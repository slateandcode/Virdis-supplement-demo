/**
 * magnetic.js — pointer micro-interactions for the DOM layer.
 *
 *  • [data-magnetic] elements (nav links, CTA button) ease a fraction of the
 *    way toward the cursor while hovered and spring home on leave.
 *  • The liquid-glass hero card tilts in 3D toward the cursor.
 *
 * GSAP owns every transform component here (x/y/rotationX/rotationY), and the
 * scroll choreography only ever tweens the card's y/opacity/filter — GSAP
 * composes those independently, so nothing fights.
 *
 * Fine pointers only; a no-op on touch and under reduced motion.
 */
import gsap from 'gsap';

export function initPointerPolish({ reduced } = {}) {
  const fine = window.matchMedia('(pointer: fine)').matches;
  if (!fine || reduced) return;

  // ---- Magnetic elements ----------------------------------------------------
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' });
    el.addEventListener(
      'mousemove',
      (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.35);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
      },
      { passive: true }
    );
    el.addEventListener('mouseleave', () => {
      xTo(0);
      yTo(0);
    });
  });

  // ---- Liquid-glass card tilt -----------------------------------------------
  const card = document.getElementById('hero-card');
  if (card) {
    gsap.set(card, { transformPerspective: 700 });
    const rX = gsap.quickTo(card, 'rotationX', { duration: 0.55, ease: 'power2' });
    const rY = gsap.quickTo(card, 'rotationY', { duration: 0.55, ease: 'power2' });
    card.addEventListener(
      'mousemove',
      (e) => {
        const r = card.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        rY(nx * 9);
        rX(-ny * 7);
      },
      { passive: true }
    );
    card.addEventListener('mouseleave', () => {
      rX(0);
      rY(0);
    });
  }
}
