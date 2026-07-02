/**
 * cursor.js — minimal custom cursor (dot + lagging ring).
 *
 * Enabled only on fine pointers (mouse). Degrades to the native cursor on
 * touch / coarse pointers and when reduced motion is requested.
 *
 * Visibility is a small state machine (`visible`) so the cursor reliably comes
 * BACK after the pointer leaves the window and returns. The earlier version
 * latched a one-shot `active` flag on the first move and only ever faded the
 * cursor *out* on `mouseout` — so on re-entry nothing re-showed it and it
 * stayed invisible. Here every real move calls show(), and leave/blur call
 * hide(); on hide we also drop `hasPos` so the next entry snaps to the pointer
 * instead of streaking across the screen from its stale position.
 */
import gsap from 'gsap';

export function initCursor({ reduced } = {}) {
  const fine = window.matchMedia('(pointer: fine)').matches;
  if (!fine || reduced) return;

  const cursor = document.getElementById('cursor');
  const dot = cursor?.querySelector('.cursor__dot');
  const ring = cursor?.querySelector('.cursor__ring');
  if (!cursor || !dot || !ring) return;

  document.body.classList.add('has-cursor');
  // Start fully hidden (opacity + visibility) so there is no flash at 0,0
  // before the first move — GSAP's inline style wins over the CSS default.
  gsap.set(cursor, { autoAlpha: 0 });

  // Dot tracks tightly, ring lags slightly for weight.
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3' });
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.4, ease: 'power3' });

  let visible = false;
  let hasPos = false;

  const show = () => {
    if (visible) return;
    visible = true;
    gsap.to(cursor, { autoAlpha: 1, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
  };
  const hide = () => {
    if (!visible) return;
    visible = false;
    hasPos = false; // next entry snaps to the pointer instead of sliding in
    gsap.to(cursor, { autoAlpha: 0, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
  };

  window.addEventListener(
    'mousemove',
    (e) => {
      // First move after (re)entering: jump both parts to the pointer with no
      // tween so nothing streaks from the last position.
      if (!hasPos) {
        hasPos = true;
        gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
      }
      dotX(e.clientX);
      dotY(e.clientY);
      ringX(e.clientX);
      ringY(e.clientY);
      show();
    },
    { passive: true }
  );

  // Pointer left / returned to the window. `mouseleave` on the document fires
  // once when the cursor exits the viewport; `mouseout` with no relatedTarget
  // is the cross-browser fallback. Window blur (alt-tab) hides it too.
  document.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget) hide();
  });

  // Hover + press states over interactive elements.
  const interactive = 'a, button, [data-soon], [data-cursor]';
  document.addEventListener('mouseover', (e) => {
    if (e.target.closest(interactive)) cursor.classList.add('is-hover');
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest(interactive)) cursor.classList.remove('is-hover');
  });
  window.addEventListener('mousedown', () => cursor.classList.add('is-down'));
  window.addEventListener('mouseup', () => cursor.classList.remove('is-down'));
}
